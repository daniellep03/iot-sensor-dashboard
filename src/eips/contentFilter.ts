import { getThresholdStrategy } from "../patterns/thresholdStrategy";

/**
 * EIP: Content Filter (enterpriseintegrationpatterns.com/ContentFilter.html)
 * Removes/flags physically impossible sensor noise before it reaches the
 * rest of the pipeline, so downstream components only see plausible data.
 */
export function passesContentFilter(sensorType: string, value: number): boolean {
  const strategy = getThresholdStrategy(sensorType);
  return strategy.isPhysicallyValid(value);
}
