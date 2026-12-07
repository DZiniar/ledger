import { describe, expect, it } from "vitest";
import { barChartSvg, chartFromRows, escapeXml, formatValue } from "../src/agent/charts.js";

describe("escapeXml", () => {
  it("escapes markup characters", () => {
    expect(escapeXml("<script>\"x\" & 'y'</script>")).toBe(
      "&lt;script&gt;&quot;x&quot; &amp; &apos;y&apos;&lt;/script&gt;",
    );
  });
});

describe("formatValue", () => {
  it("formats currency and plain units", () => {
    expect(formatValue(48210.5, "$")).toBe("$48,211");
    expect(formatValue(12.345, "min")).toBe("12.35 min");
    expect(formatValue(7, "")).toBe("7");
  });
});

describe("barChartSvg", () => {
  const chart = {
    title: "Revenue by region",
    unit: "$",
    points: [
      { label: "EMEA", value: 100 },
      { label: "APAC", value: 50 },
    ],
  };

  it("renders a bar per point", () => {
    const svg = barChartSvg(chart);
    expect(svg).toContain("<svg");
    expect(svg).toContain("EMEA");
    expect(svg).toContain("APAC");
    expect(svg.match(/class="chart-bar"/g)).toHaveLength(2);
    expect(svg).toContain("$100");
  });

  it("escapes labels", () => {
    const svg = barChartSvg({
      title: "<b>",
      unit: "",
      points: [{ label: "<img src=x>", value: 3 }],
    });
    expect(svg).not.toContain("<img");
    expect(svg).toContain("&lt;img src=x&gt;");
  });

  it("renders an empty state", () => {
    expect(barChartSvg({ title: "None", unit: "", points: [] })).toContain("No rows to chart");
  });
});

describe("chartFromRows", () => {
  it("keeps string labels and numeric values", () => {
    const chart = chartFromRows("Orders", "", [
      { label: "Direct", value: 4 },
      { label: "Paid", value: 2 },
      { label: "Broken", value: "nope" },
    ], "label", "value");

    expect(chart?.points).toEqual([
      { label: "Direct", value: 4 },
      { label: "Paid", value: 2 },
    ]);
  });

  it("returns null with no usable rows", () => {
    expect(chartFromRows("Empty", "", [{ label: "x", value: null }], "label", "value")).toBeNull();
  });
});
