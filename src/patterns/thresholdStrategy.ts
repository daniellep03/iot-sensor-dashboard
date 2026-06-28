/**
 * GoF Strategy pattern: each sensor type has its own algorithm for deciding
 * whether a calibrated reading counts as a threshold breach. The caller
 * (the Content Filter EIP) is decoupled from the concrete checking logic and
 * can swap strategies per sensor type at runtime.
 */
export interface ThresholdStrategy {
  isBreach(value: number): boolean;
  isPhysicallyValid(value: number): boolean;
}

class TemperatureStrategy implements ThresholdStrategy {
  isBreach(value: number): boolean {
    return value > 35 || value < -10;
  }
  isPhysicallyValid(value: number): boolean {
    return value > -50 && value < 80;
  }
}

class HumidityStrategy implements ThresholdStrategy {
  isBreach(value: number): boolean {
    return value > 85 || value < 10;
  }
  isPhysicallyValid(value: number): boolean {
    return value >= 0 && value <= 100;
  }
}

class PressureStrategy implements ThresholdStrategy {
  isBreach(value: number): boolean {
    return value > 1050 || value < 950;
  }
  isPhysicallyValid(value: number): boolean {
    return value > 800 && value < 1200;
  }
}

const strategies: Record<string, ThresholdStrategy> = {
  temperature: new TemperatureStrategy(),
  humidity: new HumidityStrategy(),
  pressure: new PressureStrategy(),
};

export function getThresholdStrategy(sensorType: string): ThresholdStrategy {
  const strategy = strategies[sensorType];
  if (!strategy) throw new Error(`No threshold strategy registered for sensor type: ${sensorType}`);
  return strategy;
}
