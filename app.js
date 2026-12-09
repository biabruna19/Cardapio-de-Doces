import { MODE, KINDS, loadData, saveItem, deleteItem, saveCategory, deleteCategory, saveSettings, seedFirebase, resetLocal, onAuth, login, logout, brl, esc, byOrder, resizeImage } from './store.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
let S, cats, items;
const state = { massa: null, kg: 1, rec: [], adic: [], qty: {}, step: 0, tipos: [], opt: [] };

// ---------- utilidades ----------
const activeCats = () => cats.filter(c => c.active !== false).sort(byOrder);
const itemsOf = (catId, all = false) => items.filter(i => i.catId === catId && (all || i.active !== false)).sort(byOrder);
const catOf = id => cats.find(c => c.id === id);
const itemsByKind = kind => activeCats().filter(c => c.kind === kind).flatMap(c => itemsOf(c.id));
const r2 = n => Math.round(n * 100) / 100;
const fmtKg = k => k < 1 ? Math.round(k * 1000) + ' g' : String(r2(k)).replace('.', ',') + ' kg';
const kgMin = () => S.pesoMinimo || 0.5, kgMax = () => Math.max(kgMin(), S.pesoMaximo || 10), kgStep = () => S.pesoPasso || 0.5;
const doceUnit = q => q >= 100 ? S.docinhoPrecoCento : S.docinhoPrecoPequeno;
const waLink = t => S.whatsapp ? 'https://wa.me/' + S.whatsapp.replace(/\D/g, '') + (t ? '?text=' + encodeURIComponent(t) : '') : null;
const parseMoney = v => { const n = parseFloat(String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3})/g, '').replace(',', '.')); return isNaN(n) ? null : n; };
const money = v => v == null ? '' : Number(v).toFixed(2).replace('.', ',');
const priceLabel = i => { const k = catOf(i.catId)?.kind; if (i.price == null || !KINDS[k]?.price) return ''; return brl(i.price) + (k === 'massa' || i.perKg ? ' / kg' : k === 'unidade' ? ' / un' : ''); };
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200); }
function ask(msg, sub = '') { return new Promise(res => { const d = $('#askDlg'); $('#askMsg').textContent = msg; $('#askSub').textContent = sub; d.returnValue = ''; d.onclose = () => res(d.returnValue === 'yes'); d.showModal(); }); }

// ================= SITE =================
function renderSite() {
  document.title = `${S.storeName} · Confeitaria artesanal`;
  $$('[data-store]').forEach(e => e.textContent = S.storeName);
  $('#tagline').textContent = S.tagline;
  $('#sinal').textContent = S.avisoSinal;
  $('#heroImg').src = S.heroImg || 'img/hero.jpg';
  const hello = waLink(`Olá, ${S.storeName}! Vim pelo site e gostaria de fazer uma encomenda.`);
  $$('[data-wa]').forEach(a => { if (hello) { a.href = hello; a.target = '_blank'; a.rel = 'noopener'; } else { a.href = '#'; a.removeAttribute('target'); } });
  $('#noWa').hidden = !!S.whatsapp || !authed;

  // remove escolhas de itens que sumiram
  const ok = id => items.some(i => i.id === id && i.active !== false && catOf(i.catId)?.active !== false);
  if (state.massa && !ok(state.massa)) state.massa = null;
  state.rec = state.rec.filter(ok); state.adic = state.adic.filter(ok);
  Object.keys(state.qty).forEach(id => { if (!ok(id)) delete state.qty[id]; });
  state.kg = Math.min(kgMax(), Math.max(state.kg, kgMin()));

  const shown = activeCats().filter(c => itemsOf(c.id).length);
  $('#products').innerHTML = shown.map(c => `<button class="prod" type="button" data-go="${c.id}"><img src="${esc(c.img)}" alt="" loading="lazy"><span>${esc(c.name)}</span></button>`).join('');
  $('#produtos').hidden = !shown.length;
  renderMenu(shown);
  renderBuilder();
  update();
}

function renderMenu(shown) {
  const rows = list => list.map(i => `<div class="mrow"><span class="n">${esc(i.name)}${i.desc ? `<small>${esc(i.desc)}</small>` : ''}</span>${priceLabel(i) ? `<i class="lead"></i><b>${priceLabel(i)}</b>` : ''}</div>`).join('');
  const flav = list => `<p class="mflav">${list.map(i => `<span>${esc(i.name)}</span>`).join(' ')}</p>`;
  const sub = c => c.desc || { massa: 'valor por quilo', recheio: `até ${S.maxRecheios} por bolo`, adicional: 'para deixar especial', docinho: 'para a sua festa', unidade: 'por unidade' }[c.kind] || '';
  const body = c => {
    const l = itemsOf(c.id);
    if (c.kind === 'recheio') return flav(l);
    if (c.kind === 'docinho') return `${flav(l)}<div class="mprice"><span>Até 30 un · <b>${brl(S.docinhoPrecoPequeno)}</b>/un</span><span>Cento · <b>${brl(S.docinhoPrecoCento)}</b>/un</span></div>`;
    if (c.kind === 'adicional') return rows(l) + (S.avisoAdereços ? `<p class="mnote">${esc(S.avisoAdereços)}</p>` : '');
    return rows(l);
  };
  $('#menuSheet').innerHTML = shown.map((c, k) => `<article class="vcard c${k % 4}" id="m-${esc(c.id)}">
      <div class="pn" aria-hidden="true"><span class="ini">${esc((c.name.trim()[0] || '♥').toUpperCase())}</span><span class="num">${String(k + 1).padStart(2, '0')}</span><svg viewBox="0 0 24 22"><path d="M12 20C5 14.5 1.5 11 1.5 6.8a5.2 5.2 0 0 1 10.5-1.6 5.2 5.2 0 0 1 10.5 1.6C22.5 11 19 14.5 12 20z" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></div>
      <div class="tx"><div class="hd"><h3>${esc(c.name)}</h3><small>${esc(sub(c))}</small></div>${body(c)}</div></article>`).join('');
  $('#msFoot').textContent = S.avisoSinal || '';
}

function showCat(id) {
  const el = document.getElementById('m-' + id); if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  setTimeout(() => el.classList.remove('flash'), 1600);
}

// ---------- Tipos de pedido ----------
const tiposAll = () => [...(S.tipos || [])].sort(byOrder);
const tipoOf = c => {
  if (!c) return null; const ts = tiposAll();
  if (c.tipo && ts.some(t => t.id === c.tipo)) return c.tipo;
  const want = ['massa', 'recheio', 'adicional'].includes(c.kind) ? 'bolo' : 'docinhos';
  return (ts.find(t => t.id === want) || ts[0])?.id || null;
};
const tipoName = id => tiposAll().find(t => t.id === id)?.name || '';
const catsOfTipo = tid => activeCats().filter(c => tipoOf(c) === tid && itemsOf(c.id).length);
const shopTipos = () => tiposAll().filter(t => t.active !== false && catsOfTipo(t.id).length);
const selItem = it => !!it && state.tipos.includes(tipoOf(catOf(it.catId)));
const RULES = {
  taxa: { label: 'Taxa fixa (soma ao pedido)', val: 'Valor (R$)', opt: true },
  porkg: { label: 'Taxa por kg do bolo', val: 'Valor por kg (R$)', opt: true },
  desconto: { label: 'Desconto em porcentagem', val: 'Desconto (%)' },
  minimo: { label: 'Valor mínimo do pedido', val: 'Valor mínimo (R$)' },
  aviso: { label: 'Aviso (só um texto)' },
};

// ---------- Pedido em etapas ----------
let STEPS = [];
function stepList() { return STEPS.filter(s => !s.tipo || state.tipos.includes(s.tipo)); }

