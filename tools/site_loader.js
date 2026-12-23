'use strict';
(function () {
/* ===== 1. raw inflate ===== */
/*__INFLATE__*/
/* ===== 2. 암호 해제 (PBKDF2-SHA256 → AES-256-GCM, WebCrypto) ===== */
const CFG = __CFG__; //CFG
const LS = 'mmkit-k1';                       // 기기별 기억: {s: salt, k: 파생 키(raw, base64)}
const $ = id => document.getElementById(id);
const unb = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
const tob = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
function lsGet() { try { const o = JSON.parse(localStorage.getItem(LS)); return o && o.s === CFG.salt && typeof o.k === 'string' ? o.k : null; } catch (e) { return null; } }
function lsSet(k) { try { localStorage.setItem(LS, JSON.stringify({ s: CFG.salt, k })); } catch (e) { /* 기억 못 함 — 이번만 */ } }
function lsDel() { try { localStorage.removeItem(LS); } catch (e) { /* */ } }
async function derive(pw) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb(CFG.salt), iterations: CFG.iter }, base, 256));
}
async function open(raw) {
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb(CFG.iv) }, key, unb(CFG.ct));
  return JSON.parse(new TextDecoder('utf-8').decode(inflateRaw(new Uint8Array(pt))));
}
function run(P) {
  const code = P.code, pub = P.__pub; delete P.code; delete P.__pub;
  const lk = $('mmlock'); if (lk) lk.remove();
  (new Function('PKG', CFG.arg, code))(P, pub);
}
/* ===== 3. 메뉴의 「잠금」 ===== */
window.MMKIT = { lock() { lsDel(); location.reload(); } };
document.addEventListener('click', e => {
  const t = e.target && e.target.closest && e.target.closest('[data-mm="lock"]');
  if (t) { e.preventDefault(); e.stopPropagation(); window.MMKIT.lock(); }
}, true);
function hookMenu() {
  const m = $('modal'); if (!m || !window.MutationObserver) return;
  new MutationObserver(() => {
    const r = m.querySelector('[data-a="resetAsk"]');
    if (!r || m.querySelector('[data-mm="lock"]')) return;
    const b = document.createElement('button');
    b.className = r.className.replace(/\bred\b/, '').trim(); b.setAttribute('data-mm', 'lock'); b.type = 'button';
    b.innerHTML = r.classList.contains('li') ? '<div class="grow"><b>🔑 잠금</b></div>' : '🔑 잠금';
    r.parentNode.insertBefore(b, r);
  }).observe(m, { childList: true, subtree: true });
}
/* ===== 4. 시작 ===== */
function showLock(msg) {
  const lk = $('mmlock'), inp = $('mmpw'), go = $('mmgo'), err = $('mmerr');
  lk.classList.remove('wait'); err.textContent = msg || '';
  if (msg) { go.disabled = true; inp.disabled = true; return; }
  let busy = false;
  const submit = async () => {
    const pw = inp.value.trim(); if (!pw || busy) return;
    busy = true; go.disabled = true; go.textContent = '확인 중…'; err.textContent = '';
    let P = null, raw = null;
    try { raw = await derive(pw); P = await open(raw); } catch (e) { P = null; }
    busy = false; go.disabled = false; go.textContent = '열기';
    if (!P) {
      err.textContent = '비밀번호 오류'; inp.value = ''; inp.focus();
      lk.classList.remove('shake'); void lk.offsetWidth; lk.classList.add('shake');
      return;
    }
    lsSet(tob(raw)); run(P);
  };
  go.addEventListener('click', submit);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
  setTimeout(() => { try { inp.focus(); } catch (e) { /* */ } }, 50);
}
async function boot() {
  hookMenu();
  if (!window.crypto || !crypto.subtle) { showLock('보안 연결(https) 필요'); return; }
  const k = lsGet();
  if (k) {
    let P = null;
    try { P = await open(unb(k)); } catch (e) { P = null; lsDel(); }
    if (P) { run(P); return; }
  }
  if (window.__MMKIT_TEST_PW) {           // 시험 도구 전용(실제 비밀번호가 있어야 열림)
    let P = null, raw = null;
    try { raw = await derive(String(window.__MMKIT_TEST_PW)); P = await open(raw); } catch (e) { P = null; }
    if (P) { lsSet(tob(raw)); run(P); return; }
  }
  showLock();
}
boot();
})();
