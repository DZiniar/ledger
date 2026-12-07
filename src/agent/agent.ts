import type { Db } from "../db.js";
import type { AgentEvent } from "./events.js";
import { searchDocuments } from "../stores/documents.js";
import { chartFromRows, barChartSvg, formatValue } from "./charts.js";
import {
  openDemoDatabase,
  runReadOnlyQuery,
  type DemoDatabase,
} from "./sql.js";
import type { ChartSpec } from "../types.js";

export interface AgentOptions {
  db: Db;
  demoDbDir: string;
  delayMs?: number;
}

interface DataIntent {
  keys: RegExp;
  database: DemoDatabase;
  sql: string;
  title: string;
  unit: string;
  intro: string;
  followUp: string;
}

const DATA_INTENTS: DataIntent[] = [
  {
    keys: /revenue|sales|income|money|region/i,
    database: "commerce",
    sql: "SELECT region AS label, ROUND(SUM(amount_cents) / 100.0, 2) AS value FROM orders GROUP BY region ORDER BY value DESC",
    title: "Revenue by region",
    unit: "$",
    intro: "Revenue by region across the demo store, all recorded orders:",
    followUp: "Regions with the smallest order counts are also the thinnest sample, so treat the ranking as illustrative.",
  },
  {
    keys: /orders?|channels?|store/i,
    database: "commerce",
    sql: "SELECT channel AS label, COUNT(*) AS value FROM orders GROUP BY channel ORDER BY value DESC",
    title: "Orders by channel",
    unit: "",
    intro: "Order volume by acquisition channel:",
    followUp: "Direct orders are the largest group. Paid search has the highest average order value in this dataset.",
  },
  {
    keys: /response|reply|sla|latency|fast/i,
    database: "support",
    sql: "SELECT team AS label, ROUND(AVG(first_response_minutes), 1) AS value FROM tickets GROUP BY team ORDER BY value ASC",
    title: "Average first response, minutes",
    unit: "min",
    intro: "Average first response time per support team, lower is better:",
    followUp: "Billing replies fastest. Infrastructure tickets wait longest, which matches their investigation cost.",
  },
  {
    keys: /tickets?|support|teams?|priority/i,
    database: "support",
    sql: "SELECT team AS label, COUNT(*) AS value FROM tickets GROUP BY team ORDER BY value DESC",
    title: "Tickets by team",
    unit: "",
    intro: "Open and closed tickets grouped by owning team:",
    followUp: "Platform carries the most tickets. Ask about response times to see whether volume translates into slower replies.",
  },
  {
    keys: /candidates?|stages?|pipeline|hiring/i,
    database: "recruiting",
    sql: "SELECT stage AS label, COUNT(*) AS value FROM candidates GROUP BY stage ORDER BY value DESC",
    title: "Candidates by stage",
    unit: "",
    intro: "Candidate pipeline by current stage:",
    followUp: "The drop between screening and interview is expected for this sample; sourced candidates convert slightly better.",
  },
  {
    keys: /sources?|sourcing|referr/i,
    database: "recruiting",
    sql: "SELECT source AS label, COUNT(*) AS value FROM candidates GROUP BY source ORDER BY value DESC",
    title: "Candidates by source",
    unit: "",
    intro: "Where candidates come from:",
    followUp: "Referrals are a small share but reach later stages more often than inbound applications.",
  },
];

const HELP = [
  "I am a small local agent, not a hosted model, so my answers are built from the workspace itself.",
  "",
  "I can:",
  "• answer questions about revenue, orders, support tickets and the hiring pipeline using three read-only SQLite datasets;",
  "• search the project documents bundled with this repository;",
  "• draw a quick bar chart when a question returns categories and numbers;",
  "• keep every conversation in SQLite so you can return to it later.",
  "",
  "Try “revenue by region”, “support response times” or “what does the security note say about secrets?”.",
].join("\n");

const GREETING =
  /^(hi|hello|hey|yo|good (morning|afternoon|evening))\b[\s!.,]*$/i;

const DOC_KEYS =
  /document|handbook|policy|security|guide|note|docs?|onboarding|playbook|retention|pricing|architecture/i;

