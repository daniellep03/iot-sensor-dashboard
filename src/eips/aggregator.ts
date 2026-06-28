import { insertAggregate } from "../db/database";

/**
 * EIP: Aggregator (enterpriseintegrationpatterns.com/Aggregator.html)
 * Collects enriched readings for each sensor type over a rolling time
 * window and emits one combined avg/min/max summary, reducing noisy
 * per-reading traffic into a single decision-ready message.
 */
const WINDOW_MS = 5000;

interface Bucket {
  values: number[];
}

export class Aggregator {
  private buckets = new Map<string, Bucket>();
  private onFlushCallbacks: Array<(sensorType: string, summary: AggregateSummary) => void> = [];

  constructor() {
    setInterval(() => this.flushAll(), WINDOW_MS);
  }

  add(sensorType: string, calibratedValue: number) {
    let bucket = this.buckets.get(sensorType);
    if (!bucket) {
      bucket = { values: [] };
      this.buckets.set(sensorType, bucket);
    }
    bucket.values.push(calibratedValue);
  }

  onFlush(cb: (sensorType: string, summary: AggregateSummary) => void) {
    this.onFlushCallbacks.push(cb);
  }

  private flushAll() {
    for (const [sensorType, bucket] of this.buckets.entries()) {
      if (bucket.values.length === 0) continue;
      const avg = bucket.values.reduce((a, b) => a + b, 0) / bucket.values.length;
      const min = Math.min(...bucket.values);
      const max = Math.max(...bucket.values);
      const summary: AggregateSummary = { avg, min, max, count: bucket.values.length, windowMs: WINDOW_MS };

      insertAggregate({
        sensorType,
        windowMs: WINDOW_MS,
        avg,
        min,
        max,
        count: bucket.values.length,
      });

      for (const cb of this.onFlushCallbacks) cb(sensorType, summary);
      bucket.values = [];
    }
  }
}

export interface AggregateSummary {
  avg: number;
  min: number;
  max: number;
  count: number;
  windowMs: number;
}

export const aggregator = new Aggregator();
