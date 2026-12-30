// SPDX-License-Identifier: AGPL-3.0-only

import { z } from "zod";

const text = z.string().trim().min(1);
const token = z.string().regex(/^\S+$/);
const identifier = z.string().regex(/^[a-zA-Z0-9:_.-]+-[a-zA-Z0-9:_.-]+$/);
export const osvTimestamp = z.iso.datetime().regex(/T\d\d:\d\d:\d\d/);

const severity = z.object({
  type: text,
  score: text,
  source: text.optional(),
});

const event = z.union([
  z.strictObject({ introduced: token }),
  z.strictObject({ fixed: token }),
  z.strictObject({ last_affected: token }),
  z.strictObject({ limit: token }),
]);

const range = z.object({
  type: z.enum(["SEMVER", "ECOSYSTEM", "GIT"]),
  repo: text.optional(),
  events: z.array(event).min(1),
}).refine((value) => value.type !== "GIT" || value.repo !== undefined, {
  message: "A GIT range needs a repository",
}).refine(({ events }) => events.some((item) => "introduced" in item), {
  message: "A range needs an introduction",
}).refine(({ events }) =>
  !events.some((item) => "fixed" in item) || !events.some((item) => "last_affected" in item), {
  message: "A range cannot mix fixed and last_affected",
});

const affected = z.object({
  package: z.object({
    ecosystem: token,
    name: token,
    purl: text.optional(),
  }),
  ranges: z.array(range).default([]),
  versions: z.array(token).default([]),
  severity: z.array(severity).default([]),
});

/** Select the OSV fields used by Security, keeping the affected entries matcher-compatible. */
export const osvAdvisorySchema = z.object({
  id: identifier,
  aliases: z.array(identifier).default([]),
  modified: osvTimestamp,
  published: osvTimestamp.nullish(),
  withdrawn: osvTimestamp.optional(),
  summary: text.nullish(),
  severity: z.array(severity).default([]),
  affected: z.array(affected).default([]),
  references: z.array(z.object({
    type: text,
    url: z.url({ protocol: /^https?$/ }),
  })).default([]),
}).refine((record) =>
  !record.severity.length || !record.affected.some((entry) => entry.severity.length), {
  message: "Choose either advisory or package severity",
}).transform((record) => ({
  ...record,
  aliases: [...new Set(record.aliases)].filter((alias) => alias !== record.id).sort(),
  published: record.published ?? null,
  summary: record.summary ?? null,
}));

export type SecurityAdvisory = z.output<typeof osvAdvisorySchema>;
