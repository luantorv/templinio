// SPDX-License-Identifier: AGPL-3.0-only

"use client";

import { useState } from "react";
import type { SecurityRecord } from "@templinio/security";
import { matchLabels, searchAdvisories, versionEvidence } from "@/lib/advisory-search";
import { patchExplorationSearch } from "@/lib/exploration-url";
import { useExplorationSearch, writeExplorationSearch } from "@/lib/use-exploration-search";
import { ExplorationLink } from "./exploration-link";

function VersionInput({ name, value, onChange }: {
  name: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label>
      Compare {name} locally
      <input type="text" value={value} maxLength={256} autoComplete="off" spellCheck={false}
        placeholder="Exact version, e.g. 20.3.16" onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function VersionResult({ record, name, version }: {
  record: SecurityRecord;
  name: string;
  version: string;
}) {
  const result = versionEvidence(record, name, version);
  return result ? <strong className="security-match" data-result={result}>{matchLabels[result]}</strong> : null;
}

export function AdvisoryCheck({ record, name }: { record: SecurityRecord; name: string }) {
  const [version, setVersion] = useState("");
  return (
    <div className="security-check">
      <VersionInput name={name} value={version} onChange={setVersion} />
      <p role="status"><VersionResult record={record} name={name} version={version} /></p>
      <p>Version matching alone cannot establish exploitability or verify installation of a patch.</p>
    </div>
  );
}

export function SecurityExplorer({ records, name }: { records: SecurityRecord[]; name: string }) {
  const [version, setVersion] = useState("");
  const search = useExplorationSearch();
  const params = new URLSearchParams(search);
  const query = params.get("advisory") ?? "";
  const levels = Array.from(new Set(records.map((record) => record.githubSeverity ?? "UNKNOWN"))).sort();
  const severity = levels.find((level) => level === params.get("severity")) ?? "";
  const results = searchAdvisories(records, query, severity);
  const evaluated = results.map((record) => ({
    record, result: versionEvidence(record, name, version),
  }));
  const matches = evaluated.filter(({ result }) => result === "confirmed");
  const unresolved = evaluated.filter(({ result }) => result === "potential" || result === "unknown");
  const update = (patch: Record<string, string | null>, replace = false) =>
    writeExplorationSearch(patchExplorationSearch(search, patch), replace);

  return (
    <section className="security-explorer" aria-label="Advisory explorer">
      <div className="security-controls">
        <label>Search advisories
          <input type="search" value={query} placeholder="GHSA, CVE, package or summary" maxLength={160}
            onChange={(event) => update({ advisory: event.target.value || null }, true)} />
        </label>
        <label>GitHub severity
          <select value={severity} onChange={(event) => update({ severity: event.target.value || null })}>
            <option value="">All severities</option>
            {levels.map((level) => <option key={level} value={level}>{level}</option>)}
          </select>
        </label>
        <VersionInput name={name} value={version} onChange={setVersion} />
        <button className="button" type="button" onClick={() => {
          setVersion("");
          update({ advisory: null, severity: null });
        }}>Reset</button>
      </div>
      <div className="security-count" role="status">
        {results.length} of {records.length} advisories
        {version.trim() && ` · ${matches.length} exact matches · ${unresolved.length} unresolved among visible records`}
      </div>
      {!results.length && <p>Try another identifier or clear the severity filter. This sample covers only selected advisories.</p>}
      <div className="security-list">
        {evaluated.map(({ record, result }) => {
          const { advisory, githubSeverity } = record;
          return (
            <article key={advisory.id}>
              <div className="security-identity">
                <span className="security-level" data-level={githubSeverity}>{githubSeverity ?? "UNKNOWN"}</span>
                {advisory.withdrawn && <strong>Withdrawn</strong>}
                <span>{advisory.published?.slice(0, 10) ?? "Date unknown"}</span>
              </div>
              <div>
                <p className="technical-label">{advisory.id} · {advisory.aliases.join(" · ") || "No aliases reported"}</p>
                <h2><ExplorationLink href={`/security/${advisory.id}`}>{advisory.summary ?? advisory.id}</ExplorationLink></h2>
                {result && <strong className="security-match" data-result={result}>{matchLabels[result]}</strong>}
              </div>
              <ExplorationLink className="button" href={`/security/${advisory.id}`} aria-label={`Inspect ${advisory.id}`}>Inspect →</ExplorationLink>
            </article>
          );
        })}
      </div>
      <p className="security-note">Versions are compared locally. Filters are included in shareable links. A match establishes version membership only.
        Exploitability depends on usage and configuration. Missing results leave other risks unknown.</p>
    </section>
  );
}
