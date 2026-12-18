/* ══════════════════════════════════════════════
   BOXERA.PE · lógica de la tienda (demo estática)
   Carrito, cupón, checkout, cuentas y panel viven
   en localStorage. Al migrar a Shopify, todo esto
   lo reemplaza el checkout y el admin de Shopify.
   ══════════════════════════════════════════════ */
(() => {
'use strict';

/* ───────── utilidades ───────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smooth = (p, a, b) => { const t = clamp((p - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const fmt = n => 'S/ ' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('bx_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem('bx_' + k, JSON.stringify(v)); } catch {} },
};
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const wa = text => `https://wa.me/${BRAND.whatsapp}?text=${encodeURIComponent(text)}`;
const byId = id => PRODUCTS.find(p => p.id === id);
const minPrice = p => Math.min(...p.caps.map(c => c.price));
const catName = id => (CATEGORIES.find(c => c.id === id) || {}).name || 'Tienda';
const isDevice = p => p.cat !== 'accesorios';
// Silueta de respaldo por categoría (si la foto no carga). Reemplazar por fotos propias en Shopify.
const PH_SHAPES = {
  watch: '<rect x="38" y="8" width="24" height="16" rx="4" fill="#dfe3ff"/><rect x="38" y="76" width="24" height="16" rx="4" fill="#dfe3ff"/><rect x="30" y="22" width="40" height="56" rx="12" fill="#1a1e4a" stroke="url(#g)" stroke-width="3"/><rect x="71" y="38" width="4" height="10" rx="2" fill="url(#g)"/><text x="50" y="55" font-family="Arial" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">10:09</text>',
  accesorios: '<g transform="rotate(-38 50 50)"><rect x="45" y="6" width="10" height="78" rx="5" fill="#f4f5fb" stroke="#c9cde6" stroke-width="1.5"/><path d="M45 84 L50 96 L55 84 Z" fill="#c9cde6"/><rect x="45" y="20" width="10" height="3" fill="url(#g)"/></g>',
  samsung: '<rect x="30" y="8" width="40" height="84" rx="7" fill="#1a1e4a" stroke="url(#g)" stroke-width="3"/><circle cx="40" cy="20" r="4" fill="#0a0c1f" stroke="#9aa0c8"/><circle cx="40" cy="31" r="4" fill="#0a0c1f" stroke="#9aa0c8"/><circle cx="40" cy="42" r="4" fill="#0a0c1f" stroke="#9aa0c8"/><circle cx="51" cy="25" r="2" fill="#9aa0c8"/>',
  mac: '<rect x="18" y="22" width="64" height="42" rx="4" fill="#1a1e4a" stroke="url(#g)" stroke-width="3"/><path d="M8 68 H92 L88 76 H12 Z" fill="#c9cde6"/>',
  def: '<rect x="32" y="12" width="36" height="76" rx="9" fill="#1a1e4a" stroke="url(#g)" stroke-width="3"/>'
};
const phFor = cat => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3d63f5"/><stop offset="1" stop-color="#f5196e"/></linearGradient></defs>${PH_SHAPES[cat] || PH_SHAPES.def}</svg>`);
window.bxImgFail = img => { img.onerror = null; img.src = phFor(img.dataset.cat); img.classList.add('ph'); };
const imgTag = (src, cat, alt, cls = '') => src
  ? `<img class="${cls}" src="${src}" alt="${alt}" data-cat="${cat}" loading="lazy" decoding="async" onerror="bxImgFail(this)">`
  : `<img class="${cls} ph" src="${phFor(cat)}" alt="${alt}" data-cat="${cat}">`;
const img = (p, cls = '') => imgTag(p.img, p.cat, esc(p.name), cls);
async function hash(s) {
  try {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('boxera:' + s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  } catch { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return 'x' + h; }
}
let toastT;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2800);
}
const icon = {
  gift: '<svg viewBox="0 0 24 24"><path d="M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7c-1.5-3-5-3.5-5-1s3.5 1 5 1c1.5 0 5 1.5 5-1s-3.5-2-5 1"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  shield: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
  cart: '<svg viewBox="0 0 24 24"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6.2"/><circle cx="10" cy="20.5" r="1.2"/><circle cx="17" cy="20.5" r="1.2"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>',
};

/* ───────── estado ───────── */
let cart = store.get('cart', []);
let coupon = store.get('coupon', null);
const users = () => store.get('users', {});
const session = () => store.get('session', null);
const me = () => { const s = session(); return s ? users()[s] || null : null; };

/* ───────── carrito ───────── */
function cartTotals() {
  const sub = cart.reduce((a, i) => a + i.price * i.qty, 0);
  const hasDevice = cart.some(i => isDevice(byId(i.id) || {}));
  let disc = 0;
  if (coupon === BRAND.coupon && sub >= BRAND.couponMin) disc = BRAND.couponValue;
  const freeShip = hasDevice || sub >= 500;
  return { sub, disc, hasDevice, freeShip, total: Math.max(0, sub - disc) };
}
function saveCart() { store.set('cart', cart); store.set('coupon', coupon); renderCart(); }
function addToCart(id, capLabel, color, qty = 1, silent) {
  const p = byId(id); if (!p) return;
  const c = p.caps.find(x => x.label === capLabel) || p.caps[0];
  const col = color || p.colors[0];
  const key = `${id}|${c.label}|${col}`;
  const ex = cart.find(i => i.key === key);
  if (ex) ex.qty = Math.min(5, ex.qty + qty); else cart.push({ key, id, cap: c.label, color: col, price: c.price, qty });
  saveCart();
  const cc = $('#cartCount'); cc.classList.remove('bump'); void cc.offsetWidth; cc.classList.add('bump');
  if (!silent) { toast(`${p.name} agregado al carrito`); openCart(); }
}
function renderCart() {
  const n = cart.reduce((a, i) => a + i.qty, 0);
  const cc = $('#cartCount'); cc.textContent = n; cc.classList.toggle('show', n > 0);
  const t = cartTotals();
  const meter = $('#shipMeter');
  if (!cart.length) meter.innerHTML = '';
  else if (t.freeShip) meter.innerHTML = `<b style="color:var(--ok)">¡Tu envío es gratis!</b> Delivery en Lima o envío a provincia.<div class="bar"><i style="transform:scaleX(1)"></i></div>`;
  else meter.innerHTML = `Agrega ${fmt(500 - t.sub)} más o cualquier equipo y el envío es gratis.<div class="bar"><i style="transform:scaleX(${(t.sub / 500).toFixed(3)})"></i></div>`;
  $('#cartItems').innerHTML = cart.length ? cart.map(itemRow).join('') :
    `<div class="empty">${icon.cart}<p>Tu carrito está vacío.</p><p class="small">Tu próximo unboxing te espera.</p><a class="btn btn-pink" href="#/tienda" style="margin-top:20px">Ver productos</a></div>`;
  $('#cartFoot').innerHTML = cart.length ? `
    <div class="coupon-row"><input id="cpIn" placeholder="Código de descuento" value="${esc(coupon || '')}" aria-label="Código de descuento"><button class="btn btn-ghost" id="cpBtn">Aplicar</button></div>
    ${couponMsg(t)}
    <div class="sum-row"><span>Subtotal</span><span>${fmt(t.sub)}</span></div>
    ${t.disc ? `<div class="sum-row disc"><span>Descuento ${esc(coupon)}</span><span>−${fmt(t.disc)}</span></div>` : ''}
    <div class="sum-row"><span>Envío</span><span>${t.freeShip ? 'Gratis' : 'Se calcula al pagar'}</span></div>
    <div class="sum-row total"><span>Total</span><span>${fmt(t.total)}</span></div>
    <a class="btn btn-pink full" href="#/checkout" data-close>Ir a pagar</a>
    <button class="btn btn-ghost full" data-close>Seguir comprando</button>` : '';
  const cpBtn = $('#cpBtn'); if (cpBtn) cpBtn.onclick = () => applyCoupon($('#cpIn').value);
}
function couponMsg(t) {
  if (!coupon) return '';
  if (coupon !== BRAND.coupon) return `<p class="form-err">Ese código no existe.</p>`;
  if (!t.disc) return `<p class="coupon-ok" style="color:var(--warn)">${esc(coupon)} se activa en compras desde ${fmt(BRAND.couponMin)}.</p>`;
  return `<p class="coupon-ok">Código ${esc(coupon)} aplicado.</p>`;
}
function applyCoupon(v) {
  coupon = (v || '').trim().toUpperCase() || null;
  saveCart();
  if (location.hash.startsWith('#/checkout')) route();
}
function itemRow(i) {
  const p = byId(i.id); if (!p) return '';
  return `<div class="ci" data-key="${esc(i.key)}">
    <div class="tile">${img(p)}</div>
    <div><b>${esc(p.name)}</b><span class="opt">${esc(i.cap)} · ${esc(i.color)}</span>
      <div class="qty"><button data-q="-1" aria-label="Quitar uno">−</button><span>${i.qty}</span><button data-q="1" aria-label="Agregar uno">+</button></div></div>
    <div class="right"><span class="lp">${fmt(i.price * i.qty)}</span><button class="rm" data-rm>Quitar</button></div></div>`;
}
document.addEventListener('click', e => {
  const row = e.target.closest('.ci[data-key]'); if (!row) return;
  const it = cart.find(i => i.key === row.dataset.key); if (!it) return;
  if (e.target.closest('[data-q]')) { it.qty = clamp(it.qty + Number(e.target.closest('[data-q]').dataset.q), 0, 5); if (!it.qty) cart = cart.filter(x => x !== it); saveCart(); if (location.hash === '#/checkout') route(); }
  if (e.target.closest('[data-rm]')) { cart = cart.filter(x => x !== it); saveCart(); if (location.hash === '#/checkout') route(); }
});

/* ───────── modales y cajón ───────── */
let lastFocus = null;
function openLayer(el) { lastFocus = document.activeElement; el.hidden = false; document.documentElement.style.overflow = 'hidden'; setTimeout(() => { const f = $('input,button:not(.x),a[href]', el); f && f.focus(); }, 60); }
function closeLayer(el) { if (!el || el.hidden) return; el.hidden = true; if (!$$('.modal:not([hidden]),.drawer:not([hidden])').length) document.documentElement.style.overflow = ''; lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); }
const openCart = () => { renderCart(); openLayer($('#cartDrawer')); };
document.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) closeLayer(e.target.closest('.modal,.drawer'));
  if (e.target.closest('[data-open-promo]')) { e.preventDefault(); openPromo(); }
  const qa = e.target.closest('[data-quickadd]'); if (qa) { e.preventDefault(); addToCart(qa.dataset.quickadd); }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.modal:not([hidden]),.drawer:not([hidden])').forEach(closeLayer); });
