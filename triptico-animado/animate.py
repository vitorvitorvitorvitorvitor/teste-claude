"""Anima de forma sutil o tríptico (Pentecostes · Pomba · Imaculado Coração).

Loop perfeito de T segundos: toda função de tempo usa múltiplos inteiros de 2π/T.
Uso: python3 animate.py [--still t] ; gera out/triptico-animado.mp4
"""
import sys, subprocess, math
import numpy as np
from PIL import Image, ImageFilter

SRC = "triptico.jpg"
W, H = 1920, 1080
FPS, T = 30, 10.0
N = int(FPS * T)

base_img = Image.open(SRC).convert("RGB")
s = W / base_img.width
base_img = base_img.resize((W, H), Image.LANCZOS)
BASE = np.asarray(base_img).astype(np.float32) / 255.0

def S(v): return int(round(v * s))
# painéis (coordenadas na imagem original 2576x1448, com 2px de margem interna)
PANELS = {
    "L": (S(133), S(238), S(858), S(1207)),
    "M": (S(930), S(250), S(1646), S(1205)),
    "R": (S(1717), S(238), S(2441), S(1207)),
}

def ph(k, t, p=0.0):  # fase periódica
    return math.sin(2 * math.pi * k * t / T + p)

def blur(a, r):
    if a.ndim == 2:
        im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
        return np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r))).astype(np.float32) / 255

def sample(img, yy, xx):
    """amostragem bilinear com borda replicada"""
    h, w = img.shape[:2]
    xx = np.clip(xx, 0, w - 1.001); yy = np.clip(yy, 0, h - 1.001)
    x0 = np.floor(xx).astype(np.int32); y0 = np.floor(yy).astype(np.int32)
    fx = (xx - x0)[..., None]; fy = (yy - y0)[..., None]
    a = img[y0, x0]; b = img[y0, x0 + 1]; c = img[y0 + 1, x0]; d = img[y0 + 1, x0 + 1]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy

def zoom(img, t, amp, k=1, p=0.0, cx=0.5, cy=0.5):
    """respiração lenta de câmera (escala ~1+amp)"""
    h, w = img.shape[:2]
    sc = 1 + amp * (0.5 + 0.5 * ph(k, t, p))
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return sample(img, (yy - cy * h) / sc + cy * h, (xx - cx * w) / sc + cx * w)

def crop(key):
    x0, y0, x1, y1 = PANELS[key]
    return BASE[y0:y1, x0:x1].copy()

def local_moves(xx, yy, parts, tp):
    """movimentos individuais: cada parte (cabeça/mão) gira em torno de um pivô e desliza um pouco.
    parts: (cx, cy, raio, pivô_dy, ângulo, ax, ay, k, fase) em coordenadas do painel"""
    dx = np.zeros_like(xx); dy = np.zeros_like(yy)
    for cx, cy, rr, pdy, angA, ax, ay, k, p in parts:
        w = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (2 * rr ** 2)))
        a = angA * math.sin(k * tp + p)
        px, py = xx - cx, yy - (cy + pdy)
        rx = math.cos(a) * px - math.sin(a) * py - px
        ry = math.sin(a) * px + math.cos(a) * py - py
        dx += (rx + ax * math.sin(k * tp + p + 0.7)) * w
        dy += (ry + ay * math.sin(k * tp + p + 1.9)) * w
    return dx, dy

# ---------------- painel esquerdo: línguas de fogo ----------------
L = crop("L"); hL, wL = L.shape[:2]
r, g, b = L[..., 0], L[..., 1], L[..., 2]
yyL, xxL = np.mgrid[0:hL, 0:wL].astype(np.float32)
flame = ((r > 0.55) & (r - b > 0.18) & (yyL < hL * 0.42)).astype(np.float32)
flame = np.clip(blur(blur(flame, 3) * 3, 6) * 1.6, 0, 1)            # zona de fogo suave
flame_core = np.clip(blur(((r > 0.8) & (yyL < hL * 0.42)).astype(np.float32), 4) * 2, 0, 1)
# luz quente que as chamas lançam nos rostos
OXL, OYL = PANELS["L"][0], PANELS["L"][1]
_hl = [(106, 482), (168, 490), (244, 518), (320, 488), (451, 480), (528, 490), (614, 500)]
_rng = np.random.default_rng(3)
APOSTLES = [(x - OXL, y - OYL, 40, 55, _rng.uniform(0.03, 0.05) * _rng.choice([-1, 1]),
             _rng.uniform(1.5, 3), _rng.uniform(1, 2), int(_rng.integers(1, 3)), _rng.uniform(0, 6.28))
            for x, y in _hl]
APOSTLES += [(x - OXL, y - OYL, 30, 25, 0.06, 2.5, 3.0, k, p) for x, y, k, p in
             [(542, 612, 2, 0.4), (566, 672, 1, 2.0), (245, 762, 1, 3.5), (298, 742, 1, 1.1)]]
