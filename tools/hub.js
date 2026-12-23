/* 낭독 대본 허브 — tools/mmhub.py 가 암호화 묶음 안에 넣는다(PKG.R = 대본 데이터, 진행 앱 data.json 에서 뽑은 것).
   목록(여러 편) · 대본 보기 · 내 캐릭터 강조 · 글자 크기 · 내 다음 줄 · 편마다 읽던 자리 기억(이 기기). */
const R = PKG.R;
const $app = document.getElementById('app');
const K = 'mmhub-' + R.kit + '-';
const ls = {
  get(k, d) { try { const v = localStorage.getItem(K + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { /* 기억 못 함 */ } }
};
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const mdInline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<i>$2</i>');
const fmt = R.md ? mdInline : esc;
const CN = {}; R.chars.forEach(c => { CN[c.name] = c; });
const CID = {}; R.chars.forEach(c => { CID[c.id] = c; });
const FS = [14, 15, 16, 17, 18, 19, 20, 22, 24, 26, 28];
let fsi = Math.max(0, Math.min(FS.length - 1, +ls.get('fs', 4) || 0));
let me = ls.get('me', null); if (!me || typeof me !== 'object') me = { c: '', r: [] };
if (!CID[me.c]) me.c = ''; me.r = (me.r || []).filter(r => R.roles.indexOf(r) >= 0);
let cur = null, fromList = false, saveT = 0;
try { history.scrollRestoration = 'manual'; } catch (e) { /* */ }
Object.keys(R.theme).forEach(k => document.documentElement.style.setProperty('--' + k, R.theme[k]));
document.title = R.work + ' · 낭독 대본';

/* ----- 줄 ----- */
function owner(e) {                       // 이 줄을 읽는 사람: 'c:캐릭터id' · 'r:낭독 역할' · ''
  if (e.k === 'na') return 'r:지문';
  if (e.k !== 'line') return '';
  if (CN[e.s]) return 'c:' + CN[e.s].id;
  const r = R.alias[e.s] || e.s;
  return R.roles.indexOf(r) >= 0 ? 'r:' + r : '';
}
const mine = e => { const o = owner(e); return !!o && (o === 'c:' + me.c || (o.slice(0, 2) === 'r:' && me.r.indexOf(o.slice(2)) >= 0)); };
const dot = c => `<i class="dot" style="background:${c}"></i>`;
function lineHTML(e, i) {
  const my = mine(e);
  if (e.k === 'na') return `<div class="ln narr${my ? ' me' : ''}" data-i="${i}" style="--c:${R.roleCol['지문']}"><div class="who">지문${my ? '<span class="rd">· 나</span>' : ''}</div><div class="tx">${esc(e.t)}</div></div>`;
  let cls = 'ln', c = '#888', rd = '', pic = '';
  const ch = CN[e.s], role = R.alias[e.s] || e.s;
  if (ch) { c = ch.color; pic = dot(ch.color); }
  else if (role === '지문') { cls += ' narr'; c = R.roleCol['지문']; }
  else if (e.s === '안내') { cls += ' guide'; c = R.roleCol['안내']; rd = '진행자'; }
  else { c = R.roleCol[e.s] || R.roleCol[role] || '#888'; if (role !== e.s) rd = role + ' 담당'; }
  if (my) { cls += ' me'; rd = '나'; }
  return `<div class="${cls}" data-i="${i}" style="--c:${c}"><div class="who">${pic}${esc(e.s)}${rd ? `<span class="rd">· ${esc(rd)}</span>` : ''}</div><div class="tx">${fmt(e.t)}</div></div>`;
}
function blockHTML(e, i, it) {
  if (e.k === 'line' || e.k === 'na') return lineHTML(e, i);
  if (e.k === 'h') return (R.skipFirstH && i === 0) ? '' : `<div class="sh${R.centerH ? ' c' : ''}" data-i="${i}">${fmt(e.t)}</div>`;
  if (e.k === 'sep') return `<hr class="sep" data-i="${i}">`;
  if (e.k === 'off') return `<div class="offbox" data-i="${i}">${fmt(e.t.replace(/^\*\*오프라인 개작\*\* — /, ''))}</div>`;
  return `<div class="note" data-i="${i}">${fmt(e.t)}</div>`;
}
const myCount = it => it.lines.filter(mine).length;

/* ----- 목록 ----- */
function list() {
  cur = null; document.body.className = 'v-list';
  const last = ls.get('last', ''), li = R.items.find(x => x.key === last);
  $app.innerHTML = `<div class="top"><div class="tt"><small>${esc(R.work)}</small><b>낭독 대본</b></div></div>
  <div class="wrap">
    ${li ? `<button class="cont" data-open="${li.key}"><span class="pl">▶</span><span class="grow"><small>이어서 보기</small><b>${esc(li.title)}</b></span></button>` : ''}
    <div class="list">${R.items.map((it, i) => {
      const n = (me.c || me.r.length) ? myCount(it) : -1;
      return `<button class="it${it.key === last ? ' last' : ''}" data-open="${it.key}"><span class="n">${i + 1}</span><b class="grow">${esc(it.title)}</b>${it.key === last ? '<span class="mk">● 최근</span>' : ''}${n >= 0 ? `<span class="mc">내 줄 ${n}</span>` : ''}<span class="go">▸</span></button>`;
    }).join('')}</div>
    ${pickHTML()}
  </div>`;
  window.scrollTo(0, 0);
}

/* ----- 내 캐릭터 ----- */
function pickHTML() {
  return `<div class="pick" id="pick"><div class="lab">내 캐릭터</div>
    <div class="chips">${R.chars.map(c => `<button class="chip${me.c === c.id ? ' on' : ''}" style="--c:${c.color}" data-c="${c.id}">${dot(c.color)}${esc(c.name)}</button>`).join('')}</div>
    <div class="chips roles"><span class="lab2">낭독</span>${R.roles.map(r => `<button class="chip sm${me.r.indexOf(r) >= 0 ? ' on' : ''}" style="--c:${R.roleCol[r]}" data-r="${esc(r)}">${esc(r)}</button>`).join('')}</div></div>`;
}
function setMe() { ls.set('me', me); if (cur) rerender(); else list(); }

/* ----- 대본 ----- */
function script(it) {
  cur = it; ls.set('last', it.key); document.body.className = 'v-script';
  const back = R.items.length > 1 ? '<button class="ib back" data-a="back" aria-label="목록">◂</button>' : '';
  $app.innerHTML = `<div class="top">${back}<div class="tt"><small>${esc(R.work)}</small><b>${esc(it.title)}</b></div>
    <div class="fs"><button class="ib" data-a="fs" data-d="-1" aria-label="글자 작게">가−</button><button class="ib" data-a="fs" data-d="1" aria-label="글자 크게">가+</button></div></div>
  <div class="wrap">${pickHTML()}
    <div class="tags">${R.legend.map(l => `<span class="tag">${esc(l[0])}: ${esc(l[1])}</span>`).join('')}</div>
    <div class="script" id="sc"></div><div class="end">끝</div></div>
  <button class="nextme" id="nextme" data-a="next"></button><div class="toast" id="toast" hidden></div>`;
  fill();
  restore(ls.get('pos', {})[it.key]);
}
function fill() {
  lastJump = null;
  const sc = document.getElementById('sc');
  sc.style.setProperty('--fs', FS[fsi] + 'px');
  sc.innerHTML = cur.lines.map((e, i) => blockHTML(e, i, cur)).join('');
  document.body.classList.toggle('picked', !!(me.c || me.r.length));
  nextLabel();
}
function rerender() {                      // 고른 캐릭터 · 글자 크기만 바뀜 — 읽던 줄은 그대로
  const a = anchor();
  const p = document.getElementById('pick'); if (p) p.outerHTML = pickHTML();
  fill(); restore(a);
}
const topH = () => { const t = document.querySelector('.top'); return t ? t.offsetHeight : 0; };
function anchor() {                        // 화면 맨 위(머리 띠 아래)에 걸친 줄 번호 + 그 줄 안 비율 · 대본 위쪽이면 i=-1
  const h = topH(), sc = document.getElementById('sc'), y = window.scrollY;
  if (!sc || sc.getBoundingClientRect().top > h) return { i: -1, o: 0, y };
  for (const el of sc.querySelectorAll('[data-i]')) {
    const r = el.getBoundingClientRect();
    if (r.bottom > h + 1) return { i: +el.dataset.i, o: r.top >= h ? 0 : (h - r.top) / Math.max(1, r.height), y };
  }
  return { i: -1, o: 0, y };
}
function restore(a) {
  const go = () => {
    const sc = document.getElementById('sc'); if (!sc || !cur) return;
    const el = a && a.i >= 0 ? sc.querySelector(`[data-i="${a.i}"]`) : null;
    if (!el) { window.scrollTo(0, a ? a.y || 0 : 0); return; }
    const r = el.getBoundingClientRect();
    window.scrollTo(0, window.scrollY + r.top + a.o * r.height - topH());
  };
  go(); requestAnimationFrame(go);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go);
}
function save() {
  if (!cur) return;
  const p = ls.get('pos', {}); p[cur.key] = anchor(); ls.set('pos', p);
}
let lastJump = null;                       // 마지막으로 「내 다음 줄」로 간 줄 — 쪽 맨 끝이라 머리 띠까지 못 올라가도 그다음 줄로
function nextTarget() {
  let h = topH() + 12;
  const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 3;
  if (bottom && lastJump && lastJump.isConnected) { const t = lastJump.getBoundingClientRect().top; if (t < window.innerHeight && t + 1 > h) h = t + 1; }
  return [...document.querySelectorAll('#sc .ln.me')].filter(el => el.getBoundingClientRect().top > h);
}
function nextLabel() {
  const b = document.getElementById('nextme'); if (!b) return;
  const c = CID[me.c], any = !!(me.c || me.r.length);
  const left = any ? nextTarget().length : 0;
  b.classList.toggle('off', any && !left);
  b.style.setProperty('--c', c ? c.color : (me.r.length ? R.roleCol[me.r[0]] : 'var(--gold)'));
  b.innerHTML = `${c ? dot(c.color) : ''}내 다음 줄 ▼${any ? `<small>${left}</small>` : ''}`;
}
function toast(t) {
  const el = document.getElementById('toast'); if (!el) return;
  el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 1400);
}
function nextMine() {
  if (!(me.c || me.r.length)) {
    const p = document.getElementById('pick');
    window.scrollTo({ top: Math.max(0, p.getBoundingClientRect().top + window.scrollY - topH() - 8), behavior: 'smooth' });
    p.classList.remove('flash'); void p.offsetWidth; p.classList.add('flash'); toast('내 캐릭터 선택'); return;
  }
  const t = nextTarget()[0];
  if (!t) { toast('내 줄 끝'); return; }
  window.scrollTo({ top: window.scrollY + t.getBoundingClientRect().top - topH() - 8, behavior: 'smooth' });
  document.querySelectorAll('#sc .flash').forEach(x => x.classList.remove('flash'));
  lastJump = t; void t.offsetWidth; t.classList.add('flash');
  setTimeout(nextLabel, 700);
}

