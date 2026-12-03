/* ==========================================================
   Painel da loja (admin.html)
   Edita os dados da loja com prévia ao vivo. As mudanças ficam
   salvas como rascunho neste navegador; "Publicar" gera um novo
   loja-dados.js para subir na hospedagem.
   ========================================================== */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const slug = (s) => String(s || 'item').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';

  let PUBLISHED = clone(window.LOJA_DADOS || {});
  let data = clone(PUBLISHED);
  const view = { section: 'inicio', product: null, query: '' };
  const focus = { open: null, slide: null };

  /* ---------- Rascunho (IndexedDB, com localStorage de reserva) ---------- */
  const draft = {
    db: null,
    async open() {
      if (this.db) return this.db;
      this.db = await new Promise((res, rej) => {
        const r = indexedDB.open('loja-painel', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      return this.db;
    },
    async get() {
      try {
        const db = await this.open();
        return await new Promise((res) => { const q = db.transaction('kv').objectStore('kv').get('draft'); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
      } catch { try { return JSON.parse(localStorage.getItem('loja-painel-draft')); } catch { return null; } }
    },
    async set(v) {
      try {
        const db = await this.open();
        await new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, 'draft'); t.oncomplete = res; t.onerror = () => rej(t.error); });
        return true;
      } catch {
        try { localStorage.setItem('loja-painel-draft', JSON.stringify(v)); return true; } catch { return false; }
      }
    },
    async clear() { try { const db = await this.open(); db.transaction('kv', 'readwrite').objectStore('kv').delete('draft'); } catch {} try { localStorage.removeItem('loja-painel-draft'); } catch {} },
  };

  /* ---------- Caminhos (ex.: "produtos.2.nome") ---------- */
  function get(path, obj = data) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
  function set(path, value) {
    const keys = path.split('.');
    let o = data;
    keys.slice(0, -1).forEach((k, i) => { if (o[k] == null) o[k] = /^\d+$/.test(keys[i + 1]) ? [] : {}; o = o[k]; });
    o[keys[keys.length - 1]] = value;
  }

  /* ---------- Salvamento e prévia ---------- */
  let saveTimer, previewTimer, lastScroll = 0;
  function changed({ preview = true, rerender = false } = {}) {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const ok = await draft.set(data);
      updateStatus(ok);
    }, 500);
    if (preview) { clearTimeout(previewTimer); previewTimer = setTimeout(reloadPreview, 450); }
    if (rerender) render();
    $('#topName').textContent = `Painel · ${(data.loja || {}).nome || 'Minha loja'}`;
    syncAdminIcon();
  }
  function syncAdminIcon() { const v = data.visual || {}; $('#adminIcon').href = v.favicon || v.logo || 'logo.svg'; }
  function isDirty() {
    const s = JSON.stringify(data);
    if (s === JSON.stringify(PUBLISHED)) return false;
    const last = gh.load().ultimo;
    return !(last && last.hash === hashStr(s));
  }
  /* Impressão digital curta do conteúdo (para saber o que já foi publicado no GitHub) */
  function hashStr(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + s.length; }

  /* ---------- GitHub (configuração e token ficam só neste navegador, nunca no loja-dados.js) ---------- */
  const GH_DEF = { repo: 'vitorvitorvitorvitorvitor/teste-claude', branch: 'claude/kind-noether-8txyji', path: 'loja-camisetas/loja-dados.js' };
  const gh = {
    load() { try { return JSON.parse(localStorage.getItem('loja-painel-github')) || {}; } catch { return {}; } },
    save(patch) { const v = { ...this.load(), ...patch }; try { localStorage.setItem('loja-painel-github', JSON.stringify(v)); } catch {} return v; },
    cfg() { const v = this.load(); return { repo: v.repo || GH_DEF.repo, branch: v.branch || GH_DEF.branch, path: v.path || GH_DEF.path, token: v.token || '' }; },
  };
  function updateStatus(ok = true) {
    const s = $('#status');
    if (!ok) { s.textContent = 'Não foi possível salvar o rascunho (imagens grandes demais?)'; s.classList.add('dirty'); return; }
    const dirty = isDirty();
    s.classList.toggle('dirty', dirty);
    s.textContent = dirty ? 'Rascunho salvo · alterações ainda não publicadas' : 'Tudo publicado';
  }

  const frame = $('#frame');
  function reloadPreview() { frame.src = 'index.html?preview=1&r=' + Date.now(); }
  window.addEventListener('message', (e) => {
    if (e.source !== frame.contentWindow || !e.data) return;
    if (e.data.type === 'ruah:ready') {
      frame.contentWindow.postMessage({ type: 'ruah:data', data, scroll: focus.slide != null ? 0 : lastScroll, open: focus.open, slide: focus.slide }, '*');
    } else if (e.data.type === 'ruah:scroll') lastScroll = e.data.y;
  });

  /* ---------- Imagens ---------- */
  function readFile(file, as = 'dataURL') {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; as === 'text' ? r.readAsText(file) : r.readAsDataURL(file); });
  }
  async function processImage(file, { max = 1400, png = false } = {}) {
    if (file.type === 'image/svg+xml') return readFile(file);
    const url = await readFile(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return png ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.85);
  }

  const isVideo = (src) => /^data:video\//.test(src || '') || /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(src || '');
  const mediaPrev = (src, cls = '') => isVideo(src)
    ? `<video class="${cls}" src="${esc(src)}" muted loop playsinline autoplay></video>`
    : `<img class="${cls}" src="${esc(src)}" alt="">`;
  const MB = 1024 * 1024;
  /* Imagem (redimensionada), GIF (mantém animação) ou vídeo (mantém o arquivo) */
  async function processMedia(file, { max = 2000, allowVideo = true, png = false } = {}) {
    if (file.type.startsWith('video/')) {
      if (!allowVideo) throw new Error('Aqui só aceita imagem.');
      if (file.size > 20 * MB) throw new Error(`Vídeo de ${(file.size / MB).toFixed(0)} MB é grande demais. Comprima para menos de 20 MB ou use o campo de link.`);
      if (file.size > 6 * MB) toast(`Vídeo de ${(file.size / MB).toFixed(1)} MB: vai deixar a loja mais lenta. Ideal: até 6 MB.`);
      return readFile(file);
    }
    if (file.type === 'image/gif') {
      if (file.size > 10 * MB) throw new Error('GIF grande demais (máx. 10 MB). Prefira vídeo MP4, que é bem mais leve.');
      return readFile(file);
    }
    return processImage(file, { max, png });
  }
  /* Bloco de envio de mídia com prévia, link e remoção */
  function mediaField(label, path, o = {}) {
    const v = get(path) || '';
    const accept = o.video === false ? 'image/*' : 'image/*,video/mp4,video/webm,video/quicktime';
    const isData = v.startsWith('data:');
    return `<div class="field media-field"><span>${label}</span>
      ${v ? `<div class="media-prev ${o.small ? 'media-prev--sm' : ''}">${mediaPrev(v)}</div>
        <div class="row" style="margin:8px 0"><label class="btn btn--ghost btn--sm" style="cursor:pointer">Trocar<input type="file" hidden accept="${accept}" data-upload="${o.kind || 'media'}" data-path="${path}"></label><button class="btn btn--danger btn--sm" data-act="clear" data-path="${path}">Remover</button></div>`
        : `<label class="upload upload--wide">${o.cta || 'Enviar imagem'}${o.video === false ? '' : ', GIF ou vídeo'}<br><span class="muted" style="font-weight:400">${o.tip || ''}</span><input type="file" accept="${accept}" data-upload="${o.kind || 'media'}" data-path="${path}"></label>`}
      ${o.link === false ? '' : `<input type="text" class="input" style="margin-top:6px" data-path="${path}" data-rr value="${isData ? '' : esc(v)}" placeholder="ou cole um link / caminho (ex.: videos/banner.mp4)">`}
      ${o.hint ? `<small>${o.hint}</small>` : ''}
    </div>`;
  }

  /* ---------- Ícone da aba ----------
     visual.faviconOrigem = imagem enviada (sem ajustes) · visual.favicon = ícone final.
     Sem imagem enviada, o ícone é feito a partir da logo. Os ajustes (cor, tamanho,
     fundo, forma) refazem o ícone na hora, sem precisar enviar de novo. */
  const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : null);
  const iconShape = (V) => V.faviconForma || (V.faviconRedondo ? 'redondo' : 'quadrado');
  const iconSizeDef = (V) => (hex(V.faviconFundo) || iconShape(V) !== 'quadrado' ? 78 : 100);
  function iconAdjusted(V) {
    return !!(hex(V.faviconFundo) || hex(V.faviconCor) || iconShape(V) !== 'quadrado' || V.faviconAjuste === 'preencher'
      || (V.faviconTamanho != null && Number(V.faviconTamanho) !== iconSizeDef(V)));
  }
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  async function renderIcon(src, V) {
    const img = await loadImg(src);
    const N = 256, c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    const shape = iconShape(V), bgc = hex(V.faviconFundo), ink = hex(V.faviconCor);
    if (shape === 'redondo') { g.beginPath(); g.arc(N / 2, N / 2, N / 2, 0, Math.PI * 2); g.clip(); }
    if (shape === 'arredondado') { g.beginPath(); g.roundRect(0, 0, N, N, N * .22); g.clip(); }
    if (bgc) { g.fillStyle = bgc; g.fillRect(0, 0, N, N); }
    const w = img.naturalWidth || img.width || N, h = img.naturalHeight || img.height || N;
    const scale = (Number(V.faviconTamanho) || iconSizeDef(V)) / 100;
    const k = (V.faviconAjuste === 'preencher' ? Math.max(N / w, N / h) : Math.min(N / w, N / h)) * scale;
    const dw = w * k, dh = h * k;
    // desenho numa camada própria para poder pintar com uma cor só
    const l = document.createElement('canvas');
    l.width = l.height = N;
    const lg = l.getContext('2d');
    lg.imageSmoothingQuality = 'high';
    lg.drawImage(img, (N - dw) / 2, (N - dh) / 2, dw, dh);
    if (ink) { lg.globalCompositeOperation = 'source-in'; lg.fillStyle = ink; lg.fillRect(0, 0, N, N); }
    g.drawImage(l, 0, 0);
    return c.toDataURL('image/png');
  }
  let iconTimer;
  function scheduleIcon() { clearTimeout(iconTimer); iconTimer = setTimeout(rebuildIcon, 120); }
  async function rebuildIcon() {
    const V = data.visual;
    if (!V.faviconOrigem && V.favicon) V.faviconOrigem = V.favicon; // ícone enviado antes desta versão
    if (!iconAdjusted(V)) { V.favicon = V.faviconOrigem || ''; return iconDone(); }
    try {
      // logo padrão via data: URL (o navegador bloqueia o desenho de 'logo.svg' quando o painel é aberto do computador)
      const padrao = window.LOGO_SVG ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(window.LOGO_SVG) : 'logo.svg';
      V.favicon = await renderIcon(V.faviconOrigem || V.logo || padrao, V);
      iconDone();
    } catch {
      toast('Para ajustar a logo padrão por aqui, envie a imagem do ícone (pode ser o logo.svg da pasta da loja).', 5000);
    }
  }
  function iconDone() {
    const src = data.visual.favicon || data.visual.logo || 'logo.svg';
    $$('.js-icon').forEach((im) => { im.src = src; });
    changed();
  }

  /* ---------- Campos ---------- */
  const hint = (o) => (o.hint ? `<small>${o.hint}</small>` : '');
  const F = {
    text: (label, path, o = {}) => `<label class="field"><span>${label}</span><input type="text" data-path="${path}" value="${esc(get(path))}" placeholder="${esc(o.ph || '')}">${hint(o)}</label>`,
    num: (label, path, o = {}) => `<label class="field"><span>${label}</span><input type="number" data-path="${path}" data-type="num" step="${o.step || 'any'}" min="${o.min ?? ''}" value="${esc(get(path) ?? '')}" placeholder="${esc(o.ph || '')}">${hint(o)}</label>`,
    area: (label, path, o = {}) => `<label class="field"><span>${label}</span><textarea data-path="${path}" rows="${o.rows || 3}" placeholder="${esc(o.ph || '')}">${esc(get(path))}</textarea>${hint(o)}</label>`,
    select: (label, path, options, o = {}) => `<label class="field"><span>${label}</span><select data-path="${path}" ${o.type ? `data-type="${o.type}"` : ''} ${o.rr ? 'data-rr' : ''}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(get(path) ?? '') === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>${hint(o)}</label>`,
    check: (label, path, o = {}) => {
      const v = get(path);
      const on = v === true || (v === undefined && o.def !== false);
      return `<label class="check"><input type="checkbox" data-path="${path}" data-type="bool" ${on ? 'checked' : ''} ${o.rr ? 'data-rr' : ''}>${label}</label>`;
    },
    list: (label, path, o = {}) => `<label class="field"><span>${label}</span><input type="text" data-path="${path}" data-type="list" value="${esc((get(path) || []).join(', '))}" placeholder="${esc(o.ph || '')}" ${o.rr ? 'data-rr' : ''}>${hint(o)}</label>`,
    range: (label, path, o = {}) => `<label class="field"><span>${label} <b class="range-val">${esc(get(path) ?? o.def ?? '')}${o.unit || ''}</b></span><input type="range" data-path="${path}" data-type="num" data-unit="${o.unit || ''}" min="${o.min ?? 0}" max="${o.max ?? 100}" step="${o.step || 1}" value="${esc(get(path) ?? o.def ?? 0)}">${hint(o)}</label>`,
    color: (label, path, o = {}) => `<label class="field"><span>${label}</span><div class="color"><input type="color" data-path="${path}" value="${esc(get(path) || '#000000')}"><input type="text" data-path="${path}" value="${esc(get(path) || '')}" maxlength="7"></div>${hint(o)}</label>`,
  };
  /* Decoração (textura) de um bloco: base = objeto (ex.: "banners.0"), k = prefixo dos campos.
     padrao = texto da opção que segue a decoração geral (omitido = sem essa opção) */
  function decoFields(base, k, padrao) {
    const o = get(base) || {};
    const tipo = o[k + 'Tipo'] || (padrao ? 'padrao' : 'renda');
    const opts = [...(padrao ? [['padrao', padrao]] : []), ['renda', 'Renda'], ['nenhuma', 'Nenhuma'], ['imagem', 'Minha imagem']];
    return `${F.select('Decoração / textura', `${base}.${k}Tipo`, opts, { rr: true })}
      ${tipo === 'imagem' ? `
        ${mediaField('Imagem da textura', `${base}.${k}Imagem`, { video: false, kind: 'texture', cta: 'Enviar textura', tip: 'Repete lado a lado. PNG com fundo transparente fica melhor', small: true })}
        <div class="grid2">
          ${F.range('Tamanho', `${base}.${k}Tamanho`, { min: 80, max: 1200, step: 10, def: 360, unit: ' px' })}
          ${F.range('Intensidade', `${base}.${k}Intensidade`, { min: 5, max: 100, def: 25, unit: '%' })}
        </div>` : ''}`;
  }

  /* Cor opcional: vazia = sem cor, com botão para voltar a "nenhuma" */
  const optColor = (label, path, help) => {
    const v = get(path) || '';
    return `<label class="field"><span>${label}</span><div class="color"><input type="color" data-path="${path}" value="${esc(v || '#000000')}"><input type="text" data-path="${path}" value="${esc(v)}" maxlength="7" placeholder="nenhuma"><button class="btn btn--ghost btn--sm" data-act="clear" data-path="${path}" title="Sem cor">Nenhuma</button></div><small>${help}</small></label>`;
  };
  const ic = {
    up: '<svg viewBox="0 0 24 24"><path d="m6 15 6-6 6 6"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="m15 6-6 6 6 6"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
  };
  const listBtns = (kind, i, n, extra = '') =>
    `${extra}<button class="icon" data-act="${kind}-up" data-i="${i}" title="Subir" ${i === 0 ? 'disabled' : ''}>${ic.up}</button><button class="icon" data-act="${kind}-down" data-i="${i}" title="Descer" ${i === n - 1 ? 'disabled' : ''}>${ic.down}</button><button class="icon" data-act="${kind}-dup" data-i="${i}" title="Duplicar">${ic.copy}</button><button class="icon danger" data-act="${kind}-del" data-i="${i}" title="Excluir">${ic.trash}</button>`;

  const CAT_OPTS = () => (data.categorias || []).map((c) => [c.id, c.nome]);
  const MODELOS = [['camiseta', 'Camiseta / T-shirt'], ['oversized', 'Oversized'], ['babylook', 'Baby look'], ['moletom', 'Moletom'], ['infantil', 'Infantil']];
  const ICONES = [['', 'Sem ícone'], ['dove', 'Pomba'], ['cross', 'Cruz'], ['heart', 'Coração'], ['leaf', 'Broto / folha'], ['sun', 'Sol'], ['fish', 'Peixe (Ichthys)'], ['star', 'Estrela'], ['crown', 'Coroa']];
  const FONT_OPTS = () => Object.keys(Art.FONTS).map((f) => [f, f]);
  const PRESETS = [
    ['RUAH (linho e petróleo)', '#ebe5de', '#0f3244', '#12394b', '#2e6a82'],
    ['Noite e dourado', '#101519', '#f2efe9', '#d9b26a', '#e8cf98'],
    ['Areia e terracota', '#f3ece2', '#3b2a22', '#b65a3a', '#8a4a2e'],
    ['Branco e preto', '#ffffff', '#111111', '#111111', '#555555'],
    ['Verde oliva', '#eef0e6', '#263222', '#4b5a3c', '#6f7f55'],
    ['Rosa antigo', '#f6ece9', '#3d2328', '#9c5a63', '#c07f86'],
  ];

  /* ---------- Miniatura de produto ---------- */
  function thumb(p) {
    const c = (p.cores || [])[0] || { cor: '#efe9dc', corEstampa: '#12394b' };
    const foto = c.foto || (p.fotos || [])[0];
    if (foto) return `<img src="${esc(foto)}" alt="">`;
    const d = (e, side) => {
      if (!e || (!e.icone && !e.texto)) return null;
      const lines = e.texto ? e.texto.split('\n').filter(Boolean) : null;
      return { icon: e.icone || null, iconSize: Number(e.tamanhoIcone) || (side === 'f' ? .3 : (lines ? .55 : .7)), lines, size: Number(e.tamanhoTexto) || (side === 'f' ? 9 : 16), big: !!e.grande };
    };
    const est = p.estampa || {};
    return Art.garment({ kind: p.modelo || p.categoria, color: c.cor, ink: c.corEstampa, bg: p.corFundoFoto || '#d8d0c5', design: { front: d(est.frente, 'f'), back: d(est.costas, 'b') }, view: 'back' });
  }

  /* ---------- Seções ---------- */
  const S = {};

  S.inicio = () => {
    const n = (data.produtos || []).length;
    const semFoto = (data.produtos || []).filter((p) => !(p.fotos || []).length).length;
    return `
      <h1 class="h1">Olá! 👋</h1>
      <p class="lead">Aqui você personaliza a loja inteira sem mexer em código. Tudo o que você muda aparece na prévia ao lado.</p>
      ${isDirty() ? '<div class="notice">Você tem alterações que ainda não foram publicadas. Quando terminar, vá em <b>Publicar</b>.</div>' : ''}
      <div class="stats">
        <div class="stat"><b>${n}</b><span>produtos</span></div>
        <div class="stat"><b>${(data.banners || []).length}</b><span>banners</span></div>
        <div class="stat"><b>${(data.cupons || []).length}</b><span>cupons</span></div>
      </div>
      ${semFoto ? `<div class="notice">${semFoto} produto(s) ainda usam a ilustração automática. Envie fotos reais em <b>Produtos</b>.</div>` : ''}
      <div class="quick">
        <button data-act="prod-new"><b>+ Adicionar produto</b><span>Foto, preço, cores e tamanhos</span></button>
        <button data-go="banners"><b>Trocar banners</b><span>Imagens e frases do topo</span></button>
        <button data-go="visual"><b>Cores, fontes e logo</b><span>Deixe com a cara da marca</span></button>
        <button data-go="loja"><b>WhatsApp e contato</b><span>Para onde vão os pedidos</span></button>
      </div>
      <div class="card" style="margin-top:16px">
        <h2 class="card__title">Como funciona</h2>
        <ol class="steps">
          <li>Edite o que quiser nas seções do menu. Tudo fica salvo automaticamente <b>neste navegador</b> como rascunho.</li>
          <li>Confira na prévia (computador e celular).</li>
          <li>Em <b>Publicar</b>, clique em <b>Publicar no GitHub</b> (ou baixe o <code>loja-dados.js</code> e envie para a hospedagem no lugar do antigo). Pronto: a loja no ar é atualizada.</li>
        </ol>
      </div>`;
  };

  S.loja = () => `
    <h1 class="h1">Loja e contato</h1>
    <p class="lead">Nome, WhatsApp que recebe os pedidos, redes sociais e regras de pagamento.</p>
    <div class="card">
      <h2 class="card__title">Identificação</h2>
      ${F.text('Nome da loja', 'loja.nome')}
      ${F.text('WhatsApp que recebe os pedidos', 'loja.whatsapp', { ph: '5511999999999', hint: 'Só números, com 55 + DDD. Ex.: 5511987654321' })}
      ${F.text('Telefone exibido no rodapé', 'loja.telefone', { ph: '(11) 98765-4321' })}
      <div class="grid2">${F.text('E-mail', 'loja.email')}${F.text('CNPJ', 'loja.cnpj', { hint: 'Deixe vazio para não mostrar' })}</div>
      ${F.text('Endereço', 'loja.endereco', { hint: 'Deixe vazio para não mostrar' })}
    </div>
    <div class="card">
      <h2 class="card__title">Redes sociais <small>só o @, sem link</small></h2>
      <div class="grid2">${F.text('Instagram', 'loja.instagram', { ph: 'ruah_missao' })}${F.text('TikTok', 'loja.tiktok')}</div>
      ${F.text('YouTube', 'loja.youtube')}
    </div>
    <div class="card">
      <h2 class="card__title">Pagamento e frete</h2>
      <div class="grid2">
        ${F.num('Parcelas sem juros', 'loja.parcelas', { min: 1, step: 1 })}
        ${F.num('Desconto no PIX (%)', 'loja.descontoPix', { min: 0, step: 1, hint: '0 = sem desconto' })}
      </div>
      ${F.num('Frete grátis a partir de (R$)', 'loja.freteGratisAcima', { min: 0, step: 1, hint: '0 = sem frete grátis' })}
      ${F.list('Formas de pagamento (rodapé)', 'loja.pagamentos', { hint: 'Separe por vírgula' })}
      ${F.text('Faixa no topo do site', 'loja.faixa', { hint: 'Deixe vazio para esconder a faixa' })}
    </div>`;

  S.visual = () => {
    const V = data.visual || {};
    return `
    <h1 class="h1">Visual e logo</h1>
    <p class="lead">Cores, fontes, logo e texturas da loja.</p>
    <div class="card">
      <h2 class="card__title">Logo</h2>
      <div class="row" style="gap:14px;align-items:flex-start">
        <div class="logo-prev"><img src="${esc(V.logo || 'logo.svg')}" alt="Logo atual"></div>
        <div style="flex:1">
          <label class="upload upload--wide">Enviar nova logo<br><span class="muted" style="font-weight:400">SVG ou PNG com fundo transparente</span><input type="file" accept="image/*" data-upload="logo" data-path="visual.logo"></label>
          ${V.logo ? '<button class="btn btn--ghost btn--sm" data-act="logo-reset" style="margin-top:8px">Voltar para a logo original</button>' : ''}
        </div>
      </div>
      <div style="margin-top:14px">
        ${F.check('Mostrar o nome ao lado da logo', 'visual.mostrarNomeAoLadoDaLogo')}
        <div class="grid2">${F.text('Texto pequeno', 'visual.logoTextoPequeno', { ph: 'LOJA' })}${F.text('Nome', 'visual.logoTexto', { ph: 'RUAH' })}</div>
      </div>
    </div>
    <div class="card">
      <h2 class="card__title">Cores</h2>
      <div class="presets">${PRESETS.map((p, i) => `<button class="preset" data-act="preset" data-i="${i}"><i>${p.slice(1).map((c) => `<b style="background:${c}"></b>`).join('')}</i>${p[0]}</button>`).join('')}</div>
      <div class="grid2">
        ${F.color('Fundo', 'visual.corFundo')}
        ${F.color('Textos', 'visual.corTexto')}
        ${F.color('Cor principal', 'visual.corPrincipal', { hint: 'Botões, faixa do topo, rodapé' })}
        ${F.color('Cor de destaque', 'visual.corDestaque', { hint: 'Detalhes e palavras em destaque' })}
      </div>
    </div>
    <div class="card">
      <h2 class="card__title">Fontes</h2>
      ${F.select('Fonte dos títulos', 'visual.fonteTitulos', FONT_OPTS(), { rr: true })}
      <div class="font-sample" style="font-family:'${esc(V.fonteTitulos)}'">Sopro de vida</div>
      ${F.select('Fonte dos textos', 'visual.fonteTexto', FONT_OPTS(), { rr: true })}
      <div class="font-sample" style="font-family:'${esc(V.fonteTexto)}';font-size:15px">Camiseta oversized em algodão · R$ 129,90</div>
    </div>
    <div class="card">
      <h2 class="card__title">Animações</h2>
      ${F.select('Nível de animação', 'visual.animacoes', [['completas', 'Completas (cards em 3D, zoom nas fotos, produto voando para o carrinho)'], ['suaves', 'Suaves (só transições leves)'], ['desligadas', 'Desligadas']])}
      ${F.select('Troca dos banners', 'visual.transicaoBanner', [['deslizar', 'Deslizar para o lado'], ['esmaecer', 'Esmaecer (fade)'], ['zoom', 'Zoom suave']])}
      ${F.range('Tempo de cada banner', 'visual.tempoBanner', { min: 3, max: 15, def: 6, unit: ' s', hint: 'Banners com vídeo ficam pelo menos 8 s' })}
      ${F.check('Usar animações suaves para quem ativou "reduzir movimento" no computador ou celular', 'visual.suavizarParaMenosMovimento')}
      <p class="muted" style="font-size:12px;margin:0">Com essa opção ligada, essas pessoas veem as transições, mas sem efeito 3D nem zoom nas fotos.</p>
    </div>
    <p class="muted">Texturas, fundos e outras imagens ficam em <a href="#" data-go="imagens">Imagens e texturas</a>.</p>`;
  };

  S.icone = () => {
    const V = data.visual, L = data.loja;
    const icon = V.favicon || V.logo || 'logo.svg';
    const title = L.tituloAba || L.nome || 'Minha loja';
    const tab = (theme) => `
      <div class="tabmock tabmock--${theme}">
        <div class="tabmock__bar">
          <span class="tabmock__dots"><i></i><i></i><i></i></span>
          <div class="tabmock__tab is-on"><img class="js-icon" src="${esc(icon)}" alt=""><span>${esc(title)}</span><b>&times;</b></div>
          <div class="tabmock__tab"><span class="tabmock__ph"></span><span>Nova guia</span></div>
        </div>
        <div class="tabmock__url">sualoja.com.br</div>
      </div>`;
    return `
    <h1 class="h1">Ícone da aba</h1>
    <p class="lead">É a imagem pequena que aparece na aba do navegador, nos favoritos e quando alguém salva a loja na tela inicial do celular.</p>
    <div class="card">
      <h2 class="card__title">Como fica</h2>
      ${tab('light')}${tab('dark')}
      <div class="row" style="gap:16px;margin-top:14px;align-items:flex-end">
        ${[16, 32, 64, 128].map((s) => `<div style="text-align:center"><div class="icon-sample" style="width:${s}px;height:${s}px"><img class="js-icon" src="${esc(icon)}" alt=""></div><small class="muted">${s}px</small></div>`).join('')}
        <div style="text-align:center"><div class="icon-sample icon-sample--app"><img class="js-icon" src="${esc(icon)}" alt=""></div><small class="muted">celular</small></div>
      </div>
    </div>
    <div class="card">
      <h2 class="card__title">Imagem do ícone</h2>
      ${V.faviconOrigem || (V.favicon && !iconAdjusted(V)) ? `<p class="muted" style="margin-top:0">Usando um ícone próprio.</p>
        <div class="row"><label class="btn btn--primary" style="cursor:pointer">Trocar ícone<input type="file" hidden accept="image/*,.ico" data-upload="favicon" data-path="visual.faviconOrigem"></label>
        <button class="btn btn--ghost" data-act="icon-logo">Usar a logo da loja</button></div>`
        : `<p class="muted" style="margin-top:0">Agora o ícone é a logo da loja${iconAdjusted(V) ? ', com os ajustes abaixo' : ''}. Envie uma imagem para usar outra.</p>
        <label class="upload upload--wide">Enviar ícone<br><span class="muted" style="font-weight:400">Quadrado, de preferência PNG ou SVG com fundo transparente (mín. 192×192)</span><input type="file" accept="image/*,.ico" data-upload="favicon" data-path="visual.faviconOrigem"></label>`}
    </div>
    <div class="card">
      <h2 class="card__title">Cor e tamanho <small>muda na hora, veja acima</small></h2>
      ${F.range('Tamanho do desenho', 'visual.faviconTamanho', { min: 40, max: 130, step: 2, def: iconSizeDef(V), unit: '%', hint: 'Acima de 100% o desenho fica maior e as bordas são cortadas.' })}
      ${optColor('Cor do desenho', 'visual.faviconCor', 'Pinta o ícone inteiro de uma cor só. Bom para logos escuras que somem em abas escuras.')}
      ${optColor('Cor de fundo', 'visual.faviconFundo', 'Um fundo deixa o ícone visível em qualquer aba, clara ou escura.')}
      <div class="grid2">
        ${F.select('Forma do fundo', 'visual.faviconForma', [['quadrado', 'Quadrado'], ['arredondado', 'Cantos arredondados'], ['redondo', 'Redondo']], { hint: 'Recorta o ícone nesse formato' })}
        ${F.select('Encaixe da imagem', 'visual.faviconAjuste', [['inteira', 'Mostrar inteira'], ['preencher', 'Preencher (corta as sobras)']])}
      </div>
      ${iconAdjusted(V) ? '<button class="btn btn--ghost btn--sm" data-act="icon-reset">Tirar todos os ajustes</button>' : ''}
    </div>
    <div class="card">
      <h2 class="card__title">Texto da aba</h2>
      ${F.text('Título que aparece na aba', 'loja.tituloAba', { ph: L.nome || '', hint: 'Vazio = usa o nome da loja. Ex.: Loja RUAH · Vestuário cristão' })}
    </div>`;
  };

  S.imagens = () => {
    const V = data.visual, T = data.textos;
    const tex = V.texturaFundoTipo || (V.texturaPapel === false ? 'nenhuma' : 'papel');
    T.instagramFotos = T.instagramFotos || [];
    return `
    <h1 class="h1">Imagens e texturas</h1>
    <p class="lead">Troque qualquer imagem de fundo e textura da loja. Fotos de produtos ficam em <a href="#" data-go="produtos">Produtos</a>, e a logo em <a href="#" data-go="visual">Visual e logo</a>.</p>

    <div class="card">
      <h2 class="card__title">Textura do fundo do site</h2>
      ${F.select('Tipo', 'visual.texturaFundoTipo', [['papel', 'Papel / linho (padrão)'], ['nenhuma', 'Nenhuma (cor lisa)'], ['imagem', 'Minha imagem']], { rr: true })}
      ${tex === 'imagem' ? `
        ${mediaField('Imagem da textura', 'visual.texturaFundoImagem', { video: false, kind: 'texture', cta: 'Enviar textura', tip: 'Uma imagem que se repete bem (padrão, tecido, papel…)', small: true })}
        ${F.select('Como aplicar', 'visual.texturaFundoModo', [['repetir', 'Repetir (padrão/ladrilho)'], ['cobrir', 'Cobrir a tela toda (foto)']], { rr: true })}
        ${V.texturaFundoModo === 'cobrir' ? '' : F.range('Tamanho de cada repetição', 'visual.texturaFundoTamanho', { min: 80, max: 900, step: 10, def: 320, unit: ' px' })}
        ${F.range('Intensidade', 'visual.texturaFundoIntensidade', { min: 5, max: 100, def: 35, unit: '%' })}` : ''}
    </div>

    <div class="card">
      <h2 class="card__title">Decoração padrão dos banners <small>a textura atrás dos banners sem foto</small></h2>
      <p class="muted" style="margin-top:0;font-size:12px">Cada banner pode ter a sua: em <a href="#" data-go="banners">Banners</a>, escolha a decoração dentro do banner. Os que estiverem em "Padrão" usam esta.</p>
      ${decoFields('visual', 'decoracao')}
    </div>

    <div class="card">
      <h2 class="card__title">Faixa da marca <small>o bloco grande com a logo</small></h2>
      ${mediaField('Fundo: imagem, GIF ou vídeo', 'textos.marcaFundo', { cta: 'Enviar fundo', tip: 'Horizontal. Vazio = cor principal com decoração', hint: 'Fica com um véu da cor principal por cima para o texto aparecer.' })}
      ${data.textos.marcaFundo ? mediaField('Versão para celular (opcional)', 'textos.marcaFundoCelular', { cta: 'Enviar versão vertical', small: true })
        : decoFields('textos', 'marcaDecoracao', 'Padrão (igual à dos banners)')}
    </div>

    <div class="card">
      <h2 class="card__title">Fundo do rodapé</h2>
      ${mediaField('Imagem', 'visual.rodapeImagem', { video: false, cta: 'Enviar imagem do rodapé', tip: 'Vazio = cor principal lisa', small: true })}
    </div>

    <div class="card">
      <h2 class="card__title">Fotos da seção do Instagram <small>até 6 · vazio = usa fotos dos produtos</small></h2>
      <div class="photos photos--sq">
        ${T.instagramFotos.map((f, k) => `<div class="photo">${mediaPrev(f)}<span class="photo__tag">${k + 1}</span>
          <div class="photo__actions">${k ? `<button data-act="insta-left" data-i="${k}" title="Mover">${ic.left}</button>` : ''}<button data-act="insta-del" data-i="${k}" title="Remover">${ic.trash}</button></div></div>`).join('')}
        ${T.instagramFotos.length < 6 ? `<label class="upload">+ Enviar<input type="file" accept="image/*,video/mp4,video/webm" multiple data-upload="photos" data-max="6" data-path="textos.instagramFotos"></label>` : ''}
      </div>
    </div>

    <div class="card">
      <h2 class="card__title">Guia de medidas</h2>
      ${mediaField('Imagem da tabela de medidas', 'textos.guiaMedidasImagem', { video: false, cta: 'Enviar tabela', tip: 'Vazio = tabela padrão do site', small: true, link: false })}
    </div>`;
  };

  S.textos = () => `
    <h1 class="h1">Textos</h1>
    <p class="lead">Títulos e frases que aparecem pela loja.</p>
    <div class="card">
      <h2 class="card__title">Títulos das seções</h2>
      ${F.text('Título da vitrine', 'textos.tituloVitrine')}
      ${F.text('Título do carrossel de lançamentos', 'textos.tituloLancamentos')}
      ${F.text('Chamada do Instagram', 'textos.instagramChamada')}
    </div>
    <div class="card">
      <h2 class="card__title">Faixa da marca <small>o bloco grande com a logo</small></h2>
      ${F.text('Nome', 'textos.marcaNome')}
      ${F.text('Frase', 'textos.marcaFrase')}
    </div>
    <div class="card">
      <h2 class="card__title">Vantagens <small>4 itens antes do rodapé</small></h2>
      ${[0, 1, 2, 3].map((i) => `<div class="grid2">${F.text(`Item ${i + 1}`, `textos.vantagens.${i}.titulo`)}${F.text('Detalhe', `textos.vantagens.${i}.texto`)}</div>`).join('')}
    </div>
    <div class="card">
      <h2 class="card__title">Aviso de cookies</h2>
      ${F.area('Texto', 'textos.avisoCookies', { hint: 'Deixe vazio para não mostrar o aviso' })}
    </div>`;

  S.cupons = () => {
    const list = data.cupons || [];
    return `
    <h1 class="h1">Cupons de desconto</h1>
    <p class="lead">O cliente digita o código no carrinho.</p>
    ${list.map((c, i) => `
      <div class="rep">
        <div class="rep__head">${esc(c.codigo || 'Novo cupom')}<span class="spacer"></span><button class="icon danger" data-act="coupon-del" data-i="${i}" title="Excluir">${ic.trash}</button></div>
        <div class="inline" style="grid-template-columns:1.2fr 1.2fr .8fr">
          ${F.text('Código', `cupons.${i}.codigo`)}
          ${F.select('Tipo', `cupons.${i}.tipo`, [['porcentagem', '% de desconto'], ['valor', 'R$ de desconto'], ['frete', 'Frete grátis']], { rr: true })}
          ${c.tipo === 'frete' ? '<span></span>' : F.num(c.tipo === 'valor' ? 'R$' : '%', `cupons.${i}.valor`, { min: 0 })}
        </div>
      </div>`).join('')}
    <button class="btn btn--primary" data-act="coupon-add">+ Novo cupom</button>`;
  };

  S.categorias = () => {
    const list = data.categorias || [];
    const count = (id) => (data.produtos || []).filter((p) => p.categoria === id).length;
    return `
    <h1 class="h1">Categorias</h1>
    <p class="lead">Aparecem como filtros na vitrine e no menu. Categorias sem produtos ficam escondidas na loja.</p>
    ${list.map((c, i) => `
      <div class="rep">
        <div class="inline" style="grid-template-columns:1fr auto">
          ${F.text(`Nome <span class="tag">${count(c.id)} produto(s)</span>`, `categorias.${i}.nome`)}
          <div class="row">${listBtns('cat', i, list.length).replace(/<button class="icon" data-act="cat-dup"[^]*?<\/button>/, '')}</div>
        </div>
      </div>`).join('')}
    <button class="btn btn--primary" data-act="cat-add">+ Nova categoria</button>`;
  };

  S.banners = () => {
    const list = data.banners || [];
    const prodOpts = [['', 'Nenhum'], ...(data.produtos || []).map((p) => [p.id, p.nome])];
    const catOpts = [['todos', 'Todos os produtos'], ...CAT_OPTS()];
    return `
    <h1 class="h1">Banners</h1>
    <p class="lead">Os destaques grandes do topo, que passam sozinhos. Use uma foto ou deixe a arte com renda e um produto.</p>
    ${list.map((b, i) => {
      const p = (data.produtos || []).find((x) => x.id === b.produto);
      return `
      <div class="card">
        <div class="card__title">Banner ${i + 1}<span class="row">${listBtns('banner', i, list.length, `<button class="icon" data-act="banner-focus" data-i="${i}" title="Ver na prévia">${ic.eye}</button>`)}</span></div>
        ${mediaField('Fundo do banner (opcional)', `banners.${i}.imagem`, { cta: 'Enviar imagem', tip: 'Ideal: 1920×1080 horizontal · vídeo MP4 até 6 MB', hint: 'Vídeos ficam sem som e em repetição. Sem fundo, o banner usa cor + decoração + peça em destaque.' })}
        ${b.imagem ? `${mediaField('Versão para celular (opcional)', `banners.${i}.imagemCelular`, { cta: 'Enviar versão vertical', tip: 'Ideal: 1080×1350 ou 1080×1920', small: true })}
          ${F.check('Escurecer o fundo para o texto aparecer', `banners.${i}.escurecer`)}` : ''}
        ${F.text('Texto pequeno (acima)', `banners.${i}.subtitulo`)}
        ${F.area('Título', `banners.${i}.titulo`, { rows: 2, hint: 'Coloque *entre asteriscos* a palavra que fica em destaque. Ex.: Sopro de *vida*' })}
        <div class="grid2">
          ${F.text('Texto do botão', `banners.${i}.botao`, { hint: 'Vazio = sem botão' })}
          ${F.select('O botão leva para', `banners.${i}.categoria`, catOpts)}
        </div>
        <div class="grid2">
          ${F.color('Cor de fundo', `banners.${i}.corFundo`)}
          ${F.color('Cor do texto', `banners.${i}.corTexto`)}
        </div>
        ${F.color('Cor da palavra em destaque', `banners.${i}.corDestaque`)}
        ${b.imagem ? '' : `
          <div class="grid2">
            ${F.select('Peça em destaque', `banners.${i}.produto`, prodOpts, { rr: true })}
            ${p ? F.select('Cor da peça', `banners.${i}.corProduto`, (p.cores || []).map((c, k) => [k, c.nome]), { type: 'num' }) : '<span></span>'}
          </div>
          ${decoFields(`banners.${i}`, 'decoracao', 'Padrão (a de Imagens e texturas)')}`}
      </div>`;
    }).join('')}
    <button class="btn btn--primary" data-act="banner-add">+ Novo banner</button>`;
  };

  S.produtos = () => {
    if (view.product != null && data.produtos[view.product]) return productEditor(view.product);
    const q = view.query.toLowerCase();
    const list = (data.produtos || []).map((p, i) => [p, i]).filter(([p]) => !q || (p.nome || '').toLowerCase().includes(q));
    const catName = (id) => ((data.categorias || []).find((c) => c.id === id) || {}).nome || 'Sem categoria';
    return `
    <h1 class="h1">Produtos</h1>
    <p class="lead">Clique num produto para editar. A ordem aqui é a ordem na vitrine.</p>
    <div class="toolbar"><input class="input" id="pSearch" placeholder="Buscar produto..." value="${esc(view.query)}"><button class="btn btn--primary" data-act="prod-new">+ Novo</button></div>
    <div class="plist">
      ${list.map(([p, i]) => {
        const out = (p.esgotados || []).length >= (p.tamanhos || []).length && (p.tamanhos || []).length;
        return `<div class="pitem" data-act="prod-open" data-i="${i}">
          <div class="pitem__img">${thumb(p)}</div>
          <div><b>${esc(p.nome)}${p.novidade ? '<span class="tag">novo</span>' : ''}${out ? '<span class="tag tag--warn">esgotado</span>' : ''}${(p.fotos || []).length ? '' : '<span class="tag tag--warn">sem foto</span>'}</b>
          <span>${esc(catName(p.categoria))} · ${brl(p.preco)}${p.precoAntigo ? ` <s>${brl(p.precoAntigo)}</s>` : ''}</span></div>
          <div class="row" data-stop>${listBtns('prod', i, data.produtos.length)}</div>
        </div>`;
      }).join('') || '<p class="muted">Nenhum produto encontrado.</p>'}
    </div>`;
  };

  function productEditor(i) {
    const p = data.produtos[i];
    const base = `produtos.${i}`;
    const fotos = p.fotos || [];
    const sizes = p.tamanhos || [];
    const est = (side, label) => `
      <div class="rep">
        <div class="rep__head">${label}</div>
        <div class="grid2">
          ${F.select('Ícone', `${base}.estampa.${side}.icone`, ICONES)}
          ${F.num('Tamanho do ícone', `${base}.estampa.${side}.tamanhoIcone`, { step: .05, min: 0, ph: 'automático' })}
        </div>
        ${F.area('Texto (uma linha por linha da estampa)', `${base}.estampa.${side}.texto`, { rows: 2 })}
        ${F.num('Tamanho do texto', `${base}.estampa.${side}.tamanhoTexto`, { step: 1, min: 4, ph: 'automático' })}
      </div>`;
    return `
    <button class="back" data-act="back">${ic.back} Todos os produtos</button>
    <div class="row" style="margin-bottom:16px"><h1 class="h1" style="margin:0">${esc(p.nome || 'Produto')}</h1><span class="spacer"></span>
      <button class="btn btn--ghost btn--sm" data-act="prod-preview" data-i="${i}">${ic.eye} Ver na prévia</button>
      <button class="btn btn--danger btn--sm" data-act="prod-del" data-i="${i}">Excluir</button></div>

    <div class="card">
      <h2 class="card__title">Informações</h2>
      ${F.text('Nome', `${base}.nome`)}
      <div class="grid2">
        ${F.select('Categoria', `${base}.categoria`, CAT_OPTS().length ? CAT_OPTS() : [['', 'Crie uma categoria primeiro']])}
        ${F.select('Tipo de peça', `${base}.modelo`, MODELOS, { hint: 'Usado na ilustração automática', rr: true })}
      </div>
      <div class="grid2">
        ${F.num('Preço (R$)', `${base}.preco`, { min: 0, step: .01 })}
        ${F.num('Preço "de" riscado (R$)', `${base}.precoAntigo`, { min: 0, step: .01, hint: 'Opcional. Mostra o selo de % OFF' })}
      </div>
      ${F.area('Descrição', `${base}.descricao`, { rows: 4 })}
      ${F.check('Marcar como novidade (selo NOVO)', `${base}.novidade`, { def: false })}
    </div>

    <div class="card">
      <h2 class="card__title">Fotos <small>1ª = principal · 2ª = aparece ao passar o mouse</small></h2>
      <div class="photos">
        ${fotos.map((f, k) => `<div class="photo"><img src="${esc(f)}" alt=""><span class="photo__tag">${k + 1}</span>
          <div class="photo__actions">${k ? `<button data-act="photo-left" data-i="${k}" title="Mover para a esquerda">${ic.left}</button>` : ''}<button data-act="photo-del" data-i="${k}" title="Remover">${ic.trash}</button></div></div>`).join('')}
        <label class="upload">+ Enviar fotos<input type="file" accept="image/*" multiple data-upload="photos" data-path="${base}.fotos"></label>
      </div>
      ${fotos.length ? '' : '<p class="muted" style="margin:10px 0 0;font-size:12px">Sem fotos, a loja mostra uma ilustração automática (configurada lá embaixo).</p>'}
    </div>

    <div class="card">
      <h2 class="card__title">Tamanhos</h2>
      ${F.list('Tamanhos disponíveis', `${base}.tamanhos`, { hint: 'Separe por vírgula. Ex.: P, M, G, GG', rr: true })}
      <p class="field" style="margin:0 0 6px"><span>Toque para marcar como esgotado</span></p>
      <div class="pills">${sizes.map((s) => `<button class="pill ${(p.esgotados || []).includes(s) ? 'is-on' : ''}" data-act="toggle-sold" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    </div>

    <div class="card">
      <h2 class="card__title">Cores</h2>
      ${(p.cores || []).map((c, k) => `
        <div class="rep">
          <div class="rep__head"><span style="width:18px;height:18px;border-radius:50%;background:${esc(c.cor)};border:1px solid #0002"></span>${esc(c.nome || 'Cor')}<span class="spacer"></span><button class="icon danger" data-act="color-del" data-i="${k}" title="Remover cor">${ic.trash}</button></div>
          <div class="grid2">${F.text('Nome da cor', `${base}.cores.${k}.nome`)}${F.color('Cor', `${base}.cores.${k}.cor`)}</div>
          <div class="grid2">
            ${F.color('Cor da estampa (ilustração)', `${base}.cores.${k}.corEstampa`)}
            <div class="field"><span>Foto desta cor (opcional)</span>
              ${c.foto ? `<div class="row"><img src="${esc(c.foto)}" style="width:40px;height:52px;object-fit:cover;border-radius:6px"><button class="btn btn--ghost btn--sm" data-act="color-photo-del" data-i="${k}">Remover</button></div>`
                : `<label class="btn btn--ghost btn--sm" style="cursor:pointer">Enviar foto<input type="file" accept="image/*" hidden data-upload="photo" data-path="${base}.cores.${k}.foto"></label>`}
            </div>
          </div>
        </div>`).join('')}
      <button class="btn btn--ghost" data-act="color-add">+ Adicionar cor</button>
    </div>

    <div class="card">
      <h2 class="card__title">Ilustração automática <small>usada enquanto não há fotos</small></h2>
      ${F.color('Cor de fundo da ilustração', `${base}.corFundoFoto`)}
      ${est('frente', 'Estampa da frente')}
      ${est('costas', 'Estampa das costas')}
    </div>`;
  }

  S.publicar = () => {
    const c = gh.cfg(), last = gh.load().ultimo;
    const quando = last ? new Date(last.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
    return `
    <h1 class="h1">Publicar</h1>
    <p class="lead">Leve suas alterações para a loja que está no ar.</p>
    ${isDirty() ? '<div class="notice">Há alterações ainda não publicadas.</div>' : '<div class="notice notice--ok">Tudo publicado.</div>'}

    <div class="card">
      <h2 class="card__title">Publicar direto no GitHub <small>sem baixar nem enviar arquivo</small></h2>
      <p class="muted" style="margin-top:0">Um clique salva o <code>loja-dados.js</code> novo no repositório. Se a loja estiver no ar pelo GitHub Pages, Netlify ou Vercel ligados a esse repositório, ela se atualiza sozinha em 1 ou 2 minutos.</p>
      ${c.token ? `
        <button class="btn btn--primary btn--big btn--block" data-act="publish-gh" id="ghBtn">Publicar no GitHub</button>
        ${last ? `<p class="muted" style="margin:10px 0 0;font-size:12px">Última publicação: ${esc(quando)}${last.url ? ` · <a href="${esc(last.url)}" target="_blank" rel="noopener">ver no GitHub ↗</a>` : ''}</p>` : ''}
        <details class="gh-cfg" style="margin-top:14px"><summary>Configuração do GitHub</summary>` : ''}
      <div class="grid2">
        <label class="field"><span>Repositório</span><input type="text" data-gh="repo" value="${esc(c.repo)}" placeholder="usuario/repositorio" spellcheck="false"></label>
        <label class="field"><span>Branch</span><input type="text" data-gh="branch" value="${esc(c.branch)}" placeholder="main" spellcheck="false"></label>
      </div>
      <label class="field"><span>Caminho do arquivo no repositório</span><input type="text" data-gh="path" value="${esc(c.path)}" spellcheck="false"><small>Onde fica o loja-dados.js dentro do repositório.</small></label>
      <label class="field"><span>Token de acesso</span><input type="password" data-gh="token" value="${esc(c.token)}" placeholder="github_pat_…" autocomplete="off" spellcheck="false">
        <small>Fica guardado só neste navegador. Não vai para a loja nem para a cópia de segurança.</small></label>
      ${c.token ? `<button class="btn btn--ghost btn--sm" data-act="gh-forget">Esquecer o token neste navegador</button></details>` : `
        <button class="btn btn--primary btn--block" data-act="gh-save">Salvar e continuar</button>
        <details style="margin-top:12px"><summary><b>Como criar o token (uma vez só)</b></summary>
          <ol class="steps">
            <li>Entre no GitHub e abra <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">Settings → Developer settings → Fine-grained tokens → Generate new token</a>.</li>
            <li>Dê um nome (ex.: <i>Painel da loja</i>) e escolha uma validade.</li>
            <li>Em <b>Repository access</b>, marque <b>Only select repositories</b> e escolha o repositório da loja.</li>
            <li>Em <b>Permissions → Repository permissions → Contents</b>, escolha <b>Read and write</b>.</li>
            <li>Clique em <b>Generate token</b>, copie o código (começa com <code>github_pat_</code>) e cole aqui.</li>
          </ol>
          <p class="muted" style="font-size:12px">Esse token deixa alterar só esse repositório. Não salve em computador que outras pessoas usam. Se vazar, apague em GitHub → Settings → Fine-grained tokens.</p>
        </details>`}
    </div>

    <div class="card">
      <h2 class="card__title">Ou: baixe o arquivo da loja</h2>
      <button class="btn btn--primary btn--big btn--block" data-act="publish-js">Baixar loja-dados.js</button>
      <p class="muted" style="margin:10px 0 0">Esse arquivo tem tudo: produtos, fotos, banners, cores e textos.</p>
    </div>
    <div class="card">
      <h2 class="card__title">Depois, envie para a hospedagem</h2>
      <ol class="steps">
        <li>Na pasta do site, substitua o <code>loja-dados.js</code> antigo pelo que você baixou.</li>
        <li>Envie a pasta de novo para a hospedagem. Na <b>Netlify</b>, por exemplo, é só arrastar a pasta para a área de deploy.</li>
        <li>Abra a loja e confira. Se o navegador mostrar a versão antiga, recarregue a página.</li>
      </ol>
    </div>
    <div class="card">
      <h2 class="card__title">Outras opções</h2>
      <div class="row" style="flex-wrap:wrap">
        <button class="btn btn--ghost" data-act="publish-html">Baixar loja em 1 arquivo (.html)</button>
        <button class="btn btn--ghost" data-act="export-json">Baixar cópia de segurança</button>
        <button class="btn btn--ghost" data-act="import">Importar arquivo</button>
        <button class="btn btn--danger" data-act="discard">Descartar rascunho</button>
      </div>
      <p class="muted" style="margin:10px 0 0;font-size:12px">"Descartar rascunho" volta para a versão do arquivo <code>loja-dados.js</code> atual.</p>
    </div>`;
  };

  /* ---------- Renderização ---------- */
  function render() {
    const ed = $('#editor');
    const keepScroll = ed.scrollTop;
    ed.innerHTML = S[view.section]();
    $$('#side [data-go]').forEach((b) => b.classList.toggle('is-active', b.dataset.go === view.section));
    if (view.section === 'visual') loadSampleFonts();
    if (render.keepScroll) ed.scrollTop = keepScroll;
    render.keepScroll = false;
    const ps = $('#pSearch');
    if (ps) ps.addEventListener('input', () => { view.query = ps.value; const pos = ps.selectionStart; render(); const n = $('#pSearch'); n.focus(); n.setSelectionRange(pos, pos); });
  }
  function rerender() { render.keepScroll = true; render(); }
  function loadSampleFonts() {
    const V = data.visual || {};
    const fams = [...new Set([V.fonteTitulos, V.fonteTexto].filter(Boolean))];
    $('#sampleFonts').href = 'https://fonts.googleapis.com/css2?' + fams.map((f) => 'family=' + (Art.FONTS[f] || f.replace(/ /g, '+'))).join('&') + '&display=swap';
  }
  function go(section) {
    view.section = section;
    if (section !== 'produtos') view.product = null;
    focus.open = null; focus.slide = null;
    render();
    $('#editor').scrollTop = 0;
    if (window.innerWidth <= 720) window.scrollTo(0, 0);
  }

  /* ---------- Edição de campos ---------- */
  function readInput(el) {
    const t = el.dataset.type;
    if (t === 'bool') return el.checked;
    if (t === 'num') return el.value === '' ? null : Number(el.value);
    if (t === 'list') return el.value.split(',').map((s) => s.trim()).filter(Boolean);
    return el.value;
  }
  const editor = $('#editor');
  editor.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.gh) { gh.save({ [el.dataset.gh]: el.value.trim() }); return; }
    if (!el.dataset.path || el.type === 'file' || el.type === 'checkbox') return;
    if (el.type === 'text' && el.parentElement.classList.contains('color')) {
      if (!/^#[0-9a-f]{6}$/i.test(el.value)) return;
      el.previousElementSibling.value = el.value;
    }
    if (el.type === 'color') el.nextElementSibling.value = el.value;
    if (el.type === 'range') { const v = el.closest('.field').querySelector('.range-val'); if (v) v.textContent = el.value + (el.dataset.unit || ''); }
    set(el.dataset.path, readInput(el));
    afterFieldChange(el.dataset.path);
    changed();
  });
  editor.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.type === 'file') return handleUpload(el);
    if (!el.dataset.path) return;
    if (el.type === 'checkbox') { set(el.dataset.path, readInput(el)); changed(); }
    if (el.hasAttribute('data-rr')) {
      if (el.dataset.type === 'list') set(el.dataset.path, readInput(el));
      afterFieldChange(el.dataset.path);
      changed({ preview: false });
      rerender();
    }
  });
  function afterFieldChange(path) {
    const m = path.match(/^produtos\.(\d+)\.tamanhos$/);
    if (m) { const p = data.produtos[+m[1]]; p.esgotados = (p.esgotados || []).filter((s) => (p.tamanhos || []).includes(s)); }
    const b = path.match(/^banners\.(\d+)\./); if (b) { focus.slide = +b[1]; focus.open = null; }
    const pr = path.match(/^produtos\.(\d+)\./); if (pr) { focus.open = data.produtos[+pr[1]].id; focus.slide = null; }
    if (path.startsWith('loja.nome')) $('#topName').textContent = `Painel · ${data.loja.nome}`;
    if (/^visual\.favicon(Cor|Fundo|Forma|Ajuste|Tamanho)$/.test(path)) {
      if (path === 'visual.faviconForma') delete data.visual.faviconRedondo;
      scheduleIcon();
    }
    if (view.section === 'icone' && path === 'loja.tituloAba') $$('.tabmock__tab.is-on span').forEach((el) => { el.textContent = data.loja.tituloAba || data.loja.nome; });
  }

  async function handleUpload(el) {
    const files = [...el.files];
    if (!files.length) return;
    const kind = el.dataset.upload, path = el.dataset.path;
    toast(files[0].type.startsWith('video/') ? 'Carregando vídeo…' : 'Processando imagem…');
    try {
      if (kind === 'photos') {
        const arr = get(path) || [];
        const max = Number(el.dataset.max) || 99;
        for (const f of files.slice(0, Math.max(0, max - arr.length))) arr.push(await processMedia(f, { max: 1400 }));
        set(path, arr);
      } else if (kind === 'media') {
        set(path, await processMedia(files[0], { max: 2000 }));
      } else if (kind === 'favicon') {
        const f = files[0];
        set('visual.faviconOrigem', f.type === 'image/svg+xml' || /\.ico$/i.test(f.name) ? await readFile(f) : await processImage(f, { max: 512, png: true }));
        await rebuildIcon();
      } else if (kind === 'texture') {
        set(path, await processMedia(files[0], { max: 1600, allowVideo: false, png: files[0].type === 'image/png' }));
      } else if (kind === 'logo') {
        set(path, await processImage(files[0], { max: 600, png: true }));
      } else if (kind === 'banner') {
        set(path, await processImage(files[0], { max: 2000 }));
      } else {
        set(path, await processImage(files[0], { max: 1400 }));
      }
      toast('Pronto! Veja na prévia.');
      changed();
      rerender();
    } catch (err) { toast(err && err.message && !/Event/.test(err.message) ? err.message : 'Não consegui ler esse arquivo. Tente JPG, PNG, GIF ou MP4.'); }
    el.value = '';
  }

  /* ---------- Ações ---------- */
  function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return; [arr[i], arr[j]] = [arr[j], arr[i]]; }
  function uniqueId(base, list) { let id = slug(base), n = 2; while (list.some((x) => x.id === id)) id = `${slug(base)}-${n++}`; return id; }
  function newProduct() {
    const p = {
      id: uniqueId('novo-produto', data.produtos), nome: 'Novo produto', categoria: (data.categorias[0] || {}).id || '', modelo: 'camiseta',
      preco: 89.9, precoAntigo: null, novidade: true, descricao: '', tamanhos: ['P', 'M', 'G', 'GG'], esgotados: [],
      cores: [{ nome: 'Off-white', cor: '#efe9dc', corEstampa: '#12394b' }], fotos: [], corFundoFoto: '#d8d0c5', vendas: 0,
      estampa: { frente: { icone: 'dove' }, costas: { icone: 'dove', texto: 'NOVO\nPRODUTO' } },
    };
    data.produtos.unshift(p);
    view.section = 'produtos'; view.product = 0; focus.open = p.id;
    changed(); render(); $('#editor').scrollTop = 0;
  }

  const ACTIONS = {
    'prod-open': (i) => { view.product = i; focus.open = data.produtos[i].id; focus.slide = null; render(); $('#editor').scrollTop = 0; reloadPreview(); },
    'prod-new': newProduct,
    'prod-preview': (i) => { focus.open = data.produtos[i].id; reloadPreview(); openPreviewIfNarrow(); },
    'prod-dup': (i) => { const c = clone(data.produtos[i]); c.id = uniqueId(c.nome, data.produtos); c.nome += ' (cópia)'; data.produtos.splice(i + 1, 0, c); changed({ rerender: true }); },
    'prod-del': (i) => { if (!confirm(`Excluir "${data.produtos[i].nome}"?`)) return; const id = data.produtos[i].id; data.produtos.splice(i, 1); data.banners.forEach((b) => { if (b.produto === id) b.produto = ''; }); view.product = null; focus.open = null; changed({ rerender: true }); },
    'prod-up': (i) => { move(data.produtos, i, -1); changed({ rerender: true }); },
    'prod-down': (i) => { move(data.produtos, i, 1); changed({ rerender: true }); },
    back: () => { view.product = null; focus.open = null; render(); reloadPreview(); },
    'photo-del': (k) => { data.produtos[view.product].fotos.splice(k, 1); changed({ rerender: true }); },
    'photo-left': (k) => { move(data.produtos[view.product].fotos, k, -1); changed({ rerender: true }); },
    'toggle-sold': (_, el) => { const p = data.produtos[view.product]; const s = el.dataset.s; p.esgotados = p.esgotados || []; p.esgotados = p.esgotados.includes(s) ? p.esgotados.filter((x) => x !== s) : [...p.esgotados, s]; changed({ rerender: true }); },
    'color-add': () => { data.produtos[view.product].cores.push({ nome: 'Nova cor', cor: '#1a1a1a', corEstampa: '#ebe5de' }); changed({ rerender: true }); },
    'color-del': (k) => { const p = data.produtos[view.product]; if (p.cores.length < 2) return toast('O produto precisa de pelo menos uma cor'); p.cores.splice(k, 1); changed({ rerender: true }); },
    'color-photo-del': (k) => { delete data.produtos[view.product].cores[k].foto; changed({ rerender: true }); },

    'banner-add': () => { data.banners.push({ subtitulo: 'Novidade', titulo: 'Seu *título* aqui', botao: 'Ver produtos', categoria: 'todos', corFundo: data.visual.corFundo || '#e9e3dc', corTexto: data.visual.corTexto || '#0f3244', corDestaque: data.visual.corDestaque || '#2e6a82', imagem: '', produto: (data.produtos[0] || {}).id || '', decoracaoTipo: 'padrao' }); focus.slide = data.banners.length - 1; changed({ rerender: true }); },
    'banner-del': (i) => { if (!confirm('Excluir este banner?')) return; data.banners.splice(i, 1); focus.slide = null; changed({ rerender: true }); },
    'banner-dup': (i) => { data.banners.splice(i + 1, 0, clone(data.banners[i])); focus.slide = i + 1; changed({ rerender: true }); },
    'banner-up': (i) => { move(data.banners, i, -1); focus.slide = i - 1; changed({ rerender: true }); },
    'banner-down': (i) => { move(data.banners, i, 1); focus.slide = i + 1; changed({ rerender: true }); },
    'banner-img-del': (i) => { data.banners[i].imagem = ''; changed({ rerender: true }); },
    'banner-focus': (i) => { focus.slide = i; focus.open = null; reloadPreview(); openPreviewIfNarrow(); },

    'cat-add': () => { const nome = prompt('Nome da nova categoria:'); if (!nome) return; data.categorias.push({ id: uniqueId(nome, data.categorias), nome }); changed({ rerender: true }); },
    'cat-del': (i) => {
      const c = data.categorias[i];
      const n = data.produtos.filter((p) => p.categoria === c.id).length;
      if (!confirm(n ? `"${c.nome}" tem ${n} produto(s). Excluir mesmo assim? Eles ficarão sem categoria.` : `Excluir "${c.nome}"?`)) return;
      data.categorias.splice(i, 1); changed({ rerender: true });
    },
    'cat-up': (i) => { move(data.categorias, i, -1); changed({ rerender: true }); },
    'cat-down': (i) => { move(data.categorias, i, 1); changed({ rerender: true }); },

    'coupon-add': () => { data.cupons.push({ codigo: 'NOVO10', tipo: 'porcentagem', valor: 10 }); changed({ rerender: true }); },
    'coupon-del': (i) => { data.cupons.splice(i, 1); changed({ rerender: true }); },

    preset: (i) => { const [, f, t, p, d] = PRESETS[i]; Object.assign(data.visual, { corFundo: f, corTexto: t, corPrincipal: p, corDestaque: d }); changed({ rerender: true }); },
    'logo-reset': () => { data.visual.logo = ''; changed({ rerender: true }); },
    clear: (_, el) => { set(el.dataset.path, ''); afterFieldChange(el.dataset.path); changed({ rerender: true }); },
    'icon-logo': () => { data.visual.faviconOrigem = ''; data.visual.favicon = ''; rebuildIcon().then(rerender); },
    'icon-reset': () => {
      ['faviconCor', 'faviconFundo', 'faviconForma', 'faviconRedondo', 'faviconAjuste', 'faviconTamanho'].forEach((k) => delete data.visual[k]);
      rebuildIcon().then(rerender);
    },
    'insta-del': (k) => { data.textos.instagramFotos.splice(k, 1); changed({ rerender: true }); },
    'insta-left': (k) => { move(data.textos.instagramFotos, k, -1); changed({ rerender: true }); },

    'publish-js': () => {
      download('loja-dados.js', dataJs(), 'text/javascript');
      toast('Arquivo baixado. Agora envie para a hospedagem.');
    },
    'publish-gh': publishGitHub,
    'gh-save': () => {
      const c = gh.cfg();
      if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo)) return toast('Repositório no formato usuario/repositorio');
      if (!c.token) return toast('Cole o token do GitHub');
      rerender();
    },
    'gh-forget': () => { if (!confirm('Apagar o token deste navegador? Para publicar de novo, você vai precisar colar um token.')) return; gh.save({ token: '' }); rerender(); toast('Token apagado deste navegador'); },
    'publish-html': publishSingleHtml,
    'export-json': () => { download(`backup-loja-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 2), 'application/json'); },
    import: () => $('#importFile').click(),
    discard: async () => { if (!confirm('Descartar todas as alterações não publicadas?')) return; data = clone(PUBLISHED); await draft.clear(); view.product = null; changed({ rerender: true }); toast('Rascunho descartado'); },
  };

  document.addEventListener('click', (e) => {
    const goBtn = e.target.closest('[data-go]');
    if (goBtn) { e.preventDefault(); go(goBtn.dataset.go); return; }
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (e.target.closest('[data-stop]') && a.dataset.act === 'prod-open') return;
    e.preventDefault();
    const fn = ACTIONS[a.dataset.act];
    if (fn) fn(a.dataset.i != null ? Number(a.dataset.i) : undefined, a);
  });

  $('#importFile').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    try {
      const txt = await readFile(f, 'text');
      const json = txt.trim().startsWith('{') ? txt : txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1);
      const obj = JSON.parse(json);
      if (!obj || !Array.isArray(obj.produtos)) throw new Error('formato');
      data = obj; view.product = null;
      changed({ rerender: true });
      toast('Arquivo importado');
    } catch { toast('Arquivo inválido. Use um loja-dados.js ou backup .json do painel.'); }
    e.target.value = '';
  });

  function dataJs() {
    return `/* ==========================================================\n   DADOS DA LOJA\n   Este arquivo é gerado pelo painel (admin.html).\n   Para mudar a loja, abra o painel, edite e clique em\n   "Publicar" para baixar uma nova versão deste arquivo.\n   ========================================================== */\nwindow.LOJA_DADOS = ${JSON.stringify(data, null, 2)};\n`;
  }
  const toBase64 = (text) => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result.slice(r.result.indexOf(',') + 1));
    r.onerror = rej;
    r.readAsDataURL(new Blob([text], { type: 'text/plain' }));
  });

  /* Salva o loja-dados.js no repositório pela API do GitHub (um commit por publicação) */
  async function publishGitHub() {
    const c = gh.cfg();
    if (!c.token) return toast('Cole o token do GitHub primeiro');
    if (!/^[\w.-]+\/[\w.-]+$/.test(c.repo)) return toast('Repositório no formato usuario/repositorio');
    const btn = $('#ghBtn');
    const busy = (on, label) => { if (btn) { btn.disabled = on; btn.textContent = label; } };
    busy(true, 'Publicando…');
    const url = `https://api.github.com/repos/${c.repo}/contents/${c.path.replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/')}`;
    const headers = { Authorization: `Bearer ${c.token}`, 'X-GitHub-Api-Version': '2022-11-28' };
    const fail = async (r) => {
      let msg = '';
      try { msg = (await r.json()).message || ''; } catch {}
      if (r.status === 401) return 'Token inválido ou vencido. Crie um novo e cole em Configuração do GitHub.';
      if (r.status === 403) return 'O token não tem permissão para gravar. Ele precisa de Contents: Read and write nesse repositório.';
      if (r.status === 404) return 'Não achei o repositório ou a branch. Confira os nomes e se o token tem acesso a esse repositório.';
      if (r.status === 409) return 'O arquivo mudou no GitHub enquanto você publicava. Tente de novo.';
      if (r.status === 413 || /too large|too_large/i.test(msg)) return 'O arquivo ficou grande demais para o GitHub. Tire vídeos enviados pelo painel e use links (ex.: videos/banner.mp4).';
      return `O GitHub recusou (${r.status})${msg ? ': ' + msg : ''}`;
    };
    try {
      const json = JSON.stringify(data);
      // sha da versão atual (necessário para substituir); "object" funciona também com arquivos acima de 1 MB
      let sha;
      const cur = await fetch(`${url}?ref=${encodeURIComponent(c.branch)}`, { headers: { ...headers, Accept: 'application/vnd.github.object+json' }, cache: 'no-store' });
      if (cur.ok) sha = (await cur.json()).sha;
      else if (cur.status !== 404) throw new Error(await fail(cur));
      const put = await fetch(url, {
        method: 'PUT',
        headers: { ...headers, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Atualiza a loja pelo painel (${new Date().toLocaleString('pt-BR')})`,
          content: await toBase64(dataJs()),
          branch: c.branch,
          ...(sha ? { sha } : {}),
        }),
      });
      if (!put.ok) throw new Error(await fail(put));
      const out = await put.json();
      gh.save({ ultimo: { hash: hashStr(json), quando: Date.now(), url: (out.commit && out.commit.html_url) || '' } });
      PUBLISHED = JSON.parse(json);
      updateStatus();
      rerender();
      toast('Publicado no GitHub! A loja no ar atualiza em 1 ou 2 minutos.');
    } catch (err) {
      busy(false, 'Publicar no GitHub');
      toast(err instanceof TypeError ? 'Sem conexão com o GitHub. Confira a internet e tente de novo.' : err.message, 6000);
    }
  }

  function download(name, content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function publishSingleHtml() {
    try {
      const [html, css, art, app, logo] = await Promise.all(['index.html', 'styles.css', 'art.js', 'app.js', 'logo.svg'].map((f) => fetch(f).then((r) => { if (!r.ok) throw 0; return r.text(); })));
      const dataJs = `window.LOJA_DADOS = ${JSON.stringify(data)};`;
      const logoUri = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(logo)));
      const out = html
        .replace('<link rel="stylesheet" href="styles.css">', () => `<style>\n${css}\n</style>`)
        .replace('<script src="loja-dados.js"></script>', () => `<script>\n${dataJs}\n</script>`)
        .replace('<script src="art.js"></script>', () => `<script>\n${art}\n</script>`)
        .replace('<script src="app.js"></script>', () => `<script>\n${app}\n</script>`)
        .replace('href="logo.svg"', () => `href="${logoUri}"`);
      download('loja-completa.html', out, 'text/html');
      toast('Loja em 1 arquivo baixada');
    } catch {
      toast('Essa opção só funciona com o painel aberto pela hospedagem (não direto do computador).');
    }
  }

  /* ---------- Prévia: dispositivo e tela estreita ---------- */
  $$('[data-device]').forEach((b) => b.addEventListener('click', () => {
    $$('[data-device]').forEach((x) => x.classList.toggle('is-active', x === b));
    $('#stage').classList.toggle('mobile', b.dataset.device === 'mobile');
  }));
  function openPreviewIfNarrow() { if (window.innerWidth <= 1100) $('#previewPane').classList.add('is-open'); }
  $('#togglePreview').addEventListener('click', () => { $('#previewPane').classList.add('is-open'); reloadPreview(); });
  $('#closePreview').addEventListener('click', () => $('#previewPane').classList.remove('is-open'));

  let toastTimer;
  function toast(t, ms = 2600) { const el = $('#toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), ms); }

  /* ---------- Início ---------- */
  (async () => {
    const saved = await draft.get();
    if (saved && Array.isArray(saved.produtos)) data = saved;
    ['produtos', 'banners', 'categorias', 'cupons'].forEach((k) => { if (!Array.isArray(data[k])) data[k] = []; });
    ['loja', 'visual', 'textos'].forEach((k) => { if (!data[k]) data[k] = {}; });
    if (!Array.isArray(data.textos.vantagens)) data.textos.vantagens = [];
    // banners antigos com "rendas desligadas" passam a usar a decoração "nenhuma"
    [data, PUBLISHED].forEach((d) => (d.banners || []).forEach((b) => { if (b.renda === false && !b.decoracaoTipo) b.decoracaoTipo = 'nenhuma'; }));
    $('#topName').textContent = `Painel · ${data.loja.nome || 'Minha loja'}`;
    updateStatus();
    syncAdminIcon();
    render();
    reloadPreview();
  })();
})();
