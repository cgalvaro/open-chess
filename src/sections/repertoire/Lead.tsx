import { Box, Button, ToggleButton, ToggleButtonGroup } from "@mui/material";
import {
  KeyHint,
  Scene,
  SceneActions,
  SceneContext,
  SceneFacts,
  SceneText,
  StickyActionBar,
  UiIcon,
  useKeyboardShortcut,
} from "@/components/ui";
import { sideWord, type Side, type StateCounts } from "@/lib/repertoire";
import { shell } from "@/theme/tokens";
import { plural, STATE_ICON, STATE_WORD } from "./words";

export const NEW_LIMITS = [5, 10, 20] as const;
/** A session holds this many reviews at most (lib/repertoire/session.ts). */
const MAX_REVIEWS = 60;

const PHONE = `@media (max-width: ${shell.mobileMax}px)`;
const WIDE = `@media (min-width: ${shell.mobileMax + 1}px)`;

interface Action {
  counts: StateCounts;
  newLimit: number;
  onTrain: () => void;
  onPractise: () => void;
}

/** The one thing to do now, in words and as a handler. */
const actionOf = ({ counts, newLimit, onTrain, onPractise }: Action) =>
  counts.due + counts.new > 0
    ? {
        label: `Train ${plural(Math.min(counts.due, MAX_REVIEWS) + Math.min(counts.new, newLimit), "move")}`,
        act: onTrain,
      }
    : { label: "Practise anyway", act: onPractise };

/** Phones: the action above the tab bar. It goes last on the page. */
export function LeadBar(props: Action) {
  const { label, act } = actionOf(props);
  return (
    <Box sx={{ [WIDE]: { display: "none" } }}>
      <StickyActionBar label="Train">
        <Button variant="contained" size="hero" onClick={act}>
          {label}
        </Button>
      </StickyActionBar>
    </Box>
  );
}

/** The lead of the page: what there is to train, and the one action. */
export function Lead({
  side,
  counts,
  nextDue,
  newLimit,
  onNewLimit,
  onTrain,
  onPractise,
}: Action & {
  side: Side;
  /** "tomorrow", "in 3 days": when the next card is due. */
  nextDue?: string;
  onNewLimit: (n: number) => void;
}) {
  const todo = counts.due + counts.new > 0;
  const { label, act } = actionOf({ counts, newLimit, onTrain, onPractise });
  useKeyboardShortcut("t", act);

  return (
    <Scene name="opening" aria-label="Training">
      <SceneContext>
        {sideWord(side)} repertoire, {plural(counts.total, "move")}
      </SceneContext>
      <h1>
        {counts.due > 0
          ? `${plural(counts.due, "move")} to review`
          : counts.new > 0
            ? `${plural(counts.new, "new move")} to learn`
            : "All caught up"}
      </h1>
      <SceneText>
        {todo
          ? "Lines start at the first move. You are asked for your moves, and the ones you miss come back."
          : nextDue
            ? `The next review is ${nextDue}. Practising early only changes when the moves you miss come back.`
            : "Nothing is scheduled."}
      </SceneText>
      <SceneFacts>
        {(["due", "new", "learned"] as const).map((state) => (
          <span key={state}>
            <UiIcon name={STATE_ICON[state]} size={17} />
            {counts[state]} {STATE_WORD[state].toLowerCase()}
          </span>
        ))}
      </SceneFacts>
      {counts.new > 0 && (
        <SceneFacts>
          <span id="new-limit">New moves per session</span>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={newLimit}
            onChange={(_, value: number | null) => value && onNewLimit(value)}
            aria-labelledby="new-limit"
          >
            {NEW_LIMITS.map((n) => (
              <ToggleButton key={n} value={n}>
                {n}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        </SceneFacts>
      )}
      <Box sx={{ [PHONE]: { display: "none" } }}>
        <SceneActions>
          <Button
            variant="contained"
            color="wood"
            size="hero"
            onClick={act}
            aria-keyshortcuts="T"
          >
            {label}
            <KeyHint keys={["T"]} tone="onAccent" />
          </Button>
        </SceneActions>
      </Box>
    </Scene>
  );
}
