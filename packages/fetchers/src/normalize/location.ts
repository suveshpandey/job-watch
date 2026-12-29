import { INDIA_CITIES } from "@jobwatch/core";

export type ParsedLocation = {
  raw: string;
  cities: string[];
  countries: string[];
  remote: "remote" | "hybrid" | "onsite" | "unknown";
  remoteRestricted: boolean;
};

const INDIA_CITY_ALIASES: Record<string, (typeof INDIA_CITIES)[number]> = {
  bengaluru: "Bengaluru", bangalore: "Bengaluru", hyderabad: "Hyderabad", pune: "Pune", mumbai: "Mumbai", bombay: "Mumbai",
  delhi: "Delhi NCR", "new delhi": "Delhi NCR", gurgaon: "Delhi NCR", gurugram: "Delhi NCR", noida: "Delhi NCR", "greater noida": "Delhi NCR",
  chennai: "Chennai", kolkata: "Kolkata", ahmedabad: "Ahmedabad", kochi: "Kochi", cochin: "Kochi", jaipur: "Jaipur", chandigarh: "Chandigarh",
};

// substring (word-boundary) -> ISO country. Order matters little; first hit per token wins.
const COUNTRIES: [RegExp, string][] = [
  [/\bindia\b|\bIN\b/, "IN"],
  [/\bunited states\b|\busa\b|\bu\.s\.|\bUS\b/i, "US"],
  [/\bunited kingdom\b|\buk\b|\bengland\b|\bscotland\b/i, "GB"],
  [/\bcanada\b|\bontario\b|\bbritish columbia\b|\bquebec\b|\balberta\b/i, "CA"], [/\bgermany\b/i, "DE"], [/\bfrance\b/i, "FR"], [/\bireland\b/i, "IE"], [/\bnetherlands\b/i, "NL"],
  [/\bspain\b/i, "ES"], [/\bpoland\b/i, "PL"], [/\bsweden\b/i, "SE"], [/\bswitzerland\b/i, "CH"], [/\bsingapore\b/i, "SG"],
  [/\baustralia\b/i, "AU"], [/\bjapan\b/i, "JP"], [/\bisrael\b/i, "IL"], [/\bbrazil\b/i, "BR"], [/\bmexico\b/i, "MX"],
  [/\bchina\b/i, "CN"], [/\bsouth korea\b|\bkorea\b/i, "KR"], [/\btaiwan\b/i, "TW"], [/\bhong kong\b/i, "HK"],
  [/\bphilippines\b/i, "PH"], [/\bindonesia\b/i, "ID"], [/\bmalaysia\b/i, "MY"], [/\bthailand\b/i, "TH"], [/\bvietnam\b/i, "VN"],
  [/\bnew zealand\b/i, "NZ"], [/\bargentina\b/i, "AR"], [/\bcolombia\b/i, "CO"], [/\bchile\b/i, "CL"], [/\bturkey\b|\btürkiye\b/i, "TR"],
  [/\bukraine\b/i, "UA"], [/\bromania\b/i, "RO"], [/\bczech/i, "CZ"], [/\baustria\b/i, "AT"], [/\bbelgium\b/i, "BE"], [/\bdenmark\b/i, "DK"],
  [/\bnorway\b/i, "NO"], [/\bfinland\b/i, "FI"], [/\bhungary\b/i, "HU"], [/\bgreece\b/i, "GR"], [/\bsouth africa\b/i, "ZA"], [/\bnigeria\b/i, "NG"],
  [/\bpakistan\b/i, "PK"], [/\bbangladesh\b/i, "BD"], [/\bsri lanka\b/i, "LK"], [/\bcosta rica\b/i, "CR"], [/\bperu\b/i, "PE"], [/\blithuania\b/i, "LT"],
  [/\bestonia\b/i, "EE"], [/\bbulgaria\b/i, "BG"], [/\bserbia\b/i, "RS"], [/\bcroatia\b/i, "HR"], [/\bluxembourg\b/i, "LU"], [/\bsaudi\b/i, "SA"],
  [/\blondon\b|\bmanchester\b|\bedinburgh\b/i, "GB"], [/\bdublin\b/i, "IE"], [/\bberlin\b|\bmunich\b|\bhamburg\b/i, "DE"], [/\bparis\b/i, "FR"],
  [/\bamsterdam\b/i, "NL"], [/\btokyo\b/i, "JP"], [/\bseoul\b/i, "KR"], [/\btoronto\b|\bvancouver\b|\bmontreal\b|\bottawa\b/i, "CA"],
  [/\bsydney\b|\bmelbourne\b/i, "AU"], [/\bzurich\b/i, "CH"], [/\btel aviv\b/i, "IL"], [/\bwarsaw\b|\bkrakow\b/i, "PL"], [/\bstockholm\b/i, "SE"],
  [/\bmadrid\b|\bbarcelona\b/i, "ES"], [/\bs[aã]o paulo\b/i, "BR"], [/\bmexico city\b/i, "MX"], [/\btaipei\b/i, "TW"], [/\bbeijing\b|\bshanghai\b/i, "CN"], [/\bunited arab emirates\b|\buae\b|\bdubai\b/i, "AE"], [/\bportugal\b/i, "PT"], [/\bitaly\b/i, "IT"],
];
const US_STATE_NAMES = /\b(alabama|alaska|arizona|arkansas|california|colorado|connecticut|delaware|florida|georgia|hawaii|idaho|illinois|indiana|iowa|kansas|kentucky|louisiana|maine|maryland|massachusetts|michigan|minnesota|mississippi|missouri|montana|nebraska|nevada|new hampshire|new jersey|new mexico|new york|north carolina|north dakota|ohio|oklahoma|oregon|pennsylvania|rhode island|south carolina|south dakota|tennessee|texas|utah|vermont|virginia|washington|west virginia|wisconsin|wyoming)\b/i;
const US_STATES = /,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|DC)\b/;
const US_CITIES = /\b(san francisco|new york|seattle|austin|boston|los angeles|mountain view|palo alto|sunnyvale|redmond|chicago|denver|atlanta|san jose|menlo park|cupertino|washington)\b/i;
const REGION_WORDS = /\b(emea|europe|americas|north america|latam|latin america|apac|us only|usa only|canada only|uk only|eu only)\b/i;

