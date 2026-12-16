import { Box, Button, TextField } from "@mui/material";
import { useAtom } from "jotai";
import { KeyboardEvent, useEffect, useRef, useState } from "react";
import { NodeId, setComment } from "@/lib/tree";
import { treeAtom } from "../states";
import { displayComment, mergeComment } from "./comments";

interface Props {
  nodeId: NodeId;
  initial?: string;
  onDone: () => void;
}

/**
 * Inline editor for the comment after a move. Enter saves, Shift+Enter
 * starts a new line, Escape cancels. An empty comment removes it.
 */
export default function CommentEditor({ nodeId, initial, onDone }: Props) {
  const [tree, setTree] = useAtom(treeAtom);
  const [text, setText] = useState(displayComment(initial) ?? "");
  const ref = useRef<HTMLDivElement>(null);

  // Bring the whole editor, buttons included, into view in the list.
  useEffect(() => {
    ref.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  const save = () => {
    setTree(setComment(tree, nodeId, mergeComment(text, initial)));
    onDone();
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      save();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onDone();
    }
  };

  return (
    <Box
      ref={ref}
      sx={{
        display: "grid",
        gap: "var(--space-xs)",
        padding: "var(--space-xs) var(--space-sm) var(--space-sm)",
      }}
    >
      <TextField
        autoFocus
        multiline
        minRows={2}
        maxRows={6}
        size="small"
        placeholder="What is the idea here?"
        slotProps={{ htmlInput: { "aria-label": "Comment" } }}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        onFocus={(e) => {
          const el = e.target as HTMLTextAreaElement;
          el.setSelectionRange(el.value.length, el.value.length);
        }}
      />
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-xs)",
          flexWrap: "wrap",
        }}
      >
        <Button size="small" variant="outlined" onClick={save}>
          Save comment
        </Button>
        <Button size="small" variant="text" onClick={onDone}>
          Cancel
        </Button>
        <Box
          component="span"
          sx={{
            marginLeft: "auto",
            fontSize: "var(--text-xs)",
            color: "var(--color-muted)",
          }}
        >
          Enter saves, Esc cancels
        </Box>
      </Box>
    </Box>
  );
}