faces_light = np.clip((yyL - hL * 0.32) / (hL * 0.25), 0, 1) * np.clip(1 - (yyL - hL * 0.55) / (hL * 0.35), 0, 1)

def panel_L(t):
    tp = 2 * math.pi * t / T
    # tremulação: ondas que sobem, deslocamento horizontal + vertical
    dx = (1.6 * np.sin(yyL * 0.09 + tp * 9 + xxL * 0.02)
          + 0.8 * np.sin(yyL * 0.21 - tp * 14 + xxL * 0.05)) * flame
    dy = (1.3 * np.sin(yyL * 0.06 + tp * 11 + xxL * 0.031) + 0.9) * flame
    dx, dy = dx * 1.8, dy * 1.6
    # apóstolos oscilam devagar (cabeças mais que corpos), cada um na sua fase
    body = np.clip((hL - yyL) / (hL * 0.6), 0, 1) ** 1.5 * (1 - flame)
    sway = (3.2 * np.sin(tp + xxL * 0.011) + 1.2 * np.sin(2 * tp + xxL * 0.023 + 1.0)) * body
    lift = 1.6 * np.sin(tp + 1.2 + xxL * 0.009) * body
    # chamas pairando para cima e para baixo
    hover = (2.5 * np.sin(2 * tp + xxL * 0.03)) * flame
    mx, my = local_moves(xxL, yyL, APOSTLES, tp)
    img = sample(L, yyL + dy + lift + hover + my, xxL + dx + sway + mx)
    # brilho individual de cada chama (ruído suave em x)
    flick = (0.07 * np.sin(xxL * 0.045 + tp * 7) + 0.05 * np.sin(xxL * 0.11 - tp * 13 + 1.3)
             + 0.03 * np.sin(tp * 23 + xxL * 0.02))
    img = img * (1 + flick[..., None] * flame_core[..., None] * 1.4)
    # luz tremulante sobre os apóstolos
    glow = 0.022 * ph(7, t) + 0.014 * ph(17, t, 0.7) + 0.008 * ph(29, t, 2.1)
    img = img * (1 + glow * faces_light[..., None] * np.array([1.0, 0.85, 0.6]))
    return zoom(img, t, 0.025, 1, -math.pi / 2, 0.5, 0.35)

# ---------------- painel central: pomba ----------------
M = crop("M"); hM, wM = M.shape[:2]
yyM, xxM = np.mgrid[0:hM, 0:wM].astype(np.float32)
lum = M.mean(axis=2)
bird_glow = blur(M * (lum[..., None] > 0.25), 28)
# brasas
rng = np.random.default_rng(7)
EMB = [dict(x=rng.uniform(0.25, 0.75) * wM, y0=rng.uniform(0, 1), sp=int(rng.integers(1, 3)),
            sway=rng.uniform(4, 14), r=rng.uniform(1.0, 2.2), a=rng.uniform(0.25, 0.6),
            p=rng.uniform(0, 6.28)) for _ in range(22)]

def panel_M(t):
    tp = 2 * math.pi * t / T
    by = 16 * math.sin(tp)               # sobe e desce
    bx = 8 * math.sin(tp + 0.9)
    rot = 0.03 * math.sin(tp + 0.4)    # leve inclinação (rad)
    cx, cy = wM * 0.5, hM * 0.5
    X = xxM - cx - bx; Y = yyM - cy - by
    sx = math.cos(rot) * X + math.sin(rot) * Y + cx
    sy = -math.sin(rot) * X + math.cos(rot) * Y + cy
    # bater de asas: gira as asas (acima do corpo) em torno do corpo
    bxc, byc = wM * 0.36, hM * 0.39
    vx, vy = sx - bxc, sy - byc
    dist = np.hypot(vx, vy)
    wing = np.clip(-vy / 40, 0, 1) * np.clip(dist / 120, 0, 1) * np.exp(-(dist / 380) ** 2)
    th = 0.09 * math.sin(4 * tp) * wing
    sx, sy = bxc + np.cos(th) * vx - np.sin(th) * vy, byc + np.sin(th) * vx + np.cos(th) * vy
    img = sample(M, sy, sx)   # fundo escuro uniforme: deslocar o quadro todo é invisível nas bordas
    # brilho quente que respira
    gshift = sample(bird_glow, sy, sx)
    img = img + gshift * (0.35 + 0.2 * ph(2, t, 1.0)) * np.array([1.0, 0.55, 0.3])
    # brasas subindo
    out = img.copy()
    for e in EMB:
        prog = (e["y0"] - e["sp"] * t / T) % 1.0
        ey = prog * hM
        ex = e["x"] + e["sway"] * math.sin(tp * 2 + e["p"])
        fade = math.sin(math.pi * prog) * e["a"] * (0.7 + 0.3 * math.sin(tp * 5 + e["p"]))
        d2 = ((xxM - ex) ** 2 + (yyM - ey) ** 2) / (e["r"] ** 2 * 2)
        y0, y1 = int(max(ey - 12, 0)), int(min(ey + 12, hM)); x0, x1 = int(max(ex - 12, 0)), int(min(ex + 12, wM))
        if y1 <= y0 or x1 <= x0: continue
        spot = np.exp(-d2[y0:y1, x0:x1])[..., None] * fade
        out[y0:y1, x0:x1] += spot * np.array([1.0, 0.6, 0.3])
    return out

