"""Aplica ao tríptico animado a estética do pôster de referência:
gradiente azul-violeta → magenta, mapa de cor (sombras índigo, pele vermelho-quente,
luzes cor de pêssego), brilho difuso, granulação pesada e o título "RUAH"
em grotesca branca com letras pixeladas e arabescos.

Uso: python3 style.py [--titulo] [--still t]
  → out/triptico-estilo.mp4 (sem título) ou out/triptico-estilo-ruah.mp4 (com --titulo)
"""
import sys, math, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import animate as A

W, H, FPS, T, N = A.W, A.H, A.FPS, A.T, A.N
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255

# ---------- mapa de cor ----------
STOPS = [(0.00, "#04021a"), (0.18, "#110a5c"), (0.38, "#2a1ed8"), (0.55, "#6a2bff"),
         (0.70, "#ff2a6a"), (0.84, "#ff9a86"), (1.00, "#fff2e8")]
_pos = np.array([p for p, _ in STOPS]); _col = np.stack([hexc(c) for _, c in STOPS])
LUT = np.stack([np.interp(np.linspace(0, 1, 256), _pos, _col[:, i]) for i in range(3)], 1).astype(np.float32)

def gradmap(img):
    lum = img @ np.array([0.3, 0.55, 0.15], np.float32)
    lum = np.clip(lum * 1.12, 0, 1) ** 0.8
    return LUT[np.clip(lum * 255, 0, 255).astype(np.int32)]

# ---------- fundo em gradiente (substitui o branco) ----------
d = np.clip((yy / H) * 0.75 + (1 - xx / W) * 0.25, 0, 1)
BG = np.empty((H, W, 3), np.float32)
bgst = [(0, "#05031e"), (0.35, "#1b10a8"), (0.62, "#4a2bff"), (0.85, "#d81fd0"), (1, "#ff2a8a")]
for i in range(3):
    BG[..., i] = np.interp(d, [p for p, _ in bgst], [hexc(c)[i] for _, c in bgst])
