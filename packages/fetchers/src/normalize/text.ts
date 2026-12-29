import sanitizeHtml from "sanitize-html";

const ENTITIES: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** Some sources (Greenhouse) return HTML that is itself entity-escaped. Decode it once. */
export function unescapeIfEscaped(html: string): string {
  if (!/&lt;\s*\/?[a-z]/i.test(html) || /<(p|div|ul|li|br|h\d)\b/i.test(html)) return html;
  return html.replace(/&(lt|gt|amp|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m);
}

const MAX_HTML = 40_000;

/** Allow-listed HTML only (PRD 6.4). Strips scripts, styles, iframes, handlers; forces safe links. */
export function sanitizeDescription(html: string): string {
  const clean = sanitizeHtml(unescapeIfEscaped(html), {
    allowedTags: ["p", "ul", "ol", "li", "strong", "b", "em", "i", "a", "br", "h1", "h2", "h3", "h4", "code", "pre", "blockquote"],
    allowedAttributes: { a: ["href", "rel", "target"] },
    allowedSchemes: ["http", "https", "mailto"],
    transformTags: { a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer", target: "_blank" }) },
  });
  return clean.length > MAX_HTML ? clean.slice(0, MAX_HTML) + "<p>…</p>" : clean;
}

export function htmlToText(html: string): string {
  return sanitizeHtml(unescapeIfEscaped(html), { allowedTags: [], allowedAttributes: {} })
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, " ").trim();
}

export function snippet(html: string | undefined, max = 300): string | undefined {
  if (!html) return undefined;
  const t = htmlToText(html);
  if (!t) return undefined;
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}
