// DVA_Pass — cofre de senhas compatível com KeePass (KDBX 3.1 / 4)
// criado por Daniel Vale Abrão (dvabrao@gmail.com)
import * as K from 'kdbxweb';
import { argon2d, argon2id } from 'hash-wasm';
import { platform, recent, isAndroid } from './platform.js';
import { icon, LOGO } from './icons.js';

const kdbxweb = (K.default && K.default.Kdbx) ? K.default : K;
const VERSION = __APP_VERSION__;
const BRAND_EDITABLE = __BRAND_EDITABLE__; // versão travada: logomarca e créditos fixos
const PV = kdbxweb.ProtectedValue;

kdbxweb.CryptoEngine.setArgon2Impl(async (password, salt, memory, iterations, length, parallelism, type) => {
  const fn = type === 0 ? argon2d : argon2id;
  const out = await fn({ password: new Uint8Array(password), salt: new Uint8Array(salt), memorySize: memory, iterations, hashLength: length, parallelism, outputType: 'binary' });
  return out.buffer;
});

// ================= configurações =================
const DEF = {
  theme: 'dark', gsort: 'name', autolock: 5, lockOnLeave: false, clip: 30, showUser: true, sort: 'title',
  gen: { len: 20, upper: true, lower: true, digits: true, symbols: true, noAmb: true },
  brand: { name: 'DVA_Pass', logo: null, credit: 'Daniel Vale Abrão', contact: 'dvabrao@gmail.com', place: 'Ribeirão Preto · SP · 2026', tagline: 'Seu cofre de senhas, compatível com KeePass' },
  bioAsked: {}, cols: { g: 260, l: 400 },
};
let S = load();
function load() {
  let s = {}; try { s = JSON.parse(localStorage.getItem('dva.settings') || '{}'); } catch {}
  return { ...DEF, ...s, gen: { ...DEF.gen, ...(s.gen || {}) }, brand: BRAND_EDITABLE ? { ...DEF.brand, ...(s.brand || {}) } : { ...DEF.brand }, cols: { ...DEF.cols, ...(s.cols || {}) }, bioAsked: s.bioAsked || {} };
}
function saveS() { localStorage.setItem('dva.settings', JSON.stringify(S)); }
function applyTheme() { document.documentElement.dataset.theme = S.theme; document.title = S.brand.name + ' ' + VERSION; }
applyTheme();

// ================= utilidades =================
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const txt = (v) => v instanceof PV ? v.getText() : (v == null ? '' : String(v));
const fld = (e, k) => txt(e.fields.get(k));
const app = () => $('#app');
const fmtDate = (d) => d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
function logoHtml(cls = '') { return S.brand.logo ? `<img class="logo-img ${cls}" src="${esc(S.brand.logo)}" alt="">` : LOGO; }
function wordmark() {
  const n = S.brand.name || 'DVA_Pass'; const i = n.indexOf('_');
  return `<span class="wordmark">${i > 0 ? esc(n.slice(0, i)) + '<b>_</b>' + esc(n.slice(i + 1)) : esc(n)}</span>`;
}
const PALETTE = ['#E9C37E', '#8EC5FF', '#9FE3B9', '#F5A3A3', '#C8B3FF', '#FFC48C', '#86E1E0', '#F3A6D6'];
function avatar(title) {
  const t = (title || '?').trim(); let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `<span class="avatar" style="background:${PALETTE[h % PALETTE.length]}">${esc((t[0] || '?').toUpperCase())}</span>`;
}
function pwHtml(p) {
  return `<span class="pw">${[...p].map(c => /[0-9]/.test(c) ? `<span class="d">${esc(c)}</span>` : /[A-Za-z]/.test(c) ? esc(c) : `<span class="s">${esc(c)}</span>`).join('')}</span>`;
}
let toastT;
function toast(msg, ic = 'check') {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = icon(ic) + `<span>${esc(msg)}</span>`;
  document.body.appendChild(d); clearTimeout(toastT); toastT = setTimeout(() => d.remove(), 2600);
}
async function sha(bytes) { return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))).map(b => b.toString(16).padStart(2, '0')).join(''); }
function copy(text, what) {
  if (!text) return;
  platform.copy(text, S.clip).then(() => toast(S.clip > 0 ? `Copiado: ${what} · apaga em ${S.clip} s` : `Copiado: ${what}`, 'copy'));
}

// ================= diálogos =================
function dialog({ title, body = '', html = '', buttons = [{ label: 'OK', value: true, cls: 'primary' }], onOpen }) {
  return new Promise(res => {
    const o = document.createElement('div'); o.className = 'overlay';
    o.innerHTML = `<div class="dialog" role="dialog"><h2>${esc(title)}</h2>${body ? `<p>${esc(body)}</p>` : ''}<div class="dbody">${html}</div><div class="acts"></div></div>`;
    const close = (v) => { o.remove(); popBack(closer); res(v); };
    const closer = () => close(undefined);
    buttons.forEach(b => {
      const el = document.createElement('button'); el.className = 'btn ' + (b.cls || ''); el.textContent = b.label;
      el.onclick = () => { const v = typeof b.value === 'function' ? b.value(o) : b.value; if (v === false) return; close(v); };
      $('.dialog > .acts', o).appendChild(el);
    });
    o.addEventListener('mousedown', e => { if (e.target === o) closer(); });
    document.body.appendChild(o); pushBack(closer);
    o.addEventListener('keydown', e => { if (e.key === 'Escape') closer(); if (e.key === 'Enter' && e.target.tagName === 'INPUT') { const p = $('.dialog > .acts .primary', o); p && p.click(); } });
    onOpen && onOpen(o);
    const f = $('input,select,textarea', o); f && setTimeout(() => { const a = document.activeElement; if (!a || !o.contains(a)) f.focus(); }, 30);
  });
}
const confirmBox = (title, body, ok = 'Confirmar', danger) => dialog({ title, body, buttons: [{ label: 'Cancelar', value: false, cls: 'ghost' }, { label: ok, value: true, cls: danger ? 'danger' : 'primary' }] }).then(v => !!v);
const promptBox = (title, label, value = '') => dialog({
  title, html: `<div class="field"><label>${esc(label)}</label><div class="input"><input id="pv" value="${esc(value)}"></div></div>`,
  buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'OK', cls: 'primary', value: (o) => $('#pv', o).value.trim() || false }],
});

// ================= botão voltar (Android) =================
const backStack = [];
function pushBack(fn) { backStack.push(fn); }
function popBack(fn) { const i = backStack.lastIndexOf(fn); if (i >= 0) backStack.splice(i, 1); }
window.DVA_back = () => { const fn = backStack.pop(); if (fn) { fn(); return true; } if (db && V.selMode && $('#vault')) { V.sel.clear(); V.selMode = false; renderList(); return true; } if (db && V.group && $('#vault')) return goUp(); return false; };

// ================= estado =================
let file = null;          // arquivo atual
let db = null;            // Kdbx aberto
let loadedHash = null;    // hash do arquivo como lido/gravado por último
const V = { group: null, query: '', entry: null, pane: 'list', editing: false, reveal: false, collapsed: new Set(), sel: new Set(), selMode: false, lexp: new Set() };
let saveState = 'ok', saveTimer = null, saving = null;
let lastAct = Date.now(), hiddenAt = 0;

// ================= bloqueio automático =================
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (db && S.lockOnLeave && saveState !== 'busy') lock(); }
  else checkLock();
});
setInterval(checkLock, 5000);
function checkLock() {
  if (!db || !S.autolock || saveState === 'busy') return;
  if (Date.now() - lastAct > S.autolock * 60000) lock();
}
window.DVA_pause = () => { if (db && S.lockOnLeave) lock(); };

// ================= início =================
function renderHome() {
  db = null; file = null; backStack.length = 0;
  const list = recent.list();
  app().innerHTML = `<div class="gate"><div class="gate-card">
    <div class="gate-hero">${logoHtml()}${wordmark()}<p>${esc(S.brand.tagline)}</p></div>
    <div class="panel">
      ${list.length ? `<h3>Cofres recentes</h3><ul class="recent">${list.map(r => `<li><button class="open" data-id="${esc(r.id)}">${icon('shield')}<span style="min-width:0"><div class="nm">${esc(r.name)}</div><div class="sub">${r.keyName ? 'com arquivo-chave' : 'senha mestra'}</div></span></button><button class="ibtn" data-rm="${esc(r.id)}" title="Tirar da lista">${icon('x')}</button></li>`).join('')}</ul>` : ''}
      <div class="stack">
        <button class="btn ${list.length ? '' : 'primary'} block" id="bOpen">${icon('file')} Abrir cofre (.kdbx)</button>
        <button class="btn ghost block" id="bNew">${icon('filePlus')} Criar novo cofre</button>
      </div>
      <div class="hint">${isAndroid
        ? 'Para usar o mesmo arquivo do computador, escolha o <b>.kdbx</b> que está no <b>Google Drive</b>. Todas as alterações são gravadas nele.'
        : platform.canWrite ? 'Dica: abra o <b>.kdbx</b> direto da pasta do <b>Google Drive</b> no computador (ex.: <b>G:\\Meu Drive</b>). As alterações são gravadas no próprio arquivo e chegam ao celular.'
        : 'Este navegador não grava direto no arquivo. Use o <b>Chrome</b> ou o <b>Edge</b> para editar; aqui, ao salvar, o arquivo será baixado.'}</div>
    </div>
    <p class="hint" style="text-align:center"><button class="btn ghost sm" id="bCfg0">${icon('gear')} Configurações</button></p>
  </div></div>`;
  app().querySelectorAll('[data-id]').forEach(b => b.onclick = async () => {
    try { const r = list.find(x => x.id === b.dataset.id); renderUnlock(await platform.fromRecent(r)); } catch (e) { toast(e.message, 'info'); }
  });
  app().querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => { await recent.remove(b.dataset.rm); platform.bio.remove(b.dataset.rm); renderHome(); });
  $('#bOpen').onclick = async () => { try { renderUnlock(await platform.pickDb()); } catch (e) { if (!/abort|cancel/i.test(e.name + e.message)) toast(e.message, 'info'); } };
  $('#bNew').onclick = newDbFlow;
  $('#bCfg0').onclick = () => openSettings();
}

// ================= desbloqueio =================
function renderUnlock(f, err = '') {
  file = f; db = null; backStack.length = 0;
  const bio = isAndroid && platform.bio.has(f.id);
  let key = f.keyName ? { name: f.keyName, remembered: true } : null;
  app().innerHTML = `<div class="gate"><div class="gate-card">
    <div class="gate-hero">${logoHtml()}${wordmark()}</div>
    <div class="panel">
      <div class="filecard">${icon('shield')}<div style="min-width:0;flex:1"><div class="nm">${esc(f.name)}</div><div class="sub" style="font-size:13px;color:var(--faint)">${f.fallback ? 'somente leitura neste navegador' : 'cofre KeePass'}</div></div></div>
      ${bio ? `<button class="bigfinger" id="bBio">${icon('finger')}<span>Toque para usar a digital</span></button>` : ''}
      <div class="field"><label>Senha mestra</label>
        <div class="input"><input id="mp" type="password" autocomplete="current-password" class="mono" spellcheck="false"><button class="ibtn" id="eye" title="Mostrar">${icon('eye')}</button></div>
      </div>
      <div class="field"><label>Arquivo-chave (opcional)</label>
        <div style="display:flex;gap:8px;align-items:center"><button class="btn sm" id="bKey">${icon('key')} <span id="kn">${key ? esc(key.name) : 'Escolher…'}</span></button>${key ? `<button class="ibtn" id="kx" title="Remover">${icon('x')}</button>` : ''}</div>
      </div>
      <div class="err" id="err">${esc(err)}</div>
      <div class="stack" style="margin-top:12px">
        <button class="btn primary block" id="bUnlock">${icon('unlock')} Desbloquear</button>
        <button class="btn ghost block" id="bBack">${icon('back')} Outro cofre</button>
      </div>
    </div></div></div>`;
  const mp = $('#mp');
  $('#eye').onclick = () => { mp.type = mp.type === 'password' ? 'text' : 'password'; $('#eye').innerHTML = icon(mp.type === 'password' ? 'eye' : 'eyeOff'); };
  $('#bKey').onclick = async () => { try { key = await platform.pickKey(); renderKey(); } catch {} };
  const renderKey = () => { $('#kn').textContent = key ? key.name : 'Escolher…'; };
  $('#kx') && ($('#kx').onclick = () => { key = null; $('#kx').remove(); renderKey(); });
  $('#bBack').onclick = renderHome;
  mp.addEventListener('keydown', e => { if (e.key === 'Enter') $('#bUnlock').click(); });
  $('#bUnlock').onclick = () => doUnlock(mp.value, key, false);
  if (bio) {
    const go = async () => {
      try { const pw = await platform.bio.load(f.id); doUnlock(pw, key, true); }
      catch (e) {
        if (e.code === 'invalidated') { platform.bio.remove(f.id); $('#err').textContent = 'A digital mudou no aparelho. Digite a senha mestra para ativar de novo.'; $('#bBio')?.remove(); }
      }
    };
    $('#bBio').onclick = go; setTimeout(go, 250);
  } else setTimeout(() => mp.focus(), 50);
}

async function doUnlock(password, key, viaBio) {
  const btn = $('#bUnlock'); const errEl = $('#err');
  btn.disabled = true; btn.innerHTML = icon('clock') + ' Abrindo…'; errEl.textContent = '';
  try {
    await platform.ensurePermission(file);
    let keyBytes = key && key.bytes ? key.bytes : null;
    if (key && !keyBytes && key.remembered) keyBytes = await platform.readKey(file);
    const bytes = await platform.read(file);
    const creds = new kdbxweb.Credentials(password ? PV.fromString(password) : null, keyBytes ? keyBytes.buffer.slice(keyBytes.byteOffset, keyBytes.byteOffset + keyBytes.byteLength) : null);
    await creds.ready;
    db = await kdbxweb.Kdbx.load(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), creds);
    loadedHash = await sha(bytes);
    if (key && !key.remembered) await platform.rememberKey(file, key);
    if (!key && file.keyName) await platform.rememberKey(file, null);
    if (!file.fallback) recent.add(file);
    lastAct = Date.now(); saveState = 'ok';
    Object.assign(V, { group: null, query: '', entry: null, pane: 'list', editing: false, reveal: false });
    renderVault();
    if (!viaBio && password && isAndroid && platform.bio.status() === 'ok' && !platform.bio.has(file.id) && !S.bioAsked[file.id]) {
      S.bioAsked[file.id] = 1; saveS();
      if (await confirmBox('Usar a digital?', 'Da próxima vez, abra este cofre só com a impressão digital. A senha fica guardada de forma criptografada no aparelho.', 'Ativar digital')) enableBio(password);
    }
  } catch (e) {
    db = null;
    const m = e && e.code === 'InvalidKey' ? 'Senha mestra ou arquivo-chave incorreto.' : (e && e.message) || String(e);
    if (viaBio && e && e.code === 'InvalidKey') platform.bio.remove(file.id);
    if (errEl) errEl.textContent = m;
    if (btn) { btn.disabled = false; btn.innerHTML = icon('unlock') + ' Desbloquear'; }
  }
}
async function enableBio(password) {
  try { await platform.bio.save(file.id, password); toast('Digital ativada para este cofre', 'finger'); }
  catch (e) { if (e.code !== 'cancel') toast('Não foi possível ativar a digital', 'info'); }
}

function lock() {
  closeChildTabs();
  if (!file) return renderHome();
  document.querySelectorAll('.overlay,.cfg').forEach(o => o.remove());
  db = null; renderUnlock(file);
}

