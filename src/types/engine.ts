/** The smallest surface of a UCI engine worker. */
export interface EngineWorker {
  isReady: boolean;
  uci: (command: string) => void;
  listen: (data: string) => void;
  terminate: () => void;
  /** Called when the worker throws, for example on a WASM trap. */
  onError?: (event: ErrorEvent) => void;
}
