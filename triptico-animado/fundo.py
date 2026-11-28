"""Só o fundo dos stories (1080x1920): gradiente azul-violeta → magenta, luzes difusas
que se movem, brilho e granulação. Sem texto. Imagem parada.

Uso: python3 fundo.py  → out/fundo-story.png
"""
import math, subprocess
import numpy as np
import story as S
import missao as M
from style import hexc

W, H, FPS, T = S.W, S.H, S.FPS, M.T
N = int(T * FPS)

def frame(t, k, grain=True):
    tp = 2 * math.pi * t / T
    img = S.BG.copy()
    for col, cx, cy, rr, amp, f, p, a in M.BLOBS:
        bx = (cx + amp * math.sin(f * tp + p)) * W; by = (cy + amp * 0.8 * math.cos(f * tp + p * 1.3)) * H
        g = np.exp(-(((S.xx - bx) ** 2 + (S.yy - by) ** 2) / (2 * (rr * W) ** 2)))[..., None]
        img = 1 - (1 - img) * (1 - a * g * hexc(col))
    return S.finish(img, k, grain)

if __name__ == "__main__":
    S.to_im(frame(5.0, 0)).save("out/fundo-story.png")
