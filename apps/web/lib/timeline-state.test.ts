// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { getTechnologyRecord } from "./catalog";
import { patchExplorationSearch } from "./exploration-url";
import { defaultTimelineState, parseTimelineState, timelineStateParameters } from "./timeline-state";

const { releaseCycles: cycles, events } = getTechnologyRecord("nodejs")!;
const snapshotDate = "2026-11-28";
const defaults = defaultTimelineState(cycles, events, snapshotDate);
const parse = (search: string) => parseTimelineState(search, cycles, events, snapshotDate);

describe("shareable timeline state", () => {
  it("restores a cycle comparison, milestone filter, zoom, cursor and selected event", () => {
    const state = {
      cycleIds: ["nodejs-26", "nodejs-24"],
      eventTypes: ["release" as const],
      zoom: 2.5,
      cursorDate: "2026-05-05",
      selectedEventId: "nodejs-26-release",
    };
    const search = patchExplorationSearch("?q=node&technology=nodejs", timelineStateParameters(state, defaults));
    expect(parse(search)).toEqual(state);
    expect(new URLSearchParams(search).get("q")).toBe("node");
  });

  it("distinguishes an explicitly cleared view from absent filters", () => {
    expect(parse("")).toEqual(defaults);
    expect(parse("?cycles=&milestones=")).toEqual({ ...defaults, cycleIds: [], eventTypes: [] });
    const empty = timelineStateParameters({ ...defaults, cycleIds: [], eventTypes: [] }, defaults);
    expect(empty.cycles).toBe("");
    expect(empty.milestones).toBe("");
  });

  it("rejects foreign IDs, unsupported event types and out-of-range zoom", () => {
    expect(parse("?cycles=redis-7&milestones=license-change&zoom=99&milestone=redis-license"))
      .toEqual(defaults);
    expect(parse("?zoom=1.2").zoom).toBe(1);
    expect(parse("?cycles=nodejs-24,nodejs-24,missing").cycleIds).toEqual(["nodejs-24"]);
  });

  it.each(["2026-02-30", "invalid", "2026-13-01", "9999-01-01", "0000-01-01"])(
    "rejects an invalid or unbounded cursor date: %s", (cursor) => {
      expect(parse(`?cursor=${cursor}`).cursorDate).toBe(snapshotDate);
    },
  );

  it("clears the selected milestone when its cycle or type is filtered out", () => {
    expect(parse("?cycles=nodejs-24&milestone=nodejs-26-release").selectedEventId).toBeNull();
    expect(parse("?milestones=end-of-life&milestone=nodejs-26-release").selectedEventId).toBeNull();
    expect(parse("?cycles=&milestone=nodejs-26-release").selectedEventId).toBeNull();
  });

  it("keeps default URLs short without making selection order significant", () => {
    expect(timelineStateParameters({ ...defaults, cycleIds: [...defaults.cycleIds].reverse() }, defaults))
      .toEqual({ cycles: null, milestones: null, zoom: null, cursor: null, milestone: null });
  });
});
