import os
import subprocess
import tempfile

import gradio as gr


def preview(clip):
    if not clip:
        raise gr.Error("Choose a video first.")
    with tempfile.TemporaryDirectory() as work:
        output = os.path.join(work, "preview.png")
        try:
            subprocess.run(
                ["ffmpeg", "-nostdin", "-v", "error", "-protocol_whitelist", "file,pipe",
                 "-format_whitelist", "mov,matroska,webm,avi", "-i", clip,
                 "-frames:v", "1", "-vf", "scale=640:-2", output],
                check=True, timeout=30,
            )
            from PIL import Image
            with Image.open(output) as frame:
                return frame.copy()
        except (OSError, subprocess.SubprocessError) as exc:
            raise gr.Error("Could not extract a frame from this video.") from exc


if __name__ == "__main__":
    gr.Interface(preview, gr.File(type="filepath", file_types=[".mp4", ".webm", ".avi"]),
                 gr.Image(), title="ZKMAP CPU Preview").queue(max_size=4).launch(max_file_size="50mb")
