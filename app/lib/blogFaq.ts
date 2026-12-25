export interface BlogFaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface ExtractedBlogContent {
  cleanHtml: string;
  faqs: BlogFaqItem[];
  extraSchemas: Record<string, unknown>[];
}

const REMOVAL_TOKEN = "<!--__PROFITPLUS_JSONLD_REMOVED__-->";

const NAMED_HTML_ENTITIES: Record<string, string> = {
  nbsp: " ",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  amp: "&",
};

function createFaqId(index: number): string {
  return `faq-${index + 1}`;
}

export function decodeHtmlEntities(input: string): string {
  return input.replace(
    /&(nbsp|quot|apos|lt|gt|amp|#\d+|#x[0-9a-f]+);/gi,
    (match, entity: string) => {
      const lower = entity.toLowerCase();
      if (lower in NAMED_HTML_ENTITIES) {
        return NAMED_HTML_ENTITIES[lower];
      }
      if (lower.startsWith("#x")) {
        const codePoint = Number.parseInt(lower.slice(2), 16);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      if (lower.startsWith("#")) {
        const codePoint = Number.parseInt(lower.slice(1), 10);
        return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
      }
      return match;
    },
  );
}

export function stripHtmlToPlainText(input: string): string {
  const withoutZeroWidth = input.replace(/[\u200B-\u200D\uFEFF]/g, "");
  const withLineBreaks = withoutZeroWidth
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|tr|pre|h[1-6])>/gi, "\n");
  const withoutTags = withLineBreaks.replace(/<[^>]+>/g, "");
  const decoded = decodeHtmlEntities(withoutTags).replace(/\u00A0/g, " ");
  return decoded.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

function normalizeSmartDelimiters(raw: string): string {
  return raw
    .replace(/([{\[:,]\s*)[“”]/g, '$1"')
    .replace(/[“”](\s*[:,\}\]])/g, '"$1');
}

function parseJsonLdPayload(rawText: string): unknown | null {
  const cleaned = rawText
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .trim();

  if (!cleaned) return null;

  const attempts = [
    cleaned,
    cleaned.replace(/,(\s*[}\]])/g, "$1"),
    normalizeSmartDelimiters(cleaned),
    normalizeSmartDelimiters(cleaned).replace(/,(\s*[}\]])/g, "$1"),
  ];

  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate);
    } catch {
      // try next normalization attempt
    }
  }

  return null;
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === "object" && val !== null && !Array.isArray(val);
}

function hasType(node: Record<string, unknown>, targetType: string): boolean {
  const rawType = node["@type"];
  const target = targetType.toLowerCase();
  if (typeof rawType === "string") {
    return rawType.toLowerCase() === target;
  }
  if (Array.isArray(rawType)) {
    return rawType.some(
      (entry) => typeof entry === "string" && entry.toLowerCase() === target,
    );
  }
  return false;
}

function readAnswerText(acceptedAnswer: unknown): string {
  if (typeof acceptedAnswer === "string") {
    return stripHtmlToPlainText(acceptedAnswer);
  }
  if (Array.isArray(acceptedAnswer)) {
    for (const entry of acceptedAnswer) {
      const text = readAnswerText(entry);
      if (text) return text;
    }
    return "";
  }
  if (isRecord(acceptedAnswer)) {
    if (typeof acceptedAnswer.text === "string") {
      return stripHtmlToPlainText(acceptedAnswer.text);
    }
    if (typeof acceptedAnswer.name === "string") {
      return stripHtmlToPlainText(acceptedAnswer.name);
    }
  }
  return "";
}

function readQuestionEntry(entry: unknown, index: number): BlogFaqItem | null {
  if (!isRecord(entry)) return null;

  // Support Schema.org Question shape
  if (typeof entry.name === "string" && entry.acceptedAnswer !== undefined) {
    const question = stripHtmlToPlainText(entry.name);
    const answer = readAnswerText(entry.acceptedAnswer);
    if (question && answer) {
      return { id: createFaqId(index), question, answer };
    }
  }

  // Support simplified { question, answer } shape
  if (typeof entry.question === "string" && typeof entry.answer === "string") {
    const question = stripHtmlToPlainText(entry.question);
    const answer = stripHtmlToPlainText(entry.answer);
    if (question && answer) {
      return { id: createFaqId(index), question, answer };
    }
  }

  return null;
}

