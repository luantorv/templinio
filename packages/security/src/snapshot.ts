// SPDX-License-Identifier: AGPL-3.0-only

import { z } from "zod";
import { osvAdvisorySchema, osvTimestamp } from "./osv.ts";

// Each ID is paired with its reviewed upstream directory, independent of OSV timestamps.
export const selection = {
  "GHSA-prjf-86w9-mfqv": "2026/02",
  "GHSA-692r-grfm-v8x7": "2026/06",
  "GHSA-c75v-2vq8-878f": "2022/05",
  "GHSA-rgjc-h3x7-9mwg": "2026/06",
} as const;

export type SelectedId = keyof typeof selection;
export const selectedIds = Object.keys(selection) as SelectedId[];
export const packageName = "@angular/core";
export const technologyId = "angular";

export function sourceFor(id: SelectedId) {
  return {
    provider: "GitHub Advisory Database",
    url: `https://github.com/advisories/${id}`,
    upstream: "https://github.com/github/advisory-database/blob/main/advisories/" +
      `github-reviewed/${selection[id]}/${id}/${id}.json`,
    via: `https://api.osv.dev/v1/vulns/${id}`,
    license: "CC-BY-4.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    changes: "OSV.dev enrichment and Templinio field selection, alias sorting and deduplication.",
  };
}

export const githubSeverity = z.enum(["LOW", "MODERATE", "HIGH", "CRITICAL"]);

export const recordSchema = z.strictObject({
  source: z.strictObject({
    provider: z.string(), url: z.string(), upstream: z.string(), via: z.string(),
    retrievedAt: osvTimestamp, license: z.string(), licenseUrl: z.string(), changes: z.string(),
  }),
  githubSeverity: githubSeverity.nullable(),
  advisory: osvAdvisorySchema,
}).superRefine(({ source, advisory }, ctx) => {
  const id = selectedIds.find((candidate) => candidate === advisory.id);
  if (!id || Object.entries(sourceFor(id)).some(([key, value]) => source[key as keyof typeof source] !== value)) {
    ctx.addIssue({ code: "custom", message: "Unexpected advisory identity or attribution" });
  }
  if ((!advisory.withdrawn && !advisory.affected.length) ||
      advisory.affected.some((entry) => entry.package.ecosystem !== "npm" || entry.package.name !== packageName)) {
    ctx.addIssue({ code: "custom", message: "Unexpected package coverage" });
  }
});

export const securitySnapshotSchema = z.strictObject({
  schemaVersion: z.literal("0.3.0"),
  technologyId: z.literal(technologyId),
  packageName: z.literal(packageName),
  records: z.array(recordSchema).length(selectedIds.length),
}).refine(({ records }) => selectedIds.every((id) => records.some(({ advisory }) => advisory.id === id)), {
  message: "Expected each selected advisory exactly once",
});

/** Portable structure. The reviewed ID set and source-to-record checks run separately. */
export function securityJsonSchema() {
  return {
    $id: "urn:templinio:schema:security:0.3.0",
    title: "Templinio Security advisory selection",
    description: "Partial npm coverage. See each record for attribution and retrieval time.",
    ...z.toJSONSchema(securitySnapshotSchema, { target: "draft-2020-12" }),
  };
}

export type SecurityRecord = z.output<typeof recordSchema>;
