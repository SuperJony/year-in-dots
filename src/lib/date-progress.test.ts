import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildMonthDots,
  formatWeekRemainder,
  formatChineseYearSummary,
  formatDays,
  formatPercent,
  formatWeekStarts,
  formatYearSummary,
  getCalendarMetrics,
  isLeapYear,
  msUntilNextLocalMidnight,
  watchLocalDate,
} from "./date-progress";
import { buildFullDotMatrixSvgDataUri, buildMonthDotIcon, buildQuarterDotIcon } from "./dot-matrix-svg";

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
    assert.match(formatChineseYearSummary(lastDay), /2024 年.*2025 年第 1 \/ 52 周/);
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

  it("shows twelve monochrome dots with months filled through the current month", () => {
    for (let month = 1; month <= 12; month++) {
      const dots = buildMonthDots(month);
      assert.equal(dots.length, 12);
      assert.equal(dots.slice(0, month), "●".repeat(month));
      assert.equal(dots.slice(month), "○".repeat(12 - month));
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

  it("copies calendar details without percentages in both languages", () => {
    const metrics = getCalendarMetrics(new Date(2026, 11, 16));
    assert.equal(formatYearSummary(metrics), "2026 · Day 350 of 365 · 15 days left · Week 51 of 53 · Q4");
    assert.equal(formatChineseYearSummary(metrics), "2026 年｜第 350 / 365 天｜剩余 15 天｜第 51 / 53 周｜第四季度");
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
  for (const mode of ["365", "144"] as const) {
    it(`fits the entire ${mode} matrix above Raycast's action bar in common and leap years`, () => {
      // The screenshot shows a 908px-wide image with 630px before the bottom fade.
      for (const year of [2026, 2024]) {
        const metrics = getCalendarMetrics(new Date(year, 11, 31));
        const uri = buildFullDotMatrixSvgDataUri(metrics, { mode, appearance: "light" });
        const svg = Buffer.from(uri.split(",")[1], "base64").toString("utf8");
        const bounds = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
        assert.ok(bounds);
        const [, width, height] = bounds.map(Number);
        assert.ok((908 * height) / width <= 630, `Card is too tall: ${width}×${height}`);

        const dots = [...svg.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)];
        assert.equal(dots.length, mode === "365" ? metrics.totalDays : 144);
        for (const dot of dots) {
          const [, x, y, radius] = dot.map(Number);
          assert.ok(x - radius >= 0 && x + radius <= width && y - radius >= 0 && y + radius <= height);
        }
      }
    });
  }

  it("highlights the current day, month and quarter in both appearances", () => {
    const metrics = getCalendarMetrics(new Date(2024, 1, 29));
    for (const appearance of ["light", "dark"] as const) {
      const accent = appearance === "dark" ? "#FF8A3D" : "#E85D04";
      for (const [uri, count, current] of [
        [buildMonthDotIcon(2)[appearance], 12, 2],
        [buildQuarterDotIcon(1)[appearance], 4, 1],
        [buildFullDotMatrixSvgDataUri(metrics, { mode: "365", appearance }), 366, 60],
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
    const uri365 = buildFullDotMatrixSvgDataUri(metrics, {
      mode: "365",
      appearance: "dark",
    });
    const decoded = Buffer.from(uri365.replace("data:image/svg+xml;base64,", ""), "base64").toString("utf8");
    assert.ok(decoded.includes(">2026</text>"));
    assert.equal((decoded.match(/<circle /g) ?? []).length, 365);

    const uri144 = buildFullDotMatrixSvgDataUri(metrics, {
      mode: "144",
      appearance: "light",
    });
    const decoded144 = Buffer.from(uri144.replace("data:image/svg+xml;base64,", ""), "base64").toString("utf8");
    assert.equal((decoded144.match(/<circle /g) ?? []).length, 144);
  });
});
