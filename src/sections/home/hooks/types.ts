/** State of one Home block. Never a made-up number. */
export type BlockState<T> =
  | { status: "loading" }
  | { status: "error"; error: Error }
  | { status: "ready"; data: T };

export const loading = <T>(): BlockState<T> => ({ status: "loading" });
export const ready = <T>(data: T): BlockState<T> => ({ status: "ready", data });
export const failed = <T>(error: Error | null): BlockState<T> => ({
  status: "error",
  error: error ?? new Error("Could not read this on this device."),
});
