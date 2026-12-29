import type { Company } from "@jobwatch/core";
import { bigTech } from "./registry/big-tech";
import { aiLabs } from "./registry/ai-labs";
import { largeProduct } from "./registry/large-product";
import { midSize } from "./registry/mid-size";
import { largeStartup } from "./registry/large-startup";
import { consulting } from "./registry/consulting";
import { indiaProduct } from "./registry/india-product";

export { resources } from "./resources";

/**
 * Add a company = add one entry in a file under ./registry. Nothing else changes.
 * Every entry MUST have a careerUrl (link-first, fetch-optional). Use source.type "link-only" when no job API is known.
 */
export const companies: Company[] = [
  ...bigTech, ...aiLabs, ...largeProduct, ...midSize, ...largeStartup, ...consulting, ...indiaProduct,
];
