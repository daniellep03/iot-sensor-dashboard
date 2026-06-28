import Database from "better-sqlite3";
import path from "path";

// Perfect Framework concern: Persistence & Audit Trail.
// Every mutation (raw reading, enriched reading, state transition) is appended
// to an immutable, timestamped table rather than updated in place, so any past
// moment can be reconstructed by replaying rows up to that timestamp.
const dbPath = path.join(__dirname, "..", "..", "audit.db");
export const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

db.exec(`
  CREATE TABLE IF NOT EXISTS raw_readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    sensor_type TEXT NOT NULL,
    value REAL NOT NULL,
    ts INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS enriched_readings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    sensor_type TEXT NOT NULL,
    value REAL NOT NULL,
    location TEXT NOT NULL,
    calibrated_value REAL NOT NULL,
    accepted INTEGER NOT NULL,
    ts INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS aggregates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sensor_type TEXT NOT NULL,
    window_ms INTEGER NOT NULL,
    avg_value REAL NOT NULL,
    min_value REAL NOT NULL,
    max_value REAL NOT NULL,
    sample_count INTEGER NOT NULL,
    ts INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS device_state_transitions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device_id TEXT NOT NULL,
    from_state TEXT NOT NULL,
    to_state TEXT NOT NULL,
    event TEXT NOT NULL,
    ts INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_raw_device_ts ON raw_readings(device_id, ts);
  CREATE INDEX IF NOT EXISTS idx_enriched_device_ts ON enriched_readings(device_id, ts);
  CREATE INDEX IF NOT EXISTS idx_transitions_device_ts ON device_state_transitions(device_id, ts);
`);

export function insertRawReading(deviceId: string, sensorType: string, value: number, ts = Date.now()) {
  db.prepare(
    `INSERT INTO raw_readings (device_id, sensor_type, value, ts) VALUES (?, ?, ?, ?)`
  ).run(deviceId, sensorType, value, ts);
}

export function insertEnrichedReading(row: {
  deviceId: string;
  sensorType: string;
  value: number;
  location: string;
  calibratedValue: number;
  accepted: boolean;
  ts?: number;
}) {
  db.prepare(
    `INSERT INTO enriched_readings (device_id, sensor_type, value, location, calibrated_value, accepted, ts)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    row.deviceId,
    row.sensorType,
    row.value,
    row.location,
    row.calibratedValue,
    row.accepted ? 1 : 0,
    row.ts ?? Date.now()
  );
}

export function insertAggregate(row: {
  sensorType: string;
  windowMs: number;
  avg: number;
  min: number;
  max: number;
  count: number;
  ts?: number;
}) {
  db.prepare(
    `INSERT INTO aggregates (sensor_type, window_ms, avg_value, min_value, max_value, sample_count, ts)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(row.sensorType, row.windowMs, row.avg, row.min, row.max, row.count, row.ts ?? Date.now());
}

export function insertStateTransition(deviceId: string, fromState: string, toState: string, event: string, ts = Date.now()) {
  db.prepare(
    `INSERT INTO device_state_transitions (device_id, from_state, to_state, event, ts) VALUES (?, ?, ?, ?, ?)`
  ).run(deviceId, fromState, toState, event, ts);
}

/** Reconstructs a device's state as of a given timestamp by replaying the audit trail. */
export function reconstructDeviceStateAt(deviceId: string, atTs: number) {
  const lastTransition = db
    .prepare(
      `SELECT * FROM device_state_transitions WHERE device_id = ? AND ts <= ? ORDER BY ts DESC LIMIT 1`
    )
    .get(deviceId, atTs) as any;

  const lastReading = db
    .prepare(
      `SELECT * FROM enriched_readings WHERE device_id = ? AND ts <= ? ORDER BY ts DESC LIMIT 1`
    )
    .get(deviceId, atTs) as any;

  const transitionHistory = db
    .prepare(
      `SELECT * FROM device_state_transitions WHERE device_id = ? AND ts <= ? ORDER BY ts ASC`
    )
    .all(deviceId, atTs);

  return {
    deviceId,
    asOf: atTs,
    state: lastTransition?.to_state ?? "unknown",
    lastReading: lastReading ?? null,
    transitionHistory,
  };
}

export function getRecentAggregates(sensorType: string, limit = 50) {
  return db
    .prepare(`SELECT * FROM aggregates WHERE sensor_type = ? ORDER BY ts DESC LIMIT ?`)
    .all(sensorType, limit);
}
