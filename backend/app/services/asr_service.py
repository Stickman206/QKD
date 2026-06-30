"""ASR service - local speech-to-text via FunASR + SenseVoiceSmall.

v2.3: Switched from sherpa-onnx/Whisper to FunASR/SenseVoiceSmall. Why:
  - Specifically trained for Chinese (4-6% CER on AISHELL) vs Whisper
    multilingual which is ~7-22% CER.
  - Built-in VAD + language ID + emotion + audio event detection.
  - 234MB, CPU-friendly, fast (~0.5s for 2s audio).
"""

import asyncio
import logging
import os
import re
import tempfile
import time
from pathlib import Path
from typing import Optional

logger = logging.getLogger(__name__)


DEFAULT_MODEL_PATH = Path(
    "D:/MP/backend/data/models/models/iic/SenseVoiceSmall/SenseVoiceSmall"
)

# SenseVoice outputs special tokens like <|zh|> <|EMO_NEUTRAL|> <|BGM|>. Strip them.
_SV_TOKEN_RE = re.compile(r"<\|[^|]+\|>")


class ASRService:
    """Local Chinese ASR via FunASR + SenseVoiceSmall."""

    def __init__(self, model_path=None):
        self.model_path = Path(model_path) if model_path else DEFAULT_MODEL_PATH
        self._model = None
        self._load_time = None
        self._transcribe_count = 0
        # Auto-detect CPU thread budget. SenseVoice uses BLSTM/Conformer
        # which scale ~linearly with threads up to physical cores. We pick
        # min(8, physical) to avoid context-switch thrash on >8-core boxes.
        try:
            import os as _os
            self._num_threads = max(1, min(8, _os.cpu_count() or 2))
        except Exception:
            self._num_threads = 2

    def _ensure_loaded(self):
        if self._model is not None:
            return
        if not self.model_path.exists():
            raise RuntimeError(
                f"SenseVoiceSmall model not found at {self.model_path}. "
                f"Clone: git clone https://www.modelscope.cn/iic/SenseVoiceSmall.git"
            )
        from funasr import AutoModel
        t0 = time.time()
        # trust_remote_code=True: SenseVoice ships a model.py for arch.
        # disable_update: skip ModelScope's online version check.
        # ncpu: CPU thread budget (min 8 to avoid context switching).
        self._model = AutoModel(
            model=str(self.model_path),
            device="cpu",
            disable_update=True,
            trust_remote_code=True,
            ncpu=self._num_threads,
        )
        self._load_time = time.time() - t0
        logger.info(
            f"[asr] SenseVoiceSmall loaded in {self._load_time:.1f}s "
            f"from {self.model_path} (threads={self._num_threads})"
        )

    @staticmethod
    def _strip_tokens(text):
        """Remove SenseVoice special tokens, keep only the transcription."""
        return _SV_TOKEN_RE.sub("", text).strip()

    async def transcribe(self, pcm_bytes, sample_rate=16000):
        """Transcribe 16kHz/16-bit/mono PCM bytes to Chinese text.
        Returns "" on failure (with error logged)."""
        try:
            await asyncio.get_event_loop().run_in_executor(
                None, self._ensure_loaded
            )
        except Exception as e:
            logger.exception(f"[asr] model load failed: {e}")
            return ""
        if self._model is None or len(pcm_bytes) < 2:
            return ""

        # FunASR expects a file path. Write a temp WAV.
        try:
            tmp = tempfile.NamedTemporaryFile(
                delete=False, suffix=".wav", dir=tempfile.gettempdir()
            )
            tmp_path = tmp.name
            tmp.close()
            import wave
            with wave.open(tmp_path, "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(sample_rate)
                wf.writeframes(pcm_bytes)
        except Exception as e:
            logger.exception(f"[asr] failed to write temp wav: {e}")
            return ""

        def _do_transcribe():
            try:
                # batch_size_s=60: up to 60s per chunk.
                # SenseVoice has built-in VAD so it auto-detects speech.
                result = self._model.generate(
                    input=tmp_path, batch_size_s=60
                )
                self._transcribe_count += 1
                if not result:
                    return ""
                first = result[0]
                if isinstance(first, dict):
                    raw = first.get("text", "")
                else:
                    raw = str(first)
                cleaned = self._strip_tokens(raw)
                logger.info(f"[asr] result: {cleaned!r}")
                return cleaned
            except Exception as e:
                logger.exception(f"[asr] inference failed: {e}")
                return ""
            finally:
                try:
                    os.unlink(tmp_path)
                except OSError:
                    pass

        return await asyncio.get_event_loop().run_in_executor(
            None, _do_transcribe
        )

    @property
    def stats(self):
        return {
            "model_path": str(self.model_path),
            "loaded": self._model is not None,
            "load_time_seconds": self._load_time,
            "transcribe_count": self._transcribe_count,
        }


# Module-level singleton.
asr_service = ASRService()
