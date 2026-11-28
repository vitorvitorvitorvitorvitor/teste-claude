# Traces the logo (logo-original.jpg) into smooth vector contours -> logo-shapes.json
# Coordinates are normalised to the outer circle: centre (0,0), radius 1, y up.
import cv2, numpy as np, json
S = 4
im = cv2.imread('logo-original.jpg', 0).astype(np.float32)
big = cv2.resize(im, None, fx=S, fy=S, interpolation=cv2.INTER_CUBIC)
big = cv2.GaussianBlur(big, (0, 0), 2.2 * S)
mask = (big < 128).astype(np.uint8)
cs, h = cv2.findContours(mask, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
h = h[0]
outer = max(range(len(cs)), key=lambda i: cv2.contourArea(cs[i]))
(cx, cy), r = cv2.minEnclosingCircle(cs[outer])
pts = cs[outer][:, 0, :].astype(float); r = np.hypot(pts[:, 0] - cx, pts[:, 1] - cy).mean()

def smooth(c, win=17, step=2.0):
    c = c[:, 0, :].astype(float)
    # periodic moving average, then resample at even arc length
    k = np.ones(win) / win
    c = np.stack([np.convolve(np.r_[c[-win:, j], c[:, j], c[:win, j]], k, 'same')[win:-win] for j in (0, 1)], 1)
    seg = np.hypot(*np.diff(np.r_[c, c[:1]], axis=0).T); L = np.r_[0, np.cumsum(seg)]
    n = max(24, int(L[-1] / (step * S)))
    t = np.linspace(0, L[-1], n, endpoint=False)
    cc = np.r_[c, c[:1]]
    c = np.stack([np.interp(t, L, cc[:, 0]), np.interp(t, L, cc[:, 1])], 1)
    return [[round((x - cx) / r, 5), round(-(y - cy) / r, 5)] for x, y in c]

def circle(n=256):
    return [[round(np.cos(a), 5), round(np.sin(a), 5)] for a in np.linspace(0, 2 * np.pi, n, endpoint=False)]

shapes = []
for i in range(len(cs)):
    if h[i][3] != -1: continue  # holes handled with their parent
    holes = []; j = h[i][2]
    while j != -1:
        holes.append(smooth(cs[j])); j = h[j][0]
    shapes.append({'outer': circle() if i == outer else smooth(cs[i]), 'holes': holes})
json.dump({'shapes': shapes, 'circle': {'cx': cx / S, 'cy': cy / S, 'r': r / S, 'imgW': im.shape[1], 'imgH': im.shape[0]}},
          open('logo-shapes.json', 'w'))
print(len(shapes), [len(s['holes']) for s in shapes], [len(s['outer']) for s in shapes], cx / S, cy / S, r / S)
