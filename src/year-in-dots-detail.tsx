import { Action, ActionPanel, Detail, Icon, Keyboard, environment, openExtensionPreferences } from "@raycast/api";
import { useState } from "react";
import { useLocalDate } from "./hooks/use-local-date";
import { formatChineseYearSummary, formatYearSummary, getCalendarMetrics } from "./lib/date-progress";
import { buildCalendarDetail, type DetailGridMode } from "./lib/dot-matrix-svg";
import { getWeekStandard } from "./lib/preferences";

export default function YearInDotsDetailCommand() {
  const [gridMode, setGridMode] = useState<DetailGridMode>("365");
  const { now } = useLocalDate();
  const weekStandard = getWeekStandard();
  const metrics = getCalendarMetrics(now, weekStandard);
  const summaryEn = formatYearSummary(metrics);
  const summaryZh = formatChineseYearSummary(metrics);

  const { uri, description } = buildCalendarDetail(metrics, { mode: gridMode, appearance: environment.appearance });

  return (
    <Detail
      markdown={`![${description}](${uri})`}
      actions={
        <ActionPanel>
          <Action
            title={`Show ${gridMode === "365" ? "Compact Grid" : "Daily Grid"}`}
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
