import type { ChartPoint, ChartSpec } from "../types.js";

export function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function formatValue(value: number, unit: string): string {
  const rounded = Math.abs(value) >= 1000
    ? value.toLocaleString("en-US", { maximumFractionDigits: 0 })
    : value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return unit === "$" ? `$${rounded}` : `${rounded}${unit ? ` ${unit}` : ""}`;
}

export function barChartSvg(spec: ChartSpec): string {
  const points = spec.points.filter((point) =>
    Number.isFinite(point.value) && point.value >= 0
  );
  const width = 560;
  const labelWidth = 132;
  const valueWidth = 96;
  const rowHeight = 36;
  const top = 16;
  const height = top * 2 + Math.max(points.length, 1) * rowHeight;
  const plotWidth = width - labelWidth - valueWidth;
  const max = Math.max(...points.map((point) => point.value), 1);

  if (points.length === 0) {
    return `<svg class="chart" viewBox="0 0 ${width} 96" role="img" aria-label="${escapeXml(spec.title)}"><text x="0" y="48" class="chart-empty">No rows to chart</text></svg>`;
  }

  const rows = points
    .map((point, index) => {
      const y = top + index * rowHeight;
      const barWidth = Math.max(2, (point.value / max) * plotWidth);
      return [
        `<text x="0" y="${y + 18}" class="chart-label">${escapeXml(shorten(point.label))}</text>`,
        `<rect x="${labelWidth}" y="${y + 4}" width="${barWidth.toFixed(1)}" height="20" rx="3" class="chart-bar" />`,
        `<text x="${width}" y="${y + 18}" text-anchor="end" class="chart-value">${escapeXml(formatValue(point.value, spec.unit))}</text>`,
      ].join("");
    })
    .join("");

  return `<svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(spec.title)}"><title>${escapeXml(spec.title)}</title>${rows}</svg>`;
}

function shorten(value: string): string {
  return value.length > 18 ? `${value.slice(0, 17)}…` : value;
}

export function chartFromRows(
  title: string,
  unit: string,
  rows: Array<Record<string, string | number | null>>,
  labelColumn: string,
  valueColumn: string,
): ChartSpec | null {
  const points: ChartPoint[] = [];

  for (const row of rows) {
    const label = row[labelColumn];
    const value = row[valueColumn];
    if (typeof label === "string" && typeof value === "number") {
      points.push({ label, value });
    }
  }

  return points.length > 0 ? { title, unit, points } : null;
}
