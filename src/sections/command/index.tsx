import { useAtom } from "jotai";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { commandOpenAtom } from "./state";

const Palette = dynamic(() => import("./Palette"), { ssr: false });

/** Ctrl K or Cmd K anywhere. The palette itself loads the first time. */
export default function CommandPalette() {
  const [open, setOpen] = useAtom(commandOpenAtom);
  const [used, setUsed] = useState(false);
  if (open && !used) setUsed(true);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      if (e.key.toLowerCase() !== "k") return;
      e.preventDefault();
      if (e.repeat) return;
      setOpen((v) => !v);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  return used ? <Palette open={open} close={() => setOpen(false)} /> : null;
}
