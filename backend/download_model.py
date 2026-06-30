"""Download a Chinese ASR model for sherpa-onnx.

We pick the non-streaming Paraformer model — small (~200MB), Chinese-native,
high accuracy, easy to integrate. Model is downloaded once into data/models/
and reused on subsequent runs.
"""
import os
import sys
import urllib.request
from pathlib import Path

# v2.2: switched to sherpa-onnx-whisper-base (74M, multilingual, much better
# Chinese than tiny). The repo on HF does NOT ship a tar.bz2 archive — only
# the raw .onnx and .txt files. So we download each file directly.
MODEL_NAME = "sherpa-onnx-whisper-medium-aishell"
HF_REPO = "csukuangfj/sherpa-onnx-whisper-medium-aishell"
# Files we need (int8 quantized). Note: filenames have -aishell- prefix
# (different from the generic whisper-medium).
MODEL_FILES = [
    "medium-aishell-encoder.int8.onnx",
    "medium-aishell-decoder.int8.onnx",
    "medium-aishell-tokens.txt",
]
# Mirror order: China mirror → HuggingFace → GitHub.
MIRRORS = [
    f"https://hf-mirror.com/{HF_REPO}/resolve/main/{{fname}}",
    f"https://huggingface.co/{HF_REPO}/resolve/main/{{fname}}",
    f"https://raw.githubusercontent.com/{HF_REPO}/main/{{fname}}",
]

# Project root: D:\MP\backend\download_model.py
# We want data/models/<model-name>/ under backend/
ROOT = Path(__file__).parent
MODEL_DIR = ROOT / "data" / "models" / MODEL_NAME
TARBALL = ROOT / "data" / "models" / f"{MODEL_NAME}.tar.bz2"


def download_file(fname: str, dest: Path) -> bool:
    """Try mirrors in order until one works. Returns True on success.

    HuggingFace LFS files return a 307 redirect to a different host.
    Python's urllib.request follows it but we need to make the redirect
    handler allow non-standard ports (the LFS backend may use them).
    """
    # Build a no-op opener that follows redirects automatically.
    opener = urllib.request.build_opener(
        urllib.request.HTTPRedirectHandler()
    )
    opener.addheaders = [("User-Agent", "Mozilla/5.0 sherpa-onnx-downloader")]

    for tmpl in MIRRORS:
        url = tmpl.format(fname=fname)
        print(f"     trying {url}")
        try:
            with opener.open(url, timeout=120) as resp:
                if resp.status != 200:
                    print(f"     [FAIL] HTTP {resp.status}")
                    continue
                dest.write_bytes(resp.read())
            return True
        except Exception as e:
            print(f"     [FAIL] {str(e)[:80]}")
    return False


def main() -> int:
    MODEL_DIR.parent.mkdir(parents=True, exist_ok=True)
    MODEL_DIR.mkdir(parents=True, exist_ok=True)

    # Quick check: all required files present?
    missing = [f for f in MODEL_FILES if not (MODEL_DIR / f).exists()]
    if not missing:
        print(f"[OK] All {len(MODEL_FILES)} model files already at {MODEL_DIR}")
        return 0

        print(f"[..] Downloading {len(missing)} missing files for {MODEL_NAME} (~1GB total)")
    total_bytes = 0
    for fname in missing:
        dest = MODEL_DIR / fname
        print(f"\n  -> {fname}")
        if not download_file(fname, dest):
            print(f"\n[FAIL] Could not download {fname} from any mirror.")
            print(f"       Manual: visit one of the mirror URLs and save to {dest}")
            return 1
        total_bytes += dest.stat().st_size
        print(f"     [OK] {dest.stat().st_size / 1024 / 1024:.1f} MB")

    print(f"\n[OK] Downloaded {total_bytes / 1024 / 1024:.1f} MB total to {MODEL_DIR}")
    print(f"     Files: {sorted(p.name for p in MODEL_DIR.iterdir())}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
