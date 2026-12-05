// SPDX-License-Identifier: AGPL-3.0-only

"use client";

import { useEffect, useMemo, useRef } from "react";
import type {
  constellationHistoricalEvents,
  constellationRelationships,
  constellationTechnologies,
} from "@/lib/constellation";
import {
  buildConstellationLayout,
  defaultConstellationGraphState,
  filterConstellationRelationships,
  parseConstellationGraphState,
  serializeConstellationGraphState,
  type ConstellationGraphState,
} from "@/lib/constellation-graph";
import { useExplorationSearch, writeExplorationSearch } from "@/lib/use-exploration-search";
import { ExplorationLink } from "./exploration-link";

type Relationship = (typeof constellationRelationships)[number];
type Technology = (typeof constellationTechnologies)[number];
type HistoricalEvent = (typeof constellationHistoricalEvents)[number];
type RelationshipKind = Relationship["kind"];
type EvidenceSource = Relationship["sources"][number];

const kindLabels: Record<RelationshipKind, string> = {
  "framework-for": "Framework for",
  "official-client-for": "Official client for",
};

function describeBoundary(
  label: string,
  boundary: Relationship["validity"]["start"] | Relationship["validity"]["end"],
) {
  if (boundary.status === "ongoing") return `${label}: ongoing`;
  if (boundary.status === "unknown") return `${label}: unknown`;
  return `${label}: ${boundary.date} (${boundary.status})`;
}

function EvidenceSourceList({ sources }: { sources: EvidenceSource[] }) {
  return (
    <ul className="constellation-source-list">
      {sources.map((source) => (
        <li key={source.id}>
          <a href={source.url}>{source.name}</a>
          <span>Reviewed <time dateTime={source.retrievedAt}>{source.retrievedAt.slice(0, 10)}</time></span>
          <a href={source.licenseUrl}>{source.license}</a>
        </li>
      ))}
    </ul>
  );
}

