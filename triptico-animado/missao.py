"""Story 1080x1920, 15 s: "RUAH EM MISSÃO" na tipografia do pôster
(grotesca branca, letras pixeladas com arabescos, brilho, granulação) sobre o
gradiente azul-violeta → magenta com luzes difusas que se movem.

Uso: python3 missao.py [--still t]  → out/story-ruah-em-missao.mp4
"""
import sys, math, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from style import pixelate, spiral, hexc, FONT
from story import W, H, FPS, BG, finish, gblur, to_im, to_np, yy, xx

T = 15.0; N = int(T * FPS)
SW = 22

def build_line(text, size, glitch, deco=None, track=-4, stretch=1.1):
    font = ImageFont.truetype(FONT, size)
    bbs = [font.getbbox(c) for c in text]
    asc = min(bb[1] for bb in bbs)
    left, pad = 170, 140
    cw = left + sum(bb[2] - bb[0] for bb in bbs) + track * (len(text) - 1) + 200
    ch = int(size * 1.6) + 2 * pad
    clean = Image.new("L", (cw, ch)); gl = Image.new("L", (cw, ch))
    dc, dg = ImageDraw.Draw(clean), ImageDraw.Draw(gl)
    x = left; boxes = []
    for i, (c, bb) in enumerate(zip(text, bbs)):
        (dg if i in glitch else dc).text((x - bb[0], pad - asc), c, font=font, fill=255)
        boxes.append((x, pad + bb[1] - asc, x + bb[2] - bb[0], pad + bb[3] - asc))
        x += bb[2] - bb[0] + track
    if deco: deco(dg, boxes)
    g = pixelate(np.asarray(gl).astype(np.float32) / 255)
    m = np.maximum(np.asarray(clean).astype(np.float32)[:g.shape[0], :g.shape[1]] / 255, g)
    ys, xs = np.where(m > 0.05)
    m = m[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    im = to_im(m).resize((int(m.shape[1] * stretch), m.shape[0]), Image.LANCZOS)
    return to_np(im)

def deco_ruah(d, b):
    capH = b[0][3] - b[0][1]
    rx0, ry0 = b[0][0], b[0][1]; r = capH * 0.27
    spiral(d, rx0 + 14 - r, ry0 + r * 0.95, r, 1.6, SW, start=0.0, direction=-1)
    ax0, ay0, ax1, ay1 = b[2]; r2 = capH * 0.2
    spiral(d, (ax0 + ax1) / 2 + r2 - 6, ay0 + capH * 0.30, r2, 1.5, SW, start=math.pi, direction=1)

def deco_em(d, b):
    mx0, my0, mx1, my1 = b[1]; capH = my1 - my0
    tail = [(mx1 - 20 + 50 * u, my1 - 10 + 40 * math.sin(math.pi * u * 0.9)) for u in np.linspace(0, 1, 30)]
    d.line(tail, fill=255, width=SW, joint="curve")
    spiral(d, mx1 + 30 + 30, my1 + 6, 30, 1.3, SW, start=math.pi, direction=-1)

def deco_missao(d, b):
    # cauda que sai da base do Ã e volta em gancho
    ax0, ay0, ax1, ay1 = b[4]
    tail = [(ax1 - 18 + 46 * u, ay1 - 10 + 36 * math.sin(math.pi * u * 0.9)) for u in np.linspace(0, 1, 30)]
    d.line(tail, fill=255, width=SW - 2, joint="curve")

FS = 300                                   # mesmo tamanho de fonte para todas as linhas
L1 = build_line("RUAH", FS, {0, 2})
L2 = build_line("EM", FS, {1})
L3 = build_line("MISSÃO", FS, {2, 4})

# monta o bloco centralizado, todas as linhas na mesma largura útil
MAXW = 960
lines = []
sc = min(1.0, MAXW / max(L.shape[1] for L in (L1, L2, L3)))   # uma escala só, igual para as três
for L in (L1, L2, L3):
    lines.append(to_np(to_im(L).resize((int(L.shape[1] * sc), int(L.shape[0] * sc)), Image.LANCZOS)))
CAP = lines[0].shape[0]                    # altura das maiúsculas (RUAH não tem acento)
LEAD = int(CAP * 1.36)                     # distância fixa entre as bases das linhas
bh = CAP + LEAD * 2
TM = np.zeros((H, W), np.float32)
base = (H - bh) // 2 + CAP                 # bloco exatamente no centro
for l in lines:
    h_, w_ = l.shape
    x = (W - w_) // 2                      # centralizado
    y = base - h_                          # alinha pela base: o til sobe sem empurrar a linha
    TM[y:y + h_, x:x + w_] = np.maximum(TM[y:y + h_, x:x + w_], l[:, :W - x])
    base += LEAD
TM = gblur(TM, 0.8, 1)

BLOBS = [("#ff2a8a", 0.30, 0.78, 0.30, 0.10, 1, 0.0, 0.55),
         ("#3a2bff", 0.75, 0.30, 0.28, 0.12, 1, 2.0, 0.55),
         ("#ffb08a", 0.60, 0.62, 0.22, 0.15, 2, 4.0, 0.25)]

def frame(t, k):
    tp = 2 * math.pi * t / T
    img = BG.copy()
    for col, cx, cy, rr, amp, f, p, a in BLOBS:
        bx = (cx + amp * math.sin(f * tp + p)) * W; by = (cy + amp * 0.8 * math.cos(f * tp + p * 1.3)) * H
        g = np.exp(-(((xx - bx) ** 2 + (yy - by) ** 2) / (2 * (rr * W) ** 2)))[..., None]
        img = 1 - (1 - img) * (1 - a * g * hexc(col))
    # texto: zoom lento, entrada/saída pixelada, glitches pontuais
    sc = 1 + 0.03 * (t / T)
    tm = to_im(TM).resize((int(W * sc), int(H * sc)), Image.BILINEAR)
    ox, oy = (tm.width - W) // 2, (tm.height - H) // 2
    tm = tm.crop((ox, oy, ox + W, oy + H))
    fade = min(1.0, t / 1.2, (T - t) / 1.2)
    e = max(0.0, fade) ** 0.7
    cell = int(round(1 + 40 * (1 - e) ** 2))
    if cell > 1:
        tm = tm.resize((W // cell, H // cell), Image.BOX).resize((W, H), Image.NEAREST)
    m = to_np(tm) * min(1.0, fade * 1.6)
    split = 0
    for gt in (3.4, 6.9, 9.6, 12.1):
        if gt <= t < gt + 0.2:
            rng = np.random.default_rng(int(gt * 10))
            y0 = int(rng.uniform(0.3, 0.65) * H); hh = int(rng.uniform(40, 140)); dx = int(rng.choice([-1, 1]) * rng.uniform(14, 34))
            m = m.copy(); m[y0:y0 + hh] = np.roll(m[y0:y0 + hh], dx, 1); split = 6
    fl = 1 + 0.06 * math.sin(3 * tp) + 0.03 * math.sin(11 * tp)
    g1 = gblur(m, 8, 2)[..., None]; g2 = gblur(m, 30, 4)[..., None]
    img = img + g2 * 0.35 * fl * hexc("#ff7ad9") + g1 * 0.25 * fl * hexc("#ffd6f2")
    M = np.repeat(m[..., None], 3, 2)
    if split:
        M[..., 0] = np.roll(M[..., 0], split, 1); M[..., 2] = np.roll(M[..., 2], -split, 1)
    img = img * (1 - M) + M * hexc("#fff8ff")
    return finish(img, k)

if __name__ == "__main__":
    if "--still" in sys.argv:
        t = float(sys.argv[sys.argv.index("--still") + 1])
        to_im(frame(t, 0)).save(f"out/missao_{t:.1f}.png"); sys.exit()
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                            "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "27",
                            "-pix_fmt", "yuv420p", "-movflags", "+faststart", "out/story-ruah-em-missao.mp4"], stdin=subprocess.PIPE)
    for k in range(N):
        enc.stdin.write((np.clip(frame(k / FPS, k), 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
        if k % 90 == 0: print(f"{k}/{N}", flush=True)
    enc.stdin.close(); enc.wait()
