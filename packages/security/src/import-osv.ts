// SPDX-License-Identifier: AGPL-3.0-only

import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { z } from "zod";
import {
  githubSeverity, packageName, recordSchema, securityJsonSchema, securitySnapshotSchema, selectedIds,
  sourceFor, technologyId, type SelectedId,
} from "./snapshot.ts";

const maxBytes = 512 * 1024;

function reviewedRecord(id: SelectedId) {
  return z.object({
    id: z.literal(id),
    database_specific: z.object({ github_reviewed: z.literal(true), severity: githubSeverity.nullish() }),
    affected: z.array(z.object({
      package: z.object({ ecosystem: z.literal("npm"), name: z.literal(packageName) }),
      database_specific: z.object({ source: z.literal(sourceFor(id).upstream) }),
    })),
  });
}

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

export async function importSelectedAdvisory(directory: string, id: SelectedId) {
  const source = sourceFor(id);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  let input: unknown;
  try {
    const response = await fetch(source.via, {
      redirect: "error",
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    input = await readRecord(response);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }

  const verified = reviewedRecord(id).parse(input);
  const snapshot = recordSchema.parse({
    source: { ...source, retrievedAt: new Date().toISOString() },
    githubSeverity: verified.database_specific.severity ?? null,
    advisory: input,
  });
  return replaceJson(directory, `${id}.json`, snapshot);
}

async function replaceJson(directory: string, name: string, snapshot: unknown) {
  await mkdir(directory, { recursive: true });
  const temporary = await mkdtemp(join(directory, ".import-"));
  const destination = join(directory, name);
  try {
    const candidate = join(temporary, "snapshot.json");
    await writeFile(candidate, JSON.stringify(snapshot, null, 2) + "\n");
    await rename(candidate, destination);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
  return destination;
}

export async function publishSecurity(directory: string, output: string) {
  const records = [];
  for (const id of selectedIds) {
    const raw = await readFile(join(directory, `${id}.json`), "utf8");
    records.push(JSON.parse(raw));
  }
  const snapshot = securitySnapshotSchema.parse({
    schemaVersion: "0.3.0", technologyId, packageName, records,
  });
  return replaceJson(output, "advisories.json", snapshot);
}

if (import.meta.main) {
  const directory = resolve(import.meta.dirname, "../../../data/security-local");
  if (process.argv[2] === "--schema") {
    const name = "security.schema.json";
    const schema = securityJsonSchema();
    for (const target of ["data/schemas", "apps/web/public/schemas"]) {
      console.log(await replaceJson(resolve(import.meta.dirname, "../../..", target), name, schema));
    }
  } else if (process.argv[2] === "--publish") {
    const output = resolve(import.meta.dirname, "../../../apps/web/public/security");
    console.log(await publishSecurity(directory, output));
  } else if (!process.argv[2]) {
    for (const id of selectedIds) console.log(await importSelectedAdvisory(directory, id));
  } else {
    throw new Error("Expected --schema, --publish or no argument for a manual refresh");
  }
}
