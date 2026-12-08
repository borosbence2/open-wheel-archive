"""Survey Sketchfab's public search API for downloadable models of candidate F1 cars.

Usage: python -I sketchfab_survey.py <out.json>
Only car names are sent; no auth needed for search.
"""
import json
import sys
import time
import urllib.parse
import urllib.request

CARS = [
    ("alfa-158", "Alfa Romeo 158"),
    ("mercedes-w196", "Mercedes W196"),
    ("maserati-250f", "Maserati 250F"),
    ("cooper-t51", "Cooper T51"),
    ("ferrari-156", "Ferrari 156 sharknose"),
    ("lotus-25", "Lotus 25"),
    ("lotus-49", "Lotus 49"),
    ("lotus-72", "Lotus 72"),
    ("tyrrell-p34", "Tyrrell P34"),
    ("ferrari-312t", "Ferrari 312T"),
    ("lotus-79", "Lotus 79"),
    ("brabham-bt46b", "Brabham BT46"),
    ("mclaren-mp4-4", "McLaren MP4/4"),
    ("williams-fw14b", "Williams FW14B"),
    ("ferrari-f2004", "Ferrari F2004"),
    ("brawn-bgp001", "Brawn BGP 001"),
    ("red-bull-rb9", "Red Bull RB9"),
    ("mercedes-w11", "Mercedes W11"),
    ("red-bull-rb19", "Red Bull RB19"),
    ("f1-2026", "F1 2026 car"),
]


def search(q, downloadable):
    params = {"type": "models", "q": q, "count": 24, "sort_by": "-likeCount"}
    if downloadable:
        params["downloadable"] = "true"
    url = "https://api.sketchfab.com/v3/search?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "model-survey/0.1"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def main(out_path):
    out = {}
    for cid, q in CARS:
        rec = {"query": q}
        for mode in (True, False):
            try:
                d = search(q, mode)
            except Exception as e:  # noqa: BLE001 - survey script, report and continue
                rec["error"] = str(e)
                break
            res = d.get("results", [])
            key = "downloadable" if mode else "all"
            rec[key] = [
                {
                    "name": m.get("name"),
                    "user": (m.get("user") or {}).get("username"),
                    "license": (m.get("license") or {}).get("label") if isinstance(m.get("license"), dict) else m.get("license"),
                    "faces": m.get("faceCount"),
                    "likes": m.get("likeCount"),
                    "url": m.get("viewerUrl"),
                    "embeddable": m.get("isEmbeddable", None),
                }
                for m in res
            ]
            rec[key + "_has_more"] = bool(d.get("next"))
            time.sleep(1.0)
        out[cid] = rec
        print(cid, "dl:", len(rec.get("downloadable", [])), "all:", len(rec.get("all", [])), file=sys.stderr)
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, ensure_ascii=False)


if __name__ == "__main__":
    main(sys.argv[1])
