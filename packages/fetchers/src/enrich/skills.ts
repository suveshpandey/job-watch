/** Canonical spellings for common tech names so filters group variants together. */
const CANON: Record<string, string> = {
  js: "JavaScript", javascript: "JavaScript", ts: "TypeScript", typescript: "TypeScript", node: "Node.js", nodejs: "Node.js", "node.js": "Node.js",
  react: "React", reactjs: "React", "react.js": "React", nextjs: "Next.js", "next.js": "Next.js", vue: "Vue", vuejs: "Vue", angular: "Angular",
  python: "Python", java: "Java", golang: "Go", go: "Go", rust: "Rust", "c++": "C++", cpp: "C++", "c#": "C#", dotnet: ".NET", ".net": ".NET",
  postgres: "PostgreSQL", postgresql: "PostgreSQL", mysql: "MySQL", mongodb: "MongoDB", mongo: "MongoDB", redis: "Redis", kafka: "Kafka",
  k8s: "Kubernetes", kubernetes: "Kubernetes", docker: "Docker", aws: "AWS", gcp: "GCP", azure: "Azure", terraform: "Terraform",
  graphql: "GraphQL", sql: "SQL", pytorch: "PyTorch", tensorflow: "TensorFlow", llm: "LLMs", llms: "LLMs", rag: "RAG", ml: "Machine Learning",
  "machine learning": "Machine Learning", ci: "CI/CD", "ci/cd": "CI/CD", swift: "Swift", kotlin: "Kotlin", ios: "iOS", android: "Android",
};

export function normalizeSkills(raw: string[], max = 12): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of raw) {
    const t = s.trim();
    if (!t || t.length > 40) continue;
    const name = CANON[t.toLowerCase()] ?? t;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= max) break;
  }
  return out;
}
