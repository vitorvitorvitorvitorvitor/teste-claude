"""Versão story (1080x1920, 15 s): tríptico estilizado reorganizado na vertical,
transição no estilo do pôster e o logo girando; fecha em loop.

Uso: python3 story.py LOGO.mp4 [--still t]  → out/story-ruah.mp4
"""
import sys, math, subprocess
import numpy as np
from PIL import Image, ImageFilter
import animate as A
from style import gradmap, hexc

W, H, FPS = 1080, 1920, 30
D, TAKE = 1.6, 7.5
LA = LB = TAKE + D
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def to_im(a): return Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8))
def to_np(im): return np.asarray(im).astype(np.float32) / 255

def gblur(a, r, down=4):
    h, w = a.shape[:2]
    im = to_im(a).resize((w // down, h // down), Image.BILINEAR).filter(ImageFilter.GaussianBlur(r / down))
    return to_np(im.resize((w, h), Image.BILINEAR))

# ---------- layout vertical dos painéis ----------
GAP, MARG = 26, 110
ph_ = (H - 2 * MARG - 2 * GAP) // 3
LAYOUT = {}
for i, key in enumerate("LMR"):          # Pentecostes, pomba, Imaculado Coração
    pw_ = round(ph_ * 0.749)
    LAYOUT[key] = ((W - pw_) // 2, MARG + i * (ph_ + GAP), pw_, ph_)
PMASK = np.zeros((H, W), np.float32)
for x, y, w, h in LAYOUT.values(): PMASK[y:y + h, x:x + w] = 1
PMASK = gblur(PMASK, 2, 1)[..., None]

def vgrad(stops, d):
    out = np.empty(d.shape + (3,), np.float32)
    for i in range(3): out[..., i] = np.interp(d, [p for p, _ in stops], [hexc(c)[i] for _, c in stops])
    return out
BG = vgrad([(0, "#05031e"), (0.35, "#1b10a8"), (0.62, "#4a2bff"), (0.85, "#d81fd0"), (1, "#ff2a8a")],
           np.clip(yy / H * 0.85 + (1 - xx / W) * 0.15, 0, 1))
MAG = np.clip((yy / H - 0.5) / 0.5, 0, 1) ** 1.3 * np.clip(1.2 - xx / W * 0.6, 0, 1)
TOPDARK = np.clip(1 - yy / (H * 0.3), 0, 1) ** 2 * 0.45

def finish(img, k, grain=True):
    img = 1 - (1 - img) * (1 - 0.45 * MAG[..., None] * hexc("#ff2aa0"))
    img = img * (1 - TOPDARK[..., None])
    img = img * 0.55 + gblur(img, 2.5, 1) * 0.45
    lum = img.mean(axis=2, keepdims=True)
    bright = np.clip(lum - 0.5, 0, 1) * img
    img = img + gblur(bright, 22) * 0.9 + gblur(bright, 70, 8) * 0.6
    if grain:
        rng = np.random.default_rng(5000 + k)
        g = rng.normal(0, 0.075, (H, W, 1)).astype(np.float32) + rng.normal(0, 0.025, (H, W, 3)).astype(np.float32)
        img = img + g * (0.6 + 0.4 * (1 - np.abs(img - 0.5) * 2))
    return img

def trip_frame(t, k):
    t = t % A.T
    canvas = np.zeros((H, W, 3), np.float32)
    for key, fn in (("L", A.panel_L), ("M", A.panel_M), ("R", A.panel_R)):
        x, y, w, h = LAYOUT[key]
        canvas[y:y + h, x:x + w] = to_np(to_im(fn(t)).resize((w, h), Image.LANCZOS))
    g = canvas * 0.15 + gradmap(canvas) * 0.85
    img = g * PMASK + BG * (1 - PMASK)
    return finish(img, k)

# ---------- logo: amplia e estende o fundo para a vertical ----------
LS = 1.3
lh = int(1080 * LS); lw = int(1920 * LS)
ly = (H - lh) // 2
FEATH = 260
fm = np.ones((lh, 1), np.float32)
r = np.linspace(0, 1, FEATH, dtype=np.float32); r = r * r * (3 - 2 * r)
fm[:FEATH, 0] = r; fm[-FEATH:, 0] = r[::-1]
def logo_frame(f, k):
    big = to_np(to_im(f).resize((lw, lh), Image.BILINEAR))[:, (lw - W) // 2:(lw - W) // 2 + W]
    topc = big[:40].mean(axis=(0, 1)); botc = big[-40:].mean(axis=(0, 1))
    bg = np.empty((H, W, 3), np.float32)
    up = np.clip(yy[:, :1] / (ly + FEATH), 0, 1)[..., None]
    dn = np.clip((yy[:, :1] - (ly + lh - FEATH)) / (H - ly - lh + FEATH), 0, 1)[..., None]
    bg[:] = hexc("#04021a") * (1 - up) + topc * up
    low = (yy[:, :1] > ly + lh / 2)[..., None]
    bg = np.where(low, botc * (1 - dn) + hexc("#ff3aa8") * dn, bg)
    out = bg.copy()
    m = fm[..., None]
    out[ly:ly + lh] = big * m + bg[ly:ly + lh] * (1 - m)
    rng = np.random.default_rng(9000 + k)
    out = out + rng.normal(0, 0.06, (H, W, 1)).astype(np.float32) * (1 - np.pad(m[..., 0], ((ly, H - ly - lh), (0, 0)))[..., None] * 0.8)
    return out

class Reader:
    def __init__(self, path, start=0.0):
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-stream_loop", "-1", "-ss", f"{start}", "-i", path,
                                   "-vf", f"fps={FPS}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], stdout=subprocess.PIPE)
    def read(self):
        return np.frombuffer(self.p.stdout.read(1920 * 1080 * 3), np.uint8).reshape(1080, 1920, 3).astype(np.float32) / 255
    def close(self): self.p.kill()

# ---------- transição ----------
def zoom(img, sc):
    w, h = int(W * sc), int(H * sc)
    im = to_im(img).resize((w, h), Image.BILINEAR)
    return to_np(im.crop(((w - W) // 2, (h - H) // 2, (w - W) // 2 + W, (h - H) // 2 + H)))
def pixelate(img, cell):
    if cell < 2: return img
    return to_np(to_im(img).resize((W // cell, H // cell), Image.BOX).resize((W, H), Image.NEAREST))
PINK = np.array([1.0, 0.45, 0.85], np.float32)
def transition(a, b, p, k):
    e = p * p * (3 - 2 * p); peak = math.sin(math.pi * p)
    m = zoom(a, 1 + 0.06 * e) * (1 - e) + zoom(b, 1.06 - 0.06 * e) * e
    m = pixelate(m, int(round(1 + 13 * peak ** 1.5)))
    sh = int(round(10 * peak))
    if sh:
        m = m.copy(); m[..., 0] = np.roll(m[..., 0], sh, 1); m[..., 2] = np.roll(m[..., 2], -sh, 1)
    m = m + gblur(m, 60, 8) * 0.6 * peak + PINK * 0.1 * peak ** 2
    return m + np.random.default_rng(k).normal(0, 0.06 * peak, (H, W, 1)).astype(np.float32)

if __name__ == "__main__":
    logo = sys.argv[1]
    if "--still" in sys.argv:
        t = float(sys.argv[sys.argv.index("--still") + 1])
        to_im(trip_frame(t, 0)).save("out/story_trip.png")
        rb = Reader(logo, 2.0); to_im(logo_frame(rb.read(), 0)).save("out/story_logo.png"); rb.close(); sys.exit()
    nd = int(round(D * FPS)); fa = fb = int(round(LA * FPS)); N = fa + fb - 2 * nd
    rb = Reader(logo, 0.0)
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                            "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "27",
                            "-pix_fmt", "yuv420p", "-movflags", "+faststart", "out/story-ruah.mp4"], stdin=subprocess.PIPE)
    for k in range(N):
        g = nd + k
        if g < fa - nd: f = trip_frame(g / FPS, k)
        elif g < fa: f = transition(trip_frame(g / FPS, k), logo_frame(rb.read(), k), (g - (fa - nd) + 0.5) / nd, k)
        elif g < fa + fb - 2 * nd: f = logo_frame(rb.read(), k)
        else:
            ga = g - (fa + fb - 2 * nd)       # tempo do tríptico recomeçando do zero
            f = transition(logo_frame(rb.read(), k), trip_frame(ga / FPS, k), (ga + 0.5) / nd, k)
        enc.stdin.write((np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
        if k % 90 == 0: print(f"{k}/{N}", flush=True)
    enc.stdin.close(); enc.wait(); rb.close()
