// O12: a chart from pasted spreadsheet numbers, by the website's own charts.
import {
  isSpreadsheetValidForChartType,
  renderSpreadsheet,
  tryParseSpreadsheet,
} from "excalidraw-charts";

import type { ChartType } from "@excalidraw/element/types";
import type { Spreadsheet } from "excalidraw-charts";

const CHART_TYPES: [ChartType, string][] = [
  ["bar", "Bar chart"],
  ["line", "Line chart"],
  ["radar", "Radar chart"],
];

/**
 * The charts that pasted text can make (cells from a spreadsheet, CSV, TSV),
 * as the website offers them; none if it isn't such numbers.
 */
export const getChartChoices = (text: string) => {
  const parsed = tryParseSpreadsheet(text);
  return parsed.ok
    ? CHART_TYPES.filter(([type]) =>
        isSpreadsheetValidForChartType(parsed.data, type),
      ).map(([type, label]) => ({ type, label, spreadsheet: parsed.data }))
    : [];
};

/** The chart's elements, at 0, 0 (placed as pasted elements are). */
export const toChart = (type: ChartType, spreadsheet: Spreadsheet) =>
  renderSpreadsheet(type, spreadsheet, 0, 0) ?? [];
