import { createActor, type Actor } from "xstate";
import { deviceMachine, type DeviceEvent } from "./deviceMachine";
import { insertStateTransition } from "../db/database";

type DeviceActor = Actor<typeof deviceMachine>;

/**
 * Owns one XState actor per physical device and persists every transition
 * to the audit trail so device history can be reconstructed later.
 */
export class DeviceManager {
  private actors = new Map<string, DeviceActor>();
  private onTransitionCallbacks: Array<(deviceId: string, state: string) => void> = [];

  private getOrCreate(deviceId: string): DeviceActor {
    let actor = this.actors.get(deviceId);
    if (!actor) {
      actor = createActor(deviceMachine, { input: { deviceId } });
      let prevState = "offline";

      actor.subscribe((snapshot) => {
        const nextState = String(snapshot.value);
        if (nextState !== prevState) {
          insertStateTransition(deviceId, prevState, nextState, "transition");
          for (const cb of this.onTransitionCallbacks) cb(deviceId, nextState);
          prevState = nextState;
        }
      });

      actor.start();
      actor.send({ type: "CONNECT" });
      actor.send({ type: "HEARTBEAT" });
      this.actors.set(deviceId, actor);
    }
    return actor;
  }

  send(deviceId: string, event: DeviceEvent) {
    this.getOrCreate(deviceId).send(event);
  }

  getState(deviceId: string): string {
    return String(this.getOrCreate(deviceId).getSnapshot().value);
  }

  onTransition(cb: (deviceId: string, state: string) => void) {
    this.onTransitionCallbacks.push(cb);
  }
}

export const deviceManager = new DeviceManager();
