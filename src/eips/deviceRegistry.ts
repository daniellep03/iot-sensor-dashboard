export interface DeviceMeta {
  location: string;
  calibrationOffset: number;
}

// Static metadata used by the Content Enricher EIP to attach context the
// raw MQTT payload doesn't carry.
export const deviceRegistry: Record<string, DeviceMeta> = {
  "temp-01": { location: "Warehouse A - Dock", calibrationOffset: 0.3 },
  "temp-02": { location: "Warehouse B - Cold Room", calibrationOffset: -0.5 },
  "humidity-01": { location: "Warehouse A - Dock", calibrationOffset: 1.0 },
  "humidity-02": { location: "Greenhouse 1", calibrationOffset: 0 },
  "pressure-01": { location: "Rooftop Unit 1", calibrationOffset: 0.1 },
};

export function getDeviceMeta(deviceId: string): DeviceMeta {
  return deviceRegistry[deviceId] ?? { location: "Unknown", calibrationOffset: 0 };
}
