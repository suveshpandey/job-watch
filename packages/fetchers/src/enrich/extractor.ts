import Anthropic from "@anthropic-ai/sdk";
import { JobAI } from "@jobwatch/core";
import { normalizeSkills } from "./skills";

export type ExtractInput = { title: string; company: string; location: string; text: string };
export type Usage = { inputTokens: number; outputTokens: number };
export interface Extractor {
  extract(input: ExtractInput): Promise<{ ai: JobAI; usage: Usage }>;
}

export const DEFAULT_MODEL = "claude-haiku-5-5";

const SCHEMA = {
  type: "object",
  properties: {
    skills: { type: "array", items: { type: "string" } },
    minYears: { type: ["integer", "null"] },
    maxYears: { type: ["integer", "null"] },
    seniority: { type: ["string", "null"], enum: ["intern", "entry", "mid", "senior", "staff-plus", "manager", null] },
    remoteIncludesIndia: { type: ["boolean", "null"] },
    summary: { type: "string" },
  },
  required: ["skills", "minYears", "maxYears", "seniority", "remoteIncludesIndia", "summary"],
  additionalProperties: false,
} as const;

const SYSTEM = `You extract structured facts from a software job posting. Use only what the posting says; never guess.
- skills: up to 12 concrete technologies, languages, frameworks, cloud or tools the role needs or prefers (e.g. "Python", "React", "Kubernetes", "PostgreSQL"). No soft skills, no generic words like "software".
- minYears / maxYears: years of experience required. Use null if not stated. "3+ years" => minYears 3, maxYears null. "3-5 years" => 3 and 5.
- seniority: one of intern, entry, mid, senior, staff-plus, manager, or null if unclear.
- remoteIncludesIndia: only for remote or hybrid roles. true if candidates in India are explicitly or clearly eligible (e.g. "remote anywhere", "remote in India", "APAC"), false if the posting restricts remote work to other regions or countries, null if the posting doesn't say or the role isn't remote.
- summary: one plain sentence (max 25 words) saying what the person will actually build or do.`;

export class AnthropicExtractor implements Extractor {
  private client: Anthropic;
  constructor(private model = DEFAULT_MODEL, client?: Anthropic) {
    this.client = client ?? new Anthropic({ maxRetries: 4 });
  }

  async extract(input: ExtractInput) {
    const res = await this.client.messages.create({
      model: this.model,
      max_tokens: 1024,
      system: SYSTEM,
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA as unknown as Record<string, unknown> } },
      messages: [{
        role: "user",
        content: `Company: ${input.company}\nTitle: ${input.title}\nLocation: ${input.location || "not specified"}\n\nPosting:\n${input.text}`,
      }],
    });
    if (res.stop_reason === "refusal" || res.stop_reason === "max_tokens") throw new Error(`no result (${res.stop_reason})`);
    const block = res.content.find((b) => b.type === "text");
    if (!block || block.type !== "text") throw new Error("no text block in response");
    const parsed = JobAI.parse(JSON.parse(block.text));
    return {
      ai: { ...parsed, skills: normalizeSkills(parsed.skills), summary: parsed.summary.trim().slice(0, 220) },
      usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens },
    };
  }
}
