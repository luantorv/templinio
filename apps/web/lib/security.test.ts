// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { securitySnapshotSchema } from "@templinio/security";
import raw from "../public/security/advisories.json";
import { searchAdvisories, versionEvidence } from "./advisory-search";
import { advisories, chronology, fixedVersions, fixRelease, publicationGroups, security } from "./security";
import { explorationHref } from "./exploration-url";

describe("Security publication and exploration", () => {
  it("publishes the normalized contract with pinned provenance and no extra fields", () => {
    expect(security).toEqual(raw);
    const candidate = structuredClone(raw);
    candidate.records[0].source.licenseUrl = "https://example.org/";
    expect(securitySnapshotSchema.safeParse(candidate).success).toBe(false);
    expect(security.technologyId).toBe("angular");
    expect(security.packageName).toBe("@angular/core");
  });

  it("searches by exact package tokens, GHSA and CVE in any case with a severity filter", () => {
    for (const item of advisories) {
      const { advisory, githubSeverity } = item;
      expect(searchAdvisories(advisories, advisory.id.toLowerCase(), "")).toEqual([item]);
      for (const alias of advisory.aliases) {
        const found = searchAdvisories(advisories, `${security.packageName} ${alias.toLowerCase()}`, githubSeverity ?? "");
        expect(found).toContain(item);
      }
    }
    expect(searchAdvisories(advisories, "not-a-real-id", "")).toEqual([]);
    expect(searchAdvisories(advisories, "", "INVALID")).toEqual([]);
  });

  it("keeps local versions out of links and preserves Security filters on return", () => {
    const state = "?advisory=angular&severity=HIGH&version=1.2.3";
    expect(explorationHref("/security", state)).toBe("/security?advisory=angular&severity=HIGH");
    expect(explorationHref("/security/GHSA-test#versions", state))
      .toBe("/security/GHSA-test?advisory=angular&severity=HIGH#versions");
    expect(explorationHref("/atlas", state)).toBe("/atlas");
    expect(explorationHref("/resources", state)).toBe("/resources");
  });

  it("distinguishes exact version boundaries, unresolved inputs, missing data and withdrawal", () => {
    const record = advisories.find((item) => fixedVersions(item).includes("20.3.17"))!;
    const name = security.packageName;
    expect(versionEvidence(record, name, "20.3.16")).toBe("confirmed");
    expect(versionEvidence(record, name, "20.3.17")).toBe("not_affected");
    expect(versionEvidence(record, name, "^20")).toBe("potential");
    expect(versionEvidence(record, name, "latest")).toBe("unknown");
    expect(versionEvidence(record, name, "  ")).toBeNull();
    const withdrawn = { ...record.advisory, withdrawn: "2026-12-20T00:00:00Z" };
    expect(versionEvidence({ ...record, advisory: withdrawn }, name, "20.3.16")).toBe("withdrawn");
  });

  it("groups simultaneous publications and leaves missing publication dates off the chart", () => {
    const [a, b, c] = advisories;
    const published = "2026-06-15T11:00:00Z";
    const sameDay = [a, b].map((item) => ({ ...item, advisory: { ...item.advisory, published } }));
    const missing = { ...c, advisory: { ...c.advisory, published: null } };
    expect(publicationGroups([...sameDay, missing])).toEqual([
      { date: "2026-06-15", ids: [a.advisory.id, b.advisory.id] },
    ]);
    expect(chronology(missing).some((item) => item.date === null)).toBe(true);
  });

  it("requires separate date evidence for fixed releases and keeps unknowns last", () => {
    expect(fixRelease("20.3.17")?.date).toBe("2026-02-25");
    expect(fixRelease("99.99.99")).toBeNull();
    for (const record of advisories) {
      const history = chronology(record);
      const days = history.map(({ date }) => date ?? "unknown");
      expect(days).toEqual([...days].sort());
      for (const version of fixedVersions(record)) {
        expect(history.some(({ label }) => label.endsWith(` · ${version}`))).toBe(true);
      }
    }
  });
});
