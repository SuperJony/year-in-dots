import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildYearDots,
  formatWeekRemainder,
  formatDays,
  formatPercent,
  formatWeekStarts,
  formatYearSummary,
  getCalendarMetrics,
  isLeapYear,
  msUntilNextLocalMidnight,
  watchLocalDate,
} from "./date-progress";
import { buildCalendarDetail, buildMonthDotIcon, buildQuarterDotIcon } from "./dot-matrix-svg";
import { raycastIconPaths } from "./raycast-icons";

describe("date-progress calculations", () => {
  it("detects leap years correctly", () => {
    assert.equal(isLeapYear(2024), true);
    assert.equal(isLeapYear(2026), false);
    assert.equal(isLeapYear(2000), true);
    assert.equal(isLeapYear(1900), false);
  });

  it("computes accurate metrics for 2026-12-11 (ISO week)", () => {
    const metrics = getCalendarMetrics(new Date(2026, 11, 11, 9, 30, 0), "iso");

    assert.equal(metrics.year, 2026);
    assert.equal(metrics.month, 12);
    assert.equal(metrics.dateLabel, "Friday, December 11");
    assert.equal(metrics.isLeapYear, false);
    assert.equal(metrics.totalDays, 365);
    assert.equal(metrics.dayOfYear, 345);
    assert.equal(metrics.daysRemaining, 20);
    assert.equal(metrics.weekNumber, 50);
    assert.equal(metrics.totalWeeks, 53);
    assert.equal(metrics.weeksRemaining, 3);
    assert.equal(metrics.quarter, 4);
    assert.equal(metrics.quarterDay, 72);
    assert.equal(metrics.quarterTotalDays, 92);
  });

  it("shows the local day and length of the month, including leap days and year boundaries", () => {
    for (const [date, day, total] of [
      ["2024-02-29", 29, 29],
      ["2025-02-01", 1, 28],
      ["2026-04-30", 30, 30],
      ["2026-12-17", 17, 31],
      ["2027-01-01", 1, 31],
    ] as const) {
      const metrics = getCalendarMetrics(new Date(`${date}T00:00:00`));
      assert.deepEqual([metrics.dayOfMonth, metrics.monthTotalDays], [day, total], date);
    }
  });

  it("counts future week starts in the calendar year independently of the ISO week-year", () => {
    for (const [date, weekYear, week, total, left] of [
      ["2024-12-29", 2024, 52, 52, 1],
      ["2024-12-30", 2025, 1, 52, 0],
      ["2024-12-31", 2025, 1, 52, 0],
      ["2025-01-01", 2025, 1, 52, 52],
      ["2026-12-31", 2026, 53, 53, 0],
      ["2027-01-01", 2026, 53, 53, 52],
      ["2027-01-04", 2027, 1, 52, 51],
    ] as const) {
      const m = getCalendarMetrics(new Date(`${date}T12:00:00`), "iso");
      assert.deepEqual([m.weekYear, m.weekNumber, m.totalWeeks, m.weeksRemaining], [weekYear, week, total, left], date);
    }
  });

  it("counts Sundays in US mode and disambiguates ISO week-years in both summaries", () => {
    const saturday = getCalendarMetrics(new Date(2024, 11, 28), "us");
    const sunday = getCalendarMetrics(new Date(2024, 11, 29), "us");
    assert.equal(saturday.weeksRemaining, 1);
    assert.equal(sunday.weeksRemaining, 0);
    assert.equal(sunday.weekYear, 2024);
    const lastDay = getCalendarMetrics(new Date(2024, 11, 31), "iso");
    assert.match(formatYearSummary(lastDay), /2024 · Day 366 of 366.*Week 1 of 52 \(ISO 2025\)/);
  });

  it("handles leap year boundaries (2024-02-29 and 2024-12-31)", () => {
    const leapDay = getCalendarMetrics(new Date(2024, 1, 29, 12, 0, 0), "iso");
    assert.equal(leapDay.totalDays, 366);
    assert.equal(leapDay.dayOfYear, 60);
    assert.equal(leapDay.daysRemaining, 306);
    assert.equal(leapDay.quarter, 1);
    assert.equal(leapDay.quarterTotalDays, 91);

    const lastDay = getCalendarMetrics(new Date(2024, 11, 31, 23, 59, 0), "us");
    assert.equal(lastDay.dayOfYear, 366);
    assert.equal(lastDay.daysRemaining, 0);
    assert.equal(lastDay.yearFraction, 1);
    assert.equal(formatPercent(lastDay.yearFraction), "100%");
  });

  it("never shows 100% while days remain", () => {
    const dec30 = getCalendarMetrics(new Date(2026, 11, 30));
    assert.equal(formatPercent(dec30.yearFraction), "99%");
  });

  it("rounds annual progress to twelve dots and reserves the final dot for 100%", () => {
    for (const [fraction, filled] of [
      [0, 0],
      [0.04, 0],
      [0.05, 1],
      [0.5, 6],
      [0.96, 11],
      [0.999, 11],
      [1, 12],
    ]) {
      assert.equal(buildYearDots(fraction), "●".repeat(filled) + "○".repeat(12 - filled));
    }
  });

  it("fills the last widget dot exactly when the year label shows 100% in common and leap years", () => {
    for (const year of [2026, 2024]) {
      for (let day = 1; day <= (isLeapYear(year) ? 366 : 365); day++) {
        const { yearFraction } = getCalendarMetrics(new Date(year, 0, day));
        const dots = buildYearDots(yearFraction);
        assert.equal(dots.length, 12);
        assert.equal(dots.endsWith("●"), formatPercent(yearFraction) === "100%");
      }
    }
  });

  it("clarifies future Monday starts around ISO week-year boundaries", () => {
    for (const [date, expected] of [
      ["2025-01-01", "52w left"],
      ["2025-12-28", "1 Monday left"],
      ["2025-12-29", "Last week"],
      ["2027-01-01", "52 Mondays left"],
      ["2026-12-16", "2w left"],
    ]) {
      assert.equal(formatWeekRemainder(getCalendarMetrics(new Date(`${date}T12:00:00`))), expected);
    }
  });

  it("uses singular days and describes future week starts at year boundaries", () => {
    assert.equal(formatDays(0), "0 days");
    assert.equal(formatDays(1), "1 day");
    assert.equal(formatDays(2), "2 days");
    const dec30 = getCalendarMetrics(new Date(2024, 11, 30));
    assert.match(formatYearSummary(dec30), /1 day left/);
    assert.equal(formatWeekStarts(dec30), "Last week of 2024");
    assert.equal(
      formatWeekStarts(getCalendarMetrics(new Date(2024, 11, 29))),
      "1 more week starts before the end of 2024",
    );
    assert.equal(
      formatWeekStarts(getCalendarMetrics(new Date(2026, 11, 14))),
      "2 more weeks start before the end of 2026",
    );
  });

  it("copies calendar details without percentages", () => {
    const metrics = getCalendarMetrics(new Date(2026, 11, 16));
    assert.equal(formatYearSummary(metrics), "2026 · Day 350 of 365 · 15 days left · Week 51 of 53 · Q4");
  });

  it("computes positive milliseconds until next local midnight", () => {
    const ms = msUntilNextLocalMidnight(new Date(2026, 11, 11, 23, 59, 50, 0));
    assert.equal(ms, 11_000);
  });

  it("updates at successive local midnights and cancels the next update on unmount", (t) => {
    t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date(2024, 11, 30, 23, 59, 59) });
    const updates: Date[] = [];
    const stop = watchLocalDate((date) => updates.push(date));
    t.mock.timers.tick(1_999);
    assert.equal(updates.length, 0);
    t.mock.timers.tick(1);
    assert.deepEqual(updates, [new Date(2024, 11, 31, 0, 0, 1)]);
    t.mock.timers.tick(msUntilNextLocalMidnight());
    assert.equal(updates.length, 2);
    assert.deepEqual(updates[1], new Date(2025, 0, 1, 0, 0, 1));
    stop();
    t.mock.timers.tick(msUntilNextLocalMidnight());
    assert.equal(updates.length, 2);
  });

  it("uses the actual local date after a delayed timer and schedules from that date", (t) => {
    t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date(2026, 2, 31, 23, 59, 59) });
    const updates: Date[] = [];
    const stop = watchLocalDate((date) => updates.push(date));
    const wake = new Date(2026, 3, 2, 10);
    t.mock.timers.setTime(wake.getTime());
    t.mock.timers.tick(0);
    assert.deepEqual(updates, [wake]);
    t.mock.timers.tick(msUntilNextLocalMidnight());
    assert.deepEqual(updates, [wake, new Date(2026, 3, 3, 0, 0, 1)]);
    stop();
  });
});

