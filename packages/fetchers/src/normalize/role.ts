import type { RoleFamily } from "@jobwatch/core";

export type RoleClass = { include: boolean; family: RoleFamily };

/** Titles that are never engineering jobs (negatives win unless an explicit engineering term is present). */
const NEGATIVE =
  /\b(sales|account (executive|manager)|recruit(er|ing)|talent|human resources|\bhr\b|finance|financial|accountant|accounting|legal|counsel|attorney|paralegal|marketing|brand|content|communications|public relations|customer (success|support|service|experience)|support specialist|support agent|operations manager|business (analyst|development|partner)|program manager|project manager|product (manager|marketing|designer|owner)|designer|ux researcher|design researcher|office manager|executive assistant|administrative|facilities|procurement|payroll|tax|compliance|investor|partnerships?|solutions? consultant|pre-?sales|revenue|growth manager|community manager|writer|editor|trainer|instructor|physician|nurse|mechanic|technician|warehouse|driver|operator|barista|head of|\bvp\b|vice president|director|analyst|specialist|coordinator|evangelist|advocate|developer relations|gtm|go-to-market|category manager|lead generation|strategist|consultant)\b/i;

/** Any "manager" title is out unless it is an engineering manager. */
const MANAGER = /\bmanager\b/i;
const ENG_MANAGER = /\b(engineering|software|ml|ai|machine learning|data engineering|platform) manager\b/i;

/** The title must contain a role noun. Bare keywords like "full stack" or "AI" are not enough ("Full Stack Analyst, Marketing"). */
const ENGINEERING =
  /\b(engineer(s|ing)?|developer|swe|sde|sdet|programmer|devops|sre|member of technical staff|mts|software architect|forward[- ]deployed)\b/i;

/** Strong software signal: rescues a title from NEGATIVE/PRESALES/HARDWARE matches. */
const STRONG_SW = /\b(software|swe|sde|sdet|machine learning|ml|ai|llm|genai|data engineer|devops|sre|site reliability|full[- ]?stack|back[- ]?end|front[- ]?end|firmware|embedded software)\b/i;

/** "Sales Engineer", "Solutions Engineer", etc. are pre-sales and excluded even though they say engineer. */
const PRESALES_ENGINEER = /\b(sales|solutions?|support|customer|field|systems|hardware|mechanical|electrical|manufacturing|process|civil|chemical|network|test|validation|quality|industrial|facilities|manufacturing)\s+engineer\b/i;
/** Hardware / physical-engineering titles. Excluded unless the title itself has a software signal. */
const HARDWARE =
  /(?<!site )\b(mechanical|electrical|electronics?|hardware|avionics|propulsion|structur(e|es|al)|thermal|rf|analog|asic|fpga|manufacturing|civil|chemical|materials?|aerospace|optical|laser|welding|supplier|production|launch|vehicle|satellite|antenna|power|integration|mission|flight|gnc|cryogenic|fluid|aerodynamic|machining|assembly|sustaining|facilit(y|ies)|construction|environmental|safety|nuclear|biomedical|field|test|validation|quality|process|systems?|project|operations?|dsp|signal|regulatory|supply chain|logistics|radar|reliability)\s+(\w+\s+)?engineer/i;
/** Only an explicit software title rescues a pre-sales/support engineer ("AI Support Engineer" stays out). */
const PRESALES_RESCUE = /\b(software|swe|sde|sdet|devops|sre|site reliability|full[- ]?stack|back[- ]?end|front[- ]?end|machine learning engineer)\b/i;
/** Overrides PRESALES_ENGINEER / HARDWARE when clearly software-ish. */
const SOFTWARE_HINT = /\b(software|site reliability|swe|sde|backend|frontend|full[- ]?stack|platform|ai|ml|machine learning|data|cloud|infrastructure|security|devops|sre|mobile|ios|android|web)\b/i;

