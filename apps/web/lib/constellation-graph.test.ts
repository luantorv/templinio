// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import {
  buildConstellationLayout,
  defaultConstellationGraphState,
  filterConstellationRelationships,
  parseConstellationGraphState,
  serializeConstellationGraphState,
} from "./constellation-graph";

const relationships = [
  { id: "a-b", fromTechnologyId: "a", toTechnologyId: "b", kind: "framework-for" as const },
  { id: "b-c", fromTechnologyId: "b", toTechnologyId: "c", kind: "official-client-for" as const },
  { id: "d-c", fromTechnologyId: "d", toTechnologyId: "c", kind: "official-client-for" as const },
];

describe("Constellation graph state", () => {
  it("parses and serializes supported URL filters", () => {
    const state = parseConstellationGraphState(
      "?technology=b&kind=official-client-for&depth=2&relationship=b-c",
      new Set(["a", "b", "c", "d"]),
      new Set(["a-b", "b-c", "d-c"]),
      new Set(["event-b"]),
    );

    expect(serializeConstellationGraphState(state)).toBe(
      "?technology=b&kind=official-client-for&depth=2&relationship=b-c",
    );
  });

  it("shares historical event selection without mixing it with an edge", () => {
    const state = parseConstellationGraphState(
      "?relationship=b-c&event=event-b",
      new Set(["a", "b"]),
      new Set(["b-c"]),
      new Set(["event-b"]),
    );

    expect(state.relationshipId).toBeNull();
    expect(serializeConstellationGraphState(state)).toBe("?event=event-b");
  });

  it("drops unsupported URL values", () => {
    expect(
      parseConstellationGraphState(
        "?technology=missing&kind=missing&depth=9&relationship=missing&event=missing",
        new Set(["a"]),
        new Set(["a-b"]),
        new Set(["event-a"]),
      ),
    ).toEqual(defaultConstellationGraphState);
  });

  it("preserves catalog and timeline context while changing graph filters", () => {
    const search = "?q=node&technology=a&cycles=a-1&zoom=2&cursor=2026-01-01";
    const query = serializeConstellationGraphState({
      ...defaultConstellationGraphState, technologyId: "a", kind: "framework-for", depth: 2,
    }, search);
    const parameters = new URLSearchParams(query);
    expect(parameters.get("q")).toBe("node");
    expect(parameters.get("cycles")).toBe("a-1");
    expect(parameters.get("zoom")).toBe("2");
    expect(parameters.get("cursor")).toBe("2026-01-01");
    expect(parameters.get("kind")).toBe("framework-for");
    expect(parameters.get("depth")).toBe("2");
  });

  it("drops the previous timeline when focusing another technology or resetting", () => {
    const search = "?q=node&technology=a&cycles=a-1&zoom=2&milestone=a-release";
    expect(serializeConstellationGraphState({ ...defaultConstellationGraphState, technologyId: "b" }, search))
      .toBe("?q=node&technology=b");
    expect(serializeConstellationGraphState(defaultConstellationGraphState, search)).toBe("?q=node");
  });

  it("retains a known technology with no curated edges as an empty view", () => {
    const state = parseConstellationGraphState("?technology=isolated", new Set(["a", "isolated"]), new Set(["a-b"]), new Set());
    expect(state.technologyId).toBe("isolated");
    expect(filterConstellationRelationships(relationships, state)).toEqual([]);
  });

  it("limits traversal depth around the focused technology", () => {
    expect(
      filterConstellationRelationships(relationships, {
        technologyId: "a",
        kind: "all",
        depth: 1,
      }).map(({ id }) => id),
    ).toEqual(["a-b"]);
    expect(
      filterConstellationRelationships(relationships, {
        technologyId: "a",
        kind: "all",
        depth: 2,
      }).map(({ id }) => id),
    ).toEqual(["a-b", "b-c"]);
  });

  it("builds stable source, bridge, and target columns", () => {
    const layout = buildConstellationLayout(["d", "c", "a", "b"], relationships);

    expect(layout.a.x).toBe(100);
    expect(layout.b.x).toBe(410);
    expect(layout.c.x).toBe(720);
    expect(layout).toEqual(buildConstellationLayout(["a", "b", "c", "d"], relationships));
  });
});
