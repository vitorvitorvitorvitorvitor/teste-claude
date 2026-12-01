/* ==========================================================
   Loja RUAH — lógica da loja (vitrine, produto, carrinho)
   ========================================================== */
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const brl = (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const byId = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

  /* Armazenamento seguro (pode falhar em aba anônima) */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  };

  const state = {
    cat: 'todos',
    query: '',
    cart: store.get('ruah.cart', []),
    coupon: store.get('ruah.coupon', null),
    cep: null,
  };

  /* ---------- Imagens do produto ---------- */
  function productImage(p, colorIdx = 0, view = 'front', bare = false) {
    if (p.images && p.images.length) {
      const src = p.images[view === 'back' ? 1 : 0] || p.images[0];
      return `<img src="${src}" alt="${p.name}" loading="lazy" style="width:100%;height:100%;object-fit:cover">`;
    }
    const c = p.colors[colorIdx] || p.colors[0];
    return Art.garment({ kind: p.cat, color: c.hex, ink: c.ink, bg: p.bg, design: p.design, view, bare, label: `${p.name} ${c.name}` });
  }

  const offPct = (p) => (p.old ? Math.round((1 - p.price / p.old) * 100) : 0);
  const installment = (v) => `${STORE.installments}x de <b>${brl(v / STORE.installments)}</b>`;

  /* ---------- Cabeçalho ---------- */
  function initHeader() {
    const text = Array(12).fill(`<span>${STORE.marquee}</span>`).join('');
    $('#marquee').innerHTML = text + text;

    const header = $('#header');
    const onScroll = () => header.classList.toggle('is-solid', window.scrollY > 30);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });

    const doSearch = (q) => {
      state.query = q.trim().toLowerCase();
      renderGrid();
      if (state.query) document.getElementById('loja').scrollIntoView({ behavior: 'smooth' });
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
  const SLIDES = [
    {
      bg: '#e9e3dc', fg: '#0f3244', accent: '#2e6a82', lace: '#12394b', eyebrow: 'Nova coleção',
      title: 'Sopro de <em>vida</em>', cta: 'Comprar agora', cat: 'todos',
      product: 'paz', color: 0, view: 'back',
    },
    {
      bg: '#12394b', fg: '#ebe5de', accent: '#a9c7d2', lace: '#ebe5de', eyebrow: 'Lançamento', dark: true,
      title: 'Oversized <em>Luz do Mundo</em>', cta: 'Ver oversized', cat: 'oversized',
      product: 'luz-do-mundo', color: 1, view: 'back',
    },
    {
      bg: '#ddd5cb', fg: '#0f3244', accent: '#2e6a82', lace: '#12394b', eyebrow: 'Primeira compra',
      title: 'Cupom <em>RUAH10</em>', cta: 'Usar meu cupom', cat: 'todos',
      product: 'graca', color: 0, view: 'back',
    },
  ];
  let slideIdx = 0, slideTimer;

  function initHero() {
    $('#heroTrack').innerHTML = SLIDES.map((s, i) => {
      const p = byId[s.product];
      return `<article class="slide" style="--slide-bg:${s.bg};--slide-fg:${s.fg};--slide-accent:${s.accent}" aria-label="Slide ${i + 1} de ${SLIDES.length}">
        <div class="slide__deco">${Art.banner(17 + i * 31, [s.lace], 6, s.dark ? .16 : .2)}</div>
        <div class="slide__content">
          <span class="slide__eyebrow">${s.eyebrow}</span>
          <h1>${s.title}</h1>
          <div class="slide__tee">${productImage(p, s.color, s.view, true)}</div>
          <button class="btn btn--primary" data-cat="${s.cat}" ${s.dark ? 'style="background:#ebe5de;color:#12394b"' : ''}>${s.cta}</button>
        </div>
      </article>`;
    }).join('');
    $('#heroDots').innerHTML = SLIDES.map((_, i) => `<button aria-label="Ir para o slide ${i + 1}"></button>`).join('');
    $$('#heroDots button').forEach((b, i) => b.addEventListener('click', () => goSlide(i)));
    $('#heroPrev').addEventListener('click', () => goSlide(slideIdx - 1));
    $('#heroNext').addEventListener('click', () => goSlide(slideIdx + 1));

    // arrastar no celular
    let x0 = null;
    const hero = $('#hero');
    hero.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
    hero.addEventListener('touchend', (e) => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 40) goSlide(slideIdx + (dx < 0 ? 1 : -1));
      x0 = null;
    });
    goSlide(0);
  }
  function goSlide(i) {
    slideIdx = (i + SLIDES.length) % SLIDES.length;
    $('#heroTrack').style.transform = `translateX(-${slideIdx * 100}%)`;
    $$('#heroDots button').forEach((b, k) => b.classList.toggle('is-active', k === slideIdx));
    clearTimeout(slideTimer);
    slideTimer = setTimeout(() => goSlide(slideIdx + 1), 6000);
  }

  /* ---------- Vitrine ---------- */
  function card(p) {
    const off = offPct(p);
    const allOut = p.soldOut && p.soldOut.length >= p.sizes.length;
    return `<article class="card" data-id="${p.id}" tabindex="0" aria-label="${p.name}">
      <div class="card__media">
        ${off ? `<span class="badge">${off}% OFF</span>` : ''}
        ${p.isNew ? '<span class="badge badge--new">NOVO</span>' : ''}
        <div class="card__img card__img--front">${productImage(p, 0, 'back')}</div>
        <div class="card__img card__img--back">${productImage(p, 0, 'front')}</div>
        ${allOut ? '<div class="card__out">Esgotado</div>' : ''}
        <button class="quick" data-quick="${p.id}" aria-label="Comprar ${p.name}"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/></svg></button>
      </div>
      <h3 class="card__name">${p.name}</h3>
      <div class="card__price"><b>${brl(p.price)}</b>${p.old ? `<s>${brl(p.old)}</s>` : ''}</div>
      <div class="card__inst">${installment(p.price)}</div>
      <div class="card__pix">${brl(p.price * (1 - STORE.pixDiscount))} no PIX</div>
    </article>`;
  }

  function initChips() {
    $('#chips').innerHTML = CATEGORIES.map((c) => `<button class="chip" role="tab" data-chip="${c.id}">${c.label}</button>`).join('');
    $('#chips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-chip]');
      if (b) setCat(b.dataset.chip, false);
    });
  }

  function setCat(cat, scroll = true) {
    state.cat = cat;
    state.query = '';
    $('#searchInput').value = '';
    $('#mSearchInput').value = '';
    renderGrid();
    if (scroll) document.getElementById('loja').scrollIntoView({ behavior: 'smooth' });
  }

  function renderGrid() {
    let list = PRODUCTS.filter((p) => state.cat === 'todos' || p.cat === state.cat);
    if (state.query) {
      const q = state.query.normalize('NFD').replace(/[̀-ͯ]/g, '');
      list = PRODUCTS.filter((p) => {
        const hay = [p.name, p.desc, p.cat, ...p.colors.map((c) => c.name)].join(' ').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
        return hay.includes(q);
      });
    }
    $('#grid').innerHTML = list.map(card).join('');
    $('#emptyMsg').hidden = list.length > 0;
    $$('#chips .chip').forEach((b) => b.classList.toggle('is-active', !state.query && b.dataset.chip === state.cat));
    const cat = CATEGORIES.find((c) => c.id === state.cat);
    $('#gridTitle').textContent = state.query
      ? `Resultados para “${state.query}”`
      : state.cat === 'todos' ? 'Todo o site com descontos!' : cat.label;
  }

  function renderRail() {
    const list = [...PRODUCTS].sort((a, b) => (b.isNew - a.isNew) || (b.sales - a.sales)).slice(0, 8);
    $('#rail').innerHTML = list.map(card).join('');
    $$('[data-scroll]').forEach((b) => b.addEventListener('click', () => {
      const rail = $('#rail');
      rail.scrollBy({ left: rail.clientWidth * 0.75 * Number(b.dataset.scroll), behavior: 'smooth' });
    }));
  }

  /* Mosaico do Instagram (artes dos produtos até você ligar o feed real) */
  function initInsta() {
    const picks = ['paz', 'luz-do-mundo', 'amada', 'moletom-ide', 'graca', 'sal-da-terra'];
    $('#instaGrid').innerHTML = picks.map((id, i) =>
      `<a href="https://instagram.com/${STORE.instagram}" target="_blank" rel="noopener" class="insta__tile" aria-label="Ver no Instagram">
        ${productImage(byId[id], i % 2, i % 3 ? 'back' : 'front')}
        <span class="insta__hover"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/></svg></span>
      </a>`).join('');
  }

  function initBrandBanner() {
    $('#brandArt').innerHTML = Art.banner(7, ['#ebe5de'], 7, .14);
  }

  /* ---------- Menu lateral ---------- */
  function initMenu() {
    $('#menuList').innerHTML = CATEGORIES.map((c) => {
      const n = c.id === 'todos' ? PRODUCTS.length : PRODUCTS.filter((p) => p.cat === c.id).length;
      return `<a href="#loja" data-menu-cat="${c.id}">${c.label}<span>${n}</span></a>`;
    }).join('') + '<a href="#" data-open="sizeGuide">Guia de medidas</a><a href="#" class="js-whats">Atendimento</a>';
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
    $(sel).classList.add('is-open');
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
  const pm = { p: null, color: 0, size: null, qty: 1, view: 'back' };

  function openProduct(id) {
    const p = byId[id];
    if (!p) return;
    Object.assign(pm, { p, color: 0, size: null, qty: 1, view: 'back' });
    $('#pmCat').textContent = CATEGORIES.find((c) => c.id === p.cat).label;
    $('#pmName').textContent = p.name;
    const off = offPct(p);
    $('#pmPrice').innerHTML = `
      <span class="now">${brl(p.price)}</span>${p.old ? `<s>${brl(p.old)}</s><span class="off">-${off}%</span>` : ''}
      <p>${installment(p.price)} sem juros</p>
      <p><b>${brl(p.price * (1 - STORE.pixDiscount))}</b> no PIX (${Math.round(STORE.pixDiscount * 100)}% de desconto)</p>`;
    $('#pmDesc').textContent = p.desc;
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
    $('#pmMain').innerHTML = productImage(p, pm.color, pm.view);
    $('#pmThumbs').innerHTML = ['back', 'front'].map((v) =>
      `<button class="${v === pm.view ? 'is-active' : ''}" data-view="${v}" aria-label="${v === 'back' ? 'Costas' : 'Frente'}">${productImage(p, pm.color, v)}</button>`).join('');
    $('#pmColorName').textContent = p.colors[pm.color].name;
    $('#pmColors').innerHTML = p.colors.map((c, i) =>
      `<button class="swatch ${i === pm.color ? 'is-active' : ''}" style="background:${c.hex}" data-color="${i}" aria-label="${c.name}" title="${c.name}"></button>`).join('');
    $('#pmSizeName').textContent = pm.size || 'selecione';
    $('#pmSizes').innerHTML = p.sizes.map((s) => {
      const out = (p.soldOut || []).includes(s);
      return `<button class="size ${s === pm.size ? 'is-active' : ''}" data-size="${s}" ${out ? 'disabled title="Esgotado"' : ''}>${s}</button>`;
    }).join('');
    $('#pmQty').textContent = pm.qty;
  }

  function initProductModal() {
    const dlg = $('#productModal');
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) return dlg.close();
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.view) { pm.view = t.dataset.view; renderPm(); }
      else if (t.dataset.color) { pm.color = Number(t.dataset.color); renderPm(); }
      else if (t.dataset.size) { pm.size = t.dataset.size; $('#pmSizeError').hidden = true; renderPm(); }
      else if (t.dataset.q) { pm.qty = Math.max(1, Math.min(10, pm.qty + Number(t.dataset.q))); renderPm(); }
    });
    $('#pmAdd').addEventListener('click', () => {
      if (!pm.size) { $('#pmSizeError').hidden = false; return; }
      addToCart(pm.p.id, pm.color, pm.size, pm.qty);
      dlg.close();
      openDrawer('#cartDrawer');
    });
    $('#pmCepBtn').addEventListener('click', () => calcCep($('#pmCep'), $('#pmShip'), pm.p.price * pm.qty));
    bindCepMask($('#pmCep'));
  }

  /* ---------- Frete (simulação por região do CEP) ---------- */
  const REGIONS = [
    { range: [0, 1], name: 'SP Capital', pac: [18.9, 3], sedex: [29.9, 1] },
    { range: [1, 2], name: 'SP Interior', pac: [21.9, 4], sedex: [34.9, 2] },
    { range: [2, 3], name: 'RJ / ES', pac: [24.9, 5], sedex: [39.9, 2] },
    { range: [3, 4], name: 'MG', pac: [24.9, 5], sedex: [39.9, 2] },
    { range: [4, 6], name: 'BA / SE / PE / AL / PB / RN', pac: [32.9, 8], sedex: [54.9, 4] },
    { range: [6, 7], name: 'Norte / CE / PI / MA', pac: [36.9, 10], sedex: [62.9, 5] },
    { range: [7, 8], name: 'Centro-Oeste / TO', pac: [29.9, 7], sedex: [49.9, 3] },
    { range: [8, 10], name: 'Sul', pac: [26.9, 6], sedex: [44.9, 3] },
  ];
  function quote(cep, subtotal) {
    const d = Number(cep[0]);
    const r = REGIONS.find((x) => d >= x.range[0] && d < x.range[1]);
    const free = subtotal >= STORE.freeShippingFrom || (state.coupon && STORE.coupons[state.coupon]?.type === 'shipping');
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
    const discount = c && c.type === 'percent' ? subtotal * c.value : 0;
    let shipping = null;
    if (state.cep && state.cart.length) shipping = quote(state.cep.replace(/\D/g, ''), subtotal)[0].price;
    const total = subtotal - discount + (shipping || 0);
    const pix = (subtotal - discount) * (1 - STORE.pixDiscount) + (shipping || 0);
    return { subtotal, discount, shipping, total, pix };
  }

  function renderCart() {
    const count = state.cart.reduce((s, l) => s + l.qty, 0);
    $('#cartCount').textContent = count;
    const t = totals();

    const left = STORE.freeShippingFrom - (t.subtotal - t.discount);
    const pct = Math.min(100, ((t.subtotal - t.discount) / STORE.freeShippingFrom) * 100);
    $('#shipBar').innerHTML = left > 0
      ? `Faltam <b>${brl(left)}</b> para ganhar <b>frete grátis</b><div class="ship-bar__track"><div class="ship-bar__fill" style="width:${pct}%"></div></div>`
      : `🎉 Você ganhou <b>frete grátis</b> no PAC!<div class="ship-bar__track"><div class="ship-bar__fill" style="width:100%"></div></div>`;

    if (!state.cart.length) {
      $('#cartItems').innerHTML = `<div class="cart-empty"><svg viewBox="0 0 24 24"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V7a3 3 0 0 1 6 0v1"/></svg>Seu carrinho está vazio.<br><br><button class="btn btn--primary" data-close>Ver produtos</button></div>`;
      $('#cartFoot').hidden = true;
      return;
    }
    $('#cartFoot').hidden = false;
    $('#cartItems').innerHTML = state.cart.map((l) => {
      const p = byId[l.id];
      return `<div class="line" data-key="${l.key}">
        <div class="line__img">${productImage(p, l.color, 'back')}</div>
        <div>
          <p class="line__name">${p.name}</p>
          <p class="line__meta">${p.colors[l.color].name} · Tam. ${l.size}</p>
          <div class="qty"><button data-line-q="-1" aria-label="Diminuir">−</button><span>${l.qty}</span><button data-line-q="1" aria-label="Aumentar">+</button></div>
        </div>
        <div><div class="line__price">${brl(p.price * l.qty)}</div><button class="line__remove" data-remove>Remover</button></div>
      </div>`;
    }).join('');

    $('#totals').innerHTML = `
      <dt>Subtotal</dt><dd>${brl(t.subtotal)}</dd>
      ${t.discount ? `<dt>Cupom ${state.coupon}</dt><dd class="disc">−${brl(t.discount)}</dd>` : ''}
      <dt>Frete${state.cep ? ` (PAC · ${state.cep})` : ''}</dt><dd>${t.shipping === null ? 'Informe o CEP' : t.shipping ? brl(t.shipping) : 'Grátis'}</dd>
      <dt class="grand">Total</dt><dd class="grand">${brl(t.total)}</dd>
      <dt></dt><dd>${installment(t.total)} sem juros</dd>
      <dt></dt><dd class="pix">ou ${brl(t.pix)} no PIX</dd>`;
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
      else if (STORE.coupons[code]) { state.coupon = code; msg.textContent = `Cupom aplicado: ${STORE.coupons[code].label}`; msg.className = 'hint ok'; }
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

  /* Finaliza o pedido enviando o resumo para o WhatsApp da loja */
  function checkout() {
    if (!state.cep) { toast('Informe seu CEP para calcular o frete'); $('#cartCep').focus(); return; }
    const t = totals();
    const lines = state.cart.map((l) => {
      const p = byId[l.id];
      return `• ${l.qty}x ${p.name} — ${p.colors[l.color].name}, tam. ${l.size} — ${brl(p.price * l.qty)}`;
    });
    const msg = [
      `Olá! Quero finalizar meu pedido na ${STORE.name}:`, '', ...lines, '',
      `Subtotal: ${brl(t.subtotal)}`,
      t.discount ? `Cupom ${state.coupon}: −${brl(t.discount)}` : null,
      `Frete PAC (CEP ${state.cep}): ${t.shipping ? brl(t.shipping) : 'Grátis'}`,
      `Total: ${brl(t.total)} (ou ${brl(t.pix)} no PIX)`,
    ].filter((x) => x !== null).join('\n');
    window.open(`https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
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
        if (dlg) dlg.close(); else closeDrawers();
        return;
      }
      if (e.target.closest('.js-whats')) {
        e.preventDefault();
        window.open(`https://wa.me/${STORE.whatsapp}?text=${encodeURIComponent(`Olá! Vim pelo site da ${STORE.name}.`)}`, '_blank', 'noopener');
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeDrawers();
      if (e.key === 'Enter' && e.target.classList?.contains('card')) openProduct(e.target.dataset.id);
    });
    $('#scrim').addEventListener('click', closeDrawers);
    $('#sizeGuide').addEventListener('click', (e) => { if (e.target.id === 'sizeGuide') e.target.close(); });

    if (!store.get('ruah.cookies', false)) $('#cookie').hidden = false;
    $('#cookieOk').addEventListener('click', () => { $('#cookie').hidden = true; store.set('ruah.cookies', true); });
  }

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
})();