PMASK = np.zeros((H, W), np.float32)
for x0, y0, x1, y1 in A.PANELS.values(): PMASK[y0:y1, x0:x1] = 1
PMASK = np.asarray(Image.fromarray((PMASK * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(np.float32)[..., None] / 255
# luz magenta vinda de baixo à esquerda e escuro no topo, como no pôster
MAG = np.clip(((yy / H) - 0.45) / 0.55, 0, 1) ** 1.3 * np.clip(1.2 - xx / W * 0.6, 0, 1)
TOPDARK = np.clip(1 - yy / (H * 0.35), 0, 1) ** 2 * 0.45

# ---------- título ----------
FONT = "/usr/share/fonts/opentype/inter/InterDisplay-Bold.otf"
CELL = 9  # tamanho do "pixel" das letras glitch

def pixelate(mask, cell=CELL, thr=0.45):
    h, w = mask.shape
    small = Image.fromarray((mask * 255).astype(np.uint8)).resize((w // cell, h // cell), Image.BOX)
    m = (np.asarray(small) > thr * 255).astype(np.uint8) * 255
    return np.asarray(Image.fromarray(m).resize((w // cell * cell, h // cell * cell), Image.NEAREST)).astype(np.float32) / 255

def spiral(draw, cx, cy, r0, turns, width, start=0.0, direction=1, scale_y=1.0):
    pts = []
    n = int(200 * turns)
    for i in range(n + 1):
        u = i / n
        a = start + direction * 2 * math.pi * turns * u
        r = r0 * (1 - 0.85 * u)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a) * scale_y))
    draw.line(pts, fill=255, width=width, joint="curve")

def build_title():
    size = 300
    font = ImageFont.truetype(FONT, size)
    letters = "RUAH"
    track = -4
    bbs = [font.getbbox(c) for c in letters]
    widths = [bb[2] - bb[0] for bb in bbs]
    left = 150
    cw, ch = left + sum(widths) + track * 3 + 220, 480
    full = Image.new("L", (cw, ch)); dr = ImageDraw.Draw(full)
    glitch = Image.new("L", (cw, ch)); dg = ImageDraw.Draw(glitch)
    x = left; boxes = []; top = 90
    for c, bb, wd in zip(letters, bbs, widths):
        target = dg if c in "RA" else dr
        target.text((x - bb[0], top - bb[1]), c, font=font, fill=255)
        boxes.append((x, top, x + wd, top + (bb[3] - bb[1])))
        x += wd + track
    capH = boxes[0][3] - boxes[0][1]
    sw = 22
    # R: a haste se enrola num caracol para a esquerda (como o C do pôster)
    rx0, ry0 = boxes[0][0], boxes[0][1]
    r = capH * 0.27
    spiral(dg, rx0 + 14 - r, ry0 + r * 0.95, r, 1.6, sw, start=0.0, direction=-1)
    # A: laço que sai do vértice para a direita e se enrola (como o V do pôster)
    ax0, ay0, ax1, ay1 = boxes[2]
    apx = (ax0 + ax1) / 2
    r2 = capH * 0.2
    spiral(dg, apx + r2 - 6, ay0 + capH * 0.30, r2, 1.5, sw, start=math.pi, direction=1)
    # pequena cauda que sai da base do A e volta em gancho
    tail = [(ax1 - 20 + 45 * u, ay1 - 10 + 35 * math.sin(math.pi * u * 0.9)) for u in np.linspace(0, 1, 30)]
    dg.line(tail, fill=255, width=sw - 2, joint="curve")
    f = np.asarray(full).astype(np.float32) / 255
    g = pixelate(np.asarray(glitch).astype(np.float32) / 255)
    f = f[:g.shape[0], :g.shape[1]]
    m = np.maximum(f, g)
    im = Image.fromarray((m * 255).astype(np.uint8))
    im = im.resize((int(im.width * 1.12), im.height), Image.LANCZOS)
    return np.asarray(im).astype(np.float32) / 255

TITLE = build_title()
TS = 0.8  # escala final
_t = Image.fromarray((TITLE * 255).astype(np.uint8))
_t = _t.resize((int(_t.width * TS), int(_t.height * TS)), Image.LANCZOS)
TM = np.zeros((H, W), np.float32)
tx, ty = 20, -25
_ta = np.asarray(_t).astype(np.float32) / 255
_sy, _sx = max(0, -ty), max(0, -tx)
_ta = _ta[_sy:, _sx:]; ty, tx = max(ty, 0), max(tx, 0)
th, tw = min(_ta.shape[0], H - ty), min(_ta.shape[1], W - tx)
TM[ty:ty + th, tx:tx + tw] = _ta[:th, :tw]
TM = np.asarray(Image.fromarray((TM * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))).astype(np.float32) / 255

def gblur(a, r, down=4):
    """blur rápido: reduz, desfoca, amplia"""
    h, w = a.shape[:2]
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    im = im.resize((w // down, h // down), Image.BILINEAR).filter(ImageFilter.GaussianBlur(r / down))
    return np.asarray(im.resize((w, h), Image.BILINEAR)).astype(np.float32) / 255

SHOW_TITLE = "--titulo" in sys.argv  # com --titulo: versão com "RUAH"
if not SHOW_TITLE: TM[:] = 0
TGLOW1 = gblur(TM, 8, 2)[..., None]
TGLOW2 = gblur(TM, 30, 4)[..., None]

def styled(t, i):
    src = A.frame(t).astype(np.float32) / 255
    graded = gradmap(src)
    img = src * 0.15 + graded * 0.85
    img = img * PMASK + BG * (1 - PMASK)
    # luz magenta e topo escuro
    img = 1 - (1 - img) * (1 - 0.45 * MAG[..., None] * hexc("#ff2aa0"))
    img = img * (1 - TOPDARK[..., None])
    # suaviza (foto um pouco desfocada) + bloom
    img = img * 0.55 + gblur(img, 2.5, 1) * 0.45
    lum = img.mean(axis=2, keepdims=True)
    bright = np.clip(lum - 0.5, 0, 1) * img
    img = img + gblur(bright, 22) * 0.9 + gblur(bright, 70, 8) * 0.6
    # título branco com halo rosado e brilho que respira
    fl = 1 + 0.06 * math.sin(2 * math.pi * 3 * t / T) + 0.03 * math.sin(2 * math.pi * 11 * t / T)
    img = img + TGLOW2 * 0.55 * fl * hexc("#ff7ad9") + TGLOW1 * 0.5 * fl * hexc("#ffd6f2")
    img = img * (1 - TM[..., None]) + TM[..., None] * hexc("#fff8ff")
    # granulação pesada (muda a cada quadro)
    rng = np.random.default_rng(1000 + i)
    g = rng.normal(0, 0.075, (H, W, 1)).astype(np.float32) + rng.normal(0, 0.025, (H, W, 3)).astype(np.float32)
    img = img + g * (0.6 + 0.4 * (1 - np.abs(img - 0.5) * 2))
    return (np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)

OUT = "out/triptico-estilo-ruah.mp4" if SHOW_TITLE else "out/triptico-estilo.mp4"

if __name__ == "__main__":
    if "--still" in sys.argv:
        t = float(sys.argv[sys.argv.index("--still") + 1])
        Image.fromarray(styled(t, 0)).save(f"out/estilo_{t:.1f}.png"); sys.exit()
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                          "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow",
                          "-crf", "25", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                          OUT], stdin=subprocess.PIPE)
    for i in range(N):
        p.stdin.write(styled(i / FPS, i).tobytes())
        if i % 30 == 0: print(f"{i}/{N}", flush=True)
    p.stdin.close(); p.wait()