function extractFromJsonLdNode(node: unknown): {
  faqs: BlogFaqItem[];
  extraSchemas: Record<string, unknown>[];
} {
  const faqs: BlogFaqItem[] = [];
  const extraSchemas: Record<string, unknown>[] = [];

  if (Array.isArray(node)) {
    for (const item of node) {
      const nested = extractFromJsonLdNode(item);
      faqs.push(...nested.faqs);
      extraSchemas.push(...nested.extraSchemas);
    }
    return { faqs, extraSchemas };
  }

  if (!isRecord(node)) {
    return { faqs, extraSchemas };
  }

  // Handle @graph container
  if (Array.isArray(node["@graph"])) {
    const remainingGraph: unknown[] = [];
    for (const graphItem of node["@graph"]) {
      const nested = extractFromJsonLdNode(graphItem);
      if (nested.faqs.length > 0 && isRecord(graphItem) && hasType(graphItem, "FAQPage")) {
        faqs.push(...nested.faqs);
      } else {
        remainingGraph.push(graphItem);
      }
    }
    if (remainingGraph.length > 0) {
      extraSchemas.push({
        ...node,
        "@graph": remainingGraph,
      });
    }
    return { faqs, extraSchemas };
  }

  // Handle FAQPage node (or object with mainEntity Question list)
  const looksLikeFaqPage =
    hasType(node, "FAQPage") ||
    (!node["@type"] && Array.isArray(node.mainEntity));

  if (looksLikeFaqPage && node.mainEntity !== undefined) {
    const entities = Array.isArray(node.mainEntity)
      ? node.mainEntity
      : [node.mainEntity];
    for (const entity of entities) {
      const parsed = readQuestionEntry(entity, faqs.length);
      if (parsed) {
        faqs.push(parsed);
      }
    }
    if (faqs.length > 0) {
      return { faqs, extraSchemas };
    }
  }

  extraSchemas.push(node);
  return { faqs, extraSchemas };
}

function dedupeFaqs(items: BlogFaqItem[]): BlogFaqItem[] {
  const seen = new Set<string>();
  const result: BlogFaqItem[] = [];

  for (const item of items) {
    const question = item.question.trim();
    const answer = item.answer.trim();
    if (!question || !answer) continue;

    const key = question.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      id: item.id || createFaqId(result.length),
      question,
      answer,
    });
  }

  return result;
}

function cleanupRemovalPlaceholders(html: string): string {
  let result = html;
  let previous = "";

  // Unwrap empty container tags that only held the removed script text
  while (result !== previous) {
    previous = result;
    result = result
      .replace(
        /(?:<br\s*\/?>|\s|&nbsp;)+<!--__PROFITPLUS_JSONLD_REMOVED__-->(?=\s*<\/(?:p|div|pre|code|span)>)/gi,
        REMOVAL_TOKEN,
      )
      .replace(
        /<(?:p|div|pre|code|span)\b[^>]*>(?:\s|&nbsp;|<br\s*\/?>)*<!--__PROFITPLUS_JSONLD_REMOVED__-->(?:\s|&nbsp;|<br\s*\/?>)*<\/(?:p|div|pre|code|span)>/gi,
        REMOVAL_TOKEN,
      );
  }

  return result.replaceAll(REMOVAL_TOKEN, "").trim();
}