export function ConstellationExplorer({
  relationships,
  technologies,
  historicalEvents,
}: {
  relationships: Relationship[];
  technologies: Technology[];
  historicalEvents: HistoricalEvent[];
}) {
  const technologyIds = useMemo(() => new Set(technologies.map(({ id }) => id)), [technologies]);
  const relationshipIds = useMemo(
    () => new Set(relationships.map(({ id }) => id)),
    [relationships],
  );
  const eventIds = useMemo(() => new Set(historicalEvents.map(({ id }) => id)), [historicalEvents]);
  const search = useExplorationSearch();
  const state = useMemo(
    () => parseConstellationGraphState(search, technologyIds, relationshipIds, eventIds),
    [search, technologyIds, relationshipIds, eventIds],
  );
  const selectedTechnology = technologies.find(({ id }) => id === state.technologyId);
  const relationshipDetailRef = useRef<HTMLElement>(null);

  const commitState = (next: ConstellationGraphState) => {
    writeExplorationSearch(serializeConstellationGraphState(next, search));
  };

  const visibleRelationships = useMemo(
    () => filterConstellationRelationships(relationships, state),
    [relationships, state],
  );
  const visibleIds = new Set(
    visibleRelationships.flatMap(({ fromTechnologyId, toTechnologyId }) => [
      fromTechnologyId,
      toTechnologyId,
    ]),
  );
  const positions = useMemo(
    () => buildConstellationLayout(technologies.map(({ id }) => id), relationships),
    [relationships, technologies],
  );
  const selectedRelationship = visibleRelationships.find(({ id }) => id === state.relationshipId);
  const selectedEvent = historicalEvents.find(({ id }) => id === state.eventId);

  useEffect(() => {
    if (!selectedRelationship || !relationshipDetailRef.current) return;

    const detail = relationshipDetailRef.current;
    const frame = window.requestAnimationFrame(() => {
      detail.focus({ preventScroll: true });
      detail.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "auto"
          : "smooth",
        block: "start",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedRelationship]);

  const edgePath = (relationship: Relationship) => {
    const from = positions[relationship.fromTechnologyId];
    const to = positions[relationship.toTechnologyId];
    return `M ${from.x + 55} ${from.y} C ${from.x + 145} ${from.y}, ${to.x - 145} ${to.y}, ${to.x - 58} ${to.y}`;
  };

  return (
    <div className="constellation-explorer">
      <div className="constellation-controls">
        <label>
          <span>Focus technology</span>
          <select
            value={state.technologyId}
            onChange={(event) => commitState({
              ...state,
              technologyId: event.target.value,
              relationshipId: null,
              eventId: null,
            })}
          >
            <option value="all">All connected technologies</option>
            {technologies.map((technology) => (
              <option key={technology.id} value={technology.id}>{technology.name}</option>
            ))}
          </select>
        </label>
        <label>
          <span>Relationship type</span>
          <select
            value={state.kind}
            onChange={(event) => commitState({
              ...state,
              kind: event.target.value as "all" | RelationshipKind,
              relationshipId: null,
              eventId: null,
            })}
          >
            <option value="all">All relationship types</option>
            <option value="framework-for">Framework for</option>
            <option value="official-client-for">Official client for</option>
          </select>
        </label>
        <label>
          <span>Traversal depth</span>
          <select
            value={state.depth}
            disabled={state.technologyId === "all"}
            onChange={(event) => commitState({
              ...state,
              depth: event.target.value === "2" ? 2 : 1,
              relationshipId: null,
              eventId: null,
            })}
          >
            <option value="1">1 hop</option>
            <option value="2">2 hops</option>
          </select>
        </label>
        <div className="constellation-controls__status">
          <p aria-live="polite">
            {visibleRelationships.length} sourced relationship{visibleRelationships.length === 1 ? "" : "s"}
          </p>
          <button type="button" onClick={() => commitState(defaultConstellationGraphState)}>
            Reset view
          </button>
        </div>
      </div>

      {selectedTechnology ? (
        <p className="exploration-context">
          Selected technology: <ExplorationLink href={`/atlas/${selectedTechnology.id}#timeline-title`}>
            {selectedTechnology.name} lifecycle
          </ExplorationLink>{" · "}<ExplorationLink href="/atlas">Back to catalog</ExplorationLink>
        </p>
      ) : null}

      <div className="constellation-map">
        <svg
          viewBox="0 0 820 740"
          role="img"
          aria-labelledby="constellation-map-title constellation-map-description"
        >
          <title id="constellation-map-title">Technology relationship graph</title>
          <desc id="constellation-map-description">
            Directed relationships between technologies in the Atlas catalog. Select a line to
            inspect its meaning, validity, and evidence.
          </desc>
          <defs>
            <marker id="constellation-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" />
            </marker>
          </defs>
          <g className="constellation-edges">
            {visibleRelationships.map((relationship) => {
              const next = { ...state, relationshipId: relationship.id, eventId: null };
              const selected = relationship.id === selectedRelationship?.id;
              return (
                <a
                  key={relationship.id}
                  href={serializeConstellationGraphState(next, search)}
                  aria-label={`Inspect ${relationship.fromTechnology.name} to ${relationship.toTechnology.name}: ${kindLabels[relationship.kind]}`}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    commitState(next);
                  }}
                >
                  <path
                    className={`constellation-edge constellation-edge--${relationship.kind}${selected ? " constellation-edge--selected" : ""}`}
                    d={edgePath(relationship)}
                    fill="none"
                    markerEnd={relationship.direction === "directed" ? "url(#constellation-arrow)" : undefined}
                  />
                  <path className="constellation-edge-hit" d={edgePath(relationship)} fill="none" />
                </a>
              );
            })}
          </g>
          <g className="constellation-nodes">
            {technologies.map((technology) => {
              const position = positions[technology.id];
              if (!position) return null;
              const active = visibleIds.has(technology.id);
              const next = {
                ...state,
                technologyId: technology.id,
                relationshipId: null,
                eventId: null,
              };
              return (
                <a
                  key={technology.id}
                  href={serializeConstellationGraphState(next, search)}
                  className={active ? "constellation-node" : "constellation-node constellation-node--muted"}
                  aria-label={`${technology.name}: focus graph on this technology`}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                    event.preventDefault();
                    commitState(next);
                  }}
                >
                  <rect x={position.x - 55} y={position.y - 24} width="110" height="48" rx="4" />
                  <text x={position.x} y={position.y + 4} textAnchor="middle">{technology.name}</text>
                </a>
              );
            })}
          </g>
        </svg>
      </div>

      <div className="constellation-legend" aria-label="Relationship legend">
        <span><i className="constellation-key constellation-key--framework" />Framework for</span>
        <span><i className="constellation-key constellation-key--client" />Official client for</span>
        <span>Arrows point toward the related platform or language.</span>
      </div>

      {selectedRelationship ? (
        <article
          aria-live="polite"
          className="relationship-detail"
          id="selected-edge"
          ref={relationshipDetailRef}
          tabIndex={-1}
        >
          <div>
            <p className="technical-label">Selected edge / {kindLabels[selectedRelationship.kind]}</p>
            <h3>{selectedRelationship.fromTechnology.name} → {selectedRelationship.toTechnology.name}</h3>
            <p>{selectedRelationship.summary}</p>
          </div>
          <dl>
            <div><dt>Direction</dt><dd>{selectedRelationship.direction}</dd></div>
            <div><dt>Validity</dt><dd>{describeBoundary("Start", selectedRelationship.validity.start)}; {describeBoundary("end", selectedRelationship.validity.end)}</dd></div>
            <div>
              <dt>Evidence</dt>
              <dd><EvidenceSourceList sources={selectedRelationship.sources} /></dd>
            </div>
          </dl>
          <p className="relationship-detail__records">
            Atlas records: <ExplorationLink href={`/atlas/${selectedRelationship.fromTechnology.id}`}>{selectedRelationship.fromTechnology.name}</ExplorationLink>
            {" · "}<ExplorationLink href={`/atlas/${selectedRelationship.toTechnology.id}`}>{selectedRelationship.toTechnology.name}</ExplorationLink>
          </p>
        </article>
      ) : null}

      {visibleRelationships.length === 0 ? (
        <div className="constellation-empty" role="status">
          <h3>No relationships match this view.</h3>
          <p>Reset the filters or choose another relationship type.</p>
        </div>
      ) : (
        <div className="relationship-list" aria-label="Visible relationship evidence">
          {visibleRelationships.map((relationship) => (
            <article key={relationship.id}>
              <p className="technical-label">{kindLabels[relationship.kind]}</p>
              <h3>
                <ExplorationLink href={`/atlas/${relationship.fromTechnology.id}`}>{relationship.fromTechnology.name}</ExplorationLink>
                <span aria-hidden="true"> → </span>
                <ExplorationLink href={`/atlas/${relationship.toTechnology.id}`}>{relationship.toTechnology.name}</ExplorationLink>
              </h3>
              <p>{relationship.summary}</p>
              <p className="relationship-list__sources">
                Evidence: {relationship.sources.map((source, index) => (
                  <span key={source.id}>
                    {index > 0 ? ", " : ""}<a href={source.url}>{source.name}</a>
                  </span>
                ))}
              </p>
              <button
                type="button"
                className="relationship-list__inspect"
                onClick={() => commitState({
                  ...state,
                  relationshipId: relationship.id,
                  eventId: null,
                })}
              >
                Inspect edge
              </button>
            </article>
          ))}
        </div>
      )}

      <section className="constellation-history" aria-labelledby="history-title">
        <div className="constellation-history__heading">
          <div>
            <p className="technical-label">Historical context / Sourced events</p>
            <h3 id="history-title">Forks, license changes, and milestones</h3>
          </div>
          <p>These events provide context; they are not lifecycle support events.</p>
        </div>
        {selectedEvent ? (
          <article className="history-detail" aria-live="polite">
            <p className="technical-label">Selected / {selectedEvent.typeLabel}</p>
            <h4>{selectedEvent.title}</h4>
            <p>{selectedEvent.summary}</p>
            <dl>
              <div><dt>Date</dt><dd><time dateTime={selectedEvent.date ?? undefined}>{selectedEvent.date ?? "Unknown"}</time> ({selectedEvent.dateStatus})</dd></div>
              <div><dt>Technology</dt><dd>{selectedEvent.technologies.map((technology, index) => <span key={technology.id}>{index > 0 ? ", " : ""}<ExplorationLink href={`/atlas/${technology.id}`}>{technology.name}</ExplorationLink></span>)}</dd></div>
              <div><dt>Evidence</dt><dd><EvidenceSourceList sources={selectedEvent.sources} /></dd></div>
            </dl>
          </article>
        ) : null}
        <div className="history-list">
          {historicalEvents.map((event) => (
            <article className={state.eventId === event.id ? "history-list__selected" : undefined} key={event.id}>
              <p className="technical-label">{event.typeLabel} / <time dateTime={event.date ?? undefined}>{event.date ?? "Unknown date"}</time></p>
              <h4>{event.title}</h4>
              <p>{event.summary}</p>
              <button
                type="button"
                onClick={() => commitState({
                  ...state,
                  relationshipId: null,
                  eventId: event.id,
                })}
              >
                Inspect event
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
