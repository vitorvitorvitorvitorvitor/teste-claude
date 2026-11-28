# Poster-style finishing for the spinning logo ("neon" look):
# violet-blue -> magenta gradient background, glow behind the logo, bloom,
# slight chromatic aberration, vignette and heavy animated film grain.
# usage: python3 compose.py IN_DIR OUT_DIR       (IN: transparent RGBA PNG frames, any size 16:9)
import sys, os, glob, cv2, numpy as np

W, H = 1920, 1080
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
u, v = xx / W, yy / H

def hexc(h): h = h.lstrip('#'); return np.array([int(h[i:i + 2], 16) / 255 for i in (4, 2, 0)], np.float32)  # BGR

def blob(cx, cy, rx, ry, col, k):
    d = ((u - cx) / rx) ** 2 + ((v - cy) / ry) ** 2
    return np.exp(-d)[..., None] * hexc(col) * k

def background():
    # diagonal base: deep navy-violet top-left -> electric violet-blue -> hot magenta bottom
    t = np.clip(0.85 * v + 0.2 * (1 - u) * v - 0.05, 0, 1)[..., None]
    stops = [(0.0, '#05031a'), (0.3, '#120870'), (0.58, '#2f18d8'), (0.82, '#9a14d0'), (1.0, '#ff1f9e')]
    bg = np.zeros((H, W, 3), np.float32)
    for (a, ca), (b, cb) in zip(stops, stops[1:]):
        m = ((t >= a) & (t <= b)).astype(np.float32)
        k = np.clip((t - a) / (b - a), 0, 1)
        bg = bg * (1 - m) + m * (hexc(ca) * (1 - k) + hexc(cb) * k)
    bg += blob(0.12, 1.05, 0.45, 0.35, '#ff3fb4', 0.75)     # hot pink haze, bottom-left
    bg += blob(0.05, 1.10, 0.22, 0.16, '#ffd0ef', 0.35)     # near-white hot spot
    bg += blob(0.92, 0.12, 0.30, 0.35, '#2a4bff', 0.45)     # electric blue light, top-right
    bg += blob(0.95, 0.85, 0.25, 0.30, '#ff2a8a', 0.30)
    return cv2.GaussianBlur(bg, (0, 0), 25)

BG = background()
vig = (1 - 0.35 * np.clip(((u - .5) / .75) ** 2 + ((v - .5) / .75) ** 2, 0, 1))[..., None]

# thermal-style gradient map used on the logo (shadow blue -> magenta -> hot pink/red -> peach -> white)
GMAP_STOPS = [(0.0, '#08021f'), (0.24, '#2410a0'), (0.42, '#c21ad0'), (0.58, '#ff2a78'), (0.74, '#ff7a6a'), (0.88, '#ffd0b4'), (1.0, '#ffffff')]
LUT = np.zeros((256, 3), np.float32)
for i in range(256):
    t = i / 255
    for (a, ca), (b, cb) in zip(GMAP_STOPS, GMAP_STOPS[1:]):
        if a <= t <= b: k = (t - a) / (b - a); LUT[i] = hexc(ca) * (1 - k) + hexc(cb) * k; break

def gradient_map(rgb_premul, a):
    straight = rgb_premul / np.maximum(a, 1e-4)
    lum = (0.114 * straight[..., 0] + 0.587 * straight[..., 1] + 0.299 * straight[..., 2])
    lum = np.clip((lum - 0.08) / 0.9, 0, 1) ** 0.9
    mapped = LUT[(lum * 255).astype(np.int32)]
    return (0.88 * mapped + 0.12 * straight) * a

def compose(path, seed):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    a = im[..., 3:4]; rgb = im[..., :3] * a                          # premultiply before resampling
    rgb = cv2.resize(rgb, (W, H), interpolation=cv2.INTER_AREA)
    a = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)[..., None]
    rgb = gradient_map(rgb, a)
    # glow behind the logo, like the lit switch plate in the reference
    halo = cv2.GaussianBlur(a, (0, 0), 30)[..., None] * hexc('#5a3cff') * 0.3 \
         + cv2.GaussianBlur(a, (0, 0), 90)[..., None] * hexc('#3a20ff') * 0.25
    out = (BG + halo) * (1 - a) + rgb
    # bloom from the brightest highlights
    lum = out.max(axis=2, keepdims=True)
    bright = out * np.clip((lum - 0.72) / 0.28, 0, 1)
    out += cv2.GaussianBlur(bright, (0, 0), 5) * 0.45 + cv2.GaussianBlur(bright, (0, 0), 24) * hexc('#ffc8f0') * 0.4
    out = cv2.GaussianBlur(out, (0, 0), 0.6)                         # soft photographic focus
    # chromatic aberration (R out, B in)
    M = lambda s: cv2.getRotationMatrix2D((W / 2, H / 2), 0, s)
    out[..., 2] = cv2.warpAffine(out[..., 2], M(1.0025), (W, H), borderMode=cv2.BORDER_REFLECT)
    out[..., 0] = cv2.warpAffine(out[..., 0], M(0.9975), (W, H), borderMode=cv2.BORDER_REFLECT)
    out *= vig
    # film grain: luminance + a little chroma, slightly clumped, new every frame
    rng = np.random.default_rng(seed)
    g = rng.standard_normal((H, W, 1)).astype(np.float32)
    g = 0.7 * g + 0.3 * cv2.GaussianBlur(g, (0, 0), 1.2)[..., None] * 2.2
    c = rng.standard_normal((H, W, 3)).astype(np.float32)
    out = out + g * 0.075 * (0.35 + out.mean(axis=2, keepdims=True)) + c * 0.02
    return np.clip(out * 255 + 0.5, 0, 255).astype(np.uint8)

if __name__ == '__main__':
    src, dst = sys.argv[1], sys.argv[2]; os.makedirs(dst, exist_ok=True)
    files = sorted(glob.glob(os.path.join(src, '*.png')))
    for i, f in enumerate(files):
        cv2.imwrite(os.path.join(dst, os.path.basename(f)), compose(f, 1000 + i))
        if i % 30 == 0: print('compose', i, len(files), flush=True)
