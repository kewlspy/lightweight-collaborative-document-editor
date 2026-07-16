import sanitizeHtml from "sanitize-html";

/**
 * The exact tag set TipTap's StarterKit can produce with the toolbar we ship.
 * Anything outside this list is dropped rather than escaped, so a stored
 * <script> can never reach a client — including content that arrives via file
 * upload or a hand-crafted PATCH rather than through the editor.
 */
const ALLOWED_TAGS = [
  "p",
  "br",
  "strong",
  "em",
  "u",
  "s",
  "code",
  "pre",
  "blockquote",
  "h1",
  "h2",
  "h3",
  "ul",
  "ol",
  "li",
  "hr",
];

export function sanitizeDocumentHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ALLOWED_TAGS,
    // No attributes at all: the editor needs none, and this removes
    // href/src/style/on* — i.e. javascript: URLs and inline handlers — outright.
    allowedAttributes: {},
    // Drop the contents of these entirely rather than keeping inner text.
    nonTextTags: ["script", "style", "textarea", "option", "noscript"],
  });
}

/**
 * Plain-text excerpt for document list cards. Never render stored HTML with
 * dangerouslySetInnerHTML — this exists so we don't have to.
 */
export function htmlToExcerpt(html: string, maxLength = 140): string {
  const text = sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();

  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
}