export async function* runAgent(
  message: string,
  options: AgentOptions,
): AsyncGenerator<AgentEvent> {
  const delay = options.delayMs ?? 12;
  const text = message.trim();

  yield { type: "status", status: "thinking" };
  await pause(delay);

  if (!text) {
    yield { type: "text", text: "Write a question and I will take it from there." };
    return;
  }

  if (GREETING.test(text)) {
    yield* streamText(
      "Hello. Ask me about revenue, support tickets or the hiring pipeline, or search the bundled documents. Every tool here is read-only.",
      delay,
    );
    return;
  }

  if (/^(help|what can you do|capabilities|commands)\b/i.test(text)) {
    yield* streamText(HELP, delay);
    return;
  }

  const intent = DATA_INTENTS.find((entry) => entry.keys.test(text));
  if (intent) {
    yield* answerDataQuestion(intent, options, delay);
    return;
  }

  if (DOC_KEYS.test(text)) {
    yield* answerDocumentQuestion(text, options, delay);
    return;
  }

  yield* streamText(
    [
      "I can answer that best from data or documents.",
      "",
      "Try one of these:",
      "• “Revenue by region”",
      "• “Average support response time by team”",
      "• “What does the analytics handbook say about retention?”",
      "",
      "Type “help” for the full list.",
    ].join("\n"),
    delay,
  );
}

async function* answerDataQuestion(
  intent: DataIntent,
  options: AgentOptions,
  delay: number,
): AsyncGenerator<AgentEvent> {
  yield { type: "status", status: "querying" };
  yield {
    type: "tool",
    tool: "sql",
    detail: `${intent.database}.db`,
  };
  await pause(delay);

  let result;
  try {
    const database = openDemoDatabase(options.demoDbDir, intent.database);
    try {
      result = runReadOnlyQuery(database, intent.sql);
    } finally {
      database.close();
    }
  } catch {
    yield {
      type: "error",
      message: "The demo databases are missing. Run `npm run seed` and try again.",
    };
    return;
  }

  const lines = result.rows.map((row) => {
    const label = String(row.label ?? "");
    const value = Number(row.value ?? 0);
    return `${label}: ${formatValue(value, intent.unit)}`;
  });

  const chart = chartFromRows(
    intent.title,
    intent.unit,
    result.rows,
    "label",
    "value",
  );

  yield { type: "status", status: "writing" };
  yield* streamText(
    `${intent.intro}\n\n${lines.join("\n")}\n\n${intent.followUp}`,
    delay,
  );

  if (chart) {
    yield { type: "tool", tool: "charts", detail: intent.title };
    yield { type: "chart", chart };
  }
}

async function* answerDocumentQuestion(
  message: string,
  options: AgentOptions,
  delay: number,
): AsyncGenerator<AgentEvent> {
  yield { type: "status", status: "searching" };
  yield { type: "tool", tool: "documents", detail: "workspace documents" };
  await pause(delay);

  const matches = searchDocuments(options.db, message, 2);

  if (matches.length === 0) {
    yield* streamText(
      "I could not find that in the bundled documents. They cover the analytics handbook, support playbook, security notes and onboarding. Try naming one of those topics.",
      delay,
    );
    return;
  }

  const parts = matches.map((match) =>
    `From “${match.document.title}”:\n\n${match.excerpt}`
  );

  yield { type: "status", status: "writing" };
  yield* streamText(
    `${parts.join("\n\n")}\n\nOpen the document list for the full text.`,
    delay,
  );
}

async function* streamText(
  text: string,
  delay: number,
): AsyncGenerator<AgentEvent> {
  const chunks = chunkText(text, 48);
  for (const chunk of chunks) {
    yield { type: "text", text: chunk };
    if (delay > 0) await pause(delay);
  }
}

export function chunkText(text: string, size: number): string[] {
  if (size < 1) return [text];

  const chunks: string[] = [];
  let rest = text;

  while (rest.length > size) {
    const window = rest.slice(0, size);
    const boundary = Math.max(
      window.lastIndexOf(" "),
      window.lastIndexOf("\n"),
    );
    const cut = boundary > size / 2 ? boundary + 1 : size;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }

  if (rest) chunks.push(rest);
  return chunks;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function chartSvg(spec: ChartSpec): string {
  return barChartSvg(spec);
}
