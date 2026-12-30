// SPDX-License-Identifier: AGPL-3.0-only

import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { importOsvPilot } from "../src/import-osv";
import { matchNpmAdvisory, osvAdvisorySchema } from "../src/index";

// Synthetic evidence under the pinned identity. Tests never request upstream data.
const id = "GHSA-prjf-86w9-mfqv";
const source = "https://github.com/github/advisory-database/blob/main/advisories/" +
  `github-reviewed/2026/02/${id}/${id}.json`;
const entry = {
  package: { ecosystem: "npm", name: "@angular/core" },
  database_specific: { source },
  versions: ["0.0.1-test"],
};
const record = {
  id,
  modified: "2026-08-01T12:30:00Z",
  database_specific: { github_reviewed: true },
  details: "Excluded from the snapshot",
  affected: [entry],
};

describe("bounded OSV pilot", () => {
  let directory: string;
  let destination: string;
  const request = vi.fn<typeof fetch>();

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), "templinio-osv-"));
    destination = join(directory, `${id}.json`);
    await writeFile(destination, "previous");
    vi.stubGlobal("fetch", request);
  });

  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    request.mockReset();
    await rm(directory, { recursive: true, force: true });
  });

  it("fetches only the pinned ID and replaces the snapshot with attributed, usable data", async () => {
    request.mockResolvedValue(Response.json(record));
    expect(await importOsvPilot(directory)).toBe(destination);
    expect(request).toHaveBeenCalledExactlyOnceWith(
      `https://api.osv.dev/v1/vulns/${id}`,
      expect.objectContaining({ redirect: "error" }),
    );
    const snapshot = JSON.parse(await readFile(destination, "utf8"));
    expect(snapshot.source).toMatchObject({
      provider: "GitHub Advisory Database",
      url: `https://github.com/advisories/${id}`,
      upstream: source,
      via: `https://api.osv.dev/v1/vulns/${id}`,
      license: "CC-BY-4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      retrievedAt: expect.stringMatching(/Z$/),
      changes: expect.stringContaining("Templinio"),
    });
    expect(snapshot.advisory).not.toHaveProperty("details");
    const advisory = osvAdvisorySchema.parse(snapshot.advisory);
    expect(matchNpmAdvisory("@angular/core", "0.0.1-test", advisory)).toBe("confirmed");
    expect(await readdir(directory)).toEqual([`${id}.json`]);
  });

  it("replaces stale affected evidence on withdrawal even if the package list is cleared", async () => {
    const withdrawn = "2026-10-01T00:00:00Z";
    request.mockResolvedValue(Response.json({ ...record, withdrawn, affected: [] }));
    await importOsvPilot(directory);
    const { advisory } = JSON.parse(await readFile(destination, "utf8"));
    expect(matchNpmAdvisory("@angular/core", "0.0.1-test", advisory)).toBe("withdrawn");
  });

  it.each([
    { id: "GHSA-xxxx-yyyy-zzzz" },
    { database_specific: { github_reviewed: false } },
    { affected: [] },
    { affected: [entry, { ...entry, database_specific: { source: "https://example.org/" } }] },
    { affected: [{ ...entry, package: { ecosystem: "npm", name: "other" } }] },
    { affected: [{ ...entry, package: { ecosystem: "PyPI", name: "@angular/core" } }] },
    { modified: "missing" },
  ])("rejects mismatched or malformed provenance and data %j", async (fields) => {
    request.mockResolvedValue(Response.json({ ...record, ...fields }));
    await expect(importOsvPilot(directory)).rejects.toThrow();
    expect(await readFile(destination, "utf8")).toBe("previous");
  });

  it.each([404, 429, 503])("stops on HTTP %i without retrying", async (status) => {
    request.mockResolvedValue(new Response(null, { status }));
    await expect(importOsvPilot(directory)).rejects.toThrow(`HTTP ${status}`);
    expect(request).toHaveBeenCalledTimes(1);
    expect(await readFile(destination, "utf8")).toBe("previous");
  });

  it("limits streamed bytes even without a Content-Length header", async () => {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new Uint8Array(512 * 1024));
        controller.enqueue(new Uint8Array(1));
      },
    });
    request.mockResolvedValue(new Response(stream, { headers: { "Content-Type": "application/json" } }));
    await expect(importOsvPilot(directory)).rejects.toThrow("512 KiB");
    expect(await readFile(destination, "utf8")).toBe("previous");
  });

  it("aborts a stalled download after ten seconds", async () => {
    vi.useFakeTimers();
    request.mockImplementation((_url, options) => new Promise((_resolve, reject) => {
      const signal = options!.signal!;
      signal.addEventListener("abort", () => reject(signal.reason));
    }));
    const failure = expect(importOsvPilot(directory)).rejects.toThrow(/abort/i);
    await vi.advanceTimersByTimeAsync(10_000);
    await failure;
    expect(await readFile(destination, "utf8")).toBe("previous");
  });
});
