import { formatPercent, formatWeekRemainder, type CalendarMetrics } from "./date-progress";

export interface ThemedSvgSource {
  light: string;
  dark: string;
}

export type DetailGridMode = "365" | "144";

function toSvgDataUri(svg: string): string {
  const base64 = Buffer.from(svg, "utf8").toString("base64");
  return `data:image/svg+xml;base64,${base64}`;
}

// Read the months in three rows of four, or the quarters in two rows of two.
function calendarIcon(current: number, columns: number, rows: number, dark: boolean): string {
  const past = dark ? "#F5F5F7" : "#111113";
  const active = dark ? "#FF8A3D" : "#E85D04";
  const future = dark ? "#48484A" : "#C7C7CC";
  const step = 64 / columns;
  const dots = Array.from({ length: columns * rows }, (_, i) => {
    const x = ((i % columns) + 0.5) * step;
    const y = 32 + (Math.floor(i / columns) - (rows - 1) / 2) * step;
    const fill = i + 1 < current ? past : i + 1 === current ? active : future;
    return `<circle cx="${x}" cy="${y}" r="${columns === 4 ? 5.5 : 9}" fill="${fill}"/>`;
  });
  return toSvgDataUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">${dots.join("")}</svg>`,
  );
}

export function buildMonthDotIcon(month: number): ThemedSvgSource {
  return { light: calendarIcon(month, 4, 3, false), dark: calendarIcon(month, 4, 3, true) };
}

export function buildQuarterDotIcon(quarter: CalendarMetrics["quarter"]): ThemedSvgSource {
  return { light: calendarIcon(quarter, 2, 2, false), dark: calendarIcon(quarter, 2, 2, true) };
}

const cardWidth = 452;
// Leave room for the Markdown image margins in Raycast's Detail view.
const cardHeight = 316;
const paddingX = 30;
const paddingY = 28;
const headingHeight = 16;
const headingGap = 24;
const dateGap = 56;
const rowStep = 56;

function calendarDots(metrics: CalendarMetrics, mode: DetailGridMode, dark: boolean) {
  const daily = mode === "365";
  const cols = daily ? 23 : 12;
  const count = daily ? metrics.totalDays : 144;
  const rows = Math.ceil(count / cols);
  const filled = daily
    ? metrics.dayOfYear
    : metrics.yearFraction >= 1
      ? count
      : Math.min(count - 1, Math.max(1, Math.round(metrics.yearFraction * count)));
  const top = paddingY + headingHeight + headingGap;
  const width = cardWidth - 2 * paddingX;
  const height = cardHeight - paddingY - top;

  // The outer dots touch the padding. The compact matrix stays square.
  const diameterRatio = 0.6;
  const pitch = Math.min(width / (cols - 1 + diameterRatio), height / (rows - 1 + diameterRatio));
  const diameter = pitch * diameterRatio;
  const dx = daily ? (width - diameter) / (cols - 1) : pitch;
  const dy = daily ? (height - diameter) / (rows - 1) : pitch;
  const x0 = (cardWidth - (cols - 1) * dx) / 2;
  const y0 = top + (height - (rows - 1) * dy) / 2;
  const past = dark ? "#F5F5F7" : "#18181B";
  const today = dark ? "#FF8A3D" : "#E85D04";
  const future = dark ? "#414144" : "#D1D1D5";

  return Array.from({ length: count }, (_, i) => {
    const x = x0 + (i % cols) * dx;
    const y = y0 + Math.floor(i / cols) * dy;
    const fill = daily && i === filled - 1 ? today : i < filled ? past : future;
    return `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(diameter / 2).toFixed(2)}" fill="${fill}"/>`;
  }).join("");
}