const NOT_A_CITY = /^(remote|hybrid|onsite|on-site|anywhere|global|worldwide|multiple locations?|various|home[- ]?based|virtual)$/i;

function splitLocations(raw: string): string[] {
  return raw.split(/;|\||\sor\s|\s\/\s|\bOR\b/i).map((s) => s.trim()).filter(Boolean);
}

export function parseLocation(raw: string, extra: string[] = [], isRemoteHint?: boolean): ParsedLocation {
  const all = [raw, ...extra].filter(Boolean);
  const joined = all.join(" ; ");
  const countries = new Set<string>();
  const cities = new Set<string>();

  for (const part of all.flatMap(splitLocations)) {
    const lower = part.toLowerCase();
    // India cities (also implies country IN)
    for (const [alias, city] of Object.entries(INDIA_CITY_ALIASES)) {
      if (new RegExp(`\\b${alias}\\b`).test(lower)) { cities.add(city); countries.add("IN"); }
    }
    for (const [re, iso] of COUNTRIES) {
      if (iso === "IN" ? /\bindia\b/i.test(part) : re.test(part)) countries.add(iso);
    }
    if (US_STATES.test(part) || US_CITIES.test(part) || /^(.*\bremote\b.*)$/i.test(part) && US_STATE_NAMES.test(part)) countries.add("US");
    // generic city: first comma segment, if not obviously a country/remote word and not India (handled above)
    const first = part.split(",")[0]?.trim() ?? "";
    if (first && first.length < 40 && !NOT_A_CITY.test(first) && !COUNTRIES.some(([re]) => re.test(first) && first.split(/\s+/).length <= 2) && !cities.has(first) && !/\bremote\b/i.test(first)) {
      if (!Object.keys(INDIA_CITY_ALIASES).some((a) => lower.includes(a))) cities.add(first);
    }
  }

  let remote: ParsedLocation["remote"] = "unknown";
  if (/\bhybrid\b/i.test(joined)) remote = "hybrid";
  else if (/\bremote\b|\banywhere\b|\bwork from home\b|\bdistributed\b/i.test(joined) || isRemoteHint === true) remote = "remote";
  else if (joined.trim()) remote = "onsite";

  // Restricted remote: remote but tied to a region/country list that excludes India
  let remoteRestricted = false;
  if (remote === "remote") {
    const hasIndia = countries.has("IN");
    remoteRestricted = !hasIndia && (countries.size > 0 || REGION_WORDS.test(joined));
    if (/\b(global|worldwide|anywhere|apac|asia)\b/i.test(joined)) remoteRestricted = false;
  }
  return { raw, cities: [...cities], countries: [...countries], remote, remoteRestricted };
}
