import argparse
import io
import json
import os
import sys
import urllib.error
import urllib.request
import uuid
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from rembg import new_session, remove
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
MAX_HEIGHT = 880
MAX_BYTES = 400_000


def password(local):
    if os.environ.get("ADMIN_PASSWORD"):
        return os.environ["ADMIN_PASSWORD"]
    name = "ADMIN_PASSWORD" if local else "LIVE_ADMIN_PASSWORD"
    file = ROOT / ".dev.vars"
    if not file.exists():
        return None
    for line in file.read_text(encoding="utf-8").splitlines():
        if line.startswith(name + "="):
            return line[len(name) + 1:].strip('"')
    return None


def call(base, path, method="GET", headers=None, body=None):
    req = urllib.request.Request(base + path, data=body, method=method, headers={"origin": base, "user-agent": "stine-jeans-cutouts", **(headers or {})})
    try:
        with urllib.request.urlopen(req, timeout=120) as res:
            return res.status, res.headers, res.read()
    except urllib.error.HTTPError as err:
        return err.code, err.headers, err.read()


def login(base, secret):
    status, headers, body = call(base, "/api/admin/login", "POST", {"content-type": "application/json"}, json.dumps({"password": secret}).encode())
    if status != 200:
        raise SystemExit(f"Login failed: {body.decode(errors='replace')[:200]}")
    return headers["set-cookie"].split(";")[0]


def multipart(fields, name, filename, mime, data):
    boundary = uuid.uuid4().hex
    parts = []
    for key, value in fields.items():
        parts.append(f'--{boundary}\r\ncontent-disposition: form-data; name="{key}"\r\n\r\n{value}\r\n'.encode())
    parts.append(f'--{boundary}\r\ncontent-disposition: form-data; name="{name}"; filename="{filename}"\r\ncontent-type: {mime}\r\n\r\n'.encode())
    parts.append(data)
    parts.append(f"\r\n--{boundary}--\r\n".encode())
    return b"".join(parts), f"multipart/form-data; boundary={boundary}"


def edge(mask, rows):
    lefts, rights = [], []
    for row in mask[rows[0]:rows[1]]:
        cols = np.flatnonzero(row)
        if cols.size:
            lefts.append(cols[0])
            rights.append(cols[-1])
    if not lefts:
        return 0, mask.shape[1] - 1
    return float(np.median(lefts)), float(np.median(rights))


def cut_out(sessions, raw):
    photo = ImageOps.exif_transpose(Image.open(io.BytesIO(raw))).convert("RGB")
    masks = [np.asarray(remove(photo, session=s, only_mask=True, post_process_mask=True).convert("L")) for s in sessions]
    alpha = np.maximum.reduce(masks)
    solid = alpha > 110
    labels, count = ndimage.label(solid)
    if not count:
        return None
    sizes = ndimage.sum(solid, labels, range(1, count + 1))
    body = labels == int(np.argmax(sizes)) + 1
    if len(sessions) > 1:
        body = ndimage.binary_fill_holes(ndimage.binary_closing(body, iterations=max(2, photo.width // 90)))
        alpha = np.where(body, np.maximum(alpha, 235), alpha)
    keep = ndimage.binary_dilation(body, iterations=3)
    rgba = np.dstack([np.asarray(photo), np.where(keep, alpha, 0).astype(np.uint8)])
    solid = rgba[:, :, 3] > 110
    ys, xs = np.flatnonzero(solid.any(axis=1)), np.flatnonzero(solid.any(axis=0))
    rgba, solid = rgba[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1], solid[ys[0]:ys[-1] + 1, xs[0]:xs[-1] + 1]
    height, width = solid.shape
    left, right = edge(solid, (int(height * 0.03), max(int(height * 0.08), int(height * 0.03) + 1)))
    centre = (left + right) / 2
    half = max(centre, width - centre)
    canvas = Image.new("RGBA", (int(round(half * 2)), height), (0, 0, 0, 0))
    canvas.paste(Image.fromarray(rgba, "RGBA"), (int(round(half - centre)), 0))
    waist = (right - left) / canvas.width
    if canvas.height > MAX_HEIGHT:
        canvas = canvas.resize((max(1, round(canvas.width * MAX_HEIGHT / canvas.height)), MAX_HEIGHT), Image.LANCZOS)
    for quality in (86, 78, 68, 56):
        out = io.BytesIO()
        canvas.save(out, "WEBP", quality=quality, method=6)
        if out.tell() <= MAX_BYTES:
            break
    return out.getvalue(), canvas.width, canvas.height, round(waist, 3)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://localhost:8787")
    parser.add_argument("--model", default="isnet-general-use")
    parser.add_argument("--clear", action="store_true")
    parser.add_argument("--only", default="")
    parser.add_argument("--redo", action="store_true")
    parser.add_argument("--save", default="")
    args = parser.parse_args()
    base = args.url.rstrip("/")
    local = base.startswith(("http://localhost", "http://127.0.0.1"))
    secret = password(local)
    if not secret:
        raise SystemExit("Admin password not found in the environment or .dev.vars")
    auth = {"cookie": login(base, secret)}
    products = json.loads(call(base, "/api/admin/products", headers=auth)[2])
    sessions = [] if args.clear else [new_session(name) for name in args.model.split("+")]
    done = 0
    for product in products:
        if args.only and product["slug"] != args.only:
            continue
        if not product["images"]:
            continue
        cover = product["images"][0]
        if args.clear:
            status = call(base, f"/api/admin/images/{cover['id']}/cutout", "DELETE", auth)[0]
            print(f"{product['slug']}: {'cut-out removed' if status == 200 else 'could not remove the cut-out'}")
            continue
        if cover.get("cut") and not args.redo:
            print(f"{product['slug']}: already has a cut-out")
            continue
        status, _, raw = call(base, f"/img/{cover['id']}")
        if status != 200:
            print(f"{product['slug']}: photo not found")
            continue
        result = cut_out(sessions, raw)
        if not result:
            print(f"{product['slug']}: nothing found in the photo")
            continue
        data, width, height, waist = result
        if args.save:
            Path(args.save).mkdir(parents=True, exist_ok=True)
            (Path(args.save) / f"{product['slug']}.webp").write_bytes(data)
        body, kind = multipart({"width": width, "height": height, "waist": waist}, "cutout", "cut.webp", "image/webp", data)
        status, _, answer = call(base, f"/api/admin/images/{cover['id']}/cutout", "PUT", {**auth, "content-type": kind}, body)
        if status != 200:
            print(f"{product['slug']}: upload failed, {answer.decode(errors='replace')[:160]}")
            continue
        done += 1
        print(f"{product['slug']}: {width}x{height}, waist {waist}, {len(data) // 1024} KB")
    print(f"{done} cut-out(s) saved to {base}")


if __name__ == "__main__":
    sys.exit(main())
