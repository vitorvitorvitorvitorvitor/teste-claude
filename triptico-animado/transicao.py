"""Junta o tríptico estilizado com o logo girando (logo-giro-estilo-poster.mp4):
~25 s de cada take, transição suave no estilo do pôster (clarão rosa difuso,
pixelado leve, separação RGB e empurrão de zoom), loop perfeito de 50 s.

Uso: python3 transicao.py LOGO.mp4 [--titulo]
"""
import sys, math, subprocess
import numpy as np
from PIL import Image, ImageFilter

W, H, FPS = 1920, 1080, 30
D = 1.6                  # duração da transição (s)
TAKE = 25.0              # tempo visível de cada take
LA = LB = TAKE + D
logo = sys.argv[1]
titulo = "--titulo" in sys.argv
trip = "out/triptico-estilo-ruah.mp4" if titulo else "out/triptico-estilo.mp4"
OUT = "out/ruah-loop-titulo.mp4" if titulo else "out/ruah-loop.mp4"

class Reader:
    def __init__(self, path, start=0.0):
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-stream_loop", "-1", "-ss", f"{start}", "-i", path,
                                   "-vf", f"fps={FPS},scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                                  stdout=subprocess.PIPE)
    def read(self):
        b = self.p.stdout.read(W * H * 3)
        return np.frombuffer(b, np.uint8).reshape(H, W, 3).astype(np.float32) / 255
    def close(self): self.p.kill()

yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def zoom(img, sc):
    if abs(sc - 1) < 1e-4: return img
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    w, h = int(W * sc), int(H * sc)
    im = im.resize((w, h), Image.BILINEAR).crop(((w - W) // 2, (h - H) // 2, (w - W) // 2 + W, (h - H) // 2 + H))
    return np.asarray(im).astype(np.float32) / 255

def pixelate(img, cell):
    if cell < 2: return img
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
    im = im.resize((W // cell, H // cell), Image.BOX).resize((W, H), Image.NEAREST)
    return np.asarray(im).astype(np.float32) / 255

def soft(a, r):
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((W // 8, H // 8), Image.BILINEAR)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r / 8)).resize((W, H), Image.BILINEAR)).astype(np.float32) / 255

PINK = np.array([1.0, 0.45, 0.85], np.float32)

def transition(a, b, p, k):
    """p: 0→1 ao longo da transição"""
    e = p * p * (3 - 2 * p)                      # smoothstep
    peak = math.sin(math.pi * p)                 # 0 → 1 → 0
    a = zoom(a, 1 + 0.06 * e)                    # sai empurrando
    b = zoom(b, 1.06 - 0.06 * e)                 # entra assentando
    m = a * (1 - e) + b * e
    m = pixelate(m, int(round(1 + 13 * peak ** 1.5)))
    # separação RGB horizontal
    sh = int(round(10 * peak))
    if sh:
        m = m.copy(); m[..., 0] = np.roll(m[..., 0], sh, 1); m[..., 2] = np.roll(m[..., 2], -sh, 1)
    # clarão rosa difuso (bloom) e granulação nova por cima
    glow = soft(m, 60)
    m = m + glow * 0.6 * peak + PINK * 0.1 * peak ** 2
    rng = np.random.default_rng(k)
    m = m + rng.normal(0, 0.06 * peak, (H, W, 1)).astype(np.float32)
    return m

N = int(round((LA + LB - 2 * D) * FPS))
nd = int(round(D * FPS))
ra1 = Reader(trip, D); rb = Reader(logo, 0.0); ra2 = None
enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                        "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "30",
                        "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], stdin=subprocess.PIPE)
fa = int(round(LA * FPS)); fb = int(round(LB * FPS))
for k in range(N):
    g = nd + k                                    # quadro na linha do tempo global
    if g < fa - nd:                               # take A
        f = ra1.read()
    elif g < fa:                                  # A → B
        f = transition(ra1.read(), rb.read(), (g - (fa - nd) + 0.5) / nd, k)
    elif g < fa + fb - 2 * nd:                    # take B
        f = rb.read()
    else:                                         # B → A (fecha o loop)
        if ra2 is None: ra2 = Reader(trip, 0.0)
        f = transition(rb.read(), ra2.read(), (g - (fa + fb - 2 * nd) + 0.5) / nd, k)
    enc.stdin.write((np.clip(f, 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
    if k % 150 == 0: print(f"{k}/{N}", flush=True)
enc.stdin.close(); enc.wait()
for r in (ra1, rb, ra2): r and r.close()
