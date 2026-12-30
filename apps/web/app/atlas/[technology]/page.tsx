// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DatasetFreshness } from "@/components/dataset-freshness";
import { ExplorationLink } from "@/components/exploration-link";
import { ExpandableEvents } from "@/components/expandable-events";
import { ExpandableReleaseCycles } from "@/components/expandable-release-cycles";
import { LifecycleTimeline } from "@/components/lifecycle-timeline";
import { advisories, publicationGroups, security } from "@/lib/security";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SupportPolicy } from "@/components/support-policy";
import { catalog, dataset, getTechnologyRecord } from "@/lib/catalog";
import {
  getTechnologyHistoricalEvents,
  getTechnologyRelationships,
} from "@/lib/constellation";
import { categoryLabels } from "@/lib/lifecycle";

type TechnologyPageProps = {
  params: Promise<{ technology: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return catalog.map(({ id }) => ({ technology: id }));
}

export async function generateMetadata({ params }: TechnologyPageProps): Promise<Metadata> {
  const { technology: technologyId } = await params;
  const record = getTechnologyRecord(technologyId);

  return record
    ? {
        title: `${record.technology.name} lifecycle`,
        description: record.technology.description,
      }
    : { title: "Technology not found" };
}

export default async function TechnologyPage({ params }: TechnologyPageProps) {
  const { technology: technologyId } = await params;
  const record = getTechnologyRecord(technologyId);

  if (!record) {
    notFound();
  }

  const { technology, releaseCycles, events, sources } = record;
  const relationships = getTechnologyRelationships(technology.id);
  const covered = technology.id === security.technologyId;
  const publications = covered ? publicationGroups(advisories) : [];
  const historicalEvents = getTechnologyHistoricalEvents(technology.id);

  return (
    <div id="top">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />

      <main id="main-content">
        <header className="technology-hero">
          <nav aria-label="Breadcrumb">
            <ExplorationLink href="/atlas">Atlas</ExplorationLink><span aria-hidden="true">/</span><span>{technology.name}</span>
          </nav>
          <div className="technology-hero__layout">
            <div>
              <p className="eyebrow">{categoryLabels[technology.category]} / Lifecycle record</p>
              <h1>{technology.name}</h1>
              <p className="technology-hero__lead">{technology.description}</p>
              <div className="hero__actions">
                <a className="button button--primary" href="#release-cycles">Inspect release cycles</a>
                {relationships.length > 0 ? (
                  <ExplorationLink className="button" href={`/constellation?technology=${technology.id}#graph-title`}>
                    Explore {relationships.length} relationship{relationships.length === 1 ? "" : "s"}
                  </ExplorationLink>
                ) : null}
                {technology.releasePolicyUrl ? (
                  <a className="button" href={technology.releasePolicyUrl} rel="noreferrer" target="_blank">
                    Release policy <span aria-hidden="true">↗</span>
                  </a>
                ) : null}
              </div>
            </div>
            <dl className="technology-summary">
              <div><dt>Release cycles</dt><dd>{releaseCycles.length}</dd></div>
              <div><dt>Evidence records</dt><dd>{sources.length}</dd></div>
              <div><dt>Dataset updated</dt><dd><time dateTime={dataset.generatedAt}>{dataset.generatedAt.slice(0, 10)}</time></dd></div>
            </dl>
          </div>
          <DatasetFreshness generatedAt={dataset.generatedAt} />
        </header>

        <SupportPolicy technology={technology} />

        {relationships.length > 0 ? (
          <section className="section" aria-labelledby="relationships-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Constellation / Connected evidence</p>
                <h2 id="relationships-title">Conceptual relationships</h2>
              </div>
              <p>These product-level edges are sourced claims, not version compatibility or transitive dependencies.</p>
            </div>
            <div className="relationship-list">
              {relationships.map((relationship) => (
                <article key={relationship.id}>
                  <p className="technical-label">{relationship.kindLabel}</p>
                  <h3>
                    <ExplorationLink href={`/atlas/${relationship.fromTechnology.id}`}>{relationship.fromTechnology.name}</ExplorationLink>
                    <span aria-hidden="true"> → </span>
                    <ExplorationLink href={`/atlas/${relationship.toTechnology.id}`}>{relationship.toTechnology.name}</ExplorationLink>
                  </h3>
                  <p>{relationship.summary}</p>
                  <p className="relationship-list__sources">
                    Evidence: <a href={relationship.sources[0].url}>{relationship.sources[0].name}</a>
                  </p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="section" aria-labelledby="timeline-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Timeline / Compare cycles</p>
              <h2 id="timeline-title">Lifecycle over time</h2>
            </div>
            <p>Zoom, pan, filter milestones, and compare multiple release cycles. The cursor starts at the snapshot date.</p>
          </div>
          <LifecycleTimeline
            cycles={releaseCycles}
            events={events}
            historicalEvents={historicalEvents}
            securityEvents={publications}
            snapshotDate={dataset.generatedAt.slice(0, 10)}
            technologyName={technology.name}
          />
        </section>

        <section className="section" id="security-coverage" aria-labelledby="security-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Security / {covered ? "Partial coverage" : "Outside coverage"}</p>
              <h2 id="security-title">{covered ? "Angular advisories" : "Security coverage"}</h2>
            </div>
            <p>{covered
              ? `Only ${advisories.length} selected ${security.packageName} records are covered. The Security lane counts publications by UTC date. Compare an exact version to check each range.`
              : `${technology.name} is outside the current sample. Its vulnerability status is unknown. Security currently covers selected ${security.packageName} advisories.`}</p>
          </div>
          {covered && (
            <div className="security-publications">
              {advisories.map(({ advisory }, index) => {
                const date = advisory.published?.slice(0, 10);
                const startsDay = date && date !== advisories[index - 1]?.advisory.published?.slice(0, 10);
                return (
                  <article key={advisory.id} id={startsDay ? `published-${date}` : undefined}>
                    <span className="technical-label">{date ?? "Unknown date"} · {advisory.id}</span>
                    <h3><ExplorationLink href={`/security/${advisory.id}`}>{advisory.summary ?? advisory.id}</ExplorationLink></h3>
                    {advisory.withdrawn && <p>Withdrawn</p>}
                  </article>
                );
              })}
            </div>
          )}
          <ExplorationLink className="button" href="/security">{covered ? "Compare npm versions" : "Explore Security coverage"} →</ExplorationLink>
        </section>

        <section className="section" id="release-cycles" aria-labelledby="release-cycles-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Branches / Versions</p>
              <h2 id="release-cycles-title">Release cycles</h2>
            </div>
            <p>Dates reflect the cited sources. Unknown values are preserved explicitly.</p>
          </div>
          <ExpandableReleaseCycles
            cycles={releaseCycles}
            technologyId={technology.id}
            technologyName={technology.name}
            supportPolicy={technology.supportPolicy}
          />
        </section>

        <section className="section" aria-labelledby="evidence-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Trace / Evidence</p>
              <h2 id="evidence-title">Events and sources</h2>
            </div>
            <p>Temporal claims and their provenance remain inspectable side by side.</p>
          </div>
          <div className="data-layout">
            <ExpandableEvents events={events} />
            <div className="source-stack">
              {sources.map((source, index) => (
                <aside className="evidence-panel" key={source.id}>
                  <span className="technical-label">Evidence / {String(index + 1).padStart(2, "0")}</span>
                  <h3>{source.name}</h3>
                  <dl>
                    <div><dt>Retrieved</dt><dd><time dateTime={source.retrievedAt}>{source.retrievedAt.slice(0, 10)}</time></dd></div>
                    <div><dt>License</dt><dd><a href={source.licenseUrl} rel="noreferrer" target="_blank">{source.license} <span aria-hidden="true">↗</span></a></dd></div>
                    <div><dt>Schema</dt><dd>{dataset.schemaVersion}</dd></div>
                  </dl>
                  <a className="source-link" href={source.url} rel="noreferrer" target="_blank">Open source record <span aria-hidden="true">↗</span></a>
                </aside>
              ))}
            </div>
          </div>
          <p className="dataset-download">
            Portable records: <a href={`/datasets/${technology.id}.json`}>JSON</a>{" · "}
            <a href={`/datasets/${technology.id}.md`}>Markdown</a>
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
