# Logo girando — cromo polido

A logo (`logo-original.jpg`) vetorizada e extrudada em 3D como peça de metal cromado
polido, girando no próprio eixo vertical. 1920×1080, 60 fps, 1 volta a cada 4 s
(cada arquivo tem 2 voltas, 8 s, e faz loop perfeito). A proporção do círculo em relação
ao quadro é a mesma da imagem original.

| Arquivo | Fundo | Uso |
|---|---|---|
| [`out/logo-giro-fundo-branco.mp4`](out/logo-giro-fundo-branco.mp4) | branco | qualquer player / redes |
| [`out/logo-giro-transparente.webm`](out/logo-giro-transparente.webm) | transparente (VP9 + alfa) | web, Chrome/Firefox |
| [`out/logo-giro-estilo-poster.mp4`](out/logo-giro-estilo-poster.mp4) | degradê azul-violeta → magenta, estilo pôster neon | redes / vídeo com fundo |
| [`out/logo-giro-transparente-leve.mov`](out/logo-giro-transparente-leve.mov) | transparente (ProRes 4444 + alfa, 30 fps, 29 MB) | versão leve para baixar e editar |
| `out/logo-giro-transparente.mov` | transparente (ProRes 4444 + alfa) | Premiere, After Effects, Final Cut, DaVinci (gerado pelo render; grande demais para o git) |

## Como foi feito

1. `trace.py` — vetoriza a logo: amplia 4×, suaviza e binariza, extrai os contornos (com os
   furos), troca a borda externa por um círculo perfeito e gera `logo-shapes.json`.
2. `scene.js` — three.js: extrusão com chanfro arredondado, faces planas e laterais
   com normais suaves, material metálico (metalness 1, roughness 0,1, clearcoat) iluminado por
   um estúdio de softboxes pintado em canvas.
3. `compose.py` — versão estilo pôster: aplica sobre os mesmos quadros um mapa de gradiente
   "térmico" na logo (sombra azul → magenta → rosa/vermelho → pêssego → branco), fundo em degradê
   azul-violeta → magenta com luzes difusas, halo atrás da logo, bloom, foco levemente suave,
   aberração cromática, vinheta e granulação de filme animada.
4. `render.mjs` — renderiza cada quadro no Chromium headless em 2× (supersampling) com fundo
   transparente, reduz com lanczos e codifica os arquivos com ffmpeg.

```bash
npm install
python3 trace.py                       # só se trocar a imagem
node render.mjs --stills 0,0.5,1       # prévias em out/still_*.png
node render.mjs                        # animação completa → out/
node render.mjs --encode-only          # recodifica a partir de frames/ já renderizados
```