export function extractFaqsFromBlogContent(html: string): ExtractedBlogContent {
  if (!html) {
    return { cleanHtml: "", faqs: [], extraSchemas: [] };
  }

  const collectedFaqs: BlogFaqItem[] = [];
  const collectedExtras: Record<string, unknown>[] = [];

  // 1. Raw <script type="application/ld+json">...</script> tags
  const rawScriptRegex = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let working = html.replace(
    rawScriptRegex,
    (match, rawAttrs: string, rawInner: string) => {
      if (!/\btype\s*=\s*(?:["']\s*)?application\/ld\+json/i.test(rawAttrs)) {
        return match;
      }

      const parsed = parseJsonLdPayload(rawInner);
      if (parsed === null) {
        return match;
      }

      const { faqs, extraSchemas } = extractFromJsonLdNode(parsed);
      collectedFaqs.push(...faqs);
      collectedExtras.push(...extraSchemas);
      return REMOVAL_TOKEN;
    },
  );

  // 2. HTML-escaped &lt;script type="application/ld+json"&gt;...&lt;/script&gt;
  //    (typically produced when pasted into contentEditable Visual mode)
  const escapedScriptRegex =
    /&lt;(?:<\/?span\b[^>]*>|\s)*script\b([\s\S]*?)&gt;([\s\S]*?)&lt;(?:<\/?span\b[^>]*>|\s)*\/(?:<\/?span\b[^>]*>|\s)*script(?:<\/?span\b[^>]*>|\s)*&gt;/gi;

  let rebuilt = "";
  let cursor = 0;
  let match: RegExpExecArray | null;

  while ((match = escapedScriptRegex.exec(working)) !== null) {
    let start = match.index;
    let end = start + match[0].length;
    const rawAttrs = match[1];
    const rawInner = match[2];

    const attrsText = stripHtmlToPlainText(rawAttrs);
    if (!/\btype\s*=\s*(?:["'“”]\s*)?application\/ld\+json/i.test(attrsText)) {
      continue;
    }

    const jsonText = stripHtmlToPlainText(rawInner);
    const parsed = parseJsonLdPayload(jsonText);
    if (parsed === null) {
      continue;
    }

    // Balance any inline <span> tags split across the &lt;script&gt; boundary
    let snippet = working.slice(start, end);
    let openSpans = (snippet.match(/<span\b[^>]*>/gi) || []).length;
    let closeSpans = (snippet.match(/<\/span>/gi) || []).length;

    while (closeSpans > openSpans) {
      const before = working.slice(cursor, start);
      const trailingOpenSpan = before.match(/<span\b[^>]*>\s*$/i);
      if (!trailingOpenSpan) break;
      start -= trailingOpenSpan[0].length;
      snippet = working.slice(start, end);
      openSpans = (snippet.match(/<span\b[^>]*>/gi) || []).length;
      closeSpans = (snippet.match(/<\/span>/gi) || []).length;
    }

    while (openSpans > closeSpans) {
      const after = working.slice(end);
      const leadingCloseSpan = after.match(/^\s*<\/span>/i);
      if (!leadingCloseSpan) break;
      end += leadingCloseSpan[0].length;
      snippet = working.slice(start, end);
      openSpans = (snippet.match(/<span\b[^>]*>/gi) || []).length;
      closeSpans = (snippet.match(/<\/span>/gi) || []).length;
    }

    const { faqs, extraSchemas } = extractFromJsonLdNode(parsed);
    collectedFaqs.push(...faqs);
    collectedExtras.push(...extraSchemas);

    rebuilt += working.slice(cursor, start) + REMOVAL_TOKEN;
    cursor = end;
    escapedScriptRegex.lastIndex = end;
  }

  working = rebuilt + working.slice(cursor);

  const cleanHtml = cleanupRemovalPlaceholders(working);

  return {
    cleanHtml,
    faqs: dedupeFaqs(collectedFaqs),
    extraSchemas: collectedExtras,
  };
}

export function parseFaqSchemaInput(rawInput: string): BlogFaqItem[] {
  const trimmed = rawInput.trim();
  if (!trimmed) return [];

  // Accept either <script type="application/ld+json">...</script>, escaped script, or raw JSON
  const extracted = extractFaqsFromBlogContent(trimmed);
  if (extracted.faqs.length > 0) {
    return extracted.faqs;
  }

  // Strip optional raw or escaped <script> wrapper even if attributes were omitted
  const unwrapped = stripHtmlToPlainText(
    trimmed
      .replace(/^<script\b[^>]*>/i, "")
      .replace(/<\/script>$/i, ""),
  )
    .replace(/^<script\b[^>]*>/i, "")
    .replace(/<\/script>$/i, "")
    .trim();

  const parsed = parseJsonLdPayload(unwrapped);
  if (parsed === null) return [];

  if (Array.isArray(parsed)) {
    const directItems = parsed
      .map((item, idx) => readQuestionEntry(item, idx))
      .filter((item): item is BlogFaqItem => item !== null);
    if (directItems.length > 0) {
      return dedupeFaqs(directItems);
    }
  }

  const { faqs } = extractFromJsonLdNode(parsed);
  return dedupeFaqs(faqs);
}

export function buildFaqJsonLd(faqs: BlogFaqItem[]): Record<string, unknown> | null {
  const validFaqs = dedupeFaqs(faqs);
  if (validFaqs.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: validFaqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}

export function combineBlogContentAndFaqs(
  editorHtml: string,
  formFaqs: BlogFaqItem[],
  preservedExtraSchemas: Record<string, unknown>[] = [],
): string {
  const { cleanHtml, faqs: inlineFaqs, extraSchemas: inlineExtras } =
    extractFaqsFromBlogContent(editorHtml);

  const mergedFaqs = dedupeFaqs([...formFaqs, ...inlineFaqs]);

  const seenExtras = new Set<string>();
  const mergedExtras: Record<string, unknown>[] = [];
  for (const schema of [...preservedExtraSchemas, ...inlineExtras]) {
    const serialized = JSON.stringify(schema);
    if (!seenExtras.has(serialized)) {
      seenExtras.add(serialized);
      mergedExtras.push(schema);
    }
  }

  const scriptBlocks: string[] = [];
  const faqJsonLd = buildFaqJsonLd(mergedFaqs);
  if (faqJsonLd) {
    scriptBlocks.push(
      `<script type="application/ld+json" data-blog-faq-schema="true">${JSON.stringify(
        faqJsonLd,
      ).replace(/</g, "\\u003c")}</script>`,
    );
  }

  for (const extra of mergedExtras) {
    scriptBlocks.push(
      `<script type="application/ld+json">${JSON.stringify(extra).replace(
        /</g,
        "\\u003c",
      )}</script>`,
    );
  }

  if (scriptBlocks.length === 0) {
    return cleanHtml.trim();
  }

  return `${cleanHtml.trim()}\n${scriptBlocks.join("\n")}`.trim();
}
