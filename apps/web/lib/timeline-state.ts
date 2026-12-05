// SPDX-License-Identifier: AGPL-3.0-only

import type { Event, ReleaseCycle } from "@templinio/schema";

export type TimelineState = {
  cycleIds: string[];
  eventTypes: Event["type"][];
  zoom: number;
  cursorDate: string;
  selectedEventId: string | null;
};

export function defaultTimelineState(cycles: ReleaseCycle[], events: Event[], snapshotDate: string): TimelineState {
  const current = (cycle: ReleaseCycle) => cycle.status === "active" || cycle.status === "scheduled";
  return {
    cycleIds: [...cycles.filter(current), ...cycles.filter((cycle) => !current(cycle))]
      .slice(0, 6).map(({ id }) => id),
    eventTypes: Array.from(new Set(events.map(({ type }) => type))),
    zoom: 1,
    cursorDate: snapshotDate,
    selectedEventId: null,
  };
}

function parseSelection<T extends string>(value: string | null, allowed: T[], fallback: T[]): T[] {
  if (value === null) return fallback;
  if (value === "") return [];
  const selected = allowed.filter((id) => value.split(",").includes(id));
  return selected.length ? selected : fallback;
}

export function parseTimelineState(
  search: string,
  cycles: ReleaseCycle[],
  events: Event[],
  snapshotDate: string,
): TimelineState {
  const defaults = defaultTimelineState(cycles, events, snapshotDate);
  const parameters = new URLSearchParams(search);
  const cycleIds = parseSelection(parameters.get("cycles"), cycles.map(({ id }) => id), defaults.cycleIds);
  const eventTypes = parseSelection(parameters.get("milestones"), defaults.eventTypes, defaults.eventTypes);
  const zoom = Number(parameters.get("zoom"));
  const cursor = parameters.get("cursor") ?? "";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(cursor) ? new Date(`${cursor}T00:00:00Z`) : null;
  const dates = [...events.flatMap(({ date }) => date ? [date] : []), snapshotDate].sort();
  const earliest = `${dates[0].slice(0, 4)}-01-01`;
  const latest = `${dates[dates.length - 1].slice(0, 4)}-12-31`;
  const selectedEvent = events.find(({ id, releaseCycleId, type }) =>
    id === parameters.get("milestone") && releaseCycleId !== null
    && cycleIds.includes(releaseCycleId) && eventTypes.includes(type),
  );
  return {
    cycleIds,
    eventTypes,
    zoom: zoom >= 1 && zoom <= 3 && Number.isInteger(zoom * 2) ? zoom : defaults.zoom,
    cursorDate: date && !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === cursor
      && cursor >= earliest && cursor <= latest ? cursor : defaults.cursorDate,
    selectedEventId: selectedEvent?.id ?? null,
  };
}

export function timelineStateParameters(state: TimelineState, defaults: TimelineState) {
  const selection = (values: string[], defaultValues: string[]) => {
    const sorted = [...values].sort().join(",");
    return sorted === [...defaultValues].sort().join(",") ? null : sorted;
  };
  return {
    cycles: selection(state.cycleIds, defaults.cycleIds),
    milestones: selection(state.eventTypes, defaults.eventTypes),
    zoom: state.zoom === defaults.zoom ? null : String(state.zoom),
    cursor: state.cursorDate === defaults.cursorDate ? null : state.cursorDate,
    milestone: state.selectedEventId,
  };
}
