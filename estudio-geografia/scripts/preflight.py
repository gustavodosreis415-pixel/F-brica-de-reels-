#!/usr/bin/env python3
"""Read-only tool detection. No installs, network, paid APIs, or secret output."""
import importlib.util, json, shutil, subprocess, sys
from pathlib import Path

def probe(name, fallback=None):
    executable=shutil.which(name)
    if not executable and fallback and Path(fallback).is_file():
        executable=str(fallback)
    result={"available": bool(executable),"path": executable,"version":None}
    if executable:
        flag="--version" if name in ("blender","claude","python","python3") else "-version"
        try:
            p=subprocess.run([executable,flag],capture_output=True,text=True,timeout=10,errors="replace")
            lines=(p.stdout or p.stderr).splitlines()
            result["version"]=lines[0] if lines else None
            result["version_check_succeeded"]=p.returncode==0
        except (OSError, subprocess.TimeoutExpired):
            result["version_check_succeeded"]=False
    return result

results={name:probe(name) for name in ("claude","blender","ffmpeg","ffprobe")}
if sys.platform=="win32" and not results["blender"]["available"]:
    candidates=sorted(Path("C:/Program Files/Blender Foundation").glob("Blender */blender.exe"))
    if candidates: results["blender"]=probe("blender",candidates[-1])
results["python"]={"available":True,"path":sys.executable,"version":sys.version.split()[0]}
results["speech_alignment_module_candidates"]={name:importlib.util.find_spec(name) is not None for name in ("whisper","faster_whisper","whisperx")}
print(json.dumps(results,ensure_ascii=False,indent=2))
print("Detection only; no guarantee of GPU, network, authorization, models, or production capability.",file=sys.stderr)
