import { useSetAtom } from "jotai";
import { useEffect } from "react";
import {
  isOnline,
  registerServiceWorker,
  subscribeOnline,
} from "@/lib/offline";
import { requestPersistentStorage } from "@/lib/storage/persist";
import {
  getSyncStatus,
  startAutoSync,
  subscribeSyncStatus,
} from "@/lib/sync/service";
import {
  getChessComStatus,
  startChessComAutoSync,
  subscribeChessComStatus,
} from "./chessComSync";
import { appStatusAtom } from "./states";
import { useBackgroundReview } from "@/sections/coach/backgroundReview";
import { startSettingsMirror } from "@/sections/settings/syncedSettings";

const safely = (label: string, fn: () => unknown) => {
  try {
    const result = fn();
    if (result instanceof Promise) {
      result.catch((error) => console.error(`${label} failed`, error));
    }
  } catch (error) {
    console.error(`${label} failed`, error);
  }
};

/**
 * Mounted once by the layout. Background services: persistent storage
 * request, service worker (production only), GitHub sync when configured,
 * the chess.com import when a username is saved, and the app status atom. Renders nothing and never throws.
 */
export default function AppServices() {
  const setStatus = useSetAtom(appStatusAtom);
  useBackgroundReview();

  useEffect(() => {
    const cleanups: (() => void)[] = [];

    safely("Status", () => {
      setStatus((s) => ({
        ...s,
        online: isOnline(),
        sync: getSyncStatus(),
        chessCom: getChessComStatus(),
      }));
      cleanups.push(
        subscribeOnline((online) => setStatus((s) => ({ ...s, online })))
      );
      cleanups.push(
        subscribeSyncStatus((sync) => setStatus((s) => ({ ...s, sync })))
      );
    });

    safely("chess.com status", () => {
      cleanups.push(
        subscribeChessComStatus((chessCom) =>
          setStatus((s) => ({ ...s, chessCom }))
        )
      );
    });

    safely("Persistent storage request", () => requestPersistentStorage());

    safely("Service worker", () =>
      registerServiceWorker().then((ready) => {
        if (ready) setStatus((s) => ({ ...s, offlineReady: true }));
      })
    );

    // Before sync, so the usernames and appearance records exist when it pushes.
    safely("Settings mirror", () => {
      cleanups.push(startSettingsMirror());
    });

    safely("Sync", () => {
      cleanups.push(startAutoSync());
    });

    safely("chess.com import", () => {
      cleanups.push(startChessComAutoSync());
    });

    return () => {
      for (const cleanup of cleanups) {
        try {
          cleanup();
        } catch {
          // Ignore.
        }
      }
    };
  }, [setStatus]);

  return null;
}
