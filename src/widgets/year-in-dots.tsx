import {
  Action,
  ActionPanel,
  Color,
  Icon,
  LaunchType,
  Widget,
  environment,
  launchCommand,
  openExtensionPreferences,
} from "@raycast/api";
import { useLocalDate } from "../hooks/use-local-date";
import {
  buildMonthDots,
  formatChineseYearSummary,
  formatDays,
  formatWeekRemainder,
  formatPercent,
  formatWeekNumber,
  formatWeekStarts,
  formatYearSummary,
  getCalendarMetrics,
} from "../lib/date-progress";
import { buildQuarterDotIcon } from "../lib/dot-matrix-svg";
import { getWeekStandard } from "../lib/preferences";

async function openDetailView() {
  await launchCommand({ name: "year-in-dots-detail", type: LaunchType.UserInitiated });
}

// Keep each tile's value on the lower line of the two-line title area.
function metricTitle(value: string): string {
  return `\u2028${value}`;
}

export default function YearInDotsWidget() {
  const { now, refresh } = useLocalDate();
  const weekStandard = getWeekStandard();

  const metrics = getCalendarMetrics(now, weekStandard);
  const yearPercent = formatPercent(metrics.yearFraction);
  const summaryEn = formatYearSummary(metrics);
  const summaryZh = formatChineseYearSummary(metrics);
  const weekDescription = `${weekStandard.toUpperCase()} Week ${metrics.weekNumber} of ${metrics.totalWeeks} (${metrics.weekYear})`;
  const weekStarts = formatWeekStarts(metrics);
  const daysLeft = formatDays(metrics.daysRemaining);
  const quarterDetails = `Q${metrics.quarter} ${metrics.year} · Day ${metrics.quarterDay} of ${metrics.quarterTotalDays}`;

  // Only accessories support per-run colors. Group adjacent months so Raycast
  // inserts separators only at the boundaries of the current month.
  const months = buildMonthDots(metrics.month);
  const monthDots: Widget.Accessory[] = [
    { text: { value: months.past, color: Color.PrimaryText }, tooltip: summaryEn },
    {
      text: { value: months.current, color: environment.appearance === "dark" ? "#FF8A3D" : "#E85D04" },
      tooltip: `${metrics.dateLabel}, ${metrics.year}`,
    },
    {
      text: { value: months.future, color: Color.SecondaryText },
      tooltip: `Day ${metrics.dayOfYear} of ${metrics.totalDays} · ${metrics.daysRemaining}d left · ${formatWeekNumber(metrics)} · Q${metrics.quarter}`,
    },
  ].filter(({ text }) => text.value.length > 0);
  const quarterMiniIcon = buildQuarterDotIcon(metrics.quarter);

  return (
    <Widget.List
      isLoading={false}
      layout={Widget.List.Layout.Tiles}
      actions={
        <ActionPanel>
          <Action title="View Calendar" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
          <Action.CopyToClipboard title="Copy Year Summary" content={summaryEn} />
          <Action.CopyToClipboard title="Copy Year Summary in Chinese" content={summaryZh} />
          <Action title="Refresh" icon={Icon.ArrowClockwise} onAction={refresh} />
          <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
        </ActionPanel>
      }
    >
      <Widget.EmptyState title="Year in Dots" subtitle="Open to see your year in dots." />

      <Widget.List.Item
        id="year"
        title={metricTitle(`${metrics.year} · ${yearPercent}`)}
        accessories={monthDots}
        actions={
          <ActionPanel>
            <Action title="View Calendar" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard title="Copy Year Summary" content={summaryEn} />
            <Action.CopyToClipboard title="Copy Year Summary in Chinese" content={summaryZh} />
            <Action title="Open Extension Preferences" icon={Icon.Gear} onAction={openExtensionPreferences} />
          </ActionPanel>
        }
      />

      <Widget.List.Item
        id="day"
        title={metricTitle(`${metrics.dayOfYear} / ${metrics.totalDays}`)}
        subtitle="Day"
        icon={{
          value: { source: Icon.Calendar, tintColor: Color.Blue },
          tooltip: `${metrics.dateLabel}, ${metrics.year}`,
        }}
        accessories={[
          {
            text: `${metrics.daysRemaining}d left`,
            tooltip: `${daysLeft} remaining in ${metrics.year}`,
          },
        ]}
        actions={
          <ActionPanel>
            <Action title="View Calendar" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard
              title="Copy Day of Year"
              content={`Day ${metrics.dayOfYear} of ${metrics.totalDays} (${daysLeft} left in ${metrics.year})`}
            />
          </ActionPanel>
        }
      />

      <Widget.List.Item
        id="week"
        title={metricTitle(`${metrics.weekNumber} / ${metrics.totalWeeks}`)}
        subtitle={metrics.weekYear === metrics.year ? "Week" : `Week · ${metrics.weekYear}`}
        icon={{
          value: { source: Icon.Clock, tintColor: Color.Purple },
          tooltip: weekDescription,
        }}
        accessories={[
          {
            text: formatWeekRemainder(metrics),
            tooltip: weekStarts,
          },
        ]}
        actions={
          <ActionPanel>
            <Action title="View Calendar" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard title="Copy Week Number" content={`${weekDescription} · ${weekStarts}`} />
          </ActionPanel>
        }
      />

      <Widget.List.Item
        id="quarter"
        title={metricTitle(`Q${metrics.quarter} · ${metrics.quarterDay} / ${metrics.quarterTotalDays}`)}
        subtitle="Quarter"
        icon={{
          value: { source: quarterMiniIcon },
          tooltip: quarterDetails,
        }}
        actions={
          <ActionPanel>
            <Action title="View Calendar" icon={Icon.AppWindowGrid3x3} onAction={openDetailView} />
            <Action.CopyToClipboard title="Copy Quarter Details" content={quarterDetails} />
          </ActionPanel>
        }
      />
    </Widget.List>
  );
}
