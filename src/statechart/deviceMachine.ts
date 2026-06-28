import { setup, assign } from "xstate";

/**
 * Explicit state chart governing a device's connectivity/alert lifecycle.
 *
 * States: offline -> connecting -> online -> alerting -> error
 * Events: CONNECT, HEARTBEAT, READING, THRESHOLD_BREACH, RECOVER, DISCONNECT, RETRY, GIVE_UP
 * Guards: tooManyRetries (retryCount >= maxRetries), breachIsCritical (consecutiveBreaches >= 3)
 */

export interface DeviceContext {
  deviceId: string;
  retryCount: number;
  maxRetries: number;
  consecutiveBreaches: number;
}

export type DeviceEvent =
  | { type: "CONNECT" }
  | { type: "HEARTBEAT" }
  | { type: "READING"; value: number }
  | { type: "THRESHOLD_BREACH"; value: number }
  | { type: "RECOVER" }
  | { type: "DISCONNECT" }
  | { type: "RETRY" }
  | { type: "GIVE_UP" };

export interface DeviceInput {
  deviceId: string;
}

export const deviceMachine = setup({
  types: {
    context: {} as DeviceContext,
    events: {} as DeviceEvent,
    input: {} as DeviceInput,
  },
  guards: {
    tooManyRetries: ({ context }) => context.retryCount >= context.maxRetries,
    breachIsCritical: ({ context }) => context.consecutiveBreaches >= 3,
  },
  actions: {
    incrementRetry: assign({ retryCount: ({ context }) => context.retryCount + 1 }),
    resetRetry: assign({ retryCount: 0 }),
    incrementBreach: assign({ consecutiveBreaches: ({ context }) => context.consecutiveBreaches + 1 }),
    resetBreach: assign({ consecutiveBreaches: 0 }),
  },
}).createMachine({
  id: "device",
  context: ({ input }) => ({
    deviceId: input.deviceId,
    retryCount: 0,
    maxRetries: 5,
    consecutiveBreaches: 0,
  }),
  initial: "offline",
  states: {
    offline: {
      on: {
        CONNECT: { target: "connecting" },
      },
    },
    connecting: {
      on: {
        HEARTBEAT: { target: "online", actions: "resetRetry" },
        RETRY: [
          { target: "error", guard: "tooManyRetries" },
          { target: "connecting", actions: "incrementRetry" },
        ],
        DISCONNECT: { target: "offline" },
      },
    },
    online: {
      on: {
        READING: { actions: "resetBreach" },
        THRESHOLD_BREACH: [
          { target: "alerting", guard: "breachIsCritical", actions: "incrementBreach" },
          { actions: "incrementBreach" },
        ],
        DISCONNECT: { target: "offline" },
        HEARTBEAT: { actions: "resetRetry" },
      },
    },
    alerting: {
      on: {
        RECOVER: { target: "online", actions: "resetBreach" },
        DISCONNECT: { target: "offline" },
        GIVE_UP: { target: "error" },
      },
    },
    error: {
      on: {
        CONNECT: { target: "connecting", actions: "resetRetry" },
      },
    },
  },
});
