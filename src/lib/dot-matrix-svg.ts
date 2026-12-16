import { formatPercent, type CalendarMetrics } from "./date-progress";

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

export function buildFullDotMatrixSvgDataUri(
  metrics: CalendarMetrics,
  options: {
    mode: DetailGridMode;
    appearance: "light" | "dark";
  },
): string {
  const isDark = options.appearance === "dark";
  const bg = isDark ? "#1C1C1E" : "#FFFFFF";
  const border = isDark ? "#2C2C2E" : "#E5E5EA";
  const titleColor = isDark ? "#F5F5F7" : "#111113";
  const filledColor = isDark ? "#F5F5F7" : "#111113";
  const todayColor = isDark ? "#FF8A3D" : "#E85D04";
  const emptyColor = isDark ? "#3A3A3C" : "#D4D4D8";

  // Raycast scales the image to the detail column's width. Keep both modes
  // within the same landscape frame so the last row clears the action bar.
  const width = 560;
  const height = 380;
  const padX = 40;
  const headerY = 43;
  const gridTop = 70;
  const gridBottom = height - 30;
  const percentText = formatPercent(metrics.yearFraction);

  const isDaily = options.mode === "365";
  const cols = isDaily ? 25 : 12;
  const totalDots = isDaily ? metrics.totalDays : 144;
  const rows = Math.ceil(totalDots / cols);
  const filledCount = isDaily
    ? metrics.dayOfYear
    : metrics.yearFraction >= 1
      ? totalDots
      : Math.min(totalDots - 1, Math.max(1, Math.round(metrics.yearFraction * totalDots)));

  const step = Math.min((width - padX * 2) / (cols - 1), (gridBottom - gridTop) / (rows - 1));
  const gridLeft = (width - (cols - 1) * step) / 2;
  const radius = (step * 0.3).toFixed(1);

  const dots: string[] = [];
  for (let i = 0; i < totalDots; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const cx = (gridLeft + c * step).toFixed(1);
    const cy = (gridTop + r * step).toFixed(1);

    let fill = emptyColor;
    if (i < filledCount - 1) {
      fill = filledColor;
    } else if (i === filledCount - 1) {
      fill = isDaily ? todayColor : filledColor;
    }

    dots.push(`<circle cx="${cx}" cy="${cy}" r="${radius}" fill="${fill}"/>`);
  }

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="28" fill="${bg}" stroke="${border}" stroke-width="1.5"/>`,
    `<text x="${padX}" y="${headerY}" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif" font-size="24" font-weight="600" fill="${titleColor}">${metrics.year}</text>`,
    `<text x="${width - padX}" y="${headerY}" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'SF Pro Display', sans-serif" font-size="24" font-weight="600" fill="${titleColor}">${percentText}</text>`,
    dots.join(""),
    `</svg>`,
  ].join("");

  return toSvgDataUri(svg);
}
