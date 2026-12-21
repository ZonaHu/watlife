#!/usr/bin/env python3
"""OSM raw JSON -> public/campus.json (local metres, three.js axes: x=east, z=south).

Usage:
  python3 tools/build_campus.py data/osm-raw.json public/campus.json

Fetch the raw file with:
  curl "https://api.openstreetmap.org/api/0.6/map.json?bbox=-80.5560,43.4625,-80.5330,43.4790" -o data/osm-raw.json

Map data (c) OpenStreetMap contributors, ODbL.
"""
import json, math, sys, collections

LAT0, LON0 = 43.47075, -80.5445
HALF = 830.0  # diorama half-size in metres
MX = 111320 * math.cos(math.radians(LAT0))
MZ = 110540

# Level counts OSM gets wrong or leaves out, keyed by OSM `ref`.
# LIB: OSM tags the podium (2); the tower is 10 storeys.
LEVEL_OVERRIDE = {"LIB": 10}
LEVEL_DEFAULT_BY_REF = {"PAC": 3, "HH": 4}

src, dst = sys.argv[1], sys.argv[2]
E = json.load(open(src))["elements"]
N = {e["id"]: e for e in E if e["type"] == "node"}
W = {e["id"]: e for e in E if e["type"] == "way"}
R = {e["id"]: e for e in E if e["type"] == "relation"}


def xz(nid):
    n = N[nid]
    return ((n["lon"] - LON0) * MX, -(n["lat"] - LAT0) * MZ)


def way_pts(w):
    return [xz(i) for i in w["nodes"] if i in N]


def r1(v):
    return round(v, 1)


def flat(pts):
    out = []
    for x, z in pts:
        out += [r1(x), r1(z)]
    return out


def inside(p):
    return abs(p[0]) <= HALF and abs(p[1]) <= HALF


def area2(pts):
    return sum(pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1] for i in range(len(pts) - 1))


def centroid(pts):
    n = max(1, len(pts) - 1)
    return (sum(p[0] for p in pts[:n]) / n, sum(p[1] for p in pts[:n]) / n)


