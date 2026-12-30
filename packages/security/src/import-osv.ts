// SPDX-License-Identifier: AGPL-3.0-only

import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { z } from "zod";
import { osvAdvisorySchema } from "./osv.ts";

// Review the upstream record and redistribution terms before changing the pilot.
const id = "GHSA-prjf-86w9-mfqv";
const packageName = "@angular/core";
const recordUrl = `https://github.com/advisories/${id}`;
const upstream = "https://github.com/github/advisory-database/blob/main/advisories/" +
  `github-reviewed/2026/02/${id}/${id}.json`;
const apiUrl = `https://api.osv.dev/v1/vulns/${id}`;
const maxBytes = 512 * 1024;

const reviewedRecord = z.object({
  id: z.literal(id),
  database_specific: z.object({ github_reviewed: z.literal(true) }),
  affected: z.array(z.object({
    package: z.object({ ecosystem: z.literal("npm"), name: z.literal(packageName) }),
    database_specific: z.object({ source: z.literal(upstream) }),
  })),
});

async function readRecord(response: Response): Promise<unknown> {
  if (response.status !== 200) throw new Error(`OSV returned HTTP ${response.status}`);
  if (response.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
    throw new Error("Expected an OSV JSON response");
  }
  if (!response.body) throw new Error("Missing OSV response body");
  const bytes = new Uint8Array(maxBytes);
  let size = 0;
  for await (const chunk of response.body) {
    if (size + chunk.byteLength > maxBytes) throw new Error("OSV response exceeds 512 KiB");
    bytes.set(chunk, size);
    size += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(0, size)));
}

export async function importOsvPilot(directory: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  let input: unknown;
  try {
    const response = await fetch(apiUrl, {
      redirect: "error",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    input = await readRecord(response);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }

  const verified = reviewedRecord.parse(input);
  const advisory = osvAdvisorySchema.parse(input);
  if (!verified.affected.length && !advisory.withdrawn) {
    throw new Error("Missing affected package for active advisory");
  }
  const snapshot = {
    source: {
      provider: "GitHub Advisory Database",
      url: recordUrl,
      upstream,
      via: apiUrl,
      retrievedAt: new Date().toISOString(),
      license: "CC-BY-4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      changes: "OSV.dev enrichment and Templinio field selection, alias sorting and deduplication.",
    },
    advisory,
  };
  await mkdir(directory, { recursive: true });
  const temporary = await mkdtemp(join(directory, ".import-"));
  const destination = join(directory, `${id}.json`);
  try {
    const candidate = join(temporary, "snapshot.json");
    await writeFile(candidate, JSON.stringify(snapshot, null, 2) + "\n");
    await rename(candidate, destination);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
  return destination;
}

if (import.meta.main) {
  const directory = resolve(import.meta.dirname, "../../../data/security-local");
  console.log(await importOsvPilot(directory));
}