function renderBuilder() {
  const curKey = STEPS.length ? stepList()[state.step]?.key : null;
  STEPS = [];
  const choice = (type, name, i, sub, checked, photo) => `<label class="choice ${photo ? 'photo' : ''}"><input type="${type}" name="${name}" value="${i.id}" ${checked ? 'checked' : ''}><span>${photo ? `<img src="${esc(i.img || catOf(i.catId)?.img || '')}" alt="" loading="lazy">` : ''}<b style="font-weight:500">${esc(i.name)}</b>${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  const qcard = (i, sub, n) => `<div class="qcard ${state.qty[i.id] ? 'has' : ''}" data-qc="${i.id}"><span>${esc(i.name)}${sub ? `<small>${sub}</small>` : ''}</span><div class="stepper"><button type="button" data-q="${i.id}" data-d="-${n}" aria-label="Menos ${esc(i.name)}">−</button><output id="q-${i.id}">${state.qty[i.id] || 0}</output><button type="button" data-q="${i.id}" data-d="${n}" aria-label="Mais ${esc(i.name)}">+</button></div></div>`;
  const tipos = shopTipos();
  state.tipos = state.tipos.filter(id => tipos.some(t => t.id === id));
  if (tipos.length === 1 && !state.tipos.length) state.tipos = [tipos[0].id];
  STEPS.push({ key: 'tipo', short: 'Pedido', title: 'O que você vai encomendar?', hint: 'Pode escolher mais de uma opção.',
    html: `<div class="choices">${tipos.map(t => `<label class="choice ${t.img ? 'photo' : ''}"><input type="checkbox" name="tipo" value="${esc(t.id)}" ${state.tipos.includes(t.id) ? 'checked' : ''}><span>${t.img ? `<img src="${esc(t.img)}" alt="" loading="lazy">` : ''}<b style="font-weight:500">${esc(t.name)}</b>${t.desc ? `<small>${esc(t.desc)}</small>` : ''}</span></label>`).join('')}</div>` });
  let kgDone = false;
  tipos.forEach(t => {
    const cs = catsOfTipo(t.id);
    cs.forEach((c, k) => {
      const l = itemsOf(c.id), base = { key: 'c-' + c.id, tipo: t.id, kind: c.kind, catId: c.id, last: k === cs.length - 1, short: c.name, title: c.name, hint: c.desc || '' };
      if (c.kind === 'massa') {
        const kg = kgDone ? '' : `<div class="kgbox"><div><b>Tamanho do bolo</b><small class="hint">de ${fmtKg(kgMin())} a ${fmtKg(kgMax())}</small></div><div class="stepper"><button type="button" data-kg="-1" aria-label="Diminuir peso">−</button><output id="kg">${fmtKg(state.kg)}</output><button type="button" data-kg="1" aria-label="Aumentar peso">+</button></div></div>`;
        kgDone = true;
        STEPS.push({ ...base, title: 'Escolha a massa', hint: c.desc || 'Valor por quilo.', html: `<div class="choices">${l.map(i => choice('radio', 'massa', i, priceLabel(i), state.massa === i.id, !!i.img)).join('')}</div>${kg}` });
      } else if (c.kind === 'recheio') STEPS.push({ ...base, title: 'Escolha os recheios', hint: `Até ${S.maxRecheios} sabores.`, html: `<div class="choices">${l.map(i => choice('checkbox', 'rec', i, '', state.rec.includes(i.id))).join('')}</div>` });
      else if (c.kind === 'adicional') STEPS.push({ ...base, hint: 'Opcional. ' + (S.avisoAdereços || ''), html: `<div class="choices">${l.map(i => choice('checkbox', 'adic', i, '+ ' + priceLabel(i), state.adic.includes(i.id))).join('')}</div>` });
      else if (c.kind === 'docinho') STEPS.push({ ...base, hint: base.hint || 'Escolha a quantidade de cada sabor.', html: `<div class="qinfo"><span>De ${S.docinhoPasso} em ${S.docinhoPasso}</span><span>${brl(S.docinhoPrecoPequeno)} a unidade</span><span>${brl(S.docinhoPrecoCento)} a partir de 100</span></div><div class="qgrid">${l.map(i => qcard(i, '', S.docinhoPasso)).join('')}</div>` });
      else STEPS.push({ ...base, hint: base.hint || 'Escolha a quantidade.', html: `<div class="qgrid">${l.map(i => qcard(i, priceLabel(i), 1)).join('')}</div>` });
    });
  });
  STEPS.push({ key: 'dados', short: 'Enviar', title: 'Revise e envie', hint: 'Confira o pedido e coloque seus dados. Ele vai pronto para o meu WhatsApp.',
    html: `<ul class="review" id="review"></ul><div class="choices" id="optRules" hidden></div><ul class="avisos" id="avisos"></ul>
      <div class="two"><div class="field"><label for="fNome">Seu nome</label><input class="input" id="fNome" autocomplete="name"></div>
      <div class="field"><label for="fData">Data da festa</label><input class="input" id="fData" type="date"></div></div>
      <div class="field"><label for="fObs">Tema, cores ou ideia de decoração</label><textarea class="input" id="fObs" rows="3" placeholder="Ex.: bolo branco com laços rosa, escrito “Feliz 1 ano, Laura”"></textarea></div>` });
  const keep = ['fNome', 'fData', 'fObs'].map(id => $('#' + id)?.value || '');
  $('#steps').innerHTML = STEPS.map(s => `<section class="wstep" data-key="${esc(s.key)}" aria-label="${esc(s.title)}"><div class="wnum"></div><h4>${esc(s.title)}</h4><p class="hint">${esc(s.hint)}</p>${s.html}</section>`).join('');
  ['fNome', 'fData', 'fObs'].forEach((id, k) => { $('#' + id).value = keep[k]; });
  const k = stepList().findIndex(s => s.key === curKey);
  state.step = k >= 0 ? k : Math.min(state.step, stepList().length - 1);
  showStep(false);
}

function showStep(scroll = true) {
  const list = stepList(); state.step = Math.min(state.step, list.length - 1); const cur = list[state.step];
  $$('.wstep').forEach(el => {
    const on = el.dataset.key === cur.key; el.classList.toggle('on', on);
    if (on) el.querySelector('.wnum').textContent = `etapa ${state.step + 1} de ${list.length}`;
  });
  $('#wizProgress').innerHTML = list.map((s, i) => `<li class="${i < state.step ? 'done' : i === state.step ? 'on' : ''}"><button type="button" data-goto="${i}" ${i > state.step ? 'disabled' : ''} aria-current="${i === state.step ? 'step' : 'false'}"><span class="bar"></span>${esc(s.short)}</button></li>`).join('');
  const last = state.step === list.length - 1;
  $('#wPrev').style.visibility = state.step ? 'visible' : 'hidden';
  $('#wNext').hidden = last; $('#wSend').hidden = !last;
  $('#wErr').textContent = '';
  $$('[name=rec]').forEach(x => x.disabled = !x.checked && state.rec.length >= S.maxRecheios);
  if (last) renderReview();
  if (scroll) { const top = $('#monte').getBoundingClientRect().top + scrollY - 90; if (Math.abs(scrollY - top) > 120) window.scrollTo({ top, behavior: 'smooth' }); }
}

function tipoFilled(tid) {
  const cs = catsOfTipo(tid).map(c => c.id);
  const m = items.find(i => i.id === state.massa);
  if (m && cs.includes(m.catId)) return true;
  return Object.entries(state.qty).some(([id, q]) => q > 0 && cs.includes(items.find(i => i.id === id)?.catId));
}

function stepError() {
  const cur = stepList()[state.step];
  if (cur.key === 'tipo') return state.tipos.length ? '' : 'Escolha o que você vai encomendar.';
  if (cur.kind === 'massa') { const m = items.find(i => i.id === state.massa); if (!m || m.catId !== cur.catId) return 'Escolha a massa do bolo.'; }
  if (cur.kind === 'recheio' && !state.rec.length) return 'Escolha pelo menos um recheio.';
  if (cur.last && !tipoFilled(cur.tipo)) return `Escolha pelo menos um item em ${tipoName(cur.tipo)}.`;
  return '';
}

function renderReview() {
  const { lines, total, opts, avisos, min } = compute();
  $('#review').innerHTML = (lines.length ? lines.map(([x, y, sub]) => `<li class="${sub ? 'sub' : ''}"><span>${esc(x)}</span><span>${y}</span></li>`).join('') : '<li><span>Nada escolhido ainda.</span></li>') + `<li><span class="tot">Total estimado</span><span class="tot">${brl(total)}</span></li>`;
  $('#optRules').innerHTML = opts.map(r => `<label class="choice"><input type="checkbox" name="opt" value="${esc(r.id)}" ${state.opt.includes(r.id) ? 'checked' : ''}><span><b style="font-weight:500">${esc(r.name)}</b><small>+ ${brl(r.value)}${r.kind === 'porkg' ? ' por kg' : ''}${r.text ? ' · ' + esc(r.text) : ''}</small></span></label>`).join('');
  $('#optRules').hidden = !opts.length;
  $('#avisos').innerHTML = [...avisos, min ? `Pedido mínimo: ${brl(min)}.` : ''].filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
}

function compute() {
  const get = id => items.find(i => i.id === id);
  const lines = []; let total = 0;
  const m0 = state.massa && get(state.massa), m = selItem(m0) ? m0 : null;
  if (m) {
    const v = m.price * state.kg; total += v;
    lines.push([`${m.name} · ${fmtKg(state.kg)}`, brl(v)]);
    const rec = state.rec.filter(id => selItem(get(id)));
    if (rec.length) lines.push(['Recheio: ' + rec.map(id => get(id)?.name).join(' + '), '', 1]);
    state.adic.filter(id => selItem(get(id))).forEach(id => { const x = get(id); const v = x.perKg ? x.price * state.kg : x.price; total += v; lines.push([x.name, brl(v)]); });
  }
  const sel = Object.entries(state.qty).filter(([, q]) => q > 0).map(([id, q]) => [get(id), q]).filter(([i]) => selItem(i));
  const doces = sel.filter(([i]) => catOf(i.catId)?.kind === 'docinho');
  const qd = doces.reduce((s, [, q]) => s + q, 0);
  if (qd) {
    const v = qd * doceUnit(qd); total += v;
    lines.push([`${qd} docinhos (${brl(doceUnit(qd))}/un)`, brl(v)]);
    lines.push([doces.map(([i, q]) => `${q} ${i.name}`).join(', '), '', 1]);
  }
  sel.filter(([i]) => catOf(i.catId)?.kind === 'unidade').forEach(([i, q]) => { const v = q * (i.price || 0); total += v; lines.push([`${q}× ${i.name}`, brl(v)]); });
  const any = !!(m || sel.length);
  const avisos = [], opts = []; let min = 0, pct = 0;
  (S.regras || []).filter(r => r.active !== false && (!r.tipo || r.tipo === 'todos' || state.tipos.includes(r.tipo))).forEach(r => {
    if (r.kind === 'aviso') { avisos.push(r.text || r.name); return; }
    if (r.kind === 'minimo') { min = Math.max(min, +r.value || 0); return; }
    if (r.kind === 'desconto') { pct += +r.value || 0; return; }
    if (r.kind === 'porkg' && !m) return;
    if (r.opcional) opts.push(r);
    if ((r.opcional && !state.opt.includes(r.id)) || !any) return;
    const v = r.kind === 'porkg' ? r2((+r.value || 0) * state.kg) : (+r.value || 0);
    total += v; lines.push([r.name + (r.kind === 'porkg' ? ` (${fmtKg(state.kg)})` : ''), brl(v)]);
  });
  if (pct && any) { const d = r2(total * Math.min(pct, 100) / 100); total = r2(total - d); lines.push([`Desconto (${String(pct).replace('.', ',')}%)`, '− ' + brl(d)]); }
  return { lines, total, m, any, min, avisos, opts };
}

function update() {
  const { lines, total, m } = compute();
  $('#sumList').innerHTML = lines.length ? lines.map(([x, y, sub]) => `<li class="${sub ? 'sub' : ''}"><span>${esc(x)}</span><span>${y}</span></li>`).join('') : '<li class="empty">Escolha uma massa ou outros produtos para começar.</li>';
  $('#sumTotal').textContent = brl(total);
  $('#wTotal').textContent = brl(total);
  $('#sumNote').textContent = 'Valor estimado. ' + [S.avisoSinal, m ? S.avisoAdereços : ''].filter(Boolean).join(' ');
  $('#sumErr').textContent = '';
  $$('.send-wa').forEach(x => x.href = waLink(message()) || '#');
  if ($('#review') && $('.wstep.on')?.dataset.key === 'dados') renderReview();
}

function message() {
  const { lines, total } = compute();
  const d = $('#fData')?.value, obs = $('#fObs')?.value.trim();
  return [
    `Olá, ${S.storeName}! Gostaria de fazer uma encomenda 🎂`, '',
    `*Nome:* ${$('#fNome')?.value.trim() || ''}`,
    `*Data:* ${d ? d.split('-').reverse().join('/') : 'a combinar'}`, '',
    ...lines.map(([a, b, sub]) => (sub ? '   ' + a : '• ' + a) + (b ? ` — ${b}` : '')), '',
    `*Total estimado:* ${brl(total)}`,
    obs ? `\n*Decoração / observações:* ${obs}` : '',
  ].join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function validate() {
  const { total, any, min } = compute();
  const err = t => { $('#sumErr').textContent = t; $('#wErr').textContent = t; return false; };
  if (!state.tipos.length || !any) return err('Escolha o que você vai encomendar.');
  for (const tid of state.tipos) if (!tipoFilled(tid)) return err(`Escolha pelo menos um item em ${tipoName(tid)}.`);
  const m = items.find(i => i.id === state.massa);
  if (selItem(m) && catsOfTipo(tipoOf(catOf(m.catId))).some(c => c.kind === 'recheio') && !state.rec.length) return err('Escolha pelo menos um recheio.');
  if (min && total < min) return err(`O pedido mínimo é de ${brl(min)}.`);
  const last = stepList().length - 1;
  if (!$('#fNome').value.trim()) { if (state.step !== last) { state.step = last; showStep(); } setTimeout(() => $('#fNome').focus(), 50); return err('Coloque seu nome.'); }
  if (!S.whatsapp) return err('O WhatsApp da loja ainda não foi cadastrado.');
  $$('.send-wa').forEach(x => x.href = waLink(message()));
  return true;
}

function goSec(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }

function bindSite() {
  const f = $('#builder');
  f.addEventListener('submit', e => e.preventDefault());
  f.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'massa') state.massa = t.value;
    if (t.name === 'tipo') { state.tipos = $$('[name=tipo]:checked').map(x => x.value); showStep(false); }
    if (t.name === 'opt') state.opt = $$('[name=opt]:checked').map(x => x.value);
    if (t.name === 'rec') { state.rec = $$('[name=rec]:checked').map(x => x.value); $$('[name=rec]').forEach(x => x.disabled = !x.checked && state.rec.length >= S.maxRecheios); }
    if (t.name === 'adic') state.adic = $$('[name=adic]:checked').map(x => x.value);
    $('#wErr').textContent = '';
    update();
  });
  f.addEventListener('input', e => { if (['fNome', 'fData', 'fObs'].includes(e.target.id)) $$('.send-wa').forEach(x => x.href = waLink(message()) || '#'); });
  f.addEventListener('click', e => {
    const r = e.target.closest('.choice')?.querySelector('[name=massa]');
    const kb = e.target.closest('[data-kg]');
    if (kb) { state.kg = r2(Math.min(kgMax(), Math.max(kgMin(), state.kg + Number(kb.dataset.kg) * kgStep()))); $('#kg').textContent = fmtKg(state.kg); update(); }
    const qb = e.target.closest('[data-q]');
    if (qb) { const id = qb.dataset.q; state.qty[id] = Math.max(0, (state.qty[id] || 0) + Number(qb.dataset.d)); $('#q-' + CSS.escape(id)).textContent = state.qty[id]; qb.closest('.qcard').classList.toggle('has', state.qty[id] > 0); update(); }
    const go = e.target.closest('[data-goto]');
    if (go && !go.disabled) { state.step = +go.dataset.goto; showStep(); }
  });
  $('#wNext').onclick = () => { const er = stepError(); if (er) { $('#wErr').textContent = er; return; } state.step = Math.min(stepList().length - 1, state.step + 1); showStep(); };
  $('#wPrev').onclick = () => { state.step = Math.max(0, state.step - 1); showStep(); };
  $$('.send-wa').forEach(x => x.addEventListener('click', e => { if (!validate()) e.preventDefault(); }));
  $('#products').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) showCat(b.dataset.go); });
  document.addEventListener('click', e => {
    const x = e.target.closest('[data-sec],[data-go-sec]'); if (!x) return;
    e.preventDefault(); goSec(x.dataset.sec || x.dataset.goSec);
  });
  $$('[data-wa]').forEach(x => x.addEventListener('click', e => { if (!S.whatsapp) { e.preventDefault(); toast('WhatsApp ainda não cadastrado.'); } }));
  new IntersectionObserver(es => es.forEach(en => document.body.classList.toggle('in-wiz', en.isIntersecting)), { threshold: 0.05 }).observe($('#monte'));
  const mm = $('#mmenu'), bg = $('#burger');
  const setMenu = open => { mm.hidden = !open; bg.setAttribute('aria-expanded', open); bg.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu'); };
  bg.onclick = e => { e.stopPropagation(); setMenu(mm.hidden); };
  mm.addEventListener('click', e => { if (e.target.closest('[data-mm]')) setMenu(false); });
  document.addEventListener('click', e => { if (!mm.hidden && !e.target.closest('#mmenu')) setMenu(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !mm.hidden) { setMenu(false); bg.focus(); } });
  window.addEventListener('scroll', () => {
    $('#nav').classList.toggle('scrolled', scrollY > 8);
    let cur = 'inicio';
    for (const id of ['cardapio', 'monte']) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < 160) cur = id; }
    $$('#links a, #mmenu a[data-sec]').forEach(x => x.classList.toggle('on', x.dataset.sec === cur));
  }, { passive: true });
}

// ================= ÁREA DA CONFEITEIRA =================
let ptab = 'cardapio', authed = false, editCat = null, editItem = null, itemCat = null, pendingImg, selCat = null;

function route() {
  const panel = location.hash === '#painel';
  $('#site').hidden = panel; $('#painel').hidden = !panel;
  document.body.classList.toggle('in-panel', panel);
  $$('.nav .links, .nav .btn-order').forEach(el => el.style.visibility = panel ? 'hidden' : '');
  window.scrollTo(0, 0);
  if (panel) { if (authed) renderPanel(); }
  else renderSite();
}

const PTITLE = { cardapio: 'Cardápio', tipos: 'Tipos de pedido', loja: 'Loja e textos', regras: 'Preços e regras' };
function renderPanel() {
  $$('.ptab[data-ptab]').forEach(t => t.setAttribute('aria-selected', t.dataset.ptab === ptab));
  $('#pTitle').textContent = PTITLE[ptab];
  renderStats();
  ({ cardapio: renderCatalog, tipos: renderTipos, loja: renderLoja, regras: renderRegras })[ptab]();
}
function renderStats() {
  const hid = items.filter(i => i.active === false).length + cats.filter(c => c.active === false).length;
  $('#pStats').innerHTML = `
    <div class="stat"><small>Categorias</small><b>${cats.length}</b></div>
    <div class="stat"><small>Itens</small><b>${items.length}</b></div>
    <div class="stat"><small>Ocultos</small><b>${hid}</b></div>
    ${S.whatsapp ? `<div class="stat"><small>WhatsApp</small><b style="font-size:16px;font-weight:500">+${esc(S.whatsapp)}</b></div>` : `<div class="stat warn"><small>WhatsApp</small><b>Não cadastrado · <a href="#" data-goptab="loja">cadastrar</a></b></div>`}`;
}

const ic = (id, attrs, label, cls = '') => `<button class="mini ${cls}" type="button" ${attrs} aria-label="${label}" title="${label}"><svg><use href="#${id}"/></svg></button>`;

function renderCatalog() {
  const q = ($('#pSearch')?.value || '').trim().toLowerCase();
  const list = [...cats].sort(byOrder);
  if (!list.find(c => c.id === selCat)) selCat = list[0]?.id || null;
  const irow = (i, k, its, c, sortable) => `<div class="irow ${i.active === false ? 'off' : ''}">
      <img src="${esc(i.img || c.img)}" alt="">
      <div class="tx"><b>${esc(i.name)}${i.active === false ? '<span class="badge">oculto</span>' : ''}</b><small>${q ? esc(c.name) + (i.desc ? ' · ' : '') : ''}${esc(i.desc || '')}</small></div>
      <span class="pr">${priceLabel(i)}</span>
      ${sortable ? ic('up', `data-imv="${i.id}" data-dir="-1" ${k ? '' : 'disabled'}`, 'Subir item') + ic('down', `data-imv="${i.id}" data-dir="1" ${k < its.length - 1 ? '' : 'disabled'}`, 'Descer item') : ''}
      ${ic(i.active === false ? 'eyeoff' : 'eye', `data-ihide="${i.id}"`, i.active === false ? 'Mostrar item' : 'Ocultar item')}
      ${ic('edit', `data-ied="${i.id}"`, 'Editar ' + esc(i.name))}
      ${ic('del', `data-idl="${i.id}"`, 'Excluir ' + esc(i.name), 'del')}
    </div>`;
  let detail;
  if (q) {
    const found = items.filter(i => (i.name + ' ' + (i.desc || '')).toLowerCase().includes(q));
    detail = `<div class="cdetail"><div class="cd-head"><div class="tx"><h2>Busca: “${esc(q)}”</h2><small>${found.length} ${found.length === 1 ? 'item encontrado' : 'itens encontrados'}</small></div></div>
      ${found.map(i => irow(i, 0, found, catOf(i.catId) || {}, false)).join('') || '<div class="empty-p">Nada encontrado.</div>'}</div>`;
  } else if (selCat) {
    const c = catOf(selCat), n = list.indexOf(c), its = itemsOf(c.id, true), off = c.active === false;
    detail = `<div class="cdetail">
      <div class="cd-head"><img src="${esc(c.img)}" alt="">
        <div class="tx"><h2>${esc(c.name)}${off ? '<span class="badge">oculta</span>' : ''}</h2><small>Tipo: ${esc(tipoName(tipoOf(c)))} · ${esc(KINDS[c.kind]?.label || '')}${c.desc ? ' · ' + esc(c.desc) : ''}</small></div>
        <div class="cd-acts">
          ${ic('up', `data-cmv="${c.id}" data-dir="-1" ${n ? '' : 'disabled'}`, 'Subir categoria')}
          ${ic('down', `data-cmv="${c.id}" data-dir="1" ${n < list.length - 1 ? '' : 'disabled'}`, 'Descer categoria')}
          ${ic(off ? 'eyeoff' : 'eye', `data-chide="${c.id}"`, off ? 'Mostrar categoria' : 'Ocultar categoria')}
          ${ic('edit', `data-ced="${c.id}"`, 'Editar categoria ' + esc(c.name))}
          ${ic('del', `data-cdl="${c.id}"`, 'Excluir categoria ' + esc(c.name), 'del')}
        </div></div>
      ${its.length ? its.map((i, k) => irow(i, k, its, c, true)).join('') : '<div class="empty-p">Nenhum item nesta categoria ainda.</div>'}
      <div class="cd-bar"><span>${its.length} ${its.length === 1 ? 'item' : 'itens'}</span><button class="btn btn-pink btn-sm" type="button" data-iadd="${c.id}">+ Adicionar item</button></div>
    </div>`;
  } else detail = '<div class="cdetail"><div class="empty-p">Crie a primeira categoria do cardápio.</div></div>';
  const hadFocus = document.activeElement?.id === 'pSearch';
  $('#pBody').innerHTML = `
    <div class="toolbar"><input class="input" id="pSearch" type="search" placeholder="Buscar item em todo o cardápio…" value="${esc(q)}" aria-label="Buscar item"></div>
    <div class="cat-layout">
      <div class="clist" role="list">
        ${list.map(c => `<button class="cbtn ${c.active === false ? 'off' : ''}" type="button" data-csel="${c.id}" aria-current="${!q && c.id === selCat}"><img src="${esc(c.img)}" alt=""><span><b>${esc(c.name)}</b><small>${itemsOf(c.id, true).length} itens${c.active === false ? ' · oculta' : ''}</small></span></button>`).join('')}
        <button class="cadd" type="button" data-cadd>+ Nova categoria</button>
      </div>
      ${detail}
    </div>`;
  if (hadFocus) { const s = $('#pSearch'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
}

async function swapOrder(arr, id, dir, save) {
  const a = arr.findIndex(x => x.id === id), b = a + dir;
  if (b < 0 || b >= arr.length) return;
  [arr[a], arr[b]] = [arr[b], arr[a]]; arr.forEach((x, k) => x.order = k);
  renderCatalog(); await Promise.all(arr.map(save));
}
const refresh = () => { renderStats(); renderCatalog(); };

// ---- Categoria ----
function openCat(c) {
  editCat = c; pendingImg = undefined;
  $('#catTitle').textContent = c ? 'Editar categoria' : 'Nova categoria';
  $('#cName').value = c?.name || '';
  $('#cKind').innerHTML = Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  $('#cKind').value = c?.kind || 'unidade';
  $('#cTipo').innerHTML = tiposAll().map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('');
  $('#cTipo').value = c ? tipoOf(c) : (tiposAll()[0]?.id || '');
  $('#cDesc').value = c?.desc || '';
  $('#cImgPrev').src = c?.img || 'img/cat-massas.jpg';
  $('#cActive').checked = c ? c.active !== false : true;
  $('#cErr').textContent = '';
  $('#catDlg').showModal();
}
async function submitCat(e) {
  e.preventDefault();
  const name = $('#cName').value.trim();
  if (!name) return ($('#cErr').textContent = 'Dê um nome para a categoria.');
  const c = { ...(editCat || { order: cats.length ? Math.max(...cats.map(x => x.order ?? 0)) + 1 : 0, img: 'img/cat-massas.jpg' }), name, kind: $('#cKind').value, tipo: $('#cTipo').value, desc: $('#cDesc').value.trim(), active: $('#cActive').checked };
  if (pendingImg) c.img = pendingImg;
  $('#cSave').disabled = true;
  try { await saveCategory(c); const k = cats.findIndex(x => x.id === c.id); if (k >= 0) cats[k] = c; else cats.push(c); $('#catDlg').close(); selCat = c.id; refresh(); toast(editCat ? 'Categoria atualizada' : 'Categoria criada'); }
  catch (err) { console.error(err); $('#cErr').textContent = 'Não foi possível salvar. Verifique a internet.'; }
  finally { $('#cSave').disabled = false; }
}

// ---- Item ----
function openItem(item, catId) {
  editItem = item; itemCat = catOf(item?.catId || catId); pendingImg = undefined;
  const kind = KINDS[itemCat.kind];
  $('#itemTitle').textContent = item ? 'Editar item' : `Novo item em ${itemCat.name}`;
  $('#iName').value = item?.name || '';
  $('#iDesc').value = item?.desc || '';
  $('#iPrice').value = money(item?.price);
  $('#iPriceW').hidden = !kind.price;
  $('#iPriceHint').textContent = itemCat.kind === 'massa' ? '(por kg)' : itemCat.kind === 'unidade' ? '(por unidade)' : '';
  $('#iPerKgW').hidden = !kind.perKg;
  $('#iPerKg').checked = !!item?.perKg;
  $('#iImgPrev').src = item?.img || itemCat.img;
  $('#iActive').checked = item ? item.active !== false : true;
  $('#iErr').textContent = '';
  $('#itemDlg').showModal();
}
async function submitItem(e) {
  e.preventDefault();
  const kind = KINDS[itemCat.kind];
  const name = $('#iName').value.trim(), price = parseMoney($('#iPrice').value);
  if (!name) return ($('#iErr').textContent = 'Preencha o nome.');
  if (kind.price && price == null) return ($('#iErr').textContent = 'Preencha o preço.');
  const same = items.filter(i => i.catId === itemCat.id);
  const it = { ...(editItem || { catId: itemCat.id, order: same.length ? Math.max(...same.map(i => i.order ?? 0)) + 1 : 0, img: '' }),
    name, desc: $('#iDesc').value.trim(), price: kind.price ? price : null, perKg: kind.perKg ? $('#iPerKg').checked : false, active: $('#iActive').checked };
  if (pendingImg !== undefined) it.img = pendingImg;
  $('#iSave').disabled = true;
  try { await saveItem(it); const k = items.findIndex(x => x.id === it.id); if (k >= 0) items[k] = it; else items.push(it); $('#itemDlg').close(); refresh(); toast(editItem ? 'Item atualizado' : 'Item adicionado'); }
  catch (err) { console.error(err); $('#iErr').textContent = 'Não foi possível salvar. Verifique a internet.'; }
  finally { $('#iSave').disabled = false; }
}

// ---- Loja e regras ----
const fld = (id, label, val, extra = '') => `<div class="field"><label for="${id}">${label}</label><input class="input" id="${id}" value="${esc(val)}" ${extra}></div>`;
function renderLoja() {
  $('#pBody').innerHTML = `<form id="lojaForm" novalidate>
    <div class="cfg"><h3>Loja</h3>
      ${fld('sName', 'Nome da loja', S.storeName)}
      ${fld('sWa', 'WhatsApp que recebe os pedidos (com DDD)', S.whatsapp, 'inputmode="tel" placeholder="(11) 99999-8888"')}
      ${fld('sTag', 'Frase do topo', S.tagline)}
      <div class="field"><label>Foto do topo</label><div class="imgpick"><img id="sHeroPrev" src="${esc(S.heroImg)}" alt=""><input type="file" id="sHero" accept="image/*" hidden><button type="button" class="btn btn-ghost btn-sm" data-pick="sHero">Trocar foto</button></div></div>
    </div>
    ${MODE === 'local' ? `<div class="cfg"><h3>Senha da Área da confeiteira</h3>
      <div class="two"><div class="field"><label for="sNewPass">Nova senha</label><input class="input" id="sNewPass" type="password" autocomplete="new-password" placeholder="deixe em branco para manter"></div>
      <div class="field"><label for="sNewPass2">Repita a nova senha</label><input class="input" id="sNewPass2" type="password" autocomplete="new-password"></div></div>
      <p class="perr" id="sPassErr"></p></div>` : ''}
    <div class="cfg"><h3>Avisos</h3>
      ${fld('sSinal', 'Sinal', S.avisoSinal)}
      ${fld('sAd', 'Adereços', S.avisoAdereços)}
    </div>
    <button class="btn btn-pink" style="width:100%">Salvar loja e textos</button>
  </form>`;
  const imgs = {};
  $$('#lojaForm [data-pick]').forEach(b => b.onclick = () => $('#' + b.dataset.pick).click());
  ['sHero'].forEach(id => $('#' + id).onchange = async e => { const f = e.target.files[0]; if (!f) return; imgs[id] = await resizeImage(f, 1200); $('#' + id + 'Prev').src = imgs[id]; });
  $('#lojaForm').onsubmit = async e => {
    e.preventDefault();
    let wa = $('#sWa').value.replace(/\D/g, ''); if (wa && !wa.startsWith('55') && wa.length <= 11) wa = '55' + wa;
    const extra = {};
    const np = $('#sNewPass')?.value || '';
    if (np) {
      if (np.length < 6) return ($('#sPassErr').textContent = 'A senha precisa ter pelo menos 6 caracteres.');
      if (np !== $('#sNewPass2').value) return ($('#sPassErr').textContent = 'As senhas não são iguais.');
      extra.senhaHash = await hashPass(np); try { sessionStorage.setItem(SKEY, extra.senhaHash); } catch {}
    }
    await persist({ ...extra, storeName: $('#sName').value.trim() || 'Alexia Vitória', whatsapp: wa, tagline: $('#sTag').value.trim(), avisoSinal: $('#sSinal').value.trim(), avisoAdereços: $('#sAd').value.trim(), ...(imgs.sHero ? { heroImg: imgs.sHero } : {}) });
    renderLoja();
  };
}
function renderRegras() {
  $('#pBody').innerHTML = `<form id="regrasForm" novalidate>
    <div class="cfg"><h3>Docinhos</h3>
      <div class="two">${fld('rDp', 'Preço por unidade até 99 (R$)', money(S.docinhoPrecoPequeno), 'inputmode="decimal"')}${fld('rDc', 'Preço por unidade a partir de 100 (R$)', money(S.docinhoPrecoCento), 'inputmode="decimal"')}</div>
      ${fld('rPasso', 'Quantidade mínima por sabor (de quanto em quanto)', S.docinhoPasso, 'type="number" min="1" max="100"')}
    </div>
    <div class="cfg"><h3>Bolos</h3>
      <div class="two">${fld('rMr', 'Máximo de recheios por bolo', S.maxRecheios, 'type="number" min="1" max="6"')}</div>
      <p class="hint" style="margin:4px 0 12px">Quanto o cliente pode pedir de bolo. Use vírgula: 0,5 = 500 g.</p>
      <div class="two">${fld('rPm', 'Peso mínimo (kg)', String(kgMin()).replace('.', ','), 'inputmode="decimal"')}${fld('rPx', 'Peso máximo (kg)', String(kgMax()).replace('.', ','), 'inputmode="decimal"')}</div>
      ${fld('rPs', 'Aumenta de quanto em quanto (kg)', String(kgStep()).replace('.', ','), 'inputmode="decimal"')}
      <p class="perr" id="rErr"></p>
    </div>
    <button class="btn btn-pink" style="width:100%">Salvar preços e regras</button>
  </form>
  <div class="cfg" style="margin-top:18px"><h3>Regras personalizadas</h3>
    <p class="hint" style="margin-bottom:14px">Taxas (entrega, topo…), descontos, valor mínimo ou avisos que entram no “Monte seu pedido”.</p>
    <div class="cdetail">${(S.regras || []).length ? S.regras.map(r => `<div class="irow ${r.active === false ? 'off' : ''}"><div class="tx"><b>${esc(r.name)}${r.active === false ? '<span class="badge">desativada</span>' : ''}${r.opcional ? '<span class="rtag">opcional</span>' : ''}</b><small>${esc(ruleDesc(r))}</small></div>
      ${ic(r.active === false ? 'eyeoff' : 'eye', `data-rhide="${r.id}"`, r.active === false ? 'Ativar regra' : 'Desativar regra')}${ic('edit', `data-red="${r.id}"`, 'Editar regra ' + esc(r.name))}${ic('del', `data-rdl="${r.id}"`, 'Excluir regra ' + esc(r.name), 'del')}</div>`).join('') : '<div class="empty-p" style="border-top:0">Nenhuma regra ainda.</div>'}</div>
    <div style="text-align:right;margin-top:12px"><button class="btn btn-pink btn-sm" type="button" data-radd>+ Nova regra</button></div>
  </div>`;
  $('#regrasForm').onsubmit = async e => {
    e.preventDefault();
    const pm = parseMoney($('#rPm').value), px = parseMoney($('#rPx').value), ps = parseMoney($('#rPs').value);
    if (!(pm > 0) || !(px > 0) || !(ps > 0)) return ($('#rErr').textContent = 'Preencha os pesos com números maiores que zero.');
    if (pm > px) return ($('#rErr').textContent = 'O peso mínimo não pode ser maior que o máximo.');
    await persist({ docinhoPrecoPequeno: parseMoney($('#rDp').value) ?? S.docinhoPrecoPequeno, docinhoPrecoCento: parseMoney($('#rDc').value) ?? S.docinhoPrecoCento,
      docinhoPasso: Math.max(1, parseInt($('#rPasso').value) || 10), maxRecheios: Math.max(1, parseInt($('#rMr').value) || 2), pesoMinimo: pm, pesoMaximo: px, pesoPasso: ps });
    renderRegras();
  };
}
function ruleDesc(r) {
  const v = r.kind === 'desconto' ? String(r.value).replace('.', ',') + '%' : r.kind === 'aviso' ? '' : brl(r.value) + (r.kind === 'porkg' ? ' por kg' : '');
  return [RULES[r.kind]?.label, v, 'vale para: ' + (r.tipo && r.tipo !== 'todos' ? tipoName(r.tipo) : 'todos os pedidos'), r.kind === 'aviso' ? r.text : ''].filter(Boolean).join(' · ');
}
// ---- Tipos de pedido ----
let editTipo = null, editRule = null, pendingMenuImg;
function renderTipos() {
  const ts = tiposAll();
  $('#pBody').innerHTML = `<div class="cfg"><h3>O que o cliente pode encomendar</h3>
    <p class="hint" style="margin-bottom:14px">É a primeira escolha no “Monte seu pedido” (ex.: Bolo, Docinhos, Kit festa). Cada categoria do cardápio pertence a um tipo: escolha em Cardápio → editar categoria.</p>
    <div class="cdetail">${ts.map((t, n) => `<div class="irow ${t.active === false ? 'off' : ''}"><img src="${esc(t.img || 'img/logo.png')}" alt="">
      <div class="tx"><b>${esc(t.name)}${t.active === false ? '<span class="badge">oculto</span>' : ''}</b><small>${cats.filter(c => tipoOf(c) === t.id).length} categorias${t.desc ? ' · ' + esc(t.desc) : ''}</small></div>
      ${ic('up', `data-tmv="${t.id}" data-dir="-1" ${n ? '' : 'disabled'}`, 'Subir')}${ic('down', `data-tmv="${t.id}" data-dir="1" ${n < ts.length - 1 ? '' : 'disabled'}`, 'Descer')}
      ${ic(t.active === false ? 'eyeoff' : 'eye', `data-thide="${t.id}"`, t.active === false ? 'Mostrar' : 'Ocultar')}${ic('edit', `data-ted="${t.id}"`, 'Editar ' + esc(t.name))}${ic('del', `data-tdl="${t.id}"`, 'Excluir ' + esc(t.name), 'del')}</div>`).join('')}</div>
    <div style="text-align:right;margin-top:12px"><button class="btn btn-pink btn-sm" type="button" data-tadd>+ Novo tipo</button></div></div>`;
}
async function saveTipos(arr) { arr.forEach((t, k) => t.order = k); await persist({ tipos: arr }); renderTipos(); }
function openTipo(t) {
  editTipo = t; pendingImg = undefined;
  $('#tTitle').textContent = t ? 'Editar tipo de pedido' : 'Novo tipo de pedido';
  $('#tName').value = t?.name || ''; $('#tDesc').value = t?.desc || '';
  $('#tImgPrev').src = t?.img || 'img/logo.png'; $('#tActive').checked = t ? t.active !== false : true; $('#tErr').textContent = '';
  $('#tipoDlg').showModal();
}
async function submitTipo(e) {
  e.preventDefault();
  const name = $('#tName').value.trim(); if (!name) return ($('#tErr').textContent = 'Dê um nome para o tipo.');
  const ts = tiposAll();
  const t = { ...(editTipo || { id: 'tipo-' + Date.now().toString(36), img: '' }), name, desc: $('#tDesc').value.trim(), active: $('#tActive').checked };
  if (pendingImg) t.img = pendingImg;
  const k = ts.findIndex(x => x.id === t.id); if (k >= 0) ts[k] = t; else ts.push(t);
  $('#tipoDlg').close(); await saveTipos(ts);
}
// ---- Regras personalizadas ----
function ruleKindUI() {
  const k = RULES[$('#gKind').value];
  $('#gValW').hidden = !k.val; $('#gValLabel').textContent = k.val || '';
  $('#gOptW').hidden = !k.opt;
  $('#gTextLabel').innerHTML = $('#gKind').value === 'aviso' ? 'Texto do aviso' : 'Descrição <span class="hint">(opcional)</span>';
}
function openRule(r) {
  editRule = r;
  $('#gTitle').textContent = r ? 'Editar regra' : 'Nova regra';
  $('#gKind').innerHTML = Object.entries(RULES).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  $('#gKind').value = r?.kind || 'taxa';
  $('#gTipo').innerHTML = '<option value="todos">Todos os pedidos</option>' + tiposAll().map(t => `<option value="${esc(t.id)}">Só ${esc(t.name)}</option>`).join('');
  $('#gTipo').value = r?.tipo || 'todos';
  $('#gName').value = r?.name || ''; $('#gVal').value = r?.value != null ? String(r.value).replace('.', ',') : ''; $('#gText').value = r?.text || '';
  $('#gOpt').checked = !!r?.opcional; $('#gActive').checked = r ? r.active !== false : true; $('#gErr').textContent = '';
  ruleKindUI(); $('#ruleDlg').showModal();
}
async function submitRule(e) {
  e.preventDefault();
  const kind = $('#gKind').value, K = RULES[kind];
  const name = $('#gName').value.trim(), value = parseMoney($('#gVal').value), text = $('#gText').value.trim();
  if (!name) return ($('#gErr').textContent = 'Dê um nome para a regra.');
  if (K.val && !(value > 0)) return ($('#gErr').textContent = 'Preencha um valor maior que zero.');
  if (kind === 'desconto' && value > 100) return ($('#gErr').textContent = 'O desconto não pode passar de 100%.');
  if (kind === 'aviso' && !text) return ($('#gErr').textContent = 'Escreva o texto do aviso.');
  const r = { ...(editRule || { id: 'regra-' + Date.now().toString(36) }), kind, name, value: K.val ? value : null, text, tipo: $('#gTipo').value, opcional: K.opt ? $('#gOpt').checked : false, active: $('#gActive').checked };
  const rs = [...(S.regras || [])]; const k = rs.findIndex(x => x.id === r.id); if (k >= 0) rs[k] = r; else rs.push(r);
  $('#ruleDlg').close(); await persist({ regras: rs }); renderRegras();
}

async function persist(patch) {
  const next = { ...S, ...patch };
  try { await saveSettings(next); S = next; renderStats(); toast('Salvo'); } catch (err) { console.error(err); toast('Não foi possível salvar'); }
}

function bindPanel() {
  $('#pTest').hidden = MODE !== 'local';
  $('#ptabs').onclick = e => { const b = e.target.closest('[data-ptab]'); if (b) { ptab = b.dataset.ptab; renderPanel(); window.scrollTo(0, 0); } };
  $('#pStats').addEventListener('click', e => { const x = e.target.closest('[data-goptab]'); if (x) { e.preventDefault(); ptab = x.dataset.goptab; renderPanel(); } });
  $('#pBody').addEventListener('input', e => { if (e.target.id === 'pSearch') renderCatalog(); });
  $('#pBody').addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.tadd !== undefined) openTipo(null);
    else if (d.ted) openTipo(tiposAll().find(x => x.id === d.ted));
    else if (d.thide) { const ts = tiposAll(); const t = ts.find(x => x.id === d.thide); t.active = t.active === false; await saveTipos(ts); }
    else if (d.tmv) { const ts = tiposAll(); const i = ts.findIndex(x => x.id === d.tmv), j = i + +d.dir; if (j >= 0 && j < ts.length) { [ts[i], ts[j]] = [ts[j], ts[i]]; await saveTipos(ts); } }
    else if (d.tdl) {
      const ts = tiposAll(), t = ts.find(x => x.id === d.tdl);
      if (ts.length === 1) return toast('É preciso ter pelo menos um tipo de pedido.');
      const n = cats.filter(c => tipoOf(c) === t.id).length;
      if (n) return toast(`Antes de excluir, mude as ${n} categorias de “${t.name}” para outro tipo.`);
      if (!(await ask(`Excluir o tipo “${t.name}”?`))) return;
      await saveTipos(ts.filter(x => x.id !== t.id)); toast('Tipo excluído');
    }
    else if (d.radd !== undefined) openRule(null);
    else if (d.red) openRule((S.regras || []).find(x => x.id === d.red));
    else if (d.rhide) { const rs = (S.regras || []).map(x => x.id === d.rhide ? { ...x, active: x.active === false } : x); await persist({ regras: rs }); renderRegras(); }
    else if (d.rdl) {
      const r = (S.regras || []).find(x => x.id === d.rdl);
      if (!(await ask(`Excluir a regra “${r.name}”?`))) return;
      await persist({ regras: S.regras.filter(x => x.id !== r.id) }); renderRegras(); toast('Regra excluída');
    }
    else if (d.csel) { selCat = d.csel; if ($('#pSearch')) $('#pSearch').value = ''; renderCatalog(); }
    else if (d.cadd !== undefined) openCat(null);
    else if (d.ced) openCat(catOf(d.ced));
    else if (d.cdl) {
      const c = catOf(d.cdl), n = itemsOf(c.id, true).length;
      if (!(await ask(`Excluir a categoria “${c.name}”?`, n ? `Os ${n} itens dela também serão excluídos.` : ''))) return;
      await deleteCategory(c.id, items); cats = cats.filter(x => x.id !== c.id); items = items.filter(i => i.catId !== c.id); refresh(); toast('Categoria excluída');
    }
    else if (d.chide) { const c = catOf(d.chide); c.active = c.active === false; await saveCategory(c); refresh(); toast(c.active ? 'Categoria visível no site' : 'Categoria ocultada'); }
    else if (d.cmv) await swapOrder([...cats].sort(byOrder), d.cmv, +d.dir, saveCategory);
    else if (d.iadd) openItem(null, d.iadd);
    else if (d.ied) openItem(items.find(i => i.id === d.ied));
    else if (d.idl) {
      const it = items.find(i => i.id === d.idl);
      if (!(await ask(`Excluir “${it.name}”?`))) return;
      await deleteItem(it.id); items = items.filter(i => i.id !== it.id); refresh(); toast('Item excluído');
    }
    else if (d.ihide) { const it = items.find(i => i.id === d.ihide); it.active = it.active === false; await saveItem(it); refresh(); toast(it.active ? 'Item visível no site' : 'Item ocultado'); }
    else if (d.imv) { const it = items.find(i => i.id === d.imv); await swapOrder(itemsOf(it.catId, true), d.imv, +d.dir, saveItem); }
  });
  $('#catForm').addEventListener('submit', submitCat);
  $('#itemForm').addEventListener('submit', submitItem);
  $('#tipoForm').addEventListener('submit', submitTipo);
  $('#ruleForm').addEventListener('submit', submitRule);
  $('#gKind').addEventListener('change', ruleKindUI);
  $('#tImgBtn').onclick = () => $('#tImg').click();
  $('#tImg').onchange = async e => { const f = e.target.files[0]; if (!f) return; pendingImg = await resizeImage(f, 600); $('#tImgPrev').src = pendingImg; e.target.value = ''; };
  $$('[data-close]').forEach(b => b.onclick = () => b.closest('dialog').close());
  $('#cImgBtn').onclick = () => $('#cImg').click();
  $('#cImg').onchange = async e => { const f = e.target.files[0]; if (!f) return; pendingImg = await resizeImage(f, 700); $('#cImgPrev').src = pendingImg; e.target.value = ''; };
  $('#iImgBtn').onclick = () => $('#iImg').click();
  $('#iImgDel').onclick = () => { pendingImg = ''; $('#iImgPrev').src = itemCat.img; };
  $('#iImg').onchange = async e => { const f = e.target.files[0]; if (!f) return; pendingImg = await resizeImage(f, 600); $('#iImgPrev').src = pendingImg; e.target.value = ''; };
  $('#resetLocal').onclick = async () => { if (await ask('Restaurar o cardápio original?', 'As alterações feitas no modo de teste serão apagadas.')) { await resetLocal(); location.reload(); } };
  $('#logout').onclick = async () => {
    if (MODE === 'local') { try { sessionStorage.removeItem(SKEY); } catch {} setAuthed(false); toast('Você saiu da Área da confeiteira'); }
    else await logout();
  };
  $('#loginForm').addEventListener('submit', async e => {
    e.preventDefault(); $('#lErr').textContent = '';
    if (MODE === 'firebase') {
      try { await login($('#lEmail').value.trim(), $('#lPass').value); } catch { $('#lErr').textContent = 'E-mail ou senha incorretos.'; }
      return;
    }
    const pass = $('#lPass').value;
    if (!S.senhaHash) { // primeiro acesso: criar senha
      if (pass.length < 6) return ($('#lErr').textContent = 'A senha precisa ter pelo menos 6 caracteres.');
      if (pass !== $('#lPass2').value) return ($('#lErr').textContent = 'As senhas não são iguais.');
      const h = await hashPass(pass);
      await persist({ senhaHash: h });
      try { sessionStorage.setItem(SKEY, h); } catch {}
      setAuthed(true); toast('Senha criada. Bem-vinda!');
      return;
    }
    const h = await hashPass(pass);
    if (h !== S.senhaHash) { $('#lPass').select(); return ($('#lErr').textContent = 'Senha incorreta.'); }
    try { sessionStorage.setItem(SKEY, h); } catch {}
    setAuthed(true);
  });
  if (MODE === 'local') {
    let ok = false; try { ok = !!S.senhaHash && sessionStorage.getItem(SKEY) === S.senhaHash; } catch {}
    setAuthed(ok);
  } else {
    onAuth(async user => {
      setAuthed(!!user, false);
      if (user) {
        const d = await loadData(); ({ settings: S, categories: cats, items } = d);
        if (d.empty) { await seedFirebase(d); toast('Cardápio inicial carregado'); }
        if (location.hash === '#painel') renderPanel();
      }
    });
  }
}

const SKEY = 'av-confeiteira';
async function hashPass(p) {
  const data = new TextEncoder().encode('alexia-vitoria:' + p);
  try { const b = await crypto.subtle.digest('SHA-256', data); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); }
  catch { let h = 5381; for (const c of data) h = ((h << 5) + h + c) >>> 0; return 'h' + h.toString(16); }
}
function setAuthed(v, render = true) {
  authed = v;
  const first = MODE === 'local' && !S.senhaHash;
  $('#loginForm').hidden = v; $('#pApp').hidden = !v; $('#logout').hidden = !v;
  $('#pShell').classList.toggle('locked', !v);
  $('#pTest').hidden = MODE !== 'local' || !v;
  $('#ownerLink').hidden = !v;
  $('#noWa').hidden = !!S.whatsapp || !v || location.hash === '#painel';
  $('#lTitle').textContent = first ? 'Criar sua senha' : 'Entrar';
  $('#lHint').textContent = MODE === 'firebase' ? 'Use o e-mail e a senha cadastrados no Firebase.' : first ? 'Primeiro acesso: crie a senha que vai proteger a Área da confeiteira.' : 'Digite a senha da confeiteira para editar o site.';
  $('#lEmailW').hidden = MODE !== 'firebase';
  $('#lPass2W').hidden = !first;
  $('#lBtn').textContent = first ? 'Criar senha e entrar' : 'Entrar';
  $('#lPass').value = ''; $('#lPass2').value = ''; $('#lErr').textContent = '';
  $('#lPass').autocomplete = first ? 'new-password' : 'current-password';
  if (v && render && location.hash === '#painel') renderPanel();
  if (!v && location.hash === '#painel') setTimeout(() => $('#lPass').focus(), 50);
}

// ================= FAIXA QUE PASSA =================
const RIBBON = ['Bolos no capricho', 'Docinhos de festa', 'Encomendas pelo WhatsApp', 'Feito à mão'];
function buildRibbon() {
  const tr = $('#track'); if (!tr) return;
  rbW = window.innerWidth;
  const group = RIBBON.map(t => `<span>${t}</span><i>♥</i>`).join('');
  tr.style.animation = 'none';
  tr.innerHTML = group;
  let half = group;
  while (tr.scrollWidth < window.innerWidth + 200 && half.length < 20000) { half += group; tr.innerHTML = half; }
  const w = tr.scrollWidth;
  tr.innerHTML = half + half;
  tr.style.setProperty('--dist', `-${w}px`);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  tr.style.animation = `marq ${(w / (reduce ? 25 : 55)).toFixed(1)}s linear infinite`;
}
let rbT, rbW = 0; window.addEventListener('resize', () => { if (window.innerWidth === rbW) return; clearTimeout(rbT); rbT = setTimeout(buildRibbon, 200); });
document.fonts?.ready.then(buildRibbon);

// ================= INÍCIO =================
(async () => {
  try { ({ settings: S, categories: cats, items } = await loadData()); }
  catch (e) { console.error(e); document.body.insertAdjacentHTML('afterbegin', '<div class="no-wa">Não foi possível carregar o cardápio agora. Tente novamente em instantes.</div>'); return; }
  state.kg = Math.min(kgMax(), Math.max(1, kgMin()));
  bindSite(); bindPanel(); buildRibbon();
  window.addEventListener('hashchange', route);
  route();
})();