const FAMILY_RULES: [RegExp, RoleFamily][] = [
  [/\b(applied ai|applied ml|ai applications?|forward[- ]deployed|ai solutions?)\b/i, "applied-ai"],
  [/\b(machine learning|\bml\b|mlops|deep learning|computer vision|nlp)\b/i, "ml-engineer"],
  [/\b(ai|llm|genai|generative|artificial intelligence|agentic)\b.*\b(engineer|developer|scientist)\b|\b(engineer|developer)\b.*\b(ai|llm|genai)\b/i, "ai-engineer"],
  [/\bfull[- ]?stack\b/i, "fullstack"],
  [/\bfront[- ]?end\b|\bui engineer\b|\bweb (developer|engineer)\b|\breact\b/i, "frontend"],
  [/\bback[- ]?end\b|\bapi\b|\bserver\b/i, "backend"],
  [/\b(ios|android|mobile|flutter|react native)\b/i, "mobile"],
  [/\b(devops|sre|site reliability|reliability engineer|infrastructure|cloud engineer)\b/i, "devops-sre"],
  [/\b(platform|infra|distributed systems|systems software)\b/i, "platform-infra"],
  [/\b(data engineer|analytics engineer|data platform|etl)\b/i, "data-engineer"],
  [/\b(security|appsec|cryptograph)\b/i, "security"],
  [/\b(sdet|quality|test automation|qa)\b/i, "qa"],
  [/\b(software|swe|sde|developer|member of technical staff|mts|programmer)\b/i, "software-engineer"],
];

export function classifyRole(title: string, department?: string): RoleClass {
  const hay = `${title} ${department ?? ""}`;
  if (!ENGINEERING.test(title)) return { include: false, family: "other" };
  if (PRESALES_ENGINEER.test(title) && !PRESALES_RESCUE.test(title)) return { include: false, family: "other" };
  if (HARDWARE.test(title) && !STRONG_SW.test(title)) return { include: false, family: "other" };
  if (MANAGER.test(title) && !ENG_MANAGER.test(title)) return { include: false, family: "other" };
  if (NEGATIVE.test(title) && !(STRONG_SW.test(title) && /\b(engineer(s|ing)?|developer|swe|sde|sdet|programmer)\b/i.test(title))) {
    return { include: false, family: "other" };
  }
  for (const [re, fam] of FAMILY_RULES) if (re.test(title)) return { include: true, family: fam };
  // Title only says "engineer"; use department as a weak hint
  if (/\b(software|infrastructure|platform|ai|machine learning|data)\b/i.test(hay) && !/\b(hardware|mechanical|electrical|manufacturing)\b/i.test(hay)) {
    return { include: true, family: "software-engineer" };
  }
  return { include: false, family: "other" };
}

export type Seniority = "intern" | "entry" | "mid" | "senior" | "staff-plus" | "manager" | "unknown";

export function detectSeniority(title: string): Seniority {
  const t = title.toLowerCase();
  if (/\bintern(ship)?\b|\bco-?op\b|\bworking student\b/.test(t)) return "intern";
  if (/\b(new grad|graduate|early career|entry[- ]level|junior|\bjr\b|associate|university|apprentice|fresher)\b/.test(t) || /\b(engineer|developer)\s*(i|1)\b(?!\w)/.test(t) || /\bsde\s*1\b/.test(t)) return "entry";
  if (/\b(staff|principal|distinguished|fellow|architect|director|vp|vice president|head of)\b/.test(t)) return "staff-plus";
  if (/\b(engineering manager|manager|\bem\b|team lead|tech lead manager)\b/.test(t)) return "manager";
  if (/\b(senior|sr\.?|lead|iii|3|iv|4|sde\s*3|sde\s*iii)\b/.test(t)) return "senior";
  if (/\b(ii|2)\b|\bsde\s*2\b|\bmid\b/.test(t)) return "mid";
  return "unknown";
}

export function detectEmployment(raw: string | undefined, title: string): "full-time" | "part-time" | "contract" | "internship" | "unknown" {
  const s = `${raw ?? ""} ${title}`.toLowerCase();
  if (/intern/.test(s)) return "internship";
  if (/contract|temporary|freelance/.test(s)) return "contract";
  if (/part[- ]?time/.test(s)) return "part-time";
  if (/full[- ]?time|permanent|regular/.test(s)) return "full-time";
  return "unknown";
}
