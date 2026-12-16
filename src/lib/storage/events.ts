import { RecordChange } from "./types";

type Listener = (change: RecordChange) => void;

const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;
let channelInitialised = false;

const CHANNEL_NAME = "chessdaro-records";

const getChannel = (): BroadcastChannel | null => {
  if (channelInitialised) return channel;
  channelInitialised = true;
  if (typeof BroadcastChannel === "undefined") return null;
  try {
    channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<RecordChange>) => {
      // Changes made in another tab of the same browser.
      deliver(event.data);
    };
  } catch {
    channel = null;
  }
  return channel;
};

const deliver = (change: RecordChange) => {
  for (const listener of [...listeners]) {
    try {
      listener(change);
    } catch (error) {
      console.error("Record change listener failed", error);
    }
  }
};

/** Notifies listeners in this tab and in other tabs of the same browser. */
export const emitChange = (change: RecordChange) => {
  if (change.ids.length === 0) return;
  deliver(change);
  try {
    getChannel()?.postMessage(change);
  } catch {
    // Ignore: other tabs refresh on their next read.
  }
};

/**
 * Subscribes to record changes. Pass a collection name to only hear about
 * that collection. Returns the unsubscribe function.
 */
export const subscribeRecords = (
  listener: Listener,
  collection?: string
): (() => void) => {
  getChannel();
  const wrapped: Listener = collection
    ? (change) => {
        if (change.collection === collection) listener(change);
      }
    : listener;
  listeners.add(wrapped);
  return () => {
    listeners.delete(wrapped);
  };
};
