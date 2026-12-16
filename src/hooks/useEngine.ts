// Owns one engine for a page (spec A06 section 12, decision Q2): null until
// the engine is ready, then the engine; it is shut down when the page
// unmounts or asks for another engine.
import { useEffect, useState } from "react";
import { normalizeEngineName } from "@/constants";
import { createEngine, isWasmSupported, UciEngine } from "@/lib/uci";
import { EngineName } from "@/types/enums";

export const useEngine = (
  engineName: EngineName | undefined
): UciEngine | null => {
  // The last engine asked for. `undefined` asks for nothing new, so the
  // current engine is kept.
  const [wanted, setWanted] = useState<EngineName | undefined>(undefined);
  const [engine, setEngine] = useState<UciEngine | null>(null);

  const requested =
    engineName === undefined ? wanted : normalizeEngineName(engineName);
  if (requested !== wanted) setWanted(requested);

  useEffect(() => {
    if (requested === undefined || !isWasmSupported()) return;
    let active = true;
    let held: UciEngine | null = null;
    createEngine(requested).then(
      (created) => {
        if (!active) {
          created.shutdown();
          return;
        }
        held = created;
        setEngine(created);
      },
      (error: unknown) => {
        console.error(error);
      }
    );
    return () => {
      active = false;
      held?.shutdown();
      setEngine((current) => (current === held ? null : current));
    };
  }, [requested]);

  return engine;
};