# ---------------- painel direito: Imaculado Coração ----------------
R = crop("R"); hR, wR = R.shape[:2]
yyR, xxR = np.mgrid[0:hR, 0:wR].astype(np.float32)
hcx, hcy = S(2087) - PANELS["R"][0], S(505) - PANELS["R"][1]      # centro do halo
heart_x, heart_y = S(2085) - PANELS["R"][0], S(690) - PANELS["R"][1]
ang = np.arctan2(yyR - hcy, xxR - hcx)
rad = np.hypot(yyR - hcy, xxR - hcx)
lumR = R.mean(axis=2)
halo_zone = np.clip(1 - np.abs(rad - S(300)) / S(220), 0, 1) * np.clip((lumR - 0.45) * 3, 0, 1)
ring = np.clip(1 - np.abs(rad - S(205)) / S(18), 0, 1)
hr = np.hypot(yyR - heart_y, xxR - heart_x)
heart = np.clip(1 - hr / S(95), 0, 1)
heart_flame = heart * np.clip((heart_y - yyR + S(20)) / S(60), 0, 1)

OXR, OYR = PANELS["R"][0], PANELS["R"][1]
MARY = [(1553 - OXR, 345 - OYR, 75, 120, 0.035, 2.0, 1.5, 1, 0.3),      # cabeça inclina
        (1545 - OXR, 625 - OYR, 45, 20, 0.03, 1.5, 2.5, 2, 1.0),        # mãos sobre o coração
        (1470 - OXR, 655 - OYR, 40, 20, 0.04, 2.0, 2.0, 2, 1.6),
        (1640 - OXR, 660 - OYR, 40, 20, -0.04, 2.0, 2.0, 2, 0.8)]

def panel_R(t):
    tp = 2 * math.pi * t / T
    # chamas do coração tremulando
    dx = 1.2 * np.sin(yyR * 0.12 + tp * 12) * heart_flame
    dy = (0.9 * np.sin(yyR * 0.08 + tp * 15 + xxR * 0.05) + 0.5) * heart_flame
    breath = np.exp(-(((xxR - heart_x) / S(330)) ** 2 + ((yyR - heart_y - S(60)) / S(300)) ** 2))
    dy = dy - 4.0 * (0.5 + 0.5 * math.sin(2 * tp)) * breath
    head = np.exp(-(((xxR - hcx) / S(160)) ** 2 + ((yyR - hcy - S(40)) / S(200)) ** 2))
    dx = dx + 3.0 * math.sin(tp + 0.6) * head
    dy = dy + 1.5 * math.sin(tp + 2.0) * head
    mx, my = local_moves(xxR, yyR, MARY, tp)
    img = sample(R, yyR + dy + my, xxR + dx + mx)
    # raios do halo que giram e respiram devagar
    rays = 0.045 * np.sin(ang * 14 + tp) + 0.03 * np.sin(ang * 23 - tp * 2 + 0.8)
    img = img * (1 + (rays + 0.03 * ph(2, t)) [..., None] * halo_zone[..., None])
    # brilho dourado no anel e no coração
    img = img + (0.05 + 0.04 * ph(2, t, 0.5)) * ring[..., None] * np.array([1.0, 0.8, 0.5])
    img = img * (1 + (0.06 + 0.05 * ph(3, t) + 0.02 * ph(11, t)) * heart[..., None] * np.array([1.0, 0.7, 0.5]))
    return zoom(img, t, 0.028, 1, math.pi / 2, 0.5, 0.3)

def frame(t):
    out = BASE.copy()
    for key, fn in (("L", panel_L), ("M", panel_M), ("R", panel_R)):
        x0, y0, x1, y1 = PANELS[key]
        out[y0:y1, x0:x1] = fn(t)
    return (np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8)

if __name__ == "__main__":
    if "--still" in sys.argv:
        t = float(sys.argv[sys.argv.index("--still") + 1])
        Image.fromarray(frame(t)).save(f"out/still_{t:.1f}.png"); sys.exit()
    p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24",
                          "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "slow",
                          "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart",
                          "out/triptico-animado.mp4"], stdin=subprocess.PIPE)
    for i in range(N):
        p.stdin.write(frame(i / FPS).tobytes())
        if i % 30 == 0: print(f"{i}/{N}", flush=True)
    p.stdin.close(); p.wait()
