/** FNV-1a 32-bit hash, base36. Deterministic, no crypto dependency (works in browser + node). */
function hash(str: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

/** File/URL safe identifier for a job id (job ids may contain ':', '/', etc.). Stable across runs. */
export function jobSlug(jobId: string): string {
  return `${jobId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80)}-${hash(jobId)}`;
}

export const INDIA_CITIES = [
  "Bengaluru", "Hyderabad", "Pune", "Mumbai", "Delhi NCR", "Chennai", "Kolkata", "Ahmedabad", "Kochi", "Jaipur", "Chandigarh",
] as const;
