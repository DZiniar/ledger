export interface User {
  id: string;
  name: string;
  createdAt: string;
}

export interface Thread {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export type MessageRole = "user" | "assistant";

export interface Message {
  id: string;
  threadId: string;
  role: MessageRole;
  body: string;
  chart: ChartSpec | null;
  createdAt: string;
}

export interface ChartPoint {
  label: string;
  value: number;
}

export interface ChartSpec {
  title: string;
  unit: string;
  points: ChartPoint[];
}

export interface DocumentRecord {
  id: string;
  slug: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface SqlResult {
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
}
