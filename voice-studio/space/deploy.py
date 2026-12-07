"""Sube la carpeta space/ a un Space Gradio con ZeroGPU de Hugging Face.

Uso: HF_TOKEN=... python space/deploy.py usuario/voice-ai-studio
(antes: bash scripts/build-space.sh). El token nunca se guarda en el repositorio.
"""

import os
import sys
from pathlib import Path

from huggingface_hub import HfApi
from huggingface_hub.utils import HfHubHTTPError

space = sys.argv[1] if len(sys.argv) > 1 else os.environ["HF_SPACE"]
folder = Path(__file__).parent
if not (folder / "static" / "index.html").exists() or not (folder / "catalog.json").exists():
    sys.exit("Falta la web estática: ejecutá antes scripts/build-space.sh")

api = HfApi(token=os.environ.get("HF_TOKEN"))
api.create_repo(space, repo_type="space", space_sdk="gradio", exist_ok=True)
api.upload_folder(
    repo_id=space,
    repo_type="space",
    folder_path=folder,
    ignore_patterns=["__pycache__/**", "*.pyc", "deploy.py"],
    delete_patterns=["static/**"],
    commit_message=os.environ.get("DEPLOY_MESSAGE", "Deploy Voice AI Studio"),
)
try:
    runtime = api.get_space_runtime(space)
    if runtime.hardware != "zero-a10g" and runtime.requested_hardware != "zero-a10g":
        api.request_space_hardware(space, "zero-a10g")
        print("ZeroGPU solicitado.")
except HfHubHTTPError as exc:
    print(f"No se pudo activar ZeroGPU automáticamente ({exc}). Activalo en Settings → Space hardware → ZeroGPU.")
sub = space.replace("/", "-").replace("_", "-").replace(".", "-").lower()
print(f"Space: https://huggingface.co/spaces/{space}")
print(f"App:   https://{sub}.hf.space")
