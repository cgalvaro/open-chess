import { Fragment } from "react";
import { MoveText } from "@/components/ui";
import type { MistakeReason } from "@/lib/insights";

/** The reason for a mistake, its moves drawn like every other move. */
export function ReasonText({ reason }: { reason: MistakeReason }) {
  return (
    <>
      {reason.parts.map((p, i) => (
        <Fragment key={i}>
          {typeof p === "string" ? p : <MoveText san={p.san} side={p.side} />}
        </Fragment>
      ))}
    </>
  );
}
