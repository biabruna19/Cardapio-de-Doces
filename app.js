import { MODE, KINDS, loadData, saveItem, deleteItem, saveCategory, deleteCategory, saveSettings, seedFirebase, resetLocal, onAuth, login, logout, brl, esc, byOrder, resizeImage } from './store.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
let S, cats, items;
const state = { massa: null, kg: 1, rec: [], adic: [], qty: {} };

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
  $('#sobreTitulo').textContent = S.sobreTitulo;
  $('#sobreTxt').textContent = S.sobre;
  $('#heroImg').src = S.heroImg || 'img/hero.jpg';
  $('#sobreImg').src = S.sobreImg || 'img/sobre.jpg';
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
  const rows = list => list.map(i => `<div class="row">${i.img ? `<img src="${esc(i.img)}" alt="" loading="lazy">` : ''}<span class="n">${esc(i.name)}${i.desc ? `<small>${esc(i.desc)}</small>` : ''}</span>${priceLabel(i) ? '<i class="dots"></i>' : ''}<b>${priceLabel(i)}</b></div>`).join('');
  const flavors = list => `<div class="flavors">${list.map(i => `<span>${esc(i.name)}</span>`).join('')}</div>`;
  const body = c => {
    const l = itemsOf(c.id);
    const desc = c.desc ? `<p class="sub">${esc(c.desc)}</p>` : '';
    switch (c.kind) {
      case 'massa': return `${desc || '<p class="sub">Valor por quilo</p>'}${rows(l)}`;
      case 'recheio': return `${desc || `<p class="sub">Escolha até ${S.maxRecheios} recheios por bolo</p>`}${flavors(l)}`;
      case 'adicional': return `${desc}${rows(l)}${S.avisoAdereços ? `<p class="pnote">${esc(S.avisoAdereços)}</p>` : ''}`;
      case 'docinho': return `${desc}${flavors(l)}<div class="dprices"><div>Até 30 un<strong>${brl(S.docinhoPrecoPequeno)}</strong>a unidade</div><div>Cento<strong>${brl(S.docinhoPrecoCento)}</strong>a unidade</div></div>`;
      default: return `${desc}${rows(l)}`;
    }
  };
  $('#tabs').innerHTML = shown.map((c, n) => `<button class="tab" type="button" role="tab" id="tab-${c.id}" aria-controls="pane-${c.id}" aria-selected="${n === 0}" data-tab="${c.id}">${esc(c.name)}</button>`).join('');
  $('#panes').innerHTML = shown.map((c, n) => `<div class="pane ${n ? '' : 'on'}" role="tabpanel" id="pane-${c.id}" aria-labelledby="tab-${c.id}">${body(c)}</div>`).join('');
}

