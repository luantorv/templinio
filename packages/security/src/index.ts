// SPDX-License-Identifier: AGPL-3.0-only

import { parse, validRange, type SemVer } from "semver";

export type RangeMatch = "confirmed" | "potential" | "not_affected" | "unknown";

function exactVersion(value: unknown): SemVer | null {
  if (typeof value !== "string" || value.startsWith("v") || value.trim() !== value) {
    return null;
  }
  const version = parse(value);
  // node-semver compares numeric prerelease identifiers as JS numbers.
  if (version?.prerelease.some((id) => typeof id === "string" && /^\d+$/.test(id))) {
    return null;
  }
  return version;
}

type Boundary = {
  kind: "introduced" | "fixed" | "last_affected";
  version: SemVer;
};

function matchRange(version: SemVer, range: unknown): RangeMatch {
  if (!range || typeof range !== "object" || !("type" in range)) return "unknown";
  if (!("events" in range) || !Array.isArray(range.events) || range.events.length === 0) {
    return "unknown";
  }
  if (range.type === "GIT" || range.type === "ECOSYSTEM") return "potential";
  if (range.type !== "SEMVER") return "unknown";

  const boundaries: Boundary[] = [];
  const limits: SemVer[] = [];
  let unlimited = false;
  let closingKind: "fixed" | "last_affected" | undefined;
  for (const event of range.events) {
    if (!event || typeof event !== "object" || Object.keys(event).length !== 1) return "unknown";
    const [[kind, value]] = Object.entries(event);
    if (kind === "limit" && value === "*") {
      unlimited = true;
      continue;
    }
    // OSV's sentinel precedes even the first SemVer prerelease.
    const boundary = exactVersion(kind === "introduced" && value === "0" ? "0.0.0-0" : value);
    if (!boundary) return "unknown";
    if (kind === "limit") {
      limits.push(boundary);
      continue;
    }
    if (kind === "fixed" || kind === "last_affected") {
      if (closingKind && closingKind !== kind) return "unknown";
      closingKind = kind;
    } else if (kind !== "introduced") {
      return "unknown";
    }
    boundaries.push({ kind, version: boundary });
  }

  boundaries.sort((a, b) => {
    const order = a.version.compare(b.version);
    if (order !== 0 || a.kind === b.kind) return order;
    // A single version may be both introduced and last affected.
    return a.kind === "introduced" ? -1 : 1;
  });
  if (boundaries[0]?.kind !== "introduced") return "unknown";
  let affected = false;
  for (let index = 0; index < boundaries.length; index += 2) {
    const start = boundaries[index];
    const end = boundaries[index + 1];
    if (start.kind !== "introduced" || end?.kind === "introduced") return "unknown";
    if (end?.kind === "fixed" && start.version.compare(end.version) === 0) return "unknown";
    if (version.compare(start.version) < 0) continue;
    const order = end ? version.compare(end.version) : -1;
    if (order < 0 || (order === 0 && end.kind === "last_affected")) {
      affected = true;
    }
  }
  const withinLimit = unlimited || limits.length === 0 ||
    limits.some((limit) => version.compare(limit) < 0);
  return affected && withinLimit ? "confirmed" : "not_affected";
}

function resolveVersion(version: string | null): SemVer | "potential" | "unknown" {
  if (!version?.trim() || version.length > 256) return "unknown";
  const resolved = exactVersion(version);
  if (resolved) return resolved;
  if (parse(version)) return "unknown";
  return validRange(version) ? "potential" : "unknown";
}

function combine(left: RangeMatch, right: RangeMatch): RangeMatch {
  if (left === "confirmed" || right === "confirmed") return "confirmed";
  if (left === "unknown" || right === "unknown") return "unknown";
  if (left === "potential" || right === "potential") return "potential";
  return "not_affected";
}

function matchRanges(resolved: SemVer, ranges: unknown[]): RangeMatch {
  let result: RangeMatch = "not_affected";
  for (const range of ranges) {
    result = combine(result, matchRange(resolved, range));
    if (result === "confirmed") break;
  }
  return result;
}

/** Compare one npm package against its OSV ranges, after package identity is established. */
export function matchNpmRanges(version: string | null, ranges: unknown): RangeMatch {
  if (!Array.isArray(ranges) || ranges.length === 0) return "unknown";
  const resolved = resolveVersion(version);
  return typeof resolved === "string" ? resolved : matchRanges(resolved, ranges);
}

function matchAffected(version: SemVer, entry: Record<string, unknown>): RangeMatch {
  const { versions, ranges } = entry;
  // OSV enumerates literal version strings, including any build metadata.
  if (Array.isArray(versions) && versions.includes(version.raw)) return "confirmed";
  const hasVersions = Array.isArray(versions) && versions.length > 0;
  const hasRanges = Array.isArray(ranges) && ranges.length > 0;
  if (!hasVersions && !hasRanges) return "unknown";
  const rangeMatch = hasRanges ? matchRanges(version, ranges) : "not_affected";
  if (rangeMatch === "confirmed") return rangeMatch;
  if (versions !== undefined &&
      (!Array.isArray(versions) || versions.some((value) => !exactVersion(value)))) {
    return "unknown";
  }
  if (ranges !== undefined && !Array.isArray(ranges)) return "unknown";
  return rangeMatch;
}

export type AdvisoryMatch = RangeMatch | "withdrawn";

/** Evaluate one OSV record for a specific npm package. Withdrawal supersedes all matches. */
export function matchNpmAdvisory(
  name: string,
  version: string | null,
  advisory: unknown,
): AdvisoryMatch {
  if (!advisory || typeof advisory !== "object") return "unknown";
  if ("withdrawn" in advisory) {
    const date = advisory.withdrawn;
    if (typeof date !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(date)) {
      return "unknown";
    }
    const timestamp = Date.parse(date);
    if (!Number.isFinite(timestamp)) return "unknown";
    return new Date(timestamp).toISOString().startsWith(date.slice(0, 19)) ? "withdrawn" : "unknown";
  }
  if (!name.trim() || !("affected" in advisory) || !Array.isArray(advisory.affected)) {
    return "unknown";
  }
  const resolved = resolveVersion(version);
  let result: RangeMatch | undefined;
  for (const entry of advisory.affected) {
    const pkg = entry?.package;
    if (typeof pkg?.ecosystem !== "string" || !pkg.ecosystem.trim() ||
        typeof pkg.name !== "string" || !pkg.name.trim()) {
      result = "unknown";
      continue;
    }
    if (pkg.ecosystem !== "npm" || pkg.name !== name) continue;
    const match = typeof resolved === "string" ? resolved : matchAffected(resolved, entry);
    if (match === "confirmed") return match;
    result = combine(result ?? "not_affected", match);
  }
  return result ?? "unknown";
}