$('#openCart').onclick = openCart;
$('#burger').onclick = () => { const m = $('#mnav'); m.hidden = !m.hidden; $('#burger').setAttribute('aria-expanded', String(!m.hidden)); };

/* ───────── buscador ───────── */
$('#openSearch').onclick = () => { openLayer($('#searchModal')); renderSearch(''); };
$('#searchInput').addEventListener('input', e => renderSearch(e.target.value));
function renderSearch(q) {
  q = q.trim().toLowerCase();
  const list = (q ? PRODUCTS.filter(p => (p.name + ' ' + catName(p.cat)).toLowerCase().includes(q)) : PRODUCTS.filter(p => p.top)).slice(0, 8);
  $('#searchResults').innerHTML = list.length ? list.map(p => `<a class="sr-item" href="#/producto/${p.id}" data-close><div class="tile">${img(p)}</div><div><b>${esc(p.name)}</b><span>${catName(p.cat)} · desde ${fmt(minPrice(p))}</span></div></a>`).join('')
    : `<p class="muted" style="padding:20px">No encontramos “${esc(q)}”. Escríbenos y lo buscamos por ti.</p>`;
}

/* ───────── tarjeta de producto ───────── */
function card(p, i = 0) {
  const from = p.caps.length > 1;
  const gift = p.cat === 'iphone' ? '<span class="gift-tag">Mica + case + cargador de regalo</span>' : '';
  return `<article class="pc" style="animation-delay:${Math.min(i, 8) * 60}ms">
    <a href="#/producto/${p.id}" class="tile" aria-label="${esc(p.name)}">${p.badge ? `<span class="badge ${p.badge.split(' ')[0]}">${p.badge}</span>` : ''}${img(p)}${gift}</a>
    <div class="pc-body">
      <a href="#/producto/${p.id}" class="pc-name">${esc(p.name)}</a>
      <div class="swatches" aria-label="Colores">${p.colors.slice(0, 5).map(c => `<i style="background:${COLORS[c] || '#888'}" title="${esc(c)}"></i>`).join('')}</div>
      <div class="price">${from ? '<span class="from">Desde</span>' : ''}<b>${fmt(minPrice(p))}</b>${p.was ? `<s>${fmt(p.was)}</s>` : ''}</div>
      ${isDevice(p) ? '<span class="cuota">o sepáralo desde S/ 50</span>' : ''}
      <div class="pc-actions"><button class="btn btn-pink" data-quickadd="${p.id}">Agregar</button><a class="btn btn-ghost" href="#/producto/${p.id}">Ver</a></div>
    </div></article>`;
}

/* ───────── inicio ───────── */
function renderHome() {
  $('#catGrid').innerHTML = CATEGORIES.map(c => `<a class="cat reveal" href="#/tienda/${c.id}"><div class="tile">${imgTag(c.img, c.id, '')}</div><h3>${c.name}</h3><p>${c.blurb}</p></a>`).join('');
  const top = f => PRODUCTS.filter(p => p.top && (f === 'all' || (f === 'iphone' ? p.cat === 'iphone' : p.cat !== 'iphone'))).slice(0, 8);
  const draw = f => { $('#topGrid').innerHTML = top(f).map(card).join(''); };
  draw('all');
  $$('[data-top]').forEach(b => b.onclick = () => { $$('[data-top]').forEach(x => x.setAttribute('aria-selected', 'false')); b.setAttribute('aria-selected', 'true'); draw(b.dataset.top); });
  const fam = [1, 2, 3, 4, 5, 6, 7].map(n => `<img src="assets/img/cli${n}.jpg" alt="Cliente de Boxera con su equipo nuevo" loading="lazy">`).join('');
  $('#famTrack').innerHTML = fam + fam.replace(/alt="[^"]*"/g, 'alt="" aria-hidden="true"');
  $('#storesHome').innerHTML = STORES.map(storeCard).join('');
  initCalc();
}
function limaNow() { return new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Lima' })); }
function isOpen() { const d = limaNow(), h = d.getHours() + d.getMinutes() / 60; return d.getDay() === 0 ? h >= 10.5 && h < 21 : h >= 9 && h < 21; }
function storeCard(s) {
  const open = isOpen();
  return `<article class="store"><span class="pin">${icon.pin}</span><h3>${s.name}</h3><p>${s.addr}</p><p class="ref">${s.ref}</p>
    <span class="open ${open ? '' : 'closed'}"><i></i>${open ? 'Abierto ahora' : 'Cerrado ahora · abre mañana'}</span>
    <a class="link-arrow" href="${s.map}" target="_blank" rel="noopener">Cómo llegar</a></article>`;
}

/* Plan Acumulativo: el momento interactivo */
function initCalc() {
  const sel = $('#calcProduct'), rng = $('#calcAmt');
  sel.innerHTML = PRODUCTS.filter(isDevice).map(p => `<option value="${p.id}" ${p.id === 'iphone-16' ? 'selected' : ''}>${esc(p.name)} · ${fmt(minPrice(p))}</option>`).join('');
  const upd = () => {
    const p = byId(sel.value), price = minPrice(p), amt = Number(rng.value);
    const weeks = Math.ceil(price / amt), months = (weeks / 4.33).toFixed(1).replace('.0', '');
    $('#calcAmtOut').textContent = fmt(amt);
    rng.style.setProperty('--fill', ((amt - 50) / 950 * 100) + '%');
    $('#calcWeeks').textContent = weeks;
    $('#calcBar').style.strokeDashoffset = 327 * (1 - Math.min(weeks, 52) / 52);
    $('#calcText').innerHTML = `Con abonos de <b>${fmt(amt)}</b> por semana, tu <b>${esc(p.name)}</b> es tuyo en <b>${weeks} semanas</b> (unos ${months} meses). Lo separas hoy con S/ 50.`;
    $('#calcCta').href = wa(`Hola Boxera, quiero separar un ${p.name} con el Plan Acumulativo, abonando ${fmt(amt)} por semana.`);
  };
  sel.onchange = upd; rng.oninput = upd; upd();
}

/* Cuenta regresiva de la oferta (hasta el domingo 23:59) */
function initCountdown() {
  const end = new Date(); end.setDate(end.getDate() + ((7 - end.getDay()) % 7)); end.setHours(23, 59, 59, 0);
  const els = Object.fromEntries($$('[data-cd]').map(e => [e.dataset.cd, e]));
  let last = '';
  const tick = () => {
    let s = Math.max(0, Math.floor((end - Date.now()) / 1000));
    const v = { d: Math.floor(s / 86400), h: Math.floor(s % 86400 / 3600), m: Math.floor(s % 3600 / 60), s: s % 60 };
    const str = JSON.stringify(v); if (str === last) return; last = str;
    for (const k in v) els[k].textContent = String(v[k]).padStart(2, '0');
  };
  tick(); setInterval(tick, 1000);
}

/* ───────── HERO: pantalla de carga con el logo + abanico de iPhones ───────── */
const hero = $('#hero'), fan = $('#fan'), loader = $('#loader');
// (el hero anterior se animaba con el scroll; estos dos quedan para que el router siga igual)
function applyHeroMode() {}
function disableScrub() {}

// Quita el fondo blanco de las fotos para que floten con sombra sobre el gris.
// Si el navegador no lo permite (por ejemplo abriendo el archivo sin servidor), la foto queda tal cual.
function cutout(im) {
  return new Promise(res => {
    const run = () => {
      try {
        const s = Math.min(1, 900 / Math.max(im.naturalWidth, im.naturalHeight));
        const w = Math.round(im.naturalWidth * s), h = Math.round(im.naturalHeight * s);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h), p = d.data, bg = new Uint8Array(w * h), q = new Int32Array(w * h);
        let qh = 0, qt = 0;
        const blank = i => { const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2], mn = Math.min(r, g, b); return p[i * 4 + 3] < 24 || (mn >= 236 && Math.max(r, g, b) - mn < 14); };
        const push = i => { if (!bg[i] && blank(i)) { bg[i] = 1; q[qt++] = i; } };
        for (let X = 0; X < w; X++) { push(X); push((h - 1) * w + X); }
        for (let Y = 0; Y < h; Y++) { push(Y * w); push(Y * w + w - 1); }
        while (qh < qt) { const i = q[qh++], X = i % w; if (X > 0) push(i - 1); if (X < w - 1) push(i + 1); if (i >= w) push(i - w); if (i < w * (h - 1)) push(i + w); }
        let x0 = w, y0 = h, x1 = 0, y1 = 0;
        for (let i = 0; i < w * h; i++) {
          if (bg[i]) { p[i * 4 + 3] = 0; continue; }
          const X = i % w, Y = (i / w) | 0;
          if ((X > 0 && bg[i - 1]) || (X < w - 1 && bg[i + 1]) || (Y > 0 && bg[i - w]) || (Y < h - 1 && bg[i + w])) {
            const mn = Math.min(p[i * 4], p[i * 4 + 1], p[i * 4 + 2]); p[i * 4 + 3] = Math.min(p[i * 4 + 3], Math.max(0, (255 - mn) * 6));
          }
          if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
        }
        if (x1 <= x0 || y1 <= y0) return res();
        x.putImageData(d, 0, 0);
        const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
        o.getContext('2d').drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
        im.src = o.toDataURL('image/png'); im.classList.add('cut');
      } catch { /* lienzo bloqueado: se usa la foto original */ }
      res();
    };
    if (im.complete && im.naturalWidth) run(); else { im.addEventListener('load', run, { once: true }); im.addEventListener('error', () => res(), { once: true }); }
  });
}

