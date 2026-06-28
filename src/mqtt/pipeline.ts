import mqtt, { MqttClient } from "mqtt";
import { insertRawReading, insertEnrichedReading } from "../db/database";
import { passesContentFilter } from "../eips/contentFilter";
import { enrich, EnrichedReading } from "../eips/contentEnricher";
import { aggregator, AggregateSummary } from "../eips/aggregator";
import { getThresholdStrategy } from "../patterns/thresholdStrategy";
import { deviceManager } from "../statechart/deviceManager";

const MQTT_URL = process.env.MQTT_URL || "mqtt://localhost:1883";
const TOPIC = "sensors/#";

export type PipelineEvent =
  | { kind: "reading"; reading: EnrichedReading; accepted: boolean; deviceState: string }
  | { kind: "aggregate"; sensorType: string; summary: AggregateSummary };

type Listener = (event: PipelineEvent) => void;

/**
 * EIP: Publish-Subscribe (enterpriseintegrationpatterns.com/PublishSubscribeChannel.html)
 * Sensors publish independently to MQTT topics; this process subscribes once
 * and fans messages out to every interested in-process listener (the
 * dashboard's WebSocket broadcaster) without sender/receiver coupling.
 */
export class SensorPipeline {
  private client: MqttClient;
  private listeners: Listener[] = [];

  constructor() {
    this.client = mqtt.connect(MQTT_URL, { reconnectPeriod: 2000 });

    this.client.on("connect", () => {
      console.log(`[mqtt] connected to ${MQTT_URL}, subscribing to ${TOPIC}`);
      this.client.subscribe(TOPIC);
    });

    this.client.on("message", (topic, payload) => this.handleMessage(topic, payload));
    this.client.on("error", (err) => console.error("[mqtt] error", err.message));

    aggregator.onFlush((sensorType, summary) => {
      this.emit({ kind: "aggregate", sensorType, summary });
    });
  }

  on(listener: Listener) {
    this.listeners.push(listener);
  }

  private emit(event: PipelineEvent) {
    for (const l of this.listeners) l(event);
  }

  private handleMessage(topic: string, payload: Buffer) {
    // topic shape: sensors/<sensorType>/<deviceId>
    const parts = topic.split("/");
    if (parts.length !== 3) return;
    const [, sensorType, deviceId] = parts;

    let value: number;
    try {
      value = JSON.parse(payload.toString()).value;
    } catch {
      return;
    }
    if (typeof value !== "number" || Number.isNaN(value)) return;

    insertRawReading(deviceId, sensorType, value);
    deviceManager.send(deviceId, { type: "HEARTBEAT" });

    const accepted = passesContentFilter(sensorType, value);
    const enriched = enrich(deviceId, sensorType, value);

    insertEnrichedReading({
      deviceId,
      sensorType,
      value,
      location: enriched.location,
      calibratedValue: enriched.calibratedValue,
      accepted,
    });

    if (accepted) {
      aggregator.add(sensorType, enriched.calibratedValue);

      const strategy = getThresholdStrategy(sensorType);
      if (strategy.isBreach(enriched.calibratedValue)) {
        deviceManager.send(deviceId, { type: "THRESHOLD_BREACH", value: enriched.calibratedValue });
      } else {
        deviceManager.send(deviceId, { type: "READING", value: enriched.calibratedValue });
      }
    }

    this.emit({
      kind: "reading",
      reading: enriched,
      accepted,
      deviceState: deviceManager.getState(deviceId),
    });
  }
}

export const sensorPipeline = new SensorPipeline();