function showTab(id) {
  if (!$('#tab-' + CSS.escape(id))) return;
  $$('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.tab === id));
  $$('.pane').forEach(p => p.classList.toggle('on', p.id === 'pane-' + id));
}

function renderBuilder() {
  const steps = []; let n = 0;
  const step = (title, hint, html) => steps.push(`<div class="step"><h4>${++n}. ${title}</h4><p class="hint">${hint}</p>${html}</div>`);
  const opt = (type, name, i, sub, checked) => `<label class="opt"><input type="${type}" name="${name}" value="${i.id}" ${checked ? 'checked' : ''}><span>${esc(i.name)}${sub ? `<small>${sub}</small>` : ''}</span></label>`;
  const qrow = (i, sub, stepN) => `<div class="q"><span>${esc(i.name)}${sub ? `<small>${sub}</small>` : ''}</span><div class="stepper"><button type="button" data-q="${i.id}" data-d="-${stepN}" aria-label="Menos ${esc(i.name)}">−</button><output id="q-${i.id}">${state.qty[i.id] || 0}</output><button type="button" data-q="${i.id}" data-d="${stepN}" aria-label="Mais ${esc(i.name)}">+</button></div></div>`;

  const massas = itemsByKind('massa');
  if (massas.length) {
    step('Massa e tamanho', 'Valor por quilo. Deixe sem massa se quiser só os outros produtos.',
      `<div class="opts">${massas.map(i => opt('radio', 'massa', i, priceLabel(i), state.massa === i.id)).join('')}</div>
       <div style="display:flex;align-items:center;gap:14px;margin-top:16px;flex-wrap:wrap"><span>Tamanho do bolo <small class="hint" style="display:block">de ${fmtKg(kgMin())} a ${fmtKg(kgMax())}</small></span><div class="stepper"><button type="button" data-kg="-1" aria-label="Diminuir peso">−</button><output id="kg">${fmtKg(state.kg)}</output><button type="button" data-kg="1" aria-label="Aumentar peso">+</button></div></div>`);
  }
  const rec = itemsByKind('recheio');
  if (rec.length) step('Recheios', `Escolha até ${S.maxRecheios}.`, `<div class="opts">${rec.map(i => opt('checkbox', 'rec', i, '', state.rec.includes(i.id))).join('')}</div>`);
  const adic = itemsByKind('adicional');
  if (adic.length) step('Frutas e decoração', 'Opcional.', `<div class="opts">${adic.map(i => opt('checkbox', 'adic', i, '+ ' + priceLabel(i), state.adic.includes(i.id))).join('')}</div>`);
  activeCats().filter(c => c.kind === 'docinho' && itemsOf(c.id).length).forEach(c =>
    step(esc(c.name), `De ${S.docinhoPasso} em ${S.docinhoPasso}. ${brl(S.docinhoPrecoPequeno)} a unidade, ou ${brl(S.docinhoPrecoCento)} a partir de 100.`,
      `<div class="qlist">${itemsOf(c.id).map(i => qrow(i, '', S.docinhoPasso)).join('')}</div>`));
  activeCats().filter(c => c.kind === 'unidade' && itemsOf(c.id).length).forEach(c =>
    step(esc(c.name), c.desc ? esc(c.desc) : 'Escolha a quantidade.', `<div class="qlist">${itemsOf(c.id).map(i => qrow(i, priceLabel(i), 1)).join('')}</div>`));
  step('Seus dados', 'Para eu confirmar com você.', `
    <div class="two"><div class="field"><label for="fNome">Seu nome</label><input class="input" id="fNome" autocomplete="name"></div>
    <div class="field"><label for="fData">Data da festa</label><input class="input" id="fData" type="date"></div></div>
    <div class="field"><label for="fObs">Tema, cores ou ideia de decoração</label><textarea class="input" id="fObs" placeholder="Ex.: bolo branco com laços rosa, escrito “Feliz 1 ano, Laura”"></textarea></div>`);
  const keep = ['fNome', 'fData', 'fObs'].map(id => $('#' + id)?.value || '');
  $('#steps').innerHTML = steps.join('');
  ['fNome', 'fData', 'fObs'].forEach((id, k) => { $('#' + id).value = keep[k]; });
  $$('[name=rec]').forEach(x => x.disabled = !x.checked && state.rec.length >= S.maxRecheios);
}

function compute() {
  const get = id => items.find(i => i.id === id);
  const lines = []; let total = 0;
  const m = state.massa && get(state.massa);
  if (m) {
    const v = m.price * state.kg; total += v;
    lines.push([`${m.name} · ${fmtKg(state.kg)}`, brl(v)]);
    if (state.rec.length) lines.push(['Recheio: ' + state.rec.map(id => get(id)?.name).join(' + '), '', 1]);
    state.adic.forEach(id => { const a = get(id); if (!a) return; const v = a.perKg ? a.price * state.kg : a.price; total += v; lines.push([a.name, brl(v)]); });
  }
  const sel = Object.entries(state.qty).filter(([, q]) => q > 0).map(([id, q]) => [get(id), q]).filter(([i]) => i);
  const doces = sel.filter(([i]) => catOf(i.catId)?.kind === 'docinho');
  const qd = doces.reduce((s, [, q]) => s + q, 0);
  if (qd) {
    const v = qd * doceUnit(qd); total += v;
    lines.push([`${qd} docinhos (${brl(doceUnit(qd))}/un)`, brl(v)]);
    lines.push([doces.map(([i, q]) => `${q} ${i.name}`).join(', '), '', 1]);
  }
  sel.filter(([i]) => catOf(i.catId)?.kind === 'unidade').forEach(([i, q]) => { const v = q * (i.price || 0); total += v; lines.push([`${q}× ${i.name}`, brl(v)]); });
  return { lines, total, m, any: !!(m || sel.length) };
}

function update() {
  const { lines, total, m } = compute();
  $('#sumList').innerHTML = lines.length ? lines.map(([a, b, sub]) => `<li class="${sub ? 'sub' : ''}"><span>${esc(a)}</span><span>${b}</span></li>`).join('') : '<li class="empty">Escolha uma massa ou outros produtos para começar.</li>';
  $('#sumTotal').textContent = brl(total);
  $('#sumNote').textContent = 'Valor estimado. ' + [S.avisoSinal, m ? S.avisoAdereços : ''].filter(Boolean).join(' ');
  $('#sumErr').textContent = '';
  $('#sendBtn').href = waLink(message()) || '#';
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
  const { m, any } = compute();
  const err = t => { $('#sumErr').textContent = t; return false; };
  if (!any) return err('Escolha uma massa ou outros produtos.');
  if (m && itemsByKind('recheio').length && !state.rec.length) return err('Escolha pelo menos um recheio.');
  if (!$('#fNome').value.trim()) { $('#fNome').focus(); return err('Coloque seu nome.'); }
  if (!S.whatsapp) return err('O WhatsApp da loja ainda não foi cadastrado.');
  $('#sendBtn').href = waLink(message());
  return true;
}

function goSec(id) { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); }

