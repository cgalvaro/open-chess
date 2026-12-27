import { Dialog, useMediaQuery } from "@mui/material";
import { styled } from "@mui/material/styles";
import { useAtom } from "jotai";
import { useRouter } from "next/router";
import {
  Fragment,
  KeyboardEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { UiIcon, VisuallyHidden } from "@/components/ui";
import { search } from "@/lib/command/match";
import { useCatalogue } from "@/lib/lessons";
import { soundVolumeAtom, DEFAULT_SOUND_VOLUME } from "@/lib/sounds";
import { listGames, type StoredGame } from "@/lib/storage/games";
import { startReviewing, useReviewer } from "@/sections/coach/backgroundReview";
import { readKnownUsernames } from "@/sections/games/gameSummary";
import { useThemeMode } from "@/theme";
import {
  courseCommands,
  gameCommands,
  GROUP_ORDER,
  pageCommands,
  puzzleCommands,
  settingCommands,
  type Command,
} from "./commands";

const Field = styled("div")({
  display: "flex",
  alignItems: "center",
  gap: "var(--space-sm)",
  padding: "0 var(--space-lg)",
  minHeight: 64,
  borderBottom: "1px solid var(--color-rule-2)",
  color: "var(--color-muted)",
  "& input": {
    flex: 1,
    minWidth: 0,
    height: 63,
    border: "none",
    outline: "none",
    background: "transparent",
    font: "inherit",
    fontSize: "var(--text-lg)",
    color: "var(--color-ink)",
    "&::placeholder": { color: "var(--color-muted)", opacity: 1 },
  },
});

const List = styled("div")({
  overflowY: "auto",
  overscrollBehavior: "contain",
  padding: "var(--space-xs) var(--space-sm) var(--space-sm)",
  "& .group": {
    padding: "var(--space-sm) var(--space-sm) var(--space-2xs)",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
});

const Option = styled("div")({
  display: "grid",
  gridTemplateColumns: "20px minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "var(--space-sm)",
  minHeight: 44,
  padding: "var(--space-2xs) var(--space-sm)",
  borderRadius: "var(--radius-control)",
  fontSize: "var(--text-md)",
  color: "var(--color-ink)",
  cursor: "pointer",
  "& svg": { color: "var(--color-muted)" },
  "& .title": {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  "& .note": {
    maxWidth: "18ch",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    fontSize: "var(--text-sm)",
    color: "var(--color-muted)",
  },
  "&[aria-selected='true']": {
    background: "var(--color-accent-soft)",
    color: "var(--color-accent-soft-ink)",
    "& svg, & .note": { color: "inherit" },
  },
});

const None = styled("p")({
  margin: 0,
  padding: "var(--space-lg) var(--space-sm)",
  fontSize: "var(--text-md)",
  lineHeight: 1.5,
  color: "var(--color-ink-2)",
});

/** With nothing typed: where to go, what to do and the last games. */
const AT_REST: Partial<Record<Command["group"], number>> = {
  "Go to": 9,
  Do: 4,
  Games: 4,
};
const PER_GROUP = 6;

function Contents({ close }: { close: () => void }) {
  const router = useRouter();
  const listId = useId();
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const [games, setGames] = useState<StoredGame[]>([]);
  const catalogue = useCatalogue().data;
  const { mode, setPreference } = useThemeMode();
  const [volume, setVolume] = useAtom(soundVolumeAtom);
  const reviewing = useReviewer().state === "running";

  useEffect(() => {
    let active = true;
    listGames().then(
      (all) => active && setGames(all),
      () => undefined
    );
    return () => {
      active = false;
    };
  }, []);

  const commands = useMemo((): Command[] => {
    const actions: Command[] = [
      {
        id: "do:play",
        group: "Do",
        title: "Play a game",
        words: "bot opponent new",
        icon: "swords",
        href: "/play",
      },
      {
        id: "do:mode",
        group: "Do",
        title: mode === "dark" ? "Switch to light mode" : "Switch to dark mode",
        words: "theme night appearance",
        icon: mode === "dark" ? "sun" : "moon",
        run: () => setPreference(mode === "dark" ? "light" : "dark"),
      },
      {
        id: "do:sound",
        group: "Do",
        title: volume ? "Turn the sounds off" : "Turn the sounds on",
        words: "mute volume silence",
        icon: volume ? "close" : "check",
        run: () => setVolume(volume ? 0 : DEFAULT_SOUND_VOLUME),
      },
      ...(reviewing
        ? []
        : [
            {
              id: "do:review",
              group: "Do" as const,
              title: "Review your games in the background",
              words: "engine analyse coach",
              icon: "cpu" as const,
              href: "/coach",
              run: startReviewing,
            },
          ]),
    ];
    return [
      ...pageCommands(),
      ...actions,
      ...settingCommands(),
      ...courseCommands(catalogue),
      ...puzzleCommands(),
      ...gameCommands(games, readKnownUsernames(), new Date()),
    ];
  }, [mode, setPreference, volume, setVolume, reviewing, catalogue, games]);

  const groups = useMemo(() => {
    const found = search(commands, query);
    const rested = !query.trim();
    // The group with the best match leads.
    const order = rested
      ? GROUP_ORDER
      : [...new Set(found.map((c) => c.group))];
    return order
      .map((group) => ({
        group,
        items: found
          .filter((c) => c.group === group)
          .slice(0, rested ? (AT_REST[group] ?? 0) : PER_GROUP),
      }))
      .filter((g) => g.items.length);
  }, [commands, query]);
  const flat = groups.flatMap((g) => g.items);
  const at = Math.min(index, flat.length - 1);

  const choose = (command: Command | undefined) => {
    if (!command) return;
    close();
    command.run?.();
    if (command.href) void router.push(command.href);
  };

  useEffect(() => {
    list.current
      ?.querySelector("[aria-selected='true']")
      ?.scrollIntoView({ block: "nearest" });
  }, [at, query]);

  const onKeyDown = (e: KeyboardEvent) => {
    const step =
      e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : undefined;
    if (step && flat.length) {
      e.preventDefault();
      setIndex((at + step + flat.length) % flat.length);
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      choose(flat[at]);
    }
  };

  return (
    <>
      <Field>
        <UiIcon name="search" size={20} />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIndex(0);
          }}
          onKeyDown={onKeyDown}
          placeholder="Find a lesson, a theme, a game"
          aria-label="Search the app"
          role="combobox"
          aria-expanded
          aria-controls={listId}
          aria-activedescendant={flat[at] ? `${listId}-${at}` : undefined}
          autoComplete="off"
          spellCheck={false}
        />
      </Field>
      <VisuallyHidden role="status">
        {query.trim() ? `${flat.length} results` : ""}
      </VisuallyHidden>
      <List ref={list} id={listId} role="listbox" aria-label="Results">
        {groups.map(({ group, items }) => (
          <Fragment key={group}>
            <div className="group" role="presentation">
              {group}
            </div>
            {items.map((command) => {
              const i = flat.indexOf(command);
              return (
                <Option
                  key={command.id}
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={i === at}
                  onPointerMove={() => i !== at && setIndex(i)}
                  onClick={() => choose(command)}
                >
                  <UiIcon name={command.icon} size={18} />
                  <span className="title">{command.title}</span>
                  {command.note ? (
                    <span className="note">{command.note}</span>
                  ) : (
                    <span />
                  )}
                </Option>
              );
            })}
          </Fragment>
        ))}
        {!flat.length && (
          <None>
            Nothing called “{query.trim()}”. Try the name of an opening, a
            tactic or a player you met.
          </None>
        )}
      </List>
    </>
  );
}

/** The command palette. Loaded the first time it opens. */
export default function Palette({
  open,
  close,
}: {
  open: boolean;
  close: () => void;
}) {
  const phone = useMediaQuery("(max-width: 599.95px)");
  return (
    <Dialog
      open={open}
      onClose={close}
      fullScreen={phone}
      fullWidth
      maxWidth="sm"
      aria-label="Search the app"
      sx={{ "& .MuiDialog-container": { alignItems: "flex-start" } }}
      slotProps={{
        paper: {
          sx: phone
            ? undefined
            : { mt: "12vh", maxHeight: "min(66vh, 560px)", overflow: "hidden" },
        },
      }}
    >
      <Contents close={close} />
      {phone && (
        <CloseBar type="button" onClick={close}>
          Close
        </CloseBar>
      )}
    </Dialog>
  );
}

const CloseBar = styled("button")({
  marginTop: "auto",
  minHeight: 56,
  border: "none",
  borderTop: "1px solid var(--color-rule-2)",
  background: "var(--color-surface)",
  font: "inherit",
  fontWeight: 600,
  color: "var(--color-ink)",
  cursor: "pointer",
});
