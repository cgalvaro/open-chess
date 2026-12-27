import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Snackbar,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { useRouter } from "next/router";
import { useMemo, useState, type ReactNode } from "react";
import { Scene, SceneContext, UiIcon } from "@/components/ui";
import { positionKey } from "@/lib/explorer";
import {
  applyChange,
  exportRepertoirePgn,
  isEmptyChange,
  planLine,
  planLines,
  planNote,
  planRemoval,
  sideWord,
  type Change,
  type RemovalPlan,
  type Side,
  type Starter,
} from "@/lib/repertoire";
import { Builder } from "./Builder";
import { useMasterData, useNow, useOwnerGames, useRepertoire } from "./hooks";
import { ImportDialog } from "./ImportDialog";
import { Overview } from "./Overview";
import { placeHref, readPlace } from "./path";
import { StarterCards, StartScreen } from "./StartScreen";
import { Trainer } from "./Trainer";
import { ErrorNote, Loading, Text, ViewHead } from "./ui";
import { plural } from "./words";

interface Toast {
  id: number;
  text: string;
  undo?: Change;
}

const download = (name: string, text: string) => {
  const url = URL.createObjectURL(
    new Blob([text], { type: "application/x-chess-pgn" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function Ask({
  open,
  title,
  children,
  confirm,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirm: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby="repertoire-ask"
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id="repertoire-ask">{title}</DialogTitle>
      <DialogContent>
        <Text>{children}</Text>
      </DialogContent>
      <DialogActions>
        <Button variant="text" onClick={onClose} sx={{ minHeight: 44 }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="error"
          onClick={onConfirm}
          sx={{ minHeight: 44 }}
        >
          {confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export default function RepertoirePage() {
  const router = useRouter();
  const place = useMemo(() => readPlace(router.query), [router.query]);
  const { side, view, line, practice } = place;
  const now = useNow();
  const repertoire = useRepertoire(side);
  const { graph, cards } = repertoire;
  const master = useMasterData(graph);
  const games = useOwnerGames();

  const [horizon, setHorizon] = useState(6);
  const [newLimit, setNewLimit] = useState(10);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const [dialog, setDialog] = useState<"import" | "starters" | "clear">();
  const [removal, setRemoval] = useState<{ san: string; plan: RemovalPlan }>();
  const [toast, setToast] = useState<Toast>();
  const [toastOpen, setToastOpen] = useState(false);

  const go = (to: Parameters<typeof placeHref>[0], replace = false) => {
    const href = placeHref(to);
    void router[replace ? "replace" : "push"](href, undefined, {
      shallow: true,
      scroll: !replace,
    });
  };
  const open = (sans: string[]) => go({ side, view: "build", sans });
  const overview = () => go({ side });

  const say = (text: string, undo?: Change) => {
    setToast({ id: Date.now(), text, undo });
    setToastOpen(true);
  };
  /** Writes a change; the message comes with an undo. */
  const apply = (change: Change, text?: string) => {
    if (isEmptyChange(change)) return;
    applyChange(change)
      .then((undo) => {
        if (text) say(text, undo);
      })
      .catch(() => say("That could not be saved on this device."));
  };

  const addLines = (lines: string[][]) => {
    const at = new Date();
    const change = planLines(graph, lines, at);
    const [swapped] =
      lines.length === 1 ? planLine(graph, lines[0], at).setAside : [];
    const now = swapped
      ? change.put.find((p) => p.data.key === swapped.key)?.data.uci
      : undefined;
    apply(
      change,
      swapped && now
        ? `Your move changed. ${swapped.san} is set aside with its lines.`
        : lines.length > 1
          ? `${plural(lines.length, "reply", "replies")} added`
          : undefined
    );
  };
  const remove = (id: string) => {
    const move = graph.moves.get(id);
    if (!move) return;
    const plan = planRemoval(graph, id);
    if (plan.ownAfter > 0) setRemoval({ san: move.san, plan });
    else apply(plan.change, `${move.san} removed`);
  };
  const addStarter = (starter: Starter) => {
    setDialog(undefined);
    const change = planLines(graph, starter.lines, new Date());
    const own = change.put.filter((p) => p.data.mainAt).length;
    if (isEmptyChange(change)) say("You already have all of it");
    else
      apply(change, `${starter.name} added, ${plural(own, "move")} to learn`);
  };

  const colour = sideWord(side);
  const empty = graph.ownMoves.length === 0 && graph.moves.size === 0;
  const waiting = repertoire.loading || !router.isReady;

  const menuItem = (
    icon: Parameters<typeof UiIcon>[0]["name"],
    label: string,
    onClick: () => void,
    disabled = false
  ) => (
    <MenuItem
      disabled={disabled}
      onClick={() => {
        setMenu(null);
        onClick();
      }}
      sx={{ minHeight: 44 }}
    >
      <ListItemIcon>
        <UiIcon name={icon} size={20} />
      </ListItemIcon>
      {label}
    </MenuItem>
  );

  const toolbar = (
    <Box
      sx={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "var(--space-xs)",
        marginBlock: "var(--space-lg) var(--region-gap)",
      }}
    >
      <ToggleButtonGroup
        exclusive
        value={side}
        onChange={(_, value: Side | null) => value && go({ side: value }, true)}
        aria-label="Side"
        sx={{ marginRight: "auto" }}
      >
        <ToggleButton value="w">White</ToggleButton>
        <ToggleButton value="b">Black</ToggleButton>
      </ToggleButtonGroup>
      {!empty && (
        <Button variant="outlined" onClick={() => open([])}>
          Build
        </Button>
      )}
      <IconButton
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={Boolean(menu)}
        onClick={(e) => setMenu(e.currentTarget)}
        sx={{ width: 44, height: 44 }}
      >
        <UiIcon name="more" size={22} />
      </IconButton>
    </Box>
  );

  const body = () => {
    if (repertoire.error)
      return (
        <ErrorNote>
          Your repertoire could not be read. {repertoire.error.message}
        </ErrorNote>
      );
    if (waiting)
      return view === "overview" ? (
        <>
          <Scene name="opening" aria-busy aria-label="Training">
            <SceneContext>{colour} repertoire</SceneContext>
            <h1>Opening your repertoire</h1>
          </Scene>
          {toolbar}
          <Loading label="Loading your repertoire" heights={[116, 340]} />
        </>
      ) : (
        <Loading label="Loading your repertoire" heights={[44, 480]} />
      );
    if (view === "build")
      return (
        <Builder
          key={side}
          repertoire={repertoire}
          master={master}
          games={games}
          line={line}
          onPath={(sans) => go({ side, view: "build", sans }, true)}
          onBack={overview}
          onAddLines={addLines}
          onRemove={remove}
          onNote={(move, note) => apply(planNote(move, note))}
          onTrainHere={() => go({ side, view: "train", sans: line.sans })}
        />
      );
    if (view === "train" && !empty) {
      // The replies are weighted by the master games, so wait for them, or for
      // the news that they cannot be read.
      if (!master.settled && !master.error)
        return (
          <>
            <ViewHead title={`Train as ${colour}`} onBack={overview} />
            <Loading label="Preparing the session" heights={[320, 96]} />
          </>
        );
      return (
        <Trainer
          key={`${side} ${line.sans.join(" ")} ${practice}`}
          graph={graph}
          shares={master.settled?.shares ?? new Map()}
          cards={cards}
          now={now}
          newLimit={newLimit}
          practice={practice}
          under={
            line.sans.length
              ? positionKey(line.fens[line.fens.length - 1])
              : undefined
          }
          onBack={overview}
          onOpen={open}
        />
      );
    }
    return empty ? (
      <StartScreen
        side={side}
        toolbar={toolbar}
        onPick={addStarter}
        onBuild={() => open([])}
        onImport={() => setDialog("import")}
      />
    ) : (
      <Overview
        toolbar={toolbar}
        repertoire={repertoire}
        master={master}
        games={games}
        now={now}
        horizon={horizon}
        onHorizon={setHorizon}
        newLimit={newLimit}
        onNewLimit={setNewLimit}
        onTrain={() => go({ side, view: "train" })}
        onPractise={() => go({ side, view: "train", practice: true })}
        onOpen={open}
        onFill={(items) => {
          const change = planLines(
            graph,
            items.map(({ gap, uci }) => [
              ...gap.ucis,
              ...(gap.reply ? [gap.reply.uci] : []),
              uci,
            ]),
            new Date()
          );
          apply(
            change,
            items.length === 1 ? "Gap filled" : `${items.length} gaps filled`
          );
        }}
      />
    );
  };

  return (
    <>
      <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {menuItem("book", "Add a starter", () => setDialog("starters"))}
        {menuItem("upload", "Import PGN", () => setDialog("import"))}
        {menuItem(
          "share",
          "Export PGN",
          () =>
            download(
              `repertoire-${colour.toLowerCase()}.pgn`,
              exportRepertoirePgn(graph, master.settled?.shares)
            ),
          empty
        )}
        {menuItem("trash", `Clear ${colour}`, () => setDialog("clear"), empty)}
      </Menu>

      {body()}

      <ImportDialog
        open={dialog === "import"}
        graph={graph}
        onClose={() => setDialog(undefined)}
        onImport={(plan) => {
          setDialog(undefined);
          apply(plan.change, `${plural(plan.added, "move")} imported`);
        }}
      />
      <Dialog
        open={dialog === "starters"}
        onClose={() => setDialog(undefined)}
        aria-labelledby="repertoire-starters"
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle id="repertoire-starters">
          Add a starter for {colour}
        </DialogTitle>
        <DialogContent sx={{ display: "grid", gap: "var(--space-md)" }}>
          <Text>
            Its moves become yours where they differ. The moves they replace are
            set aside, not deleted.
          </Text>
          <StarterCards side={side} onPick={addStarter} />
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setDialog(undefined)}>
            Cancel
          </Button>
        </DialogActions>
      </Dialog>
      <Ask
        open={dialog === "clear"}
        title={`Clear the ${colour} repertoire?`}
        confirm="Clear"
        onClose={() => setDialog(undefined)}
        onConfirm={() => {
          setDialog(undefined);
          apply(
            { put: [], remove: [...graph.moves.keys()] },
            `${colour} repertoire cleared`
          );
        }}
      >
        All {graph.moves.size} moves are removed. Your training schedule is kept
        in case you add them again.
      </Ask>
      <Ask
        open={Boolean(removal)}
        title={`Remove ${removal?.san ?? "this move"}?`}
        confirm="Remove"
        onClose={() => setRemoval(undefined)}
        onConfirm={() => {
          if (removal) apply(removal.plan.change, `${removal.san} removed`);
          setRemoval(undefined);
        }}
      >
        {plural(removal?.plan.ownAfter ?? 0, "move")} of yours can only be
        reached through it and will go too. Positions you also reach another way
        stay.
        {removal?.plan.successor &&
          ` ${removal.plan.successor.san} becomes your move again.`}
      </Ask>
      <Snackbar
        key={toast?.id}
        open={toastOpen}
        autoHideDuration={7000}
        onClose={(_, reason) => reason !== "clickaway" && setToastOpen(false)}
        message={toast?.text}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        action={
          toast?.undo ? (
            <Button
              color="inherit"
              // The snackbar is dark: a text button's own ink would vanish.
              sx={{ "&&": { color: "inherit" } }}
              onClick={() => {
                setToastOpen(false);
                if (toast.undo) apply(toast.undo);
              }}
            >
              Undo
            </Button>
          ) : undefined
        }
        sx={{ bottom: { xs: 168, md: 24 } }}
      />
    </>
  );
}