function bindSite() {
  const f = $('#builder');
  f.addEventListener('submit', e => e.preventDefault());
  f.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'massa') state.massa = t.value;
    if (t.name === 'rec') { state.rec = $$('[name=rec]:checked').map(x => x.value); $$('[name=rec]').forEach(x => x.disabled = !x.checked && state.rec.length >= S.maxRecheios); }
    if (t.name === 'adic') state.adic = $$('[name=adic]:checked').map(x => x.value);
    update();
  });
  f.addEventListener('input', e => { if (['fNome', 'fData', 'fObs'].includes(e.target.id)) $('#sendBtn').href = waLink(message()) || '#'; });
  f.addEventListener('click', e => {
    const r = e.target.closest('.opt')?.querySelector('[name=massa]');
    if (r && r.checked && state.massa === r.value && e.target.tagName !== 'INPUT') { e.preventDefault(); r.checked = false; state.massa = null; update(); return; }
    const kb = e.target.closest('[data-kg]');
    if (kb) { state.kg = r2(Math.min(kgMax(), Math.max(kgMin(), state.kg + Number(kb.dataset.kg) * kgStep()))); $('#kg').textContent = fmtKg(state.kg); update(); }
    const qb = e.target.closest('[data-q]');
    if (qb) { const id = qb.dataset.q; state.qty[id] = Math.max(0, (state.qty[id] || 0) + Number(qb.dataset.d)); $('#q-' + CSS.escape(id)).textContent = state.qty[id]; update(); }
  });
  $('#sendBtn').addEventListener('click', e => { if (!validate()) e.preventDefault(); });
  $('#products').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { showTab(b.dataset.go); goSec('cardapio'); } });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) showTab(b.dataset.tab); });
  $('#tabs').addEventListener('keydown', e => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const ts = $$('.tab'), k = ts.indexOf(document.activeElement); if (k < 0) return;
    const nx = ts[(k + (e.key === 'ArrowRight' ? 1 : -1) + ts.length) % ts.length]; showTab(nx.dataset.tab); nx.focus();
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-sec],[data-go-sec]'); if (!a) return;
    e.preventDefault(); goSec(a.dataset.sec || a.dataset.goSec);
  });
  $$('[data-wa]').forEach(a => a.addEventListener('click', e => { if (!S.whatsapp) { e.preventDefault(); toast('WhatsApp ainda não cadastrado.'); } }));
  window.addEventListener('scroll', () => {
    $('#nav').classList.toggle('scrolled', scrollY > 8);
    let cur = 'inicio';
    for (const id of ['cardapio', 'monte', 'sobre']) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < 160) cur = id; }
    $$('#links a').forEach(a => a.classList.toggle('on', a.dataset.sec === cur));
  }, { passive: true });
}

// ================= ÁREA DA CONFEITEIRA =================
let ptab = 'cardapio', authed = false, editCat = null, editItem = null, itemCat = null, pendingImg;

function route() {
  const panel = location.hash === '#painel';
  $('#site').hidden = panel; $('#painel').hidden = !panel;
  document.body.classList.toggle('in-panel', panel);
  $$('.nav .links, .nav .adm-link, .nav .btn-order').forEach(el => el.style.visibility = panel ? 'hidden' : '');
  window.scrollTo(0, 0);
  if (panel) { if (authed) renderPanel(); }
  else renderSite();
}

function renderPanel() {
  $$('.ptab').forEach(t => t.setAttribute('aria-selected', t.dataset.ptab === ptab));
  ({ cardapio: renderCatalog, loja: renderLoja, regras: renderRegras })[ptab]();
}

const ic = (id, attrs, label, cls = '') => `<button class="mini ${cls}" type="button" ${attrs} aria-label="${label}" title="${label}"><svg><use href="#${id}"/></svg></button>`;