const ring = "M0 -6.2a6.2 6.2 0 1 1 0 12.4a6.2 6.2 0 1 1 0 -12.4";
const icons = [
  '<path d="M0 -3.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 1 1 0 -7M0 -7v1.5M0 7v-1.5M-7 0h1.5M7 0h-1.5M-5 -5l1.1 1.1M5 5L3.9 3.9M-5 5l1.1 -1.1M5 -5L3.9 -3.9"/>',
  `<path d="${ring} M0 -3.5V0L2.6 2.5"/>`,
  '<rect x="-6.2" y="-5.5" width="12.4" height="11.6" rx="2"/><path d="M-3.5 -6.7v2M3.5 -6.7v2M-6 -2h12"/>',
  `<path opacity=".3" d="${ring}"/><path d="M0 -6.2A6.2 6.2 0 0 1 4.4 4.4"/>`,
];

export function buildCalendarDetail(
  metrics: CalendarMetrics,
  { mode, appearance }: { mode: DetailGridMode; appearance: "light" | "dark" },
) {
  const dark = appearance === "dark";
  const fg = dark ? "#F5F5F7" : "#18181B";
  const muted = dark ? "#AFAFB3" : "#606066";
  const edge = dark ? "#303033" : "#DEDEE2";
  const colors = dark ? ["#FF9F32", "#AE91FF", "#57C0FF", "#62CD9C"] : ["#C56400", "#7754C7", "#0079B0", "#168464"];
  const title = `Year in Dots · ${mode === "365" ? "Daily" : "Compact"} Grid`;
  const percent = formatPercent(metrics.yearFraction);
  const weekYear = metrics.weekYear === metrics.year ? "" : ` ${metrics.weekYear}`;
  const rows = [
    [
      metrics.isLeapYear ? "Day of Year · Leap Year" : "Day of Year",
      `${metrics.dayOfYear} of ${metrics.totalDays} · ${metrics.daysRemaining}d left`,
    ],
    [
      `Week (${metrics.weekStandard.toUpperCase()}${weekYear})`,
      `${metrics.weekNumber} of ${metrics.totalWeeks} · ${formatWeekRemainder(metrics)}`,
    ],
    ["Month", `${metrics.monthName.slice(0, 3)} · Day ${metrics.dayOfMonth} of ${metrics.monthTotalDays}`],
    ["Quarter", `Q${metrics.quarter} · Day ${metrics.quarterDay} of ${metrics.quarterTotalDays}`],
  ];
  const dateY = 48;
  const sidebar = rows
    .map(([label, value], i) => {
      const y = dateY + dateGap + 9 + i * rowStep;
      return `<g transform="translate(486 ${y})">
      <text font-size="11.6" font-weight="550" fill="${muted}">${label}</text>
      <g transform="translate(8 19)" stroke="${colors[i]}" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" fill="none">${icons[i]}</g>
      <text x="22" y="23.5" font-size="13.5" font-weight="530">${value}</text>
    </g>`;
    })
    .join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="716" height="${cardHeight}" viewBox="0 0 716 ${cardHeight}" font-family="-apple-system, BlinkMacSystemFont, sans-serif" fill="${fg}">
    <rect x=".65" y=".65" width="${cardWidth - 1.3}" height="${cardHeight - 1.3}" rx="23" fill="${dark ? "#1C1C1E" : "#FFFFFF"}" stroke="${edge}" stroke-width="1.25"/>
    <g font-size="20" font-weight="650">
      <text x="${paddingX}" y="${paddingY + 15}">${metrics.year}</text>
      <text x="${cardWidth - paddingX}" y="${paddingY + 15}" text-anchor="end">${percent}</text>
    </g>
    ${calendarDots(metrics, mode, dark)}
    <path d="M469 1V${cardHeight}" stroke="${edge}"/>
    <text x="486" y="16" font-size="16" font-weight="500">${metrics.weekday}</text>
    <text x="485" y="${dateY}" font-size="27" font-weight="620">${metrics.monthName} ${metrics.dayOfMonth}</text>
    ${sidebar}
  </svg>`;
  const description = [
    title,
    `${metrics.dateLabel}, ${metrics.year}`,
    percent,
    ...rows.map(([label, value]) => `${label}: ${value}`),
  ].join(". ");
  return { uri: toSvgDataUri(svg), description };
}
