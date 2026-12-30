// SPDX-License-Identifier: AGPL-3.0-only

export const timelineQueryKeys = ["cycles", "milestones", "zoom", "cursor", "milestone"] as const;
const explorationQueryKeys = [
  "q", "technology", "kind", "depth", "relationship", "event", ...timelineQueryKeys,
] as const;

export function patchExplorationSearch(search: string, patch: Record<string, string | null>) {
  const parameters = new URLSearchParams(search);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) parameters.delete(key);
    else parameters.set(key, value);
  }
  const query = parameters.toString();
  return query ? `?${query}` : "";
}

export function explorationSearchForPath(pathname: string, search: string) {
  const technologyId = /^\/atlas\/([^/]+)(?:\/|$)/.exec(pathname)?.[1];
  if (!technologyId) return search;
  const parameters = new URLSearchParams(search);
  if (parameters.has("technology") && parameters.get("technology") !== technologyId) {
    [...timelineQueryKeys, "relationship", "event"].forEach((key) => parameters.delete(key));
  }
  parameters.set("technology", technologyId);
  return `?${parameters}`;
}

/** Carry only exploration state; destination parameters and technology paths take priority. */
export function explorationHref(href: string, search: string) {
  const [pathAndQuery, hash] = href.split("#", 2);
  const [pathname, query] = pathAndQuery.split("?", 2);
  const securityRoute = pathname === "/security" || pathname.startsWith("/security/");
  if (!securityRoute && pathname !== "/atlas" && pathname !== "/constellation" && !pathname.startsWith("/atlas/")) return href;
  const current = new URLSearchParams(search);
  const destination = new URLSearchParams(query);
  const parameters = new URLSearchParams();
  explorationQueryKeys.forEach((key) => {
    const value = current.get(key);
    if (value !== null) parameters.set(key, value);
  });
  if (securityRoute) {
    for (const key of ["advisory", "severity"]) {
      const value = current.get(key);
      if (value) parameters.set(key, value);
    }
  }
  const technologyId = /^\/atlas\/([^/]+)(?:\/|$)/.exec(pathname)?.[1]
    ?? destination.get("technology");
  if (technologyId && technologyId !== current.get("technology")) {
    [...timelineQueryKeys, "relationship", "event"].forEach((key) => parameters.delete(key));
  }
  destination.forEach((value, key) => parameters.set(key, value));
  if (technologyId) parameters.set("technology", technologyId);
  if (destination.has("event")) parameters.delete("relationship");
  if (destination.has("relationship")) parameters.delete("event");
  const result = parameters.toString();
  return `${pathname}${result ? `?${result}` : ""}${hash === undefined ? "" : `#${hash}`}`;
}
