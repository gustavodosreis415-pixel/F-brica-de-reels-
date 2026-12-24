#!/usr/bin/env python3
"""Create a new non-destructive Geography AI Studio job directory."""
import argparse, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("id", help="lowercase slug, e.g. chamizal")
parser.add_argument("--title", default="")
parser.add_argument("--scope", choices=["full","script","hook","edit","plan","analysis"], default="full")
args = parser.parse_args()
if not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,69}", args.id):
    parser.error("Job ID must be a lowercase letter/digit/hyphen slug, max 70 characters")
job = ROOT / "jobs" / args.id
if job.exists():
    parser.error(f"Job already exists: {job}")
job.mkdir(parents=True)
for sub in ("inputs","research","script","audio","video","blender","renders","output"):
    (job/sub).mkdir()
status=json.loads((ROOT/"templates/job-status.json").read_text(encoding="utf-8"))
status["title"]=args.title or args.id
status["scope"]=args.scope
(job/"status.json").write_text(json.dumps(status,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
(job/"brief.md").write_text(f"# {status['title']}\n\nScope: {args.scope}\n\nAdd the user brief and the locations of input files.\n",encoding="utf-8")
print(job)