def pip(p, ring):
    x, z = p
    c = False
    for i in range(len(ring) - 1):
        (x1, z1), (x2, z2) = ring[i], ring[i + 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1:
            c = not c
    return c


def stitch(node_lists):
    """Join node-id lists that share end nodes into the longest chains possible."""
    chains = [list(n) for n in node_lists if len(n) > 1]
    changed = True
    while changed:
        changed = False
        for i in range(len(chains)):
            a = chains[i]
            if a is None or a[0] == a[-1]:
                continue
            for j in range(len(chains)):
                b = chains[j]
                if i == j or b is None:
                    continue
                if a[-1] == b[0]:
                    chains[i] = a + b[1:]
                elif a[-1] == b[-1]:
                    chains[i] = a + b[-2::-1]
                elif a[0] == b[-1]:
                    chains[i] = b + a[1:]
                elif a[0] == b[0]:
                    chains[i] = b[::-1] + a[1:]
                else:
                    continue
                chains[j] = None
                changed = True
                break
            if changed:
                break
    return [c for c in chains if c]


def stitch_directed(node_lists):
    """Like stitch, but never reverses a way (keeps one-way travel direction)."""
    chains = [list(n) for n in node_lists if len(n) > 1]
    changed = True
    while changed:
        changed = False
        for i in range(len(chains)):
            a = chains[i]
            if a is None:
                continue
            for j in range(len(chains)):
                b = chains[j]
                if i == j or b is None:
                    continue
                if a[-1] == b[0] and a[0] != a[-1]:
                    chains[i] = a + b[1:]
                    chains[j] = None
                    changed = True
                    break
            if changed:
                break
    return [c for c in chains if c]


def rings_of_relation(r):
    outers = [W[m["ref"]]["nodes"] for m in r["members"] if m["type"] == "way" and m["role"] in ("outer", "") and m["ref"] in W]
    inners = [W[m["ref"]]["nodes"] for m in r["members"] if m["type"] == "way" and m["role"] == "inner" and m["ref"] in W]
    conv = lambda chains: [[xz(i) for i in c if i in N] for c in chains if c[0] == c[-1] and len(c) > 3]
    return conv(stitch(outers)), conv(stitch(inners))


def clip_line(pts):
    """Split a polyline into the pieces that lie inside the diorama square."""
    out, cur = [], []
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        t0, t1 = 0.0, 1.0
        dx, dz = b[0] - a[0], b[1] - a[1]
        ok = True
        for p, q in ((-dx, a[0] + HALF), (dx, HALF - a[0]), (-dz, a[1] + HALF), (dz, HALF - a[1])):
            if p == 0:
                if q < 0:
                    ok = False
                    break
            else:
                t = q / p
                if p < 0:
                    if t > t1:
                        ok = False
                        break
                    t0 = max(t0, t)
                else:
                    if t < t0:
                        ok = False
                        break
                    t1 = min(t1, t)
        if not ok:
            if len(cur) > 1:
                out.append(cur)
            cur = []
            continue
        pa = (a[0] + dx * t0, a[1] + dz * t0)
        pb = (a[0] + dx * t1, a[1] + dz * t1)
        if not cur:
            cur = [pa]
        cur.append(pb)
        if t1 < 1.0:
            out.append(cur)
            cur = []
    if len(cur) > 1:
        out.append(cur)
    return out


def clip_poly(pts):
    """Sutherland-Hodgman against the diorama square. Returns a closed ring or None."""
    ring = pts[:-1] if pts[0] == pts[-1] else pts[:]
    for axis, sign in ((0, 1), (0, -1), (1, 1), (1, -1)):
        if not ring:
            return None
        out = []
        ins = lambda p: sign * p[axis] <= HALF
        for i in range(len(ring)):
            a, b = ring[i], ring[(i + 1) % len(ring)]
            if ins(a):
                out.append(a)
            if ins(a) != ins(b):
                t = (sign * HALF - a[axis]) / (b[axis] - a[axis])
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        ring = out
    if len(ring) < 3:
        return None
    return ring + [ring[0]]


# ---------------------------------------------------------------- campus bounds
campus_outer, campus_inner = rings_of_relation(R[11680616]) if 11680616 in R else ([], [])


def in_campus(p):
    return any(pip(p, r) for r in campus_outer) and not any(pip(p, r) for r in campus_inner)


# ---------------------------------------------------------------- buildings
def levels_of(tg):
    try:
        return float(tg.get("building:levels", ""))
    except ValueError:
        return None


def num(v):
    try:
        return float(str(v).replace("m", "").strip())
    except (TypeError, ValueError):
        return None


KIND_DEFAULT_LV = {
    "house": 2, "detached": 2, "semidetached_house": 2, "terrace": 2, "garage": 1, "shed": 1,
    "roof": 1, "retail": 1, "commercial": 2, "service": 1, "toilets": 1, "industrial": 2,
    "university": 3, "college": 3, "dormitory": 3, "apartments": 4, "residential": 3, "office": 3,
    "school": 2, "sports_centre": 3, "public": 2, "chapel": 2,
}
RESIDENTIAL = {"house", "detached", "semidetached_house", "terrace", "apartments", "residential", "dormitory", "garage", "shed"}


def height_of(tg, kind, ref):
    lv = levels_of(tg)
    if ref in LEVEL_OVERRIDE:
        lv = LEVEL_OVERRIDE[ref]
    h = num(tg.get("height"))
    if lv is None and h is None:
        lv = LEVEL_DEFAULT_BY_REF.get(ref, KIND_DEFAULT_LV.get(kind, 2))
    if h is None or ref in LEVEL_OVERRIDE:
        per = 3.1 if kind in RESIDENTIAL else 4.0
        h = lv * per + (0.6 if kind in ("roof", "shed", "garage") else 1.2)
    return h, (lv if lv is not None else round(h / 4.0))


buildings = []
skip_way_ids = set()

# relations first: type=building (outline + parts) and multipolygon buildings
rel_meta_for_way = {}
for r in R.values():
    tg = r.get("tags", {})
    if tg.get("type") == "building":
        for m in r["members"]:
            if m["role"] == "outline":
                if m["type"] == "way":
                    rel_meta_for_way[m["ref"]] = tg
                elif m["type"] == "relation" and m["ref"] in R:
                    for mm in R[m["ref"]]["members"]:
                        if mm["type"] == "way":
                            rel_meta_for_way[mm["ref"]] = tg


def add_building(tg, outer, holes, part=False):
    if len(outer) < 4:
        return
    if not all(inside(p) for p in outer):
        return
    kind = tg.get("building", "yes")
    if part:
        kind = "part"
    if kind in ("no", "construction"):
        return
    ref = tg.get("ref", "")
    h, lv = height_of(tg, tg.get("building", "university") if part else kind, ref)
    min_lv = num(tg.get("building:min_level")) or 0
    mh = num(tg.get("min_height")) or min_lv * 4.0
    if tg.get("building:part") == "roof" or kind == "roof":
        mh = max(mh, h - 0.5)
    if area2(outer) > 0:
        outer = outer[::-1]
    c = centroid(outer)
    buildings.append({
        "n": tg.get("name", ""), "zh": tg.get("name:zh", ""), "sn": tg.get("short_name", ""),
        "r": ref, "k": kind, "lv": lv, "h": r1(h), "mh": r1(mh),
        "p": flat(outer[:-1]), "holes": [flat(hh[:-1]) for hh in holes if all(inside(p) for p in hh)],
        "c": [r1(c[0]), r1(c[1])], "a": round(abs(area2(outer)) / 2),
        "uw": in_campus(c), "parent": -1, "parts": False,
        "mat": tg.get("building:material", ""), "col": tg.get("building:colour", ""),
        "roof": tg.get("roof:shape", ""), "year": tg.get("start_date", ""),
        "_ring": outer,
    })


for r in R.values():
    tg = r.get("tags", {})
    if tg.get("type") == "multipolygon" and "building" in tg:
        outers, inners = rings_of_relation(r)
        for o in outers:
            add_building(tg, o, [i for i in inners if pip(centroid(i), o)])
        for m in r["members"]:
            if m["type"] == "way":
                skip_way_ids.add(m["ref"])

for w in W.values():
    tg = dict(w.get("tags", {}))
    if w["id"] in skip_way_ids:
        continue
    if w["id"] in rel_meta_for_way and "building" not in tg:
        tg = dict(rel_meta_for_way[w["id"]])
    is_part = "building:part" in tg and tg.get("building:part") != "no"
    if "building" not in tg and not is_part:
        continue
    if w["nodes"][0] != w["nodes"][-1]:
        continue
    add_building(tg, way_pts(w), [], part=is_part and "building" not in tg)

# attach parts to the building whose footprint contains them
wholes = [i for i, b in enumerate(buildings) if b["k"] != "part"]
for i, b in enumerate(buildings):
    if b["k"] != "part":
        continue
    best = -1
    for j in wholes:
        if pip(tuple(b["c"]), buildings[j]["_ring"]):
            if best < 0 or buildings[j]["a"] < buildings[best]["a"]:
                best = j
    b["parent"] = best
    if best >= 0:
        buildings[best]["parts"] = True
        b["uw"] = buildings[best]["uw"]
for b in buildings:
    del b["_ring"]

# ---------------------------------------------------------------- roads / paths
ROAD = {
    "secondary": ("major", 13), "tertiary": ("major", 10), "primary": ("major", 14),
    "residential": ("minor", 7), "unclassified": ("minor", 7.5), "service": ("service", 4.2),
    "footway": ("path", 2.2), "path": ("path", 1.8), "pedestrian": ("plaza", 5), "cycleway": ("path", 2.4),
    "steps": ("path", 2.2), "living_street": ("minor", 6),
}
roads = []
walk_ways = []
for w in W.values():
    tg = w.get("tags", {})
    hw = tg.get("highway")
    if hw not in ROAD or tg.get("indoor") == "yes" or tg.get("tunnel") in ("yes", "building_passage") and hw in ("footway", "path", "steps"):
        continue
    if tg.get("area") == "yes":
        continue
    kind, width = ROAD[hw]
    width = num(tg.get("width")) or width
    if hw == "footway" and tg.get("footway") == "sidewalk":
        width = 1.6
    for piece in clip_line(way_pts(w)):
        roads.append({"k": kind, "w": width, "n": tg.get("name", ""), "p": flat(piece)})
    if kind in ("path", "plaza"):
        walk_ways.append(w)

# plazas mapped as areas
plazas = []
for w in W.values():
    tg = w.get("tags", {})
    if tg.get("highway") == "pedestrian" and tg.get("area") == "yes" and w["nodes"][0] == w["nodes"][-1]:
        ring = clip_poly(way_pts(w))
        if ring:
            plazas.append({"p": flat(ring[:-1]), "holes": []})
for r in R.values():
    tg = r.get("tags", {})
    if tg.get("type") == "multipolygon" and tg.get("highway") == "pedestrian":
        outers, inners = rings_of_relation(r)
        for o in outers:
            if all(inside(p) for p in o):
                plazas.append({"p": flat(o[:-1]), "holes": [flat(i[:-1]) for i in inners if pip(centroid(i), o)]})

# walking graph
gid = {}
gnodes = []
gedges = set()
for w in walk_ways:
    prev = None
    for nid in w["nodes"]:
        if nid not in N:
            prev = None
            continue
        p = xz(nid)
        if abs(p[0]) > HALF - 6 or abs(p[1]) > HALF - 6:
            prev = None
            continue
        if nid not in gid:
            gid[nid] = len(gnodes) // 2
            gnodes += [r1(p[0]), r1(p[1])]
        if prev is not None and prev != gid[nid]:
            gedges.add((min(prev, gid[nid]), max(prev, gid[nid])))
        prev = gid[nid]

# ---------------------------------------------------------------- driving paths
def named_chains(name, directed=True):
    ways = [w for w in W.values() if w.get("tags", {}).get("name") == name and w["tags"].get("highway") in ("secondary", "tertiary", "unclassified", "residential")]
    one = [w["nodes"] for w in ways if w["tags"].get("oneway") == "yes"]
    two = [w["nodes"] for w in ways if w["tags"].get("oneway") != "yes"]
    res = []
    for chain in stitch_directed(one):
        for piece in clip_line([xz(i) for i in chain if i in N]):
            res.append({"n": name, "oneway": True, "p": flat(piece)})
    for chain in stitch(two):
        for piece in clip_line([xz(i) for i in chain if i in N]):
            res.append({"n": name, "oneway": False, "p": flat(piece)})
    return res


def plen(fl):
    return sum(math.hypot(fl[i + 2] - fl[i], fl[i + 3] - fl[i + 1]) for i in range(0, len(fl) - 2, 2))


drive = []
for nm in ("University Avenue West", "Columbia Street West", "Westmount Road North", "Phillip Street", "Ring Road", "Seagram Drive"):
    for c in named_chains(nm):
        if plen(c["p"]) > 120:
            drive.append(c)

# ---------------------------------------------------------------- rail
rail_lines = []
lrt_ways = []
for w in W.values():
    tg = w.get("tags", {})
    rw = tg.get("railway")
    if rw in ("light_rail", "rail"):
        is_lrt = rw == "light_rail" or "Ion" in tg.get("name", "")
        for piece in clip_line(way_pts(w)):
            rail_lines.append({"k": "lrt" if is_lrt else "rail", "p": flat(piece)})
        if is_lrt:
            lrt_ways.append(w["nodes"])
lrt_paths = []
for chain in stitch(lrt_ways):
    for piece in clip_line([xz(i) for i in chain if i in N]):
        if len(piece) > 3:
            lrt_paths.append(flat(piece))
lrt_paths.sort(key=plen, reverse=True)

platforms = []
for w in W.values():
    tg = w.get("tags", {})
    if (tg.get("railway") == "platform" or tg.get("public_transport") == "platform") and w["nodes"][0] == w["nodes"][-1]:
        pts = way_pts(w)
        if all(inside(p) for p in pts):
            platforms.append({"p": flat(pts[:-1]), "rail": tg.get("railway") == "platform", "n": tg.get("name", "")})

stations = []
for e in N.values():
    tg = e.get("tags", {})
    if tg.get("railway") == "station":
        p = xz(e["id"])
        if inside(p):
            stations.append({"n": tg.get("name", ""), "x": r1(p[0]), "z": r1(p[1])})
lrt_stops = []
for e in N.values():
    tg = e.get("tags", {})
    if tg.get("railway") == "stop":
        p = xz(e["id"])
        if inside(p):
            lrt_stops.append({"n": tg.get("name", ""), "x": r1(p[0]), "z": r1(p[1])})

bus_stops = []
for e in N.values():
    tg = e.get("tags", {})
    if tg.get("highway") == "bus_stop":
        p = xz(e["id"])
        if inside(p):
            bus_stops.append({"n": tg.get("name", ""), "x": r1(p[0]), "z": r1(p[1])})

# ---------------------------------------------------------------- areas
def area_kind(tg):
    if tg.get("natural") == "water":
        return "water"
    if tg.get("natural") in ("wood", "scrub") or tg.get("landuse") == "forest":
        return "wood"
    if tg.get("leisure") == "pitch":
        return "pitch"
    if tg.get("leisure") in ("park", "garden") or tg.get("landuse") in ("grass", "meadow", "recreation_ground") or tg.get("natural") in ("grassland", "wetland"):
        return "grass"
    if tg.get("amenity") == "parking" and tg.get("parking", "surface") in ("surface", "lane", "street_side"):
        return "parking"
    return None


areas = collections.defaultdict(list)
for w in W.values():
    tg = w.get("tags", {})
    k = area_kind(tg)
    if not k or w["nodes"][0] != w["nodes"][-1] or len(w["nodes"]) < 4:
        continue
    ring = clip_poly(way_pts(w))
    if ring:
        areas[k].append({"n": tg.get("name", ""), "sport": tg.get("sport", ""), "p": flat(ring[:-1]), "holes": []})
for r in R.values():
    tg = r.get("tags", {})
    k = area_kind(tg)
    if not k or tg.get("type") != "multipolygon":
        continue
    outers, inners = rings_of_relation(r)
    for o in outers:
        ring = clip_poly(o)
        if ring:
            hs = [flat(i[:-1]) for i in inners if pip(centroid(i), o) and all(inside(p) for p in i)]
            areas[k].append({"n": tg.get("name", ""), "sport": "", "p": flat(ring[:-1]), "holes": hs})

streams = []
for w in W.values():
    tg = w.get("tags", {})
    if tg.get("waterway") in ("stream", "river") and tg.get("tunnel") not in ("yes", "culvert"):
        for piece in clip_line(way_pts(w)):
            streams.append({"n": tg.get("name", ""), "p": flat(piece)})

trees, lamps = [], []
for e in N.values():
    tg = e.get("tags", {})
    if not tg:
        continue
    p = xz(e["id"])
    if not inside(p):
        continue
    if tg.get("natural") == "tree":
        trees += [r1(p[0]), r1(p[1])]
    elif tg.get("highway") == "street_lamp":
        lamps += [r1(p[0]), r1(p[1])]

# Street furniture and named indoor points: only what OSM actually maps, used by the close-up areas.
POI_KEYS = {
    "amenity": {"bench", "waste_basket", "recycling", "bicycle_parking", "bicycle_repair_station", "vending_machine",
                "ticket_validator", "cafe", "fast_food", "restaurant", "library", "atm", "shelter", "toilets", "police"},
    "railway": {"crossing", "level_crossing", "signal", "stop"},
    "tourism": {"information", "museum", "artwork"},
    "entrance": {"main", "yes", "exit", "service", "emergency"},
    "emergency": {"fire_hydrant", "phone"},
    "man_made": {"surveillance", "chimney"},
    "highway": {"stop", "crossing", "bus_stop"},
}
pois = []
for e in N.values():
    tg = e.get("tags", {})
    if not tg:
        continue
    p = xz(e["id"])
    if not inside(p):
        continue
    for key, vals in POI_KEYS.items():
        if tg.get(key) in vals:
            d = {"k": key + "=" + tg[key], "x": r1(p[0]), "z": r1(p[1])}
            for src_k, dst_k in (("name", "n"), ("vending", "v"), ("level", "lv"), ("route_ref", "routes"), ("ref", "ref"),
                                 ("operator", "op"), ("network", "net"), ("covered", "cov"), ("local_ref", "bay")):
                if tg.get(src_k):
                    d[dst_k] = tg[src_k]
            pois.append(d)
            break

# Indoor corridors (level 0 footprints of the walkable network inside buildings) and covered bridges.
indoor = []
for w in W.values():
    tg = w.get("tags", {})
    if tg.get("indoor") == "yes" and tg.get("highway") in ("corridor", "footway", "steps"):
        pts = way_pts(w)
        if len(pts) >= 2 and all(inside(q) for q in pts):
            indoor.append({"k": tg["highway"], "lv": tg.get("level", ""), "n": tg.get("name", ""),
                           "bridge": tg.get("bridge") == "yes", "p": flat(pts)})

out = {
    "meta": {
        "origin": [LAT0, LON0], "half": HALF,
        "attribution": "Map data © OpenStreetMap contributors (ODbL)",
    },
    "buildings": buildings,
    "roads": roads, "plazas": plazas,
    "walk": {"nodes": gnodes, "edges": [v for e in sorted(gedges) for v in e]},
    "drive": drive,
    "rails": rail_lines, "lrtPaths": lrt_paths, "platforms": platforms,
    "stations": stations, "lrtStops": lrt_stops, "busStops": bus_stops,
    "water": areas["water"], "grass": areas["grass"], "wood": areas["wood"],
    "pitch": areas["pitch"], "parking": areas["parking"], "streams": streams,
    "trees": trees, "lamps": lamps,
    "pois": pois, "indoor": indoor,
    "campus": [flat(r[:-1]) for r in campus_outer],
}
json.dump(out, open(dst, "w"), ensure_ascii=False, separators=(",", ":"))

named = [b for b in buildings if b["n"] and b["k"] != "part"]
print(f"buildings {len(buildings)} (named {len(named)}, parts {sum(b['k']=='part' for b in buildings)}, uw {sum(b['uw'] for b in buildings)})")
print(f"roads {len(roads)}  plazas {len(plazas)}  walk nodes {len(gnodes)//2} edges {len(gedges)}")
print(f"drive chains {[(d['n'], d['oneway'], round(plen(d['p']))) for d in drive]}")
print(f"lrt paths {[round(plen(p)) for p in lrt_paths]}  platforms {len(platforms)}  stations {stations}")
print(f"water {len(areas['water'])} grass {len(areas['grass'])} wood {len(areas['wood'])} pitch {len(areas['pitch'])} parking {len(areas['parking'])} streams {len(streams)}")
print(f"trees {len(trees)//2} lamps {len(lamps)//2} busStops {len(bus_stops)}")
