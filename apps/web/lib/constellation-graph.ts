// SPDX-License-Identifier: AGPL-3.0-only

import type { RelationshipKind } from "@templinio/schema";
import { timelineQueryKeys } from "./exploration-url";

export type ConstellationGraphState = {
  technologyId: string;
  kind: "all" | RelationshipKind;
  depth: 1 | 2;
  relationshipId: string | null;
  eventId: string | null;
};

type GraphRelationship = {
  id: string;
  fromTechnologyId: string;
  toTechnologyId: string;
  kind: RelationshipKind;
};

export const defaultConstellationGraphState: ConstellationGraphState = {
  technologyId: "all",
  kind: "all",
  depth: 1,
  relationshipId: null,
  eventId: null,
};

export function parseConstellationGraphState(
  search: string,
  technologyIds: Set<string>,
  relationshipIds: Set<string>,
  eventIds: Set<string>,
): ConstellationGraphState {
  const parameters = new URLSearchParams(search);
  const technology = parameters.get("technology");
  const kind = parameters.get("kind");
  const depth = parameters.get("depth");
  const relationship = parameters.get("relationship");
  const event = parameters.get("event");
  const eventId = event && eventIds.has(event) ? event : null;

  return {
    technologyId: technology && technologyIds.has(technology) ? technology : "all",
    kind:
      kind === "framework-for" || kind === "official-client-for"
        ? kind
        : "all",
    depth: depth === "2" ? 2 : 1,
    relationshipId:
      !eventId && relationship && relationshipIds.has(relationship) ? relationship : null,
    eventId,
  };
}

export function serializeConstellationGraphState(state: ConstellationGraphState, search = "") {
  const parameters = new URLSearchParams(search);
  if ((parameters.get("technology") ?? "all") !== state.technologyId) {
    timelineQueryKeys.forEach((key) => parameters.delete(key));
  }
  ["technology", "kind", "depth", "relationship", "event"].forEach((key) => parameters.delete(key));
  if (state.technologyId !== "all") {
    parameters.set("technology", state.technologyId);
  }
  if (state.kind !== "all") {
    parameters.set("kind", state.kind);
  }
  if (state.technologyId !== "all" && state.depth !== 1) {
    parameters.set("depth", String(state.depth));
  }
  if (state.relationshipId && !state.eventId) {
    parameters.set("relationship", state.relationshipId);
  }
  if (state.eventId) {
    parameters.set("event", state.eventId);
  }
  const query = parameters.toString();
  return query ? `?${query}` : "";
}

export function filterConstellationRelationships<T extends GraphRelationship>(
  relationships: T[],
  state: Pick<ConstellationGraphState, "technologyId" | "kind" | "depth">,
) {
  const kindFiltered = relationships.filter(
    (relationship) => state.kind === "all" || relationship.kind === state.kind,
  );
  if (state.technologyId === "all") {
    return kindFiltered;
  }

  const reachable = new Set([state.technologyId]);
  let frontier = new Set([state.technologyId]);
  for (let level = 0; level < state.depth; level += 1) {
    const next = new Set<string>();
    kindFiltered.forEach((relationship) => {
      if (frontier.has(relationship.fromTechnologyId)) {
        next.add(relationship.toTechnologyId);
      }
      if (frontier.has(relationship.toTechnologyId)) {
        next.add(relationship.fromTechnologyId);
      }
    });
    next.forEach((technologyId) => reachable.add(technologyId));
    frontier = next;
  }

  return kindFiltered.filter(
    ({ fromTechnologyId, toTechnologyId }) =>
      reachable.has(fromTechnologyId) && reachable.has(toTechnologyId),
  );
}

export function buildConstellationLayout(
  technologyIds: string[],
  relationships: GraphRelationship[],
) {
  const fromIds = new Set(relationships.map(({ fromTechnologyId }) => fromTechnologyId));
  const toIds = new Set(relationships.map(({ toTechnologyId }) => toTechnologyId));
  const columns = [
    technologyIds.filter((id) => fromIds.has(id) && !toIds.has(id)).sort(),
    technologyIds.filter((id) => fromIds.has(id) && toIds.has(id)).sort(),
    technologyIds.filter((id) => toIds.has(id) && !fromIds.has(id)).sort(),
  ];
  const xPositions = [100, 410, 720];
  const positions: Record<string, { x: number; y: number }> = {};

  columns.forEach((column, columnIndex) => {
    const gap = column.length > 1 ? 630 / (column.length - 1) : 0;
    column.forEach((technologyId, index) => {
      const orderedIndex = columnIndex === 1 ? column.length - index - 1 : index;
      positions[technologyId] = {
        x: xPositions[columnIndex],
        y: column.length === 1 ? (columnIndex === 1 ? 685 : 370) : 55 + orderedIndex * gap,
      };
    });
  });

  return positions;
}
