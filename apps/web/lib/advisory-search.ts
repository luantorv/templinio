// SPDX-License-Identifier: AGPL-3.0-only

import { matchNpmAdvisory, type AdvisoryMatch, type SecurityRecord } from "@templinio/security";

export const matchLabels: Record<AdvisoryMatch, string> = {
  confirmed: "Version matches",
  potential: "Potential match",
  not_affected: "Outside recorded ranges",
  unknown: "Unknown version or evidence",
  withdrawn: "Advisory withdrawn",
};

export function searchAdvisories(records: SecurityRecord[], query: string, severity: string) {
  const terms = query.trim().toLowerCase().split(/\s+/);
  return records.filter(({ advisory, githubSeverity }) => {
    if (severity && (githubSeverity ?? "UNKNOWN") !== severity) return false;
    const searchable = [
      advisory.id, ...advisory.aliases, advisory.summary,
      ...advisory.affected.map((entry) => entry.package.name),
    ].join(" ").toLowerCase();
    return terms.every((term) => searchable.includes(term));
  });
}

export function versionEvidence(record: SecurityRecord, name: string, version: string) {
  if (record.advisory.withdrawn) return "withdrawn";
  return version.trim() ? matchNpmAdvisory(name, version.trim(), record.advisory) : null;
}