const onHome = () => { const h = location.hash; return !h || h === '#/' || !h.startsWith('#/'); };
function heroReady() {
  hero.classList.add('ready');
  document.body.classList.remove('cargando');
  if (loader) { loader.classList.add('out'); setTimeout(() => loader.remove(), 900); }
}
(function startHero() {
  const cuts = Promise.all($$('img[data-cut]', fan).map(cutout));
  if (RM.matches || !onHome() || !loader) { if (loader) loader.remove(); cuts.then(() => hero.classList.add('ready')); hero.classList.add('ready'); return; }
  document.body.classList.add('cargando');
  const minTime = new Promise(r => setTimeout(r, 1700)), maxTime = new Promise(r => setTimeout(r, 3500));
  Promise.race([Promise.all([cuts, minTime]), maxTime]).then(heroReady);
})();
// Los iPhones siguen suavemente al cursor
hero.addEventListener('mousemove', e => {
  if (RM.matches) return;
  const r = hero.getBoundingClientRect(), mx = (e.clientX - r.left) / r.width - .5, my = (e.clientY - r.top) / r.height - .5;
  $$('.fp', fan).forEach((p, i) => { const k = 12 + i * 8; p.style.translate = `${(mx * k).toFixed(1)}px ${(my * k).toFixed(1)}px`; });
});
hero.addEventListener('mouseleave', () => $$('.fp', fan).forEach(p => p.style.translate = '0px 0px'));

