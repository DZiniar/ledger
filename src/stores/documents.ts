import type { Db } from "../db.js";
import type { DocumentRecord } from "../types.js";

interface DocumentRow {
  id: string;
  slug: string;
  title: string;
  body: string;
  updated_at: string;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "what", "does", "say",
  "about", "into", "our", "your", "how", "why", "where", "who", "are", "was",
  "were", "will", "can", "should", "tell", "me", "please", "find", "search",
  "document", "documents", "doc", "docs", "policy", "handbook", "guide",
]);

function toDocument(row: DocumentRow): DocumentRecord {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    body: row.body,
    updatedAt: row.updated_at,
  };
}

export function listDocuments(db: Db): DocumentRecord[] {
  const rows = db
    .prepare("SELECT id, slug, title, body, updated_at FROM documents ORDER BY title ASC")
    .all() as DocumentRow[];
  return rows.map(toDocument);
}

export function getDocumentBySlug(db: Db, slug: string): DocumentRecord | null {
  const row = db
    .prepare("SELECT id, slug, title, body, updated_at FROM documents WHERE slug = ?")
    .get(slug) as DocumentRow | undefined;
  return row ? toDocument(row) : null;
}

export interface DocumentMatch {
  document: DocumentRecord;
  excerpt: string;
  score: number;
}

export function searchDocuments(
  db: Db,
  query: string,
  limit = 3,
): DocumentMatch[] {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((term) => term.length > 2 && !STOP_WORDS.has(term));

  if (terms.length === 0) return [];

  const matches: DocumentMatch[] = [];

  for (const document of listDocuments(db)) {
    const body = document.body.toLowerCase();
    const title = document.title.toLowerCase();
    let score = 0;

    for (const term of terms) {
      if (title.includes(term)) score += 4;
      let index = body.indexOf(term);
      while (index !== -1) {
        score += 1;
        index = body.indexOf(term, index + term.length);
      }
    }

    if (score === 0) continue;

    matches.push({
      document,
      excerpt: bestExcerpt(document.body, terms),
      score,
    });
  }

  return matches.sort((a, b) => b.score - a.score).slice(0, limit);
}

function bestExcerpt(body: string, terms: string[]): string {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.startsWith("#"));

  let best = paragraphs[0] ?? body.slice(0, 240);
  let bestScore = -1;

  for (const paragraph of paragraphs) {
    const lower = paragraph.toLowerCase();
    const score = terms.reduce(
      (total, term) => total + (lower.includes(term) ? 1 : 0),
      0,
    );
    if (score > bestScore) {
      best = paragraph;
      bestScore = score;
    }
  }

  return best.length > 320 ? `${best.slice(0, 317).trimEnd()}…` : best;
}
