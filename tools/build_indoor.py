#!/usr/bin/env python3
"""OSM raw JSON + campus.json -> public/indoor.json: what OpenStreetMap maps inside DC and E7 (PSE).

Usage:
  python3 tools/build_indoor.py data/osm-raw.json public/campus.json public/indoor.json

Only mapped geometry goes in: room / area / corridor / wall outlines with their level, ref, name and room
type, the corridor and stair centre lines, and indoor points (elevators, cafes, desks, fountains...).
Same local metres as campus.json (x = east, z = south). Map data (c) OpenStreetMap contributors, ODbL.
"""
import json, math, sys

LAT0, LON0 = 43.47075, -80.5445
MX = 111320 * math.cos(math.radians(LAT0))
MZ = 110540

raw, campus, dst = sys.argv[1], sys.argv[2], sys.argv[3]
E = json.load(open(raw))["elements"]
N = {e["id"]: e for e in E if e["type"] == "node"}
W = {e["id"]: e for e in E if e["type"] == "way"}
C = json.load(open(campus))


def xz(n):
    return ((n["lon"] - LON0) * MX, -(n["lat"] - LAT0) * MZ)


def r1(v):
    return round(v, 1)


def pip(x, z, ring):
    c = False
    for i in range(len(ring)):
        x1, z1 = ring[i]
        x2, z2 = ring[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1:
            c = not c
    return c


def ring_of(flat):
    return [(flat[i], flat[i + 1]) for i in range(0, len(flat), 2)]


# the building outlines exactly as the outdoor model has them
OUT = {}
for b in C["buildings"]:
    if b["parent"] == -1 and b["k"] != "part" and b["r"] in ("DC", "PSE"):
        OUT["E7" if b["r"] == "PSE" else "DC"] = b

POINT_TAGS = {
    "highway": {"elevator"},
    "amenity": {"cafe", "fast_food", "vending_machine", "atm", "library", "reception_desk", "drinking_water",
                "telephone", "toilets", "microwave"},
    "shop": None,
    "emergency": {"defibrillator"},
    "entrance": None,
    "door": None,
    "indoor": {"door"},
}
res = {"attribution": "Map data © OpenStreetMap contributors (ODbL)", "buildings": {}}
for code, b in OUT.items():
    ring = ring_of(b["p"])
    pad = lambda x, z: pip(x, z, ring) or min(math.hypot(x - a, z - c) for a, c in ring) < 1.5
    rooms, lines, pts = [], [], []
    for w in W.values():
        tg = w.get("tags", {})
        ind = tg.get("indoor")
        hw = tg.get("highway")
        if not ind or tg.get("building"):
            continue
        p = [xz(N[i]) for i in w["nodes"] if i in N]
        if len(p) < 2:
            continue
        cx, cz = sum(q[0] for q in p) / len(p), sum(q[1] for q in p) / len(p)
        if not pad(cx, cz):
            continue
        rec = {"lv": tg.get("level", ""), "p": [v for q in p for v in (r1(q[0]), r1(q[1]))]}
        for s, d in (("ref", "ref"), ("name", "n"), ("room", "room"), ("capacity", "cap"), ("access", "acc"),
                     ("amenity", "am"), ("material", "mat"), ("step_count", "steps"), ("incline", "inc")):
            if tg.get(s):
                rec[d] = tg[s]
        closed = w["nodes"][0] == w["nodes"][-1] and len(p) >= 4
        if hw in ("corridor", "footway", "steps") and ind == "yes":
            rec["k"] = hw
            if tg.get("bridge") == "yes":
                rec["bridge"] = 1
            lines.append(rec)
        elif ind in ("room", "area", "corridor") and closed:
            rec["k"] = ind
            rec["p"] = rec["p"][:-2]
            rooms.append(rec)
        elif ind == "wall":
            rec["k"] = "wall"
            lines.append(rec)
    for n in N.values():
        tg = n.get("tags", {})
        if not tg:
            continue
        hit = next((k for k, vals in POINT_TAGS.items() if k in tg and (vals is None or tg[k] in vals)), None)
        if not hit:
            continue
        x, z = xz(n)
        if not pad(x, z):
            continue
        rec = {"k": hit + "=" + tg[hit], "x": r1(x), "z": r1(z), "lv": tg.get("level", "")}
        for s, d in (("name", "n"), ("vending", "v"), ("access", "acc"), ("ref", "ref"),
                     ("defibrillator:location", "note"), ("defibrillator:location:en", "note")):
            if tg.get(s):
                rec[d] = tg[s]
        pts.append(rec)
    # building:part pieces of this building: how many floors each part of the footprint has
    bi = C["buildings"].index(b)
    parts = [{"lv": q["lv"], "mh": q["mh"], "h": q["h"], "mat": q["mat"], "roof": q["roof"], "p": q["p"]}
             for q in C["buildings"] if q["k"] == "part" and q["parent"] == bi]
    # where corridors and bridges leave the outline: the nearest other building there
    others = [q for q in C["buildings"] if q["parent"] == -1 and q["k"] != "part" and q["r"] and q is not b]
    for ln in lines:
        q = ln["p"]
        for ex, ez in ((q[0], q[1]), (q[-2], q[-1])):
            if pip(ex, ez, ring) or min(math.hypot(ex - a, ez - c) for a, c in ring) < 2:
                continue
            best = min(others, key=lambda o: min(math.hypot(ex - a, ez - c) for a, c in ring_of(o["p"])))
            d = min(math.hypot(ex - a, ez - c) for a, c in ring_of(best["p"]))
            if d < 12:
                ln["to"] = "E7" if best["r"] == "PSE" else best["r"]
    rooms.sort(key=lambda r: (r["lv"], r.get("ref", ""), r.get("n", "")))
    res["buildings"][code] = {
        "name": b["n"], "osmRef": b["r"], "levels": b["lv"], "outline": b["p"], "holes": b.get("holes", []),
        "c": b["c"], "parts": parts, "rooms": rooms, "lines": lines, "points": pts,
    }
    print(code, "rooms", len(rooms), "lines", len(lines), "points", len(pts))

# covered bridges that end at E7 (E6 Bridge etc.)
e7 = ring_of(OUT["PSE"]["p"]) if "PSE" in OUT else []
for w in W.values():
    tg = w.get("tags", {})
    if tg.get("bridge") == "yes" and tg.get("highway") in ("footway", "corridor") and e7:
        p = [xz(N[i]) for i in w["nodes"] if i in N]
        near = [q for q in p if min(math.hypot(q[0] - a, q[1] - c) for a, c in e7) < 4]
        if near:
            res["buildings"]["E7"]["lines"].append({"k": "bridge", "n": tg.get("name", ""), "lv": tg.get("level", ""),
                                                    "layer": tg.get("layer", ""), "bridge": 1,
                                                    "p": [v for q in p for v in (r1(q[0]), r1(q[1]))]})
            print("E7 bridge", tg.get("name", ""), tg.get("layer", ""))
json.dump(res, open(dst, "w"), ensure_ascii=False, separators=(",", ":"))
