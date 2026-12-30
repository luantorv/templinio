// SPDX-License-Identifier: AGPL-3.0-only

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdvisoryCheck } from "@/components/security-explorer";
import { DatasetFreshness } from "@/components/dataset-freshness";
import { ExplorationLink } from "@/components/exploration-link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { advisories, chronology, security } from "@/lib/security";
import "../security.css";

type Props = { params: Promise<{ id: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return advisories.map(({ advisory }) => ({ id: advisory.id }));
}

function getRecord(id: string) {
  return advisories.find(({ advisory }) => advisory.id === id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  return { title: getRecord(id)?.advisory.summary ?? id };
}

export default async function AdvisoryPage({ params }: Props) {
  const record = getRecord((await params).id);
  if (!record) notFound();
  const { advisory, githubSeverity, source } = record;
  const ratings = [...advisory.severity, ...advisory.affected.flatMap((item) => item.severity)];
  const reference = advisory.references.find((item) => item.type === "ADVISORY" && item.url.startsWith("https://"));
  return (
    <div id="top">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader />
      <main id="main-content" className="security-page">
        <header className="page-hero security-detail">
          <ExplorationLink href="/security">← Security explorer</ExplorationLink>
          <p className="eyebrow">{advisory.id} · {advisory.aliases.join(" · ") || "Aliases unknown"}</p>
          <h1>{advisory.summary ?? advisory.id}</h1>
          <div className="page-hero__meta">
            <span>GitHub severity · {githubSeverity ?? "Unknown"}</span>
            <span>{advisory.withdrawn ? "Withdrawn" : "In snapshot"}</span>
            <ExplorationLink href={`/atlas/${security.technologyId}#timeline-title`}>Angular timeline →</ExplorationLink>
            <a href={source.url}>GitHub advisory ↗</a>
          </div>
          <DatasetFreshness generatedAt={source.retrievedAt} />
        </header>
        <section className="section security-evidence" aria-labelledby="versions">
          <div>
            <p className="eyebrow">npm / {security.packageName}</p>
            <h2 id="versions">Affected versions</h2>
            {advisory.withdrawn && <p role="status">Withdrawn on {advisory.withdrawn.slice(0, 10)}. Ranges below are historical.</p>}
            <p>Each row describes an OSV range. A fixed version closes that range. The last affected
              version is included. Check each branch separately.</p>
            <div className="security-ranges">
              {advisory.affected.map((entry, index) => (
                <div key={index}>
                  {entry.ranges.map((range, rangeIndex) => (
                    <div className="security-interval" key={rangeIndex}>
                      <span>{range.type}</span>
                      {range.events.map((event, eventIndex) => {
                        const [[kind, version]] = Object.entries(event);
                        const label = { introduced: "From", fixed: "Fixed in", last_affected: "Last affected", limit: "Before" }[kind];
                        return <span key={eventIndex}>{label} <strong>{kind === "introduced" && version === "0" ? "Beginning" : version}</strong></span>;
                      })}
                      {!range.events.some((event) => "fixed" in event) && <span>Fix unknown</span>}
                    </div>
                  ))}
                  {entry.versions.length > 0 && <p>Listed versions · {entry.versions.join(", ")}</p>}
                  {!entry.ranges.length && !entry.versions.length && <p>Version evidence unknown</p>}
                </div>
              ))}
              {!advisory.affected.length && <p>Package evidence unavailable.</p>}
            </div>
            <p>OSV lists fixes by version. Whether you have installed one is unknown.</p>
          </div>
          <AdvisoryCheck record={record} name={security.packageName} />
        </section>
        <section className="section security-evidence" aria-labelledby="chronology">
          <div>
            <p className="eyebrow">Evidence / Dates in UTC</p>
            <h2 id="chronology">Advisory history</h2>
            <p>Release dates come from Angular’s changelog. Fixes can precede public disclosure.</p>
            <ol className="security-history">
              {chronology(record).map(({ label, date, url }) => (
                <li key={label}>
                  {date ? <time dateTime={date}>{date}</time> : <span>Unknown</span>}
                  {url ? <a href={url}>{label} ↗</a> : label}
                </li>
              ))}
            </ol>
            <p>Discovery date · Unknown<br />Mitigation announcement · Unknown</p>
            <p>Check the <a href={source.url}>current advisory</a> for mitigation guidance and updated fixes.</p>
          </div>
          <aside className="security-source">
            <h3>Severity evidence</h3>
            <p>GitHub rating · {githubSeverity ?? "Unknown"}</p>
            {ratings.map((rating, index) => (
              <p key={index}>{rating.type} · {rating.source ?? "Advisory database"}<br /><code>{rating.score}</code></p>
            ))}
            {!ratings.length && <p>Scoring vector unknown</p>}
            <h3>Sources and license</h3>
            <p><a href={source.url}>{source.provider}</a> · <a href={source.upstream}>Source JSON</a> · <a href={source.via}>OSV.dev</a></p>
            {reference && <p><a href={reference.url}>Additional advisory ↗</a></p>}
            <p>Retrieved <time dateTime={source.retrievedAt}>{source.retrievedAt.slice(0, 10)}</time>
              {" · "}<a href={source.licenseUrl}>{source.license}</a></p>
            <p>{source.changes}</p>
          </aside>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
