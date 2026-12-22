/** Checks for the Current El Niño season tab: its summary text and the shape of its daily data file. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";
import { RACE_WEEKENDS, TARGET } from "../src/lib/data";
import { linkWords, seasonVerdict } from "../src/lib/season";

const NORMAL = { hi: 75.5, lo: 55.4, rain: 2.11, wet: 3.2 };
const S = JSON.parse(readFileSync(resolve(__dirname, "../data/season-so-far.json"), "utf8"));

describe("seasonVerdict", () => {
  it("says a strong El Niño is showing up when it's wet with warm nights", () => {
    const v = seasonVerdict({ hi: 74.9, lo: 61.2, rain: 6.09, wet: 7 }, NORMAL);
    assert.equal(v.title, "Wet, with warm nights.");
    assert.match(v.text, /^About 3× the average rain and nights 6° warmer than average, while days are 1° below average\. Clouds/);
    assert.match(v.text, /showing up as predicted\.$/);
  });
  it("leaves out the clouds line when days are warm too", () => {
    assert.doesNotMatch(seasonVerdict({ hi: 79, lo: 61, rain: 5, wet: 7 }, NORMAL).text, /Clouds/);
  });
  it("credits only the rain when nights aren't warm", () => {
    const v = seasonVerdict({ hi: 72, lo: 52, rain: 3, wet: 5 }, NORMAL);
    assert.equal(v.title, "Wet, with cool nights.");
    assert.match(v.text, /^42% more rain than average and nights 3° cooler/);
    assert.match(v.text, /that part is showing up/);
  });
  it("doesn't claim El Niño is showing up when it's dry or average", () => {
    for (const rain of [0.5, 2.1]) {
      const v = seasonVerdict({ hi: 75.5, lo: 55.4, rain, wet: 1 }, NORMAL);
      assert.match(v.text, /isn't clearly showing up/);
      assert.match(v.text, /nights right at average, while days are right at average/);
    }
  });
});

describe("linkWords", () => {
  it("grows with the correlation", () => {
    assert.deepEqual([-0.1, 0.14, 0.23, 0.5].map(linkWords), ["almost nothing", "almost nothing", "a little", "a fair amount"]);
  });
});

describe("season-so-far.json", () => {
  it("covers 30 days that end before the 5K", () => {
    assert.equal((Date.parse(S.end) - Date.parse(S.start)) / 86_400_000 + 1, 30);
    if (S.end < `${TARGET.year}-02`) assert.ok(S.end < TARGET.dates[0]);
  });
  it("has nearly every past race season, and matches past years only to those", () => {
    const raced = S.years.filter((y: { race: number | null }) => y.race).map((y: { fall: number }) => y.fall);
    assert.ok(raced.length >= RACE_WEEKENDS.length - 3);
    for (const fall of S.closest) assert.ok(raced.includes(fall));
  });
});
