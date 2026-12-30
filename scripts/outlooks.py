#!/usr/bin/env python3
"""Collect NOAA Climate Prediction Center outlooks that cover the coming race week, at Orlando.

    python3 scripts/outlooks.py          # add any new outlooks to data/outlooks.json
    python3 scripts/outlooks.py archive  # rebuild data/outlook-archive.json (past race weeks, for the track record)

Reads the CPC GIS archive (https://ftp.cpc.ncep.noaa.gov/GIS/us_tempprcpfcst/), finds every outlook whose
period covers all four race days (Thursday to marathon Sunday), and saves the chance of above, near or below
normal temperature and precipitation at Orlando International Airport. Running it again only downloads
outlooks it has not saved yet, so the first run also fills in the past.

Products, from the longest lead to the shortest:
  seasonal  3-month outlook that includes January (lead 1), issued the third Thursday of each month
  monthly   January outlook, issued the third Thursday of December, and its update on December's last day
  week34    week 3-4 outlook, issued Fridays
  8-14      8-14 day outlook, issued daily
  6-10      6-10 day outlook, issued daily

The race week is the newest marathon in scripts/race_calendar.json. Uses only the Python standard library.
"""
from __future__ import annotations

import io
import json
import re
import struct
import sys
import urllib.request
import zipfile
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "outlooks.json"
BASE = "https://ftp.cpc.ncep.noaa.gov/GIS/us_tempprcpfcst/"
UA = {"User-Agent": "marathon-weekend-weather data script"}
# Orlando International Airport, where the race-week history comes from.
LON, LAT = -81.31, 28.43
ORDER = ["seasonal", "monthly", "week34", "8-14", "6-10"]


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


# ---- Shapefile reading (polygon shapefiles with a .dbf table), standard library only ----

def dbf_records(b: bytes) -> list[dict[str, str]]:
    n = struct.unpack("<I", b[4:8])[0]
    header_len, rec_len = struct.unpack("<HH", b[8:12])
    fields, off = [], 32
    while b[off] != 0x0D:
        fields.append((b[off:off + 11].split(b"\0")[0].decode(), b[off + 16]))
        off += 32
    out = []
    for i in range(n):
        raw = b[header_len + i * rec_len + 1: header_len + (i + 1) * rec_len]
        rec, p = {}, 0
        for name, ln in fields:
            rec[name] = raw[p:p + ln].decode("latin1").strip()
            p += ln
        out.append(rec)
    return out


def shp_rings(b: bytes) -> list[list[list[tuple[float, float]]]]:
    off, shapes = 100, []
    while off < len(b):
        _, words = struct.unpack(">ii", b[off:off + 8])
        body = b[off + 8: off + 8 + words * 2]
        off += 8 + words * 2
        if struct.unpack("<i", body[:4])[0] == 0:
            shapes.append([])
            continue
        n_parts, n_pts = struct.unpack("<ii", body[36:44])
        parts = list(struct.unpack(f"<{n_parts}i", body[44:44 + 4 * n_parts])) + [n_pts]
        flat = struct.unpack(f"<{2 * n_pts}d", body[44 + 4 * n_parts: 44 + 4 * n_parts + 16 * n_pts])
        pts = list(zip(flat[0::2], flat[1::2]))
        shapes.append([pts[parts[k]:parts[k + 1]] for k in range(n_parts)])
    return shapes


