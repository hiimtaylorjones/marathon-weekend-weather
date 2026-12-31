/** Checks for the race-hours chart figures and the storm risk note. */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { HOURLY, RACE_WEEKENDS } from "../src/lib/data";
import { clock } from "../src/lib/format";
import { buildForecastDays } from "../src/lib/forecastFetch";
import { hourlyFor, raceHours } from "../src/lib/scenarios";
import { pastThunder, STORM_CHANGES, stormOutlook } from "../src/lib/storms";

const HALF = 2;
const DATE = "2027-01-09";
/** A Saturday forecast from the raw hourly periods: dry except for the given hours. */
const saturday = (special: Record<number, [string, number]> = {}, hours = [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) => {
  const at = (h: number) => `${DATE}T${String(h).padStart(2, "0")}:00:00-05:00`;
  const hourly = hours.map((h) => ({
    startTime: at(h),
    endTime: at(h + 1),
    isDaytime: h >= 6,
    temperature: 60,
    probabilityOfPrecipitation: { value: special[h]?.[1] ?? 5 },
    shortForecast: special[h]?.[0] ?? "Mostly Cloudy",
  }));
  const day = { ...hourly[0], startTime: at(6), endTime: at(18), isDaytime: true };
  return buildForecastDays([day], hourly, [DATE])[0];
};

describe("storm outlook for the half (5:00 to 9:45 AM)", () => {
  it("is clear with no thunder, even when rain is likely", () => {
    assert.deepEqual(stormOutlook(saturday({ 7: ["Rain Showers Likely", 70] }), HALF), { risk: "none", chance: null });
  });
  it("says watch below 30% and possible from 30%", () => {
    assert.deepEqual(stormOutlook(saturday({ 7: ["Slight Chance Showers And Thunderstorms", 20] }), HALF), { risk: "watch", chance: 20 });
    assert.deepEqual(stormOutlook(saturday({ 7: ["Chance Showers And Thunderstorms", 30] }), HALF), { risk: "possible", chance: 30 });
  });
  it("counts the 9 AM hour but not storms after the race", () => {
    assert.equal(stormOutlook(saturday({ 9: ["Showers And Thunderstorms", 80] }), HALF)?.risk, "possible");
    assert.equal(stormOutlook(saturday({ 10: ["Showers And Thunderstorms", 80] }), HALF)?.risk, "none");
  });
  it("gives no answer until every race hour is covered", () => {
    assert.equal(stormOutlook(saturday({}, [4, 5, 6]), HALF), null);
    assert.equal(stormOutlook(null, HALF), null);
  });
});

describe("past race hours", () => {
  it("finds thunder in the 2017 half and none at the airport in 2024", () => {
    const one = (y: number) => pastThunder(hourlyFor(RACE_WEEKENDS.filter((w) => w.y === y), HALF), HALF);
    assert.deepEqual(one(2017).hours, ["8 AM", "9 AM"]);
    assert.deepEqual(one(2024).hours, []);
  });
  it("ties each storm change to a race Saturday with readings", () => {
    for (const date of Object.keys(STORM_CHANGES)) {
      assert.ok(HOURLY[date], date);
      assert.ok(RACE_WEEKENDS.some((w) => w.dates[HALF] === date), date);
    }
  });
  it("covers race hours only and counts rainy years", () => {
    const hours = raceHours(hourlyFor(RACE_WEEKENDS.filter((w) => w.y === 2017 || w.y === 2024), HALF), HALF);
    assert.deepEqual(hours.map((h) => h.hour), [5, 6, 7, 8, 9, 10]);
    assert.deepEqual(hours.map((h) => h.rainYears), [0, 0, 1, 2, 2, 2]);
  });
  it("writes clock times", () => {
    assert.deepEqual([clock(4.5), clock(9), clock(9.75), clock(12.5)], ["4:30 AM", "9:00 AM", "9:45 AM", "12:30 PM"]);
  });
});
