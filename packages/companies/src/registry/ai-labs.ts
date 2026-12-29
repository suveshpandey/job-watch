import type { Company } from "@jobwatch/core";

export const aiLabs: Company[] = [
  { id: "anthropic", name: "Anthropic", careerUrl: "https://www.anthropic.com/careers", category: "ai-lab", tags: ["ai"], source: { type: "greenhouse", board: "anthropic" } },
  { id: "openai", name: "OpenAI", careerUrl: "https://openai.com/careers/", category: "ai-lab", tags: ["ai"], source: { type: "ashby", board: "openai" } },
  { id: "google-deepmind", name: "Google DeepMind", careerUrl: "https://deepmind.google/about/careers/", category: "ai-lab", tags: ["ai"], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "mistral-ai", name: "Mistral AI", careerUrl: "https://mistral.ai/careers/", category: "ai-lab", tags: ["ai"], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "cohere", name: "Cohere", careerUrl: "https://cohere.com/careers", category: "ai-lab", tags: ["ai"], source: { type: "ashby", board: "cohere" } },
  { id: "perplexity", name: "Perplexity", careerUrl: "https://www.perplexity.ai/hub/careers", category: "ai-lab", tags: ["ai"], source: { type: "ashby", board: "perplexity" } },
  { id: "xai", name: "xAI", careerUrl: "https://x.ai/careers", category: "ai-lab", tags: ["ai"], source: { type: "link-only", reason: "no public job API found yet" } },
  { id: "hugging-face", name: "Hugging Face", careerUrl: "https://apply.workable.com/huggingface/", category: "ai-lab", tags: ["ai"], source: { type: "workable", account: "huggingface" } },
  { id: "scale-ai", name: "Scale AI", careerUrl: "https://scale.com/careers", category: "ai-lab", tags: ["ai"], source: { type: "greenhouse", board: "scaleai" } },
  { id: "databricks", name: "Databricks", careerUrl: "https://www.databricks.com/company/careers", category: "ai-lab", tags: ["ai"], source: { type: "greenhouse", board: "databricks" } },
];