describe("dot-matrix SVG generators", () => {
  it("aligns dates by day of month and highlights today's row and dot", () => {
    for (const [date, appearance, accent, february] of [
      ["2026-12-17", "dark", "#FF8A3D", 28],
      ["2024-02-29", "light", "#E85D04", 29],
      ["2024-03-01", "dark", "#FF8A3D", 29],
      ["2100-03-01", "light", "#E85D04", 28],
    ] as const) {
      const metrics = getCalendarMetrics(new Date(`${date}T12:00:00`));
      const { uri, description } = buildCalendarDetail(metrics, appearance, "monthly");
      const svg = Buffer.from(uri.split(",")[1], "base64").toString();
      assert.match(svg, /viewBox="0 0 716 316"/);
      assert.ok(description.includes("Monthly Grid"));
      assert.ok(svg.includes(`>${metrics.dateLabel}</text>`));
      const labels = [...svg.matchAll(/<text [^>]*fill="([^"]+)">([A-Z]{3})<\/text>/g)];
      assert.equal(labels.map((label) => label[2]).join(" "), "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC");
      assert.deepEqual(
        labels.filter((label) => label[1] === accent).map((label) => label[2]),
        [metrics.monthName.slice(0, 3).toUpperCase()],
      );

      const dots = [...svg.matchAll(/<circle cx="([^"]+)" cy="([^"]+)" [^>]*fill="([^"]+)"/g)];
      const rowYs = [...new Set(dots.map((dot) => dot[2]))];
      const rows = rowYs.map((y) => dots.filter((dot) => dot[2] === y));
      assert.deepEqual(
        rows.map((row) => row.length),
        [31, february, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
      );
      const columns = rows[0].map((dot) => dot[1]);
      assert.equal(new Set(columns).size, 31);
      for (const row of rows) {
        assert.deepEqual(
          row.map((dot) => dot[1]),
          columns.slice(0, row.length),
        );
      }
      assert.deepEqual(
        dots.filter((dot) => dot[3] === accent),
        [rows[metrics.month - 1][metrics.dayOfMonth - 1]],
      );
    }
  });

  it("fits the monthly dots between the heading and divider and keeps the daily statistic spacing", () => {
    const metrics = getCalendarMetrics(new Date(2026, 11, 19));
    const render = (layout: "daily" | "monthly") =>
      Buffer.from(buildCalendarDetail(metrics, "dark", layout).uri.split(",")[1], "base64").toString();
    const svg = render("monthly");
    const dots = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)];
    assert.deepEqual(dots[0].slice(1).map(Number), [55.5, 43, 5]);
    assert.deepEqual(dots.at(-1)?.slice(1).map(Number), [698.25, 236, 5]);
    assert.ok(svg.includes('d="M8 261H708"'));
    assert.ok(svg.includes('transform="translate(8 288)"'));
    assert.ok(svg.includes("Dec · Day 19 of 31"));
    const offsets = (s: string) => [...s.matchAll(/<text x="22" y="([\d.]+)"/g)].map((match) => Number(match[1]));
    assert.deepEqual(offsets(svg), [23.5, 23.5, 23.5, 23.5]);
    assert.deepEqual(offsets(svg), offsets(render("daily")));
  });

  it("moves the same four daily statistics below the monthly grid, including across ISO week-years", () => {
    for (const standard of ["iso", "us"] as const) {
      const metrics = getCalendarMetrics(new Date(2027, 0, 1), standard);
      const { description, uri } = buildCalendarDetail(metrics, "dark", "monthly");
      const daily = buildCalendarDetail(metrics, "dark");
      assert.equal(description, daily.description.replace("Daily Grid", "Monthly Grid"));
      const svg = Buffer.from(uri.split(",")[1], "base64").toString();
      const footer = [...svg.matchAll(/<g transform="translate\((\d+) (\d+)\)">/g)];
      assert.equal(footer.length, 4);
      assert.equal(new Set(footer.map((group) => group[2])).size, 1);
      assert.ok(Number(footer[0][2]) > Number([...svg.matchAll(/cy="([\d.]+)"/g)].at(-1)?.[1]));
      const positions = footer.map((group) => Number(group[1]));
      assert.deepEqual(
        positions,
        positions.toSorted((a, b) => a - b),
      );
      assert.ok(svg.includes(standard === "iso" ? "53 of 53 · 52 Mondays left" : "1 of 53 · 52w left"));
    }
  });

  it("keeps one dot per day inside the grid padding in common and leap years", () => {
    for (const year of [2026, 2024]) {
      const metrics = getCalendarMetrics(new Date(year, 11, 31));
      const { uri } = buildCalendarDetail(metrics, "light");
      const svg = Buffer.from(uri.split(",")[1], "base64").toString("utf8");
      const bounds = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
      assert.ok(bounds);
      const [, width, height] = bounds.map(Number);
      assert.deepEqual([width, height], [716, 316]);
      assert.ok(svg.includes(`width="${width}" height="${height}"`));

      const dots = Array.from(svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g), ([, x, y, r]) => ({
        x: Number(x),
        y: Number(y),
        radius: Number(r),
      }));
      assert.equal(dots.length, metrics.totalDays);
      const cols = 23;
      assert.equal(new Set(dots.map((dot) => dot.x)).size, cols);
      assert.equal(new Set(dots.map((dot) => dot.y)).size, 16);

      const first = dots[0];
      const last = dots[dots.length - 1];
      // Coordinates are rounded to hundredths of a point in the SVG.
      const tolerance = 0.01;
      const top = 28 + 16 + 24;
      const bottom = height - 28;
      assert.ok(Math.abs(first.y - first.radius - top) < tolerance);
      assert.ok(Math.abs(last.y + last.radius - bottom) < tolerance);
      assert.ok(Math.abs(first.x - first.radius - 30) < tolerance);
      for (const { x, y, radius } of dots) {
        assert.ok(x - radius >= 30 - tolerance && x + radius <= 452 - 30 + tolerance);
        assert.ok(y - radius >= top - tolerance && y + radius <= bottom + tolerance);
      }
    }
  });

  it("keeps the weekday and date above the four evenly spaced rows within the shorter card", () => {
    for (const standard of ["us", "iso"] as const) {
      const m = getCalendarMetrics(new Date(2024, 11, 30), standard);
      const { uri, description } = buildCalendarDetail(m, "dark");
      const svg = Buffer.from(uri.split(",")[1], "base64").toString();
      const dateBaseline = Number(svg.match(/y="([0-9]+)" font-size="27"/)?.[1]);
      assert.equal(dateBaseline, 48);
      assert.match(svg, /y="16" font-size="16"[^>]*>Monday<\/text>/);
      assert.doesNotMatch(svg, /Year in Dots|Daily Grid/);
      assert.ok(description.includes("Daily Grid"));
      const rows = Array.from(svg.matchAll(/translate\(486 (\d+)\)/g), (m) => Number(m[1]));
      assert.deepEqual(
        rows,
        [0, 1, 2, 3].map((i) => dateBaseline + 56 + 9 + 56 * i),
      );
      assert.ok(rows[3] + 23.5 + 8 <= 316, "Leave space below the quarter value");
      assert.ok(description.includes("Monday, December 30, 2024"));
      for (const text of [
        "Day of Year · Leap Year",
        standard === "iso" ? "Week · 2025" : "Week",
        "Dec · Day 30 of 31",
        "Q4 · Day 91 of 92",
      ]) {
        assert.ok(description.includes(text));
        assert.ok(svg.includes(text));
      }
    }
  });

  it("shows a plain Week label for either standard and adds the year only across a week-year boundary", () => {
    for (const [date, standard, label] of [
      [new Date(2026, 11, 17), "iso", "Week"],
      [new Date(2026, 11, 17), "us", "Week"],
      [new Date(2024, 11, 30), "iso", "Week · 2025"],
      [new Date(2021, 0, 1), "iso", "Week · 2020"],
    ] as const) {
      const { uri, description } = buildCalendarDetail(getCalendarMetrics(date, standard), "dark");
      const svg = Buffer.from(uri.split(",")[1], "base64").toString();
      assert.ok(svg.includes(`>${label}</text>`));
      assert.ok(description.includes(`${label}: `));
    }
  });

  it("uses Raycast's sun, clock, calendar and pie chart in sidebar order in both themes", () => {
    const metrics = getCalendarMetrics(new Date(2026, 11, 17));
    const { Sun, Clock, Calendar, PieChart } = raycastIconPaths;
    for (const appearance of ["light", "dark"] as const) {
      const { uri } = buildCalendarDetail(metrics, appearance);
      const svg = Buffer.from(uri.split(",")[1], "base64").toString();
      const paths = [...svg.matchAll(/<path [^>]*fill-rule="evenodd" d="([^"]+)"/g)];
      assert.deepEqual(
        paths.map((match) => match[1]),
        [Sun, Clock, Calendar, PieChart],
      );
      assert.ok(paths[3][0].includes(appearance === "dark" ? "#62CD9C" : "#168464"));
    }
  });

  it("highlights the current day, month and quarter in both appearances", () => {
    const metrics = getCalendarMetrics(new Date(2024, 1, 29));
    for (const appearance of ["light", "dark"] as const) {
      const accent = appearance === "dark" ? "#FF8A3D" : "#E85D04";
      for (const [uri, count, current] of [
        [buildMonthDotIcon(2)[appearance], 12, 2],
        [buildQuarterDotIcon(1)[appearance], 4, 1],
        [buildCalendarDetail(metrics, appearance).uri, 366, 60],
      ] as const) {
        const svg = Buffer.from(uri.split(",")[1], "base64").toString();
        const fills = [...svg.matchAll(/<circle [^>]*fill="([^"]+)"/g)].map((match) => match[1]);
        assert.equal(fills.length, count);
        assert.equal(fills.indexOf(accent), current - 1);
        assert.equal(fills.lastIndexOf(accent), current - 1);
      }
    }
  });

  it("generates valid base64 SVG data URIs for mini icons and full detail cards", () => {
    const mini = buildMonthDotIcon(6);
    assert.ok(mini.light.startsWith("data:image/svg+xml;base64,"));
    assert.ok(mini.dark.startsWith("data:image/svg+xml;base64,"));

    const quarterIcon = buildQuarterDotIcon(4);
    assert.ok(quarterIcon.light.startsWith("data:image/svg+xml;base64,"));
    assert.ok(quarterIcon.dark.startsWith("data:image/svg+xml;base64,"));

    const metrics = getCalendarMetrics(new Date(2026, 11, 11, 9, 0, 0), "iso");
    const { uri } = buildCalendarDetail(metrics, "dark");
    assert.ok(uri.startsWith("data:image/svg+xml;base64,"));
    const decoded = Buffer.from(uri.split(",")[1], "base64").toString("utf8");
    assert.ok(decoded.includes(">2026</text>"));
    assert.equal((decoded.match(/<circle /g) ?? []).length, 365);
  });
});
