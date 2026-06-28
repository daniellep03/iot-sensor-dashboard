import mqtt from "mqtt";
import { SensorFactory } from "../patterns/sensorFactory";
import { deviceRegistry } from "../eips/deviceRegistry";

const MQTT_URL = process.env.MQTT_URL || "mqtt://localhost:1883";
const client = mqtt.connect(MQTT_URL);

const sensorConfigs: Array<{ type: string; deviceId: string }> = [
  { type: "temperature", deviceId: "temp-01" },
  { type: "temperature", deviceId: "temp-02" },
  { type: "humidity", deviceId: "humidity-01" },
  { type: "humidity", deviceId: "humidity-02" },
  { type: "pressure", deviceId: "pressure-01" },
];

client.on("connect", () => {
  console.log(`[sim] connected to ${MQTT_URL}, publishing ${sensorConfigs.length} simulated sensors`);

  const sensors = sensorConfigs.map(({ type, deviceId }) =>
    SensorFactory.create(type, deviceId, deviceRegistry[deviceId]?.location ?? "Unknown")
  );

  setInterval(() => {
    for (const sensor of sensors) {
      const value = sensor.nextReading();
      const topic = `sensors/${sensor.sensorType}/${sensor.deviceId}`;
      client.publish(topic, JSON.stringify({ value, ts: Date.now() }));
    }
  }, 1500);
});

client.on("error", (err) => console.error("[sim] mqtt error", err.message));
