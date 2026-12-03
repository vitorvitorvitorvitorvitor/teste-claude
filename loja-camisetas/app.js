/* ==========================================================
   Loja RUAH — lógica da loja
   Tudo o que aparece no site vem de loja-dados.js
   (editado pelo painel admin.html). Não é preciso mexer aqui.
   ========================================================== */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };
  const isPreview = /[?&]preview\b/.test(location.search) && window.parent !== window;

  let D, STORE, CATEGORIES, PRODUCTS, byId;
  let anim = 'full';            // full | soft | off
  let deco = { tipo: 'renda' };  // decoração dos banners
  let booted = false;
  const isVideo = (src) => /^data:video\//.test(src || '') || /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(src || '');
  /* Imagem, GIF ou vídeo. Com versão de celular opcional. */
  function media(src, mobile, cls) {
    const one = (s, extra) => isVideo(s)
      ? `<video class="${cls} ${extra}" src="${esc(s)}" muted loop playsinline autoplay preload="metadata"></video>`
      : `<img class="${cls} ${extra}" src="${esc(s)}" alt="">`;
    if (!mobile) return one(src, '');
    return one(src, 'only-desk') + one(mobile, 'only-mob');
  }
  const state = { cat: 'todos', query: '', cart: [], coupon: null, cep: null };

  /* ---------- Dados ---------- */
  function normalize(data) {
    D = data;
    const L = D.loja || {};
    STORE = {
      name: L.nome || 'Minha loja',
      whatsapp: String(L.whatsapp || '').replace(/\D/g, ''),
      instagram: String(L.instagram || '').replace(/^@/, ''),
      installments: Math.max(1, Number(L.parcelas) || 1),
      pixDiscount: (Number(L.descontoPix) || 0) / 100,
      freeShippingFrom: Number(L.freteGratisAcima) || 0,
      marquee: L.faixa || '',
      coupons: Object.fromEntries((D.cupons || []).filter((c) => c.codigo).map((c) => [String(c.codigo).toUpperCase(), c])),
    };
    CATEGORIES = [{ id: 'todos', label: 'Todos' }, ...(D.categorias || []).map((c) => ({ id: c.id, label: c.nome }))];
    PRODUCTS = (D.produtos || []).filter((p) => p && p.id).map((p) => ({
      ...p,
      price: Number(p.preco) || 0,
      old: Number(p.precoAntigo) > Number(p.preco) ? Number(p.precoAntigo) : 0,
      cores: p.cores && p.cores.length ? p.cores : [{ nome: 'Única', cor: '#efe9dc', corEstampa: '#12394b' }],
      tamanhos: p.tamanhos && p.tamanhos.length ? p.tamanhos : ['Único'],
      esgotados: p.esgotados || [],
      fotos: (p.fotos || []).filter(Boolean),
    }));
    byId = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
    state.cart = store.get('ruah.cart', []).filter((l) => byId[l.id] && byId[l.id].cores[l.color]);
    state.coupon = store.get('ruah.coupon', null);
    if (state.coupon && !STORE.coupons[state.coupon]) state.coupon = null;
  }

  /* Converte a estampa do painel para o formato do desenho */
  function design(e, side) {
    if (!e || (!e.icone && !e.texto)) return null;
    const lines = e.texto ? String(e.texto).split('\n').filter((l) => l.trim()) : null;
    return {
      icon: e.icone || null,
      iconSize: Number(e.tamanhoIcone) || (side === 'frente' ? (lines ? .3 : .32) : (lines ? .55 : .7)),
      lines: lines && lines.length ? lines : null,
      size: Number(e.tamanhoTexto) || (side === 'frente' ? 9 : 16),
      big: !!e.grande,
    };
  }

  /* ---------- Imagens do produto ---------- */
  // which: 0 = imagem principal, 1 = segunda imagem (hover / costas)
  function productImage(p, colorIdx = 0, which = 0, bare = false) {
    const c = p.cores[colorIdx] || p.cores[0];
    const photos = c.foto ? [c.foto, ...p.fotos] : p.fotos;
    if (photos.length) {
      const src = photos[which] || photos[0];
      return `<img src="${esc(src)}" alt="${esc(p.nome)}" loading="lazy" style="width:100%;height:100%;object-fit:${bare ? 'contain' : 'cover'}">`;
    }
    const e = p.estampa || {};
    return Art.garment({
      kind: p.modelo || p.categoria, color: c.cor, ink: c.corEstampa, bg: p.corFundoFoto || '#d8d0c5',
      design: { front: design(e.frente, 'frente'), back: design(e.costas, 'costas') },
      view: which === 0 ? 'back' : 'front', bare, label: `${p.nome} ${c.nome}`,
    });
  }
  function galleryCount(p, colorIdx) {
    const c = p.cores[colorIdx] || p.cores[0];
    const n = (c.foto ? 1 : 0) + p.fotos.length;
    return n || 2;
  }

  const offPct = (p) => (p.old ? Math.round((1 - p.price / p.old) * 100) : 0);
  const installment = (v) => `${STORE.installments}x de <b>${brl(v / STORE.installments)}</b>`;
  const pixLine = (v) => STORE.pixDiscount ? `${brl(v * (1 - STORE.pixDiscount))} no PIX` : '';

  /* ---------- Visual (cores, fontes, logo) ---------- */
  function hexToRgb(h) { const n = parseInt(String(h).replace('#', '').padEnd(6, '0').slice(0, 6), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { const A = hexToRgb(a), B = hexToRgb(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); }
  function isLight(h) { const [r, g, b] = hexToRgb(h); return (r * 299 + g * 587 + b * 114) / 1000 > 150; }

  function applyVisual() {
    const V = D.visual || {};
    const bg = V.corFundo || '#ebe5de', text = V.corTexto || '#0f3244';
    const main = V.corPrincipal || '#12394b', accent2 = V.corDestaque || main;
    const r = document.documentElement.style;
    const light = isLight(bg);
    r.setProperty('--bg', bg);
    r.setProperty('--surface', mix(bg, light ? '#ffffff' : '#000000', light ? .45 : .25));
    r.setProperty('--surface-2', mix(bg, text, .07));
    r.setProperty('--line', mix(bg, text, .17));
    r.setProperty('--text', text);
    r.setProperty('--muted', mix(text, bg, .38));
    r.setProperty('--accent', main);
    r.setProperty('--accent-2', accent2);
    r.setProperty('--accent-ink', isLight(main) ? '#111111' : mix(bg, '#ffffff', .5));
    r.setProperty('--marquee', main);
    r.setProperty('--serif', `"${V.fonteTitulos || 'Fraunces'}", Georgia, serif`);
    r.setProperty('--font', `"${V.fonteTexto || 'Red Hat Display'}", system-ui, sans-serif`);
    // Textura do fundo do site
    const tex = V.texturaFundoTipo || (V.texturaPapel === false ? 'nenhuma' : 'papel');
    if (tex === 'imagem' && V.texturaFundoImagem) {
      r.setProperty('--paper', 'none');
      r.setProperty('--tex-img', `url("${V.texturaFundoImagem}")`);
      r.setProperty('--tex-size', V.texturaFundoModo === 'cobrir' ? 'cover' : `${Number(V.texturaFundoTamanho) || 320}px`);
      r.setProperty('--tex-repeat', V.texturaFundoModo === 'cobrir' ? 'no-repeat' : 'repeat');
      r.setProperty('--tex-op', String((Number(V.texturaFundoIntensidade ?? 35)) / 100));
    } else if (tex === 'nenhuma') {
      r.setProperty('--paper', 'none'); r.setProperty('--tex-img', 'none');
    } else {
      r.removeProperty('--paper'); r.removeProperty('--tex-img'); r.removeProperty('--tex-size'); r.removeProperty('--tex-repeat'); r.removeProperty('--tex-op');
    }
    // Decoração dos banners (renda, nenhuma ou imagem própria)
    deco = readDeco(V, 'decoracao') || { tipo: V.texturaRenda === false ? 'nenhuma' : 'renda' };
    // Animações
    const reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    anim = { completas: 'full', suaves: 'soft', desligadas: 'off' }[V.animacoes] || 'full';
    // Quem pediu "reduzir movimento" no sistema vê a versão suave (sem 3D e zoom), a menos que o painel diga o contrário
    if (reduce && anim === 'full' && V.suavizarParaMenosMovimento !== false) anim = 'soft';
    document.body.classList.remove('anim-full', 'anim-soft', 'anim-off');
    document.body.classList.add('anim-' + anim);
    // Rodapé com imagem
    const ft = $('.footer');
    if (V.rodapeImagem) {
      ft.style.backgroundImage = `linear-gradient(color-mix(in srgb, var(--accent) 72%, transparent), color-mix(in srgb, var(--accent) 72%, transparent)), url("${V.rodapeImagem}")`;
      ft.style.backgroundSize = 'cover'; ft.style.backgroundPosition = 'center';
    }
    const tc = $('meta[name="theme-color"]'); if (tc) tc.content = bg;

    const fams = [...new Set([V.fonteTitulos || 'Fraunces', V.fonteTexto || 'Red Hat Display'])];
    $('#fontLink').href = 'https://fonts.googleapis.com/css2?' + fams.map((f) => 'family=' + (Art.FONTS[f] || f.replace(/ /g, '+'))).join('&') + '&display=swap';

    if (V.logo) {
      $$('.js-logo').forEach((el) => {
        const img = document.createElement('img');
        img.className = el.getAttribute('class');
        img.src = V.logo; img.alt = '';
        el.replaceWith(img);
      });
    }
    // Ícone da aba: o enviado no painel, senão a logo
    const icon = V.favicon || V.logo || 'logo.svg';
    $('#favicon').href = icon;
    $('#appleIcon').href = icon;
    const word = $('#logoWord');
    word.innerHTML = `${V.logoTextoPequeno ? `<small>${esc(V.logoTextoPequeno)}</small>` : ''}${esc(V.logoTexto || '')}`;
    word.hidden = V.mostrarNomeAoLadoDaLogo === false || !(V.logoTexto || V.logoTextoPequeno);
    $('#logo').classList.toggle('logo--solo', word.hidden);
    $('#logo').setAttribute('aria-label', `${STORE.name} — início`);
  }

  /* Decoração de um bloco: lê <k>Tipo, <k>Imagem, <k>Tamanho e <k>Intensidade.
     null = "padrão" (usa a decoração geral dos banners) */
  function readDeco(o, k) {
    const tipo = (o || {})[k + 'Tipo'];
    if (!tipo || tipo === 'padrao') return null;
    if (tipo === 'imagem' && !o[k + 'Imagem']) return null;
    return { tipo, img: o[k + 'Imagem'], size: Number(o[k + 'Tamanho']) || 360, op: (Number(o[k + 'Intensidade'] ?? 25)) / 100 };
  }
  function decoHTML(seed, color, dark, d = deco) {
    if (d.tipo === 'nenhuma') return '';
    if (d.tipo === 'imagem') return `<div class="deco-img" style="background-image:url('${esc(d.img)}');background-size:${d.size}px;opacity:${d.op}"></div>`;
    return Art.banner(seed, [color], 6, dark ? .16 : .2);
  }

  /* ---------- Textos fixos ---------- */
  const PERK_ICONS = [
    '<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.5"/><circle cx="17" cy="17.5" r="1.5"/>',
    '<path d="M12 3 3 12l9 9 9-9z"/><path d="m8 12 4-4 4 4-4 4z"/>',
    '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 10h18"/>',
    '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  ];
  const SOCIAL = {
    instagram: ['https://instagram.com/', '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'],
    tiktok: ['https://tiktok.com/@', '<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 3 2.5 5 6 5"/>'],
    youtube: ['https://youtube.com/@', '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z"/>'],
  };
  function renderTexts() {
    const T = D.textos || {}, L = D.loja || {};
    document.title = (D.loja || {}).tituloAba || STORE.name;
    $('#brandWord').textContent = T.marcaNome || '';
    $('#brandPhrase').textContent = T.marcaFrase || '';
    $('#railTitle').textContent = T.tituloLancamentos || 'Lançamentos';
    $('#perks').innerHTML = (T.vantagens || []).filter((v) => v.titulo || v.texto).map((v, i) =>
      `<div class="perk"><svg viewBox="0 0 24 24">${PERK_ICONS[i % PERK_ICONS.length]}</svg><div><b>${esc(v.titulo)}</b><span>${esc(v.texto)}</span></div></div>`).join('');
    $('#perks').hidden = !$('#perks').children.length;

    const ig = STORE.instagram;
    $('#insta').hidden = !ig;
    $('#instaEyebrow').textContent = T.instagramChamada || '';
    $('#instaHandle').textContent = '@' + ig;
    $$('.js-insta').forEach((a) => { a.href = 'https://instagram.com/' + ig; });

    $('#social').innerHTML = Object.entries(SOCIAL).filter(([k]) => L[k]).map(([k, [url, icon]]) =>
      `<a href="${url}${esc(String(L[k]).replace(/^@/, ''))}" target="_blank" rel="noopener" aria-label="${k}"><svg viewBox="0 0 24 24">${icon}</svg></a>`).join('');
    $('#aboutLink').textContent = `Sobre a ${STORE.name}`;
    $('#contact').innerHTML = [
      L.telefone && `<li><svg viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/></svg><a href="#" class="js-whats">${esc(L.telefone)}</a></li>`,
      L.email && `<li><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg><a href="mailto:${esc(L.email)}">${esc(L.email)}</a></li>`,
      L.endereco && `<li><svg viewBox="0 0 24 24"><path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span>${esc(L.endereco)}</span></li>`,
    ].filter(Boolean).join('');
    $('#pay').innerHTML = (L.pagamentos || []).map((x) => `<span>${esc(x)}</span>`).join('');
    $('#copyright').textContent = `© ${new Date().getFullYear()} ${STORE.name}${L.cnpj ? ' · CNPJ ' + L.cnpj : ''}`;
    $('#cookieText').textContent = T.avisoCookies || '';
    if (T.guiaMedidasImagem) {
      const t = $('#sizeGuide .sg');
      if (t) t.outerHTML = `<img src="${esc(T.guiaMedidasImagem)}" alt="Guia de medidas" style="width:100%;border-radius:8px;margin-bottom:12px">`;
    }
  }

  /* ---------- Cabeçalho ---------- */
  function initHeader() {
    const m = $('.marquee');
    m.hidden = !STORE.marquee;
    const text = Array(10).fill(`<span>${esc(STORE.marquee)}</span>`).join('');
    $('#marquee').innerHTML = text + text;

    const header = $('#header');
    const onScroll = () => header.classList.toggle('is-solid', window.scrollY > 30);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const doSearch = (q) => {
      state.query = q.trim().toLowerCase();
      renderGrid();
      if (state.query) $('#loja').scrollIntoView({ behavior: 'smooth' });
    };
    $('#searchForm').addEventListener('submit', (e) => { e.preventDefault(); doSearch($('#searchInput').value); });
    $('#mSearchForm').addEventListener('submit', (e) => { e.preventDefault(); doSearch($('#mSearchInput').value); $('#mSearchInput').blur(); });
    $('#searchInput').addEventListener('input', (e) => { if (!e.target.value) doSearch(''); });
    $('#mSearchInput').addEventListener('input', (e) => { if (!e.target.value) doSearch(''); });
    $('#mSearchBtn').addEventListener('click', () => {
      const box = $('#mobileSearch');
      box.classList.toggle('is-open');
      if (box.classList.contains('is-open')) $('#mSearchInput').focus();
    });
    $('#logo').addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('#accountBtn').addEventListener('click', () => toast('Área do cliente em breve'));
  }

  /* ---------- Banner principal ---------- */
  let slideIdx = 0, slideTimer, SLIDES = [];
  const fmtTitle = (t) => esc(t).replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/\n/g, '<br>');

  function initHero() {
    SLIDES = (D.banners || []).filter((b) => b.titulo || b.imagem || b.subtitulo);
    $('#hero').hidden = !SLIDES.length;
    if (!SLIDES.length) return;
    const V = D.visual || {};
    const mode = V.transicaoBanner || 'deslizar';
    $('#hero').classList.add('hero--' + ({ deslizar: 'slide', esmaecer: 'fade', zoom: 'zoom' }[mode] || 'slide'));
    $('#heroTrack').innerHTML = SLIDES.map((s, i) => {
      const p = s.produto && byId[s.produto];
      const fg = s.corTexto || '#0f3244';
      const dark = !isLight(s.corFundo || '#e9e3dc');
      const hasText = s.titulo || s.subtitulo || s.botao;
      const bg = s.imagem
        ? `${media(s.imagem, s.imagemCelular, 'slide__bg')}${hasText && s.escurecer !== false ? `<div class="slide__shade" style="--shade:${esc(s.corFundo || '#000')}"></div>` : ''}`
        : '';
      // cada banner pode ter a sua decoração; sem escolha, usa a geral
      const d = !s.decoracaoTipo && s.renda === false ? { tipo: 'nenhuma' } : readDeco(s, 'decoracao') || deco;
      const decoration = !s.imagem && d.tipo !== 'nenhuma' ? `<div class="slide__deco">${decoHTML(17 + i * 31, fg, dark, d)}</div>` : '';
      return `<article class="slide${s.imagem ? ' slide--photo' : ''}" style="--slide-bg:${esc(s.corFundo || '#e9e3dc')};--slide-fg:${esc(fg)};--slide-accent:${esc(s.corDestaque || fg)}" aria-label="Slide ${i + 1} de ${SLIDES.length}">
        ${bg}${decoration}
        <div class="slide__content">
          ${s.subtitulo ? `<span class="slide__eyebrow">${esc(s.subtitulo)}</span>` : ''}
          ${s.titulo ? `<h1>${fmtTitle(s.titulo)}</h1>` : ''}
          ${!s.imagem && p ? `<div class="slide__tee">${productImage(p, Number(s.corProduto) || 0, 0, true)}</div>` : ''}
          ${s.botao ? `<button class="btn btn--primary" data-cat="${esc(s.categoria || 'todos')}" style="background:${esc(fg)};color:${esc(s.corFundo || '#fff')}">${esc(s.botao)}</button>` : ''}
        </div>
      </article>`;
    }).join('');
    const many = SLIDES.length > 1;
    $('#heroDots').innerHTML = many ? SLIDES.map((_, i) => `<button aria-label="Ir para o slide ${i + 1}"><i></i></button>`).join('') : '';
    $('#hero').style.setProperty('--slide-time', `${slideTime()}ms`);
    $('#heroPrev').hidden = $('#heroNext').hidden = !many;
    $$('#heroDots button').forEach((b, i) => b.addEventListener('click', () => goSlide(i)));
    $('#heroPrev').addEventListener('click', () => goSlide(slideIdx - 1));
    $('#heroNext').addEventListener('click', () => goSlide(slideIdx + 1));
    let x0 = null;
    const hero = $('#hero');
    hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) goSlide(slideIdx + (dx < 0 ? 1 : -1));
      x0 = null;
    });
    // pausa quando o mouse está em cima
    hero.addEventListener('mouseenter', () => { hero.classList.add('is-paused'); clearTimeout(slideTimer); });
    hero.addEventListener('mouseleave', () => { hero.classList.remove('is-paused'); goSlide(slideIdx); });
    goSlide(0);
  }
  function slideTime() {
    const vid = SLIDES[slideIdx] && isVideo(SLIDES[slideIdx].imagem);
    const t = Number((D.visual || {}).tempoBanner) || 6;
    return Math.max(2, vid ? Math.max(t, 8) : t) * 1000;
  }
  function goSlide(i, auto = true) {
    if (!SLIDES.length) return;
    slideIdx = (i + SLIDES.length) % SLIDES.length;
    const slides = $$('#heroTrack .slide');
    if ($('#hero').classList.contains('hero--slide')) $('#heroTrack').style.transform = `translateX(-${slideIdx * 100}%)`;
    slides.forEach((s, k) => {
      s.classList.toggle('is-active', k === slideIdx);
      s.setAttribute('aria-hidden', k === slideIdx ? 'false' : 'true');
      s.querySelectorAll('video').forEach((v) => { if (k === slideIdx) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause(); });
    });
    $('#hero').style.setProperty('--slide-time', `${slideTime()}ms`);
    $$('#heroDots button').forEach((b, k) => { b.classList.remove('is-active'); if (k === slideIdx) { void b.offsetWidth; b.classList.add('is-active'); } });
    clearTimeout(slideTimer);
    if (auto && SLIDES.length > 1 && !$('#hero').classList.contains('is-paused')) slideTimer = setTimeout(() => goSlide(slideIdx + 1), slideTime());
  }

  /* ---------- Vitrine ---------- */
  function card(p) {
    const off = offPct(p);
    const allOut = p.esgotados.length >= p.tamanhos.length;
    const two = galleryCount(p, 0) > 1;
    return `<article class="card" data-id="${esc(p.id)}" tabindex="0" aria-label="${esc(p.nome)}">
      <div class="card__media">
        ${off ? `<span class="badge">${off}% OFF</span>` : ''}
        ${p.novidade ? '<span class="badge badge--new">NOVO</span>' : ''}
        <div class="card__img card__img--front">${productImage(p, 0, 0)}</div>
        ${two ? `<div class="card__img card__img--back">${productImage(p, 0, 1)}</div>` : ''}
        ${allOut ? '<div class="card__out">Esgotado</div>' : ''}
        <button class="quick" data-quick="${esc(p.id)}" aria-label="Comprar ${esc(p.nome)}"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/></svg></button>
      </div>
      <h3 class="card__name">${esc(p.nome)}</h3>
      <div class="card__price"><b>${brl(p.price)}</b>${p.old ? `<s>${brl(p.old)}</s>` : ''}</div>
      ${STORE.installments > 1 ? `<div class="card__inst">${installment(p.price)}</div>` : ''}
      <div class="card__pix">${pixLine(p.price)}</div>
    </article>`;
  }

  function initChips() {
    const used = new Set(PRODUCTS.map((p) => p.categoria));
    $('#chips').innerHTML = '<span class="chips__ind" aria-hidden="true"></span>' + CATEGORIES.filter((c) => c.id === 'todos' || used.has(c.id))
      .map((c) => `<button class="chip" role="tab" data-chip="${esc(c.id)}">${esc(c.label)}</button>`).join('');
    window.addEventListener('resize', moveIndicator);
    $('#chips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-chip]');
      if (b) setCat(b.dataset.chip, false);
    });
  }
  function setCat(cat, scroll = true) {
    state.cat = CATEGORIES.some((c) => c.id === cat) ? cat : 'todos';
    state.query = '';
    $('#searchInput').value = '';
    $('#mSearchInput').value = '';
    renderGrid();
    if (scroll) $('#loja').scrollIntoView({ behavior: 'smooth' });
  }
  const fold = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  function renderGrid() {
    let list = PRODUCTS.filter((p) => state.cat === 'todos' || p.categoria === state.cat);
    if (state.query) {
      const q = fold(state.query);
      list = PRODUCTS.filter((p) => fold([p.nome, p.descricao, p.categoria, ...p.cores.map((c) => c.nome)].join(' ')).includes(q));
    }
    $('#grid').innerHTML = list.map(card).join('');
    $('#emptyMsg').hidden = list.length > 0;
    $$('#chips .chip').forEach((b) => { b.classList.toggle('is-active', !state.query && b.dataset.chip === state.cat); b.setAttribute('aria-selected', b.classList.contains('is-active')); });
    moveIndicator();
    if (booted) enterCards($('#grid')); else reveal($$('#grid .card'));
    const cat = CATEGORIES.find((c) => c.id === state.cat);
    $('#gridTitle').textContent = state.query
      ? `Resultados para “${state.query}”`
      : state.cat === 'todos' ? ((D.textos || {}).tituloVitrine || 'Produtos') : cat.label;
  }
  function renderRail() {
    const list = [...PRODUCTS].sort((a, b) => (b.novidade - a.novidade) || ((b.vendas || 0) - (a.vendas || 0))).slice(0, 8);
    $('#rail').closest('.section').hidden = list.length < 2;
    $('#rail').innerHTML = list.map(card).join('');
    $$('[data-scroll]').forEach((b) => b.addEventListener('click', () => {
      const rail = $('#rail');
      rail.scrollBy({ left: rail.clientWidth * 0.75 * Number(b.dataset.scroll), behavior: 'smooth' });
    }));
  }
  function initBrandBanner() {
    const T = D.textos || {};
    $('#brandBanner').hidden = !(T.marcaNome || T.marcaFrase);
    $('#brandArt').innerHTML = T.marcaFundo
      ? `${media(T.marcaFundo, T.marcaFundoCelular, 'brand-banner__media')}<div class="brand-banner__shade"></div>`
      : decoHTML(7, mix((D.visual || {}).corFundo || '#ebe5de', '#ffffff', .2), true, readDeco(T, 'marcaDecoracao') || deco).replace('opacity:.16', 'opacity:.14');
  }
  function initInsta() {
    const own = ((D.textos || {}).instagramFotos || []).filter(Boolean);
    if (own.length) {
      $('#instaGrid').innerHTML = own.slice(0, 6).map((src) =>
        `<a href="https://instagram.com/${esc(STORE.instagram)}" target="_blank" rel="noopener" class="insta__tile" aria-label="Ver no Instagram">
          ${isVideo(src) ? `<video src="${esc(src)}" muted loop playsinline autoplay></video>` : `<img src="${esc(src)}" alt="" loading="lazy">`}
          <span class="insta__hover"><svg viewBox="0 0 24 24">${SOCIAL.instagram[1]}</svg></span>
        </a>`).join('');
      return;
    }
    const withPhotos = PRODUCTS.filter((p) => p.fotos.length);
    const picks = (withPhotos.length >= 6 ? withPhotos : [...withPhotos, ...PRODUCTS.filter((p) => !p.fotos.length)]).slice(0, 6);
    $('#instaGrid').innerHTML = picks.map((p, i) =>
      `<a href="https://instagram.com/${esc(STORE.instagram)}" target="_blank" rel="noopener" class="insta__tile" aria-label="Ver no Instagram">
        ${productImage(p, i % p.cores.length, i % 3 ? 0 : 1)}
        <span class="insta__hover"><svg viewBox="0 0 24 24">${SOCIAL.instagram[1]}</svg></span>
      </a>`).join('');
  }

  /* ---------- Menu lateral ---------- */
  function initMenu() {
    $('#menuList').innerHTML = CATEGORIES.map((c) => {
      const n = c.id === 'todos' ? PRODUCTS.length : PRODUCTS.filter((p) => p.categoria === c.id).length;
      return n ? `<a href="#loja" data-menu-cat="${esc(c.id)}">${esc(c.label)}<span>${n}</span></a>` : '';
    }).join('') + '<a href="#" data-open="sizeGuide">Guia de medidas</a><a href="#" class="js-whats">Atendimento</a>';
    $$('#menuList a').forEach((el, i) => el.style.setProperty('--i', i));
    $('#menuBtn').addEventListener('click', () => openDrawer('#menuDrawer'));
    $('#menuList').addEventListener('click', (e) => {
      const a = e.target.closest('[data-menu-cat]');
      if (!a) return;
      e.preventDefault();
      closeDrawers();
      setCat(a.dataset.menuCat);
    });
  }

  /* ---------- Gavetas ---------- */
  function openDrawer(sel) {
    closeDrawers();
    $(sel).classList.add('is-open', 'is-opening');
    setTimeout(() => $(sel).classList.remove('is-opening'), 900);
    $(sel).setAttribute('aria-hidden', 'false');
    $('#scrim').hidden = false;
    document.body.classList.add('lock');
  }
  function closeDrawers() {
    $$('.drawer').forEach((d) => { d.classList.remove('is-open'); d.setAttribute('aria-hidden', 'true'); });
    $('#scrim').hidden = true;
    document.body.classList.remove('lock');
  }

  /* ---------- Página do produto ---------- */
  const pm = { p: null, color: 0, size: null, qty: 1, img: 0 };

  function openProduct(id) {
    const p = byId[id];
    if (!p) return;
    Object.assign(pm, { p, color: 0, size: p.tamanhos.length === 1 ? p.tamanhos[0] : null, qty: 1, img: 0, lastMain: null });
    $('#pmCat').textContent = (CATEGORIES.find((c) => c.id === p.categoria) || {}).label || '';
    $('#pmName').textContent = p.nome;
    const off = offPct(p);
    $('#pmPrice').innerHTML = `
      <span class="now">${brl(p.price)}</span>${p.old ? `<s>${brl(p.old)}</s><span class="off">-${off}%</span>` : ''}
      ${STORE.installments > 1 ? `<p>${installment(p.price)} sem juros</p>` : ''}
      ${STORE.pixDiscount ? `<p><b>${brl(p.price * (1 - STORE.pixDiscount))}</b> no PIX (${Math.round(STORE.pixDiscount * 100)}% de desconto)</p>` : ''}`;
    $('#pmDesc').textContent = p.descricao || '';
    $('#pmSizeError').hidden = true;
    $('#pmShip').innerHTML = '';
    if (state.cep) { $('#pmCep').value = state.cep; renderShipping($('#pmShip'), state.cep, p.price); }
    renderPm();
    const dlg = $('#productModal');
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  function renderPm() {
    const p = pm.p;
    const n = galleryCount(p, pm.color);
    pm.img = Math.min(pm.img, n - 1);
    const key = `${p.id}|${pm.color}|${pm.img}`;
    if (pm.lastMain !== key) { $('#pmMain').innerHTML = productImage(p, pm.color, pm.img); pm.lastMain = key; }
    $('#pmThumbs').innerHTML = n > 1 ? Array.from({ length: n }, (_, i) =>
      `<button class="${i === pm.img ? 'is-active' : ''}" data-img="${i}" aria-label="Imagem ${i + 1}">${productImage(p, pm.color, i)}</button>`).join('') : '';
    $('#pmColorName').textContent = p.cores[pm.color].nome;
    $('#pmColors').closest('.opt').hidden = p.cores.length < 2 && p.cores[0].nome === 'Única';
    $('#pmColors').innerHTML = p.cores.map((c, i) =>
      `<button class="swatch ${i === pm.color ? 'is-active' : ''}" style="background:${esc(c.cor)}" data-color="${i}" aria-label="${esc(c.nome)}" title="${esc(c.nome)}"></button>`).join('');
    $('#pmSizeName').textContent = pm.size || 'selecione';
    $('#pmSizes').innerHTML = p.tamanhos.map((s) => {
      const out = p.esgotados.includes(s);
      return `<button class="size ${s === pm.size ? 'is-active' : ''}" data-size="${esc(s)}" ${out ? 'disabled title="Esgotado"' : ''}>${esc(s)}</button>`;
    }).join('');
    $('#pmQty').textContent = pm.qty;
    const allOut = p.esgotados.length >= p.tamanhos.length;
    $('#pmAdd').disabled = allOut;
    $('#pmAdd').textContent = allOut ? 'Esgotado' : 'Adicionar ao carrinho';
  }
  function initProductModal() {
    const dlg = $('#productModal');
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) return closeDialog(dlg);
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.img) { pm.img = Number(t.dataset.img); renderPm(); }
      else if (t.dataset.color) { pm.color = Number(t.dataset.color); pm.img = 0; renderPm(); }
      else if (t.dataset.size) { pm.size = t.dataset.size; $('#pmSizeError').hidden = true; renderPm(); }
      else if (t.dataset.q) { pm.qty = Math.max(1, Math.min(10, pm.qty + Number(t.dataset.q))); renderPm(); }
    });
    $('#pmAdd').addEventListener('click', () => {
      if (!pm.size) { $('#pmSizeError').hidden = false; return; }
      flyToCart($('#pmMain'));
      addToCart(pm.p.id, pm.color, pm.size, pm.qty);
      closeDialog(dlg);
      setTimeout(() => openDrawer('#cartDrawer'), anim === 'off' ? 0 : 620);
    });
    $('#pmCepBtn').addEventListener('click', () => calcCep($('#pmCep'), $('#pmShip'), pm.p.price * pm.qty));
    bindCepMask($('#pmCep'));
  }

  /* ---------- Frete (estimativa por região do CEP) ---------- */
  const REGIONS = [
    { range: [0, 1], pac: [18.9, 3], sedex: [29.9, 1] },
    { range: [1, 2], pac: [21.9, 4], sedex: [34.9, 2] },
    { range: [2, 3], pac: [24.9, 5], sedex: [39.9, 2] },
    { range: [3, 4], pac: [24.9, 5], sedex: [39.9, 2] },
    { range: [4, 6], pac: [32.9, 8], sedex: [54.9, 4] },
    { range: [6, 7], pac: [36.9, 10], sedex: [62.9, 5] },
    { range: [7, 8], pac: [29.9, 7], sedex: [49.9, 3] },
    { range: [8, 10], pac: [26.9, 6], sedex: [44.9, 3] },
  ];
  function couponFreeShipping() { const c = state.coupon && STORE.coupons[state.coupon]; return c && c.tipo === 'frete'; }
  function quote(cep, subtotal) {
    const d = Number(cep[0]);
    const r = REGIONS.find((x) => d >= x.range[0] && d < x.range[1]);
    const free = (STORE.freeShippingFrom && subtotal >= STORE.freeShippingFrom) || couponFreeShipping();
    return [
      { name: 'PAC', price: free ? 0 : r.pac[0], days: r.pac[1] + 2 },
      { name: 'SEDEX', price: r.sedex[0], days: r.sedex[1] + 1 },
    ];
  }
  function bindCepMask(input) {
    input.addEventListener('input', () => {
      const v = input.value.replace(/\D/g, '').slice(0, 8);
      input.value = v.length > 5 ? `${v.slice(0, 5)}-${v.slice(5)}` : v;
    });
  }
  function calcCep(input, out, subtotal) {
    const cep = input.value.replace(/\D/g, '');
    if (cep.length !== 8) { out.innerHTML = '<p class="hint err">Digite um CEP válido com 8 números.</p>'; return; }
    state.cep = input.value;
    renderShipping(out, state.cep, subtotal);
    renderCart();
  }
  function renderShipping(out, cep, subtotal) {
    out.innerHTML = quote(cep.replace(/\D/g, ''), subtotal).map((o) => `
      <div class="ship-opt"><span>${o.name}<small>Até ${o.days} dias úteis</small></span>
      <b class="${o.price ? '' : 'free'}">${o.price ? brl(o.price) : 'Grátis'}</b></div>`).join('');
  }

  /* ---------- Carrinho ---------- */
  function saveCart() { store.set('ruah.cart', state.cart); store.set('ruah.coupon', state.coupon); }
  function addToCart(id, color, size, qty) {
    const key = `${id}|${color}|${size}`;
    const line = state.cart.find((l) => l.key === key);
    if (line) line.qty = Math.min(10, line.qty + qty);
    else state.cart.push({ key, id, color, size, qty });
    saveCart();
    renderCart();
    const badge = $('#cartCount');
    badge.classList.remove('bump'); void badge.offsetWidth; badge.classList.add('bump');
    toast('Adicionado ao carrinho!');
  }
  function totals() {
    const subtotal = state.cart.reduce((s, l) => s + byId[l.id].price * l.qty, 0);
    const c = state.coupon && STORE.coupons[state.coupon];
    let discount = 0;
    if (c && c.tipo === 'porcentagem') discount = subtotal * (Number(c.valor) || 0) / 100;
    if (c && c.tipo === 'valor') discount = Math.min(subtotal, Number(c.valor) || 0);
    let shipping = null;
    if (state.cep && state.cart.length) shipping = quote(state.cep.replace(/\D/g, ''), subtotal - discount)[0].price;
    const total = subtotal - discount + (shipping || 0);
    const pix = (subtotal - discount) * (1 - STORE.pixDiscount) + (shipping || 0);
    return { subtotal, discount, shipping, total, pix };
  }
  function couponLabel(c) {
    if (c.tipo === 'frete') return 'Frete grátis';
    if (c.tipo === 'valor') return `${brl(c.valor)} de desconto`;
    return `${c.valor}% OFF`;
  }
  function renderCart() {
    const count = state.cart.reduce((s, l) => s + l.qty, 0);
    $('#cartCount').textContent = count;
    const t = totals();
    if (STORE.freeShippingFrom) {
      const left = STORE.freeShippingFrom - (t.subtotal - t.discount);
      const pct = Math.min(100, ((t.subtotal - t.discount) / STORE.freeShippingFrom) * 100);
      $('#shipBar').hidden = false;
      $('#shipBar').innerHTML = left > 0
        ? `Faltam <b>${brl(left)}</b> para ganhar <b>frete grátis</b><div class="ship-bar__track"><div class="ship-bar__fill" style="width:${pct}%"></div></div>`
        : `Você ganhou <b>frete grátis</b> no PAC!<div class="ship-bar__track"><div class="ship-bar__fill" style="width:100%"></div></div>`;
    } else $('#shipBar').hidden = true;

    if (!state.cart.length) {
      $('#cartItems').innerHTML = `<div class="cart-empty"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/></svg>Seu carrinho está vazio.<br><br><button class="btn btn--primary" data-close>Ver produtos</button></div>`;
      $('#cartFoot').hidden = true;
      return;
    }
    $('#cartFoot').hidden = false;
    $('#cartItems').innerHTML = state.cart.map((l) => {
      const p = byId[l.id];
      return `<div class="line" data-key="${esc(l.key)}">
        <div class="line__img">${productImage(p, l.color, 0)}</div>
        <div>
          <p class="line__name">${esc(p.nome)}</p>
          <p class="line__meta">${esc(p.cores[l.color].nome)} · Tam. ${esc(l.size)}</p>
          <div class="qty"><button data-line-q="-1" aria-label="Diminuir">−</button><span>${l.qty}</span><button data-line-q="1" aria-label="Aumentar">+</button></div>
        </div>
        <div><div class="line__price">${brl(p.price * l.qty)}</div><button class="line__remove" data-remove>Remover</button></div>
      </div>`;
    }).join('');
    $('#totals').innerHTML = `
      <dt>Subtotal</dt><dd>${brl(t.subtotal)}</dd>
      ${t.discount ? `<dt>Cupom ${esc(state.coupon)}</dt><dd class="disc">−${brl(t.discount)}</dd>` : ''}
      <dt>Frete${state.cep ? ` (PAC · ${esc(state.cep)})` : ''}</dt><dd>${t.shipping === null ? 'Informe o CEP' : t.shipping ? brl(t.shipping) : 'Grátis'}</dd>
      <dt class="grand">Total</dt><dd class="grand">${brl(t.total)}</dd>
      ${STORE.installments > 1 ? `<dt></dt><dd>${installment(t.total)} sem juros</dd>` : ''}
      ${STORE.pixDiscount ? `<dt></dt><dd class="pix">ou ${brl(t.pix)} no PIX</dd>` : ''}`;
    if (state.cep) $('#cartCep').value = state.cep;
    if (state.coupon) $('#couponInput').value = state.coupon;
  }
  function initCart() {
    $('#cartBtn').addEventListener('click', () => openDrawer('#cartDrawer'));
    $('#cartItems').addEventListener('click', (e) => {
      const line = e.target.closest('.line');
      if (!line) return;
      const l = state.cart.find((x) => x.key === line.dataset.key);
      const q = e.target.closest('[data-line-q]');
      if (q) l.qty += Number(q.dataset.lineQ);
      if (e.target.closest('[data-remove]') || l.qty < 1) state.cart = state.cart.filter((x) => x !== l);
      else l.qty = Math.min(10, l.qty);
      saveCart(); renderCart();
    });
    $('#couponBtn').addEventListener('click', () => {
      const code = $('#couponInput').value.trim().toUpperCase();
      const msg = $('#couponMsg');
      if (!code) { state.coupon = null; msg.textContent = ''; msg.className = 'hint'; }
      else if (STORE.coupons[code]) { state.coupon = code; msg.textContent = `Cupom aplicado: ${couponLabel(STORE.coupons[code])}`; msg.className = 'hint ok'; }
      else { msg.textContent = 'Cupom inválido ou expirado.'; msg.className = 'hint err'; return; }
      saveCart(); renderCart();
    });
    bindCepMask($('#cartCep'));
    $('#cartCepBtn').addEventListener('click', () => {
      const cep = $('#cartCep').value.replace(/\D/g, '');
      if (cep.length !== 8) { toast('Digite um CEP válido'); return; }
      state.cep = $('#cartCep').value;
      renderCart();
    });
    $('#checkoutBtn').addEventListener('click', checkout);
  }
  function whatsUrl(text) { return `https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(text)}`; }
  function checkout() {
    if (!state.cep) { toast('Informe seu CEP para calcular o frete'); $('#cartCep').focus(); return; }
    const t = totals();
    const lines = state.cart.map((l) => {
      const p = byId[l.id];
      return `• ${l.qty}x ${p.nome} — ${p.cores[l.color].nome}, tam. ${l.size} — ${brl(p.price * l.qty)}`;
    });
    const msg = [
      `Olá! Quero finalizar meu pedido na ${STORE.name}:`, '', ...lines, '',
      `Subtotal: ${brl(t.subtotal)}`,
      t.discount ? `Cupom ${state.coupon}: −${brl(t.discount)}` : null,
      `Frete PAC (CEP ${state.cep}): ${t.shipping ? brl(t.shipping) : 'Grátis'}`,
      `Total: ${brl(t.total)}${STORE.pixDiscount ? ` (ou ${brl(t.pix)} no PIX)` : ''}`,
    ].filter((x) => x !== null).join('\n');
    window.open(whatsUrl(msg), '_blank', 'noopener');
  }

  /* ---------- Animações ---------- */
  let io = null;
  function reveal(els) {
    if (anim === 'off') return;
    if (!io && 'IntersectionObserver' in window) {
      io = new IntersectionObserver((ents) => ents.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      }), { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    }
    els.forEach((el, i) => {
      el.classList.add('reveal');
      el.style.setProperty('--d', `${(i % 4) * 80}ms`);
      if (io) io.observe(el); else el.classList.add('is-in');
    });
  }
  function enterCards(box) {
    if (anim === 'off') return;
    [...box.children].forEach((c, i) => { c.style.setProperty('--d', `${Math.min(i, 11) * 45}ms`); c.classList.add('card--enter'); });
  }
  function moveIndicator() {
    const ind = $('.chips__ind'), a = $('#chips .chip.is-active');
    if (!ind) return;
    if (!a) { ind.style.opacity = 0; return; }
    Object.assign(ind.style, { opacity: 1, width: a.offsetWidth + 'px', height: a.offsetHeight + 'px', transform: `translate(${a.offsetLeft}px, ${a.offsetTop}px)` });
  }
  function closeDialog(d) {
    if (!d || !d.open || d.classList.contains('is-closing')) return;
    if (anim === 'off') return d.close();
    d.classList.add('is-closing');
    setTimeout(() => { d.classList.remove('is-closing'); d.close(); }, 210);
  }
  function flyToCart(from) {
    if (anim === 'off' || !from) return;
    const a = from.getBoundingClientRect(), b = $('#cartBtn').getBoundingClientRect();
    const g = document.createElement('div');
    g.className = 'fly';
    g.innerHTML = from.innerHTML;
    Object.assign(g.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
    document.body.appendChild(g);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    g.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1, borderRadius: '8px' },
      { transform: `translate(${dx * .55}px, ${dy * .35}px) scale(.45)`, opacity: .95, borderRadius: '24px', offset: .55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.05)`, opacity: .4, borderRadius: '50%' },
    ], { duration: 760, easing: 'cubic-bezier(.55,0,.35,1)' }).onfinish = () => g.remove();
  }
  function initAnimations() {
    reveal($$('.section__head, #rail .card, .perk, .insta__head, .insta__tile, .brand-banner__text, .footer > *'));
    // efeito de toque (ondinha) nos botões
    document.addEventListener('pointerdown', (e) => {
      if (anim === 'off') return;
      const t = e.target.closest('.btn, .chip, .quick, .size');
      if (!t || t.disabled) return;
      const r = t.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2.2;
      const s = document.createElement('span');
      s.className = 'ripple';
      Object.assign(s.style, { width: d + 'px', height: d + 'px', left: (e.clientX - r.left - d / 2) + 'px', top: (e.clientY - r.top - d / 2) + 'px' });
      t.appendChild(s);
      setTimeout(() => s.remove(), 650);
    });
    // inclinação 3D dos cards seguindo o mouse
    if (anim === 'full' && matchMedia('(hover: hover)').matches) {
      let last = null;
      document.addEventListener('pointermove', (e) => {
        const m = e.target.closest && e.target.closest('.card__media');
        if (last && last !== m) { last.style.transform = ''; last = null; }
        if (!m) return;
        const r = m.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        m.style.transform = `translateY(-6px) perspective(900px) rotateX(${(-y * 7).toFixed(2)}deg) rotateY(${(x * 7).toFixed(2)}deg)`;
        m.style.setProperty('--gx', `${(x + .5) * 100}%`); m.style.setProperty('--gy', `${(y + .5) * 100}%`);
        last = m;
      }, { passive: true });
    }
    // abrir/fechar descrições com altura animada
    $$('details.acc').forEach((d) => {
      d.querySelector('summary').addEventListener('click', (e) => {
        if (anim === 'off') return;
        e.preventDefault();
        const p = d.querySelector('p');
        if (d.open) {
          p.animate([{ height: p.offsetHeight + 'px', opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 240, easing: 'ease' }).onfinish = () => { d.open = false; };
        } else {
          d.open = true;
          p.animate([{ height: '0px', opacity: 0 }, { height: p.offsetHeight + 'px', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
      });
    });
    requestAnimationFrame(() => document.body.classList.add('is-ready'));
  }

  /* ---------- Utilidades ---------- */
  let toastTimer;
  function toast(text) {
    const t = $('#toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }
  function initGlobal() {
    document.addEventListener('click', (e) => {
      const cat = e.target.closest('[data-cat]');
      if (cat) { setCat(cat.dataset.cat); return; }
      const quick = e.target.closest('[data-quick]');
      const cardEl = e.target.closest('.card');
      if (quick) { e.stopPropagation(); openProduct(quick.dataset.quick); return; }
      if (cardEl) { openProduct(cardEl.dataset.id); return; }
      const open = e.target.closest('[data-open]');
      if (open) { e.preventDefault(); closeDrawers(); $('#' + open.dataset.open).showModal(); return; }
      if (e.target.closest('[data-close]')) {
        const dlg = e.target.closest('dialog');
        if (dlg) closeDialog(dlg); else closeDrawers();
        return;
      }
      if (e.target.closest('.js-whats')) {
        e.preventDefault();
        window.open(whatsUrl(`Olá! Vim pelo site da ${STORE.name}.`), '_blank', 'noopener');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawers();
      if (e.key === 'Enter' && e.target.classList?.contains('card')) openProduct(e.target.dataset.id);
    });
    $('#scrim').addEventListener('click', closeDrawers);
    $('#sizeGuide').addEventListener('click', (e) => { if (e.target.id === 'sizeGuide') closeDialog(e.target); });
    $$('dialog').forEach((d) => d.addEventListener('cancel', (e) => { e.preventDefault(); closeDialog(d); }));
    if (!isPreview && !store.get('ruah.cookies', false) && (D.textos || {}).avisoCookies) $('#cookie').hidden = false;
    $('#cookieOk').addEventListener('click', () => { $('#cookie').hidden = true; store.set('ruah.cookies', true); });
  }

  /* ---------- Início ---------- */
  function boot(data) {
    normalize(data);
    applyVisual();
    renderTexts();
    initHeader();
    initHero();
    initChips();
    renderGrid();
    renderRail();
    initBrandBanner();
    initInsta();
    initMenu();
    initProductModal();
    initCart();
    initGlobal();
    renderCart();
    initAnimations();
    booted = true;
  }

  /* Prévia ao vivo dentro do painel (admin.html) */
  if (isPreview) {
    let booted = false;
    window.addEventListener('message', (e) => {
      if (e.source !== window.parent || !e.data || e.data.type !== 'ruah:data' || booted) return;
      booted = true;
      boot(e.data.data);
      if (e.data.scroll) window.scrollTo(0, e.data.scroll);
      if (e.data.open) openProduct(e.data.open);
      if (typeof e.data.slide === 'number') goSlide(e.data.slide, false);
    });
    let tick;
    window.addEventListener('scroll', () => {
      clearTimeout(tick);
      tick = setTimeout(() => window.parent.postMessage({ type: 'ruah:scroll', y: window.scrollY }, '*'), 150);
    }, { passive: true });
    window.parent.postMessage({ type: 'ruah:ready' }, '*');
    setTimeout(() => { if (!booted) { booted = true; boot(window.LOJA_DADOS); } }, 2500);
  } else {
    boot(window.LOJA_DADOS);
  }
})();
