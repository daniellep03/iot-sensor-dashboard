import { getDeviceMeta } from "./deviceRegistry";

/**
 * EIP: Content Enricher (enterpriseintegrationpatterns.com/DataEnricher.html)
 * Augments a sparse raw reading with data the message itself doesn't carry
 * (location, calibration offset) by looking it up from a side resource.
 */
export interface EnrichedReading {
  deviceId: string;
  sensorType: string;
  rawValue: number;
  calibratedValue: number;
  location: string;
  ts: number;
}

export function enrich(deviceId: string, sensorType: string, rawValue: number, ts = Date.now()): EnrichedReading {
  const meta = getDeviceMeta(deviceId);
  return {
    deviceId,
    sensorType,
    rawValue,
    calibratedValue: Math.round((rawValue + meta.calibrationOffset) * 100) / 100,
    location: meta.location,
    ts,
  };
}
