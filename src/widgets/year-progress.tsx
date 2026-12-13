import {
  Action,
  ActionPanel,
  Color,
  Icon,
  LaunchType,
  Widget,
  launchCommand,
  openExtensionPreferences,
} from "@raycast/api";
import { useLocalDate } from "../hooks/use-local-date";
import {
  buildDotBar,
  formatChineseYearSummary,
  formatPercent,
  formatWeekNumber,
  formatYearSummary,
  getYearProgressMetrics,
} from "../lib/date-progress";
import { buildMiniDotMatrixIcon, buildQuarterDotIcon } from "../lib/dot-matrix-svg";
import { getParsedPreferences } from "../lib/preferences";

async function openDetailView() {
  await launchCommand({ name: "year-progress-detail", type: LaunchType.UserInitiated });
}

// Keep each tile's value on the lower line of the two-line title area.
function metricTitle(value: string): string {
  return `\u2028${value}`;
}

export default function YearProgressWidget() {
  const { now, refresh } = useLocalDate();
  const { dotCount, decimalPlaces, weekStandard } = getParsedPreferences();

  const metrics = getYearProgressMetrics(now, weekStandard);
  const yearPercent = formatPercent(metrics.yearFraction, decimalPlaces);
  const quarterPercent = formatPercent(metrics.quarterFraction, decimalPlaces);
  const dotBar = [...buildDotBar(metrics.yearFraction, dotCount)].join("\u200a");
  const summaryEn = formatYearSummary(metrics, decimalPlaces);
  const summaryZh = formatChineseYearSummary(metrics, decimalPlaces);
  const weekDescription = `${weekStandard.toUpperCase()} Week ${metrics.weekNumber} of ${metrics.totalWeeks} (${metrics.weekYear})`;
  const weeksLeft = `${metrics.weeksRemaining} ${metrics.weeksRemaining === 1 ? "week" : "weeks"} left in ${metrics.year}`;

  const yearMiniIcon = buildMiniDotMatrixIcon(metrics.yearFraction);
  const quarterMiniIcon = buildQuarterDotIcon(metrics.quarter);

  return (
    <Widget.List
      isLoading={false}
      layout={Widget.List.Layout.Tiles}
      actions={
        <ActionPanel>
          <Action title="Open Full Dot Matrix" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
          <Action.CopyToClipboard title="Copy Year Summary" content={summaryEn} />
          <Action.CopyToClipboard title="Copy Year Summary (中文)" content={summaryZh} />
          <Action title="Refresh Now" icon={Icon.ArrowClockwise} onAction={refresh} />
          <Action title="Configure Widget" icon={Icon.Gear} onAction={openExtensionPreferences} />
        </ActionPanel>
      }
    >
      <Widget.EmptyState title="Year Progress" subtitle="Open to view dot-matrix progress" />

      <Widget.List.Item
        id="year"
        title={metricTitle(dotBar)}
        subtitle={String(metrics.year)}
        icon={{
          value: { source: yearMiniIcon },
          tooltip: summaryEn,
        }}
        accessories={[
          {
            text: { value: yearPercent, color: Color.PrimaryText },
            tooltip: `Day ${metrics.dayOfYear}/${metrics.totalDays} · ${metrics.daysRemaining}d left · ${formatWeekNumber(metrics)} · Q${metrics.quarter}`,
          },
        ]}
        actions={
          <ActionPanel>
            <Action title="Open Full Dot Matrix" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard title="Copy Year Summary" content={summaryEn} />
            <Action.CopyToClipboard title="Copy Year Summary (中文)" content={summaryZh} />
            <Action title="Configure Widget" icon={Icon.Gear} onAction={openExtensionPreferences} />
          </ActionPanel>
        }
      />

      <Widget.List.Item
        id="day"
        title={metricTitle(`${metrics.dayOfYear} / ${metrics.totalDays}`)}
        subtitle="Day"
        icon={{
          value: { source: Icon.Calendar, tintColor: Color.Blue },
          tooltip: `${metrics.monthName} ${metrics.dayOfMonth}, ${metrics.year}`,
        }}
        accessories={[
          {
            text: `${metrics.daysRemaining}d left`,
            tooltip: `${metrics.daysRemaining} days remaining in ${metrics.year}`,
          },
        ]}
        actions={
          <ActionPanel>
            <Action title="Open Full Dot Matrix" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard
              title="Copy Day Progress"
              content={`Day ${metrics.dayOfYear}/${metrics.totalDays} (${metrics.daysRemaining} days left in ${metrics.year})`}
            />
          </ActionPanel>
        }
      />

      <Widget.List.Item
        id="week"
        title={metricTitle(`W${metrics.weekNumber} / ${metrics.totalWeeks}`)}
        subtitle="Week"
        icon={{
          value: { source: Icon.Clock, tintColor: Color.Purple },
          tooltip: weekDescription,
        }}
        accessories={[
          {
            text: `${metrics.weeksRemaining}w left`,
            tooltip: weeksLeft,
          },
        ]}
        actions={
          <ActionPanel>
            <Action title="Open Full Dot Matrix" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard title="Copy Week Progress" content={`${weekDescription} · ${weeksLeft}`} />
          </ActionPanel>
        }
      />

      <Widget.List.Item
        id="quarter"
        title={metricTitle(`Q${metrics.quarter} · ${quarterPercent}`)}
        subtitle="Quarter"
        icon={{
          value: { source: quarterMiniIcon },
          tooltip: `Q${metrics.quarter}: Day ${metrics.quarterDay} of ${metrics.quarterTotalDays}`,
        }}
        accessories={[
          {
            text: `${metrics.quarterDaysRemaining}d left`,
            tooltip: `${metrics.quarterDaysRemaining} days remaining in Q${metrics.quarter}`,
          },
        ]}
        actions={
          <ActionPanel>
            <Action title="Open Full Dot Matrix" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard
              title="Copy Quarter Progress"
              content={`Q${metrics.quarter} ${metrics.year}: ${quarterPercent} (${metrics.quarterDaysRemaining} days left)`}
            />
          </ActionPanel>
        }
      />
    </Widget.List>
  );
}