/* ----- 이동 · 입력 ----- */
function route() {
  if (R.items.length === 1) { script(R.items[0]); return; }
  const k = decodeURIComponent(location.hash.slice(1)), it = R.items.find(x => x.key === k);
  if (it) script(it); else list();
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.open) { save(); fromList = true; location.hash = t.dataset.open; return; }
  if (t.dataset.c) { me.c = me.c === t.dataset.c ? '' : t.dataset.c; setMe(); return; }
  if (t.dataset.r) { const r = t.dataset.r, i = me.r.indexOf(r); if (i >= 0) me.r.splice(i, 1); else me.r.push(r); setMe(); return; }
  const a = t.dataset.a;
  if (a === 'back') { save(); if (fromList) history.back(); else { history.replaceState(null, '', location.pathname + location.search); route(); } }
  else if (a === 'fs') { const n = Math.max(0, Math.min(FS.length - 1, fsi + (+t.dataset.d))); if (n !== fsi) { fsi = n; ls.set('fs', fsi); rerender(); save(); } }
  else if (a === 'next') nextMine();
});
window.addEventListener('hashchange', () => { save(); route(); });
window.addEventListener('scroll', () => {
  if (!cur) return;
  if (!saveT) saveT = setTimeout(() => { saveT = 0; save(); nextLabel(); }, 150);
}, { passive: true });
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') save(); });
route();
