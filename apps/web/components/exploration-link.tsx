// SPDX-License-Identifier: AGPL-3.0-only

"use client";

import type { ComponentProps } from "react";
import { explorationHref } from "@/lib/exploration-url";
import { useExplorationSearch } from "@/lib/use-exploration-search";

export function ExplorationLink({ href, ...props }: ComponentProps<"a"> & { href: string }) {
  const search = useExplorationSearch();
  return <a {...props} href={explorationHref(href, search)} />;
}
