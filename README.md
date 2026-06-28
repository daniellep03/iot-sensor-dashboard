# IoT Sensor Dashboard — Sprint 2 (Messaging-Rich System)

A multi-component IoT monitoring system where simulated sensors publish readings over MQTT,
a server-side pipeline applies messaging patterns to clean/enrich/aggregate the data, and a
browser dashboard shows live results over WebSockets. Every mutation is appended to a SQLite
audit trail so any device's state can be reconstructed as of any past timestamp.

## Architecture

```
[Sensor Simulator] --MQTT publish--> [Broker: mqtt.uvucs.org or local aedes]
                                              |
                                       (subscribe sensors/#)
                                              v
                                    [SensorPipeline: src/mqtt/pipeline.ts]
                                              |
                    Content Filter -> Content Enricher -> Aggregator -> DeviceManager (state chart)
                                              |
                                  SQLite audit trail (every step)
                                              |
                                  WebSocket broadcast -> Dashboard (src/public/index.html)
```

## Enterprise Integration Patterns (≥3 required)

| # | Pattern | Reference | Where |
|---|---------|-----------|-------|
| 1 | **Publish-Subscribe Channel** | enterpriseintegrationpatterns.com/PublishSubscribeChannel.html | Sensors publish to `sensors/<type>/<deviceId>` on MQTT; the server subscribes once via `sensors/#` and fans messages out to every in-process listener (the WebSocket broadcaster). [src/mqtt/pipeline.ts](src/mqtt/pipeline.ts) |
| 2 | **Content Filter** | enterpriseintegrationpatterns.com/ContentFilter.html | Drops physically-impossible readings (e.g. humidity > 100%) before they reach downstream stages. [src/eips/contentFilter.ts](src/eips/contentFilter.ts) |
| 3 | **Content Enricher** | enterpriseintegrationpatterns.com/DataEnricher.html | Looks up device location + calibration offset from a side registry and attaches it to the sparse raw reading. [src/eips/contentEnricher.ts](src/eips/contentEnricher.ts) |
| 4 | **Aggregator** | enterpriseintegrationpatterns.com/Aggregator.html | Buffers enriched readings per sensor type over a 5s rolling window and emits one avg/min/max summary instead of raw per-reading noise. [src/eips/aggregator.ts](src/eips/aggregator.ts) |

## GoF Design Patterns (≥2 required)

| Pattern | Where | Why |
|---------|-------|-----|
| **Strategy** | [src/patterns/thresholdStrategy.ts](src/patterns/thresholdStrategy.ts) | Each sensor type (temperature/humidity/pressure) has its own breach-detection and validity-checking algorithm, selected at runtime by sensor type, decoupled from the Content Filter that calls it. |
| **Factory Method** | [src/patterns/sensorFactory.ts](src/patterns/sensorFactory.ts) | `SensorFactory.create(type, ...)` returns the right concrete simulated-sensor subclass without callers knowing the concrete class. |

(The pub-sub fan-out itself is also an instance of the GoF **Observer** pattern, layered under the Publish-Subscribe EIP.)

## State Chart

Implemented with XState v5 in [src/statechart/deviceMachine.ts](src/statechart/deviceMachine.ts), one machine instance per device, managed by [src/statechart/deviceManager.ts](src/statechart/deviceManager.ts).

- **States**: `offline -> connecting -> online -> alerting -> error`
- **Events**: `CONNECT`, `HEARTBEAT`, `READING`, `THRESHOLD_BREACH`, `RECOVER`, `DISCONNECT`, `RETRY`, `GIVE_UP`
- **Guards**:
  - `tooManyRetries` — `retryCount >= maxRetries` while reconnecting sends a device to `error` instead of retrying forever.
  - `breachIsCritical` — `consecutiveBreaches >= 3` escalates a device from `online` to `alerting`; a single breach just increments a counter.
- Every transition is persisted to `device_state_transitions` in the audit trail (see below), so this isn't just an in-memory toy — full history survives a restart and can be replayed.

## Persistence / Audit Trail

SQLite (`audit.db`, via better-sqlite3) — see [src/db/database.ts](src/db/database.ts). Tables are append-only:

- `raw_readings` — every raw MQTT payload, unfiltered.
- `enriched_readings` — post-filter, post-enrichment readings with an `accepted` flag (false = filtered out).
- `aggregates` — every rolling-window summary the Aggregator emits.
- `device_state_transitions` — every state chart transition with `from_state`, `to_state`, `event`, timestamp.

**Point-in-time reconstruction**: `GET /api/audit/:deviceId?at=<epochMs>` replays `device_state_transitions` and `enriched_readings` up to the given timestamp and returns the device's state and last reading as of that moment — i.e. any past state is reconstructable, not just the current one.

## Running locally

Requires Node 20 or 22 (LTS). **Node 24+ is not yet supported** — `better-sqlite3`'s native module
fails to compile against its newer V8 API (confirmed during setup: Node 26 fails, Node 22 works
cleanly). If `node -v` reports something newer than 22 and you don't need it for other projects,
install an LTS build alongside it, e.g. `brew install node@22`, and run this project's commands
with `PATH="/opt/homebrew/opt/node@22/bin:$PATH"` prefixed, or use `nvm`/`asdf` to pin Node 22 in
this directory.

```bash
npm install

# Terminal 1: local MQTT broker (skip this and set MQTT_URL=mqtt://mqtt.uvucs.org:1883 to use the class broker instead)
npm run broker

# Terminal 2: simulated sensors publishing readings
npm run sim

# Terminal 3: the server (pipeline + dashboard)
npm run dev
```

Then open http://localhost:3000 — you'll see live readings, per-device state badges, and rolling aggregates streaming in over WebSockets.

To point at the class broker instead of the local one:

```bash
MQTT_URL=mqtt://mqtt.uvucs.org:1883 npm run sim
MQTT_URL=mqtt://mqtt.uvucs.org:1883 npm run dev
```

## Deployment

`render.yaml` is included for deploying the dashboard server to Render's free tier (a long-running Node web service is required — this app holds persistent WebSocket connections and writes to a local SQLite file, which static/serverless hosts like Netlify or Vercel functions can't do). Push to a connected GitHub repo and create a Render Web Service from this `render.yaml`; set `MQTT_URL` to the public broker in Render's environment settings so the deployed server reaches real sensor data.

## Deliverables checklist

- [x] ≥3 EIPs incl. pub-sub
- [x] ≥1 explicit state chart with documented states/events/transitions/guards
- [x] Persistence with audit trail / point-in-time reconstruction
- [x] ≥2 GoF patterns
- [ ] Deployed and reachable from a public URL (see Deployment above — pending your Render account)
- [ ] Tag final commit as `sprint-2-final`
- [ ] Per-member reflection at `sprints/sprint-2-reflection.md`
