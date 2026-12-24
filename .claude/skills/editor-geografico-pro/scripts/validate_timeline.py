#!/usr/bin/env python3
"""Validate timeline continuity and basic fields; no dependencies or network."""
import json
import math
import sys
from pathlib import Path

REQUIRED = ("id", "start_s", "end_s", "narration", "purpose", "visual", "camera",
            "motion", "on_screen", "transition", "audio", "factual_check", "assets")
PROJECT_FIELDS = ("title", "mode", "language", "duration_s", "timing_basis", "frame_rate",
                  "width", "height", "narration_file", "issues", "assets", "shots")
ASSET_FIELDS = ("id", "type", "source", "license_status", "path", "status", "notes")

def number(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)

def validate(data):
    errors = []
    if not isinstance(data, dict):
        return ["Project must be an object"]
    errors += [f"Missing project field: {k}" for k in PROJECT_FIELDS if k not in data]
    d, fps = data.get("duration_s"), data.get("frame_rate")
    if not number(d) or d <= 0:
        errors.append("duration_s must be greater than zero")
    if not number(fps) or fps <= 0:
        errors.append("frame_rate must be greater than zero")
    if data.get("timing_basis") not in ("actual_audio", "estimated_script"):
        errors.append("Invalid timing_basis")
    if data.get("mode") not in ("edit", "plan", "review"):
        errors.append("Invalid mode")
    for key in ("width", "height"):
        v = data.get(key)
        if type(v) is not int or v <= 0:
            errors.append(f"{key} must be a positive integer")
    assets = data.get("assets")
    if not isinstance(assets, list):
        errors.append("assets must be an array")
        assets = []
    ids = set()
    for n, a in enumerate(assets, 1):
        if not isinstance(a, dict):
            errors.append(f"Asset {n} must be an object")
            continue
        errors += [f"Asset {n}: missing {k}" for k in ASSET_FIELDS if k not in a]
        aid = a.get("id")
        if not isinstance(aid, str) or not aid or aid in ids:
            errors.append(f"Asset {n}: invalid/duplicate id")
        else:
            ids.add(aid)
        if a.get("status") not in ("ready", "pending"):
            errors.append(f"Asset {n}: invalid status")
        if a.get("status") == "ready" and not isinstance(a.get("path"), str):
            errors.append(f"Asset {n}: ready assets need a path")
    shots = data.get("shots")
    if not isinstance(shots, list) or not shots:
        return errors + ["shots must be a nonempty array"]
    last = 0.0
    seen = set()
    for n, s in enumerate(shots, 1):
        if not isinstance(s, dict):
            errors.append(f"Shot {n} must be an object")
            continue
        errors += [f"Shot {n}: missing {k}" for k in REQUIRED if k not in s]
        sid = s.get("id")
        if not isinstance(sid, str) or not sid or sid in seen:
            errors.append(f"Shot {n}: invalid/duplicate id")
        else:
            seen.add(sid)
        a, b = s.get("start_s"), s.get("end_s")
        if not number(a) or not number(b) or a < 0 or b <= a:
            errors.append(f"Shot {n}: invalid times")
        else:
            if abs(a-last) > .001:
                errors.append(f"Shot {n}: gap or overlap at {a}s (previous end {last}s)")
            last = b
        for key in REQUIRED[3:-1]:
            if not isinstance(s.get(key), str):
                errors.append(f"Shot {n}: {key} must be text")
        refs = s.get("assets")
        if not isinstance(refs, list) or any(not isinstance(r,str) or r not in ids for r in refs):
            errors.append(f"Shot {n}: unknown or malformed asset reference")
    if number(d) and abs(last-d) > .001:
        errors.append(f"Final shot ends at {last}s but duration_s is {d}")
    return errors

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: validate_timeline.py timeline.json")
    try:
        data = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
        errors = validate(data)
    except (OSError, ValueError) as exc:
        sys.exit(f"Cannot read JSON: {exc}")
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    print("PASS: basic timeline structure and continuity. Editorial/render checks remain required.")
