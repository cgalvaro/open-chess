// Page and theme transitions on the View Transitions API. Where the browser
// lacks it, or the owner asks for less motion, the change just happens.
import Router from "next/router";
import { flushSync } from "react-dom";

type ViewTransition = {
  ready: Promise<void>;
  finished: Promise<void>;
  updateCallbackDone: Promise<void>;
};
type StartViewTransition = (
  update: () => void | Promise<void>
) => ViewTransition;

/** The longest the old page may stay frozen while the next one loads, ms. */
const MAX_FREEZE = 600;
/** How long a click waits for code that is still being fetched, ms. */
const MAX_PREFETCH = 180;

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export const prefersReducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

const starter = (): StartViewTransition | undefined => {
  if (typeof document === "undefined" || document.hidden) return undefined;
  if (prefersReducedMotion()) return undefined;
  const start = (document as { startViewTransition?: StartViewTransition })
    .startViewTransition;
  return start?.bind(document);
};

const quiet = (vt: ViewTransition) => {
  // A skipped transition rejects these; the change itself still happened.
  vt.ready.catch(() => undefined);
  vt.finished.catch(() => undefined);
  vt.updateCallbackDone.catch(() => undefined);
};

/** Where a pushed URL leads, without its query. */
export const targetPath = (
  url: string | { pathname?: string | null }
): string | undefined => {
  if (typeof url !== "string") return url.pathname ?? undefined;
  if (!url.startsWith("/")) return undefined;
  const path = url.split(/[?#]/)[0].replace(/\/+$/, "");
  return path || "/";
};

/**
 * A board keeps its identity across pages: the page's own board, or the small
 * one inside the link just pressed, turns into the next page's board.
 */
const nameBoard = (el: HTMLElement | null | undefined, name: string) => {
  if (el?.isConnected) el.style.viewTransitionName = name;
};
const pageBoard = () =>
  document.querySelector<HTMLElement>("[data-board-frame]");
let pressedBoard: HTMLElement | null = null;

const markPressedBoard = (event: MouseEvent) => {
  const link = (event.target as Element | null)?.closest?.("a[href]");
  pressedBoard = link?.querySelector<HTMLElement>("[data-mini-board]") ?? null;
};

type Push = (typeof Router)["push"];
type PatchedRouter = NonNullable<(typeof Router)["router"]> & {
  hasMotion?: boolean;
};

/**
 * Wraps the router's push once, so links and code navigate the same way: the
 * old page is captured first and the new one is revealed when it has rendered.
 * A change of query on the same page never animates.
 */
export const installRouteTransitions = (): void => {
  Router.ready(() => {
    const router = Router.router as PatchedRouter | null;
    if (!router || router.hasMotion) return;
    router.hasMotion = true;
    document.addEventListener("click", markPressedBoard, true);
    const push = router.push.bind(router) as Push;
    router.push = async (url, as, options) => {
      const path = targetPath(url);
      const start = starter();
      if (!start || !path || path === router.pathname || options?.shallow)
        return push(url, as, options);

      const board = pressedBoard;
      pressedBoard = null;
      await Promise.race([
        router.prefetch(path).catch(() => undefined),
        wait(MAX_PREFETCH),
      ]);
      const from = pageBoard() ?? board;
      nameBoard(from, "board");
      let to: HTMLElement | null = null;

      return new Promise<boolean>((resolve, reject) => {
        const vt = start(() => {
          const done = push(url, as, options);
          done.then(resolve, reject);
          return Promise.race([
            done.then(
              () => undefined,
              () => undefined
            ),
            wait(MAX_FREEZE),
          ]).then(() => {
            nameBoard(from, "");
            to = pageBoard();
            nameBoard(to, "board");
          });
        });
        quiet(vt);
        void vt.finished
          .catch(() => undefined)
          .then(() => {
            nameBoard(from, "");
            nameBoard(to, "");
          });
      });
    };
  });
};

/**
 * Changes the theme behind a circle that opens from the pressed control.
 * `from` is the point in the viewport where it starts.
 */
export const revealTheme = (
  change: () => void,
  from: { x: number; y: number }
): void => {
  const start = starter();
  if (!start) {
    change();
    return;
  }
  const root = document.documentElement;
  root.dataset.reveal = "theme";
  const vt = start(() => flushSync(change));
  quiet(vt);
  vt.ready
    .then(() => {
      const radius = Math.hypot(
        Math.max(from.x, window.innerWidth - from.x),
        Math.max(from.y, window.innerHeight - from.y)
      );
      const at = `at ${from.x}px ${from.y}px`;
      root.animate(
        { clipPath: [`circle(0px ${at})`, `circle(${radius}px ${at})`] },
        {
          duration: 520,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
          pseudoElement: "::view-transition-new(root)",
        }
      );
    })
    .catch(() => undefined);
  void vt.finished
    .catch(() => undefined)
    .then(() => {
      delete root.dataset.reveal;
    });
};
