/* ==========================================================
   Artes em SVG das peças (substituem fotos enquanto a loja
   não tem fotos reais). Para usar fotos, preencha o campo
   `images` do produto em products.js — veja o README.
   ========================================================== */
const Art = (() => {
  const SHAPES = {
    camiseta: 'M70 70 Q100 86 130 70 L165 84 L186 126 L160 137 L150 119 L151 250 L49 250 L50 119 L40 137 L14 126 L35 84 Z',
    infantil: 'M76 96 Q100 108 124 96 L150 106 L166 138 L146 146 L139 133 L140 230 L60 230 L61 133 L54 146 L34 138 L50 106 Z',
    oversized: 'M64 72 Q100 90 136 72 L174 86 L192 142 L163 150 L157 128 L160 254 L40 254 L43 128 L37 150 L8 142 L26 86 Z',
    babylook: 'M74 72 Q100 86 126 72 L156 84 L172 116 L151 126 L143 113 Q135 160 145 246 L55 246 Q65 160 57 113 L49 126 L28 116 L44 84 Z',
    moletom: 'M66 76 Q100 92 134 76 L164 88 Q178 150 184 238 L163 242 L152 136 L153 250 L47 250 L48 136 L37 242 L16 238 Q22 150 36 88 Z',
  };
  const COLLAR = {
    camiseta: 'M70 70 Q100 90 130 70',
    infantil: 'M76 96 Q100 112 124 96',
    oversized: 'M64 72 Q100 94 136 72',
    babylook: 'M74 72 Q100 90 126 72',
    moletom: 'M66 76 Q100 96 134 76',
  };

  /* Ícones simples das estampas (desenhados em caixa 100x100) */
  const ICONS = {
    leaf: '<path d="M50 92V45"/><path d="M50 45C50 22 64 10 88 8c0 24-14 37-38 37Z"/><path d="M50 62c0-18-12-29-34-30 0 19 12 30 34 30Z"/>',
    sun: '<circle cx="50" cy="50" r="18"/>' + Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6, r1 = 27, r2 = i % 2 ? 38 : 45;
      return `<path d="M${50 + r1 * Math.cos(a)} ${50 + r1 * Math.sin(a)}L${50 + r2 * Math.cos(a)} ${50 + r2 * Math.sin(a)}"/>`;
    }).join(''),
    fish: '<path d="M8 50c20-26 52-30 72-4l12-12v32L80 54C60 80 28 76 8 50Z"/><circle cx="26" cy="47" r="2.5" fill="currentColor"/>',
    dove: '<path d="M14 58c18 0 26-8 34-20 6-10 16-16 28-14l10-6-4 10c4 16-6 34-28 40l-22 22 4-20c-10 2-18-2-22-12Z"/><path d="M48 38c-6-14-20-22-36-20 6 14 18 22 34 24"/>',
    cross: '<path d="M50 8v84M28 32h44"/>',
    heart: '<path d="M50 86S12 62 12 36a19 19 0 0 1 38-6 19 19 0 0 1 38 6c0 26-38 50-38 50Z"/>',
    star: '<path d="M50 6l9 33 33 11-33 11-9 33-9-33L8 50l33-11Z"/>',
    crown: '<path d="M12 72 18 30l18 20 14-30 14 30 18-20 6 42Z"/><path d="M14 82h72"/>',
  };

  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v) => Math.max(0, Math.min(255, v + amt));
    return '#' + ((c(n >> 16) << 16) | (c((n >> 8) & 255) << 8) | c(n & 255)).toString(16).padStart(6, '0');
  }

  /* Desenha a estampa: ícone e/ou texto, centralizada em (cx, cy) */
  function print(design, ink, cx, cy, scale) {
    if (!design) return '';
    let out = '';
    let y = cy;
    if (design.icon) {
      const s = (design.iconSize || 0.5) * scale;
      const off = design.lines ? -14 * scale : 0;
      out += `<g transform="translate(${cx - 50 * s} ${cy - 50 * s + off}) scale(${s})" stroke="${ink}" stroke-width="${6 / Math.max(s, .3)}" fill="none" color="${ink}">${ICONS[design.icon]}</g>`;
      y = cy + (design.lines ? 24 * scale : 0);
    }
    if (design.lines) {
      const fs = (design.size || 14) * scale;
      const lh = fs * 0.92;
      const start = y - ((design.lines.length - 1) * lh) / 2 + fs * 0.34;
      out += design.lines.map((l, i) =>
        `<text x="${cx}" y="${start + i * lh}" text-anchor="middle" font-family="Fraunces, Georgia, serif" font-weight="900" font-size="${fs}" fill="${ink}" letter-spacing="${design.tracking || 0}">${esc(l)}</text>`
      ).join('');
    }
    return out;
  }

  /**
   * Gera o SVG de uma peça.
   * opts: { kind, color, ink, bg, design:{front,back}, view:'front'|'back', bare:boolean }
   */
  function garment(o) {
    const kind = SHAPES[o.kind] ? o.kind : 'camiseta';
    const id = 'g' + Math.random().toString(36).slice(2, 8);
    const dark = shade(o.color, -28);
    const light = shade(o.color, 24);
    const isBack = o.view === 'back';
    const d = SHAPES[kind];
    const baseY = kind === 'infantil' ? 150 : 140;

    const front = o.design && o.design.front;
    const back = o.design && o.design.back;
    const art = isBack
      ? print(back || front, o.ink, 100, baseY + 8, kind === 'infantil' ? 1.1 : 1.6)
      : print(front, o.ink, kind === 'babylook' ? 100 : 100, kind === 'infantil' ? 140 : 116, front && front.big ? 1.5 : 0.75);

    const hood = kind === 'moletom'
      ? `<path d="M68 78 Q100 34 132 78 Q100 98 68 78Z" fill="${dark}"/>`
      : '';
    const pocket = kind === 'moletom' && !isBack
      ? `<path d="M70 196 H130 L138 232 H62 Z" fill="none" stroke="${dark}" stroke-width="2"/>`
      : '';
    const hem = kind === 'moletom' ? `<rect x="47" y="240" width="106" height="10" fill="${dark}" opacity=".6"/>` : '';
    const collar = isBack
      ? `<path d="${COLLAR[kind]}" fill="none" stroke="${dark}" stroke-width="3" transform="translate(0 -4)"/>`
      : `<path d="${COLLAR[kind]}" fill="none" stroke="${dark}" stroke-width="5"/>`;

    const bg = o.bare ? '' : `
      <defs>
        <radialGradient id="${id}b" cx="50%" cy="38%" r="75%">
          <stop offset="0" stop-color="${shade(o.bg, 22)}"/><stop offset="1" stop-color="${shade(o.bg, -18)}"/>
        </radialGradient>
      </defs>
      <rect width="200" height="300" fill="url(#${id}b)"/>
      <ellipse cx="100" cy="270" rx="78" ry="8" fill="#000" opacity=".18"/>`;

    return `<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(o.label || 'Peça')}" preserveAspectRatio="xMidYMid slice" style="stroke:none">
      ${bg}
      <defs>
        <linearGradient id="${id}s" x1="0" x2="1">
          <stop offset="0" stop-color="#000" stop-opacity=".16"/>
          <stop offset=".22" stop-color="#000" stop-opacity="0"/>
          <stop offset=".78" stop-color="#000" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity=".2"/>
        </linearGradient>
      </defs>
      ${hood}
      <path d="${d}" fill="${o.color}"/>
      <path d="${d}" fill="url(#${id}s)"/>
      <path d="M100 ${isBack ? 80 : 92} Q96 170 102 248" stroke="${light}" stroke-width="10" opacity=".12" fill="none"/>
      ${hem}${pocket}${collar}
      ${art}
    </svg>`;
  }

  /* Renda (toalhinha de crochê) para fundos — inspirada na arte da marca */
  function doily(cx, cy, R, color) {
    const p = [];
    const ring = (n, r, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; fn(cx + r * Math.cos(a), cy + r * Math.sin(a), (a * 180) / Math.PI, i); } };
    p.push(`<circle cx="${cx}" cy="${cy}" r="${R * .08}" fill="none" stroke="${color}" stroke-width="${R * .02}"/>`);
    ring(10, R * .2, (x, y, deg) => p.push(`<ellipse cx="${x}" cy="${y}" rx="${R * .1}" ry="${R * .035}" transform="rotate(${deg} ${x} ${y})" fill="${color}"/>`));
    ring(40, R * .36, (x, y) => p.push(`<circle cx="${x}" cy="${y}" r="${R * .014}" fill="${color}"/>`));
    p.push(`<circle cx="${cx}" cy="${cy}" r="${R * .44}" fill="none" stroke="${color}" stroke-width="${R * .012}" stroke-dasharray="${R * .03} ${R * .025}"/>`);
    ring(18, R * .56, (x, y, deg) => p.push(`<path d="M${x} ${y}m${-R * .06} 0a${R * .06} ${R * .06} 0 1 0 ${R * .12} 0a${R * .06} ${R * .06} 0 1 0 ${-R * .12} 0" fill="none" stroke="${color}" stroke-width="${R * .014}" transform="rotate(${deg} ${x} ${y})"/>`));
    ring(18, R * .56, (x, y) => p.push(`<circle cx="${x}" cy="${y}" r="${R * .015}" fill="${color}"/>`));
    ring(60, R * .7, (x, y, deg, i) => p.push(`<rect x="${x - R * .012}" y="${y - R * .03}" width="${R * .024}" height="${R * .06}" rx="${R * .012}" transform="rotate(${deg} ${x} ${y})" fill="${color}" opacity="${i % 3 ? 1 : .5}"/>`));
    ring(30, R * .84, (x, y) => p.push(`<circle cx="${x}" cy="${y}" r="${R * .022}" fill="${color}"/>`));
    let d = '';
    const n = 30;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, r = R * .93;
      const x = cx + r * Math.cos(a), y = cy + r * Math.sin(a);
      d += i ? `A${R * .1} ${R * .1} 0 0 1 ${x} ${y}` : `M${x} ${y}`;
    }
    p.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="${R * .018}"/>`);
    return p.join('');
  }

  /* Fundo com várias rendas espalhadas. colors[0] = cor da renda */
  function banner(seed, colors, count = 6, opacity = .22) {
    let s = seed;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
    const items = [];
    const cols = Math.ceil(Math.sqrt(count * 1.8));
    for (let i = 0; i < count; i++) {
      const x = ((i % cols) + .5) * (1600 / cols) + (rnd() - .5) * 160;
      const y = (Math.floor(i / cols) + .5) * (900 / Math.ceil(count / cols)) + (rnd() - .5) * 160;
      items.push(doily(x, y, 170 + rnd() * 140, colors[i % colors.length]));
    }
    return `<svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="stroke:none;opacity:${opacity}">${items.join('')}</svg>`;
  }

  /* Fontes do Google que o painel oferece (nome → parâmetro da URL) */
  const FONTS = {
    'Fraunces': 'Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,700;0,9..144,900;1,9..144,500',
    'Playfair Display': 'Playfair+Display:ital,wght@0,500;0,700;0,900;1,500',
    'Cormorant Garamond': 'Cormorant+Garamond:ital,wght@0,500;0,700;1,500',
    'DM Serif Display': 'DM+Serif+Display:ital@0;1',
    'Lora': 'Lora:ital,wght@0,500;0,700;1,500',
    'Red Hat Display': 'Red+Hat+Display:ital,wght@0,400;0,500;0,700;0,900;1,500',
    'Inter': 'Inter:wght@400;500;700;900',
    'Montserrat': 'Montserrat:ital,wght@0,400;0,500;0,700;0,900;1,500',
    'Poppins': 'Poppins:ital,wght@0,400;0,500;0,700;0,900;1,500',
    'Nunito': 'Nunito:ital,wght@0,400;0,600;0,800;1,600',
    'Bebas Neue': 'Bebas+Neue',
    'Archivo Black': 'Archivo+Black',
    'Caveat': 'Caveat:wght@500;700',
  };

  return { garment, banner, ICONS, FONTS };
})();
