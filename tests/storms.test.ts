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
/** A Saturday forecast built from grid values, given as [UTC start, length, chance of thunder]. 5 AM Eastern is 10:00 UTC. */
const saturday = (...grid: [string, string, number][]) => {
  const night = {
    startTime: "2027-01-08T18:00:00-05:00",
    endTime: `${DATE}T06:00:00-05:00`,
    isDaytime: false,
    temperature: 60,
    shortForecast: "Cloudy",
  };
  return buildForecastDays([night], [], [DATE], grid.map(([from, length, value]) => ({ validTime: `${from}:00:00+00:00/${length}`, value })))[0];
};

describe("storm outlook for the half (5:00 to 9:45 AM)", () => {
  it("sorts the chance of thunder into low, watch and possible", () => {
    const risk = (v: number) => stormOutlook(saturday(["2027-01-09T00", "P1D", v]), HALF);
    assert.deepEqual(risk(4), { risk: "low", chance: 4 });
    assert.deepEqual(risk(5), { risk: "watch", chance: 5 });
    assert.deepEqual(risk(9), { risk: "watch", chance: 9 });
    assert.deepEqual(risk(10), { risk: "possible", chance: 10 });
  });
  it("counts the 9 AM hour but not storms after the race", () => {
    // 14:00 UTC is 9 AM, 15:00 UTC is 10 AM.
    assert.equal(stormOutlook(saturday(["2027-01-09T06", "PT8H", 0], ["2027-01-09T14", "PT6H", 40]), HALF)?.chance, 40);
    assert.equal(stormOutlook(saturday(["2027-01-09T06", "PT9H", 0], ["2027-01-09T15", "PT6H", 40]), HALF)?.chance, 0);
  });
  it("reads lengths in days and hours", () => {
    assert.equal(stormOutlook(saturday(["2027-01-07T12", "P1DT23H", 7], ["2027-01-09T11", "PT12H", 3]), HALF)?.chance, 7);
  });
  it("gives no answer until every race hour is covered", () => {
    assert.equal(stormOutlook(saturday(["2027-01-09T06", "PT6H", 20]), HALF), null);
    assert.equal(stormOutlook(saturday(), HALF), null);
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
