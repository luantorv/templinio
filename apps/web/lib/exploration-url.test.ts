// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { explorationHref, explorationSearchForPath, patchExplorationSearch } from "./exploration-url";

describe("shared exploration URLs", () => {
  it("carries the catalog search and selected technology through the graph and back", () => {
    const search = "?q=Node.js&technology=nodejs&kind=framework-for&depth=2&cycles=nodejs-24";
    const graph = explorationHref("/constellation#graph-title", search);
    expect(graph).toBe(`/constellation${search}#graph-title`);
    expect(explorationHref("/atlas", search)).toBe(`/atlas${search}`);
    expect(explorationHref("/atlas/nodejs#timeline-title", search))
      .toBe(`/atlas/nodejs${search}#timeline-title`);
  });

  it("clears technology-specific state when selecting another technology", () => {
    const search = "?q=database&technology=redis&cycles=redis-7&milestones=release&zoom=2&cursor=2026-01-01&milestone=redis-release&event=redis-license&relationship=redis-nodejs";
    expect(explorationHref("/atlas/mongodb", search))
      .toBe("/atlas/mongodb?q=database&technology=mongodb");
    expect(explorationHref("/constellation?technology=mongodb", search))
      .toBe("/constellation?q=database&technology=mongodb");
  });

  it("uses the technology route as the authoritative selection", () => {
    expect(explorationSearchForPath("/atlas/nodejs", "?q=node&technology=redis&cycles=redis-7"))
      .toBe("?q=node&technology=nodejs");
    expect(explorationSearchForPath("/atlas/nodejs", "?technology=nodejs&cycles=nodejs-24"))
      .toBe("?technology=nodejs&cycles=nodejs-24");
    expect(explorationSearchForPath("/atlas/nodejs", "?cycles=nodejs-24"))
      .toBe("?cycles=nodejs-24&technology=nodejs");
  });

  it("keeps explicit destination selections exclusive and preserves the anchor", () => {
    expect(explorationHref("/constellation?event=redis-license#history-title", "?technology=redis&relationship=redis-nodejs"))
      .toBe("/constellation?technology=redis&event=redis-license#history-title");
    expect(explorationHref("/constellation?relationship=redis-nodejs#selected-edge", "?event=redis-license"))
      .toBe("/constellation?relationship=redis-nodejs#selected-edge");
  });

  it("encodes search input, preserves unrelated parameters during edits and limits carried state", () => {
    const search = patchExplorationSearch("?technology=nodejs&other=keep", { q: "C++ & Node", event: null });
    expect(new URLSearchParams(search).get("q")).toBe("C++ & Node");
    expect(new URLSearchParams(search).get("other")).toBe("keep");
    expect(explorationHref("/atlas", search)).not.toContain("other=");
    expect(patchExplorationSearch("?q=node", { q: null })).toBe("");
    expect(explorationHref("/resources", search)).toBe("/resources");
    expect(explorationHref("/#foundation", search)).toBe("/#foundation");
    expect(explorationHref("https://example.com", search)).toBe("https://example.com");
  });
});
