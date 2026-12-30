// SPDX-License-Identifier: AGPL-3.0-only

import { securitySnapshotSchema, type SecurityRecord } from "@templinio/security";
import snapshot from "../public/security/advisories.json";
import { catalog } from "./catalog";

export const security = securitySnapshotSchema.parse(snapshot);
if (!catalog.some(({ id }) => id === security.technologyId)) throw new Error("Missing Security technology in Atlas");

export const advisories = [...security.records].sort((a, b) =>
  (b.advisory.published ?? "").localeCompare(a.advisory.published ?? "") ||
  a.advisory.id.localeCompare(b.advisory.id),
);
export const oldestRetrieval = advisories.map(({ source }) => source.retrievedAt).sort()[0];

export function publicationGroups(records: SecurityRecord[]) {
  const groups = new Map<string, string[]>();
  for (const { advisory } of records) {
    if (!advisory.published) continue;
    const date = advisory.published.slice(0, 10);
    const ids = groups.get(date) ?? [];
    ids.push(advisory.id);
    groups.set(date, ids);
  }
  return Array.from(groups, ([date, ids]) => ({ date, ids }))
    .sort((left, right) => left.date.localeCompare(right.date));
}

// Dates independently checked against the Angular changelog. Previews may lack entries.
const releaseDates: Record<string, string> = {
  "11.0.5": "2020-12-16",
  "19.2.19": "2026-02-25", "20.3.17": "2026-02-25",
  "21.1.6": "2026-02-25", "21.2.0": "2026-02-25",
  "19.2.23": "2026-05-27", "20.3.22": "2026-05-27", "21.2.15": "2026-05-28",
  "20.3.25": "2026-06-10", "21.2.17": "2026-06-10", "22.0.1": "2026-06-10",
};

export function fixRelease(version: string) {
  if (!Object.hasOwn(releaseDates, version)) return null;
  const tag = version === "11.0.5" ? "12.0.0" : "main";
  return {
    date: releaseDates[version],
    url: `https://github.com/angular/angular/blob/${tag}/CHANGELOG.md#${version}`,
  };
}

export function fixedVersions({ advisory }: SecurityRecord) {
  return [...new Set(advisory.affected.flatMap((entry) => entry.ranges.flatMap((range) =>
    range.events.flatMap((event) => "fixed" in event ? [event.fixed] : []),
  )))];
}

export function chronology(record: SecurityRecord) {
  const { advisory } = record;
  const entries = [
    { label: "Advisory published", date: advisory.published?.slice(0, 10) ?? null, url: record.source.url },
    ...fixedVersions(record).map((version) => {
      const release = fixRelease(version);
      return { label: `Fixed release · ${version}`, date: release?.date ?? null, url: release?.url };
    }),
    { label: "Record modified", date: advisory.modified.slice(0, 10), url: record.source.via },
    ...(advisory.withdrawn ? [{ label: "Withdrawn", date: advisory.withdrawn.slice(0, 10), url: record.source.url }] : []),
  ];
  return entries.sort((a, b) => (a.date ?? "unknown").localeCompare(b.date ?? "unknown"));
}