// ================= novo cofre =================
async function newDbFlow() {
  const r = await dialog({
    title: 'Criar novo cofre', body: 'O arquivo é um cofre KeePass (.kdbx) e também abre no KeePass2 e no Keepass2Android.',
    html: `<div class="field"><label>Nome do cofre</label><div class="input"><input id="nn" value="Minhas senhas"></div></div>
      <div class="field"><label>Senha mestra</label><div class="input"><input id="np" type="password" class="mono"></div></div>
      <div class="field"><label>Repita a senha</label><div class="input"><input id="np2" type="password" class="mono"></div></div><div class="err" id="ne"></div>`,
    buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Criar', cls: 'primary', value: (o) => {
      const n = $('#nn', o).value.trim(), p = $('#np', o).value, p2 = $('#np2', o).value;
      if (!n) { $('#ne', o).textContent = 'Dê um nome ao cofre.'; return false; }
      if (p.length < 8) { $('#ne', o).textContent = 'Use uma senha mestra com pelo menos 8 caracteres.'; return false; }
      if (p !== p2) { $('#ne', o).textContent = 'As senhas não conferem.'; return false; }
      return { n, p };
    } }],
  });
  if (!r) return;
  try {
    const f = await platform.createDb(r.n.replace(/[\\/:*?"<>|]/g, '') + '.kdbx');
    const creds = new kdbxweb.Credentials(PV.fromString(r.p));
    const d = kdbxweb.Kdbx.create(creds, r.n);
    d.setKdf(kdbxweb.Consts.KdfId.Argon2d);
    d.createGroup(d.getDefaultGroup(), 'Geral'); d.createGroup(d.getDefaultGroup(), 'Trabalho'); d.createGroup(d.getDefaultGroup(), 'Internet');
    const bytes = new Uint8Array(await d.save());
    await platform.write(f, bytes);
    file = f; db = d; loadedHash = await sha(bytes); if (!f.fallback) recent.add(f);
    Object.assign(V, { group: null, query: '', entry: null, pane: 'list', editing: false });
    renderVault(); toast('Cofre criado');
  } catch (e) { if (!/abort|cancel/i.test(e.name + e.message)) toast(e.message, 'info'); }
}

// ================= gravação (com mesclagem se o arquivo mudou em outro aparelho) =================
function setStatus(s) {
  saveState = s; tabRefreshers.forEach(f => f()); const el = $('#status'); if (!el) return;
  el.className = 'status ' + s;
  el.innerHTML = '<span class="dot"></span><span class="stx">' + ({ ok: 'Salvo', busy: 'Salvando…', err: 'Erro ao salvar — toque', dirty: 'Alterado' }[s]) + '</span>';
}
function touch() { setStatus('dirty'); clearTimeout(saveTimer); saveTimer = setTimeout(save, 500); }
async function save() {
  if (!db) return; if (saving) { await saving; }
  saving = (async () => {
    setStatus('busy');
    try {
      if (!file.fallback) {
        try {
          const remote = await platform.read(file);
          if (loadedHash && (await sha(remote)) !== loadedHash) {
            const rdb = await kdbxweb.Kdbx.load(remote.buffer.slice(remote.byteOffset, remote.byteOffset + remote.byteLength), db.credentials);
            db.merge(rdb);
            toast('Alterações de outro aparelho foram mescladas', 'layers');
          }
        } catch (e) { if (e && e.code === 'InvalidKey') throw new Error('O arquivo no Drive foi trocado de senha em outro aparelho.'); }
      }
      const bytes = new Uint8Array(await db.save());
      await platform.write(file, bytes);
      loadedHash = await sha(bytes);
      setStatus('ok');
    } catch (e) { console.error(e); setStatus('err'); toast('Não salvou: ' + (e.message || e), 'info'); }
  })();
  await saving; saving = null;
  if (V.entry && !V.editing) renderDetail();
  renderGroups(); renderList();
}

// ================= cofre =================
const byName = (a, b) => (a || '').localeCompare(b || '', 'pt-BR', { sensitivity: 'base', numeric: true });
function kids(g) { const l = g.groups.slice(); return S.gsort === 'file' ? l : l.sort((a, b) => (a === binGroup()) - (b === binGroup()) || byName(a.name, b.name)); }
function allGroups(g = db.getDefaultGroup(), depth = 0, out = []) {
  out.push({ g, depth }); kids(g).forEach(c => allGroups(c, depth + 1, out)); return out;
}
function sortGroupsInFile(g, deep) {
  const bin = binGroup(); g.groups.sort((a, b) => (a === bin) - (b === bin) || byName(a.name, b.name));
  if (deep) g.groups.forEach(c => sortGroupsInFile(c, true));
}
function binGroup() { return db.meta.recycleBinUuid ? db.getGroup(db.meta.recycleBinUuid) : null; }
function inBin(item) { const b = binGroup(); if (!b) return false; let g = item.parentGroup; while (g) { if (g === b) return true; g = g.parentGroup; } return false; }
function groupPath(g) { const p = []; while (g && g.parentGroup) { p.unshift(g.name); g = g.parentGroup; } return p.join(' › ') || (db.getDefaultGroup().name); }

function renderVault() {
  backStack.length = 0;
  app().innerHTML = `
    <header class="topbar">
      <button class="ibtn show-m" id="bMenu" title="Pastas">${icon('menu')}</button>
      <div class="brand">${logoHtml()}${wordmark()}<span class="dbname">· ${esc(file.name)}</span></div>
      <span class="status ok" id="status"><span class="dot"></span><span class="stx">Salvo</span></span>
      <button class="ibtn hide-m" id="bAdd" title="Nova entrada (Ctrl+N)">${icon('plus')}</button>
      <button class="ibtn" id="bDup" title="Achar duplicados">${icon('dup')}</button>
      <button class="ibtn hide-m" id="bGen" title="Gerador de senhas">${icon('dice')}</button>
      <button class="ibtn" id="bSet" title="Configurações">${icon('gear')}</button>
      <button class="ibtn" id="bLock" title="Bloquear (Ctrl+L)">${icon('lock')}</button>
    </header>
    <div class="vault p-list" id="vault">
      <aside class="groups" id="groups"></aside>
      <section class="list" id="list"></section>
      <section class="detail" id="detail"></section>
      <div class="splitter" id="sp1" title="Arraste para ajustar a largura · duplo clique volta ao padrão"></div>
      <div class="splitter" id="sp2" title="Arraste para ajustar a largura · duplo clique volta ao padrão"></div>
      <button class="fab" id="fab" title="Nova entrada">${icon('plus')}</button>
    </div>`;
  $('#bMenu').onclick = () => setPane(V.pane === 'groups' ? 'list' : 'groups');
  $('#bAdd').onclick = $('#fab').onclick = () => startEdit(null);
  $('#bDup').onclick = () => openDuplicates();
  $('#bGen').onclick = () => openGenerator();
  $('#bSet').onclick = () => openSettings();
  $('#bLock').onclick = lock;
  $('#status').onclick = () => { if (saveState === 'err') save(); };
  setStatus(saveState === 'err' ? 'err' : 'ok');
  applyCols(); bindSplitters();
  renderGroups(); renderList(); renderDetail(); setPane(V.pane);
}
function setPane(p) {
  const prev = V.pane; V.pane = p; const v = $('#vault'); if (!v) return;
  v.className = 'vault p-' + p;
  if (p !== 'list' && prev === 'list') pushBack(paneBack);
  if (p === 'list') popBack(paneBack);
}
function paneBack() {
  if (V.editing) { V.editing = false; renderDetail(); if (!V.entry) return setPane('list'); return pushBack(paneBack); }
  setPane('list');
}
function rerender() { renderGroups(); renderList(); renderDetail(); }

// ---------- largura das colunas ----------
function applyCols() {
  const v = $('#vault'); if (!v) return;
  v.style.setProperty('--gw', (S.cols.g || 260) + 'px'); v.style.setProperty('--lw', (S.cols.l || 400) + 'px');
}
function bindSplitters() {
  const v = $('#vault');
  const drag = (sp, key, min, max) => {
    sp.addEventListener('pointerdown', (e) => {
      if (window.innerWidth <= 860) return;
      e.preventDefault(); sp.setPointerCapture(e.pointerId); sp.classList.add('on'); document.body.classList.add('resizing');
      const start = e.clientX, w0 = S.cols[key];
      const mv = (ev) => { S.cols[key] = Math.max(min, Math.min(max, w0 + ev.clientX - start)); applyCols(); };
      const up = () => { sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', up); sp.classList.remove('on'); document.body.classList.remove('resizing'); saveS(); };
      sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', up);
    });
    sp.ondblclick = () => { S.cols[key] = DEF.cols[key]; applyCols(); saveS(); };
  };
  drag($('#sp1'), 'g', 170, 520); drag($('#sp2'), 'l', 240, 760);
}

// ---------- ícones das pastas (ícones personalizados do KeePass) ----------
const iconCache = new Map();
function customIconUrl(uuid) {
  if (!uuid || !db) return null; const id = uuid.id || uuid.toString();
  const ci = db.meta.customIcons.get(id); if (!ci) return null;
  const key = id + ':' + ci.data.byteLength;
  if (!iconCache.has(key)) iconCache.set(key, URL.createObjectURL(new Blob([ci.data], { type: 'image/png' })));
  return iconCache.get(key);
}
function groupIcon(g, cls = '') {
  if (g === binGroup()) return icon('bin', cls);
  const u = customIconUrl(g.customIcon);
  return u ? `<img class="gicon ${cls}" src="${u}" alt="">` : icon('folder', cls);
}
const EMOJIS = ['📁', '🗂️', '💼', '🏗️', '🛣️', '🏛️', '⚖️', '📑', '🧾', '💰', '🏦', '💳', '🏠', '👨‍👩‍👧', '🧒', '👵', '🩺', '💊', '🏥', '🎓', '📚', '✉️', '🌐', '🛒', '📦', '🚗', '✈️', '🧳', '📱', '💻', '🖥️', '🤖', '⚙️', '🔧', '🔐', '🔑', '🛡️', '☁️', '🎮', '🎬', '🎵', '📷', '⛪', '🐶', '⭐', '❤️', '🗄️', '🗑️'];
function emojiPng(ch) {
  const s = 64, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '52px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  x.fillText(ch, s / 2, s / 2 + 3); return c;
}
function canvasToBuf(c) { return new Promise(r => c.toBlob(b => b.arrayBuffer().then(r), 'image/png')); }
function imageFileToCanvas(f) {
  return new Promise((res, rej) => {
    const img = new Image(); img.onload = () => {
      const s = 64, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
      const k = Math.min(s / img.width, s / img.height); x.drawImage(img, (s - img.width * k) / 2, (s - img.height * k) / 2, img.width * k, img.height * k);
      URL.revokeObjectURL(img.src); res(c);
    }; img.onerror = rej; img.src = URL.createObjectURL(f);
  });
}
async function setGroupIcon(g, canvas, name) {
  if (!canvas) { g.customIcon = undefined; g.times.update(); touch(); rerender(); return; }
  const data = await canvasToBuf(canvas);
  const uuid = kdbxweb.KdbxUuid.random();
  db.meta.customIcons.set(uuid.id, { data, name: name || '', lastModified: new Date() });
  g.customIcon = uuid; g.times.update(); touch(); rerender();
}
async function chooseGroupIcon(g) {
  const used = [...new Set(allGroups().map(x => x.g.customIcon && x.g.customIcon.id).filter(id => id && db.meta.customIcons.has(id)))];
  await dialog({
    title: 'Ícone da pasta', body: `Escolha um ícone para "${g.name}". Ele fica gravado no cofre e também aparece no KeePass.`,
    html: `${used.length ? `<div class="sect" style="margin-top:0">Já usados neste cofre</div><div class="emogrid">${used.map(id => `<button class="emo" data-used="${id}"><img src="${customIconUrl({ id })}" alt=""></button>`).join('')}</div>` : ''}
      <div class="sect">Escolher</div><div class="emogrid">${EMOJIS.map(e => `<button class="emo" data-e="${e}">${e}</button>`).join('')}</div>
      <div class="acts" style="justify-content:flex-start;margin-top:12px"><button class="btn sm" id="icUp">${icon('download')} Usar uma imagem minha</button><button class="btn sm ghost" id="icNone">Ícone padrão</button></div>`,
    buttons: [{ label: 'Fechar', value: null, cls: 'ghost' }],
    onOpen: (o) => {
      const done = () => o.querySelector('.dialog > .acts .btn').click();
      o.querySelectorAll('[data-e]').forEach(b => b.onclick = async () => { await setGroupIcon(g, emojiPng(b.dataset.e), b.dataset.e); done(); toast('Ícone alterado'); });
      o.querySelectorAll('[data-used]').forEach(b => b.onclick = () => { g.customIcon = new kdbxweb.KdbxUuid(b.dataset.used); g.times.update(); touch(); rerender(); done(); toast('Ícone alterado'); });
      $('#icNone', o).onclick = () => { setGroupIcon(g, null); done(); };
      $('#icUp', o).onclick = () => {
        const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
        i.onchange = async () => { if (!i.files[0]) return; await setGroupIcon(g, await imageFileToCanvas(i.files[0]), i.files[0].name); done(); toast('Ícone alterado'); };
        i.click();
      };
    },
  });
}

// ---------- ações de pasta ----------
async function newGroup(parent) {
  const bin = binGroup();
  if (!parent || parent === bin || inBin(parent)) parent = V.group && V.group !== bin && !inBin(V.group) ? V.group : db.getDefaultGroup();
  const n = await promptBox('Nova pasta', parent === db.getDefaultGroup() ? 'Nome da pasta' : `Dentro de "${parent.name}" — nome da pasta`); if (!n) return;
  const g = db.createGroup(parent, n); V.collapsed.delete(parent.uuid.id); V.group = g; touch(); renderGroups(); renderList(); setPane('list');
  toast('Pasta criada', 'folderPlus');
}
async function renameGroup(g) { const n = await promptBox('Renomear pasta', 'Nome', g.name); if (!n) return; g.name = n; g.times.update(); touch(); rerender(); }
async function deleteGroup(g) {
  if (!await confirmBox('Excluir pasta?', `"${g.name}" e tudo que estiver dentro vão para a Lixeira.`, 'Excluir', true)) return;
  db.remove(g); if (V.group === g || (V.group && isInside(V.group, g))) V.group = null; V.entry = null; touch(); rerender();
}
function isInside(g, ancestor) { while (g) { if (g === ancestor) return true; g = g.parentGroup; } return false; }
function groupMenu(g, x, y) {
  const bin = binGroup(); const isRoot = g === db.getDefaultGroup();
  const items = g === bin ? [['trash', 'Esvaziar Lixeira', () => emptyBin()]]
    : [['folderPlus', 'Nova subpasta', () => newGroup(g)], ['layers', 'Copiar estrutura de subpastas…', () => copyStructureFlow(g)], ['sortAz', 'Ordenar subpastas A–Z no arquivo', () => { sortGroupsInFile(g, true); touch(); rerender(); toast('Subpastas ordenadas', 'sortAz'); }], ['dup', 'Achar duplicados nesta pasta', () => openDuplicates('site', g === db.getDefaultGroup() ? null : g)], ['image', 'Ícone da pasta…', () => chooseGroupIcon(g)], ['edit', 'Renomear', () => renameGroup(g)], ['plus', 'Nova entrada aqui', () => { V.group = g; startEdit(null); }]]
      .concat(isRoot ? [] : [['trash', 'Excluir pasta', () => deleteGroup(g), 'danger']]);
  popMenu(items, x, y);
}
function popMenu(items, x, y) {
  document.querySelectorAll('.cmenu').forEach(m => m.remove());
  const m = document.createElement('div'); m.className = 'cmenu';
  m.innerHTML = items.map(([ic, l, , cls], i) => `<button class="${cls || ''}" data-mi="${i}">${icon(ic)}<span>${esc(l)}</span></button>`).join('');
  document.body.appendChild(m);
  const r = m.getBoundingClientRect();
  m.style.left = Math.min(x, innerWidth - r.width - 8) + 'px'; m.style.top = Math.min(y, innerHeight - r.height - 8) + 'px';
  const close = () => { m.remove(); document.removeEventListener('pointerdown', out, true); popBack(close); };
  const out = (e) => { if (!m.contains(e.target)) close(); };
  setTimeout(() => document.addEventListener('pointerdown', out, true), 0); pushBack(close);
  m.querySelectorAll('[data-mi]').forEach(b => b.onclick = () => { close(); items[+b.dataset.mi][2](); });
}
async function emptyBin() {
  const bin = binGroup(); if (!bin) return;
  if (!await confirmBox('Esvaziar a Lixeira?', 'As entradas serão apagadas de vez. Não dá para desfazer.', 'Esvaziar', true)) return;
  [...bin.groups].forEach(x => db.move(x, null)); [...bin.entries].forEach(x => db.move(x, null));
  V.entry = null; V.sel.clear(); touch(); rerender();
}

// ---------- arrastar e soltar ----------
let dragItems = null; // { groups:[], entries:[] }
function startDrag(ev, items) {
  dragItems = items; ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', 'dva-pass');
  const n = items.entries.length + items.groups.length;
  const gh = document.createElement('div'); gh.className = 'dragghost';
  gh.textContent = items.groups.length && !items.entries.length ? '📁 ' + items.groups[0].name : `${n} ${n > 1 ? 'entradas' : 'entrada'}`;
  document.body.appendChild(gh); ev.dataTransfer.setDragImage(gh, 12, 12); setTimeout(() => gh.remove(), 0);
  document.body.classList.add('dragging');
}
function canDrop(target) {
  if (!dragItems || !target) return false;
  return dragItems.groups.every(g => !isInside(target, g) && g.parentGroup !== target) && (dragItems.groups.length || dragItems.entries.some(e => e.parentGroup !== target));
}
function bindDropTarget(el, getGroup) {
  el.addEventListener('dragover', (ev) => { const t = getGroup(); if (canDrop(t)) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; el.classList.add('dropover'); } });
  el.addEventListener('dragleave', () => el.classList.remove('dropover'));
  el.addEventListener('drop', (ev) => { ev.preventDefault(); el.classList.remove('dropover'); doDrop(getGroup()); });
}
function doDrop(target) {
  if (!canDrop(target)) return;
  const bin = binGroup(); const toBin = target === bin;
  const { groups, entries } = dragItems; dragItems = null;
  groups.forEach(g => toBin ? db.remove(g) : db.move(g, target));
  entries.filter(e => e.parentGroup !== target).forEach(e => toBin ? db.remove(e) : db.move(e, target));
  V.sel.clear(); touch(); rerender();
  const n = groups.length + entries.length;
  toast(toBin ? `${n} item(ns) na Lixeira` : groups.length && !entries.length ? `Pasta movida para ${target.name}` : `${entries.length} entrada(s) movida(s) para ${target.name}`, 'move');
}
document.addEventListener('dragend', () => { dragItems = null; document.body.classList.remove('dragging'); document.querySelectorAll('.dropover').forEach(x => x.classList.remove('dropover')); });

function crumbPath(g) { const p = []; while (g) { p.unshift(g); g = g.parentGroup; } return p; }
function goUp() {
  if (!V.group) return false;
  const p = V.group.parentGroup; V.group = p || null; V.sel.clear(); V.query = '';
  if (V.group) V.collapsed.delete(V.group.uuid.id);
  rerender(); setPane('list'); return true;
}
function findGroup(id) { if (!id) return null; return allGroups().map(x => x.g).find(g => g.uuid.id === id) || null; }

// ---------- copiar estrutura de subpastas (sem as entradas) ----------
function treeOf(g, bin) { return g.groups.filter(c => c !== bin).map(c => ({ name: c.name, icon: c.icon, customIcon: c.customIcon, kids: treeOf(c, bin) })); }
function countTree(t) { return t.reduce((n, x) => n + 1 + countTree(x.kids), 0); }
function applyTree(dest, tree) {
  let made = 0;
  for (const t of tree) {
    let c = dest.groups.find(x => norm(x.name).trim() === norm(t.name).trim());
    if (!c) { c = db.createGroup(dest, t.name); if (t.icon !== undefined) c.icon = t.icon; if (t.customIcon) c.customIcon = t.customIcon; made++; }
    made += applyTree(c, t.kids);
  }
  return made;
}
function treeHtml(t, d = 0) { return t.map(x => `<div style="padding-left:${d * 16}px">${customIconUrl(x.customIcon) ? `<img class="gicon" src="${customIconUrl(x.customIcon)}" style="width:16px;height:16px;vertical-align:-3px">` : '📁'} ${esc(x.name)}</div>` + treeHtml(x.kids, d + 1)).join(''); }
async function copyStructureFlow(src) {
  const bin = binGroup(); const tree = treeOf(src, bin);
  if (!tree.length) return toast(`"${src.name}" não tem subpastas para copiar`, 'info');
  const dests = allGroups().filter(x => x.g !== bin && !inBin(x.g) && !isInside(x.g, src));
  const ids = await dialog({
    title: 'Copiar estrutura de subpastas',
    body: `As ${countTree(tree)} subpasta(s) de "${src.name}" serão criadas nas pastas que você marcar, vazias (sem as entradas). Subpastas que já existirem com o mesmo nome são aproveitadas.`,
    html: `<div class="treeprev">${treeHtml(tree)}</div><div class="sect">Criar dentro de</div>
      <div class="destlist">${dests.map(x => `<label class="check" style="padding-left:${x.depth * 16}px"><input type="checkbox" value="${x.g.uuid.id}"> ${groupIcon(x.g)} ${esc(x.g.name)}</label>`).join('')}</div>`,
    buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Copiar estrutura', cls: 'primary', value: o => { const v = [...o.querySelectorAll('.destlist input:checked')].map(i => i.value); if (!v.length) { toast('Marque pelo menos uma pasta', 'info'); return false; } return v; } }],
  });
  if (!ids) return;
  let made = 0; ids.forEach(id => { const d = findGroup(id); if (d) { made += applyTree(d, tree); V.collapsed.delete(d.uuid.id); } });
  if (made) touch(); rerender();
  toast(made ? `${made} subpasta(s) criada(s) em ${ids.length} pasta(s)` : 'Essas pastas já tinham essa estrutura', 'layers');
}

function renderGroups() {
  const el = $('#groups'); if (!el || !db) return;
  const bin = binGroup(); const root = db.getDefaultGroup();
  const count = (g) => { let n = 0; for (const e of g.allEntries()) if (!inBin(e)) n++; return n; };
  const total = count(root);
  const scroll = el.querySelector('.gscroll') ? el.querySelector('.gscroll').scrollTop : 0;
  let h = `<div class="ghead"><span>Pastas</span><button class="btn sm" id="bNG" title="Nova pasta">${icon('folderPlus')} Nova pasta</button></div><div class="gscroll">
    <button class="gitem ${V.group === null ? 'sel' : ''}" data-all="1">${icon('layers')}<span class="gn">Todas as entradas</span><span class="cnt">${total}</span></button>`;
  const walk = (g, d) => {
    if (g === bin) return;
    const has = g.groups.some(c => c !== bin); const col = V.collapsed.has(g.uuid.id);
    h += `<button class="gitem ${V.group === g ? 'sel' : ''}" data-g="${g.uuid.id}" ${g !== root ? 'draggable="true"' : ''} style="padding-left:${10 + d * 16}px">
      ${has ? `<span class="tw pm" data-tw="${g.uuid.id}" title="${col ? 'Expandir' : 'Recolher'}">${col ? '+' : '−'}</span>` : `<span class="tw"></span>`}${groupIcon(g)}<span class="gn">${esc(g.name)}</span><span class="cnt">${g.entries.length || ''}</span></button>`;
    if (!col) kids(g).forEach(c => walk(c, d + 1));
  };
  walk(root, 0);
  if (bin) h += `<div class="gsec">Lixeira</div><button class="gitem ${V.group === bin ? 'sel' : ''}" data-g="${bin.uuid.id}">${icon('bin')}<span class="gn">Lixeira</span><span class="cnt">${count(bin) || ''}</span></button>`;
  h += `<div class="ghint">Arraste entradas e pastas para cá para organizar. Clique com o botão direito numa pasta para mais opções.</div></div>`;
  el.innerHTML = h;
  el.querySelector('.gscroll').scrollTop = scroll;
  el.querySelectorAll('[data-tw]').forEach(t => t.onclick = (ev) => { ev.stopPropagation(); const id = t.dataset.tw; if (!id) return; V.collapsed.has(id) ? V.collapsed.delete(id) : V.collapsed.add(id); renderGroups(); });
  bindDropTarget(el.querySelector('[data-all]'), () => db.getDefaultGroup());
  el.querySelector('[data-all]').onclick = () => { V.group = null; V.query = ''; V.sel.clear(); rerender(); setPane('list'); };
  el.querySelectorAll('[data-g]').forEach(b => {
    const g = b.dataset.g === (bin && bin.uuid.id) ? bin : findGroup(b.dataset.g);
    let lp, lpFired = false;
    b.onclick = () => { if (lpFired) { lpFired = false; return; } V.group = g; V.query = ''; V.sel.clear(); V.selMode = false; rerender(); setPane('list'); };
    b.oncontextmenu = (ev) => { ev.preventDefault(); if (!lpFired) groupMenu(g, ev.clientX, ev.clientY); };
    b.addEventListener('touchstart', (ev) => { lpFired = false; const t = ev.touches[0]; lp = setTimeout(() => { lpFired = true; groupMenu(g, t.clientX, t.clientY); }, 550); }, { passive: true });
    ['touchend', 'touchmove', 'touchcancel'].forEach(x => b.addEventListener(x, () => clearTimeout(lp), { passive: true }));
    if (b.draggable) b.addEventListener('dragstart', (ev) => startDrag(ev, { groups: [g], entries: [] }));
    bindDropTarget(b, () => g);
  });
  $('#bNG').onclick = () => newGroup(null);
}

function visibleEntries() {
  const q = norm(V.query);
  let src;
  if (V.group) src = V.query ? [...V.group.allEntries()] : V.group.entries.slice();
  else src = [...db.getDefaultGroup().allEntries()].filter(e => !inBin(e));
  if (q) {
    const terms = q.split(/\s+/).filter(Boolean);
    src = src.filter(e => {
      let hay = '';
      for (const [k, v] of e.fields) if (!(v instanceof PV)) hay += ' ' + v; else if (k === 'UserName' || k === 'URL') hay += ' ' + v.getText();
      hay += ' ' + (e.tags || []).join(' '); hay = norm(hay);
      return terms.every(t => hay.includes(t));
    });
  }
  return sortEntries(src);
}
function sortEntries(src) {
  return src.slice().sort((a, b) => S.sort === 'mod' ? (b.times.lastModTime - a.times.lastModTime) : (!fld(a, 'Title') - !fld(b, 'Title')) || byName(fld(a, 'Title'), fld(b, 'Title')));
}
function entryAvatar(e) {
  const u = customIconUrl(e.customIcon);
  return u ? `<span class="avatar" style="background:var(--surface2)"><img src="${u}" alt="" style="width:26px;height:26px"></span>` : avatar(fld(e, 'Title'));
}

let lastList = [], anchorIdx = -1;
function renderList() {
  const el = $('#list'); if (!el || !db) return;
  const bin = binGroup(); const g = V.group;
  const isBin = g && g === bin;
  const title = g ? (isBin ? 'Lixeira' : g.name) : 'Todas as entradas';
  const searchFocused = document.activeElement && document.activeElement.id === 'q';
  const oldUl = $('#entries'); const scroll = oldUl ? oldUl.scrollTop : 0;
  el.innerHTML = `
    <div class="searchbar"><div class="input">${icon('search')}<input id="q" type="search" placeholder="Buscar em todo o cofre…" value="${esc(V.query)}" autocomplete="off" spellcheck="false"></div></div>
    ${g ? `<div class="crumbs"><button class="ibtn up" id="gUp" title="Voltar um nível (Alt+←)">${icon('back')}</button><button class="crumb" data-cg="">Todas</button>${crumbPath(g).map(x => `<span class="sep">›</span><button class="crumb ${x === g ? 'cur' : ''}" data-cg="${x.uuid.id}">${esc(x === bin ? 'Lixeira' : x.name)}</button>`).join('')}</div>` : ''}
    <div class="lhead">${g && !isBin ? `<span class="lhicon">${groupIcon(g)}</span>` : ''}<h2>${esc(title)}</h2>
      ${!isBin ? `<button class="ibtn" id="gAdd" title="Nova pasta${g ? ' aqui dentro' : ''}">${icon('folderPlus')}</button>` : ''}
      ${g && !isBin ? `<button class="ibtn" id="gMore" title="Opções da pasta">${icon('more')}</button>` : ''}
      ${isBin ? `<button class="btn sm danger" id="gEmpty">${icon('trash')} Esvaziar</button>` : ''}
      <button class="ibtn" id="sort" title="${S.sort === 'mod' ? 'Ordenado por alteração recente' : 'Ordenado por nome'}">${icon(S.sort === 'mod' ? 'clock' : 'sortAz')}</button>
    </div>
    <ul class="entries" id="entries"></ul>`;
  const ul = $('#entries'); const top = visibleEntries();
  const list = []; let html = '';
  const entryRow = (e, d) => { const i = list.push(e) - 1;
    html += `<li style="--d:${d}"><button class="eitem ${V.sel.has(e) ? 'msel' : ''} ${V.entry === e && V.sel.size < 2 ? 'sel' : ''}" data-i="${i}" draggable="true">${entryAvatar(e)}<span class="meta"><div class="t">${esc(fld(e, 'Title') || '(sem título)')}</div>${S.showUser ? `<div class="u">${esc(fld(e, 'UserName') || fld(e, 'URL') || ' ')}</div>` : ''}${(V.query || !g) && e.parentGroup ? `<div class="g">${esc(groupPath(e.parentGroup))}</div>` : ''}</span></button></li>`; };
  const groupRow = (c, d) => {
    const open = V.lexp.has(c.uuid.id); const sub = kids(c).filter(x => x !== bin);
    const has = sub.length || c.entries.length;
    html += `<li style="--d:${d}" class="grow-li"><button class="xp ${has ? '' : 'none'}" data-xp="${c.uuid.id}" title="${open ? 'Recolher' : 'Expandir aqui'}">${has ? (open ? '−' : '+') : ''}</button><button class="eitem" data-sg="${c.uuid.id}" draggable="true"><span class="avatar" style="background:var(--surface2);color:var(--accent-hi)">${groupIcon(c)}</span><span class="meta"><div class="t">${esc(c.name)}</div><div class="u">${c.entries.length} entrada(s)${c.groups.length ? ` · ${c.groups.length} pasta(s)` : ''}</div></span>${icon('chevron')}</button></li>`;
    if (open) { sub.forEach(x => groupRow(x, d + 1)); sortEntries(c.entries).forEach(e => entryRow(e, d + 1)); }
  };
  const subs = (!V.query && g) ? kids(g).filter(c => c !== bin) : [];
  subs.forEach(c => groupRow(c, 0)); top.forEach(e => entryRow(e, 0));
  lastList = list;
  for (const e of [...V.sel]) if (!list.includes(e)) V.sel.delete(e);
  ul.innerHTML = html;
  if (!top.length && !subs.length) ul.innerHTML = `<div class="empty">${icon(V.query ? 'search' : 'key')}${V.query ? 'Nada encontrado.' : 'Nenhuma entrada aqui ainda.'}</div>`;
  ul.querySelectorAll('[data-xp]').forEach(b => b.onclick = (ev) => { ev.stopPropagation(); const id = b.dataset.xp; V.lexp.has(id) ? V.lexp.delete(id) : V.lexp.add(id); renderList(); });
  ul.scrollTop = scroll;
  ul.querySelectorAll('[data-i]').forEach(b => {
    const i = +b.dataset.i, e = list[i];
    let lp, lpFired = false;
    b.addEventListener('touchstart', () => { lpFired = false; lp = setTimeout(() => { lpFired = true; V.selMode = true; V.sel.add(e); if (navigator.vibrate) navigator.vibrate(30); renderList(); }, 500); }, { passive: true });
    ['touchend', 'touchmove', 'touchcancel'].forEach(x => b.addEventListener(x, () => clearTimeout(lp), { passive: true }));
    b.addEventListener('auxclick', (ev) => { if (ev.button === 1 && !isAndroid) { ev.preventDefault(); openEntryTab(e); } });
    b.addEventListener('mousedown', (ev) => { if (ev.button === 1) ev.preventDefault(); });
    b.oncontextmenu = (ev) => {
      ev.preventDefault(); if (V.selMode || lpFired) return;
      entryMenu(e, ev.clientX, ev.clientY, inBin(e) ? [] : [
        ['chevron', 'Abrir', () => { V.sel.clear(); V.entry = e; V.editing = false; V.reveal = false; rerender(); setPane('detail'); }],
        ['edit', 'Editar', () => { V.entry = e; startEdit(e); renderList(); }],
        ['move', 'Mover para…', async () => { const tg = await pickGroup('Mover para', e.parentGroup); if (tg) { dragItems = { groups: [], entries: V.sel.has(e) ? [...V.sel] : [e] }; doDrop(tg); } }],
        ['trash', 'Excluir', async () => { if (!await confirmBox('Excluir entrada?', `"${fld(e, 'Title')}" vai para a Lixeira.`, 'Excluir', true)) return; db.remove(e); if (V.entry === e) V.entry = null; touch(); rerender(); toast('Movida para a Lixeira', 'trash'); }, 'danger'],
      ]);
    };
    b.onclick = (ev) => {
      if (lpFired) { lpFired = false; return; }
      if (V.selMode) { V.sel.has(e) ? V.sel.delete(e) : V.sel.add(e); if (!V.sel.size) V.selMode = false; renderList(); return; }
      if (ev.ctrlKey || ev.metaKey) { V.sel.size === 0 && V.entry && list.includes(V.entry) && V.sel.add(V.entry); V.sel.has(e) ? V.sel.delete(e) : V.sel.add(e); anchorIdx = i; }
      else if (ev.shiftKey && anchorIdx >= 0) { V.sel.clear(); const [a, z] = [Math.min(anchorIdx, i), Math.max(anchorIdx, i)]; for (let k = a; k <= z; k++) V.sel.add(list[k]); }
      else { V.sel.clear(); anchorIdx = i; V.entry = e; V.editing = false; V.reveal = false; renderList(); renderDetail(); setPane('detail'); return; }
      if (V.sel.size === 1) { V.entry = [...V.sel][0]; V.sel.clear(); }
      renderList(); renderDetail();
    };
    b.addEventListener('dragstart', (ev) => startDrag(ev, { groups: [], entries: V.sel.has(e) ? [...V.sel] : [e] }));
  });
  ul.querySelectorAll('[data-sg]').forEach(b => {
    const c = findGroup(b.dataset.sg);
    let lp, lpFired = false;
    b.addEventListener('touchstart', (ev) => { lpFired = false; const t = ev.touches[0]; lp = setTimeout(() => { lpFired = true; groupMenu(c, t.clientX, t.clientY); }, 550); }, { passive: true });
    ['touchend', 'touchmove', 'touchcancel'].forEach(x => b.addEventListener(x, () => clearTimeout(lp), { passive: true }));
    b.onclick = () => { if (lpFired) { lpFired = false; return; } V.group = c; V.sel.clear(); V.selMode = false; rerender(); };
    b.oncontextmenu = (ev) => { ev.preventDefault(); if (!lpFired) groupMenu(c, ev.clientX, ev.clientY); };
    b.addEventListener('dragstart', (ev) => startDrag(ev, { groups: [c], entries: [] }));
    bindDropTarget(b, () => c);
  });
  if (V.selMode && V.sel.size) {
    const bar = document.createElement('div'); bar.className = 'selbar';
    bar.innerHTML = `<button class="ibtn" id="sbX" title="Cancelar">${icon('x')}</button><b>${V.sel.size} ${V.sel.size > 1 ? 'selecionadas' : 'selecionada'}</b><button class="btn sm" id="sbAll" title="Selecionar todas">${icon('check')}</button><button class="btn sm" id="sbMove">${icon('move')} Mover</button><button class="btn sm danger" id="sbDel">${icon('trash')}</button>`;
    el.appendChild(bar);
    $('#sbX').onclick = () => { V.sel.clear(); V.selMode = false; renderList(); };
    $('#sbAll').onclick = () => { list.forEach(x => V.sel.add(x)); renderList(); };
    $('#sbMove').onclick = async () => { const tg = await pickGroup('Mover para'); if (!tg) return; dragItems = { groups: [], entries: [...V.sel] }; V.selMode = false; doDrop(tg); };
    $('#sbDel').onclick = async () => { const n = V.sel.size; if (!await confirmBox(`Excluir ${n} entrada(s)?`, 'Elas vão para a Lixeira.', 'Excluir', true)) return; V.sel.forEach(x => db.remove(x)); V.sel.clear(); V.selMode = false; V.entry = null; touch(); rerender(); toast(`${n} na Lixeira`, 'trash'); };
  } else if (V.selMode && !V.sel.size) V.selMode = false;
  const q = $('#q');
  q.oninput = () => { V.query = q.value; const pos = q.selectionStart; renderList(); const nq = $('#q'); nq.focus(); nq.setSelectionRange(pos, pos); };
  if (searchFocused) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
  $('#sort').onclick = () => { S.sort = S.sort === 'mod' ? 'title' : 'mod'; saveS(); renderList(); toast(S.sort === 'mod' ? 'Ordenado por alteração recente' : 'Ordenado por nome', 'layers'); };
  $('#gUp') && ($('#gUp').onclick = goUp);
  el.querySelectorAll('[data-cg]').forEach(b => bindDropTarget(b, () => b.dataset.cg ? findGroup(b.dataset.cg) : db.getDefaultGroup()));
  el.querySelectorAll('[data-cg]').forEach(b => b.onclick = () => { V.group = b.dataset.cg ? (findGroup(b.dataset.cg) || (bin && bin.uuid.id === b.dataset.cg ? bin : null)) : null; V.sel.clear(); V.query = ''; rerender(); });
  $('#gAdd') && ($('#gAdd').onclick = () => newGroup(g));
  $('#gMore') && ($('#gMore').onclick = (ev) => { const r = ev.currentTarget.getBoundingClientRect(); groupMenu(g, r.left, r.bottom + 4); });
  $('#gEmpty') && ($('#gEmpty').onclick = emptyBin);
}

// ---------- várias entradas selecionadas ----------
function renderBulk() {
  const el = $('#detail'); const items = [...V.sel];
  el.innerHTML = `<div class="dwrap"><div class="dhead"><span class="avatar" style="background:var(--accent-soft);color:var(--accent-hi);font-family:var(--sans)">${items.length}</span><div><h1>${items.length} entradas selecionadas</h1><div class="path">Ctrl+clique para marcar ou desmarcar · Shift+clique para marcar um intervalo · arraste para uma pasta</div></div></div>
    <div class="dactions"><button class="btn sm" id="bkMove">${icon('move')} Mover para…</button><button class="btn sm danger" id="bkDel">${icon('trash')} Excluir</button><button class="btn sm ghost" id="bkClr">${icon('x')} Limpar seleção</button></div>
    <div class="card">${items.slice(0, 200).map(e => `<div class="row" style="min-height:52px">${entryAvatar(e)}<div class="grow"><div style="font-weight:600">${esc(fld(e, 'Title'))}</div><div style="font-size:13px;color:var(--faint)">${esc(fld(e, 'UserName'))} · ${esc(groupPath(e.parentGroup))}</div></div></div>`).join('')}</div></div>`;
  $('#bkClr').onclick = () => { V.sel.clear(); rerender(); };
  $('#bkDel').onclick = async () => { if (!await confirmBox(`Excluir ${items.length} entradas?`, 'Elas vão para a Lixeira.', 'Excluir', true)) return; items.forEach(e => db.remove(e)); V.sel.clear(); V.entry = null; touch(); rerender(); toast('Movidas para a Lixeira', 'trash'); };
  $('#bkMove').onclick = async () => { const g = await pickGroup('Mover para'); if (!g) return; dragItems = { groups: [], entries: items }; doDrop(g); };
}
async function pickGroup(title, current) {
  const opts = allGroups().filter(x => x.g !== binGroup() && !inBin(x.g)).map(x => `<option value="${x.g.uuid.id}" ${x.g === current ? 'selected' : ''}>${'   '.repeat(x.depth)}${esc(x.g.name)}</option>`).join('');
  const id = await dialog({ title, html: `<div class="input"><select id="mg">${opts}</select></div>`, buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'OK', cls: 'primary', value: o => $('#mg', o).value }] });
  return id ? findGroup(id) : null;
}

