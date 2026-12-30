// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { matchNpmRanges } from "../src/index";

function semver(...events: Record<string, string>[]) {
  return { type: "SEMVER", events };
}

describe("npm versions in OSV ranges", () => {
  const windows = semver(
    { fixed: "2.0.0" },
    { introduced: "3.0.0" },
    { introduced: "1.0.0-rc.2" },
  );

  it.each([
    ["1.0.0-rc.1", "not_affected"],
    ["1.0.0-rc.2", "confirmed"],
    ["1.0.0-rc.10", "confirmed"],
    ["2.0.0-beta", "confirmed"],
    ["2.0.0+build.1", "not_affected"],
    ["2.9.9", "not_affected"],
    ["3.0.0", "confirmed"],
    ["4.0.0", "confirmed"],
  ])("orders disjoint intervals for %s", (version, expected) => {
    expect(matchNpmRanges(version, [windows])).toBe(expected);
  });

  it("includes the last affected release even for a single-version interval", () => {
    const range = semver({ last_affected: "1.0.0" }, { introduced: "1.0.0" });
    expect(matchNpmRanges("1.0.0", [range])).toBe("confirmed");
    expect(matchNpmRanges("1.0.1", [range])).toBe("not_affected");
  });

  it("applies the union of exclusive limits to the entire range", () => {
    const range = semver({ introduced: "0" }, { limit: "2.0.0" }, { limit: "1.0.0" });
    expect(matchNpmRanges("0.0.0-0", [range])).toBe("confirmed");
    expect(matchNpmRanges("1.0.0", [range])).toBe("confirmed");
    expect(matchNpmRanges("2.0.0", [range])).toBe("not_affected");
    expect(matchNpmRanges("2.0.0", [semver(...range.events, { limit: "*" })])).toBe("confirmed");
  });

  it("requires enough evidence to exclude every range", () => {
    const git = { type: "GIT", repo: "https://example.org/repo", events: [{ introduced: "0" }] };
    expect(matchNpmRanges("2.0.0", [windows, git])).toBe("potential");
    expect(matchNpmRanges("2.0.0", [windows, null])).toBe("unknown");
    expect(matchNpmRanges("2.0.0", [windows, semver({ introduced: "2.0.0" })])).toBe("confirmed");
    expect(matchNpmRanges("1.0.0", [git, null, windows])).toBe("confirmed");
  });

  it("keeps unresolved npm constraints distinct from missing versions", () => {
    expect(matchNpmRanges("^1.2.3", [windows])).toBe("potential");
    for (const version of [null, "", "latest", "01.2.3", "1.0.0-9007199254740993"]) {
      expect(matchNpmRanges(version, [windows])).toBe("unknown");
    }
  });

  it.each([
    [],
    [null],
    [{ type: "SEMVER" }],
    [semver()],
    [semver({ fixed: "1.0.0" })],
    [semver({ introduced: "0", fixed: "1.0.0" })],
    [semver({ introduced: "v1.0.0" })],
    [semver({ introduced: "0" }, { limit: "bad" })],
    [semver({ introduced: "0" }, { fixed: "1.0.0" }, { last_affected: "2.0.0" })],
    [semver({ introduced: "0" }, { introduced: "1.0.0" })],
    [semver({ introduced: "1.0.0" }, { fixed: "1.0.0" })],
    [semver({ introduced: "0" }, { fixed: "1.0.0" }, { introduced: "1.0.0" })],
  ].map((ranges) => ({ ranges })))("preserves ambiguous evidence in $ranges", ({ ranges }) => {
    expect(matchNpmRanges("1.0.0", ranges)).toBe("unknown");
  });
});
