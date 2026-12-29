import type { Adapter } from "../types";
import { ashby } from "./ashby";
import { eightfold } from "./eightfold";
import { greenhouse } from "./greenhouse";
import { lever } from "./lever";
import { smartrecruiters } from "./smartrecruiters";
import { workable } from "./workable";
import { workday } from "./workday";
import { amazon } from "./custom/amazon";

/** Custom (non-ATS) adapters, referenced from the registry as { type: "custom", adapter: "<key>" }. */
export const customAdapters: Record<string, Adapter<any>> = { amazon };

/** Adapter registry keyed by SourceConfig["type"]. A type with no adapter => health "skipped" + link-only in the UI. */
export const adapters: Record<string, Adapter<any>> = {
  greenhouse, lever, ashby, workable, smartrecruiters, workday, eightfold,
};

export function resolveAdapter(source: { type: string; adapter?: string }): Adapter<any> | undefined {
  if (source.type === "custom") return source.adapter ? customAdapters[source.adapter] : undefined;
  return adapters[source.type];
}
