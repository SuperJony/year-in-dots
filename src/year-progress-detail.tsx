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
  buildDotBar,
  formatChineseYearSummary,
  formatPercent,
  formatYearSummary,
  getYearProgressMetrics,
} from "./lib/date-progress";
import { buildFullDotMatrixSvgDataUri, type DetailGridMode } from "./lib/dot-matrix-svg";
import { getParsedPreferences } from "./lib/preferences";

export default function YearProgressDetailCommand() {
  const [gridMode, setGridMode] = useState<DetailGridMode>("365");
  const { now } = useLocalDate();
  const { dotCount, decimalPlaces, weekStandard } = getParsedPreferences();
  const metrics = getYearProgressMetrics(now, weekStandard);
  const dailyGridLabel = `${metrics.totalDays}-Day Grid`;
  const compactGridLabel = "12×12 Dot Matrix";
  const viewLabel = gridMode === "365" ? dailyGridLabel : compactGridLabel;
  const weekYear = metrics.weekYear === metrics.year ? "" : ` ${metrics.weekYear}`;

  const yearPercent = formatPercent(metrics.yearFraction, decimalPlaces);
  const quarterPercent = formatPercent(metrics.quarterFraction, decimalPlaces);
  const monthPercent = formatPercent(metrics.monthFraction, decimalPlaces);
  const dotBar = buildDotBar(metrics.yearFraction, dotCount);
  const summaryEn = formatYearSummary(metrics, decimalPlaces);
  const summaryZh = formatChineseYearSummary(metrics, decimalPlaces);

  const svgDataUri = buildFullDotMatrixSvgDataUri(metrics, {
    mode: gridMode,
    appearance: environment.appearance,
    decimalPlaces,
  });

  const markdown = `![${metrics.year} Year Progress Dot Matrix](${svgDataUri})`;

  return (
    <Detail
      markdown={markdown}
      metadata={
        <Detail.Metadata>
          <Detail.Metadata.Label title={`Year Progress · ${viewLabel}`} text={`${yearPercent}  ${dotBar}`} />
          <Detail.Metadata.Label
            title={metrics.isLeapYear ? "Day of Year · Leap Year" : "Day of Year"}
            text={`Day ${metrics.dayOfYear} of ${metrics.totalDays}`}
            icon={{ source: Icon.Calendar, tintColor: Color.Blue }}
          />
          <Detail.Metadata.Label
            title="Days Remaining"
            text={`${metrics.daysRemaining} days left`}
            icon={{ source: Icon.Hourglass, tintColor: Color.Orange }}
          />
          <Detail.Metadata.Separator />
          <Detail.Metadata.Label
            title={`Current Week (${weekStandard.toUpperCase()}${weekYear})`}
            text={`W${metrics.weekNumber} / ${metrics.totalWeeks} · ${metrics.weeksRemaining}w left`}
            icon={{ source: Icon.Clock, tintColor: Color.Purple }}
          />
          <Detail.Metadata.Label
            title="Current Quarter"
            text={`Q${metrics.quarter} · ${quarterPercent} · ${metrics.quarterDaysRemaining}d left`}
            icon={{ source: Icon.CircleProgress, tintColor: Color.Green }}
          />
          <Detail.Metadata.Label
            title="Current Month"
            text={`${metrics.monthName} · ${metrics.dayOfMonth}/${metrics.monthTotalDays} (${monthPercent})`}
          />
        </Detail.Metadata>
      }
      actions={
        <ActionPanel>
          <Action
            title={`Switch to ${gridMode === "365" ? compactGridLabel : dailyGridLabel}`}
            icon={Icon.AppWindowGrid3x3}
            shortcut={{ modifiers: ["cmd"], key: "g" }}
            onAction={() => setGridMode((prev) => (prev === "365" ? "144" : "365"))}
          />
          <Action.CopyToClipboard title="Copy Year Summary" content={summaryEn} />
          <Action.CopyToClipboard
            title="Copy Year Summary (中文)"
            content={summaryZh}
            shortcut={Keyboard.Shortcut.Common.Copy}
          />
          <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
        </ActionPanel>
      }
    />
  );
}
