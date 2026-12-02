"""Private Modal worker for one Wan 2.2 TI2V-5B scene."""

import base64
import io
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import modal

WAN_SOURCE = "1ea34ff48f87168174e12956e200b1d908b1c5ff"
WAN_WEIGHTS = "921dbaf3f1674a56f47e83fb80a34bac8a8f203e"
WAN_DIR = "/opt/wan"
MODEL_DIR = "/opt/wan-model"
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_VIDEO_BYTES = 12 * 1024 * 1024


def download_weights():
    from huggingface_hub import snapshot_download

    snapshot_download(
        "Wan-AI/Wan2.2-TI2V-5B",
        revision=WAN_WEIGHTS,
        local_dir=MODEL_DIR,
        allow_patterns=["*.pth", "*.safetensors", "*.json", "google/umt5-xxl/*"],
    )


app = modal.App("zkmap-wan-motion")
http_image = modal.Image.debian_slim(python_version="3.11").pip_install("fastapi==0.115.12")
gpu_image = (
    modal.Image.from_registry("nvidia/cuda:12.6.3-devel-ubuntu22.04", add_python="3.11")
    .apt_install("build-essential", "git", "ffmpeg", "libgl1", "libglib2.0-0")
    .pip_install(
        "torch==2.6.0", "torchvision==0.21.0", "torchaudio==2.6.0",
        index_url="https://download.pytorch.org/whl/cu126",
    )
    .pip_install("packaging", "ninja", "setuptools", "wheel", "huggingface_hub==0.34.4")
    .run_commands(
        f"git init {WAN_DIR}",
        f"git -C {WAN_DIR} fetch --depth 1 https://github.com/Wan-Video/Wan2.2.git {WAN_SOURCE}",
        f"git -C {WAN_DIR} checkout --detach FETCH_HEAD",
        f"sed '/^flash_attn$/d' {WAN_DIR}/requirements.txt > /tmp/wan-requirements.txt",
        "python -m pip install -r /tmp/wan-requirements.txt",
        "MAX_JOBS=2 NVCC_THREADS=2 python -m pip install --no-build-isolation flash-attn==2.7.4.post1",
    )
    .run_function(download_weights, timeout=1800)
)


@app.function(image=gpu_image, gpu="L4", cpu=4, memory=32768, min_containers=0,
              max_containers=1, scaledown_window=10, timeout=720)
def animate(image: bytes, prompt: str, portrait: bool) -> tuple[bytes, float]:
    from PIL import Image, ImageOps

    started = time.monotonic()
    dimensions = (704, 1280) if portrait else (1280, 704)
    Image.MAX_IMAGE_PIXELS = 17_000_000
    with tempfile.TemporaryDirectory() as temp:
        reference = Path(temp, "reference.png")
        output = Path(temp, "motion.mp4")
        with Image.open(io.BytesIO(image), formats=["PNG", "JPEG", "WEBP"]) as source:
            if source.width * source.height > Image.MAX_IMAGE_PIXELS:
                raise ValueError("The reference image exceeds the pixel limit")
            ImageOps.fit(ImageOps.exif_transpose(source).convert("RGB"), dimensions).save(reference)

        result = subprocess.run(
            [sys.executable, "generate.py", "--task", "ti2v-5B",
             "--size", f"{dimensions[0]}*{dimensions[1]}", "--ckpt_dir", MODEL_DIR,
             "--offload_model", "True", "--convert_model_dtype", "--t5_cpu",
             "--frame_num", "121", "--image", str(reference), "--save_file", str(output),
             f"--prompt={prompt}"],
            cwd=WAN_DIR,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            timeout=660,
            check=False,
        )
        if result.returncode or not output.is_file():
            diagnostics = result.stderr.lower()
            if b"out of memory" in diagnostics:
                raise RuntimeError("Wan could not allocate enough GPU memory")
            raise RuntimeError(f"Wan inference failed with exit code {result.returncode}")
        if not 0 < output.stat().st_size <= MAX_VIDEO_BYTES:
            raise RuntimeError("Wan did not produce a clip within the size limit")
        return output.read_bytes(), round(time.monotonic() - started, 3)


@app.function(image=http_image, timeout=30)
@modal.asgi_app(requires_proxy_auth=True)
def api():
    from fastapi import FastAPI, HTTPException
    from fastapi.responses import Response
    from pydantic import BaseModel, Field

    class SceneInput(BaseModel):
        image_base64: str = Field(min_length=4, max_length=4 * ((MAX_IMAGE_BYTES + 2) // 3))
        prompt: str = Field(min_length=1, max_length=4000)
        portrait: bool

    web = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

    @web.post("/jobs", status_code=202)
    def submit(scene: SceneInput):
        try:
            image = base64.b64decode(scene.image_base64, validate=True)
        except ValueError as error:
            raise HTTPException(422, "Expected a base64 image") from error
        if len(image) > MAX_IMAGE_BYTES:
            raise HTTPException(413, "Reference image is too large")
        return {"job_id": animate.spawn(image, scene.prompt, scene.portrait).object_id}

    @web.get("/jobs/{job_id}")
    def poll(job_id: str):
        try:
            call = modal.FunctionCall.from_id(job_id)
            video, seconds = call.get(timeout=0)
        except TimeoutError:
            return Response(status_code=202)
        except Exception as error:
            raise HTTPException(424, "Wan generation failed") from error
        return Response(video, media_type="video/mp4", headers={
            "Cache-Control": "no-store",
            "X-Wan-Worker-Seconds": str(seconds),
        })

    return web