// ---------- ver entrada numa janela (sem sair da tela atual) ----------
function entryPopup(e, onOpenVault) {
  const title = fld(e, 'Title'), user = fld(e, 'UserName'), pw = fld(e, 'Password'), url = fld(e, 'URL'), notes = fld(e, 'Notes');
  const custom = [...e.fields.keys()].filter(k => !STD.includes(k) && !HIDE.includes(k));
  const row = (lbl, val, k, prot) => `<div class="row"><div class="grow"><div class="lbl">${esc(lbl)}</div><div class="val" ${prot ? `data-pv="${esc(k)}"` : ''}>${prot ? '<span class="masked">••••••••</span>' : esc(val) || '<span style="color:var(--faint)">—</span>'}</div></div>${prot ? `<button class="ibtn" data-eye="${esc(k)}">${icon('eye')}</button>` : ''}${val ? `<button class="ibtn" data-cp="${esc(k)}" title="Copiar">${icon('copy')}</button>` : ''}</div>`;
  return dialog({
    title: title || '(sem título)', body: `${groupPath(e.parentGroup)} · alterada ${fmtDate(e.times.lastModTime)}`,
    html: `<div class="card" style="margin:0">${row('Usuário', user, 'UserName')}${row('Senha', pw, 'Password', true)}${url ? row('Endereço', url, 'URL') : ''}${custom.map(k => row(k, fld(e, k), k, e.fields.get(k) instanceof PV)).join('')}</div>
      ${notes ? `<div class="sect">Notas</div><div class="card" style="margin:0"><div class="notes">${esc(notes)}</div></div>` : ''}`,
    buttons: [...(url ? [{ label: 'Abrir site', cls: 'ghost', value: () => { openSite(url); return false; } }] : []), ...(onOpenVault ? [{ label: 'Abrir no cofre', cls: '', value: 'vault' }] : []), { label: 'Fechar', cls: 'primary', value: null }],
    onOpen: (o) => {
      o.querySelector('.dialog').classList.add('wide');
      o.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => copy(fld(e, b.dataset.cp), { UserName: 'Usuário', Password: 'Senha', URL: 'Endereço' }[b.dataset.cp] || b.dataset.cp));
      o.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const v = o.querySelector(`[data-pv="${CSS.escape(b.dataset.eye)}"]`); const hid = !!v.querySelector('.masked'); v.innerHTML = hid ? pwHtml(fld(e, b.dataset.eye)) : '<span class="masked">••••••••</span>'; b.innerHTML = icon(hid ? 'eyeOff' : 'eye'); });
    },
  }).then(v => { if (v === 'vault' && onOpenVault) onOpenVault(); });
}
function openSite(url) { let u = url.trim(); if (!/^[a-z]+:\/\//i.test(u)) u = 'https://' + u; platform.openUrl(u); }
function openInVault(e) { V.group = null; V.query = ''; V.sel.clear(); V.selMode = false; V.entry = e; V.editing = false; V.reveal = false; rerender(); setPane('detail'); }

// ---------- abrir a entrada numa nova guia do navegador (PC) ----------
const childTabs = new Set();
function closeChildTabs() { childTabs.forEach(w => { try { w.close(); } catch {} }); childTabs.clear(); tabRefreshers.clear(); }
window.addEventListener('pagehide', closeChildTabs);
function openEntryTab(e) {
  const w = window.open('', '_blank');
  if (!w) return toast('O navegador bloqueou a nova guia. Permita pop-ups para este arquivo.', 'info');
  childTabs.add(w);
  const css = [...document.querySelectorAll('style')].map(x => x.textContent).join('\n');
  w.document.open();
  w.document.write(`<!DOCTYPE html><html lang="pt-BR" data-theme="${esc(S.theme)}"><head><meta charset="utf-8"><title>${esc(S.brand.name)}</title><style>${css}</style></head><body style="overflow:auto"><div id="tab"></div></body></html>`);
  w.document.close();
  const d = w.document; const root = d.getElementById('tab');
  const $t = (s) => d.querySelector(s);
  const label = { UserName: 'Usuário', Password: 'Senha', URL: 'Endereço' };
  let mode = 'view', td = null, reveal = false;
  const tt = (msg, ic = 'check') => { d.querySelectorAll('.toast').forEach(t => t.remove()); const t = d.createElement('div'); t.className = 'toast'; t.innerHTML = icon(ic) + `<span>${esc(msg)}</span>`; d.body.appendChild(t); setTimeout(() => t.remove(), 2400); };
  const head = () => `<div class="brand" style="margin-bottom:22px">${logoHtml()}${wordmark()}<span class="dbname" style="color:var(--faint);font-size:13px">· ${esc(file.name)}</span><span style="flex:1"></span><span class="status ${saveState}" id="tStatus"><span class="dot"></span><span class="stx">${{ ok: 'Salvo', busy: 'Salvando…', err: 'Erro ao salvar', dirty: 'Alterado' }[saveState]}</span></span></div>`;
  function view() {
    if (!db || !e.parentGroup) { root.innerHTML = `<div class="dwrap">${head()}<div class="empty">${icon('lock')}O cofre foi bloqueado ou a entrada não existe mais.</div></div>`; return; }
    d.title = (fld(e, 'Title') || 'Entrada') + ' · ' + S.brand.name;
    const keys = ['UserName', 'Password', 'URL', ...[...e.fields.keys()].filter(k => !STD.includes(k) && !HIDE.includes(k))];
    const rows = keys.map(k => { const v = fld(e, k); const prot = k === 'Password' || e.fields.get(k) instanceof PV;
      return `<div class="row"><div class="grow"><div class="lbl">${esc(label[k] || k)}</div><div class="val" data-v="${esc(k)}">${!v ? '<span style="color:var(--faint)">—</span>' : prot ? '<span class="masked">••••••••</span>' : k === 'URL' ? `<a href="#" data-site>${esc(v)}</a>` : esc(v)}</div></div>${v && prot ? `<button class="ibtn" data-eye="${esc(k)}" title="Mostrar">${icon('eye')}</button>` : ''}${v && k === 'URL' ? `<button class="ibtn" data-site title="Abrir site">${icon('link')}</button>` : ''}${v ? `<button class="ibtn" data-cp="${esc(k)}" title="Copiar">${icon('copy')}</button>` : ''}</div>`; }).join('');
    const notes = fld(e, 'Notes');
    root.innerHTML = `<div class="dwrap" style="max-width:820px">${head()}
      <div class="dhead">${entryAvatar(e)}<div style="min-width:0"><h1>${esc(fld(e, 'Title') || '(sem título)')}</h1><div class="path">${esc(groupPath(e.parentGroup))}</div></div></div>
      <div class="dactions"><button class="btn sm primary" id="tEdit">${icon('edit')} Editar</button><button class="btn sm" id="tClose">${icon('x')} Fechar guia</button></div>
      <div class="card">${rows}</div>
      ${notes ? `<div class="sect">Notas</div><div class="card"><div class="notes">${esc(notes)}</div></div>` : ''}
      <div class="times">Criada em ${fmtDate(e.times.creationTime)} · Alterada em ${fmtDate(e.times.lastModTime)}<br>O que você salva aqui vai direto para o cofre (o mesmo arquivo da guia principal). Esta guia fecha sozinha quando o cofre é bloqueado.</div></div>`;
    d.querySelectorAll('[data-cp]').forEach(b => b.onclick = () => {
      w.navigator.clipboard.writeText(fld(e, b.dataset.cp)).then(() => tt(`Copiado: ${label[b.dataset.cp] || b.dataset.cp}${S.clip ? ` · apaga em ${S.clip} s` : ''}`, 'copy'));
      if (S.clip) setTimeout(() => { try { w.navigator.clipboard.writeText(''); } catch {} }, S.clip * 1000);
    });
    d.querySelectorAll('[data-eye]').forEach(b => b.onclick = () => { const v = d.querySelector(`[data-v="${CSS.escape(b.dataset.eye)}"]`); const hid = !!v.querySelector('.masked'); v.innerHTML = hid ? pwHtml(fld(e, b.dataset.eye)) : '<span class="masked">••••••••</span>'; b.innerHTML = icon(hid ? 'eyeOff' : 'eye'); });
    d.querySelectorAll('[data-site]').forEach(b => b.onclick = (ev) => { ev.preventDefault(); let u = fld(e, 'URL').trim(); if (!/^[a-z]+:\/\//i.test(u)) u = 'https://' + u; w.open(u, '_blank', 'noopener'); });
    $t('#tClose').onclick = () => w.close();
    $t('#tEdit').onclick = () => { td = makeDraft(e); reveal = false; mode = 'edit'; edit(); };
  }
  function edit() {
    const x = td;
    const opts = allGroups().filter(g => g.g !== binGroup() && !inBin(g.g)).map(g => `<option value="${g.g.uuid.id}" ${g.g === x.group ? 'selected' : ''}>${'   '.repeat(g.depth)}${esc(g.g.name)}</option>`).join('');
    root.innerHTML = `<div class="dwrap" style="max-width:820px">${head()}
      <div class="dhead">${entryAvatar(e)}<div><h1>Editar entrada</h1><div class="path">${esc(groupPath(e.parentGroup))}</div></div></div>
      <div class="field"><label>Título</label><div class="input"><input id="fT" value="${esc(x.Title)}"></div></div>
      <div class="field"><label>Usuário</label><div class="input"><input id="fU" value="${esc(x.UserName)}" spellcheck="false"></div></div>
      <div class="field"><label>Senha</label><div class="input"><input id="fP" class="mono" type="${reveal ? 'text' : 'password'}" value="${esc(x.Password)}" spellcheck="false"><button class="ibtn" id="fEye" title="Mostrar">${icon(reveal ? 'eyeOff' : 'eye')}</button><button class="ibtn on" id="fGen" title="Gerar senha nova">${icon('dice')}</button></div></div>
      <div class="field"><label>Endereço (URL)</label><div class="input"><input id="fL" value="${esc(x.URL)}" spellcheck="false"></div></div>
      <div class="field"><label>Pasta</label><div class="input"><select id="fG">${opts}</select></div></div>
      <div class="field"><label>Notas</label><div class="input"><textarea id="fN">${esc(x.Notes)}</textarea></div></div>
      <div class="field"><label>Código 2FA (opcional)</label><div class="input"><input id="fO" class="mono" value="${esc(x.otp)}" spellcheck="false"></div></div>
      <div class="field"><label>Etiquetas (separadas por vírgula)</label><div class="input"><input id="fTg" value="${esc(x.tags)}"></div></div>
      <div class="field"><label>Campos extras</label><div id="cfs"></div><button class="btn sm ghost" id="addCf" style="align-self:flex-start">${icon('plus')} Adicionar campo</button></div>
      <div class="formbar"><button class="btn ghost" id="fCancel">Cancelar</button><button class="btn primary" id="fSave">${icon('check')} Salvar</button></div></div>`;
    const bind = (id, k) => { $t(id).oninput = (ev) => { x[k] = ev.target.value; }; };
    bind('#fT', 'Title'); bind('#fU', 'UserName'); bind('#fP', 'Password'); bind('#fL', 'URL'); bind('#fN', 'Notes'); bind('#fO', 'otp'); bind('#fTg', 'tags');
    $t('#fG').onchange = (ev) => { x.group = findGroup(ev.target.value); };
    $t('#fEye').onclick = () => { reveal = !reveal; $t('#fP').type = reveal ? 'text' : 'password'; $t('#fEye').innerHTML = icon(reveal ? 'eyeOff' : 'eye'); };
    $t('#fGen').onclick = () => { x.Password = genPassword(S.gen); $t('#fP').value = x.Password; reveal = true; $t('#fP').type = 'text'; tt('Senha nova gerada', 'dice'); };
    const cf = () => {
      $t('#cfs').innerHTML = x.custom.map((c, i) => `<div class="cfrow"><div class="input"><input data-ck="${i}" value="${esc(c.k)}" placeholder="Nome"></div><div class="input"><input data-cv="${i}" value="${esc(c.v)}" placeholder="Valor" type="${c.p ? 'password' : 'text'}"></div><button class="ibtn ${c.p ? 'on' : ''}" data-cp2="${i}" title="Protegido">${icon('lock')}</button><button class="ibtn" data-cx="${i}" title="Remover">${icon('x')}</button></div>`).join('');
      d.querySelectorAll('[data-ck]').forEach(i => i.oninput = () => { x.custom[+i.dataset.ck].k = i.value; });
      d.querySelectorAll('[data-cv]').forEach(i => i.oninput = () => { x.custom[+i.dataset.cv].v = i.value; });
      d.querySelectorAll('[data-cp2]').forEach(b => b.onclick = () => { const c = x.custom[+b.dataset.cp2]; c.p = !c.p; cf(); });
      d.querySelectorAll('[data-cx]').forEach(b => b.onclick = () => { x.custom.splice(+b.dataset.cx, 1); cf(); });
    };
    cf(); $t('#addCf').onclick = () => { x.custom.push({ k: '', v: '', p: false }); cf(); };
    $t('#fCancel').onclick = () => { mode = 'view'; view(); };
    $t('#fSave').onclick = () => {
      if (!db) return tt('O cofre está bloqueado', 'lock');
      const r = applyDraft(x); if (r.err) return tt(r.err, 'info');
      if (V.entry === e && V.editing) V.editing = false;
      touch(); rerender(); mode = 'view'; view(); tt('Salvo no cofre');
    };
  }
  // atualiza a guia quando você volta para ela (ex.: mudou algo na guia principal)
  w.addEventListener('focus', () => { if (mode === 'view') view(); });
  tabRefreshers.add(() => { if (w.closed) return; const st = d.getElementById('tStatus'); if (st) { st.className = 'status ' + saveState; st.querySelector('.stx').textContent = { ok: 'Salvo', busy: 'Salvando…', err: 'Erro ao salvar', dirty: 'Alterado' }[saveState]; } });
  view();
}
const tabRefreshers = new Set();

// menu do botão direito numa entrada
function entryMenu(e, x, y, extra = []) {
  const url = fld(e, 'URL');
  popMenu([
    ...extra,
    ...(!isAndroid ? [['tab', 'Abrir em nova guia', () => openEntryTab(e)]] : []),
    ['eye', 'Ver em janela', () => entryPopup(e, () => { document.querySelectorAll('.cfg').forEach(c => c.remove()); openInVault(e); })],
    ...(url ? [['link', 'Abrir o site (endereço)', () => openSite(url)]] : []),
    ['copy', 'Copiar usuário', () => copy(fld(e, 'UserName'), 'Usuário')],
    ['key', 'Copiar senha', () => copy(fld(e, 'Password'), 'Senha')],
  ], x, y);
}

// ---------- mesclar entradas repetidas em uma só ----------
const MF = [['Title', 'Título'], ['UserName', 'Usuário'], ['Password', 'Senha'], ['URL', 'Endereço']];
function uniq(arr) { const out = []; for (const v of arr) if (v && !out.includes(v)) out.push(v); return out; }
function mergeEntries(a, target, choice, notesMode, keepPw) {
  const others = a.filter(x => x !== target);
  const oldPws = a.map(x => [fld(x, 'Password'), x.times.lastModTime]);
  target.pushHistory();
  for (const [k] of MF) if (choice[k] !== undefined) target.fields.set(k, k === 'Password' ? PV.fromString(choice[k]) : choice[k]);
  const notes = uniq(a.map(x => fld(x, 'Notes').trim()));
  target.fields.set('Notes', notesMode === 'join' ? notes.join('\n\n— — —\n\n') : (notesMode || fld(target, 'Notes')));
  const finalPw = fld(target, 'Password');
  const freeName = (base) => { let n = base, i = 2; while (target.fields.has(n)) n = `${base} (${i++})`; return n; };
  for (const o of others) {
    for (const [k, v] of o.fields) {
      if (STD.includes(k)) continue;
      if (!target.fields.has(k)) { target.fields.set(k, v instanceof PV ? PV.fromString(v.getText()) : v); continue; }
      if (txt(target.fields.get(k)) !== txt(v)) target.fields.set(freeName(k), v instanceof PV ? PV.fromString(v.getText()) : v);
    }
    for (const [n, b] of o.binaries || []) { let nn = n, i = 2; while (target.binaries.has(nn)) nn = n.replace(/(\.[^.]*)?$/, ` (${i++})$1`); target.binaries.set(nn, b); }
    target.tags = uniq([...(target.tags || []), ...(o.tags || [])]);
  }
  if (keepPw) for (const [op, t] of oldPws)
    if (op && op !== finalPw && ![...target.fields.values()].some(v => txt(v) === op))
      target.fields.set(freeName(`Senha antiga (${new Date(t).toLocaleDateString('pt-BR')})`), PV.fromString(op));
  target.times.update();
  others.forEach(o => db.remove(o));
}
function autoChoice(a, target) {
  const c = {};
  for (const [k] of MF) { const v = fld(target, k) || uniq(a.map(x => fld(x, k)))[0]; if (v) c[k] = v; }
  return c;
}
async function mergeDialog(a) {
  let target = a[0]; let choice = autoChoice(a, target);
  const notes = uniq(a.map(x => fld(x, 'Notes').trim()));
  let notesMode = notes.length > 1 ? 'join' : notes[0] || '';
  const pws = uniq(a.map(x => fld(x, 'Password')));
  let keepPw = pws.length > 1;
  const extraFields = uniq(a.flatMap(x => [...x.fields.keys()].filter(k => !STD.includes(k))));
  const att = a.reduce((n, x) => n + (x.binaries ? x.binaries.size : 0), 0);
  const ok = await dialog({
    title: `Mesclar ${a.length} entradas em uma`,
    body: 'Escolha o que fica. As outras entradas vão para a Lixeira (dá para restaurar), e a versão anterior fica no histórico.',
    html: `<div id="mg"></div>`,
    buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Mesclar', cls: 'primary', value: true }],
    onOpen: (o) => {
      o.querySelector('.dialog').classList.add('wide');
      const draw = () => {
        const opt = (k, v, label, isPw) => `<label class="mopt"><input type="radio" name="m_${k}" value="${esc(v)}" ${choice[k] === v ? 'checked' : ''}><span class="${isPw ? 'pw' : ''}" ${isPw ? `data-pwv="${esc(v)}"` : ''}>${isPw ? '••••••••' : esc(v)}</span><span class="from">${esc(label)}</span></label>`;
        const src = (k, v) => a.filter(x => fld(x, k) === v).map(x => new Date(x.times.lastModTime).toLocaleDateString('pt-BR')).join(', ');
        let h = `<div class="sect" style="margin-top:0">Entrada principal (fica na pasta dela)</div>
          ${a.map((x, i) => `<label class="mopt"><input type="radio" name="m_target" value="${i}" ${x === target ? 'checked' : ''}><span><b>${esc(fld(x, 'Title'))}</b></span><span class="from">${esc(groupPath(x.parentGroup))} · ${fmtDate(x.times.lastModTime)}</span></label>`).join('')}`;
        for (const [k, l] of MF) {
          const vals = uniq(a.map(x => fld(x, k)));
          if (vals.length > 1) h += `<div class="sect">${l} — escolha um${k === 'Password' ? ` <button class="btn sm ghost" id="mEye" type="button">${icon('eye')} mostrar</button>` : ''}</div>${vals.map(v => opt(k, v, 'de ' + src(k, v), k === 'Password')).join('')}`;
        }
        if (notes.length > 1) h += `<div class="sect">Notas</div><label class="mopt"><input type="radio" name="m_notes" value="join" ${notesMode === 'join' ? 'checked' : ''}><span><b>Juntar todas</b></span><span class="from">${notes.length} notas diferentes</span></label>${notes.map((n, i) => `<label class="mopt"><input type="radio" name="m_notes" value="${i}" ${notesMode === n ? 'checked' : ''}><span>${esc(n.length > 90 ? n.slice(0, 90) + '…' : n)}</span></label>`).join('')}`;
        if (pws.length > 1) h += `<label class="check" style="margin-top:12px"><input type="checkbox" id="mKeep" ${keepPw ? 'checked' : ''}> Guardar as outras senhas como campos extras protegidos ("Senha antiga")</label>`;
        const tags = uniq(a.flatMap(x => x.tags || []));
        h += `<div class="msum">${extraFields.length ? `• Campos extras juntados: ${extraFields.map(esc).join(', ')}<br>` : ''}${att ? `• Anexos juntados: ${att}<br>` : ''}${tags.length ? `• Etiquetas: ${tags.map(esc).join(', ')}<br>` : ''}• Ficam: 1 entrada · vão para a Lixeira: ${a.length - 1}</div>`;
        $('#mg', o).innerHTML = h;
        o.querySelectorAll('[name=m_target]').forEach(r => r.onchange = () => { target = a[+r.value]; choice = autoChoice(a, target); draw(); });
        for (const [k] of MF) o.querySelectorAll(`[name=m_${k}]`).forEach(r => r.onchange = () => { choice[k] = r.value; });
        o.querySelectorAll('[name=m_notes]').forEach(r => r.onchange = () => { notesMode = r.value === 'join' ? 'join' : notes[+r.value]; });
        $('#mKeep', o) && ($('#mKeep', o).onchange = (ev) => { keepPw = ev.target.checked; });
        $('#mEye', o) && ($('#mEye', o).onclick = () => o.querySelectorAll('[data-pwv]').forEach(s => { s.innerHTML = s.innerHTML.includes('•') ? pwHtml(s.dataset.pwv) : '••••••••'; }));
      };
      draw();
    },
  });
  if (!ok) return false;
  mergeEntries(a, target, choice, notesMode, keepPw); touch();
  toast('Entradas mescladas', 'merge'); return true;
}

// ---------- duplicados ----------
function hostOf(u) {
  u = (u || '').trim(); if (!u) return '';
  try { return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? u : 'https://' + u).host.replace(/^www\./, '').toLowerCase(); } catch { return norm(u); }
}
const DUP_MODES = {
  site: { label: 'Mesmo site + usuário', key: e => { const s = hostOf(fld(e, 'URL')) || norm(fld(e, 'Title')).trim(); return s ? s + ' · ' + norm(fld(e, 'UserName')).trim() : ''; } },
  title: { label: 'Mesmo título + usuário', key: e => { const t = norm(fld(e, 'Title')).trim(); return t ? t + ' · ' + norm(fld(e, 'UserName')).trim() : ''; } },
  exact: { label: 'Idênticas (usuário + senha + site)', key: e => { const p = fld(e, 'Password'); return p ? [hostOf(fld(e, 'URL')) || norm(fld(e, 'Title')), norm(fld(e, 'UserName')), p].join('\u0001') : ''; } },
  pass: { label: 'Mesma senha (reuso)', key: e => fld(e, 'Password') },
};
function findDups(mode, scope) {
  const m = new Map();
  for (const e of (scope && scope.parentGroup !== undefined && findGroup(scope.uuid.id) ? scope : db.getDefaultGroup()).allEntries()) {
    if (inBin(e)) continue; const k = DUP_MODES[mode].key(e); if (!k) continue;
    if (!m.has(k)) m.set(k, []); m.get(k).push(e);
  }
  return [...m.values()].filter(a => a.length > 1).map(a => a.sort((x, y) => y.times.lastModTime - x.times.lastModTime)).sort((a, b) => b.length - a.length || fld(a[0], 'Title').localeCompare(fld(b[0], 'Title'), 'pt-BR'));
}
function openDuplicates(mode = 'site', scope = (V.group && V.group !== binGroup() && V.group !== db.getDefaultGroup() ? V.group : null)) {
  document.querySelectorAll('.cfg').forEach(c => c.remove());
  const c = document.createElement('div'); c.className = 'cfg';
  const sel = new Set();
  c.innerHTML = `<div class="cfg-head">${icon('dup')}<h2>Duplicados</h2><button class="btn sm" id="dClose">Fechar ${icon('x')}</button></div>
    <div class="dupscope">${icon('folder')}<span>Procurar em:</span><select id="dScope"><option value="">Todo o cofre</option>${allGroups().filter(x => x.g !== binGroup() && !inBin(x.g) && x.g !== db.getDefaultGroup()).map(x => `<option value="${x.g.uuid.id}" ${scope === x.g ? 'selected' : ''}>${'\u00A0\u00A0\u00A0'.repeat(x.depth - 1)}${esc(x.g.name)}</option>`).join('')}</select><span class="d">(inclui as subpastas)</span></div>
    <div class="tabs">${Object.entries(DUP_MODES).map(([k, v]) => `<button class="tab ${k === mode ? 'on' : ''}" data-m="${k}">${v.label}</button>`).join('')}</div>
    <div class="cfg-body"><div class="pg" id="dpg"></div></div>
    <div class="dupbar"><span id="dCount">Nenhuma marcada</span><span style="flex:1"></span><button class="btn sm" id="dupMove">${icon('move')} Mover marcadas</button><button class="btn sm danger" id="dupDel">${icon('trash')} Excluir marcadas</button></div>`;
  document.body.appendChild(c);
  const close = () => { c.remove(); popBack(close); rerender(); };
  pushBack(close); $('#dClose', c).onclick = close;
  $('#dScope', c).onchange = (ev) => { scope = findGroup(ev.target.value); sel.clear(); draw(); };
  c.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mode = b.dataset.m; sel.clear(); c.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t === b)); draw(); });
  const upd = () => { $('#dCount', c).textContent = sel.size ? `${sel.size} marcada(s)` : 'Nenhuma marcada'; };
  function draw() {
    const groups = findDups(mode, scope); const pg = $('#dpg', c);
    const extra = groups.reduce((s, a) => s + a.length - 1, 0);
    if (!groups.length) { pg.innerHTML = `<div class="empty">${icon('check')}Nenhum duplicado encontrado neste critério${scope ? ` dentro de "${esc(scope.name)}"` : ''}.</div>`; upd(); return; }
    pg.innerHTML = `<div class="dupsum"><div><b>${groups.length}</b> grupo(s) · <b>${extra}</b> entrada(s) a mais${scope ? ` em <b>${esc(scope.name)}</b>` : ''}</div>
      ${mode !== 'pass' ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm primary" id="dMergeAll">${icon('merge')} Mesclar todos os grupos</button><button class="btn sm" id="dKeepAll">${icon('check')} Manter a mais recente de cada grupo</button></div>` : `<div class="d" style="color:var(--muted);font-size:14px">Senhas repetidas em lugares diferentes são um risco: se uma vazar, as outras também ficam expostas. Vale trocar.</div>`}</div>`
      + groups.map((a, gi) => `<div class="card dupg"><div class="duph"><div class="grow"><b>${esc(fld(a[0], 'Title') || '(sem título)')}</b> <span class="cnt">${a.length}×</span><div class="d">${esc(mode === 'pass' ? 'mesma senha' : (fld(a[0], 'UserName') || 'sem usuário') + (hostOf(fld(a[0], 'URL')) ? ' · ' + hostOf(fld(a[0], 'URL')) : ''))}</div></div>
        ${mode !== 'pass' ? `<button class="btn sm primary" data-merge="${gi}">${icon('merge')} Mesclar em uma</button><button class="btn sm" data-keep="${gi}">Manter a mais recente</button>` : ''}</div>
        ${a.map((e, ei) => `<label class="duprow" data-row="${gi}:${ei}" title="Botão direito: mais opções"><input type="checkbox" data-gi="${gi}" data-ei="${ei}" ${sel.has(e) ? 'checked' : ''}>${entryAvatar(e)}<div class="grow"><div class="t">${esc(fld(e, 'Title') || '(sem título)')}${ei === 0 ? ' <span class="tag">mais recente</span>' : ''}</div>
          <div class="d">${esc(fld(e, 'UserName') || '—')} · ${esc(groupPath(e.parentGroup))} · alterada ${fmtDate(e.times.lastModTime)}${fld(e, 'Password') !== fld(a[0], 'Password') ? ' · <b style="color:var(--danger)">senha diferente</b>' : ''}</div></div>
          <button class="ibtn" data-view="${gi}:${ei}" title="Ver em janela">${icon('eye')}</button><button class="ibtn" data-open="${gi}:${ei}" title="Abrir no cofre">${icon('chevron')}</button></label>`).join('')}</div>`).join('');
    pg.querySelectorAll('[data-gi]').forEach(cb => cb.onchange = () => { const e = groups[+cb.dataset.gi][+cb.dataset.ei]; cb.checked ? sel.add(e) : sel.delete(e); upd(); });
    pg.querySelectorAll('[data-open]').forEach(b => b.onclick = (ev) => { ev.preventDefault(); const [gi, ei] = b.dataset.open.split(':').map(Number); const e = groups[gi][ei]; close(); openInVault(e); });
    const at = (s) => { const [gi, ei] = s.split(':').map(Number); return groups[gi][ei]; };
    pg.querySelectorAll('[data-view]').forEach(b => b.onclick = (ev) => { ev.preventDefault(); const e = at(b.dataset.view); entryPopup(e, () => { close(); openInVault(e); }); });
    pg.querySelectorAll('[data-row]').forEach(r => r.oncontextmenu = (ev) => { ev.preventDefault(); const e = at(r.dataset.row); entryMenu(e, ev.clientX, ev.clientY, [['chevron', 'Abrir no cofre', () => { close(); openInVault(e); }]]); });
    pg.querySelectorAll('[data-merge]').forEach(b => b.onclick = async () => { const a = groups[+b.dataset.merge]; if (await mergeDialog(a)) { a.forEach(e => sel.delete(e)); draw(); } });
    $('#dMergeAll', pg) && ($('#dMergeAll', pg).onclick = async () => {
      if (!await confirmBox(`Mesclar os ${groups.length} grupos?`, 'Em cada grupo fica a entrada mais recente, completada com o que faltar nas outras: notas juntadas, campos extras e anexos somados, e as senhas diferentes guardadas como "Senha antiga". As demais vão para a Lixeira e a versão anterior fica no histórico.', 'Mesclar todos')) return;
      groups.forEach(a => mergeEntries(a, a[0], autoChoice(a, a[0]), 'join', true)); sel.clear(); touch(); draw(); toast(`${groups.length} grupo(s) mesclado(s)`, 'merge');
    });
    pg.querySelectorAll('[data-keep]').forEach(b => b.onclick = async () => {
      const a = groups[+b.dataset.keep]; const rest = a.slice(1);
      if (!await confirmBox('Manter só a mais recente?', `${rest.length} entrada(s) deste grupo vão para a Lixeira. Dá para restaurar depois.`, 'Confirmar', true)) return;
      rest.forEach(e => { sel.delete(e); db.remove(e); }); touch(); draw(); toast(`${rest.length} na Lixeira`, 'trash');
    });
    $('#dKeepAll', pg) && ($('#dKeepAll', pg).onclick = async () => {
      if (!await confirmBox('Limpar todos os grupos?', `Fica a entrada mais recente de cada grupo; ${extra} entrada(s) vão para a Lixeira. Confira antes: entradas com "senha diferente" também serão removidas.`, 'Limpar tudo', true)) return;
      groups.forEach(a => a.slice(1).forEach(e => db.remove(e))); sel.clear(); touch(); draw(); toast(`${extra} na Lixeira`, 'trash');
    });
    upd();
  }
  $('#dupDel', c).onclick = async () => { if (!sel.size) return toast('Marque as entradas primeiro', 'info'); if (!await confirmBox(`Excluir ${sel.size} entrada(s)?`, 'Elas vão para a Lixeira.', 'Excluir', true)) return; sel.forEach(e => db.remove(e)); const n = sel.size; sel.clear(); touch(); draw(); toast(`${n} na Lixeira`, 'trash'); };
  $('#dupMove', c).onclick = async () => { if (!sel.size) return toast('Marque as entradas primeiro', 'info'); const g = await pickGroup('Mover marcadas para'); if (!g) return; sel.forEach(e => db.move(e, g)); const n = sel.size; sel.clear(); touch(); draw(); toast(`${n} movida(s) para ${g.name}`, 'move'); };
  draw();
}

// ---------- TOTP ----------
function otpConf(e) {
  const v = fld(e, 'otp');
  if (v) {
    try { const u = new URL(v); const p = u.searchParams; if (p.get('secret')) return { secret: p.get('secret'), digits: +(p.get('digits') || 6), period: +(p.get('period') || 30), algo: (p.get('algorithm') || 'SHA1').toUpperCase() }; }
    catch { if (/^[A-Z2-7=\s]+$/i.test(v)) return { secret: v, digits: 6, period: 30, algo: 'SHA1' }; }
  }
  const s = fld(e, 'TimeOtp-Secret-Base32');
  if (s) return { secret: s, digits: +(fld(e, 'TimeOtp-Length') || 6), period: +(fld(e, 'TimeOtp-Period') || 30), algo: (fld(e, 'TimeOtp-Algorithm') || 'SHA1').replace(/HMAC-?/i, '').replace('-', '').toUpperCase() };
  return null;
}
function b32(s) {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; s = s.replace(/[\s=]/g, '').toUpperCase();
  let bits = 0, val = 0; const out = [];
  for (const c of s) { const i = A.indexOf(c); if (i < 0) continue; val = (val << 5) | i; bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return new Uint8Array(out);
}
async function totp(c) {
  const ctr = Math.floor(Date.now() / 1000 / c.period); const msg = new Uint8Array(8);
  let x = ctr; for (let i = 7; i >= 0; i--) { msg[i] = x & 255; x = Math.floor(x / 256); }
  const hash = { SHA1: 'SHA-1', SHA256: 'SHA-256', SHA512: 'SHA-512' }[c.algo] || 'SHA-1';
  const k = await crypto.subtle.importKey('raw', b32(c.secret), { name: 'HMAC', hash }, false, ['sign']);
  const h = new Uint8Array(await crypto.subtle.sign('HMAC', k, msg)); const o = h[h.length - 1] & 15;
  const n = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(n % 10 ** c.digits).padStart(c.digits, '0');
}
let otpTimer = null;

// ---------- detalhe ----------
const STD = ['Title', 'UserName', 'Password', 'URL', 'Notes'];
const HIDE = ['otp', 'TimeOtp-Secret-Base32', 'TimeOtp-Length', 'TimeOtp-Period', 'TimeOtp-Algorithm', 'KeeOtp'];
function renderDetail() {
  const el = $('#detail'); if (!el || !db) return; clearInterval(otpTimer);
  if (V.editing) return renderEdit();
  if (V.sel.size > 1 && !V.selMode) return renderBulk();
  const e = V.entry;
  if (!e || !e.parentGroup) { V.entry = null; el.innerHTML = `<div class="dempty">${logoHtml()}${wordmark()}<div>Escolha uma entrada para ver os detalhes.</div></div>`; return; }
  const title = fld(e, 'Title'), user = fld(e, 'UserName'), pw = fld(e, 'Password'), url = fld(e, 'URL'), notes = fld(e, 'Notes');
  const custom = [...e.fields.keys()].filter(k => !STD.includes(k) && !HIDE.includes(k));
  const otp = otpConf(e); const isB = inBin(e);
  const row = (lbl, valHtml, acts) => `<div class="row"><div class="grow"><div class="lbl">${esc(lbl)}</div><div class="val">${valHtml}</div></div>${acts}</div>`;
  const cbtn = (k, t = 'Copiar') => `<button class="ibtn" data-copy="${esc(k)}" title="${t}">${icon('copy')}</button>`;
  el.innerHTML = `<div class="dwrap">
    <button class="btn ghost sm show-m" id="dBack" style="margin:-6px 0 10px -8px">${icon('back')} Voltar</button>
    <div class="dhead">${entryAvatar(e)}<div style="min-width:0"><h1>${esc(title || '(sem título)')}</h1><div class="path">${icon('folder', 'ic-inline')}${esc(groupPath(e.parentGroup))}</div></div></div>
    <div class="dactions">
      ${isB ? `<button class="btn sm" id="dRestore">${icon('back')} Restaurar</button><button class="btn sm danger" id="dDel">${icon('trash')} Apagar de vez</button>`
            : `<button class="btn sm primary" id="dEdit">${icon('edit')} Editar</button><button class="btn sm" id="dMove">${icon('move')} Mover</button><button class="btn sm" id="dDup" title="Cria outra entrada igual a esta, para aproveitar os dados (ex.: mesmo usuário em outro sistema)">${icon('copy')} Fazer cópia</button><button class="btn sm danger" id="dDel">${icon('trash')} Excluir</button>`}
    </div>
    <div class="card">
      ${row('Usuário', user ? esc(user) : '<span style="color:var(--faint)">—</span>', user ? cbtn('UserName') : '')}
      ${row('Senha', pw ? (V.reveal ? pwHtml(pw) : `<span class="masked">${'•'.repeat(Math.min(pw.length, 16))}</span>`) : '<span style="color:var(--faint)">—</span>',
        pw ? `<button class="ibtn" id="rev" title="${V.reveal ? 'Ocultar' : 'Mostrar'}">${icon(V.reveal ? 'eyeOff' : 'eye')}</button>${cbtn('Password')}` : '')}
      ${otp ? row('Código 2FA (TOTP)', `<span class="totp" id="otp">······</span>`, `<svg class="ring" viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" stroke="var(--line2)"/><circle id="otpr" cx="13" cy="13" r="10" stroke="var(--accent)" stroke-dasharray="62.8" stroke-dashoffset="0"/></svg><button class="ibtn" id="cotp" title="Copiar">${icon('copy')}</button>`) : ''}
      ${url ? row('Endereço', `<a href="#" id="ourl">${esc(url)}</a>`, `<button class="ibtn" id="ourl2" title="Abrir">${icon('link')}</button>${cbtn('URL')}`) : ''}
    </div>
    ${custom.length ? `<div class="sect">Campos extras</div><div class="card">${custom.map(k => {
      const v = e.fields.get(k); const prot = v instanceof PV; const s = txt(v);
      return row(k, prot ? `<span class="masked" data-pf="${esc(k)}">••••••••</span>` : esc(s), `${prot ? `<button class="ibtn" data-rv="${esc(k)}" title="Mostrar">${icon('eye')}</button>` : ''}${cbtn(k)}`);
    }).join('')}</div>` : ''}
    ${notes ? `<div class="sect">Notas</div><div class="card"><div class="notes">${esc(notes)}</div></div>` : ''}
    ${Object.keys(e.binaries ? Object.fromEntries(e.binaries) : {}).length ? `<div class="sect">Anexos</div><div class="card">${[...e.binaries.keys()].map(n => row('Arquivo', esc(n), `<button class="ibtn" data-att="${esc(n)}" title="Baixar">${icon('download')}</button>`)).join('')}</div>` : ''}
    ${(e.tags || []).length ? `<div class="sect">Etiquetas</div><div class="chips">${e.tags.map(t => `<span class="chip">${esc(t)}</span>`).join('')}</div>` : ''}
    <div class="sect">Informações</div>
    <div class="times">Criada em ${fmtDate(e.times.creationTime)}<br>Alterada em ${fmtDate(e.times.lastModTime)}${e.history && e.history.length ? `<br>${e.history.length} versão(ões) anterior(es) guardada(s) no histórico` : ''}</div>
  </div>`;
  $('#dBack') && ($('#dBack').onclick = () => setPane('list'));
  el.querySelectorAll('[data-copy]').forEach(b => b.onclick = () => { const k = b.dataset.copy; copy(fld(e, k), { UserName: 'Usuário', Password: 'Senha', URL: 'Endereço' }[k] || k); });
  el.querySelectorAll('[data-rv]').forEach(b => b.onclick = () => { const s = el.querySelector(`[data-pf="${CSS.escape(b.dataset.rv)}"]`); const on = s.classList.toggle('masked'); s.innerHTML = on ? '••••••••' : pwHtml(fld(e, b.dataset.rv)); b.innerHTML = icon(on ? 'eye' : 'eyeOff'); });
  el.querySelectorAll('[data-att]').forEach(b => b.onclick = async () => {
    const bin = e.binaries.get(b.dataset.att); let data = bin && bin.value !== undefined ? bin.value : bin;
    if (data instanceof PV) data = data.getBinary(); await platform.saveAs(b.dataset.att, new Uint8Array(data)); toast('Anexo salvo', 'download');
  });
  $('#rev') && ($('#rev').onclick = () => { V.reveal = !V.reveal; renderDetail(); });
  const openU = (ev) => { ev && ev.preventDefault(); let u = url; if (!/^[a-z]+:\/\//i.test(u)) u = 'https://' + u; platform.openUrl(u); };
  $('#ourl') && ($('#ourl').onclick = openU); $('#ourl2') && ($('#ourl2').onclick = openU);
  if (otp) {
    let code = '';
    const tick = async () => {
      try { code = await totp(otp); const o = $('#otp'); if (!o) return clearInterval(otpTimer); o.textContent = code.replace(/(\d{3})(?=\d)/g, '$1 ');
        const left = otp.period - (Math.floor(Date.now() / 1000) % otp.period); $('#otpr').setAttribute('stroke-dashoffset', String(62.8 * (1 - left / otp.period))); }
      catch { const o = $('#otp'); if (o) o.textContent = 'inválido'; }
    };
    tick(); otpTimer = setInterval(tick, 1000); $('#cotp').onclick = () => copy(code, 'Código');
  }
  if (isB) {
    $('#dRestore').onclick = () => { db.move(e, db.getDefaultGroup()); touch(); renderGroups(); renderList(); renderDetail(); toast('Entrada restaurada'); };
    $('#dDel').onclick = async () => { if (!await confirmBox('Apagar de vez?', 'Esta entrada será apagada definitivamente.', 'Apagar', true)) return; db.move(e, null); V.entry = null; touch(); renderGroups(); renderList(); renderDetail(); setPane('list'); };
    return;
  }
  $('#dEdit').onclick = () => startEdit(e);
  $('#dDel').onclick = async () => { if (!await confirmBox('Excluir entrada?', `"${title}" vai para a Lixeira.`, 'Excluir', true)) return; db.remove(e); V.entry = null; touch(); renderGroups(); renderList(); renderDetail(); setPane('list'); toast('Movida para a Lixeira', 'trash'); };
  $('#dDup').onclick = () => {
    const n = db.createEntry(e.parentGroup); n.copyFrom(e); n.uuid = kdbxweb.KdbxUuid.random(); n.history = []; n.fields.set('Title', title + ' (cópia)'); n.times.update();
    V.entry = n; touch(); renderList(); renderDetail(); toast('Entrada duplicada');
  };
  $('#dMove').onclick = async () => {
    const opts = allGroups().filter(x => x.g !== binGroup() && !inBin(x.g)).map(x => `<option value="${x.g.uuid.id}" ${x.g === e.parentGroup ? 'selected' : ''}>${'\u00A0\u00A0'.repeat(x.depth)}${esc(x.g.name)}</option>`).join('');
    const id = await dialog({ title: 'Mover para', html: `<div class="input"><select id="mg">${opts}</select></div>`, buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Mover', cls: 'primary', value: o => $('#mg', o).value }] });
    if (!id) return; const g = allGroups().map(x => x.g).find(g => g.uuid.id === id); if (g && g !== e.parentGroup) { db.move(e, g); touch(); renderGroups(); renderList(); renderDetail(); toast('Movida para ' + g.name, 'move'); }
  };
}

// ---------- edição ----------
let draft = null;
function startEdit(e) {
  const bin = binGroup();
  const g = e ? e.parentGroup : (V.group && V.group !== bin ? V.group : db.getDefaultGroup());
  draft = {
    entry: e, group: g,
    Title: e ? fld(e, 'Title') : '', UserName: e ? fld(e, 'UserName') : '', Password: e ? fld(e, 'Password') : genPassword(S.gen),
    URL: e ? fld(e, 'URL') : '', Notes: e ? fld(e, 'Notes') : '', otp: e ? fld(e, 'otp') : '', tags: e ? (e.tags || []).join(', ') : '',
    custom: e ? [...e.fields.keys()].filter(k => !STD.includes(k) && k !== 'otp').map(k => ({ k, v: fld(e, k), p: e.fields.get(k) instanceof PV })) : [],
  };
  V.editing = true; V.reveal = !e; renderDetail();
  if (V.pane !== 'detail') setPane('detail');
}
function renderEdit() {
  const el = $('#detail'); const d = draft;
  const opts = allGroups().filter(x => x.g !== binGroup() && !inBin(x.g)).map(x => `<option value="${x.g.uuid.id}" ${x.g === d.group ? 'selected' : ''}>${'\u00A0\u00A0\u00A0'.repeat(x.depth)}${esc(x.g.name)}</option>`).join('');
  el.innerHTML = `<div class="dwrap">
    <div class="dhead">${avatar(d.Title || '+')}<div><h1>${d.entry ? 'Editar entrada' : 'Nova entrada'}</h1><div class="path">Tudo é gravado no seu arquivo .kdbx</div></div></div>
    <div class="field"><label>Título</label><div class="input"><input id="fT" value="${esc(d.Title)}" placeholder="Ex.: Gmail, Banco, SEI…"></div></div>
    <div class="field"><label>Usuário</label><div class="input"><input id="fU" value="${esc(d.UserName)}" autocomplete="off" spellcheck="false"></div></div>
    <div class="field"><label>Senha</label><div class="input"><input id="fP" class="mono" type="${V.reveal ? 'text' : 'password'}" value="${esc(d.Password)}" autocomplete="new-password" spellcheck="false">
      <button class="ibtn" id="fEye" title="Mostrar">${icon(V.reveal ? 'eyeOff' : 'eye')}</button><button class="ibtn on" id="fGen" title="Gerar senha">${icon('dice')}</button></div>
      <div class="strength"><i id="sBar"></i></div><div class="slabel" id="sLbl"></div></div>
    <div class="field"><label>Endereço (URL)</label><div class="input"><input id="fL" value="${esc(d.URL)}" inputmode="url" spellcheck="false" placeholder="https://"></div></div>
    <div class="field"><label>Pasta</label><div class="input"><select id="fG">${opts}</select></div></div>
    <div class="field"><label>Notas</label><div class="input"><textarea id="fN">${esc(d.Notes)}</textarea></div></div>
    <div class="field"><label>Código 2FA (chave TOTP ou link otpauth://) — opcional</label><div class="input"><input id="fO" class="mono" value="${esc(d.otp)}" spellcheck="false"></div></div>
    <div class="field"><label>Etiquetas (separadas por vírgula)</label><div class="input"><input id="fTg" value="${esc(d.tags)}"></div></div>
    <div class="field"><label>Campos extras</label><div id="cfs"></div><button class="btn sm ghost" id="addCf" style="align-self:flex-start">${icon('plus')} Adicionar campo</button></div>
    <div class="formbar"><button class="btn ghost" id="fCancel">Cancelar</button><button class="btn primary" id="fSave">${icon('check')} Salvar</button></div>
  </div>`;
  const bind = (id, k) => { $(id).oninput = (ev) => { d[k] = ev.target.value; if (k === 'Password') strength(); }; };
  bind('#fT', 'Title'); bind('#fU', 'UserName'); bind('#fP', 'Password'); bind('#fL', 'URL'); bind('#fN', 'Notes'); bind('#fO', 'otp'); bind('#fTg', 'tags');
  $('#fG').onchange = (ev) => { d.group = allGroups().map(x => x.g).find(g => g.uuid.id === ev.target.value); };
  $('#fEye').onclick = () => { V.reveal = !V.reveal; $('#fP').type = V.reveal ? 'text' : 'password'; $('#fEye').innerHTML = icon(V.reveal ? 'eyeOff' : 'eye'); };
  $('#fGen').onclick = async () => { const p = await openGenerator(true); if (p) { d.Password = p; $('#fP').value = p; V.reveal = true; $('#fP').type = 'text'; strength(); } };
  const renderCf = () => {
    $('#cfs').innerHTML = d.custom.map((c, i) => `<div class="cfrow"><div class="input"><input data-ck="${i}" value="${esc(c.k)}" placeholder="Nome"></div><div class="input"><input data-cv="${i}" value="${esc(c.v)}" placeholder="Valor" type="${c.p ? 'password' : 'text'}"></div>
      <button class="ibtn ${c.p ? 'on' : ''}" data-cp="${i}" title="Protegido">${icon('lock')}</button><button class="ibtn" data-cx="${i}" title="Remover">${icon('x')}</button></div>`).join('');
    $('#cfs').querySelectorAll('[data-ck]').forEach(x => x.oninput = () => { d.custom[+x.dataset.ck].k = x.value; });
    $('#cfs').querySelectorAll('[data-cv]').forEach(x => x.oninput = () => { d.custom[+x.dataset.cv].v = x.value; });
    $('#cfs').querySelectorAll('[data-cp]').forEach(x => x.onclick = () => { const c = d.custom[+x.dataset.cp]; c.p = !c.p; renderCf(); });
    $('#cfs').querySelectorAll('[data-cx]').forEach(x => x.onclick = () => { d.custom.splice(+x.dataset.cx, 1); renderCf(); });
  };
  renderCf();
  $('#addCf').onclick = () => { d.custom.push({ k: '', v: '', p: false }); renderCf(); $('#cfs').querySelector(`[data-ck="${d.custom.length - 1}"]`).focus(); };
  const strength = () => { const s = scorePw(d.Password); $('#sBar').style.width = s.pct + '%'; $('#sBar').style.background = s.color; $('#sLbl').textContent = d.Password ? `${s.label} · ~${s.bits} bits` : ''; };
  strength();
  $('#fCancel').onclick = () => { V.editing = false; renderDetail(); if (!d.entry) setPane('list'); };
  $('#fSave').onclick = () => commitEdit();
  if (!d.entry) setTimeout(() => { const a = document.activeElement; if ((!a || a === document.body || a.id === 'bAdd' || a.id === 'fab') && $('#fT')) $('#fT').focus(); }, 30);
}
function makeDraft(e) {
  return {
    entry: e, group: e.parentGroup,
    Title: fld(e, 'Title'), UserName: fld(e, 'UserName'), Password: fld(e, 'Password'), URL: fld(e, 'URL'), Notes: fld(e, 'Notes'), otp: fld(e, 'otp'), tags: (e.tags || []).join(', '),
    custom: [...e.fields.keys()].filter(k => !STD.includes(k) && k !== 'otp').map(k => ({ k, v: fld(e, k), p: e.fields.get(k) instanceof PV })),
  };
}
function applyDraft(d) {
  if (!d.Title.trim()) return { err: 'Dê um título à entrada' };
  const names = d.custom.map(c => c.k.trim()).filter(Boolean);
  if (names.some(n => STD.includes(n) || n === 'otp') || new Set(names).size !== names.length) return { err: 'Nomes de campos extras repetidos ou reservados' };
  let e = d.entry;
  if (e && !e.parentGroup) return { err: 'Esta entrada não existe mais' };
  if (e) e.pushHistory(); else e = db.createEntry(d.group);
  e.fields.set('Title', d.Title.trim()); e.fields.set('UserName', d.UserName); e.fields.set('Password', PV.fromString(d.Password));
  e.fields.set('URL', d.URL.trim()); e.fields.set('Notes', d.Notes);
  if (d.otp.trim()) e.fields.set('otp', d.otp.trim()); else e.fields.delete('otp');
  for (const k of [...e.fields.keys()]) if (!STD.includes(k) && k !== 'otp') e.fields.delete(k);
  d.custom.forEach(c => { const k = c.k.trim(); if (k) e.fields.set(k, c.p ? PV.fromString(c.v) : c.v); });
  e.tags = d.tags.split(',').map(s => s.trim()).filter(Boolean);
  e.times.update();
  if (d.entry && d.group && d.group !== e.parentGroup) db.move(e, d.group);
  return { e };
}
function commitEdit() {
  const r = applyDraft(draft);
  if (r.err) { toast(r.err, 'info'); if (/título/.test(r.err)) $('#fT').focus(); return; }
  V.entry = r.e; V.editing = false; V.reveal = false; draft = null;
  touch(); renderGroups(); renderList(); renderDetail(); toast('Entrada salva');
}

// ================= gerador de senhas =================
const SETS = { upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', lower: 'abcdefghijklmnopqrstuvwxyz', digits: '0123456789', symbols: '!@#$%&*()-_=+[]{};:,.?/' };
const AMB = /[Il1O0o|`'"]/g;
function rnd(n) { const a = new Uint32Array(1); const lim = Math.floor(0x100000000 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; }
function genPassword(o) {
  const sets = Object.keys(SETS).filter(k => o[k]).map(k => o.noAmb ? SETS[k].replace(AMB, '') : SETS[k]);
  if (!sets.length) return '';
  const all = sets.join(''); const out = sets.map(s => s[rnd(s.length)]);
  while (out.length < o.len) out.push(all[rnd(all.length)]);
  for (let i = out.length - 1; i > 0; i--) { const j = rnd(i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, o.len).join('');
}
function scorePw(p) {
  let pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^A-Za-z0-9]/.test(p)) pool += 30;
  let bits = Math.round(p.length * Math.log2(pool || 1)); if (/^(.)\1+$/.test(p)) bits = 4;
  const lv = bits < 40 ? ['Fraca', 'var(--danger)', 25] : bits < 64 ? ['Razoável', '#E5A54B', 50] : bits < 90 ? ['Forte', 'var(--ok)', 78] : ['Muito forte', 'var(--ok)', 100];
  return { bits, label: lv[0], color: lv[1], pct: lv[2] };
}
function openGenerator(pick = false) {
  const o = { ...S.gen }; let cur = genPassword(o);
  return dialog({
    title: 'Gerador de senhas',
    html: `<div class="genout" id="go"></div><div class="strength"><i id="gb"></i></div><div class="slabel" id="gl"></div>
      <div class="range"><span>Tamanho</span><input type="range" id="glen" min="6" max="64" value="${o.len}"><b id="glv">${o.len}</b></div>
      <div class="chips">${[['upper', 'A-Z'], ['lower', 'a-z'], ['digits', '0-9'], ['symbols', '!@#'], ['noAmb', 'Sem ambíguos (l, 1, O, 0)']].map(([k, l]) => `<button class="chip ${o[k] ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div>
      <button class="btn sm" id="gre">${icon('dice')} Gerar outra</button>`,
    buttons: pick ? [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Usar esta senha', cls: 'primary', value: () => { S.gen = o; saveS(); return cur; } }]
      : [{ label: 'Fechar', value: null, cls: 'ghost' }, { label: 'Copiar', cls: 'primary', value: () => { S.gen = o; saveS(); copy(cur, 'Senha'); return cur; } }],
    onOpen: (ov) => {
      const show = () => { $('#go', ov).innerHTML = pwHtml(cur); const s = scorePw(cur); $('#gb', ov).style.width = s.pct + '%'; $('#gb', ov).style.background = s.color; $('#gl', ov).textContent = `${s.label} · ~${s.bits} bits`; };
      const regen = () => { cur = genPassword(o); show(); };
      $('#glen', ov).oninput = (ev) => { o.len = +ev.target.value; $('#glv', ov).textContent = o.len; regen(); };
      ov.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
        const k = b.dataset.k; o[k] = !o[k];
        if (!['upper', 'lower', 'digits', 'symbols'].some(x => o[x])) { o[k] = true; return; }
        b.classList.toggle('on', o[k]); regen();
      });
      $('#gre', ov).onclick = regen; show();
    },
  });
}

// ================= configurações (tela cheia com abas) =================
function openSettings(tab = 'geral') {
  document.querySelectorAll('.cfg').forEach(c => c.remove());
  const c = document.createElement('div'); c.className = 'cfg';
  const tabs = [['geral', 'Geral'], ['seg', 'Segurança'], ['apar', 'Aparência'], ['ajuda', 'Ajuda'], ['sobre', 'Sobre']];
  c.innerHTML = `<div class="cfg-head">${logoHtml()}<h2>Configurações</h2><button class="btn sm" id="cClose">Fechar ${icon('x')}</button></div>
    <div class="tabs">${tabs.map(([k, l]) => `<button class="tab ${k === tab ? 'on' : ''}" data-t="${k}">${l}</button>`).join('')}</div>
    <div class="cfg-body"><div class="pg" id="pg"></div></div>`;
  document.body.appendChild(c);
  const close = () => { c.remove(); popBack(close); if (db) renderVault(); else if (file) renderUnlock(file); else renderHome(); };
  pushBack(close); $('#cClose', c).onclick = close;
  c.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { c.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t === b)); page(b.dataset.t); });
  const sel = (id, val, opts) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${v}" ${String(v) === String(val) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  const sw = (id, on) => `<label class="sw"><input type="checkbox" id="${id}" ${on ? 'checked' : ''}><span></span></label>`;
  const it = (t, d, ctl) => `<div class="it"><div class="grow"><div class="t">${t}</div>${d ? `<div class="d">${d}</div>` : ''}</div>${ctl}</div>`;
  function page(t) {
    const pg = $('#pg', c);
    if (t === 'geral') {
      pg.innerHTML = `<div class="card">
        ${it('Cofre aberto', db ? esc(file.name) : 'nenhum', db ? `<button class="btn sm" id="cSave">${icon('save')} Salvar agora</button>` : '')}
        ${it('Senha mestra', db ? 'A senha que abre este cofre' : 'Abra um cofre para poder trocar a senha mestra', db ? `<button class="btn sm primary" id="cPw2">${icon('key')} Trocar senha mestra</button>` : '')}
        ${it('Ordem das entradas', '', sel('cSort', S.sort, [['title', 'Por nome (A–Z)'], ['mod', 'Alteração recente']]))}
        ${it('Ordem das pastas', 'Por nome, ou na ordem gravada no arquivo (a mesma do KeePass)', sel('cGsort', S.gsort, [['name', 'Por nome (A–Z)'], ['file', 'Como no arquivo']]))}
        ${db ? it('Ordenar pastas no arquivo', 'Grava todas as pastas em ordem alfabética no .kdbx, para aparecerem assim também no KeePass', `<button class="btn sm" id="cSortFile">${icon('sortAz')} Ordenar</button>`) : ''}
        ${it('Gerador de senhas', `Padrão: ${S.gen.len} caracteres`, `<button class="btn sm" id="cGen">${icon('dice')} Abrir</button>`)}
        ${db ? it('Nome do cofre', esc(db.meta.name || ''), `<button class="btn sm" id="cName">${icon('edit')} Alterar</button>`) : ''}
        ${db ? it('Lixeira', 'Entradas excluídas vão para a Lixeira antes de sumir', sw('cBin', db.meta.recycleBinEnabled !== false)) : ''}
        ${db ? it('Cópia de segurança', 'Baixa uma cópia do .kdbx com a data de hoje', `<button class="btn sm" id="cBak">${icon('download')} Baixar</button>`) : ''}
      </div>`;
      $('#cPw2', pg) && ($('#cPw2', pg).onclick = changeMaster);
      $('#cSort', pg).onchange = (e) => { S.sort = e.target.value; saveS(); };
      $('#cGsort', pg).onchange = (e) => { S.gsort = e.target.value; saveS(); };
      $('#cSortFile', pg) && ($('#cSortFile', pg).onclick = async () => { if (!await confirmBox('Ordenar pastas no arquivo?', 'Todas as pastas e subpastas ficam em ordem alfabética também no KeePass2 e no Keepass2Android. As entradas não mudam.', 'Ordenar')) return; sortGroupsInFile(db.getDefaultGroup(), true); touch(); toast('Pastas ordenadas no arquivo', 'sortAz'); });
      $('#cGen', pg).onclick = () => openGenerator();
      $('#cSave', pg) && ($('#cSave', pg).onclick = async () => { await save(); toast('Salvo'); });
      $('#cName', pg) && ($('#cName', pg).onclick = async () => { const n = await promptBox('Nome do cofre', 'Nome', db.meta.name); if (n) { db.meta.name = n; db.meta.nameChanged = new Date(); touch(); page('geral'); } });
      $('#cBin', pg) && ($('#cBin', pg).onchange = (e) => { db.meta.recycleBinEnabled = e.target.checked; touch(); });
      $('#cBak', pg) && ($('#cBak', pg).onclick = async () => { const b = new Uint8Array(await db.save()); await platform.saveAs(file.name.replace(/\.kdbx$/i, '') + '-' + new Date().toISOString().slice(0, 10) + '.kdbx', b); toast('Cópia salva', 'download'); });
    }
    if (t === 'seg') {
      const bs = platform.bio.status();
      pg.innerHTML = `<div class="card">
        ${it('Bloquear sozinho após', 'Sem uso por esse tempo, o cofre se fecha', sel('cAuto', S.autolock, [[1, '1 minuto'], [2, '2 minutos'], [5, '5 minutos'], [10, '10 minutos'], [15, '15 minutos'], [30, '30 minutos'], [0, 'Nunca']]))}
        ${it('Bloquear ao sair do app', 'Fecha o cofre quando você troca de app ou de aba', sw('cLeave', S.lockOnLeave))}
        ${it('Apagar área de transferência', 'Tempo até apagar a senha copiada', sel('cClip', S.clip, [[10, '10 s'], [20, '20 s'], [30, '30 s'], [60, '1 min'], [120, '2 min'], [0, 'Não apagar']]))}
        ${isAndroid ? it('Digital neste cofre', bs === 'ok' ? (db ? 'Abrir com a impressão digital' : 'Abra um cofre para configurar') : 'Nenhuma digital cadastrada no aparelho', db && bs === 'ok' ? sw('cBio', platform.bio.has(file.id)) : '') : ''}
        ${it('Senha mestra', db ? 'Troca a senha que abre este cofre' : 'Abra um cofre para poder trocar a senha mestra', db ? `<button class="btn sm primary" id="cPw">${icon('key')} Trocar senha mestra</button>` : '')}
      </div>`;
      $('#cAuto', pg).onchange = (e) => { S.autolock = +e.target.value; saveS(); };
      $('#cLeave', pg).onchange = (e) => { S.lockOnLeave = e.target.checked; saveS(); };
      $('#cClip', pg).onchange = (e) => { S.clip = +e.target.value; saveS(); };
      $('#cBio', pg) && ($('#cBio', pg).onchange = async (e) => {
        if (!e.target.checked) { platform.bio.remove(file.id); toast('Digital desativada', 'finger'); return; }
        const p = await dialog({ title: 'Ativar digital', html: `<div class="field"><label>Confirme a senha mestra</label><div class="input"><input id="bp" type="password" class="mono"></div></div>`, buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Continuar', cls: 'primary', value: o => $('#bp', o).value || false }] });
        if (!p || !db.credentials.passwordHash) { e.target.checked = false; return; }
        const test = new kdbxweb.Credentials(PV.fromString(p)); await test.ready;
        const a = test.passwordHash.getBinary(), bb = db.credentials.passwordHash.getBinary();
        if (a.length !== bb.length || a.some((x, i) => x !== bb[i])) { toast('Senha mestra incorreta', 'info'); e.target.checked = false; return; }
        await enableBio(p); page('seg');
      });
      $('#cPw', pg) && ($('#cPw', pg).onclick = changeMaster);
    }
    if (t === 'apar') {
      pg.innerHTML = `<div class="card">
        ${it('Tema', 'Escuro de alto contraste ou claro', sel('cTheme', S.theme, [['dark', 'Escuro'], ['light', 'Claro']]))}
        ${it('Mostrar usuário na lista', '', sw('cUser', S.showUser))}
        ${BRAND_EDITABLE ? `<div class="it"><div class="grow"><div class="t">Logomarca</div><div class="d">Use uma imagem sua (PNG, JPG ou SVG)</div></div>
          <div class="logo-pick"><div class="prev">${logoHtml()}</div><button class="btn sm" id="cLogo">Trocar</button>${S.brand.logo ? `<button class="btn sm ghost" id="cLogoX">Padrão</button>` : ''}</div></div>
        ${it('Nome do app', esc(S.brand.name), `<button class="btn sm" id="cBName">${icon('edit')} Editar</button>`)}
        ${it('Frase da tela inicial', esc(S.brand.tagline), `<button class="btn sm" id="cTag">${icon('edit')} Editar</button>`)}` : ''}
      </div>`;
      $('#cTheme', pg).onchange = (e) => { S.theme = e.target.value; saveS(); applyTheme(); };
      $('#cUser', pg).onchange = (e) => { S.showUser = e.target.checked; saveS(); };
      if (BRAND_EDITABLE) { $('#cLogo', pg).onclick = () => pickLogo(() => { reopen('apar'); });
      $('#cLogoX', pg) && ($('#cLogoX', pg).onclick = () => { S.brand.logo = null; saveS(); reopen('apar'); });
      $('#cBName', pg).onclick = async () => { const n = await promptBox('Nome do app', 'Use _ para destacar (ex.: DVA_Pass)', S.brand.name); if (n) { S.brand.name = n; saveS(); applyTheme(); reopen('apar'); } };
      $('#cTag', pg).onclick = async () => { const n = await promptBox('Frase da tela inicial', 'Frase', S.brand.tagline); if (n) { S.brand.tagline = n; saveS(); page('apar'); } }; }
    }
    if (t === 'ajuda') {
      pg.innerHTML = `<div class="card help"><table>
        <tr><td>Mesmo cofre no PC e no celular</td><td>Guarde o .kdbx no Google Drive. No celular, abra o arquivo pelo Drive; no PC, abra pela pasta do Google Drive (G:). Cada alteração é gravada no próprio arquivo.</td></tr>
        <tr><td>Alterei nos dois aparelhos</td><td>Ao salvar, o DVA_Pass percebe que o arquivo mudou e mescla as alterações, sem perder nada.</td></tr>
        <tr><td>Compatível com KeePass</td><td>O arquivo continua abrindo no KeePass2 e no Keepass2Android. Pode usar os dois juntos.</td></tr>
        <tr><td>Digital</td><td>No Android, depois de abrir com a senha, ative a digital. A senha fica criptografada no aparelho e só sai com a sua digital.</td></tr>
        <tr><td>Copiar senha</td><td>Toque no ícone de copiar. A área de transferência é apagada sozinha (ajuste em Segurança).</td></tr>
        <tr><td>Código 2FA</td><td>Coloque a chave TOTP na entrada e o código de 6 dígitos aparece com o tempo restante.</td></tr>
        <tr><td>Busca</td><td>Procura no título, usuário, endereço, notas, etiquetas e campos extras, sem ligar para acentos.</td></tr>
        <tr><td>Excluí sem querer</td><td>Abra a Lixeira, escolha a entrada e toque em Restaurar.</td></tr>
        <tr><td>No computador</td><td>Use o Chrome ou o Edge para gravar direto no arquivo. Em outros navegadores, o arquivo é baixado ao salvar.</td></tr>
        <tr><td>Esqueci a senha mestra</td><td>Não há como recuperar: é isso que protege o cofre. Guarde-a num lugar seguro.</td></tr>
      </table></div>`;
    }
    if (t === 'sobre') {
      const b = S.brand;
      pg.innerHTML = `<div class="card"><div class="about">
        ${logoHtml()}${wordmark()}
        <span class="ver">versão ${esc(VERSION)} ${isAndroid ? '· Android' : '· navegador'}</span><br>
        <span class="credit">criado por <b>${esc(b.credit)}</b></span><br>
        contato: <a href="mailto:${esc(b.contact)}">${esc(b.contact)}</a><br><br>
        <span class="small">${esc(b.place)}</span><br>
        <span class="small">Cofres KeePass KDBX 3.1 e 4 · criptografia AES-256 / ChaCha20 · Argon2</span><br><br>
        ${BRAND_EDITABLE ? `<button class="btn sm" id="cEditAbout">${icon('edit')} Editar Sobre e logomarca</button>` : ''}
      </div></div>
      <div class="card">${it('Restaurar configurações', (BRAND_EDITABLE ? 'Volta tema, logomarca e textos ao padrão.' : 'Volta o tema e as preferências ao padrão.') + ' Não mexe nos cofres.', `<button class="btn sm danger" id="cReset">Restaurar</button>`)}</div>`;
      $('#cEditAbout', pg) && ($('#cEditAbout', pg).onclick = () => editAbout(() => page('sobre')));
      $('#cReset', pg).onclick = async () => { if (!await confirmBox('Restaurar configurações?', 'Os seus cofres e senhas não são afetados.', 'Restaurar', true)) return; S = { ...DEF, brand: { ...DEF.brand }, gen: { ...DEF.gen }, cols: { ...DEF.cols }, bioAsked: S.bioAsked }; saveS(); applyTheme(); reopen('sobre'); };
    }
  }
  function reopen(t) { c.remove(); popBack(close); openSettings(t); }
  page(tab);
}
let lastCur = '';
async function checkMaster(p) {
  const t = new kdbxweb.Credentials(PV.fromString(p)); await t.ready;
  const a = t.passwordHash.getBinary(), b = db.credentials.passwordHash.getBinary();
  return a.length === b.length && a.every((x, i) => x === b[i]);
}
async function changeMaster() {
        const r = await dialog({ title: 'Trocar senha mestra', body: 'O arquivo continuará compatível com o KeePass. Nos outros aparelhos, use a nova senha.',
          html: `${db.credentials.passwordHash ? `<div class="field"><label>Senha mestra atual</label><div class="input"><input id="n0" type="password" class="mono"></div></div>` : ''}<div class="field"><label>Nova senha mestra</label><div class="input"><input id="n1" type="password" class="mono"></div></div><div class="field"><label>Repita</label><div class="input"><input id="n2" type="password" class="mono"></div></div><div class="err" id="ne"></div>`,
          buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Trocar', cls: 'primary', value: o => { const a = $('#n1', o).value, b = $('#n2', o).value; if ($('#n0', o)) lastCur = $('#n0', o).value; if (a.length < 8) { $('#ne', o).textContent = 'Mínimo de 8 caracteres.'; return false; } if (a !== b) { $('#ne', o).textContent = 'As senhas não conferem.'; return false; } return a; } }] });
        if (!r) return;
        if (db.credentials.passwordHash && !(await checkMaster(lastCur))) { toast('Senha mestra atual incorreta', 'info'); return; }
        await db.credentials.setPassword(PV.fromString(r)); db.meta.keyChanged = new Date();
        await save();
        if (platform.bio.has(file.id)) { platform.bio.remove(file.id); await enableBio(r); }
        toast('Senha mestra trocada', 'key');
}
function pickLogo(done) {
  const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => {
    const f = i.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      if (f.type === 'image/svg+xml') { S.brand.logo = r.result; saveS(); return done(); }
      const img = new Image(); img.onload = () => {
        const s = 256, cv = document.createElement('canvas'); cv.width = cv.height = s; const ctx = cv.getContext('2d');
        const k = Math.min(s / img.width, s / img.height); const w = img.width * k, h = img.height * k;
        ctx.drawImage(img, (s - w) / 2, (s - h) / 2, w, h); S.brand.logo = cv.toDataURL('image/png'); saveS(); done();
      }; img.src = r.result;
    };
    r.readAsDataURL(f);
  };
  i.click();
}
async function editAbout(done) {
  const b = S.brand;
  const r = await dialog({
    title: 'Editar Sobre',
    html: `<div class="field"><label>Nome do app</label><div class="input"><input id="a1" value="${esc(b.name)}"></div></div>
      <div class="field"><label>Criado por</label><div class="input"><input id="a2" value="${esc(b.credit)}"></div></div>
      <div class="field"><label>Contato</label><div class="input"><input id="a3" value="${esc(b.contact)}"></div></div>
      <div class="field"><label>Linha final</label><div class="input"><input id="a4" value="${esc(b.place)}"></div></div>
      <div class="field"><label>Logomarca</label><div class="logo-pick"><div class="prev" id="lp">${logoHtml()}</div><button class="btn sm" id="a5">Trocar imagem</button><button class="btn sm ghost" id="a6">Padrão</button></div></div>`,
    buttons: [{ label: 'Cancelar', value: null, cls: 'ghost' }, { label: 'Salvar', cls: 'primary', value: o => ({ name: $('#a1', o).value.trim() || 'DVA_Pass', credit: $('#a2', o).value.trim(), contact: $('#a3', o).value.trim(), place: $('#a4', o).value.trim() }) }],
    onOpen: (o) => {
      $('#a5', o).onclick = () => pickLogo(() => { $('#lp', o).innerHTML = logoHtml(); });
      $('#a6', o).onclick = () => { S.brand.logo = null; saveS(); $('#lp', o).innerHTML = logoHtml(); };
    },
  });
  if (r) { Object.assign(S.brand, r); saveS(); applyTheme(); toast('Sobre atualizado'); }
  done();
}

// ================= início =================
document.addEventListener('keydown', (e) => {
  if (!db || document.querySelector('.overlay,.cfg')) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); $('#q') && $('#q').focus(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'n') { e.preventDefault(); startEdit(null); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); lock(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
  if (e.key === 'Escape' && V.editing) { V.editing = false; renderDetail(); }
  if ((e.altKey && e.key === 'ArrowLeft') || (e.key === 'Backspace' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) { if (!V.editing && goUp()) e.preventDefault(); }
});
window.addEventListener('beforeunload', (e) => { if (saveState === 'dirty' || saveState === 'busy') { e.preventDefault(); e.returnValue = ''; } });
renderHome();
window.__dva = { get db() { return db; }, save, V };
