"""Story 1080x1920, 15 s:
  0–4 s     logo girando em tela cheia
  4–5,5 s   transição
  5,5–9,5 s "RUAH EM MISSÃO" centralizado com o logo pequeno girando embaixo
  9,5–11 s  transição
  11–15 s   as três imagens animadas, uma embaixo da outra

Uso: python3 sequencia.py LOGO.mp4 [--still t]  → out/story-ruah-em-missao.mp4
"""
import sys, math, subprocess
import numpy as np
from PIL import Image
import story as S
import missao as M
from style import hexc

W, H, FPS = S.W, S.H, S.FPS
TAKE, D = 4.0, 1.5
T1 = TAKE; T2 = T1 + D + TAKE; T3 = T2 + D + TAKE     # fim dos trechos puros
TOTAL = T3

# bloco de texto: limites e posição do logo pequeno embaixo
ys = np.where(M.TM.max(axis=1) > 0.05)[0]
TXT_TOP, TXT_BOT = ys.min(), ys.max()
LOGO_D = 230
SHIFT = 0                                              # texto fica exatamente no centro
TM = np.roll(M.TM, SHIFT, 0)
LCY = TXT_BOT + 90 + LOGO_D // 2                      # logo pequeno logo abaixo do texto

from style import gradmap
ALPHA = "/tmp/claude-0/-home-user-teste-claude/bff4c6ef-b0fc-548b-b713-19119e054551/scratchpad/logo/logo-alpha.webm"
if "--alpha" in sys.argv: ALPHA = sys.argv[sys.argv.index("--alpha") + 1]

class AlphaReader:
    """logo-giro-transparente.webm (mesma renderização do logo, com canal alfa)"""
    def __init__(self, path, start=0.0):
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-c:v", "libvpx-vp9", "-stream_loop", "-1", "-ss", f"{start}",
                                   "-i", path, "-vf", f"fps={FPS}", "-f", "rawvideo", "-pix_fmt", "rgba", "-"], stdout=subprocess.PIPE)
    def read(self):
        return np.frombuffer(self.p.stdout.read(1920 * 1080 * 4), np.uint8).reshape(1080, 1920, 4).astype(np.float32) / 255
    def close(self): self.p.kill()

def small_logo(f):
    side = 740
    c = f[540 - side // 2:540 + side // 2, 960 - side // 2:960 + side // 2]
    c = np.asarray(Image.fromarray((c * 255).astype(np.uint8), "RGBA").resize((LOGO_D, LOGO_D), Image.LANCZOS)).astype(np.float32) / 255
    rgb, a = c[..., :3], c[..., 3:]
    return gradmap(rgb) * 0.88, a

def text_frame(t, k, logo_src):
    tp = 2 * math.pi * t / M.T
    img = S.BG.copy()
    for col, cx, cy, rr, amp, f, p, a in M.BLOBS:
        bx = (cx + amp * math.sin(f * tp + p)) * W; by = (cy + amp * 0.8 * math.cos(f * tp + p * 1.3)) * H
        g = np.exp(-(((S.xx - bx) ** 2 + (S.yy - by) ** 2) / (2 * (rr * W) ** 2)))[..., None]
        img = 1 - (1 - img) * (1 - a * g * hexc(col))
    # logo pequeno girando
    lg, la = small_logo(logo_src)
    y0 = LCY - LOGO_D // 2; x0 = (W - LOGO_D) // 2
    reg = img[y0:y0 + LOGO_D, x0:x0 + LOGO_D]
    img[y0:y0 + LOGO_D, x0:x0 + LOGO_D] = lg * la + reg * (1 - la)
    m = TM
    split = 0
    for gt in (6.6, 8.4):                               # dois glitches discretos
        if gt <= t < gt + 0.2:
            rng = np.random.default_rng(int(gt * 10))
            yy0 = int(rng.uniform(TXT_TOP + SHIFT, TXT_BOT + SHIFT - 100)); hh = int(rng.uniform(40, 120))
            m = m.copy(); m[yy0:yy0 + hh] = np.roll(m[yy0:yy0 + hh], int(rng.choice([-1, 1]) * rng.uniform(14, 30)), 1); split = 6
    fl = 1 + 0.06 * math.sin(3 * tp) + 0.03 * math.sin(11 * tp)
    g1 = S.gblur(m, 8, 2)[..., None]; g2 = S.gblur(m, 30, 4)[..., None]
    img = img + g2 * 0.35 * fl * hexc("#ff7ad9") + g1 * 0.25 * fl * hexc("#ffd6f2")
    Mm = np.repeat(m[..., None], 3, 2)
    if split:
        Mm[..., 0] = np.roll(Mm[..., 0], split, 1); Mm[..., 2] = np.roll(Mm[..., 2], -split, 1)
    img = img * (1 - Mm) + Mm * hexc("#fff8ff")
    return S.finish(img, k)

def render(t, k, logo, la):
    if t < T1:
        return S.logo_frame(logo, k)
    if t < T1 + D:
        return S.transition(S.logo_frame(logo, k), text_frame(t, k, la), (t - T1) / D, k)
    if t < T2:
        return text_frame(t, k, la)
    if t < T2 + D:
        return S.transition(text_frame(t, k, la), S.trip_frame(t - T2, k), (t - T2) / D, k)
    return S.trip_frame(t - T2, k)

if __name__ == "__main__":
    rb = S.Reader(sys.argv[1], 0.0); ra = AlphaReader(ALPHA, 0.0)
    if "--still" in sys.argv:
        for t in map(float, sys.argv[sys.argv.index("--still") + 1].split(",")):
            S.to_im(render(t, 0, S.Reader(sys.argv[1], t).read(), AlphaReader(ALPHA, t).read())).save(f"out/seq_{t:.1f}.png")
        sys.exit()
    N = int(round(TOTAL * FPS))
    enc = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}",
                            "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "27",
                            "-pix_fmt", "yuv420p", "-movflags", "+faststart", "out/story-ruah-em-missao.mp4"], stdin=subprocess.PIPE)
    for k in range(N):
        t = (k + 0.5) / FPS
        logo = rb.read() if t < T2 + D else None
        la = ra.read() if t < T2 + D else None
        enc.stdin.write((np.clip(render(t, k, logo, la), 0, 1) * 255 + 0.5).astype(np.uint8).tobytes())
        if k % 90 == 0: print(f"{k}/{N}", flush=True)
    enc.stdin.close(); enc.wait(); rb.close(); ra.close()