/* ───────── entradas y vida ───────── */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  e.target.classList.add('in'); io.unobserve(e.target);
  if (e.target.classList.contains('stagger')) setTimeout(() => e.target.classList.add('done'), 1400);
  const cnt = $('.counter', e.target); if (cnt) countUp(cnt);
}), { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
function observeReveals(root = document) { $$('.reveal:not(.in),.stagger:not(.in)', root).forEach(el => RM.matches ? el.classList.add('in', 'done') : io.observe(el)); }
function countUp(el) {
  const to = +el.dataset.to; if (RM.matches) return;
  const t0 = performance.now();
  const step = now => { const t = clamp((now - t0) / 1800, 0, 1), v = Math.round(to * (1 - Math.pow(1 - t, 3))); el.textContent = v.toLocaleString('en-US'); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
document.addEventListener('visibilitychange', () => document.body.classList.toggle('paused', document.hidden));
RM.addEventListener('change', e => { if (e.matches) { $$('.reveal,.stagger').forEach(el => el.classList.add('in', 'done')); } applyHeroMode(); });

/* ───────── popup de descuento ───────── */
const promoModal = $('#promoModal');
function openPromo() {
  const lead = store.get('lead', null);
  $('#promoBody').hidden = !!lead; $('#promoDone').hidden = !lead;
  $('.promo-card').classList.toggle('won', !!lead);
  if (lead) $('#promoName').textContent = lead.name.split(' ')[0];
  $('#couponCode').textContent = BRAND.coupon;
  openLayer(promoModal);
  store.set('promo_seen', Date.now());
}
$('#promoForm').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, err = $('.form-err', f);
  const name = f.name.value.trim(), email = f.email.value.trim(), phone = f.phone.value.replace(/\D/g, '');
  $$('input', f).forEach(i => i.classList.remove('bad'));
  const bad = (el, msg) => { el.classList.add('bad'); el.focus(); err.textContent = msg; };
  if (name.length < 3) return bad(f.name, 'Escribe tu nombre completo.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad(f.email, 'Revisa tu correo, parece incompleto.');
  if (!/^9\d{8}$/.test(phone)) return bad(f.phone, 'Tu celular debe tener 9 dígitos y empezar con 9.');
  if (!f.ok.checked) { err.textContent = 'Necesitamos que aceptes la política de privacidad.'; return; }
  err.textContent = '';
  const lead = { name, email, phone, date: new Date().toISOString(), source: 'Popup de bienvenida' };
  const leads = store.get('leads', []); if (!leads.some(l => l.email === email)) leads.push(lead); store.set('leads', leads);
  store.set('lead', lead);
  coupon = BRAND.coupon; saveCart();
  $('#promoName').textContent = name.split(' ')[0];
  $('#promoBody').hidden = true; $('#promoDone').hidden = false;
  requestAnimationFrame(() => $('.promo-card').classList.add('won'));
  $('#promoTab span').textContent = 'Tu cupón S/ 100';
});
$('#couponCopy').onclick = () => { navigator.clipboard?.writeText(BRAND.coupon).then(() => toast('Código copiado'), () => toast(BRAND.coupon)); };
$('#promoForm').phone.addEventListener('input', e => { const d = e.target.value.replace(/\D/g, '').slice(0, 9); e.target.value = d.replace(/(\d{3})(\d{0,3})(\d{0,3})/, (m, a, b, c) => [a, b, c].filter(Boolean).join(' ')); });
if (store.get('lead', null)) $('#promoTab span').textContent = 'Tu cupón S/ 100';
function maybeAutoPromo() {
  const seen = store.get('promo_seen', 0);
  if (store.get('lead', null) || Date.now() - seen < 3 * 864e5) return;
  setTimeout(() => { if ($$('.modal:not([hidden]),.drawer:not([hidden])').length) return; openPromo(); }, 4500);
}

/* ───────── router ───────── */
const homeView = $('#view-home'), pageView = $('#view-page');
function setPage(html) {
  homeView.hidden = true; pageView.hidden = false;
  pageView.innerHTML = `<div class="wrap">${html}</div>`;
  pageView.style.animation = 'none'; void pageView.offsetWidth; pageView.style.animation = '';
  observeReveals(pageView);
}
let firstRoute = true;
function route() {
  const h = location.hash || '#/';
  if (!h.startsWith('#/')) {
    // Ancla dentro del inicio (ej. #plan): si estamos en otra página, volver al inicio y bajar a la sección
    if (homeView.hidden) { pageView.hidden = true; homeView.hidden = false; }
    const t = document.getElementById(h.slice(1)); if (t) setTimeout(() => t.scrollIntoView({ behavior: RM.matches ? 'auto' : 'smooth' }), 30);
    return;
  }
  const [path, qs] = h.slice(1).split('?');
  const parts = path.split('/').filter(Boolean);
  const q = new URLSearchParams(qs || '');
  $$('.modal,.drawer').forEach(m => { if (!m.hidden && m.id !== 'promoModal') closeLayer(m); });
  $('#mnav').hidden = true;
  $$('.links a').forEach(a => a.classList.toggle('on', h.startsWith(a.getAttribute('href'))));
  const v = parts[0] || '';
  if (!v) { pageView.hidden = true; homeView.hidden = false; applyHeroMode(); if (!firstRoute) scrollTo(0, 0); }
  else {
    disableScrub();
    if (v === 'tienda') viewShop(parts[1], q);
    else if (v === 'producto') viewProduct(parts[1]);
    else if (v === 'checkout') viewCheckout();
    else if (v === 'pedido') viewOrder(parts[1]);
    else if (v === 'login') viewLogin();
    else if (v === 'registro') viewRegister();
    else if (v === 'cuenta') viewAccount(parts[1]);
    else if (v === 'servicios') viewServices();
    else if (v === 'tiendas') viewStores();
    else if (v === 'info') viewInfo(parts[1]);
    else if (v === 'panel') viewPanel();
    else setPage(`<div class="ok-page"><h1 class="page-title">Esta página no existe.</h1><p class="muted">Pero tu próximo equipo sí.</p><div class="cta-row center"><a class="btn btn-pink" href="#/tienda">Ir a la tienda</a></div></div>`);
    scrollTo({ top: 0, behavior: firstRoute || RM.matches ? 'auto' : 'instant' });
    $('#main').focus({ preventScroll: true });
  }
  firstRoute = false;
  updateAccountBtn();
}
addEventListener('hashchange', route);

/* ───────── tienda ───────── */
function viewShop(cat, q) {
  if (cat && !CATEGORIES.some(c => c.id === cat)) cat = '';
  const sort = q.get('orden') || 'rel', filt = q.get('f') || 'all';
  let list = PRODUCTS.filter(p => !cat || p.cat === cat);
  if (filt === 'oferta') list = list.filter(p => p.badge === 'Oferta' || p.was);
  if (filt === 'nuevo') list = list.filter(p => p.badge === 'Nuevo');
  if (filt === 'm3000') list = list.filter(p => minPrice(p) < 3000);
  if (sort === 'asc') list = [...list].sort((a, b) => minPrice(a) - minPrice(b));
  if (sort === 'desc') list = [...list].sort((a, b) => minPrice(b) - minPrice(a));
  const base = `#/tienda${cat ? '/' + cat : ''}`;
  const link = (k, v) => { const n = new URLSearchParams(q); n.set(k, v); return `${base}?${n}`; };
  const cnt = id => PRODUCTS.filter(p => !id || p.cat === id).length;
  setPage(`
    <nav class="crumbs" aria-label="Ruta"><a href="#/">Inicio</a><span>/</span><a href="#/tienda">Tienda</a>${cat ? `<span>/</span><span>${catName(cat)}</span>` : ''}</nav>
    <h1 class="page-title">${cat ? catName(cat) : 'Toda la tienda'}</h1>
    <p class="muted">Todos con garantía de 12 meses. Envío gratis en equipos.</p>
    <div class="shop">
      <aside class="filters">
        <div><h4>Categorías</h4><div class="f-cats"><a href="#/tienda" class="${!cat ? 'on' : ''}">Todo <span>${cnt()}</span></a>${CATEGORIES.map(c => `<a href="#/tienda/${c.id}" class="${cat === c.id ? 'on' : ''}">${c.name} <span>${cnt(c.id)}</span></a>`).join('')}</div></div>
        <div class="co-box" style="padding:20px"><p class="kicker pink" style="margin-bottom:8px">Plan Acumulativo</p><p class="small">Separa cualquier equipo desde S/ 50 y págalo a tu ritmo.</p><a class="link-arrow" href="#/" onclick="setTimeout(()=>document.getElementById('plan').scrollIntoView(),80)">Calcular</a></div>
      </aside>
      <div>
        <div class="toolbar">
          <div class="chips">
            ${[['all', 'Todos'], ['oferta', 'Ofertas'], ['nuevo', 'Nuevos'], ['m3000', 'Menos de S/ 3,000']].map(([k, l]) => `<button class="${filt === k ? 'on' : ''}" onclick="location.hash='${link('f', k)}'">${l}</button>`).join('')}
          </div>
          <select aria-label="Ordenar" onchange="location.hash=this.value">
            <option value="${link('orden', 'rel')}" ${sort === 'rel' ? 'selected' : ''}>Destacados</option>
            <option value="${link('orden', 'asc')}" ${sort === 'asc' ? 'selected' : ''}>Precio: menor a mayor</option>
            <option value="${link('orden', 'desc')}" ${sort === 'desc' ? 'selected' : ''}>Precio: mayor a menor</option>
          </select>
        </div>
        <p class="muted small" style="margin-bottom:16px">${list.length} producto${list.length === 1 ? '' : 's'}</p>
        <div class="p-grid">${list.map(card).join('') || '<p class="muted">No hay productos con ese filtro.</p>'}</div>
      </div>
    </div>`);
}

/* ───────── producto ───────── */
function viewProduct(id) {
  const p = byId(id);
  if (!p) return setPage(`<h1 class="page-title">No encontramos ese producto.</h1><a class="btn btn-pink" href="#/tienda">Ver tienda</a>`);
  let sel = { cap: p.caps[0].label, color: p.colors[0], qty: 1 };
  const capObj = () => p.caps.find(c => c.label === sel.cap);
  const related = PRODUCTS.filter(x => x.cat === p.cat && x.id !== p.id).slice(0, 4);
  setPage(`
    <nav class="crumbs" aria-label="Ruta"><a href="#/">Inicio</a><span>/</span><a href="#/tienda/${p.cat}">${catName(p.cat)}</a><span>/</span><span>${esc(p.name)}</span></nav>
    <div class="pd">
      <div class="pd-media">
        <div class="tile"><div class="halo" id="halo"></div>${p.badge ? `<span class="badge ${p.badge.split(' ')[0]}">${p.badge}</span>` : ''}${img(p)}</div>
        <div class="trust-row"><div><b>12 meses</b>de garantía</div><div><b>Envío gratis</b>a todo el Perú</div><div><b>Original</b>y sellado</div></div>
      </div>
      <div class="pd-info">
        <p class="kicker">${catName(p.cat)} · Nuevo</p>
        <h1>${esc(p.name)}</h1>
        <div class="pd-price"><b id="pdPrice"></b><s id="pdWas"></s><span class="save" id="pdSave" hidden></span></div>
        <p class="muted small">O sepáralo desde S/ 50 con el Plan Acumulativo.</p>
        ${p.cat === 'iphone' ? `<div class="gift-box">${icon.gift}<span>Mica + case + cargador completo <b>¡de regalo!</b></span></div>` : ''}
        <div class="opt-group"><h4>${p.cat === 'mac' ? 'Memoria y almacenamiento' : p.cat === 'watch' ? 'Tamaño' : 'Capacidad'}</h4><div class="opts" id="optCap">${p.caps.map(c => `<button data-v="${esc(c.label)}">${esc(c.label)}<small>${fmt(c.price)}</small></button>`).join('')}</div></div>
        <div class="opt-group"><h4>Color: <b id="colName"></b></h4><div class="opts colors" id="optCol">${p.colors.map(c => `<button data-v="${esc(c)}" aria-label="${esc(c)}"><i style="background:${COLORS[c] || '#888'}"></i></button>`).join('')}</div></div>
        <div class="buy-row">
          <div class="qty-big"><button id="qMinus" aria-label="Menos">−</button><span id="qN">1</span><button id="qPlus" aria-label="Más">+</button></div>
          <button class="btn btn-pink" id="addBtn">Agregar al carrito</button>
          <button class="btn btn-blue" id="buyBtn">Comprar ahora</button>
        </div>
        <p class="pay-note">${icon.lock}Pago seguro con tarjeta, Yape, Plin, transferencia o en tienda.</p>
        <a class="link-arrow" id="waAsk" target="_blank" rel="noopener">¿Dudas? Pregúntanos por WhatsApp</a>
        <ul class="spec">${p.spec.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
        <div class="acc">
          <details open><summary>Envío y entrega</summary><p>Delivery gratis en Lima Metropolitana, normalmente el mismo día. A provincia enviamos con Olva Courier en 24 a 72 horas. También puedes recogerlo en San Miguel, Miraflores o MegaPlaza.</p></details>
          <details><summary>Garantía</summary><p>12 meses de garantía contra fallas de fábrica, atendida por nuestro servicio técnico en Lima.</p></details>
          <details><summary>Cambios y devoluciones</summary><p>Si tu equipo llega con una falla de fábrica, lo cambiamos. Los equipos sellados se aceptan sin abrir dentro de los 7 días. Revisa los <a href="#/info/terminos" style="color:var(--blue-hi)">términos</a>.</p></details>
        </div>
      </div>
    </div>
    ${related.length ? `<section class="related"><h2>También te puede gustar</h2><div class="p-grid">${related.map(card).join('')}</div></section>` : ''}`);
  const upd = () => {
    const c = capObj(), was = p.was && c === p.caps[0] ? p.was : 0;
    $('#pdPrice').textContent = fmt(c.price);
    $('#pdWas').textContent = was ? fmt(was) : '';
    const sv = $('#pdSave'); sv.hidden = !was; if (was) sv.textContent = `Ahorras ${fmt(was - c.price)}`;
    $$('#optCap button').forEach(b => b.classList.toggle('on', b.dataset.v === sel.cap));
    $$('#optCol button').forEach(b => b.classList.toggle('on', b.dataset.v === sel.color));
    $('#colName').textContent = sel.color;
    $('#halo').style.setProperty('--hc', COLORS[sel.color] || '#3d63f5');
    $('#qN').textContent = sel.qty;
    $('#waAsk').href = wa(`Hola Boxera, quiero información del ${p.name} ${sel.cap} en color ${sel.color}.`);
  };
  $('#optCap').onclick = e => { const b = e.target.closest('button'); if (b) { sel.cap = b.dataset.v; upd(); } };
  $('#optCol').onclick = e => { const b = e.target.closest('button'); if (b) { sel.color = b.dataset.v; upd(); } };
  $('#qMinus').onclick = () => { sel.qty = Math.max(1, sel.qty - 1); upd(); };
  $('#qPlus').onclick = () => { sel.qty = Math.min(5, sel.qty + 1); upd(); };
  $('#addBtn').onclick = () => addToCart(p.id, sel.cap, sel.color, sel.qty);
  $('#buyBtn').onclick = () => { addToCart(p.id, sel.cap, sel.color, sel.qty, true); location.hash = '#/checkout'; };
  upd();
}

/* ───────── checkout ───────── */
const DISTRITOS = ['Ate', 'Barranco', 'Breña', 'Carabayllo', 'Chorrillos', 'Comas', 'El Agustino', 'Independencia', 'Jesús María', 'La Molina', 'La Victoria', 'Lima Cercado', 'Lince', 'Los Olivos', 'Magdalena del Mar', 'Miraflores', 'Pueblo Libre', 'Puente Piedra', 'Rímac', 'San Borja', 'San Isidro', 'San Juan de Lurigancho', 'San Juan de Miraflores', 'San Luis', 'San Martín de Porres', 'San Miguel', 'Santa Anita', 'Santiago de Surco', 'Surquillo', 'Villa El Salvador', 'Villa María del Triunfo', 'Callao', 'Bellavista', 'La Perla'];
const DEPAS = ['Amazonas', 'Áncash', 'Apurímac', 'Arequipa', 'Ayacucho', 'Cajamarca', 'Cusco', 'Huancavelica', 'Huánuco', 'Ica', 'Junín', 'La Libertad', 'Lambayeque', 'Lima Provincias', 'Loreto', 'Madre de Dios', 'Moquegua', 'Pasco', 'Piura', 'Puno', 'San Martín', 'Tacna', 'Tumbes', 'Ucayali'];
let co = { ship: 'lima', pay: 'card', doc: 'boleta' };
function shipCost(t) { if (co.ship === 'tienda' || t.freeShip) return 0; return co.ship === 'lima' ? 10 : 18; }
function couponUsedBy(email) { return store.get('orders', []).some(o => o.coupon === BRAND.coupon && o.customer.email.toLowerCase() === (email || '').toLowerCase()); }
function viewCheckout() {
  if (!cart.length) return setPage(`<div class="ok-page"><h1 class="page-title">Tu carrito está vacío.</h1><p class="muted">Agrega un equipo y vuelve aquí para pagar.</p><div class="cta-row center"><a class="btn btn-pink" href="#/tienda">Ir a la tienda</a></div></div>`);
  const u = me() || {}, lead = store.get('lead', {}) || {};
  const t = cartTotals(), ship = shipCost(t), total = t.total + ship;
  const opt = (arr, v) => arr.map(x => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('');
  setPage(`
    <nav class="crumbs"><a href="#/">Inicio</a><span>/</span><span>Checkout</span></nav>
    <h1 class="page-title">Finaliza tu compra</h1>
    <div class="steps" id="steps"><span class="on" data-s="1"><i>1</i>Datos</span><span data-s="2"><i>2</i>Entrega</span><span data-s="3"><i>3</i>Pago</span></div>
    <form class="co" id="coForm" novalidate>
      <div>
        <section class="co-box"><h3><i>01</i>Tus datos</h3>
          ${!session() ? `<p class="muted small" style="margin:-8px 0 16px">¿Ya tienes cuenta? <a href="#/login?next=checkout" style="color:var(--blue-hi);font-weight:700">Inicia sesión</a></p>` : ''}
          <div class="grid2">
            <label class="fld span2"><span>Correo</span><input name="email" type="email" required autocomplete="email" value="${esc(u.email || lead.email || '')}"></label>
            <label class="fld"><span>Nombres</span><input name="first" required autocomplete="given-name" value="${esc((u.name || lead.name || '').split(' ')[0] || '')}"></label>
            <label class="fld"><span>Apellidos</span><input name="last" required autocomplete="family-name" value="${esc((u.name || lead.name || '').split(' ').slice(1).join(' '))}"></label>
            <label class="fld"><span>DNI o CE</span><input name="dni" required inputmode="numeric" maxlength="12" value="${esc(u.dni || '')}"></label>
            <label class="fld"><span>Celular</span><input name="phone" required inputmode="numeric" maxlength="11" autocomplete="tel-national" value="${esc(u.phone || lead.phone || '')}"></label>
          </div>
          ${!session() ? `<label class="check" style="margin-top:16px"><input type="checkbox" name="mkacc" id="mkacc"><span>Crear mi cuenta para ver mis pedidos</span></label>
          <label class="fld" id="pwWrap" hidden style="margin-top:12px"><span>Contraseña (mínimo 8 caracteres)</span><input name="pw" type="password" autocomplete="new-password" minlength="8"></label>` : ''}
        </section>
        <section class="co-box"><h3><i>02</i>Entrega</h3>
          <div class="radio-cards" id="shipOpts">
            <label class="rc ${co.ship === 'lima' ? 'on' : ''}"><input type="radio" name="ship" value="lima" ${co.ship === 'lima' ? 'checked' : ''}><span class="rc-t"><b>Delivery en Lima Metropolitana</b><span>Mismo día en la mayoría de distritos</span></span><span class="rc-p ${t.freeShip ? 'free' : ''}">${t.freeShip ? 'Gratis' : 'S/ 10'}</span></label>
            <label class="rc ${co.ship === 'prov' ? 'on' : ''}"><input type="radio" name="ship" value="prov" ${co.ship === 'prov' ? 'checked' : ''}><span class="rc-t"><b>Envío a provincia con Olva Courier</b><span>De 24 a 72 horas según la ciudad</span></span><span class="rc-p ${t.freeShip ? 'free' : ''}">${t.freeShip ? 'Gratis' : 'S/ 18'}</span></label>
            <label class="rc ${co.ship === 'tienda' ? 'on' : ''}"><input type="radio" name="ship" value="tienda" ${co.ship === 'tienda' ? 'checked' : ''}><span class="rc-t"><b>Recojo en tienda</b><span>San Miguel, Miraflores o MegaPlaza</span></span><span class="rc-p free">Gratis</span></label>
          </div>
          <div class="grid2" style="margin-top:16px" id="shipFields">
            ${co.ship === 'lima' ? `<label class="fld"><span>Distrito</span><select name="dist" required><option value="">Elige tu distrito</option>${opt(DISTRITOS)}</select></label>
              <label class="fld"><span>Dirección</span><input name="addr" required autocomplete="street-address" placeholder="Av., calle, número, dpto."></label>
              <label class="fld span2"><span>Referencia (opcional)</span><input name="ref" placeholder="Ej. frente al parque"></label>` : ''}
            ${co.ship === 'prov' ? `<label class="fld"><span>Departamento</span><select name="dep" required><option value="">Elige</option>${opt(DEPAS)}</select></label>
              <label class="fld"><span>Ciudad o provincia</span><input name="city" required></label>
              <label class="fld span2"><span>Dirección o agencia Olva</span><input name="addr" required></label>` : ''}
            ${co.ship === 'tienda' ? `<label class="fld span2"><span>Tienda</span><select name="store" required>${STORES.map(s => `<option value="${s.name}">${s.name} · ${s.addr}</option>`).join('')}</select></label>` : ''}
          </div>
        </section>
        <section class="co-box"><h3><i>03</i>Pago</h3>
          <div class="radio-cards" id="payOpts">
            ${[
              ['card', 'Tarjeta de crédito o débito', 'Visa, Mastercard, American Express, Diners', '<span class="logos"><em>VISA</em><em>MC</em><em>AMEX</em></span>'],
              ['yape', 'Yape o Plin', 'Escanea el QR y envía tu número de operación', '<span class="logos"><em class="yape">Yape</em><em class="plin">Plin</em></span>'],
              ['transfer', 'Transferencia bancaria', 'BCP, BBVA, Interbank o Scotiabank', '<span class="logos"><em>BCP</em><em>BBVA</em></span>'],
              ...(co.ship === 'lima' ? [['cod', 'Pago contra entrega', 'Pagas al recibir, con tarjeta o Yape', '']] : []),
              ['plan', 'Plan Acumulativo', 'Separa hoy desde S/ 50 y completa a tu ritmo', ''],
            ].map(([v, b, s, l]) => `<label class="rc ${co.pay === v ? 'on' : ''}"><input type="radio" name="pay" value="${v}" ${co.pay === v ? 'checked' : ''}><span class="rc-t"><b>${b}</b><span>${s}</span></span>${l}</label>`).join('')}
          </div>
          <div id="payDetail"></div>
          <div class="demo-note">${icon.shield}<span><b>Modo demostración.</b> No se realiza ningún cobro ni se guardan datos de tarjeta. En la versión Shopify esta pasarela se conecta con Mercado Pago, Izipay o Culqi.</span></div>
          <h4 style="margin:24px 0 12px;font:700 .86rem var(--f-body)">Comprobante</h4>
          <div class="chips" id="docOpts"><button type="button" data-doc="boleta" class="${co.doc === 'boleta' ? 'on' : ''}">Boleta</button><button type="button" data-doc="factura" class="${co.doc === 'factura' ? 'on' : ''}">Factura</button></div>
          ${co.doc === 'factura' ? `<div class="grid2" style="margin-top:12px"><label class="fld"><span>RUC</span><input name="ruc" required inputmode="numeric" maxlength="11"></label><label class="fld"><span>Razón social</span><input name="rs" required></label></div>` : ''}
          <label class="check" style="margin-top:20px"><input type="checkbox" name="terms" required><span>Acepto los <a href="#/info/terminos">términos y condiciones</a> y la <a href="#/info/privacidad">política de privacidad</a>.</span></label>
          <p class="form-err" id="coErr" role="alert"></p>
        </section>
      </div>
      <aside class="summary">
        <section class="co-box"><h3>Tu pedido</h3>
          <div>${cart.map(itemRow).join('')}</div>
          <div class="coupon-row" style="margin:18px 0 8px"><input id="cpIn2" placeholder="Código de descuento" value="${esc(coupon || '')}" aria-label="Código de descuento"><button type="button" class="btn btn-ghost" id="cpBtn2">Aplicar</button></div>
          ${couponMsg(t)}
          <div style="display:grid;gap:10px;margin-top:12px">
            <div class="sum-row"><span>Subtotal</span><span>${fmt(t.sub)}</span></div>
            ${t.disc ? `<div class="sum-row disc"><span>Descuento ${esc(coupon)}</span><span>−${fmt(t.disc)}</span></div>` : ''}
            <div class="sum-row"><span>Envío</span><span>${ship ? fmt(ship) : 'Gratis'}</span></div>
            <div class="sum-row total"><span>Total</span><span>${fmt(total)}</span></div>
          </div>
          <button class="btn btn-pink full" type="submit" id="payBtn" style="margin-top:20px">${co.pay === 'plan' ? 'Separar mi equipo' : co.pay === 'card' ? `Pagar ${fmt(total)}` : `Confirmar pedido · ${fmt(total)}`}</button>
          <p class="secure">${icon.lock}Compra protegida · Garantía de 12 meses</p>
        </section>
      </aside>
    </form>`);
  const form = $('#coForm');
  const keep = () => { const d = {}; $$('input,select', form).forEach(i => { if (i.name && i.type !== 'radio' && i.type !== 'checkbox') d[i.name] = i.value; }); return d; };
  const restore = d => { for (const k in d) { const el = form.elements[k]; if (el && !el.length && d[k]) el.value = d[k]; else if (el && el.tagName === 'SELECT' && d[k]) el.value = d[k]; } };
  const rerender = () => { const d = keep(); viewCheckout(); restore(d); };
  $('#shipOpts').onchange = e => { co.ship = e.target.value; if (co.ship !== 'lima' && co.pay === 'cod') co.pay = 'card'; rerender(); };
  $('#payOpts').onchange = e => { co.pay = e.target.value; rerender(); };
  $('#docOpts').onclick = e => { const b = e.target.closest('[data-doc]'); if (b) { co.doc = b.dataset.doc; rerender(); } };
  $('#cpBtn2').onclick = () => { const d = keep(); applyCoupon($('#cpIn2').value); restore(d); };
  const mk = $('#mkacc'); if (mk) mk.onchange = () => { $('#pwWrap').hidden = !mk.checked; };
  renderPayDetail(total);
  const steps = () => {
    const ok1 = ['email', 'first', 'last', 'dni', 'phone'].every(n => form.elements[n].value.trim());
    const ok2 = $$('#shipFields [required]').every(i => i.value.trim());
    $$('#steps span').forEach(s => { const n = +s.dataset.s; s.classList.toggle('done', (n === 1 && ok1) || (n === 2 && ok1 && ok2)); s.classList.toggle('on', n === 1 || (n === 2 && ok1) || (n === 3 && ok1 && ok2)); });
  };
  form.addEventListener('input', steps); steps();
  form.addEventListener('submit', e => { e.preventDefault(); placeOrder(form, total, ship); });
}
function renderPayDetail(total) {
  const el = $('#payDetail'); if (!el) return;
  if (co.pay === 'card') {
    el.innerHTML = `<div class="pay-detail">
      <div class="card-visual" aria-hidden="true"><span class="cv-brand" id="cvBrand">VISA</span><span class="cv-num" id="cvNum">•••• •••• •••• ••••</span><div class="cv-row"><span id="cvName">NOMBRE EN LA TARJETA</span><span id="cvExp">MM/AA</span></div></div>
      <div class="grid2">
        <label class="fld span2"><span>Número de tarjeta</span><input name="cc" inputmode="numeric" autocomplete="off" maxlength="19" placeholder="4111 1111 1111 1111" required></label>
        <label class="fld span2"><span>Nombre en la tarjeta</span><input name="ccn" autocomplete="off" required></label>
        <label class="fld"><span>Vence (MM/AA)</span><input name="cce" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="12/29" required></label>
        <label class="fld"><span>CVV</span><input name="cvv" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="123" required></label>
        <label class="fld span2"><span>Cuotas</span><select name="cuotas"><option>Sin cuotas</option><option>3 cuotas</option><option>6 cuotas</option><option>12 cuotas</option></select></label>
      </div></div>`;
    const f = $('#coForm');
    f.cc.oninput = e => { const d = e.target.value.replace(/\D/g, '').slice(0, 16); e.target.value = d.replace(/(.{4})/g, '$1 ').trim(); $('#cvNum').textContent = (d + '•'.repeat(16 - d.length)).replace(/(.{4})/g, '$1 ').trim(); $('#cvBrand').textContent = /^3[47]/.test(d) ? 'AMEX' : /^5[1-5]|^2[2-7]/.test(d) ? 'MASTERCARD' : /^3[068]/.test(d) ? 'DINERS' : 'VISA'; };
    f.ccn.oninput = e => { $('#cvName').textContent = e.target.value.toUpperCase() || 'NOMBRE EN LA TARJETA'; };
    f.cce.oninput = e => { let d = e.target.value.replace(/\D/g, '').slice(0, 4); if (d.length > 2) d = d.slice(0, 2) + '/' + d.slice(2); e.target.value = d; $('#cvExp').textContent = d || 'MM/AA'; };
  } else if (co.pay === 'yape') {
    el.innerHTML = `<div class="pay-detail qr">${qrSvg()}<div><b>Paga ${fmt(total)} con Yape o Plin</b><p class="muted small" style="margin:6px 0 14px">Escanea el código desde tu app. Al confirmar el pedido te enviamos por WhatsApp el número oficial para validar tu pago.</p><label class="fld"><span>Número de operación (opcional)</span><input name="op" inputmode="numeric" maxlength="12"></label></div></div>`;
  } else if (co.pay === 'transfer') {
    el.innerHTML = `<div class="pay-detail"><b>Transferencia bancaria</b><p class="muted small" style="margin-top:6px">Al confirmar te mostramos tu número de pedido y te enviamos las cuentas oficiales de Boxera por WhatsApp y correo. Tu pedido se reserva por 24 horas.</p></div>`;
  } else if (co.pay === 'cod') {
    el.innerHTML = `<div class="pay-detail"><b>Pagas cuando lo recibes</b><p class="muted small" style="margin-top:6px">El motorizado lleva POS para tarjeta, o puedes pagar con Yape o Plin al momento de la entrega. Te llamamos para confirmar la hora.</p></div>`;
  } else if (co.pay === 'plan') {
    el.innerHTML = `<div class="pay-detail"><b>Plan Acumulativo</b><p class="muted small" style="margin:6px 0 14px">Separas el equipo con un primer abono y luego abonas a tu ritmo. Cuando completas el total, te lo entregamos sellado y con garantía.</p><label class="fld"><span>Primer abono (mínimo S/ 50)</span><input name="abono" inputmode="numeric" value="50"></label></div>`;
  }
}
function qrSvg() {
  const r = rng(42), n = 25, s = 6; let rects = '';
  const finder = (x, y) => `<rect x="${x * s}" y="${y * s}" width="${7 * s}" height="${7 * s}" fill="#13163a"/><rect x="${(x + 1) * s}" y="${(y + 1) * s}" width="${5 * s}" height="${5 * s}" fill="#fff"/><rect x="${(x + 2) * s}" y="${(y + 2) * s}" width="${3 * s}" height="${3 * s}" fill="#13163a"/>`;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const inF = (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9);
    if (!inF && r() > 0.52) rects += `<rect x="${x * s}" y="${y * s}" width="${s}" height="${s}" fill="#742284"/>`;
  }
  return `<svg viewBox="0 0 ${n * s} ${n * s}" role="img" aria-label="Código QR de pago (demostración)">${rects}${finder(0, 0)}${finder(n - 7, 0)}${finder(0, n - 7)}<rect x="${n * s / 2 - 14}" y="${n * s / 2 - 14}" width="28" height="28" rx="6" fill="#742284"/></svg>`;
}
function luhn(num) { let s = 0, alt = false; for (let i = num.length - 1; i >= 0; i--) { let d = +num[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; } return s % 10 === 0; }
async function placeOrder(f, total, ship) {
  const err = $('#coErr'); err.textContent = '';
  $$('input,select', f).forEach(i => i.classList.remove('bad'));
  const fail = (el, msg) => { if (el) { el.classList.add('bad'); el.focus(); } err.textContent = msg; return false; };
  const v = n => (f.elements[n] ? f.elements[n].value.trim() : '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v('email'))) return fail(f.email, 'Revisa tu correo.');
  if (!v('first')) return fail(f.first, 'Escribe tus nombres.');
  if (!v('last')) return fail(f.last, 'Escribe tus apellidos.');
  if (!/^\d{8,12}$/.test(v('dni').replace(/\D/g, ''))) return fail(f.dni, 'Tu DNI debe tener 8 dígitos (o tu CE).');
  if (!/^9\d{8}$/.test(v('phone').replace(/\D/g, ''))) return fail(f.phone, 'Tu celular debe tener 9 dígitos y empezar con 9.');
  for (const i of $$('#shipFields [required]')) if (!i.value.trim()) return fail(i, 'Completa los datos de entrega.');
  if (co.pay === 'card') {
    const num = v('cc').replace(/\D/g, '');
    if (num.length < 14 || !luhn(num)) return fail(f.cc, 'El número de tarjeta no es válido. Para la demo usa 4111 1111 1111 1111.');
    if (!v('ccn')) return fail(f.ccn, 'Escribe el nombre como figura en la tarjeta.');
    const [mm, yy] = v('cce').split('/').map(Number);
    if (!mm || mm > 12 || !yy || new Date(2000 + yy, mm) < new Date()) return fail(f.cce, 'Revisa la fecha de vencimiento.');
    if (!/^\d{3,4}$/.test(v('cvv'))) return fail(f.cvv, 'El CVV tiene 3 o 4 dígitos.');
  }
  if (co.pay === 'plan' && !(Number(v('abono')) >= 50)) return fail(f.abono, 'El primer abono es desde S/ 50.');
  if (co.doc === 'factura') { if (!/^(10|20)\d{9}$/.test(v('ruc'))) return fail(f.ruc, 'El RUC tiene 11 dígitos y empieza con 10 o 20.'); if (!v('rs')) return fail(f.rs, 'Escribe la razón social.'); }
  if (!f.terms.checked) return fail(null, 'Acepta los términos para continuar.');
  const t = cartTotals();
  if (t.disc && couponUsedBy(v('email'))) return fail(f.email, `El código ${BRAND.coupon} ya fue usado con este correo.`);
  let createAcc = f.mkacc && f.mkacc.checked;
  if (createAcc && v('pw').length < 8) return fail(f.pw, 'Tu contraseña necesita al menos 8 caracteres.');
  if (createAcc && users()[v('email').toLowerCase()]) return fail(f.email, 'Ya existe una cuenta con ese correo. Inicia sesión.');

  const btn = $('#payBtn'); btn.disabled = true; btn.textContent = co.pay === 'card' ? 'Procesando pago…' : 'Confirmando…';
  await new Promise(r => setTimeout(r, 1500));
  const status = { card: 'Pagado', yape: 'Por verificar', transfer: 'Pendiente de pago', cod: 'Pago contra entrega', plan: 'Separado' }[co.pay];
  const payLabel = { card: `Tarjeta terminada en ${v('cc').replace(/\D/g, '').slice(-4)}${v('cuotas') && v('cuotas') !== 'Sin cuotas' ? ' · ' + v('cuotas') : ''}`, yape: 'Yape / Plin', transfer: 'Transferencia bancaria', cod: 'Contra entrega', plan: `Plan Acumulativo · abono inicial ${fmt(v('abono'))}` }[co.pay];
  const shipLabel = co.ship === 'lima' ? `Delivery Lima · ${v('dist')} · ${v('addr')}${v('ref') ? ' (' + v('ref') + ')' : ''}` : co.ship === 'prov' ? `Olva Courier · ${v('dep')}, ${v('city')} · ${v('addr')}` : `Recojo en tienda ${v('store')}`;
  const order = {
    num: 'BX-' + String(Date.now()).slice(-6) + Math.floor(Math.random() * 10),
    date: new Date().toISOString(),
    items: cart.map(i => ({ id: i.id, name: byId(i.id).name, cap: i.cap, color: i.color, qty: i.qty, price: i.price })),
    sub: t.sub, disc: t.disc, coupon: t.disc ? coupon : null, ship, total,
    customer: { email: v('email').toLowerCase(), name: `${v('first')} ${v('last')}`, dni: v('dni'), phone: v('phone').replace(/\D/g, '') },
    shipping: shipLabel, payment: payLabel, pay: co.pay, status,
    doc: co.doc === 'factura' ? `Factura · RUC ${v('ruc')} · ${v('rs')}` : 'Boleta',
  };
  const orders = store.get('orders', []); orders.unshift(order); store.set('orders', orders);
  if (createAcc) {
    const all = users();
    all[order.customer.email] = { name: order.customer.name, email: order.customer.email, phone: order.customer.phone, dni: order.customer.dni, pass: await hash(v('pw')), created: order.date };
    store.set('users', all); store.set('session', order.customer.email);
  }
  cart = []; coupon = null; saveCart();
  location.hash = '#/pedido/' + order.num;
}
function viewOrder(num) {
  const o = store.get('orders', []).find(x => x.num === num);
  if (!o) return setPage(`<h1 class="page-title">No encontramos ese pedido.</h1>`);
  const next = {
    card: 'Tu pago fue aprobado. Te escribimos por WhatsApp para coordinar la entrega.',
    yape: 'Envíanos la captura de tu Yape o Plin por WhatsApp para validar tu pago.',
    transfer: 'Te enviamos las cuentas por WhatsApp. Tu pedido queda reservado 24 horas.',
    cod: 'Te llamamos para confirmar la hora de entrega. Pagas al recibir.',
    plan: 'Tu equipo quedó separado. Puedes abonar en tienda, por Yape o transferencia.',
  }[o.pay];
  setPage(`<div class="ok-page">
    <div class="ok-check">${icon.check}</div>
    <p class="kicker pink">Pedido ${esc(o.num)}</p>
    <h1 class="page-title">¡Gracias, ${esc(o.customer.name.split(' ')[0])}!</h1>
    <p class="muted">${next}</p>
    <div class="cta-row center"><a class="btn btn-pink" target="_blank" rel="noopener" href="${wa(`Hola Boxera, acabo de hacer el pedido ${o.num} por ${fmt(o.total)}.`)}">Escribir por WhatsApp</a><a class="btn btn-ghost" href="#/cuenta">Ver mis pedidos</a></div>
    <div class="co-box order-box">${orderDetail(o)}</div></div>`);
}
function orderDetail(o) {
  return `<header style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:14px"><b>${esc(o.num)}</b><span class="status ${o.pay === 'card' ? 'paid' : 'pending'}">${esc(o.status)}</span></header>
    ${o.items.map(i => `<div class="sum-row" style="color:var(--text)"><span>${i.qty} × ${esc(i.name)} · ${esc(i.cap)} · ${esc(i.color)}</span><span>${fmt(i.price * i.qty)}</span></div>`).join('')}
    <div style="display:grid;gap:8px;margin-top:14px;padding-top:14px;border-top:1px solid var(--line)">
      ${o.disc ? `<div class="sum-row disc"><span>Descuento ${esc(o.coupon)}</span><span>−${fmt(o.disc)}</span></div>` : ''}
      <div class="sum-row"><span>Envío</span><span>${o.ship ? fmt(o.ship) : 'Gratis'}</span></div>
      <div class="sum-row total"><span>Total</span><span>${fmt(o.total)}</span></div></div>
    <p class="muted small" style="margin-top:14px">${esc(o.shipping)}<br>${esc(o.payment)} · ${esc(o.doc)}<br>${new Date(o.date).toLocaleString('es-PE')}</p>`;
}

/* ───────── cuentas ───────── */
function updateAccountBtn() { const u = me(); $('#accName').textContent = u ? u.name.split(' ')[0] : ''; }
function viewLogin() {
  const next = new URLSearchParams(location.hash.split('?')[1] || '').get('next');
  setPage(`<div class="auth"><h1 class="page-title" style="text-align:center">Hola de nuevo.</h1><p class="muted" style="text-align:center;margin-bottom:26px">Inicia sesión para ver tus pedidos y comprar más rápido.</p>
    <div class="co-box"><form id="loginF" novalidate>
      <label class="fld"><span>Correo</span><input name="email" type="email" autocomplete="email" required></label>
      <label class="fld"><span>Contraseña</span><input name="pw" type="password" autocomplete="current-password" required></label>
      <p class="form-err" role="alert"></p>
      <button class="btn btn-pink full">Iniciar sesión</button>
      <button type="button" class="link-arrow" id="forgot" style="justify-self:center;margin-top:4px">Olvidé mi contraseña</button>
    </form><p class="switch">¿Primera vez? <a href="#/registro">Crea tu cuenta y llévate S/ 100</a></p></div></div>`);
  $('#forgot').onclick = () => toast('Te enviamos un enlace a tu correo (demo).');
  $('#loginF').onsubmit = async e => {
    e.preventDefault(); const f = e.target, err = $('.form-err', f);
    const u = users()[f.email.value.trim().toLowerCase()];
    if (!u || u.pass !== await hash(f.pw.value)) { err.textContent = 'Correo o contraseña incorrectos.'; return; }
    store.set('session', u.email); toast(`Bienvenido, ${u.name.split(' ')[0]}`);
    location.hash = next === 'checkout' ? '#/checkout' : '#/cuenta';
  };
}
function viewRegister() {
  setPage(`<div class="auth"><h1 class="page-title" style="text-align:center">Crea tu cuenta.</h1><p class="muted" style="text-align:center;margin-bottom:26px">Y te regalamos S/ 100 para tu primera compra.</p>
    <div class="co-box"><form id="regF" novalidate>
      <label class="fld"><span>Nombres y apellidos</span><input name="name" autocomplete="name" required></label>
      <label class="fld"><span>Correo</span><input name="email" type="email" autocomplete="email" required></label>
      <label class="fld"><span>Celular</span><input name="phone" inputmode="numeric" maxlength="11" autocomplete="tel-national" required></label>
      <label class="fld"><span>Contraseña (mínimo 8 caracteres)</span><input name="pw" type="password" autocomplete="new-password" required></label>
      <label class="check"><input type="checkbox" name="ok" required><span>Acepto los <a href="#/info/terminos">términos</a> y la <a href="#/info/privacidad">política de privacidad</a>.</span></label>
      <p class="form-err" role="alert"></p>
      <button class="btn btn-pink full">Crear mi cuenta</button>
    </form><p class="switch">¿Ya tienes cuenta? <a href="#/login">Inicia sesión</a></p></div></div>`);
  $('#regF').onsubmit = async e => {
    e.preventDefault(); const f = e.target, err = $('.form-err', f);
    const name = f.name.value.trim(), email = f.email.value.trim().toLowerCase(), phone = f.phone.value.replace(/\D/g, '');
    if (name.length < 3) return (err.textContent = 'Escribe tu nombre completo.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return (err.textContent = 'Revisa tu correo.');
    if (!/^9\d{8}$/.test(phone)) return (err.textContent = 'Tu celular debe tener 9 dígitos y empezar con 9.');
    if (f.pw.value.length < 8) return (err.textContent = 'Tu contraseña necesita al menos 8 caracteres.');
    if (!f.ok.checked) return (err.textContent = 'Acepta los términos para continuar.');
    const all = users(); if (all[email]) return (err.textContent = 'Ya existe una cuenta con ese correo.');
    all[email] = { name, email, phone, dni: '', pass: await hash(f.pw.value), created: new Date().toISOString() };
    store.set('users', all); store.set('session', email);
    const leads = store.get('leads', []); if (!leads.some(l => l.email === email)) leads.push({ name, email, phone, date: new Date().toISOString(), source: 'Registro de cuenta' }); store.set('leads', leads);
    if (!store.get('lead', null)) store.set('lead', { name, email, phone });
    coupon = BRAND.coupon; saveCart();
    toast(`Cuenta creada. Tu código ${BRAND.coupon} ya está en tu carrito.`);
    location.hash = '#/cuenta';
  };
}
function viewAccount(tab = 'pedidos') {
  const u = me(); if (!u) return viewLogin();
  const orders = store.get('orders', []).filter(o => o.customer.email === u.email);
  setPage(`<nav class="crumbs"><a href="#/">Inicio</a><span>/</span><span>Mi cuenta</span></nav>
    <h1 class="page-title">Hola, ${esc(u.name.split(' ')[0])}.</h1><p class="muted">Cliente desde ${new Date(u.created).toLocaleDateString('es-PE', { month: 'long', year: 'numeric' })}</p>
    <div class="acct">
      <nav class="acct-nav"><button class="${tab === 'pedidos' ? 'on' : ''}" onclick="location.hash='#/cuenta/pedidos'">Mis pedidos</button><button class="${tab === 'datos' ? 'on' : ''}" onclick="location.hash='#/cuenta/datos'">Mis datos</button><button class="${tab === 'cupones' ? 'on' : ''}" onclick="location.hash='#/cuenta/cupones'">Mis cupones</button><button id="logout">Cerrar sesión</button></nav>
      <div>
        ${tab === 'pedidos' ? (orders.length ? orders.map(o => `<article class="order-card">${orderDetail(o)}</article>`).join('') : `<div class="co-box"><p>Aún no tienes pedidos.</p><a class="btn btn-pink" href="#/tienda" style="margin-top:16px">Hacer mi primera compra</a></div>`) : ''}
        ${tab === 'datos' ? `<div class="co-box"><form id="meF" class="grid2" novalidate>
          <label class="fld span2"><span>Nombres y apellidos</span><input name="name" value="${esc(u.name)}"></label>
          <label class="fld"><span>Celular</span><input name="phone" value="${esc(u.phone)}"></label>
          <label class="fld"><span>DNI</span><input name="dni" value="${esc(u.dni || '')}"></label>
          <label class="fld span2"><span>Correo</span><input value="${esc(u.email)}" disabled></label>
          <button class="btn btn-pink">Guardar cambios</button></form></div>` : ''}
        ${tab === 'cupones' ? `<div class="co-box"><button class="coupon" onclick="navigator.clipboard&&navigator.clipboard.writeText('${BRAND.coupon}')"><b>${BRAND.coupon}</b><span>${couponUsedBy(u.email) ? 'Ya usado' : `S/ ${BRAND.couponValue} de descuento en compras desde ${fmt(BRAND.couponMin)}`}</span></button></div>` : ''}
      </div></div>`);
  $('#logout').onclick = () => { store.set('session', null); toast('Sesión cerrada'); location.hash = '#/'; };
  const mf = $('#meF'); if (mf) mf.onsubmit = e => { e.preventDefault(); const all = users(); Object.assign(all[u.email], { name: mf.name.value.trim() || u.name, phone: mf.phone.value.trim(), dni: mf.dni.value.trim() }); store.set('users', all); toast('Datos guardados'); updateAccountBtn(); };
}

/* ───────── servicios, tiendas, info ───────── */
function viewServices() {
  const models = ['iPhone 12', 'iPhone 12 Pro', 'iPhone 12 Pro Max', 'iPhone 13', 'iPhone 13 Pro', 'iPhone 13 Pro Max', 'iPhone 14', 'iPhone 14 Pro', 'iPhone 14 Pro Max', 'iPhone 15', 'iPhone 15 Pro', 'iPhone 15 Pro Max', 'iPhone 16', 'iPhone 16 Pro', 'iPhone 16 Pro Max', 'Samsung S22', 'Samsung S23', 'Samsung S24', 'Samsung S25'];
  setPage(`<nav class="crumbs"><a href="#/">Inicio</a><span>/</span><span>Servicios</span></nav>
    <h1 class="page-title">Servicios Boxera</h1><p class="muted">Renueva, separa o repara. Todo con atención personalizada.</p>
    <div class="srv-grid" style="margin-top:34px">
      <section class="co-box reveal"><p class="kicker pink">Parte de pago</p><h3>Cotiza tu equipo</h3><p class="muted small" style="margin-bottom:18px">Aceptamos iPhone 12 y Samsung S22 en adelante. Lo evaluamos al instante.</p>
        <form id="tradeF" style="display:grid;gap:12px">
          <label class="fld"><span>Tu equipo</span><select name="m">${models.map(m => `<option>${m}</option>`).join('')}</select></label>
          <label class="fld"><span>Estado</span><select name="s"><option>Como nuevo, sin marcas</option><option>Detalles leves</option><option>Detalles visibles</option></select></label>
          <label class="fld"><span>Batería (%)</span><input name="b" inputmode="numeric" placeholder="Ej. 87"></label>
          <label class="fld"><span>Quiero cambiarlo por</span><select name="w">${PRODUCTS.filter(p => p.cat === 'iphone' || p.cat === 'samsung').map(p => `<option>${p.name}</option>`).join('')}</select></label>
          <button class="btn btn-pink full">Enviar para cotizar</button></form></section>
      <section class="co-box reveal"><p class="kicker pink">Servicio técnico</p><h3>Reserva tu cita</h3><p class="muted small" style="margin-bottom:18px">Diagnóstico, reparación y cambio de componentes con garantía.</p>
        <form id="techF" style="display:grid;gap:12px">
          <label class="fld"><span>Equipo</span><input name="e" placeholder="Ej. iPhone 13 Pro" required></label>
          <label class="fld"><span>Servicio</span><select name="s"><option>Cambio de batería</option><option>Cambio de pantalla</option><option>Reparación de tapa posterior</option><option>Diagnóstico y reparación de placa</option><option>Falla de carga, audio o cámara</option><option>Actualización y optimización de software</option></select></label>
          <label class="fld"><span>Tienda</span><select name="t">${STORES.map(s => `<option>${s.name}</option>`).join('')}</select></label>
          <label class="fld"><span>Fecha</span><input name="d" type="date" required min="${new Date().toISOString().slice(0, 10)}"></label>
          <button class="btn btn-pink full">Reservar por WhatsApp</button></form></section>
      <section class="co-box reveal"><p class="kicker pink">Plan Acumulativo</p><h3>Sepáralo desde S/ 50</h3><p class="muted small">Abona diario, semanal o como prefieras. Cuando completas el pago, te entregamos tu equipo nuevo y sellado.</p>
        <ul class="ticks" style="margin:22px 0"><li>Sin tarjeta</li><li>Sin intereses</li><li>A tu ritmo</li></ul>
        <a class="btn btn-ghost full" href="#/" onclick="setTimeout(()=>document.getElementById('plan').scrollIntoView(),80)">Calcular mis abonos</a></section>
    </div>`);
  $('#tradeF').onsubmit = e => { e.preventDefault(); const f = e.target; open(wa(`Hola Boxera, quiero dejar mi ${f.m.value} (${f.s.value}, batería ${f.b.value || '?'}%) como parte de pago por un ${f.w.value}.`), '_blank', 'noopener'); };
  $('#techF').onsubmit = e => { e.preventDefault(); const f = e.target; if (!f.e.value || !f.d.value) return toast('Completa tu equipo y la fecha'); open(wa(`Hola Boxera, quiero reservar ${f.s.value} para mi ${f.e.value} en la tienda de ${f.t.value} el ${f.d.value}.`), '_blank', 'noopener'); };
}
function viewStores() {
  setPage(`<nav class="crumbs"><a href="#/">Inicio</a><span>/</span><span>Tiendas</span></nav>
    <h1 class="page-title">Nuestras tiendas</h1><p class="muted">Lunes a sábado de 9:00 a.m. a 9:00 p.m. · Domingos de 10:30 a.m. a 9:00 p.m.</p>
    <div class="stores stagger" style="margin-top:34px">${STORES.map(storeCard).join('')}</div>
    <div class="co-box" style="margin-top:24px;display:flex;justify-content:space-between;align-items:center;gap:20px;flex-wrap:wrap"><div><h3 style="margin:0">¿No estás en Lima?</h3><p class="muted">Enviamos a todo el Perú con Olva Courier. Gratis en equipos.</p></div><a class="btn btn-pink" href="#/tienda">Comprar online</a></div>`);
}
const INFO = {
  envios: ['Política de envío', `<p>Delivery gratis en Lima Metropolitana por la compra de cualquier equipo. Para pedidos solo de accesorios menores a S/ 500, el delivery en Lima cuesta S/ 10.</p><h2>Provincias</h2><p>Enviamos a todo el Perú con Olva Courier. El envío es gratis en equipos y suele llegar entre 24 y 72 horas según la ciudad. Te compartimos el código de seguimiento por WhatsApp.</p><h2>Recojo en tienda</h2><p>Puedes recoger tu pedido en San Miguel, Miraflores o MegaPlaza presentando tu DNI y número de pedido.</p>`],
  terminos: ['Términos y condiciones', `<p>Los precios están expresados en soles e incluyen IGV. Las promociones son válidas hasta agotar stock. El código de bienvenida aplica una vez por cliente en compras desde S/ 1,000.</p><h2>Garantía</h2><p>Todos los celulares tienen 12 meses de garantía por fallas de fábrica. No cubre golpes, humedad ni manipulación por terceros.</p><h2>Plan Acumulativo</h2><p>El equipo se entrega cuando se completa el 100% del pago. Los abonos se registran a nombre del titular.</p><p class="small">Texto referencial para la demo. Reemplazar por los términos oficiales de Boxera.</p>`],
  privacidad: ['Política de privacidad', `<p>Tratamos tus datos según la Ley N.º 29733 de Protección de Datos Personales. Usamos tu nombre, correo y celular para procesar pedidos y, si lo aceptas, enviarte ofertas. Puedes pedir que borremos tus datos escribiendo a ${BRAND.email}.</p><p class="small">Texto referencial para la demo.</p>`],
  reclamos: ['Libro de Reclamaciones', `<p>Conforme al Código de Protección y Defensa del Consumidor, ponemos a tu disposición nuestro Libro de Reclamaciones virtual.</p>
    <form id="claimF" class="co-box grid2" style="margin-top:24px" novalidate>
      <label class="fld"><span>Nombres y apellidos</span><input name="n" required></label><label class="fld"><span>DNI</span><input name="d" required inputmode="numeric"></label>
      <label class="fld"><span>Correo</span><input name="e" type="email" required></label><label class="fld"><span>Tipo</span><select name="t"><option>Reclamo</option><option>Queja</option></select></label>
      <label class="fld span2"><span>Detalle</span><textarea name="x" rows="4" required></textarea></label>
      <button class="btn btn-pink">Registrar</button></form>`],
};
function viewInfo(slug) {
  const [t, body] = INFO[slug] || INFO.terminos;
  setPage(`<nav class="crumbs"><a href="#/">Inicio</a><span>/</span><span>${t}</span></nav><div class="info-page"><h1 class="page-title">${t}</h1>${body}</div>`);
  const cf = $('#claimF'); if (cf) cf.onsubmit = e => { e.preventDefault(); if ([...cf.elements].some(i => i.required && !i.value.trim())) return toast('Completa todos los campos'); const code = 'LR-' + String(Date.now()).slice(-7); const c = store.get('claims', []); c.push({ code, name: cf.n.value, dni: cf.d.value, email: cf.e.value, type: cf.t.value, text: cf.x.value, date: new Date().toISOString() }); store.set('claims', c); cf.outerHTML = `<div class="co-box" style="margin-top:24px"><h3>Registrado con el código ${code}</h3><p class="muted">Te responderemos en un plazo máximo de 15 días hábiles.</p></div>`; };
}

/* ───────── panel demo de la tienda ───────── */
function csv(rows) { return rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n'); }
function download(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
function viewPanel() {
  const orders = store.get('orders', []), leads = store.get('leads', []);
  const sales = orders.reduce((a, o) => a + o.total, 0);
  setPage(`<nav class="crumbs"><a href="#/">Inicio</a><span>/</span><span>Panel</span></nav>
    <h1 class="page-title">Panel de la tienda</h1>
    <div class="demo-note">${icon.shield}<span>Vista de demostración: estos datos viven solo en este navegador. En Shopify, los pedidos y clientes reales aparecen en el panel de administración de Shopify, con notificaciones por correo.</span></div>
    <div class="panel-stats"><div><b>${orders.length}</b><span>Pedidos</span></div><div><b>${fmt(sales)}</b><span>Ventas</span></div><div><b>${leads.length}</b><span>Registros con descuento</span></div><div><b>${orders.length ? fmt(Math.round(sales / orders.length)) : 'S/ 0'}</b><span>Ticket promedio</span></div></div>
    <div class="toolbar"><h2 style="font-size:1.4rem">Pedidos</h2><button class="btn btn-ghost" id="xOrders">Exportar CSV</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>Pedido</th><th>Fecha</th><th>Cliente</th><th>Celular</th><th>Productos</th><th>Pago</th><th>Estado</th><th>Total</th></tr></thead><tbody>
      ${orders.map(o => `<tr><td>${esc(o.num)}</td><td>${new Date(o.date).toLocaleString('es-PE')}</td><td>${esc(o.customer.name)}<br><span class="muted small">${esc(o.customer.email)}</span></td><td>${esc(o.customer.phone)}</td><td>${o.items.map(i => `${i.qty}× ${esc(i.name)} ${esc(i.cap)}`).join('<br>')}</td><td>${esc(o.payment)}</td><td><span class="status ${o.pay === 'card' ? 'paid' : 'pending'}">${esc(o.status)}</span></td><td>${fmt(o.total)}</td></tr>`).join('') || '<tr><td colspan="8" class="muted">Aún no hay pedidos. Haz una compra de prueba.</td></tr>'}
    </tbody></table></div>
    <div class="toolbar"><h2 style="font-size:1.4rem">Registros (popup de descuento y cuentas)</h2><button class="btn btn-ghost" id="xLeads">Exportar CSV</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>Fecha</th><th>Nombre</th><th>Correo</th><th>Celular</th><th>Origen</th></tr></thead><tbody>
      ${leads.map(l => `<tr><td>${new Date(l.date).toLocaleString('es-PE')}</td><td>${esc(l.name)}</td><td>${esc(l.email)}</td><td>${esc(l.phone)}</td><td>${esc(l.source)}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">Aún no hay registros.</td></tr>'}
    </tbody></table></div>
    <button class="btn btn-ghost" id="wipe">Borrar datos de prueba</button>`);
  $('#xOrders').onclick = () => download('boxera-pedidos.csv', csv([['Pedido', 'Fecha', 'Cliente', 'Correo', 'DNI', 'Celular', 'Productos', 'Entrega', 'Pago', 'Estado', 'Comprobante', 'Descuento', 'Envío', 'Total'], ...orders.map(o => [o.num, o.date, o.customer.name, o.customer.email, o.customer.dni, o.customer.phone, o.items.map(i => `${i.qty}x ${i.name} ${i.cap} ${i.color}`).join(' | '), o.shipping, o.payment, o.status, o.doc, o.disc, o.ship, o.total])]));
  $('#xLeads').onclick = () => download('boxera-registros.csv', csv([['Fecha', 'Nombre', 'Correo', 'Celular', 'Origen'], ...leads.map(l => [l.date, l.name, l.email, l.phone, l.source])]));
  $('#wipe').onclick = () => { if (!confirm('¿Borrar pedidos, registros y cuentas de prueba de este navegador?')) return; ['orders', 'leads', 'users', 'session', 'lead', 'claims', 'promo_seen'].forEach(k => localStorage.removeItem('bx_' + k)); viewPanel(); toast('Datos de prueba borrados'); };
}

/* ───────── arranque ───────── */
$('#year').textContent = new Date().getFullYear();
const waHref = wa('Hola Boxera, quiero información sobre un equipo.');
$('#waFloat').href = waHref; $('#footWa').href = waHref; $('#helpWa').href = waHref;
renderHome(); renderCart(); initCountdown(); observeReveals();
route();
maybeAutoPromo();
})();
