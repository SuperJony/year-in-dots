import {
  Action,
  ActionPanel,
  Color,
  Detail,
  Icon,
  Keyboard,
  environment,
  openExtensionPreferences,
} from "@raycast/api";
import { useState } from "react";
import { useLocalDate } from "./hooks/use-local-date";
import {
  formatChineseYearSummary,
  formatWeekRemainder,
  formatYearSummary,
  getCalendarMetrics,
} from "./lib/date-progress";
import { buildFullDotMatrixSvgDataUri, type DetailGridMode } from "./lib/dot-matrix-svg";
import { getWeekStandard } from "./lib/preferences";

// Raycast top-aligns metadata. Three label line heights center these five
// fields alongside the fixed-height calendar in both grid modes.
const sidebarInset = "\u2028".repeat(3);
const monthName = new Intl.DateTimeFormat("en-US", { month: "short" });

export default function YearInDotsDetailCommand() {
  const [gridMode, setGridMode] = useState<DetailGridMode>("365");
  const { now } = useLocalDate();
  const weekStandard = getWeekStandard();
  const metrics = getCalendarMetrics(now, weekStandard);
  const dailyGridLabel = "Daily Grid";
  const compactGridLabel = "Compact Grid";
  const viewLabel = gridMode === "365" ? dailyGridLabel : compactGridLabel;
  const weekYear = metrics.weekYear === metrics.year ? "" : ` ${metrics.weekYear}`;

  const summaryEn = formatYearSummary(metrics);
  const summaryZh = formatChineseYearSummary(metrics);

  const svgDataUri = buildFullDotMatrixSvgDataUri(metrics, {
    mode: gridMode,
    appearance: environment.appearance,
  });

  const markdown = `![${metrics.year} Year in Dots · ${viewLabel}](${svgDataUri})`;

  return (
    <Detail
      markdown={markdown}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title={`${sidebarInset}Year in Dots · ${viewLabel}`} text={metrics.dateLabel} />
          <Detail.Metadata.Label
            title={metrics.isLeapYear ? "Day of Year · Leap Year" : "Day of Year"}
            text={`${metrics.dayOfYear} of ${metrics.totalDays} · ${metrics.daysRemaining}d left`}
            icon={{ source: Icon.Sun, tintColor: Color.Orange }}
          />
          <Detail.Metadata.Label
            title={`Week (${weekStandard.toUpperCase()}${weekYear})`}
            text={`${metrics.weekNumber} of ${metrics.totalWeeks} · ${formatWeekRemainder(metrics)}`}
            icon={{ source: Icon.Clock, tintColor: Color.Purple }}
          />
          <Detail.Metadata.Label
            title="Month"
            text={`${monthName.format(now)} · Day ${metrics.dayOfMonth} of ${metrics.monthTotalDays}`}
            icon={{ source: Icon.Calendar, tintColor: Color.Blue }}
          />
          <Detail.Metadata.Label
            title="Quarter"
            text={`Q${metrics.quarter} · Day ${metrics.quarterDay} of ${metrics.quarterTotalDays}`}
            icon={{ source: Icon.CircleProgress, tintColor: Color.Green }}
          />
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action
            title={`Show ${gridMode === "365" ? compactGridLabel : dailyGridLabel}`}
            icon={Icon.AppWindowGrid3x3}
            shortcut={{ modifiers: ["cmd"], key: "g" }}
            onAction={() => setGridMode((prev) => (prev === "365" ? "144" : "365"))}
          />
          <Action.CopyToClipboard title="Copy Year Summary" content={summaryEn} />
          <Action.CopyToClipboard
            title="Copy Year Summary in Chinese"
            content={summaryZh}
            shortcut={Keyboard.Shortcut.Common.Copy}
          />
          <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
        </ActionPanel>
      }
    />
  );
}
