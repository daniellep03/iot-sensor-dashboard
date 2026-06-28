/**
 * GoF Factory Method pattern: callers ask for a sensor by type without
 * knowing the concrete class that simulates its readings. Adding a new
 * sensor type means adding one subclass + one case, not touching callers.
 */
export interface Sensor {
  deviceId: string;
  sensorType: string;
  location: string;
  nextReading(): number;
}

abstract class BaseSensor implements Sensor {
  constructor(public deviceId: string, public sensorType: string, public location: string) {}
  abstract nextReading(): number;
}

class TemperatureSensor extends BaseSensor {
  private current = 21;
  nextReading(): number {
    this.current += (Math.random() - 0.5) * 2;
    if (Math.random() < 0.03) this.current += (Math.random() - 0.5) * 30; // occasional spike for demo
    return Math.round(this.current * 10) / 10;
  }
}

class HumiditySensor extends BaseSensor {
  private current = 45;
  nextReading(): number {
    this.current += (Math.random() - 0.5) * 3;
    this.current = Math.max(0, Math.min(100, this.current));
    if (Math.random() < 0.03) this.current = Math.random() < 0.5 ? 95 : 5;
    return Math.round(this.current * 10) / 10;
  }
}

class PressureSensor extends BaseSensor {
  private current = 1013;
  nextReading(): number {
    this.current += (Math.random() - 0.5) * 2;
    if (Math.random() < 0.03) this.current += (Math.random() - 0.5) * 100;
    return Math.round(this.current * 10) / 10;
  }
}

export class SensorFactory {
  static create(sensorType: string, deviceId: string, location: string): Sensor {
    switch (sensorType) {
      case "temperature":
        return new TemperatureSensor(deviceId, sensorType, location);
      case "humidity":
        return new HumiditySensor(deviceId, sensorType, location);
      case "pressure":
        return new PressureSensor(deviceId, sensorType, location);
      default:
        throw new Error(`Unknown sensor type: ${sensorType}`);
    }
  }
}
