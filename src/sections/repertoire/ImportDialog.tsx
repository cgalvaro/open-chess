import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Radio,
  RadioGroup,
  TextField,
} from "@mui/material";
import { useDeferredValue, useMemo, useState } from "react";
import {
  parseRepertoirePgn,
  planImport,
  sideWord,
  turnOf,
  type ImportPlan,
  type RepertoireGraph,
} from "@/lib/repertoire";
import { ErrorNote, Text } from "./ui";
import { plural } from "./words";

/** Reads a PGN with variations into one side, and says what it will do first. */
export function ImportDialog({
  open,
  graph,
  onClose,
  onImport,
}: {
  open: boolean;
  graph: RepertoireGraph;
  onClose: () => void;
  onImport: (plan: ImportPlan) => void;
}) {
  const [text, setText] = useState("");
  const [prefer, setPrefer] = useState<"mine" | "file">("mine");
  const [fileError, setFileError] = useState(false);
  const pending = useDeferredValue(text);
  const parsed = useMemo(
    () =>
      pending.trim() ? parseRepertoirePgn(pending, graph.side) : undefined,
    [pending, graph.side]
  );
  const plan = useMemo(
    () => (parsed ? planImport(graph, parsed, prefer, new Date()) : undefined),
    [graph, parsed, prefer]
  );
  const choices = parsed?.moves.some(
    (m) => turnOf(m.key) === graph.side && !m.main
  );
  const colour = sideWord(graph.side);
  const left = [
    parsed?.unreadable
      ? `${plural(parsed.unreadable, "game")} could not be read`
      : undefined,
    parsed?.setUp
      ? `${plural(parsed.setUp, "game")} from a set-up position left out`
      : undefined,
    parsed?.cut ? "moves after move 20 left out" : undefined,
  ].filter(Boolean);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="import-repertoire-title"
      maxWidth="sm"
      fullWidth
    >
      <DialogTitle id="import-repertoire-title">
        Import into {colour}
      </DialogTitle>
      <DialogContent sx={{ display: "grid", gap: "var(--space-md)" }}>
        <Text>
          Paste a PGN, or choose a file. Variations and several games are read
          as one repertoire, and comments become notes.
        </Text>
        <Button variant="outlined" component="label">
          Choose a file
          <input
            type="file"
            accept=".pgn,.txt"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              file
                ?.text()
                .then((content) => {
                  setFileError(false);
                  setText(content);
                })
                .catch(() => setFileError(true));
            }}
          />
        </Button>
        {fileError && <ErrorNote>That file could not be read.</ErrorNote>}
        <TextField
          label="PGN"
          value={text}
          onChange={(e) => setText(e.target.value)}
          multiline
          minRows={5}
          maxRows={10}
          fullWidth
        />
        {parsed && plan && (
          <div role="status">
            <Text>
              {parsed.moves.length === 0
                ? "No moves were found in this text."
                : `${plural(plan.added, "new move")} from ${plural(parsed.games, "game")}, ${plan.addedOwn} of them yours.${plan.conflicts ? ` In ${plural(plan.conflicts, "position")} you already play something else.` : ""}`}
              {choices &&
                " Where the file gives you two moves, the first is yours and the others are set aside."}
              {left.length > 0 && ` Note: ${left.join(", ")}.`}
            </Text>
          </div>
        )}
        {plan && plan.conflicts > 0 && (
          <RadioGroup
            value={prefer}
            onChange={(e) => setPrefer(e.target.value as "mine" | "file")}
            aria-label="Which move to keep"
          >
            <FormControlLabel
              value="mine"
              control={<Radio />}
              label="Keep my moves, set the others aside"
            />
            <FormControlLabel
              value="file"
              control={<Radio />}
              label="Use the moves of the file, set mine aside"
            />
          </RadioGroup>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={onClose}>
          Cancel
        </Button>
        <Button
          variant="contained"
          disabled={!plan || plan.change.put.length === 0}
          onClick={() => {
            if (!plan) return;
            onImport(plan);
            setText("");
          }}
        >
          Import
        </Button>
      </DialogActions>
    </Dialog>
  );
}