function renderCatalog() {
  const q = ($('#pSearch')?.value || '').trim().toLowerCase();
  const list = [...cats].sort(byOrder);
  const cards = list.map((c, n) => {
    let its = itemsOf(c.id, true);
    if (q) its = its.filter(i => (i.name + ' ' + i.desc).toLowerCase().includes(q));
    if (q && !its.length && !c.name.toLowerCase().includes(q)) return '';
    const off = c.active === false;
    return `<div class="ccard ${off ? 'off' : ''}">
      <div class="chead"><img src="${esc(c.img)}" alt="">
        <div class="tx"><b>${esc(c.name)}${off ? '<span class="badge">oculta</span>' : ''}</b><small>${esc(KINDS[c.kind]?.short || '')} · ${itemsOf(c.id, true).length} itens</small></div>
        ${ic('up', `data-cmv="${c.id}" data-dir="-1" ${n ? '' : 'disabled'}`, 'Subir categoria')}
        ${ic('down', `data-cmv="${c.id}" data-dir="1" ${n < list.length - 1 ? '' : 'disabled'}`, 'Descer categoria')}
        ${ic(off ? 'eyeoff' : 'eye', `data-chide="${c.id}"`, off ? 'Mostrar categoria' : 'Ocultar categoria')}
        ${ic('edit', `data-ced="${c.id}"`, 'Editar categoria ' + esc(c.name))}
        ${ic('del', `data-cdl="${c.id}"`, 'Excluir categoria ' + esc(c.name), 'del')}
      </div>
      ${its.length ? its.map((i, k) => `<div class="irow ${i.active === false ? 'off' : ''}">
        <img src="${esc(i.img || c.img)}" alt="">
        <div class="tx"><b>${esc(i.name)}${i.active === false ? '<span class="badge">oculto</span>' : ''}</b>${i.desc ? `<small>${esc(i.desc)}</small>` : ''}</div>
        <span class="pr">${priceLabel(i)}</span>
        ${q ? '' : ic('up', `data-imv="${i.id}" data-dir="-1" ${k ? '' : 'disabled'}`, 'Subir item')}
        ${q ? '' : ic('down', `data-imv="${i.id}" data-dir="1" ${k < its.length - 1 ? '' : 'disabled'}`, 'Descer item')}
        ${ic(i.active === false ? 'eyeoff' : 'eye', `data-ihide="${i.id}"`, i.active === false ? 'Mostrar item' : 'Ocultar item')}
        ${ic('edit', `data-ied="${i.id}"`, 'Editar ' + esc(i.name))}
        ${ic('del', `data-idl="${i.id}"`, 'Excluir ' + esc(i.name), 'del')}
      </div>`).join('') : '<div class="empty-p">Nenhum item nesta categoria.</div>'}
      <div class="cfoot"><button class="btn btn-ghost btn-sm" type="button" data-iadd="${c.id}">+ Adicionar item em ${esc(c.name)}</button></div>
    </div>`;
  }).join('');
  const hadFocus = document.activeElement?.id === 'pSearch';
  $('#pBody').innerHTML = `
    <div class="toolbar"><input class="input" id="pSearch" type="search" placeholder="Buscar item…" value="${esc(q)}" aria-label="Buscar item"><button class="btn btn-pink btn-sm" type="button" data-cadd>+ Nova categoria</button></div>
    ${cards || '<div class="cfg" style="text-align:center;color:var(--soft)">Nada encontrado.</div>'}`;
  if (hadFocus) { const s = $('#pSearch'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }
}

async function swapOrder(arr, id, dir, save) {
  const a = arr.findIndex(x => x.id === id), b = a + dir;
  if (b < 0 || b >= arr.length) return;
  [arr[a], arr[b]] = [arr[b], arr[a]]; arr.forEach((x, k) => x.order = k);
  renderCatalog(); await Promise.all(arr.map(save));
}

// ---- Categoria ----
function openCat(c) {
  editCat = c; pendingImg = undefined;
  $('#catTitle').textContent = c ? 'Editar categoria' : 'Nova categoria';
  $('#cName').value = c?.name || '';
  $('#cKind').innerHTML = Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('');
  $('#cKind').value = c?.kind || 'unidade';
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
  const c = { ...(editCat || { order: cats.length ? Math.max(...cats.map(x => x.order ?? 0)) + 1 : 0, img: 'img/cat-massas.jpg' }), name, kind: $('#cKind').value, desc: $('#cDesc').value.trim(), active: $('#cActive').checked };
  if (pendingImg) c.img = pendingImg;
  $('#cSave').disabled = true;
  try { await saveCategory(c); const k = cats.findIndex(x => x.id === c.id); if (k >= 0) cats[k] = c; else cats.push(c); $('#catDlg').close(); renderCatalog(); toast(editCat ? 'Categoria atualizada' : 'Categoria criada'); }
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
  try { await saveItem(it); const k = items.findIndex(x => x.id === it.id); if (k >= 0) items[k] = it; else items.push(it); $('#itemDlg').close(); renderCatalog(); toast(editItem ? 'Item atualizado' : 'Item adicionado'); }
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
    <div class="cfg"><h3>Sobre a Confeitaria</h3>
      ${fld('sSobreT', 'Frase de destaque', S.sobreTitulo)}
      <div class="field"><label for="sSobre">Texto</label><textarea class="input" id="sSobre" rows="3">${esc(S.sobre)}</textarea></div>
      <div class="field"><label>Foto</label><div class="imgpick"><img id="sSobreImgPrev" src="${esc(S.sobreImg)}" alt=""><input type="file" id="sSobreImg" accept="image/*" hidden><button type="button" class="btn btn-ghost btn-sm" data-pick="sSobreImg">Trocar foto</button></div></div>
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
  ['sHero', 'sSobreImg'].forEach(id => $('#' + id).onchange = async e => { const f = e.target.files[0]; if (!f) return; imgs[id] = await resizeImage(f, 1200); $('#' + id + 'Prev').src = imgs[id]; });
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
    await persist({ ...extra, storeName: $('#sName').value.trim() || 'Alexia Vitória', whatsapp: wa, tagline: $('#sTag').value.trim(), sobreTitulo: $('#sSobreT').value.trim(), sobre: $('#sSobre').value.trim(), avisoSinal: $('#sSinal').value.trim(), avisoAdereços: $('#sAd').value.trim(), ...(imgs.sHero ? { heroImg: imgs.sHero } : {}), ...(imgs.sSobreImg ? { sobreImg: imgs.sSobreImg } : {}) });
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
  </form>`;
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
async function persist(patch) {
  const next = { ...S, ...patch };
  try { await saveSettings(next); S = next; toast('Salvo'); } catch (err) { console.error(err); toast('Não foi possível salvar'); }
}

function bindPanel() {
  $('#pTest').hidden = MODE !== 'local';
  $('#ptabs').onclick = e => { const b = e.target.closest('[data-ptab]'); if (b) { ptab = b.dataset.ptab; renderPanel(); } };
  $('#pBody').addEventListener('input', e => { if (e.target.id === 'pSearch') renderCatalog(); });
  $('#pBody').addEventListener('click', async e => {
    const t = e.target.closest('button'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.cadd !== undefined) openCat(null);
    else if (d.ced) openCat(catOf(d.ced));
    else if (d.cdl) {
      const c = catOf(d.cdl), n = itemsOf(c.id, true).length;
      if (!(await ask(`Excluir a categoria “${c.name}”?`, n ? `Os ${n} itens dela também serão excluídos.` : ''))) return;
      await deleteCategory(c.id, items); cats = cats.filter(x => x.id !== c.id); items = items.filter(i => i.catId !== c.id); renderCatalog(); toast('Categoria excluída');
    }
    else if (d.chide) { const c = catOf(d.chide); c.active = c.active === false; await saveCategory(c); renderCatalog(); toast(c.active ? 'Categoria visível no site' : 'Categoria ocultada'); }
    else if (d.cmv) await swapOrder([...cats].sort(byOrder), d.cmv, +d.dir, saveCategory);
    else if (d.iadd) openItem(null, d.iadd);
    else if (d.ied) openItem(items.find(i => i.id === d.ied));
    else if (d.idl) {
      const it = items.find(i => i.id === d.idl);
      if (!(await ask(`Excluir “${it.name}”?`))) return;
      await deleteItem(it.id); items = items.filter(i => i.id !== it.id); renderCatalog(); toast('Item excluído');
    }
    else if (d.ihide) { const it = items.find(i => i.id === d.ihide); it.active = it.active === false; await saveItem(it); renderCatalog(); toast(it.active ? 'Item visível no site' : 'Item ocultado'); }
    else if (d.imv) { const it = items.find(i => i.id === d.imv); await swapOrder(itemsOf(it.catId, true), d.imv, +d.dir, saveItem); }
  });
  $('#catForm').addEventListener('submit', submitCat);
  $('#itemForm').addEventListener('submit', submitItem);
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
let rbT; window.addEventListener('resize', () => { clearTimeout(rbT); rbT = setTimeout(buildRibbon, 200); });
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