def in_ring(x: float, y: float, ring: list[tuple[float, float]]) -> bool:
    inside = False
    for i in range(len(ring)):
        x1, y1 = ring[i]
        x2, y2 = ring[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def at_orlando(zbytes: bytes, layer: str = "") -> dict[str, str] | None:
    """The outlook record whose area holds Orlando, or None where the map has no shading (equal chances)."""
    z = zipfile.ZipFile(io.BytesIO(zbytes))
    names = [n for n in z.namelist() if n.split("/")[-1].startswith(layer)]
    shp = z.read(next(n for n in names if n.lower().endswith(".shp")))
    dbf = z.read(next(n for n in names if n.lower().endswith(".dbf")))
    for rec, rings in zip(dbf_records(dbf), shp_rings(shp)):
        if sum(in_ring(LON, LAT, r) for r in rings) % 2:  # even-odd rule handles holes
            return rec
    return None


def layer_names(zbytes: bytes) -> list[str]:
    return [n.split("/")[-1][:-4] for n in zipfile.ZipFile(io.BytesIO(zbytes)).namelist() if n.lower().endswith(".dbf")]


def chance(rec: dict[str, str] | None) -> dict:
    if not rec:
        return {"cat": "EC", "prob": 33}
    cat, prob = rec.get("Cat", "EC"), round(float(rec.get("Prob", "33") or 33))
    # CPC draws 33% areas as a category, but they mean equal chances.
    if cat not in ("Above", "Below", "Normal") or prob <= 34:
        return {"cat": "EC", "prob": 33}
    return {"cat": cat, "prob": prob}


def ymd(s: str) -> str:
    return f"{s[:4]}-{s[4:6]}-{s[6:8]}"


# ---- Which files could cover race week ----

def race_week() -> tuple[date, date]:
    cal = json.loads((ROOT / "scripts" / "race_calendar.json").read_text())
    sun = max(date.fromisoformat(v["marathon"]) for v in cal.values() if v.get("marathon"))
    return sun - timedelta(days=3), sun


def candidates(listing: str, thu: date, sun: date) -> list[tuple[str, str, str]]:
    """(product, temp file, precip file) for every file in the archive that could cover race week."""
    files = set(re.findall(r'href="([^"]+\.zip)"', listing))
    out = []

    def days(first: date, last: date):
        d = first
        while d <= last:
            yield d
            d += timedelta(days=1)

    for product, prefix, lead_lo, lead_hi in (("6-10", "610", 6, 10), ("8-14", "814", 8, 14), ("week34", "wk34", 15, 28)):
        for d in days(sun - timedelta(days=lead_hi), thu - timedelta(days=lead_lo)):
            t, p = f"{prefix}temp_{d:%Y%m%d}.zip", f"{prefix}prcp_{d:%Y%m%d}.zip"
            if t in files and p in files:
                out.append((product, t, p))
    # Seasonal and monthly outlooks issued in the four months before race week.
    for back in range(0, 5):
        y, m = thu.year, thu.month - back - 1
        while m < 1:
            y, m = y - 1, m + 12
        for prefix, product in (("seas", "seasonal"), ("monthupd_", "monthly")):
            t, p = f"{prefix}temp_{y}{m:02d}.zip", f"{prefix}prcp_{y}{m:02d}.zip"
            if t in files and p in files:
                out.append((product, t, p))
    return out


MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def read_outlooks(product: str, tz: bytes, pz: bytes, thu: date, sun: date) -> list[dict]:
    """Outlooks in one pair of files that cover all four race days."""
    found = []
    if product in ("6-10", "8-14", "week34"):
        t, p = at_orlando(tz), at_orlando(pz)
        # Equal-chance areas have no record, so read the dates from the first record in the file.
        meta = t or p or dbf_records(zipfile.ZipFile(io.BytesIO(tz)).read(
            next(n for n in zipfile.ZipFile(io.BytesIO(tz)).namelist() if n.lower().endswith(".dbf"))))[0]
        start, end = date.fromisoformat(ymd(meta["Start_Date"])), date.fromisoformat(ymd(meta["End_Date"]))
        if start <= thu and end >= sun:
            found.append({
                "product": product,
                "issued": ymd(meta["Fcst_Date"]),
                "valid": f"{start} to {end}",
                "temp": chance(t),
                "prcp": chance(p),
            })
        return found
    month = MONTHS[thu.month - 1]
    for layer in layer_names(tz):
        # lead1_DJF_temp (3 months) or lead14_Jan_temp / lead15_Jan_temp (one month)
        m = re.match(r"lead(\d+)_([A-Za-z]{3})_temp$", layer)
        if not m:
            continue
        lead, season = int(m.group(1)), m.group(2)
        monthly = season == month
        seasonal = lead == 1 and len(season) == 3 and season.isupper() and month[0] in season and _season_has(season, thu.month)
        if not (monthly or seasonal):
            continue
        players = layer.replace("_temp", "_prcp")
        t, p = at_orlando(tz, layer), at_orlando(pz, players)
        meta = t or p or dbf_records(zipfile.ZipFile(io.BytesIO(tz)).read(
            next(n for n in zipfile.ZipFile(io.BytesIO(tz)).namelist() if n.split("/")[-1] == layer + ".dbf")))[0]
        found.append({
            "product": "monthly" if monthly else "seasonal",
            "issued": ymd(meta["Fcst_Date"]),
            "valid": meta.get("Valid_Seas", season),
            "temp": chance(t),
            "prcp": chance(p),
        })
    return found


def _season_has(season: str, month: int) -> bool:
    letters = "JFMAMJJASOND"
    for start in range(12):
        if "".join(letters[(start + k) % 12] for k in range(3)) == season:
            return month - 1 in [(start + k) % 12 for k in range(3)]
    return False


def main() -> None:
    thu, sun = race_week()
    week = [str(thu), str(sun)]
    old = json.loads(OUT.read_text()) if OUT.exists() else {}
    if old.get("raceWeek") != week:
        old = {}  # a new race year starts a new file
    saved: list[dict] = old.get("outlooks", [])
    # Files already read, whether or not they covered race week, so they aren't downloaded again.
    checked: set[str] = set(old.get("checkedFiles", []))
    listing = get(BASE).decode()
    for product, tf, pf in candidates(listing, thu, sun):
        if tf in checked:
            continue
        try:
            new = read_outlooks(product, get(BASE + tf), get(BASE + pf), thu, sun)
        except Exception as err:  # one bad file shouldn't stop the rest
            print(f"Skipping {tf}: {err}")
            continue
        checked.add(tf)
        have = {(o["product"], o["issued"]) for o in saved}
        for o in new:
            if (o["product"], o["issued"]) not in have:
                saved.append(o)
                print(f"Added {o['product']} issued {o['issued']}: temperature {o['temp']}, rain {o['prcp']}")
    saved.sort(key=lambda o: (o["issued"], ORDER.index(o["product"])))
    OUT.write_text(json.dumps({"raceWeek": week, "checkedFiles": sorted(checked), "outlooks": saved}, indent=1) + "\n")
    print(f"{len(saved)} outlooks cover race week {thu} to {sun}.")


def archive() -> None:
    """For each past race week since 2013, the last outlook of each kind that covered it before race week.

    The tests use these to check how much each kind of outlook helped in past years (see outlookSkill in
    src/lib/outlooks.ts). Seasonal: issued in November. Monthly: January outlook issued mid-December. The
    daily and weekly ones: the latest issue that covered all four race days.
    """
    race = json.loads((ROOT / "data" / "race-weekends.json").read_text())["race"]
    listing = get(BASE).decode()
    out = []
    for w in race:
        if w["y"] < 2013:
            continue
        thu, sun = date.fromisoformat(w["dates"][0]), date.fromisoformat(w["dates"][3])
        best: dict[str, dict] = {}
        for product, tf, pf in candidates(listing, thu, sun):
            if product == "monthly":
                continue  # the end-of-December update is often missing from the archive; use mid-December
            try:
                found = read_outlooks(product, get(BASE + tf), get(BASE + pf), thu, sun)
            except Exception as err:
                print(f"Skipping {tf}: {err}")
                continue
            for o in found:
                if o["issued"] >= str(thu):
                    continue
                if o["product"] == "seasonal" and o["issued"][5:7] != "11":
                    continue
                if o["product"] == "monthly" and o["issued"][5:7] != "12":
                    continue
                if o["product"] not in best or o["issued"] > best[o["product"]]["issued"]:
                    best[o["product"]] = o
        for o in sorted(best.values(), key=lambda o: ORDER.index(o["product"])):
            out.append({"y": w["y"], **o})
        print(w["y"], ", ".join(f"{o['product']} {o['issued']}" for o in best.values()))
    (ROOT / "data" / "outlook-archive.json").write_text(json.dumps(out, indent=1) + "\n")


if __name__ == "__main__":
    {"archive": archive}.get(sys.argv[1] if len(sys.argv) > 1 else "", main)()
