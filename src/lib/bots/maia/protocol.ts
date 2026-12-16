// Messages between the Maia client and its Web Worker.
import type { MaiaPrediction, MaiaQuery } from "./predict";

export interface MaiaLoadMessage {
  type: "load";
  id: number;
  modelUrl: string;
  modelBytes: number;
  wasmUrl: string;
}

export interface MaiaPredictMessage {
  type: "predict";
  id: number;
  queries: MaiaQuery[];
}

export type MaiaWorkerInput = MaiaLoadMessage | MaiaPredictMessage;

export type MaiaWorkerOutput =
  | {
      type: "progress";
      id: number;
      file: "model" | "runtime";
      loaded: number;
      total: number;
      fromCache: boolean;
    }
  | { type: "loaded"; id: number; ms: number }
  | { type: "result"; id: number; predictions: MaiaPrediction[]; ms: number }
  | { type: "error"; id: number; message: string };
