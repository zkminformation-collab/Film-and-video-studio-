"""Local-only verification. Never store face descriptors or send them over the network."""
import base64
import json
import sys
from importlib.util import find_spec
from pathlib import Path
import cv2
import dlib
import numpy as np

LIMIT = 0.50  # Conservative starting point, not a calibrated accuracy guarantee.


def require(ok, reason):
    if not ok:
        raise ValueError(reason)


class Encoder:
    def __init__(self):
        folder = Path(find_spec("face_recognition_models").origin).parent / "models"
        self.detect = dlib.get_frontal_face_detector()
        self.landmarks = dlib.shape_predictor(str(folder / "shape_predictor_5_face_landmarks.dat"))
        self.encode = dlib.face_recognition_model_v1(str(folder / "dlib_face_recognition_resnet_model_v1.dat"))

    def faces(self, frame):
        require(frame is not None, "unreadable image")
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        if max(rgb.shape[:2]) > 1280:
            scale = 1280 / max(rgb.shape[:2])
            rgb = cv2.resize(rgb, None, fx=scale, fy=scale)
        boxes = self.detect(rgb, 0)
        return [np.asarray(self.encode.compute_face_descriptor(rgb, self.landmarks(rgb, b)))
                for b in boxes if b.width() >= 60]


def compare(refs, faces, where):
    used = set()
    for role, ref in refs.items():
        matches = [i for i, face in enumerate(faces) if np.linalg.norm(face - ref) <= LIMIT]
        require(len(matches) == 1 and matches[0] not in used,
                f"{where}: role {role} absent, ambiguous or mismatched. Review and replace the scene.")
        used.add(matches[0])


def verify_video(path, encoder, refs):
    video = cv2.VideoCapture(path)
    try:
        fps = video.get(cv2.CAP_PROP_FPS)
        require(video.isOpened() and 1 <= fps <= 240, f"{path}: invalid video")
        # Check both ends and approximately every half-second in each five-second clip.
        stride = max(1, round(fps / 2))
        count = 0
        while True:
            ok, frame = video.read()
            if not ok:
                break
            if count % stride == 0:
                compare(refs, encoder.faces(frame), f"{path} frame {count}")
            last = frame
            count += 1
            require(count <= 6 * fps, f"{path}: unexpected length")
        require(count >= 4.8 * fps, f"{path}: incomplete video")
        compare(refs, encoder.faces(last), f"{path} last frame")
    finally:
        video.release()


def main():
    job = json.load(sys.stdin)
    encoder = Encoder()
    refs = {}
    for person in job["people"]:
        image = person["image"]
        require(image.startswith("data:image/jpeg;base64,") and len(image) < 4000000, "invalid portrait")
        raw = base64.b64decode(image.split(",", 1)[1], validate=True)
        faces = encoder.faces(cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR))
        require(len(faces) == 1, f"Role {person['id']}: use one clear, front-facing portrait")
        require(all(np.linalg.norm(faces[0] - other) > LIMIT for other in refs.values()),
                "Locked characters have indistinguishable portraits")
        refs[person["id"]] = faces[0]
    for row in job["checks"]:
        expected = {n: refs[n] for n in row["ids"]}
        require(expected, "missing locked role")
        path = row["path"]
        if path.endswith(".jpg"):
            compare(expected, encoder.faces(cv2.imread(path)), path)
        else:
            verify_video(path, encoder, expected)
        print("Face samples passed:", path, flush=True)


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        sys.exit(f"Face check stopped: {exc}")
