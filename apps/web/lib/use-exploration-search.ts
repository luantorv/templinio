// SPDX-License-Identifier: AGPL-3.0-only

"use client";

import { useSyncExternalStore } from "react";
import { explorationSearchForPath } from "./exploration-url";

const changeEvent = "templinio:exploration-change";

function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  window.addEventListener(changeEvent, listener);
  return () => {
    window.removeEventListener("popstate", listener);
    window.removeEventListener(changeEvent, listener);
  };
}

function getSnapshot() {
  return explorationSearchForPath(window.location.pathname, window.location.search);
}

export function useExplorationSearch() {
  return useSyncExternalStore(subscribe, getSnapshot, () => "");
}

export function writeExplorationSearch(search: string, replace = false) {
  const href = `${window.location.pathname}${search}${window.location.hash}`;
  if (href === `${window.location.pathname}${window.location.search}${window.location.hash}`) return;
  window.history[replace ? "replaceState" : "pushState"](null, "", href);
  window.dispatchEvent(new Event(changeEvent));
}
