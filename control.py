"""Local bench control. Run without arguments to inspect status only."""
import argparse
import base64
import json
import os
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT = "http://127.0.0.1:" + os.environ.get("PORT", "8420")
RUN = Path(".run")


def scene_data(name):
    path = Path("scene")/(name + ".json")
    if not path.exists():
        path = path.with_suffix(".example.json")
    return json.loads(path.read_text(encoding="utf-8"))


def command(action="status", **options):
    body = None if action == "status" else json.dumps(dict(action=action, **options)).encode()
    url = ROOT + ("/status" if body is None else "/command")
    req = Request(url, data=body, headers={"X-Map-It": "1", "Content-Type": "application/json"})
    try:
        with urlopen(req, timeout=35) as res:
            return res.read() if res.headers.get_content_type() == "image/png" else json.load(res)
    except HTTPError as exc:
        raise RuntimeError(exc.read().decode()) from exc


def image_data(data):
    return base64.b64encode(data).decode("ascii")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", nargs="?", default="status", choices=[
        "status", "camera", "off", "black", "white", "test", "swap", "snap", "photo", "pattern",
        "play", "restart", "pause", "stop", "seek", "brightness", "volume", "mute"])
    parser.add_argument("value", nargs="?")
    parser.add_argument("--wait", type=int)
    args = parser.parse_args()
    opts = {}
    if args.action == "pattern":
        opts["png"] = image_data(Path(args.value or ".run/grid.png").read_bytes())
    if args.action == "camera":
        opts["camera"] = scene_data("rig")["camera"]
    if args.action == "snap" and args.wait is not None:
        opts["wait"] = args.wait
    if args.action in ("seek", "brightness", "volume"):
        opts["value"] = float(args.value)
    if args.action == "photo":
        try:
            command("camera", camera=scene_data("rig")["camera"])
            result = command("snap", wait=args.wait if args.wait is not None else 1200)
        finally:
            command("off")
    else:
        result = command(args.action, **opts)
    if args.action in ("photo", "snap"):
        RUN.mkdir(mode=0o700, exist_ok=True)
        path = RUN/(Path(args.value or "frame").stem + ".png")
        path.write_bytes(result)
        print(path)
    else:
        print(json.dumps(result, indent=2))
