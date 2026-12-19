// 稟議・申請 お試し版（画面）
// （作る人へ：このファイルは ringi-trial/parts/app/ の部品をつなげて作る。直すのは部品のほう。
//   直したら node ringi-trial/tools/parts.mjs join で作り直す。12/13 改善案10）
// データは Supabase に置き、書き込みはすべて決まった手続き（rpc）を通す。だれの番かなどの決まりはデータの側で確かめる。
(function () {
'use strict';

// ほかのページの枠の中（iframe）に入れて開かれたら、動かさない（上に透明な絵を重ねて、だまして押させる手口を防ぐ）
if (window.top !== window.self) {
  try { document.body.textContent = 'この画面は、ほかのページの中には表示できません。'; } catch (_) {}
  try { window.top.location = window.self.location.href; } catch (_) {}
  return;
}

const CFG = window.RINGI_CONFIG || {};
// 本番の置き場所で「本番の印」が付いているとき（config.js の mode が honban）は、お試し版・架空の説明を出さない。
// お試し版（config.js に mode がない）は今までどおり。
const TRIAL = CFG.mode !== 'honban';
const tri = (trial, honban = '') => (TRIAL ? trial : honban);
// 作業用のパソコン（localhost）で開いたときだけ、自動の確かめ用の入り口を効かせる。本番の場所では使えない。
const TEST_HOST = ['localhost', '127.0.0.1'].includes(location.hostname);
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// CSV の1ます。Excel などが式として動かしてしまう字（= + - @ など）で始まるときは、頭に ' を付けて、ただの字として読ませる（数はそのまま）
const csvCell = v => { let t = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
const yen = n => (n == null ? '' : Number(n).toLocaleString('ja-JP') + '円');
const TZ = 'Asia/Tokyo';
// 日時として読めない字が入っていても、画面全体が止まらないように、そのときは空の字を返す
const fmtSafe = (opt, loc = 'ja-JP') => { const f = new Intl.DateTimeFormat(loc, { timeZone: TZ, ...opt }); return v => { const d = new Date(v); return isNaN(d) ? '' : f.format(d); }; };
const fmtAt = fmtSafe({ month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const fmtDay = fmtSafe({ month: 'numeric', day: 'numeric' });
const isYmd = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(`${s}T12:00:00+09:00`));
// 日付の形でない字が入っていたときも、そのまま画面に差し込んで困らないように直してから返す
const md = ymd => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); return m ? `${+m[2]}/${+m[3]}` : esc(ymd); };
const todayYmd = (plus = 0) => { const d = new Date(Date.now() + plus * 864e5); return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(d); };

let tt;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 3200); }
const ICON = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  new: '<path d="M12 5v14M5 12h14"/>',
  wait: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  org: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-2h12v2"/>',
  all: '<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>',
  admin: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  done: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  chevr: '<path d="M9 6l6 6-6 6"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-6z"/>',
  doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  hist: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  clip: '<path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
  img: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  yen: '<path d="M6 4l6 8 6-8M12 12v8M8 13h8M8 17h8"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  star: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2l1.1-6.2L3 9.6l6.2-.9z"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  send: '<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  flag: '<path d="M4 22V4M4 4h13l-2 4 2 4H4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  stamp: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 4.5-5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5L12 13l8.5-6.5"/>',
  swap: '<path d="M7 4L3 8l4 4"/><path d="M3 8h13a4 4 0 0 1 4 4"/><path d="M17 20l4-4-4-4"/><path d="M21 16H8a4 4 0 0 1-4-4"/>',
  print: '<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
  down: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/>',
  up: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 19h16"/>',
  mega: '<path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  pc: '<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M15 8l2 2"/>',
  book: '<path d="M4 4.5A1.5 1.5 0 0 1 5.5 3H20v15H5.5A1.5 1.5 0 0 0 4 19.5z"/><path d="M4 19.5A1.5 1.5 0 0 0 5.5 21H20v-3"/><path d="M8 7h8M8 11h6"/>',
  chat: '<path d="M21 12a8 8 0 0 1-11.8 7L4 20l1.1-4.4A8 8 0 1 1 21 12z"/><path d="M8.5 10.5h7M8.5 14h4"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M3 4h2l2.4 11h11.2L21 7H6.2"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  plane: '<path d="M10.5 13.5L3 11l1-2 8 1 5-5.5a2 2 0 0 1 3 3L14.5 12l1 8-2 1-2.5-7.5z"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  pin: '<path d="M9 3h6l-1 6 4 3v2H6v-2l4-3z"/><path d="M12 14v7"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
};
const AV_COLORS = ['#2f6fdf', '#0f8a7e', '#b4541a', '#7a4fc9', '#c23b6b', '#2f7d32', '#a2700b', '#33658a'];
function avatar(id, cls = '') {
  const x = P(id); let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="avt ${cls}" style="--av:${AV_COLORS[h % AV_COLORS.length]}" aria-hidden="true">${esc((x.name || '？').slice(0, 1))}</span>`;
}
// 空のときの絵（書類の箱）
const emptyArt = (msg, sub = '') => `<div class="emptybox"><svg viewBox="0 0 120 84" width="120" height="84" aria-hidden="true">
  <rect x="22" y="10" width="54" height="40" rx="5" class="ea-p2"/><rect x="34" y="4" width="54" height="40" rx="5" class="ea-p1"/>
  <path d="M42 16h30M42 24h38M42 32h22" class="ea-ln"/>
  <path d="M10 46h28l6 10h32l6-10h28v24a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6z" class="ea-box"/>
  <circle cx="98" cy="18" r="3" class="ea-dot"/><circle cx="16" cy="28" r="2" class="ea-dot"/></svg>
  <b>${msg}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];
function todayLabel() {
  const d = new Date(new Date().toLocaleString('en-US', { timeZone: TZ }));
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;
}
function greet() {
  const h = +new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', hour12: false }).format(new Date()) % 24;
  return h < 10 ? 'おはようございます' : h < 18 ? 'こんにちは' : 'おつかれさまです';
}
const GRP_ICON = { 'お金・購入': 'yen', '休み・勤務': 'cal', '出張・研修': 'plane', '届け出': 'doc', '行事・その他': 'star' };
const GRP_ORDER = ['お金・購入', '休み・勤務', '出張・研修', '届け出', '行事・その他'];
const icon = (k, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k] || ''}</svg>`;
const guide = h => `<div class="note">${icon('info')}<div>${h}</div></div>`;
const pageHead = (title, sub, actions = '') => `<div class="phead"><div><h1>${title}</h1>${sub ? `<p class="psub">${sub}</p>` : ''}</div>${actions ? `<div class="pact">${actions}</div>` : ''}</div>`;

// ---------------------------------------------------------------- つなぎ先
const configured = CFG.url && /^https?:\/\//.test(CFG.url) && CFG.anonKey && !/ここに/.test(CFG.anonKey);
if (!configured) {
  $('#view').innerHTML = `<section class="panel"><h1>つなぎ先がまだ入っていません</h1>
  <p>config.js に Supabase の Project URL と anon（publishable）key を入れてください。手順書の「4」を見てください。</p></section>`;
  return;
}
// index.html で決めた「つないでよい相手」（Content-Security-Policy の connect-src）に、config.js のつなぎ先が入っているかを確かめる。
// 入っていないとブラウザが通信を止めてしまい、理由が分かりにくいので、ここで先に言う。
{
  const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || '';
  const cs = (/connect-src([^;]*)/.exec(csp) || [])[1];
  let o = ''; try { o = new URL(CFG.url).origin; } catch (_) {}
  if (cs != null && o !== location.origin && !cs.split(/\s+/).includes(o)) {
    document.body.classList.remove('booting');
    $('#view').innerHTML = `<section class="panel"><h1>つなぎ先が、画面の設定と合っていません</h1>
    <p>config.js のつなぎ先（${esc(o)}）が、index.html の上のほうにある「connect-src」に入っていません。index.html の connect-src の2か所（https:// と wss://）を、config.js と同じ相手に直してください。</p></section>`;
    return;
  }
}
const sb = window.supabase.createClient(CFG.url, CFG.anonKey, { auth: { persistSession: true, autoRefreshToken: true } });

// ---------------------------------------------------------------- 状態
const S = {
  me: null, view: 'home', open: null, edit: null, filter: 'all', notesOpen: false,
  adminSel: null, draft: null, showHow: false, busy: false, titleTouched: false,
  staff: [], types: [], shifts: [], work: [], leave: [], qs: {}, workMonth: null, teamDept: null, teamWho: null, prefill: null, steps: [], ringi: [], route: [], log: [], notices: [], depts: [], posts: [],
  orgDraft: [], orgPreview: null, orgPick: null,
  files: [], pick: [], listFilter: 'wait', moreOpen: false,
  step: 1, sel: new Set(), inboxTab: 'all',
  signs: [], circ: [], otHist: [], bul: [], bulReads: [], res: [], book: [], docs: [], docv: [], asks: [],
  bookKind: '会議室', bookDay: null, bookSel: null, docOpen: null, docVer: null, docEdit: null, bulOpen: null, bulNew: false,
  vbTab: 'new', otMine: [], ask: null, askBusy: false, askTab: 'mine', faqs: [], faqReady: false, faqEdit: null, askWarmAt: 0, audit: null, auditQ: '', wdOpen: false, buyFilter: 'pre', otScope: 'all', receipt: null,
};
const P = id => (S.staffAll || S.staff).find(s => s.id === id) || { name: '（不明）', dept: '', title: '', login: '', post_title: '' };
const titleOf = s => s.post_title || s.title;
const deptById = id => S.depts.find(d => d.id === id);
// 法人のすぐ下で、下に部署を持つもの（病院・クリニック）＝施設の段。申請の「部署」には選ばない
const isFacility = d => !!d.parent_id && !deptById(d.parent_id)?.parent_id && S.depts.some(x => x.parent_id === d.id);
const postLabel = p => `${deptById(p.dept_id)?.name || ''} ${p.name}`;
// 部署とその上の部署（近い順）
function deptChain(id) { const out = []; let d = deptById(id); while (d && out.length < 20) { out.push(d.id); d = deptById(d.parent_id); } return out; }
const deptDepth = id => deptChain(id).length - 1;
const T = id => S.types.find(t => t.id === id);
const stepsOf = typeId => S.steps.filter(s => s.type_id === typeId).sort((a, b) => a.step_no - b.step_no);
const routeOf = rid => S.route.filter(x => x.ringi_id === rid).sort((a, b) => a.step_no - b.step_no);
const logOf = rid => S.log.filter(x => x.ringi_id === rid).sort((a, b) => a.id - b.id);
const R = id => S.ringi.find(r => r.id === id) || (S.ringiOld || []).find(r => r.id === id);
// ---- 決裁のあとの訂正（12/5）
// fix_of＝どの申請を直したか。訂正はいつも同じ順番でもう一度決裁（12/5）。決裁されると元は「訂正前」（fx）になる
const fixPending = r => r && S.ringi.find(x => x.fix_of === r.id && ['wait', 'back'].includes(x.status));
const fixNewer = r => r && S.ringi.concat(S.ringiOld || []).find(x => x.fix_of === r.id && ['ok', 'fx'].includes(x.status));
const fixLatest = r => { let x = r, n = 0; while (x && x.status === 'fx' && n++ < 30) { const y = fixNewer(x); if (!y) break; x = y; } return x; };
// いちばん古い形から、この形の1つ前まで（古い順）
const fixBefore = r => { const out = []; let x = r; while (x && x.fix_of && out.length < 30) { x = R(x.fix_of); if (x) out.unshift(x); } return out; };
const fixNth = r => fixBefore(r).length;   // 何回目の訂正か（元の申請は0）
// 直せる人：申請した本人だけ（12/5 上長は見る・承認・差し戻し・却下だけ）。ほかの人（全体の管理者も）は、ほかの人の申請を直せない（「訂正のお願い」を送るだけ。12/5 あがさん）
// 同じ部署の中では、本人より上の席だけ（副師長は師長の申請を直せない）。データの側の is_boss_for と同じ
const isBossOf = sid => sid !== S.me.id && S.posts.some(p => p.holder_id === S.me.id && p.is_boss && deptChain(P(sid).dept_id).includes(p.dept_id)
  && !S.posts.some(o => o.dept_id === p.dept_id && o.is_boss && o.holder_id === sid && o.rank <= p.rank));
const canEditFor = r => r.owner_id === S.me.id;   // 直せるのは本人だけ（12/5 あがさん「上長が修正できるのは無し」）
const canFix = r => S.fixReady && r.status === 'ok' && !T(r.type_id)?.report && canEditFor(r) && !fixPending(r);
// 「訂正のお願い」を送れる人は、ほかの人の決裁済みの申請に送れる（自分では直さない）。
// 送れるのは全体の管理者と、その種類が決裁のあとに届く部署の人（12/13 あがさん）。データの側の fix_request と同じ
const fixAskTag = r => (S.typeDepts || []).some(x => x.type_id === r.type_id && x.notify && x.dept_id === S.me.dept_id);
const canFixAsk = r => S.fixReady && r.status === 'ok' && !T(r.type_id)?.report && !canEditFor(r) && r.owner_id !== S.me.id && (can('perm') || fixAskTag(r)) && !fixPending(r);
// この申請に届いている「訂正のお願い」（いちばん新しい訂正より後のもの）
const fixAsks = r => { const all = S.log.filter(l => l.ringi_id === r.id && l.action === 'fixreq'); const nx = fixNewer(r) || fixPending(r); return nx ? all.filter(l => Date.parse(l.at) > Date.parse(nx.created_at)) : all; };
const FIX_KIND = { big: '訂正（もう一度決裁）', small: '訂正（もう一度決裁）' };
// 元の申請と見比べて：same（直したところがない）／small／big。データの側（fix_kind）と同じ決め方
function fixKindOf(o, title, body, amount, details) {
  const t = T(o.type_id); let chg = false, big = false;
  if ((o.amount ?? null) !== (t?.use_amount ? (amount ?? null) : null)) { chg = true; big = true; }
  if ((o.title || '') !== (title || '')) { chg = true; if (t?.grp === 'お金・購入') big = true; }
  if ((o.body || '') !== (body || '')) chg = true;
  const v = (ds, k) => ((ds || []).find(d => d.k === k) || {}).value || '';
  const keys = [...new Set([...(o.details || []), ...(details || [])].map(d => d.k).filter(Boolean))];
  for (const k of keys) {
    if (v(o.details, k) === v(details, k)) continue;
    chg = true;
    const kd = ((t?.fields || []).find(f => f.k === k) || {}).kind;
    if (t?.grp === '休み・勤務') big = true;
    else if (!kd || ['select', 'dept', 'choice', 'scale'].includes(kd)) big = true;
    else if (['date', 'time'].includes(kd) && t?.grp === '出張・研修') big = true;
  }
  return !chg ? 'same' : big ? 'big' : 'small';
}
// 表の形の欄（明細など）を、読める文にする（12/13 あがさん：「直したところ」に記号のまま出ていたのを直す）
// 例：「1. 車いす／アマゾン／数量 2／単価 30,000円（税込）／税率 10%」。1行に1品
const rowsDiffText = (fd, v) => { if (!v) return ''; const o = rowsParse(fd, v);
  return rowsFilled(fd, o).map((r, i) => `${i + 1}. ` + (fd.cols || []).map(c => { const x = String(r[c.k] ?? '').trim();
    if (c.kind === 'rate') return fd.total ? `税率 ${r[c.k] || '10'}%` : '';
    return !x ? '' : c.k === 'price' ? `単価 ${yen(numOf(x))}（${o.mode === 'ex' ? '税抜' : '税込'}）` : c.kind === 'num' ? `${c.label} ${x}` : x; }).filter(Boolean).join('／')).join('\n')
    + (fd.total && o.net ? `\n☑ ${NET_NOTE}` : ''); };
// 直したところ（項目・訂正前・訂正後）
function fixDiff(o, n) {
  const t = T(o.type_id), out = [];
  const day = x => /^\d{4}-\d{2}-\d{2}$/.test(x || '') ? md(x) : (x || '');
  const shown = (x, k) => { const fd = (t?.fields || []).find(f => f.k === k); return fd?.kind === 'rows' ? rowsDiffText(fd, x) : day(x); };
  if ((o.title || '') !== (n.title || '')) out.push(['件名', o.title, n.title]);
  if (t?.use_amount && (o.amount ?? null) !== (n.amount ?? null)) out.push(['金額（税込）', o.amount != null ? yen(o.amount) : 'なし', n.amount != null ? yen(n.amount) : 'なし']);
  const v = (ds, k) => ((ds || []).find(d => d.k === k) || {}).value || '';
  const lab = k => ((t?.fields || []).find(f => f.k === k) || [...(o.details || []), ...(n.details || [])].find(d => d.k === k) || {}).label || k;
  [...new Set([...(o.details || []), ...(n.details || [])].map(d => d.k).filter(Boolean))].filter(k => k !== 'summary')
    .forEach(k => { if (v(o.details, k) !== v(n.details, k)) out.push([lab(k), shown(v(o.details, k), k), shown(v(n.details, k), k)]); });
  if ((o.body || '') !== (n.body || '')) out.push([t?.body_label || '内容', o.body, n.body]);
  return out;
}
const diffTable = rows => `<table class="fixdiff"><thead><tr><th>直したところ</th><th>訂正前</th><th>訂正後</th></tr></thead><tbody>${rows.map(([k, a, b]) => `<tr><th>${esc(k)}</th><td class="old">${a ? `<span class="pre">${esc(a)}</span>` : '<span class="muted">（なし）</span>'}</td><td class="new">${b ? `<span class="pre">${esc(b)}</span>` : '<span class="muted">（なし）</span>'}</td></tr>`).join('')}</tbody></table>`;
// 一覧で件名の下に出す印
// 訂正の様子を色で分ける（12/13 あがさん）：決裁済みの申請に訂正が出ている間＝「訂正中」（青）、訂正がもう一度決裁された、いちばん新しい形＝「訂正済み」（ピンク）。
// 訂正中の間も、有効なのは決裁済みの形のまま。見られる人は変えない（色と言葉だけ）
const fixState = r => !r || !S.fixReady || T(r.type_id)?.report ? '' : r.status === 'ok' && fixPending(r) ? 'ing' : r.status === 'ok' && r.fix_of ? 'done' : '';
const fixLbl = (r, sm) => { const s = fixState(r); return s === 'ing' ? `<span class="lbl fixing${sm ? ' sm' : ''}">${sm ? '' : icon('edit')}訂正中</span>` : s === 'done' ? `<span class="lbl fixdone${sm ? ' sm' : ''}">${sm ? '' : icon('check')}訂正済み</span>` : ''; };
// 一覧の行の小さい印：訂正の行（まだ決裁の前）は青の「訂正」、決裁された訂正は2回目からだけ「訂正2回目」（ピンク）、使われなかった訂正・訂正前は今までの色
const fixTags = r => { if (!r.fix_of) return ''; const n = fixNth(r), nth = n > 1 ? n + '回目' : '';
  return ['wait', 'back'].includes(r.status) ? `<span class="lbl fixing sm">訂正${nth}</span>` : r.status === 'ok' ? (nth ? `<span class="lbl fixdone sm">訂正${nth}</span>` : '') : `<span class="lbl info sm">訂正${nth}</span>`; };
// A4で印刷したことを作業ログに残す（待たない）
function logPrint(ids) { ids = [...new Set(ids.filter(x => Number.isInteger(x)))]; if (ids.length && S.fixReady) sb.rpc('log_print', { p_ids: ids }).then(() => {}, () => {}); }
const cur = r => r.status === 'wait' ? routeOf(r.id)[r.stage] : null;
// 合議の段（全員の確認がそろうと次へ）で、その人がもう確認したか
const signedBy = (r, sid) => S.signs.some(g => g.ringi_id === r.id && g.step_no === r.stage && g.staff_id === sid);
const needSign = (r, c, sid) => c.approver_ids.includes(sid) && !(c.mode === 'all' && signedBy(r, sid));
const myTurn = r => { const c = cur(r); return !!c && needSign(r, c, S.me.id); };
// いまの段でまだ確認していない人（合議のとき）。ふつうの段は全員
const pendingOf = (r, c) => c.mode === 'all' ? c.approver_ids.filter(x => !signedBy(r, x)) : c.approver_ids;
// 押すと決裁になるか（いまの段が最後で、合議ならあと自分1人だけ）
// 決裁するのは最後の人だけ（12/7 あがさん「理事長だけだよね、決裁って。ほかの人は承認」）。
// 自分の席が、使っている種類の回る順番の最後の段にだけ入っている人（理事長）は「決裁待ち」、ほかの人は「承認待ち」。
const amDecider = () => { const mine = new Set(S.posts.filter(p => p.holder_id === S.me.id).map(p => p.id)); let last = false, mid = false;
  S.types.filter(x => x.in_use !== false).forEach(t => { const st = stepsOf(t.id); st.forEach((x, i) => { if ((x.posts || []).some(id => mine.has(id))) { if (i === st.length - 1) last = true; else mid = true; } }); });
  return last && !mid; };
const OKW = () => amDecider() ? '決裁' : '承認';
// 「決裁」は理事長の段だけ（12/13 あがさん：ほかの人は回る順番の最後でも「承認」）。席が理事長か、段の名前に理事長が入る（兼務でまとめた「所属長・理事長」も）
const chairPosts = () => S.posts.filter(p => p.name === '理事長').map(p => p.id);
const isChairStep = s => { if (!s) return false; const cp = chairPosts(); return (s.posts || []).some(id => cp.includes(+id)) || /(^|・)理事長/.test(s.label || ''); };
const finWord = s => isChairStep(s) ? '決裁' : '承認';   // 最後の段の呼び名
const finalsHere = r => { const c = cur(r); if (!c) return false; return r.stage === routeOf(r.id).length - 1 && (c.mode !== 'all' || pendingOf(r, c).length <= 1); };
// 承認・差し戻し・却下の前に1回だけ「これでいいですか」と聞く（12/7 あがさん：押しまちがいを防ぐ。押したあとの取り消しはない）
function askOk(title, html, okLabel, danger) {
  return new Promise(res => {
    document.getElementById('askOk')?.remove();
    const back = document.createElement('div'); back.id = 'askOk'; back.className = 'askok';
    back.innerHTML = `<div class="askbox" role="alertdialog" aria-modal="true" aria-labelledby="askOkT"><h2 id="askOkT">${esc(title)}</h2><div class="askbody">${html}</div>
      <p class="small muted" style="margin:0">押したあとは取り消せません。</p>
      <div class="askbtns"><button class="btn" type="button" id="askNo">やめる</button><button class="btn ${danger ? 'danger' : 'primary'}" type="button" id="askYes">${esc(okLabel)}</button></div></div>`;
    const done = v => { back.remove(); document.removeEventListener('keydown', key, true); res(v); };
    const key = e => { if (e.key === 'Escape') { e.preventDefault(); done(false); } };
    back.addEventListener('click', e => { if (e.target === back) done(false); });
    document.body.appendChild(back);
    back.querySelector('#askNo').addEventListener('click', () => done(false));
    back.querySelector('#askYes').addEventListener('click', () => done(true));
    document.addEventListener('keydown', key, true);
    back.querySelector('#askNo').focus();
  });
}
const askWhat = r => `<dl class="askkv"><dt>件名</dt><dd>${esc(r.title)}</dd><dt>番号</dt><dd>${esc(no(r))}・${esc(r.type_name || '')}</dd><dt>申請した人</dt><dd>${esc(P(r.owner_id).name || '')}</dd>${r.amount != null ? `<dt>金額</dt><dd>${esc(yen(r.amount))}</dd>` : ''}</dl>`;
function askDecide(r, a, comment) {
  const c = cur(r), fin = a === 'approve' && finalsHere(r) && isChairStep(c), last = a === 'approve' && finalsHere(r);
  if (a === 'approve') {
    const rt = routeOf(r.id), nx = rt[r.stage + 1];
    const tail = fin ? '<p><b>あなたが最後の人です。承認すると、この申請は決裁されます。</b></p>'
      : last ? '<p><b>あなたが最後の人です。承認すると、申請した人にお知らせが届きます。</b></p>'
      : c && c.mode === 'all' && pendingOf(r, c).length > 1 ? '<p>確認すると、この段（合議）のほかの人の確認を待ちます。</p>'
      : nx ? `<p>承認すると、次の${esc(nx.label)}（${esc(names(nx.approver_ids))}）へ回ります。</p>` : '';
    return askOk(fin ? '決裁しますか' : c && c.mode === 'all' ? '確認しますか（合議）' : '承認しますか', askWhat(r) + tail, fin ? 'はい、決裁する' : c && c.mode === 'all' ? 'はい、確認した' : 'はい、承認する', false);
  }
  if (a === 'back') return askOk('差し戻しますか', askWhat(r) + `<p>申請した人に、次の理由つきで戻します。</p><p class="askcm">${esc(comment)}</p>`, 'はい、差し戻す', false);
  return askOk('却下しますか', askWhat(r) + `<p><b>却下すると、この申請はここで終わりです</b>（直して出し直すことはできません）。理由：</p><p class="askcm">${esc(comment)}</p>`, 'はい、却下する', true);
}
const waitingForMe = () => S.ringi.filter(myTurn);
const names = ids => ids.map(i => P(i).name).join('・');
const sanNames = ids => ids.map(i => P(i).name + 'さん').join('・');
// いまの番の席が空（12/12 あがさん）：席を空にすると前に座っていた人は承認できず、次の人が座るまで止まる。その間は名前の代わりにこう出す
const seatGone = c => !!c && !(c.approver_ids || []).length;
// 席には人がいるのに押せる人がいない（座っているのが申請した本人）ときは、「席が空」とは書かない
const seatSelf = c => seatGone(c) && !c.use_boss && (c.posts || []).length > 0 && c.posts.every(p => S.posts.find(q => q.id === p)?.holder_id);
const goneText = c => (seatSelf(c) ? `${c.label}の段を承認できる人がいません（その席に座っているのが申請した本人のため）` : `${c.label}の席が空いています`);
const goneShort = c => (seatSelf(c) ? `${c.label}を承認できる人がいません` : `${c.label}の席が空`);
const turnNames = ids => (ids && ids.length ? sanNames(ids) : '空いている席');
const filesOf = rid => S.files.filter(f => f.ringi_id === rid).sort((a, b) => a.id - b.id);
const stampedAny = r => routeOf(r.id).some(x => x.stamped_by);
// 12/10 あがさん：事務局長だけの「理事長に一任」。事務局長の段で、あとに理事長の段があるときだけ。返すのは飛んでいく先（理事長の段）
const postIdsNamed = nm => S.posts.filter(p => p.name === nm).map(p => p.id);
const canIchinin = r => {
  const c = cur(r); if (!c || c.mode !== 'any' || !c.approver_ids.includes(S.me.id)) return null;
  if (!S.posts.some(p => p.holder_id === S.me.id && p.name === '事務局長')) return null;
  const jk = postIdsNamed('事務局長'); if (!(c.label.includes('事務局長') || (c.posts || []).some(x => jk.includes(x)))) return null;
  const rj = postIdsNamed('理事長'); return routeOf(r.id).find(x => x.step_no > c.step_no && (x.posts || []).some(p => rj.includes(p))) || null;
};
// ログインは一人ひとり（12/12 あがさん：部署の共用アカウントはやめた）
const isMine = r => r.owner_id === S.me.id || r.filer_id === S.me.id;
// 申請者の横に出す「だれが出したか」（代わりに申請・上長として訂正）
const viaText = (r, withDept) => { if (r.filer_id === r.owner_id) return ''; const f = P(r.filer_id), who = withDept ? `${f.name}（${f.dept}）` : f.name;
  return `${who}が代わりに申請`; };
// 添付を付け外しできるのは、本人だけ（差し戻し中・まだだれも印を押していない間）。代わりに申請した人は出した直後（10分）だけ（12/5）
const canChangeFiles = r => (canEditFor(r) && (r.status === 'back' || (r.status === 'wait' && !stampedAny(r))))
  || (r.filer_id === S.me.id && r.status === 'wait' && !stampedAny(r) && Date.now() - Date.parse(r.updated_at) < 10 * 60e3);
// 全体の一覧で見られる申請：すべて（all）／稟議・購入（all_money）／休み・勤務・届け出（all_work）。理事への報告は「すべて」の人だけ
const LIST_GRP = { all_money: ['お金・購入', '出張・研修'], all_work: ['休み・勤務', '届け出'] };
// 種類が、どの一覧で見られるか（list_key があればそちら。親睦会は経理。12/6）
const listKeyOf = t => t ? (t.list_key || Object.keys(LIST_GRP).find(k => LIST_GRP[k].includes(t.grp)) || null) : null;
const listAny = () => can('all') || can('all_money') || can('all_work');
const buyAny = () => can('all') || can('all_money') || S.types.some(t => t.purchase && myTag(t));
const logAny = () => listAny() || S.types.some(t => myTag(t));
// 届く部署（12/6 あがさん）：申請の種類に付けた部署の人は、その種類を見るだけで見られる（その部署だけ）
//   notify＝決裁されたらお知らせと受け箱に届く／see_wait＝申請中も含めて見て探せる（OFF なら決裁されたものだけ）
//   early＝申請が出た時点で（決裁の前に）受け箱とお知らせに届き、申請中も見られる。取りやめ（差し戻し・却下・取り下げ）も届く（12/12 あがさん。案14）
const tagsOf = t => (S.typeDepts || []).filter(x => t && x.type_id === t.id);
const myTag = t => !!t && !t.report ? (S.typeDepts || []).find(x => x.type_id === t.id && x.dept_id === S.me.dept_id) || null : null;
const tagSees = r => { const g = myTag(T(r.type_id)); return !!g && (['ok', 'fx'].includes(r.status) || g.see_wait || g.early); };
// 入職・退職の手続きの届く部署（12/12 あがさん。案14）：自分の部署が付いている手続きの種類（見るだけ）
const procTagKinds = () => ['入職', '退職'].filter(k => (S.procDepts || []).some(x => x.kind === k && x.dept_id === S.me?.dept_id));
const hrNavOn = () => can('hr') || procTagKinds().length > 0;   // 入職・退職の手続きは本人には見せない（12/16 あがさん）
const canListType = t => !!t && (can('all') || (!t.report && ((!!listKeyOf(t) && can(listKeyOf(t))) || !!myTag(t))));
// 課の受け箱：自分の部署が「届く部署」になっている種類がある人に出す
const vbTypes = () => S.types.filter(t => t.in_use !== false && !!myTag(t));
const vbAny = () => S.vbReady && (S.vbox.length > 0 || vbTypes().length > 0);
const vbNew = () => !S.vbReady ? 0 : S.vbNewN != null ? S.vbNewN : S.vbox.filter(x => !x.seen_at && R(x.ringi_id)).length;
const vbTitle = () => `${P(S.me.id).dept || '課'}の受け箱`;
// 「使える機能」の一覧で見られる（届く部署のタグは入れない）。催促・回覧に回すのボタンはこちらだけを見る（12/13：届く部署の人は見るだけ）
const listPerm = r => can('all') || (!T(r.type_id)?.report && !!listKeyOf(T(r.type_id)) && can(listKeyOf(T(r.type_id))));
const canList = r => listPerm(r) || (!T(r.type_id)?.report && tagSees(r));
// 自分用の印（12/6 あがさん）：付けた本人にしか見えない
const MARKS = [['star', '重要', '★'], ['check', 'あとで確認', '確'], ['todo', 'あとで作業する', '作'], ['done', '作業済み', '済']];
const marksOf = id => (S.marks || []).filter(m => m.ringi_id === id).map(m => m.mark);
const markBtns = (r, sm) => S.marksReady ? `<span class="mkbar" role="group" aria-label="自分用の印">${MARKS.map(([k, l, ic]) => { const on = marksOf(r.id).includes(k);
  return `<button type="button" class="mk mk-${k}${on ? ' on' : ''}${sm ? ' sm' : ''}" data-mk="${k}" data-rid="${r.id}" aria-pressed="${on}" title="${l}${on ? '（押すと外す）' : ''}"><span aria-hidden="true">${ic}</span>${sm ? '' : l}</button>`; }).join('')}</span>` : '';
const canSeeFiles = r => isMine(r) || canList(r) || routeOf(r.id).some(x => x.approver_ids.includes(S.me.id) || x.stamped_by === S.me.id)
  || (S.flowReady && S.circ.some(c => c.ringi_id === r.id && c.staff_id === S.me.id));
const decidedAt = r => r.status === 'ok' ? r.updated_at : null;
// 申請番号（12/5）：「種類の字＋年度＋連番」（購2026-0001）、訂正は枝番（-2・-3）。データの側で付ける。貼り直す前の形は R-0001
const no = r => (r && r.doc_no) || (R(r && r.id) || {}).doc_no || 'R-' + String(r && r.id).padStart(4, '0');
const canProxy = () => !!S.me.is_boss;   // 代わりに申請できるのは上長だけ（12/6 総務の特別扱いをなくした）
// 使える機能：データの側で決まったもの（my_perms）。まだ届いていないときは、どれも使えない
const isAdmin = () => can('perm');   // 全体の管理者（12/6）
const can = k => S.myPerms ? S.myPerms.includes(k) : k === 'stress' ? (S.hrRoles || []).some(x => x.staff_id === S.me.id && x.role === 'stress') : false;
const myBossDepts = () => S.posts.filter(p => p.holder_id === S.me.id && p.is_boss).map(p => p.dept_id);
// ---- 有給の残り（今年度に付いた日数＋繰り越し−前に使った日数−決裁された有給。データの側と同じ数え方）
const num = x => Number(x || 0);
const dtxt = n => (Math.round(n * 1000) / 1000).toString();
function leaveDays(details) {
  const v = k => ((details || []).find(d => d.k === k) || {}).value || '';
  const f = v('from'); if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) return 0;
  let t = v('to'); if (!/^\d{4}-\d{2}-\d{2}$/.test(t) || t < f) t = f;
  const n = Math.round((atOf(t, '12:00') - atOf(f, '12:00')) / DAY) + 1;
  const how = v('how') || '1日';
  if (/半日$/.test(how)) return 0.5 * n;
  if (how === '時間単位') {
    const h = v('hours').replace(/[０-９：]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
    const m = /(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/.exec(h); if (!m) return 0;
    return Math.max(0, Math.round(((+m[3] * 60 + +m[4]) - (+m[1] * 60 + +m[2])) / 60 / 8 * 1000) / 1000);
  }
  return n;
}
// 読んである申請だけで足した有給の日数（skipId の申請は除く）
function leaveLocal(sid, g, skipId) {
  const inP = r => { const f = dval(r, 'from'); return f >= g.from_d && f <= g.to_d; };
  const rs = S.ringi.filter(r => r.owner_id === sid && rcode(r) === 'leave' && r.id !== skipId && inP(r));
  // 申請中の訂正（12/5）は、元の申請（決裁済みで数えている分）との差だけ
  const base = r => r.status === 'wait' && r.fix_of && r.fix_of !== skipId && R(r.fix_of)?.status === 'ok' ? leaveDays(R(r.fix_of).details) : 0;
  const sum = st => rs.filter(r => r.status === st).reduce((a, r) => a + leaveDays(r.details) - base(r), 0);
  return { used: sum('ok'), wait: sum('wait') };
}
const r6 = x => Math.round(x * 1e6) / 1e6;
function leaveStat(sid, skipId) {
  const g = S.leave.find(x => x.staff_id === sid); if (!g) return null;
  let used, wait;
  if (S.leaveSums) {   // 要る分だけ読んでいるとき（12/12）：合計はデータの側で足したもの。いま直している申請の分だけ、読んである申請から引く
    const sv = S.leaveSums[sid] || [0, 0, 0], all = leaveLocal(sid, g, null), skip = skipId == null ? all : leaveLocal(sid, g, skipId);
    used = r6(num(sv[0]) - (all.used - skip.used)); wait = r6(num(sv[1]) - (all.wait - skip.wait));
  } else ({ used, wait } = leaveLocal(sid, g, skipId));
  const total = num(g.granted) + num(g.carried), taken = num(g.taken_prior) + used;
  return { g, total, granted: num(g.granted), carried: num(g.carried), prior: num(g.taken_prior), used, wait, taken, left: total - taken, after: total - taken - wait };
}

// ---- 年度（4月はじまり）
const fyOf = ymd => +ymd.slice(5, 7) >= 4 ? +ymd.slice(0, 4) : +ymd.slice(0, 4) - 1;
const curFy = () => fyOf(todayYmd());
// お金を出す部署：物品購入で「購入部署」を選んでいればその部署、なければ申請した人の部署
// 職員を選ぶ欄（12/12 あがさん：院内メールのあて先と同じ選び方）。値は「職員番号 氏名（部署・役職）」で残す（印刷にもそのまま出る）
const staffLabel = x => `${x.staff_no || ''} ${x.name}（${x.dept || ''}${titleOf(x) ? '・' + titleOf(x) : ''}）`.trim();
const staffPickChip = (k, val) => val ? `<span class="chip spchip">${esc(val.replace(/^\d+\s*/, ''))}<button type="button" data-spclear="${esc(k)}" aria-label="選び直す">${icon('x')}</button></span>` : '';
function staffPick(k, val) {
  return `<input type="hidden" id="fd_${esc(k)}" data-fd="${esc(k)}" value="${esc(val || '')}"><div class="spick" id="sp_${esc(k)}">${staffPickChip(k, val)}
    <input class="spin" id="spq_${esc(k)}" data-spq="${esc(k)}" placeholder="名前か職員番号を入れて選ぶ" autocomplete="off" ${val ? 'hidden' : ''}><div class="mhits sphits" id="sph_${esc(k)}" hidden></div></div>`;
}
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.spq; if (!k) return;
  const q = e.target.value.replace(/\s/g, ''), box = $(`#sph_${k}`); if (!box) return;
  const hits = q ? S.staff.filter(x => (x.name.replace(/\s/g, '').includes(q) || String(x.staff_no || '').startsWith(q) || (x.dept || '').includes(q))).slice(0, 8) : [];
  box.innerHTML = hits.map(x => `<button type="button" class="mhit" data-spset="${esc(k)}" data-id="${x.id}"><b>${esc(x.name)}</b><span class="sub">${esc(x.staff_no || '')}・${esc(x.dept || '')}${titleOf(x) ? '・' + esc(titleOf(x)) : ''}</span></button>`).join('') || (q ? '<p class="sub" style="margin:4px 8px">見つかりません</p>' : '');
  box.hidden = !q;
});
document.addEventListener('compositionend', e => { if (e.target.dataset && e.target.dataset.spq) e.target.dispatchEvent(new Event('input', { bubbles: true })); });
document.addEventListener('click', e => {
  const b = e.target.closest('[data-spset],[data-spclear]'); if (!b) return;
  const k = b.dataset.spset || b.dataset.spclear, h = $(`#fd_${k}`), q = $(`#spq_${k}`), box = $(`#sph_${k}`); if (!h) return;
  h.value = b.dataset.spset ? staffLabel(P(b.dataset.id)) : '';
  $(`#sp_${k}`).querySelector('.spchip')?.remove();
  if (h.value) q.insertAdjacentHTML('beforebegin', staffPickChip(k, h.value));
  q.value = ''; q.hidden = !!h.value; box.hidden = true; box.innerHTML = '';
  if (!h.value) q.focus();
  if (typeof updateForm === 'function' && $('#nf')) updateForm(false);
});
// 申請を書いている途中の購入部署（選んでいなければ申請する人の部署）
const formBuyDept = (details, owner) => (S.depts.find(x => x.name === dval({ details }, 'buydept')) || {}).id || P(owner).dept_id;
const bar = (used, wait, total) => { const pc = x => total > 0 ? Math.min(100, Math.max(0, x / total * 100)) : 0; const u = pc(used), w = Math.min(100 - u, pc(wait));
  return `<span class="bbar ${used + wait > total ? 'over' : ''}" aria-hidden="true"><i class="u" style="width:${u}%"></i><i class="w" style="width:${w}%"></i></span>`; };

const proxyTargets = () => S.staff.filter(s => s.id !== S.me.id && deptChain(s.dept_id).some(d => myBossDepts().includes(d)));

const TABLES = ['staff', 'ringi_types', 'route_steps', 'ringi', 'ringi_route', 'ringi_log', 'notices', 'depts', 'posts', 'ringi_files', 'shifts', 'work', 'leave_grant',
  'ringi_signs', 'ringi_circ', 'ot_hist', 'bulletins', 'bulletin_reads', 'resources', 'bookings', 'docs', 'doc_versions', 'ask_log',
  'staff_hr', 'leave_auto_log', 'wish_months', 'shift_wishes', 'sites', 'hr_procs', 'contracts', 'licenses', 'surveys', 'survey_done', 'hr_roles', 'stress_runs', 'stress_results',
  'dorms', 'dorm_rooms', 'dorm_stays', 'dorm_ins'];
const HR_TABLES = TABLES.slice(TABLES.indexOf('staff_hr'), TABLES.indexOf('stress_results') + 1);
// ---------------------------------------------------------------- 読む範囲（12/12 あがさん：900人・何年分たまっても待たせない）
// 人もデータも少ない間は、前と同じに全部を1回で読む（データの側が決める）。増えると、データの側が「頼まれた範囲だけ」を返す形に自動で切り替わり、
// 返事に win（渡した範囲）が付く。そのときだけ、画面ごとに要る範囲をここで決めて、足りなければ読み足す。見られる人・直せる人は変わらない（減るのは1回に読む量だけ）。
//   申請：自分にかかわるもの（自分の・自分の番・自分が押した）と、この3か月に動いたもの。申請中・差し戻し中はいつも全部。古いものは「もっと前の分も読む」で読む
//   打刻・予定：自分の分はこの3か月。ほかの人の分は、開いた部署・月の分だけ
//   有給の残り・時間外の合計：データの側で足した数（leave_sums・ot_sums）を使う（前は1年分の申請を画面で足していた）
const WIN_FORCE = (() => { try { return new URLSearchParams(location.search).get('win') === '1'; } catch (_) { return false; } })();   // 試験用：データが少なくても「要る分だけ」の形で動かす
const WIDE_VIEWS = ['all', 'sub', 'buy', 'vbox', 'archive', 'worklog', 'export', 'nikkei'];   // 自分にかかわらない（見られるだけの）申請も並べる画面
const OLD_VIEWS = ['list', 'done', 'all', 'sub', 'buy', 'vbox', 'archive'];   // 「もっと前の分も読む」を出す画面
const WIN = { asked: null, busy: false, older: null, miss: new Set(), far: new Set(), failKey: '' };   // miss＝名指しで読んでも渡らなかった申請（見られない）、far＝名指しで読み足した申請
const winReset = () => { WIN.asked = WIN.older = null; WIN.busy = false; WIN.miss = new Set(); WIN.far = new Set(); WIN.failKey = ''; S.win = null; };
// 読むときに頼む範囲＝いまの画面に要る範囲（まだ全部読む形のとき・ログインの直後は、何も付けない）
function winAsk() { let n = {}; try { if (S.me && S.win) n = winNeed(); } catch (_) { n = {}; } if (WIN_FORCE) n.force = true; return n; }
// 終わった（決裁済み・却下・取り下げ）申請をどこまでさかのぼって読むか。
//   申請を並べる一覧（わたしの申請・承認した履歴・全体の一覧・受け箱など）と、申請を書く画面（前の申請を写す・前に入れた言葉の候補）＝3か月
//   ホームなどほかの画面＝35日（今月の承認の数・近ごろの申請が分かれば足りる）
//   一覧の下の「もっと前の分も読む」を押すたびに、1年 → 全部 と広がる（WIN.older＝いま何段目か）
const OLD_STEPS = [35, 92, 366, 'all'];
const oldStep0 = v => OLD_VIEWS.includes(v) ? 1 : 0;
const oldStep = v => OLD_VIEWS.includes(v) ? Math.max(oldStep0(v), WIN.older || 0) : 0;
const winFrom = v => { const k = OLD_STEPS[oldStep(v)]; return k === 'all' ? 'all' : addDays(todayYmd(), -k); };
// いまの画面に要る範囲
function winNeed() {
  // 終わった申請をどこまでさかのぼるか（winFrom）。申請中・差し戻し中はどの画面でも全部
  const t = todayYmd(), v = S.view, n = { wide: WIDE_VIEWS.includes(v), stuck: false, r_from: v === 'new' ? null : winFrom(v), w_from: null, team: null, r_ids: [],
    perm: v === 'perm', nk: v === 'nikkei' };   // 「使える機能」の表・日計表を付けられる人は、その画面のときだけ
  if (v === 'nikkei') n.r_from = 'all';                                        // 支払に選ぶ「まだ払っていない決裁済み」は、古いものも要る
  if (v === 'export') n.r_from = EX.from || 'all';                             // 書き出しは、選んだ日から（選んでいなければ全部）
  if (v === 'worklog') { const f = WL.from || ymdOf(Date.now() - 30 * DAY); if (f < addDays(t, -35)) n.r_from = f; }   // 作業ログ：選んだ期間のはじめから
  if (['home', 'todo', 'wait'].includes(v) && can('all')) n.stuck = true;      // 止まっている申請の一覧（全部見られる人）
  const ym = curMonth(), m0 = `${ym}-01`, m1 = monthDays(ym).slice(-1)[0];
  if ((v === 'work' || v === 'team') && addDays(m0, -45) < addDays(t.slice(0, 8) + '01', -80)) n.w_from = addDays(m0, -45);   // 前の月を開いたとき
  if (S.workReady && canTeam()) {
    const ds = teamDepts(), did = S.teamDept && ds.some(d => d.id === S.teamDept) ? S.teamDept : ds[0]?.id;
    if (v === 'team' && did) n.team = { from: addDays(m0, -45), to: m1 > t ? m1 : t, depts: [did] };                  // 部署の勤務表：その部署・その月（続けて勤務を数えるので少し前から）
    else if (v === 'ot') n.team = { from: addDays(t.slice(0, 8) + '01', -45), to: monthDays(t.slice(0, 7)).slice(-1)[0], depts: 'all' };   // 働き方の見張り：見られる人みんなの今月
    else if (did && (v === 'home' || v === 'work')) n.team = { from: t, to: t, depts: [did] };                         // 部署の今日
  }
  // 読んでいない古い申請を開いた（通知・メールなどから）。開いている間は、読み直しても同じものを名指しで頼む
  if (S.open && !WIN.miss.has(S.open) && (!R(S.open) || WIN.far.has(S.open))) n.r_ids = [S.open];
  return n;
}
// 前に頼んだ範囲 a が、いま要る範囲 n をおおっているか
function winCovers(a, n) {
  if (!a) return false;
  const rf = x => x === 'all' ? '0000' : x || addDays(todayYmd(), -92);
  if (n.wide && !a.wide) return false;
  if (n.stuck && !a.stuck) return false;
  if ((n.perm && !a.perm) || (n.nk && !a.nk)) return false;
  if (rf(a.r_from) > rf(n.r_from)) return false;
  if (n.w_from && !(a.w_from && a.w_from <= n.w_from)) return false;
  if (n.team) { const g = a.team; if (!g || g.from > n.team.from || g.to < n.team.to) return false;
    if (g.depts !== 'all' && (n.team.depts === 'all' || !n.team.depts.every(d => g.depts.includes(d)))) return false; }
  return n.r_ids.every(id => (a.r_ids || []).includes(id));
}
// 足りなければ読み足す。読み終わったら描き直す。true＝そのまま描いてよい
function winEnsure() {
  if (!S.win || !S.me) return true;
  const n = winNeed();
  if (winCovers(WIN.asked, n)) return true;
  // ホームなどの「部署の今日」「止まっている申請」は横の小さな箱なので、待たせずに先に描き、読めたら描き直す。一覧・勤務表など、それが中身の画面は読んでから描く
  const side = ['home', 'todo', 'wait', 'work'].includes(S.view) && winCovers(WIN.asked, Object.assign({}, n, { team: null, stuck: false }));
  const key = JSON.stringify(n);
  if (WIN.busy) return side;
  if (WIN.failKey === key) return true;   // 同じ範囲をもう1回頼んでもだめだったときは、あるもので描く（ぐるぐる回らないように）
  WIN.busy = true;
  loadAll().then(() => {
      n.r_ids.forEach(id => {
        if (R(id)) { WIN.far.add(id); if (S.open === id) openSeen(id); }                       // 読み足せた → そのまま開く
        else { WIN.miss.add(id); if (S.open === id) { S.open = null; toast(NO_SEE); } }         // 名指しで頼んでも渡らない＝見られる人に入っていない
      });
      if (!winCovers(WIN.asked, n)) WIN.failKey = key; },
    () => { WIN.failKey = key; if (n.r_ids.includes(S.open)) S.open = null; toast('読み込めませんでした。少し待ってからもう一度お試しください'); })
    .finally(() => { WIN.busy = false; if (!side || !$('#nf')) render(); });   // 書きかけの申請があるときは、横の箱のためだけに描き直さない
  return side;
}
const winLoading = () => `<div class="winload" role="status" aria-live="polite"><span class="spin" aria-hidden="true"></span>読み込んでいます…</div>`;
// 一覧の下に出す「もっと前の分も読む」（要る分だけ読んでいるときだけ）
function olderBar() {
  if (!S.win || !OLD_VIEWS.includes(S.view)) return '';
  const f = S.win.r_from, k = oldStep(S.view);
  if (f === 'all' || k >= OLD_STEPS.length - 1) return `<div class="older"><span class="sub">古い申請もすべて読み込んであります。</span></div>`;
  const nx = OLD_STEPS[k + 1];
  return `<div class="older"><span class="sub">申請中・差し戻し中のものはすべて、決裁済みなど終わったものは <b class="num">${f.slice(0, 4) !== todayYmd().slice(0, 4) ? `${f.slice(0, 4)}年` : ''}${md(f)}</b> から後に動いたものを出しています。もっと前のものを探すときは、右のボタンで読み足してください。</span>
    <button class="btn sm" type="button" data-a="older" data-k="${k + 1}">${icon('hist')}もっと前の分も読む（${nx === 'all' ? '全部' : nx === 366 ? '1年前まで' : '3か月前まで'}）</button></div>`;
}
// 画面に要るものを読む。ふだんは「まとめて読む」手続き（load_all）で1回だけたのむ。
// Supabase に貼り直す前（手続きがまだない）ときだけ、表を3本ずつ順に読む（無料枠のサーバーの受け口があふれないように）。
async function loadAll() {
  let data = null;
  if (S.oneLoad !== false) {
    const ask = winAsk();
    const read = () => S.winOld ? sb.rpc('load_all') : sb.rpc('load_all', { p: ask });
    let r = await read();
    // 混み合っていて受付が「少し待って」（503）と返したときは、少し待って自動で読み直す（読むだけなので、何回送っても同じ）。6回まで、だんだん間をあける
    for (let i = 1; i <= 6 && r.error && r.status === 503; i++) { await new Promise(ok => setTimeout(ok, 1000 * i + Math.random() * 3000 * i)); r = await read(); }
    if (r.error && !S.winOld && (['PGRST202', '42883'].includes(r.error.code) || r.status === 404)) { r = await sb.rpc('load_all'); if (!r.error) S.winOld = true; }   // 貼り直す前のデータベース
    if (!r.error) { data = r.data; S.oneLoad = true; S.win = (data && data.win) || null; WIN.asked = S.win ? ask : null; }
    else if (['PGRST202', '42883'].includes(r.error.code) || r.status === 404) S.oneLoad = false;
    else throw new Error(`load_all：${r.error.code || r.status || ''} ${r.error.message || ''}`);
  }
  if (data) {
    S.filesReady = S.workReady = S.extraReady = true;
    // 合議・回覧・購入・時間外の見張り、お知らせ・予約・文書・窓口は、今回の貼り直しのあとから
    S.flowReady = 'ringi_signs' in data; S.boardReady = 'bulletins' in data;
    // 人事・手続きは、今回の貼り直しのあとから
    S.hrReady = 'staff_hr' in data;
    // 職員寮の火災保険も、今回の貼り直しのあとから
    S.dormReady = 'dorms' in data;
    // 使える機能（全体の管理者が○を付け外しする）も、今回の貼り直しのあとから
    S.permReady = 'perm_features' in data;
    // 申請の下書き・物品購入の買った記録も、今回（12/1）の貼り直しのあとから
    S.draftReady = 'ringi_drafts' in data; S.drafts = data.ringi_drafts || []; S.settings = data.app_settings || [];
    // 勤務の予定（勤務表）と月末の本人確認も、今回（12/1）の貼り直しのあとから
    S.planReady = 'work_plan' in data; S.plans = data.work_plan || []; S.confirms = data.month_confirm || [];
    // 出張の手配を頼む旅行代理店も、今回（12/1）の貼り直しのあとから（それまでは画面の中の見本の宛先）
    S.tripReady = 'travel_agents' in data; S.agents = data.travel_agents || [];
    // 院内メール（12/2）も、今回の貼り直しのあとから。届くのは自分が送った・受け取ったものだけ
    S.mailReady = 'mails' in data; S.mails = data.mails || []; S.mailTo = data.mail_to || []; S.mailFiles = data.mail_files || []; S.mailAdmin = data.mail_admin === true;
    // 部署のお知らせ（12/17）も、今回の貼り直しのあとから。届くのは同じ部署の分と自分が出した分だけ
    S.dnReady = 'dept_notes' in data; S.dn = data.dept_notes || []; S.dnHist = data.dept_note_hist || []; S.dnReads = data.dept_note_reads || []; S.dnCounts = data.dept_note_counts || [];
    S.mailReact = data.mail_react || []; S.mailGroups = data.mail_groups || []; S.mailFlags = data.mail_flags || []; S.mailDrafts = data.mail_drafts || []; S.mailPhrases = data.mail_phrases || [];
    // 年末調整（試し）も、今回（12/1）の貼り直しのあとから
    S.nmReady = 'nm_decl' in data; S.nmP = data.nm_periods || []; S.nmD = data.nm_decl || []; S.nmH = data.nm_hist || [];
    // 受付の日計表（12/3）も、今回の貼り直しのあとから。届くのは付ける・確かめる人だけ
    S.nkReady = 'nikkei_days' in data; S.nkWins = data.nikkei_windows || []; S.nkItems = data.nikkei_items || []; S.nkDays = data.nikkei_days || []; S.nkLines = data.nikkei_lines || []; S.nkPays = data.nikkei_pays || [];
    S.nkRevs = data.nikkei_revs || []; S.nkPeople = data.nikkei_people || [];
    // 課の受け箱（12/6 あがさん）：決裁された申請が、その種類を見る課（届く部署に付けた課）の人に届く
    S.vbReady = 'view_inbox' in data; S.vbox = data.view_inbox || [];
    // 車両管理（12/17）も、今回の貼り直しのあとから。台帳は「車両管理」の人だけ、知らせは自分あての分だけ届く
    S.carReady = 'cars' in data; S.cars = data.cars || []; S.carWatch = data.car_watch || []; S.carFiles = data.car_files || []; S.carAlerts = data.car_alerts || [];
    // 要る分だけ読んでいるとき：有給・時間外の合計と、受け箱の新しい数は、データの側で数えたもの
    S.leaveSums = S.win ? data.leave_sums || {} : null; S.otSums = S.win ? data.ot_sums || {} : null; S.vbNewN = S.win && data.vb_new != null ? +data.vb_new : null;
    // よくある質問（12/11）も、今回の貼り直しのあとから
    S.faqReady = 'ask_faq' in data; S.faqs = data.ask_faq || [];
    // 所属長がまとめて出した自分の時間外（12/11）：申請は見せず、勤務の実績に日・時間だけ出す
    S.otMine = (data.boss_ot || []).map((x, i) => ({ id: -(i + 1), type_id: x.type_id, type_name: '時間外勤務', status: 'ok', owner_id: x.owner_id, details: x.details || [], by_boss: true }));
    S.typeDepts = data.type_depts || []; S.procDepts = data.proc_depts || []; S.procReady = 'proc_depts' in data; S.marksReady = 'ringi_marks' in data; S.marks = data.ringi_marks || [];
    S.permF = data.perm_features || []; S.myPerms = Array.isArray(data.my_perms) ? data.my_perms : null; S.permData = data.perm || null;
    // 機能のスイッチ（12/5）：全体で OFF の機能は、まだ貼り直していないときと同じように画面から消す
    S.feats = Array.isArray(data.app_features) ? data.app_features : null;
    if (featOff('kintai')) { S.workReady = false; S.planReady = false; }
    if (featOff('tetsuzuki')) S.hrReady = false;
    if (featOff('nenmatsu')) S.nmReady = false;
    if (featOff('mail')) S.mailReady = false;
    if (featOff('board')) S.boardReady = false;
    if (featOff('dnote')) S.dnReady = false;
    if (featOff('nikkei')) S.nkReady = false;
    if (featOff('dorm')) S.dormReady = false;
    if (featOff('car')) S.carReady = false;
  } else {
    const res = [];
    for (let i = 0; i < TABLES.length; i += 3) res.push(...await Promise.all(TABLES.slice(i, i + 3).map(t => sb.from(t).select('*'))));
    const ix = t => TABLES.indexOf(t);
    const soft = (...ts) => { const ok = ts.every(t => !res[ix(t)].error); if (!ok) ts.forEach(t => res[ix(t)] = { data: [] }); return ok; };
    // 添付・勤怠・便利な機能の表は、Supabase に貼り直すまではまだない。そのときも残りは使えるようにする。
    S.filesReady = soft('ringi_files');
    S.workReady = soft('shifts', 'work');
    S.extraReady = soft('leave_grant');
    S.flowReady = soft('ringi_signs', 'ringi_circ', 'ot_hist');
    S.boardReady = soft('bulletins', 'bulletin_reads', 'resources', 'bookings', 'docs', 'doc_versions', 'ask_log');
    S.hrReady = soft(...HR_TABLES);
    S.dormReady = soft('dorms', 'dorm_rooms', 'dorm_stays', 'dorm_ins');
    S.planReady = false; S.plans = []; S.confirms = [];
    S.carReady = false; S.cars = []; S.carWatch = []; S.carFiles = []; S.carAlerts = [];
    S.vbReady = false; S.vbox = []; S.typeDepts = []; S.procDepts = []; S.procReady = false; S.marksReady = false; S.marks = [];
    S.win = null; WIN.asked = null; S.leaveSums = S.otSums = S.vbNewN = null;
    S.faqReady = false; S.faqs = []; S.otMine = [];
    S.nkReady = false; S.nkWins = []; S.nkItems = []; S.nkDays = []; S.nkLines = []; S.nkPays = []; S.nkRevs = []; S.nkPeople = [];
    S.dnReady = false; S.dn = []; S.dnHist = []; S.dnReads = []; S.dnCounts = [];
    S.mailReady = false; S.mails = []; S.mailTo = []; S.mailFiles = []; S.mailAdmin = false; S.mailReact = []; S.mailGroups = []; S.mailFlags = []; S.mailDrafts = []; S.mailPhrases = [];
    const bad = res.map((r, i) => r.error ? `${TABLES[i]}：${r.error.code || r.error.status || ''} ${r.error.message || ''}` : null).filter(Boolean);
    if (bad.length) throw new Error(bad.join(' ／ '));
    data = Object.fromEntries(TABLES.map((t, i) => [t, res[i].data || []]));
  }
  const g = t => data[t] || [];
  [S.staff, S.types, S.steps, S.ringi, S.route, S.log, S.notices, S.depts, S.posts, S.files, S.shifts, S.work, S.leave,
   S.signs, S.circ, S.otHist, S.bul, S.bulReads, S.res, S.book, S.docs, S.docv, S.asks,
   S.hr, S.leaveLog, S.wishMonths, S.wishes, S.sites, S.procs, S.contracts, S.lics, S.surveys, S.svDone, S.hrRoles, S.stressRuns, S.stress,
   S.dorms, S.dRooms, S.dStays, S.dIns] = TABLES.map(g);
  S.res.sort((a, b) => a.sort - b.sort || a.id - b.id);
  S.docs.sort((a, b) => a.sort - b.sort || a.id - b.id);
  S.bul.sort((a, b) => b.id - a.id);
  S.asks.sort((a, b) => b.id - a.id);
  S.shifts.sort((a, b) => a.sort - b.sort);
  S.depts.sort((a, b) => a.sort - b.sort || a.id - b.id);
  S.posts.sort((a, b) => a.sort - b.sort || a.id - b.id);
  const D = Object.fromEntries(S.depts.map(d => [d.id, d]));
  S.staff.forEach(s => {
    s.dept = D[s.dept_id]?.name || '';
    const held = S.posts.filter(p => p.holder_id === s.id);
    s.is_boss = held.some(p => p.is_boss);
    s.post_title = held.map(p => p.name).join('・');
  });
  S.staff.sort((a, b) => a.sort - b.sort);
  S.staffAll = S.staff;
  { const os = JSON.stringify([S.posts, S.steps, S.depts.map(d => [d.id, d.parent_id, d.boss_all]), S.staff.map(s => [s.id, s.dept_id, s.sort, s.staff_no])]);
    if (os !== RP.org) { RP.org = os; RP.memo.clear(); RP.fail = ''; } }
  if (S.me) S.me = S.staffAll.find(s => s.id === S.me.id) || S.me;
  S.types.sort((a, b) => a.sort - b.sort || a.id - b.id);
  S.ringi.sort((a, b) => b.id - a.id);
  // 決裁のあとの訂正（12/5）：訂正前の形（fx）は一覧・合計・勤務表に出さない。申請を開いたときだけ見る
  S.fixReady = S.ringi.some(r => 'fix_of' in r);
  S.ringiOld = S.ringi.filter(r => r.status === 'fx'); S.ringi = S.ringi.filter(r => r.status !== 'fx');
  S.notices.sort((a, b) => b.id - a.id);
}

// 送り直してよい失敗か（つながらない・混んでいる・時間切れ。12/12）
const isTransient = (status, code) => !status || status >= 500 || status === 408 || status === 429 || code === '57014';
// 打刻ごとの印（UUID。送り直しても二重にならないように、同じ打刻には同じ印を付ける。12/12）
const newTapId = () => { if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128;
  const h = [...b].map(x => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`; };
// opts.retry：混んでいる・つながらないときに、同じ中身で自動で送り直す回数（打刻だけ。送り直しても二重にならない手続きにだけ使う。12/12）
async function rpc(fn, args, okMsg, opts = {}) {
  // うまくいかなかったときは画面を描き直さない（入れかけの内容を消さないため）
  if (S.busy) return null;
  S.busy = true; document.body.classList.add('busy');
  const btns = [...document.querySelectorAll('button:not([disabled])')];
  btns.forEach(b => b.disabled = true);
  let ok = false;
  try {
    let r;
    for (let k = 0; ; k++) {
      try { r = await (opts.retry ? sb.rpc(fn, args).abortSignal(AbortSignal.timeout(15000)) : sb.rpc(fn, args)); }
      catch (_) { if (!opts.retry) throw _; r = { error: { message: '' }, status: 0 }; }
      if (!r.error || !opts.retry || !isTransient(r.status, r.error.code)) break;
      if (k >= opts.retry) { r.error.message = opts.failMsg || r.error.message; r.error.transient = true; break; }
      toast('混み合っています。自動でもう一度送っています…');
      await new Promise(ok => setTimeout(ok, 2000 * (k + 1)));
    }
    const { data, error } = r;
    if (opts.after) opts.after(error);
    if (error) { toast(error.message || 'うまくいきませんでした'); return null; }
    await loadAll();
    ok = true;
    if (okMsg) toast(typeof okMsg === 'function' ? okMsg(data) : okMsg);
    return { data };
  } catch (e) {
    toast('つながりませんでした。少し待ってからもう一度お試しください');
    return null;
  } finally {
    S.busy = false; document.body.classList.remove('busy');
    // 描き直さない所（上の帯のログアウトなど）のボタンも、押せるように戻す（12/5：成功のあとログアウトが押せないままだった）
    btns.forEach(b => b.disabled = false);
    if (ok) render();
  }
}
function renderBell() {
  const unread = S.notices.filter(n => !n.is_read).length;
  $('#bell').innerHTML = `${icon('bell')}<span class="bl">お知らせ</span>${unread ? `<span class="badge">${unread}</span>` : ''}`;
}

// ---------------------------------------------------------------- 見た記録（12/13 記録を大手並みに）
// 申請を開いた・人の情報が出る画面を開いた・添付を開いた、を残す（番号と画面の名前だけ。中身は残さない）。
// 同じものを続けて開いたときは1回だけ送る（データの側でも10分は1回にまとめる）。
const SEEN = { last: '' };
const SEEN_SKIP = new Set(['home', 'new', 'howto', 'ask', 'mypw', 'todo', 'survey', 'board', 'book', 'docs']);   // 自分の分だけ・みんなに同じものが出る画面
function seenSub() {
  const v = S.view;
  const x = v === 'team' ? S.teamWho : v === 'hr' ? HR.hrOpen : v === 'contracts' ? HR.ctOpen : v === 'nmAdmin' ? NM.open
    : v === 'mail' ? ML.open : v === 'mailAdmin' ? ML.admWho : v === 'car' ? CAR.open : null;
  return x == null || x === '' ? null : String(x);
}
function logOpen(kind, key, sub) {
  if (!S.me) return;
  const k = `${kind}|${key}|${sub || ''}`; if (k === SEEN.last) return; SEEN.last = k;
  sb.rpc('log_open', { p_kind: kind, p_key: String(key), p_sub: sub || null }).then(() => {}, () => {});
}
function seenMark(r) {
  try {
    if (r) logOpen('ringi', r.id);
    else if (!SEEN_SKIP.has(S.view)) logOpen('page', S.view, seenSub());
  } catch (_) {}
}
// 添付を開く・保存する（期限つきのリンクを作る・中身を読む）ときに「開いた」を残す
(() => {
  const from = sb.storage.from.bind(sb.storage);
  sb.storage.from = bucket => {
    const b = from(bucket);
    for (const f of ['createSignedUrl', 'download']) {
      const orig = b[f].bind(b);
      b[f] = (path, ...rest) => { SEEN.last = ''; logOpen('file', `${bucket}/${path}`); return orig(path, ...rest); };
    }
    return b;
  };
})();

// ---------------------------------------------------------------- 持ち出した記録（12/7 監査の小9）
// CSV・Excel・PDF などをこの画面から保存（ダウンロード）したら、ファイルの名前と画面を監査の記録に残す（中身は残さない）
(() => {
  const orig = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    try { if (this.download && /^blob:/.test(this.href) && S.me) sb.rpc('log_export', { p_name: this.download, p_view: S.view || '' }).then(() => {}, () => {}); } catch (_) {}
    return orig.apply(this, arguments);
  };
})();

// ---------------------------------------------------------------- ログインのときの4けたの番号（12/7 監査の中5・6番）
// 承認する人・管理者は、パスワードのあとに自分の4けたの番号を画面の数字ボタンで入れる（1回のログインに1回だけ）。
// 入れる欄（input）を使わないので、ブラウザが番号を覚えることはない。手元のキーボードの数字でも入れられる。
const PIN = { st: null, buf: '', first: null, msg: '', busy: false };
function pinView() {
  const st = PIN.st, setting = !st.has;
  const title = setting ? (PIN.first ? 'もう一度、同じ番号を押してください' : '4けたの番号を決めてください') : '4けたの番号を押してください';
  const sub = setting && st.why === 'lock' ? '画面に鍵がかかったとき（10分さわらなかったとき・自分で鍵をかけたとき）に、開けるのに使う番号です。ほかの人に知られない番号にしてください（0000・1234・1212 などは使えません）。決めるのは最初の1回だけです。'
    : setting ? '承認する人と管理者は、ログインのたびに、パスワードのあとにこの番号を入れます。画面の鍵を開けるときにも使います。ほかの人に知られない番号にしてください（0000・1234・1212 などは使えません）。'
    : 'パスワードのあとに、自分で決めた4けたの番号を入れてください（このログインで1回だけ）。';
  $('#bar').hidden = true; $('#navbar').hidden = true; $('#topnav').hidden = true; $('#notes').hidden = true;
  document.body.classList.add('at-login'); document.body.classList.remove('booting');
  $('#view').innerHTML = `<section class="login pinbox"><div class="lform"><h1>${title}</h1><p class="sub">${sub}</p>
    ${PIN.msg ? `<div class="alert back slim" role="alert"><span class="ai">${icon('info')}</span><div class="ax"><b>${esc(PIN.msg)}</b></div></div>` : ''}
    <div class="pindots" aria-label="入れた数 ${PIN.buf.length}／4">${[0, 1, 2, 3].map(i => `<span class="${i < PIN.buf.length ? 'on' : ''}"></span>`).join('')}</div>
    <div class="pinpad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'out'].map(k => k === 'del' ? `<button type="button" class="btn" data-pin="del">消す</button>`
      : k === 'out' ? `<button type="button" class="btn" data-pin="out">ログアウト</button>` : `<button type="button" class="btn pinkey" data-pin="${k}" ${st.wait ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    ${setting ? '' : '<p class="small muted">番号を忘れたときは、管理者に番号を消してもらうと、次のログインで決め直せます。</p>'}</div></section>`;
}
async function pinGate() {
  // 番号が要るか（要らない人・もう入れたログインは、そのまま進む）
  let st; try { const r = await sb.rpc('pin_state'); if (r.error) return true; st = r.data; } catch (_) { return true; }
  if (!st || !st.need) return true;
  PIN.st = st; PIN.buf = ''; PIN.first = null; PIN.msg = st.wait ? '続けて5回まちがえたので、15分たつまで入れません' : '';
  pinView();
  return false;
}
async function pinPress(k) {
  if (PIN.busy || !PIN.st) return;
  if (k === 'out') { await signOutHere(); return; }
  if (k === 'del') { PIN.buf = PIN.buf.slice(0, -1); pinView(); return; }
  if (PIN.st.wait || PIN.buf.length >= 4) return;
  PIN.buf += k; PIN.msg = ''; pinView();
  if (PIN.buf.length < 4) return;
  const v = PIN.buf; PIN.busy = true;
  try {
    if (!PIN.st.has) {
      if (!PIN.first) { PIN.first = v; PIN.buf = ''; pinView(); return; }
      if (PIN.first !== v) { PIN.first = null; PIN.buf = ''; PIN.msg = '2回の番号が同じではありませんでした。はじめから決め直してください'; pinView(); return; }
      const { error } = await sb.rpc('pin_first_set', { p_pin: v });
      if (error) { PIN.first = null; PIN.buf = ''; PIN.msg = error.message; pinView(); return; }
    } else {
      const { data, error } = await sb.rpc('pin_check', { p_pin: v });
      if (error || !data?.ok) { PIN.buf = ''; PIN.msg = error?.message || data?.msg || '番号がちがいます'; if (data?.wait) PIN.st.wait = true; pinView(); return; }
    }
    PIN.st = null; PIN.buf = ''; PIN.first = null;
    markActive();
    await start();
  } finally { PIN.busy = false; }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-pin]'); if (b && !b.disabled) pinPress(b.dataset.pin); });
document.addEventListener('keydown', e => {
  if (!PIN.st || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); pinPress(e.key); } else if (e.key === 'Backspace') { e.preventDefault(); pinPress('del'); }
});

// ---------------------------------------------------------------- ログアウト
// この端末だけを切って、画面を読み直す（読み込んでいた申請や名簿を、パソコンの中に残さない）。
// after：'idle'＝使われなかったので切った（読み直したあとに一言出す）
const IDLE_MS = 10 * 60 * 1000, IDLE_WARN_MS = 60 * 1000;
const OUT = { going: false, warn: false, at: Date.now(), saved: 0, after: (() => { try { const v = sessionStorage.getItem('ringi_after'); sessionStorage.removeItem('ringi_after'); return v; } catch (_) { return null; } })() };
// ログインの印（Supabase がこのパソコンに残す sb-…-auth-token）を、サーバーへの取り消しが失敗しても必ず消す（12/5 点検の指摘）
function clearLocalAuth() {
  try { Object.keys(localStorage).filter(k => /^sb-.*-auth-token/.test(k)).forEach(k => localStorage.removeItem(k)); } catch (_) {}
}
// ログインした直後に、「最後に使った時刻」を今にする（前の人の古い時刻で、すぐ切れないように）
function markActive() { const now = Date.now(); OUT.at = now; OUT.saved = now; try { localStorage.setItem('ringi_act', String(now)); } catch (_) {} }
// ブラウザを閉じたら、ログインは切れる（12/7 監査の中5、あがさん「閉じたら OK にしとけばいい」）。
// 開いている画面どうしで「まだ開いている」を知らせ合う。どの画面も開いていなかった（＝閉じた）あとに開いたときは、前のログインを使わずに切る。
// 読み直し（F5）や、ほかの画面が開いているときに新しいタブで開くのはそのまま。閉じたタブを戻す・ブラウザの「前回のタブを開く」で戻しても切れる。
const ALIVE_KEY = 'ringi_alive', ALIVE_GAP = 20 * 1000;
const aliveCh = (() => { try { return new BroadcastChannel('ringi_alive'); } catch (_) { return null; } })();
function aliveMark() { try { localStorage.setItem(ALIVE_KEY, String(Date.now())); } catch (_) {} }
if (aliveCh) aliveCh.onmessage = e => { if (e.data === 'ping' && OUT.alive) aliveCh.postMessage('pong'); };
async function wasClosed() {
  let last = 0; try { last = +localStorage.getItem(ALIVE_KEY) || 0; } catch (_) {}
  if (last && Date.now() - last < ALIVE_GAP) return false;
  if (!aliveCh) return true;
  // 少し前から知らせがなくても、裏で開いたままの画面（知らせが遅れる）があれば、閉じたことにしない
  return new Promise(res => {
    const on = e => { if (e.data === 'pong') { clearTimeout(t); aliveCh.removeEventListener('message', on); res(false); } };
    const t = setTimeout(() => { aliveCh.removeEventListener('message', on); res(true); }, 600);
    aliveCh.addEventListener('message', on); aliveCh.postMessage('ping');
  });
}
function aliveStart() {
  if (OUT.alive) return; OUT.alive = true; aliveMark();
  setInterval(aliveMark, 5000); addEventListener('pagehide', aliveMark);
}
async function signOutHere(after) {
  if (OUT.going) return; OUT.going = true;
  try { if (after) sessionStorage.setItem('ringi_after', after); } catch (_) {}
  // ログアウトした記録（12/13 記録を大手並みに）：自分で・自動で（使っていない）・閉じたので、を残す。待つのは1.5秒まで
  try {
    if ((await sb.auth.getSession()).data.session)
      await Promise.race([sb.rpc('log_logout', { p_why: after === 'idle' ? 'auto' : after === 'closed' ? 'closed' : after === 'switch' ? 'switch' : 'logout' }), new Promise(ok => setTimeout(ok, 1500))]);
  } catch (_) {}
  try { await sb.auth.signOut({ scope: 'local' }); } catch (_) {}
  clearLocalAuth();
  try { await Promise.race([ntClear(), new Promise(ok => setTimeout(ok, 800))]); } catch (_) {}   // タスクバーのマークと知らせを消す（次の人に前の人の数を見せない。12/16）
  try { sessionStorage.removeItem('ringi_back'); } catch (_) {}
  quietReload();
}

// ---------------------------------------------------------------- ログイン
function loginView(msg) {
  $('#bar').hidden = true; $('#navbar').hidden = true; $('#topnav').hidden = true; $('#notes').hidden = true;
  document.body.classList.add('at-login'); document.body.classList.remove('booting');
  $('#view').innerHTML = `<section class="login">
  <div class="lside"><div class="lbrand"><span class="mark">稟</span><b>稟議・申請</b></div>
    <h2>申請から決裁まで、<br>紙を回さずに。</h2>
    <ul><li>${icon('doc')}スマホから有給や物品購入を申請</li><li>${icon('inbox')}上長は承認待ちをまとめて確認</li><li>${icon('org')}組織図どおりに、正しい人へ自動で回る</li></ul>
    ${tri('<p class="lnote">お試し版です。職員も申請もすべて架空です。</p>')}</div>
  <div class="lform"><h1>ログイン</h1>
  <p class="sub">${tri('お試し用に配られた', '配られた')}ログイン名とパスワードを入れてください。</p>
  ${msg ? `<div class="alert back slim" role="alert"><span class="ai">${icon('info')}</span><div class="ax"><b>${esc(msg)}</b></div></div>` : ''}
  <form id="lf">
    <label class="f"><span class="fl">ログイン名</span><input id="lfUser" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="例：yamada" required></label>
    <label class="f"><span class="fl">パスワード</span><input id="lfPw" type="password" autocomplete="current-password" required></label>
    <button class="btn primary full" type="submit">ログインする</button>
  </form></div></section>`;
}
async function doLogin(user, pw) {
  // 全角の英数字・空白は半角に直してから送る（日本語入力のまま打った・前後に空白がついた場合に通るように）
  const half = t => String(t || '').replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/[\s\u3000]/g, '');
  const u = half(user).toLowerCase();
  const email = u.includes('@') ? u : `${u}@${CFG.loginDomain || 'trial.example'}`;
  let error;
  try { ({ error } = await sb.auth.signInWithPassword({ email, password: half(pw) })); }
  catch (e) { error = e; }
  if (error) {
    const st = error.status, code = error.code || '';
    if (code === 'invalid_credentials' || code === 'user_banned' || st === 400) sb.rpc('log_login_fail', { p_login: email }).then(() => {}, () => {});   // ログインの記録（12/7 小9）
    if (code === 'user_banned') loginView('このログイン名は止められています。まちがいのときは管理者に聞いてください。');
    else if (code === 'invalid_credentials' || st === 400) loginView('ログイン名かパスワードがちがいます。');
    else if (st === 429) loginView('ログインを続けて試しすぎました。少し待ってからもう一度どうぞ。');
    else if (!st || error.name === 'AuthRetryableFetchError' || /fetch|network/i.test(error.message || ''))
      loginView('サーバーにつながりませんでした。このパソコンのネットワーク（病院の通信の決まりなど）で止められている可能性があります。スマホのテザリングなど別の回線で試してください。');
    else loginView(`ログインできませんでした（${st || ''} ${error.message || ''}）。この文をそのまま教えてください。`);
    return;
  }
  markActive();
  try { const u = (await sb.auth.getSession()).data.session?.user?.id; if (u) ntResetBase(u); } catch (_) {}   // 入った時点の数を土台にする（古い分を鳴らさない。12/16）
  try { sessionStorage.removeItem('ringi_back'); } catch (_) {}
  sb.rpc('log_login', { p_how: 'password' }).then(() => {}, () => {});   // ログインの記録（12/7 監査の小9）
  await start();
}
async function start() {
  // ブラウザ（画面）をすべて閉じたあとに開いたときは、前のログインを使わずに切る（12/7 監査の中5）。初めに開いたときだけ確かめる
  if (!OUT.alive) {
    try { if ((await sb.auth.getSession()).data.session && await wasClosed()) { await signOutHere('closed'); return; } } catch (_) {}
    aliveStart();
  }
  const { data } = await sb.auth.getSession();
  const after = OUT.after; OUT.after = null;
  if (!data.session) {
    let saved = false; try { saved = sessionStorage.getItem('ringi_autosaved') === '1'; sessionStorage.removeItem('ringi_autosaved'); } catch (_) {}
    const draftNote = saved ? '書きかけの申請は下書きに残しました（「申請する」の画面のいちばん上の「書きかけの下書き」から続きを書けます）。' : '';
    loginView(after === 'idle' ? `${Math.round(IDLE_MS / 60000)}分のあいだ使われなかったので、自動でログアウトしました。もう一度ログインしてください。${draftNote}`
      : after === 'closed' ? 'ブラウザを閉じたので、ログアウトしています。もう一度ログインしてください。'
      : after === 'switch' ? '前の人はログアウトしました（書きかけの申請は、その人の下書きに残っています）。自分のIDとパスワードでログインしてください。'
      : after === 'pinout' ? '画面の鍵の番号を5回まちがえたので、ログアウトしました。IDとパスワードでログインしてください。'
      : after === 'ended' ? '長いあいだ使われなかった（またはログインから長くたった）ので、ログアウトしました。もう一度ログインしてください。' : undefined); return;
  }
  // 画面の鍵（12/16）：鍵がかかっていれば鍵の画面、終わったログインならログアウト。データの側に聞く（鍵の画面では申請も名簿も読み込まない）
  const ls = await lockState();
  LOCK.on = !!ls?.on; if (ls?.lock_min) LOCK.min = ls.lock_min;
  if (ls && ls.on && ls.state === 'ended') { await signOutHere('ended'); return; }
  // 画面を閉じて、あとで開き直したとき：最後に使ってから鍵の時間（10分）すぎていれば、鍵をかける（鍵を使わないときは、前の人のログインを使わずに切る。12/5 点検の指摘）
  try {
    const last = +localStorage.getItem('ringi_act') || 0;
    if (last && Date.now() - last >= idleLimit() && !(ls && ls.state === 'locked')) {
      if (LOCK.on) { try { await sb.rpc('lock_now', { p_why: 'idle' }); } catch (_) {} const l2 = await lockState(); if (l2 && l2.state === 'locked') { lockView(l2); return; } }
      await signOutHere('idle'); return;
    }
  } catch (_) {}
  if (ls && ls.on && ls.state === 'locked') { lockView(ls); return; }
  LOCK.st = null; document.body.classList.remove('locked');
  NT.uid = data.session.user.id;
  // 承認する人・管理者は、4けたの番号を入れてから（12/7 監査の中5・6番）
  if (!(await pinGate())) return;
  // 3日以上止まっている申請の催促（1日1回まで。データの側で数える）。まだ貼り直していないときは何もしない。
  try { await sb.rpc('remind_stuck'); } catch (_) {}
  winReset();
  try { await loadAll(); } catch (e) { loginView(`データを読み込めませんでした。次の文をそのまま教えてください。【${e?.message || e}】`); return; }
  S.me = (S.staffAll || S.staff).find(s => s.id === data.session.user.id);
  if (!S.me) { OUT.going = true; try { await sb.auth.signOut({ scope: 'local' }); } catch (_) {} clearLocalAuth(); OUT.going = false; loginView('この人は職員として登録されていません。'); return; }
  S.view = 'home'; S.open = null;
  // 新しい版で読み直す前に書きかけを残していたら、その続きの画面を開く（12/13 改善案11）
  let re = null; try { re = +sessionStorage.getItem('ringi_reopen_draft') || null; sessionStorage.removeItem('ringi_reopen_draft'); } catch (_) {}
  if (re && S.drafts.some(x => x.id === re)) { openDraft(re); toast('新しい版になりました。書きかけの続きです'); ntStart(); return; }
  $('#lockNow').hidden = !LOCK.on;
  if (!lockBackApply()) render();   // 鍵を開けたあとは、鍵の前にいた画面へ戻す
  ntStart();
  carPopAuto();   // 車検・保険の期限のお知らせ（ポップアップ。12/17）
}

// ---------------------------------------------------------------- 回る順番（見込み）
// 決まりはデータの側の1か所だけ（route_plan。出すときの build_route と同じもの。12/13 改善案10）。
// 書いているあいだは route_preview に聞き、答えが来たら描き直す。答えを待つあいだは null（「確かめています」）。
// 同じ条件（種類・金額・回る順番に効く項目・申請する人）の答えは覚えておき、データを読み直したら忘れる（組織図が変わることがあるため）。
const RP = { memo: new Map(), wait: '', timer: 0, p: null, fail: '', err: '' };
function routeArgs(typeId, amount, ownerId, filerId, details, editId) {
  const st = stepsOf(typeId), ks = [...new Set(st.flatMap(s => [s.cond_key, s.dept_key]).filter(Boolean))];   // 選んだ部署の上長の段（部署の異動。12/16）も、その欄で回る人が変わる
  return { p_type: typeId, p_amount: st.some(s => s.min_amount != null) ? (amount || 0) : 0,
    p_details: ks.map(k => ({ k, value: ((details || []).find(d => d.k === k) || {}).value || '' })).filter(d => d.value),
    p_owner: ownerId, p_filer: filerId, p_edit: editId || null };
}
const routeSteps = d => { const pr = (d?.steps || []).map(s => ({ label: s.label, ids: s.ids || [], on: !!s.on, min: s.min, all: !!s.all, vacant: !!s.vacant, dup: !!s.dup, self: !!s.self,
  cond: [s.cond_key ? (s.cond_vals || []).join('・') : '', (s.depts || []).length ? s.depts.map(deptName).join('・') + 'の申請' : ''].filter(Boolean).join('・') }));
  pr.block = d?.block || ''; pr.self = !!d?.self; return pr; };
// 所属長本人の申請で、回る段がない（12/16 あがさん：打刻の修正・振替休日・住所や家族の変更届）＝承認なしでそのまま通る
const routeSelfPass = pr => !!(pr && pr.self && !pr.some(s => s.on && s.ids.length));
function routeFetch(key, a) {
  clearTimeout(RP.timer); RP.wait = key;
  RP.p = (async () => {
    let pr = null, err = '';
    try { const { data, error } = await sb.rpc('route_preview', a); if (error) throw error; pr = routeSteps(data); }
    catch (e) { err = e?.message || String(e); }
    if (RP.wait !== key) return;
    RP.wait = ''; RP.p = null;
    if (pr) { if (RP.memo.size > 300) RP.memo.clear(); RP.memo.set(key, pr); RP.type = a.p_type; if (RP.fail === key) RP.fail = ''; } else { RP.fail = key; RP.err = err; }
    if ($('#nf')) updateForm(false);
  })();
  return RP.p;
}
function previewRoute(typeId, amount, ownerId, filerId, details = [], editId = null) {
  const a = routeArgs(typeId, amount, ownerId, filerId, details, editId), key = JSON.stringify(a);
  if (RP.memo.has(key)) return RP.memo.get(key);
  if (RP.fail === key) return null;
  // 打っている途中は少し待ってから聞く（打つたびに聞かない）。種類を選んだ直後（まだ何も出ていない）はすぐ聞く
  if (RP.wait !== key) { RP.wait = key; RP.p = null; clearTimeout(RP.timer); RP.timer = setTimeout(() => routeFetch(key, a), RP.type === typeId ? 120 : 0); }
  return null;
}
// 確かめる画面へ進む前・出す前：見込みの答えがまだなら、すぐ聞いて待つ
async function routeSettle() {
  const { ed, t, amount, owner, filer, details } = formState();
  const a = routeArgs(t.id, amount, owner, filer, details, ed ? ed.id : null), key = JSON.stringify(a);
  if (RP.memo.has(key)) return;
  if (RP.wait === key && RP.p) { await RP.p; return; }
  await routeFetch(key, a);
}
const routeWait = () => RP.fail ? `<div class="infobox bad">${icon('warn')}<div><b>回る順番を確かめられませんでした</b><span class="sub">${esc(RP.err)}</span></div></div>`
  : '<span class="muted">回る順番を確かめています…</span>';
// 回る順番から、出せない理由（決まった席が空・回る人がいない）。データの側（route_plan・make_ringi）と同じ（12/7 あがさん）
const routeBlock = (pr, t) => { if (pr.block) return pr.block; const v = pr.find(s => s.vacant); if (v) return `${v.label}の席が空です。管理者に連絡してください`;
  return !t?.report && !routeSelfPass(pr) && !pr.some(s => s.on && s.ids.length) ? '回る人がいません。管理者に連絡してください' : ''; };

// ---------------------------------------------------------------- 画面の部品
// 状況のラベル。色の意味は全画面で同じ（青＝あなたの番、黄＝申請中、赤＝差し戻し、緑＝決裁済み、灰＝却下）。
// 決裁済みのうち、訂正が出ている間は「訂正中」（濃い青）、訂正がもう一度決裁された形は「訂正済み」（ピンク）（12/13 あがさん）
function pill(r) {
  if (r.status === 'ok' && T(r.type_id)?.report) { const cs = S.circ.filter(c => c.ringi_id === r.id); const n = cs.filter(c => c.seen_at).length;
    return n < cs.length ? `<span class="lbl wait">${icon('eye')}報告（${n}/${cs.length}人が見た）</span>` : `<span class="lbl ok">${icon('check')}報告（全員が見た）</span>`; }
  if (r.status === 'ok') return fixLbl(r) || `<span class="lbl ok">${icon('check')}決裁済み</span>`;
  if (r.status === 'back') return `<span class="lbl back">${icon('undo')}差し戻し</span>`;
  if (r.status === 'no') return `<span class="lbl no">${icon('ban')}却下</span>`;
  if (r.status === 'wd') return `<span class="lbl no">${icon('undo')}取り下げ</span>`;
  if (r.status === 'fx') return `<span class="lbl no">${icon('hist')}訂正前</span>`;
  if (myTurn(r)) return `<span class="lbl turn">${icon('inbox')}あなたの番</span>`;
  return `<span class="lbl wait">${icon('clock')}申請中</span>`;
}
const DAY = 864e5;
const waitDays = r => Math.max(0, Math.floor((Date.now() - new Date(r.updated_at).getTime()) / DAY));
const isApprover = () => S.posts.some(p => p.holder_id === S.me.id) || S.route.some(x => x.approver_ids.includes(S.me.id));
const curText = r => { const c = cur(r); return seatGone(c) ? `いま ${goneText(c)}（次の人が座るまで進みません・${waitDays(r)}日）` : c ? `いま ${sanNames(pendingOf(r, c))}の番（${c.mode === 'all' ? '全員の確認・' : ''}${waitDays(r)}日）` : ''; };
const amountOf = r => r.amount != null && T(r.type_id)?.use_amount ? yen(r.amount) : '';
// まとめて承認（12/10 あがさん）：理事長・診療支援局長・事務局長の3人だけ。種類は問わない。ほかの人（師長など）は1件ずつ
const BULK_POSTS = ['理事長', '診療支援局長', '事務局長'];
const amBulk = () => S.posts.some(p => p.holder_id === S.me.id && BULK_POSTS.includes(p.name));
const canBulk = r => amBulk() && myTurn(r);

// 一覧の表。opts: wait（待ちの日数）, bulk（まとめて承認のチェック）, dec（決裁日）
function rows(list, empty, opts = {}) {
  if (!list.length) return emptyArt(empty);
  const col = (k, h, cls = '') => opts[k] === false ? '' : `<th class="${cls}">${h}</th>`;
  return `<div class="dtable"><table><thead><tr>
    ${opts.bulk ? (() => { const ok = list.filter(canBulk), allOn = ok.length > 0 && ok.every(x => S.sel.has(x.id));   // 全部チェック／全部外す（12/10 あがさん）
      return `<th class="c-ck">${ok.length ? `<input type="checkbox" class="bkall" data-ids="${ok.map(x => x.id).join(',')}" ${allOn ? 'checked' : ''} title="${allOn ? '全部外す' : '全部チェック'}" aria-label="${allOn ? '全部外す' : '全部チェック'}">` : '<span class="vh">選ぶ</span>'}</th>`; })() : ''}${opts.wait ? '<th>待ち</th>' : ''}<th>申請者</th><th>件名</th><th class="r">金額（税込）</th><th>申請日</th>${opts.dec ? '<th>決裁日</th>' : ''}<th>状況</th></tr></thead><tbody>
  ${list.map(r => { const nf = filesOf(r.id).length; const wd = waitDays(r); return `<tr class="li click ${opts.bulk && S.sel.has(r.id) ? 'sel' : ''}" data-open="${r.id}" tabindex="0">
    ${opts.bulk ? `<td class="c-ck">${canBulk(r) ? `<input type="checkbox" class="bk" data-id="${r.id}" ${S.sel.has(r.id) ? 'checked' : ''} aria-label="${esc(r.title)} を選ぶ">` : `<input type="checkbox" disabled title="この申請は、まとめて承認できません" aria-label="まとめて承認できません">`}</td>` : ''}
    ${opts.wait ? `<td class="c-wait num ${r.status === 'wait' && wd >= 3 ? 'late' : ''}">${r.status === 'wait' ? wd + '日' : '—'}</td>` : ''}
    <td class="c-who"><span class="whowrap">${avatar(r.owner_id, 'sm')}<span>${esc(P(r.owner_id).name)}<span class="sub">${esc(P(r.owner_id).dept)}</span></span></span></td>
    <td class="c-ttl"><span class="tlink">${esc(r.title)}</span>${opts.wait && r.status === 'wait' && finalsHere(r) && pendingOf(r, cur(r)).includes(S.me.id) ? '<span class="lbl kessai">決裁</span>' : ''}<span class="sub">${esc(r.type_name)}${kubunOf(r) ? `・${esc(kubunOf(r))}` : ''}${dueTag(r)}${nf ? `<span class="fcount">${icon('clip')}添付 ${nf}</span>` : ''}${viaText(r) ? `・${esc(viaText(r))}` : ''}${fixTags(r)}</span></td>
    <td class="c-amt r num">${amountOf(r) || '<span class="muted">—</span>'}</td>
    <td class="c-day num"><span class="lb">申請日 </span>${fmtDay(r.created_at)}</td>
    ${opts.dec ? `<td class="c-day c-dec num">${decidedAt(r) ? `<span class="lb">決裁日 </span>${fmtDay(decidedAt(r))}` : '<span class="muted">—</span>'}</td>` : ''}
    <td class="c-st">${pill(r)}</td></tr>`; }).join('')}
  </tbody></table></div>`;
}
const tabs = (items, curK, attr) => `<div class="tabs" role="tablist">${items.map(([k, l, n]) => `<button type="button" role="tab" ${attr}="${k}" aria-selected="${curK === k}">${l}${n != null ? `<span class="tc num">${n}</span>` : ''}</button>`).join('')}</div>`;
const summary = items => `<div class="sums">${items.map(([ic, cls, label, n, nav, unit = '件']) => `<button type="button" class="sumc" ${nav}><span class="si ${cls}">${icon(ic)}</span><span><span class="sl">${label}</span><span class="sv num ${typeof n === 'string' && n.length > 9 ? 'long' : ''}">${typeof n === 'string' ? n : `${n}<small>${unit}</small>`}</span></span></button>`).join('')}</div>`;

// メニュー。パソコンでは左に縦に、スマホでは下のタブ（よく使うもの）＋「その他」。
function navHtml() {
  const w = waitingForMe().length;
  const back = S.ringi.filter(r => isMine(r) && r.status === 'back').length;
  const ap = isApprover();
  const todo = myTodo();
  const cur = k => S.view === k && !S.open ? 'aria-current="page"' : '';
  const b0 = (k, label, ic, badge = '', cls = '') => `<button type="button" class="${cls}" data-nav="${k}" ${cur(k)}>${icon(ic)}<span class="nl">${label}</span>${badge}</button>`;
  // 期日のある用事は、メニューの上（「その他」のいちばん上）に出し、元の位置からは外す。済んだら元の位置に戻る。
  const dues = nowDue(); const dueV = new Set(S.dueNavOpen ? dues.map(x => x.view) : []);   // たたんでいるあいだは、元の位置に出す
  const b = (k, ...r) => dueV.has(k) && !['new', 'home', 'list', 'work'].includes(k) ? '' : b0(k, ...r);
  const main = `<div class="nmain">
    <button type="button" class="ncreate" data-nav="new" ${cur('new')}>${icon('new')}<span class="nl">申請する</span></button>
    ${ap ? b('home', OKW() + '待ち', 'inbox', w ? `<span class="badge">${w}</span>` : '', 'tab') : b('home', 'ホーム', 'home', '', 'tab')}
    ${b('list', 'わたしの申請', 'doc', back ? `<span class="badge warn" title="差し戻し">${back}</span>` : '', 'tab')}
    ${S.workReady ? b('work', 'わたしの勤務', 'clock', todo ? `<span class="badge warn" title="確かめること">${todo}</span>` : '', 'tab') : ''}
    <button type="button" class="tab nmorebtn" data-a="more" aria-expanded="${S.moreOpen}">${icon('more')}<span class="nl">その他</span>${dues.length ? `<span class="badge warn" title="期日が来ているもの">${dues.length}</span>` : ''}</button>
  </div>`;
  const sub = `<div class="nsub ${S.moreOpen ? 'open' : ''}">
    ${dueNav(dues)}
    ${ap ? b('done', OKW() + 'した履歴', 'hist') : ''}
    ${S.workReady && canTeam() ? b('team', '部署の勤務', 'cal') : ''}
    ${S.workReady && canTeam() ? b('attclose', '月の締め', 'check') : ''}
    ${b('org', '組織図', 'org')}
    ${S.dnReady ? b('dnote', '部署のお知らせ', 'mega', dnToRead().length ? `<span class="badge warn" title="まだ読んでいない部署のお知らせ">${dnToRead().length}</span>` : '') : ''}
    ${S.boardReady ? `<div class="ngroup">病院の中</div>${b('board', 'お知らせ', 'mega', bulToRead().length ? `<span class="badge warn" title="読んでほしいお知らせ">${bulToRead().length}</span>` : '')}${b('book', '予約', 'key')}${b('docs', '文書', 'book')}${b('ask', '規程の質問', 'chat')}` : ''}
    ${S.hrReady ? hrNav(b) : ''}
    ${S.flowReady && canTeam() ? b('ot', '勤怠の見張り', 'warn', (() => { const n = watchPeople().filter(x => otStat(x.id).level !== 'ok').length; return n ? `<span class="badge warn" title="気をつける人">${n}</span>` : ''; })()) : ''}
    ${vbAny() ? b('vbox', vbTitle(), 'inbox', vbNew() ? `<span class="badge info" title="受け箱の新しいもの">${vbNew()}</span>` : '') : ''}
    ${S.flowReady && buyAny() ? b('buy', '物品購入の一覧', 'cart') : ''}
    ${(() => { const its = [stCan() ? b('staffadm', '職員を追加する', 'org') : '', listAny() ? b('all', '全体の一覧', 'all') : '', logAny() ? b('worklog', '作業ログ', 'hist') : '', can('export') ? b('export', '書き出し（CSV）', 'down') : '', S.workReady && can('payroll') ? b('payroll', '給与の書き出し', 'yen') : '', S.flowReady && can('stuck') ? b('stuck', '止まっている申請', 'warn') : '', can('types') ? b('admin', '種類と回る順番', 'admin') : '',
      S.flowReady && can('audit') ? b('audit', '監査の記録', 'shield') : '', S.hrReady && isAdmin() ? b('site', '病院の場所', 'pin') : '',
      nmNav(b, false, true),
      nkCan() ? b('nikkei', '受付の日計表', 'yen', nkBadge() ? `<span class="badge warn">${nkBadge()}</span>` : '') : '',
      S.dormReady && can('dorm') ? b('dorm', '寮の火災保険', 'home', dormAlertN() ? `<span class="badge warn" title="解約・期限">${dormAlertN()}</span>` : '') : '',
      carOn() ? b('car', '車両管理', 'car', carAlertN() ? `<span class="badge warn" title="車検・保険の期限">${carAlertN()}</span>` : '') : '',
      S.tripReady && can('trip') ? b('agents', '旅行代理店', 'plane') : '',
      S.permReady && can('perm') ? b('perm', '使える機能', 'perm', permDraftN() ? `<span class="badge warn" title="まだ確定していない変更">${permDraftN()}</span>` : '') : '',
      S.permReady && can('perm') ? b('access', '見える範囲（矢印）', 'access', acDraftN() ? `<span class="badge warn" title="まだ確定していない変更">${acDraftN()}</span>` : '') : ''].join('');
      return its ? `<div class="ngroup">${isAdmin() ? '管理' : '担当の画面'}</div>${its}` : ''; })()}
    <div class="ngroup">使い方</div>${tri(b('howto', 'お試しの進め方', 'info'))}${b('mypw', 'パスワードを変える', 'key')}
  </div>`;
  return main + sub;
}


// ---------------------------------------------------------------- メニューの整理案（12/1 試し：?menu=new）
// 似た項目を1つにまとめ、中はタブで切り替える。「申請する」は「申請・決裁」の中の最初のタブ。
// 12/2 折りたたみのメニューを標準にした。?menu=old で前のメニューに戻せる（この端末だけ）。
const MENU_NEW = (() => { try { const q = new URLSearchParams(location.search).get('menu'); if (q) localStorage.setItem('ringi_menu', q); return (q || localStorage.getItem('ringi_menu') || 'new') !== 'old'; } catch (_) { return true; } })();
// 12/12 あがさん「上の方が好き」：パソコンのメニューは上（上に5つまで＋「その他」）を標準にした。スマホの下のタブは同じ。
// ?menu=new で左（折りたたみ）、?menu=old で前の左に戻せる（この端末だけ覚える）。前に ringi_menu に覚えた値は見ない（左のままになるのを防ぐ）。
const MENU_TOP = (() => { try { const q = new URLSearchParams(location.search).get('menu'); if (q) localStorage.setItem('ringi_menu_pos', q); return MENU_NEW && (q || localStorage.getItem('ringi_menu_pos') || 'top') === 'top'; } catch (_) { return MENU_NEW; } })();
// 一般の職員には出ないもの（所属長・使える機能を付けた人・届く部署の人にだけ出るもの）に付ける印（12/2 あがさん）
// 12/13 あがさん「管理は全体の管理者だけ」：「管理」「管理者用」の言葉は全体の管理者にだけ出す。ほかの人には「担当の画面」「担当者用」
const MGR_VIEWS = new Set(['staffadm', 'export', 'payroll', 'attclose', 'stuck', 'feat', 'mailAdmin', 'wait', 'done', 'sub', 'buy', 'team', 'ot', 'all', 'worklog', 'admin', 'audit', 'site', 'nmAdmin', 'dorm', 'car', 'price', 'agents', 'perm', 'access']);
const mgrTag = (sm = false) => `<span class="mgrtag ${sm ? 'sm' : ''}" title="一般の職員には出ません">${isAdmin() ? '管理者用' : '担当者用'}</span>`;
function hubDefs() {
  const ap = isApprover(), w = waitingForMe().length, back = S.ringi.filter(r => isMine(r) && r.status === 'back').length, todo = myTodo();
  const bd = (n, t, c = 'warn') => n ? `<span class="badge ${c}" title="${t}">${n}</span>` : '';
  const hr = S.hrReady ? (() => { const pend = can('hr') ? S.procs.filter(p => p.status !== 'done').length : 0;
    const sign = S.contracts.filter(c => c.staff_id === S.me.id && c.status === 'sent').length, lic = S.lics.filter(l => l.staff_id === S.me.id && l.expires_on && daysTo(l.expires_on) <= 30).length;
    const sv = S.surveys.filter(v => surveyOpen(v) && surveyFor(v) && !svAnswered(v)).length, run = stressRun(), st = run && !myStress(run) && !futureHire(S.me.id) ? 1 : 0;
    return { n: pend + sign + lic + sv + st, views: [[true, 'shime', '締め切り', bd(nowDue().length, '締め切りのあるもの')],
      [hrNavOn(), 'hr', '入職・退職の手続き'], [S.contracts.some(c => c.staff_id === S.me.id) || can('hr'), 'contracts', '雇用契約'],
      [S.nmReady, 'nenmatsu', '年末調整'], [true, 'lics', '資格・免許'], [true, 'survey', '職員アンケート'], [S.stressRuns.length > 0, 'stress', 'ストレスチェック']] }; })() : null;
  const hubs = [
    { k: 'home', label: 'ホーム', ic: 'home', views: [[true, 'home', 'ホーム']] },
    { k: 'req', label: '申請・購入', ic: 'doc', badge: bd(w + back + vbNew(), OKW() + '待ち・差し戻し・受け箱', w ? '' : 'warn'), views: [[true, 'new', '新しく申請する'], [true, 'list', 'わたしの申請', bd(back, '差し戻し')], [ap, 'wait', OKW() + '待ち', bd(w, OKW() + '待ち', '')], [ap, 'done', '決裁した履歴'], [!!S.me.is_boss, 'sub', '部下の申請'],
      [vbAny(), 'vbox', vbTitle(), bd(vbNew(), '受け箱の新しいもの', 'info')], [S.flowReady && buyAny(), 'buy', '物品購入の一覧'], [true, 'archive', '書類の保管（A4）']], first: ap && w ? 'wait' : 'list' },
    { k: 'work', label: '勤務・勤務予定', ic: 'clock', badge: bd(todo, '確かめること'), views: [[S.workReady, 'work', 'わたしの勤務', bd(todo, '確かめること')], [S.workReady && canTeam(), 'team', '部署の勤務表'], [S.workReady && canTeam(), 'attclose', '月の締め'], [S.flowReady && canTeam(), 'ot', '働き方の見張り']] },
    ...(hr ? [{ k: 'hr', label: '手続き', ic: 'user', badge: bd(hr.n, 'やること'), views: hr.views }] : []),
    { k: 'info', label: 'お知らせ・院内', ic: 'mega', badge: bd(bulToRead().length + dnToRead().length + mailUnreadN(), '読んでほしい・まだ読んでいないメール'), views: [[S.dnReady, 'dnote', '部署のお知らせ', bd(dnToRead().length, 'まだ読んでいない')], [S.mailReady, 'mail', '院内メール', bd(mailUnreadN(), 'まだ読んでいないメール', 'info')], [S.boardReady, 'board', 'お知らせ', bd(bulToRead().length, '読んでほしい')], [S.boardReady, 'book', '部屋・物の予約'], [S.boardReady, 'docs', '文書'], [S.boardReady, 'ask', '規程の質問']] },
    { k: 'money', label: '受付の日計表', ic: 'yen', badge: bd(nkBadge(), '確かめる・差し戻し・まだ出していない'), views: [[nkCan(), 'nikkei', '受付の日計表']] },
    { k: 'org', label: '組織図', ic: 'org', views: [[true, 'org', '組織図']] },
    { k: 'admin', label: isAdmin() ? '管理' : '担当の画面', ic: 'admin', views: [[stCan(), 'staffadm', '職員を追加する'], [!!S.feats && can('perm'), 'feat', '機能のスイッチ'], [listAny(), 'all', '全体の一覧'], [logAny(), 'worklog', '作業ログ'], [can('export'), 'export', '書き出し（CSV）'], [S.workReady && can('payroll'), 'payroll', '給与の書き出し（給与大臣）'], [S.flowReady && can('stuck'), 'stuck', '止まっている申請'], [can('types'), 'admin', '種類と回る順番'], [S.flowReady && can('audit'), 'audit', '監査の記録'],
      [S.hrReady && isAdmin(), 'site', '病院の場所'], [S.nmReady && can('nenmatsu'), 'nmAdmin', '年末調整の受付'], [S.dormReady && can('dorm'), 'dorm', '寮の火災保険'], [carOn(), 'car', '車両管理', bd(carAlertN(), '車検・保険の期限')], [priceOn(), 'price', '値段の確かめ（AI）'], [S.tripReady && can('trip'), 'agents', '旅行代理店'], [S.permReady && can('perm'), 'perm', '使える機能'], [S.permReady && can('perm'), 'access', '見える範囲（矢印）'], [S.mailAdmin, 'mailAdmin', '院内メールの確かめ']] },
    { k: 'help', label: 'お試しの進め方', ic: 'info', views: [[TRIAL, 'howto', 'お試しの進め方']] },
    { k: 'me', label: 'パスワードを変える', ic: 'key', views: [[true, 'mypw', 'パスワードを変える']] },
  ];
  return hubs
    .map(h => ({ ...h, views: h.views.filter(v => v[0]).map(v => [v[1], v[2], v[3] || '']) }))
    .filter(h => h.views.length);
}
const hubOf = v => hubDefs().find(h => h.views.some(x => x[0] === v));
function navHtmlNew() {
  // パソコン：大きなまとまりを押すと下に小項目が開き、小項目を押すと右の画面が変わる。スマホ：下のタブ＋「その他」。
  const hs = hubDefs(), curHub = S.open ? null : hubOf(S.view)?.k || 'home', open = S.hubOpen || (S.hubOpen = {});
  const tabK = ['home', 'req', 'work', 'info'];
  const one = h => h.views.length === 1;
  const btn = h => { const isOpen = !one(h) && (open[h.k] ?? curHub === h.k);
    return `<div class="hubg ${isOpen ? 'open' : ''} ${curHub === h.k ? 'cur' : ''}"><button type="button" class="hub hub-${h.k} ${tabK.includes(h.k) ? 'tab' : ''}" ${one(h) ? `data-nav="${h.views[0][0]}"` : `data-a="hubT" data-k="${h.k}" data-first="${h.first || h.views[0][0]}" aria-expanded="${isOpen}"`} ${curHub === h.k && (one(h) || !isOpen) ? 'aria-current="page"' : ''}>${icon(h.ic)}<span class="nl">${h.label}</span>${h.k === 'admin' ? mgrTag(true) : ''}<span class="ns">${({ home: 'ホーム', req: '申請', work: '勤務', info: 'お知らせ' })[h.k] || h.label}</span>${isOpen ? '' : h.badge || ''}${one(h) ? '' : `<span class="hchev">${icon('chevr')}</span>`}</button>
      ${isOpen ? `<div class="hubsub">${h.views.map(([v, l, b]) => `<button type="button" data-nav="${v}" ${S.view === v && !S.open ? 'aria-current="page"' : ''}><span class="nl">${esc(l)}</span>${h.k !== 'admin' && MGR_VIEWS.has(v) ? mgrTag(true) : ''}${b}</button>`).join('')}</div>` : ''}</div>`; };
  const dues = nowDue();
  const main = `<div class="nmain">${hs.filter(h => tabK.includes(h.k)).map(btn).join('')}
    <button type="button" class="tab nmorebtn" data-a="more" aria-expanded="${S.moreOpen}">${icon('more')}<span class="nl">その他</span>${dues.length ? `<span class="badge warn">${dues.length}</span>` : ''}</button></div>`;
  const sub = `<div class="nsub ${S.moreOpen ? 'open' : ''}">${dueNav(dues)}${hs.filter(h => !tabK.includes(h.k)).map(btn).join('')}</div>`;
  return main + sub;
}
// 上に出すもの（見本）。ホーム・申請する・わたしの申請・承認待ち（承認する人だけ）。ほかは「その他」を開いて選ぶ。
const TOP_VIEWS = ['home', 'new', 'list', 'wait'];
const TOP_SINGLE = ['money', 'org', 'help', 'me'];   // 1つだけの画面は「そのほか」に集める
// 12/16 あがさん決定（カード「この案で作る」）：「申請する」「わたしの申請」「承認待ち」も、押すと下に開く
// 中に並べるのは左のメニューと同じ出し分け（hubDefs）の画面だけ。並べた画面は「その他」から外す。
function topDrops() {
  const hs = hubDefs(), vw = Object.fromEntries(hs.flatMap(h => h.views.map(x => [x[0], x])));
  const types = S.types.filter(t => t.in_use && typeOn(t)), gOf = x => x.grp || 'その他';
  const groups = [...new Set([...GRP_ORDER, ...types.map(gOf)])].filter(g => types.some(x => gOf(x) === g));
  const mine = S.ringi.filter(isMine), cnt = k => k === 'all' ? mine.length : mine.filter(r => r.status === k).length;
  const out = {};
  if (vw.new) out.new = { views: ['new'], cols: [
    ...groups.map(g => ({ h: g, ic: GRP_ICON[g] || 'doc', items: types.filter(x => gOf(x) === g).map(x => `<button type="button" data-a="ddType" data-id="${x.id}"><span class="nl">${esc(x.name)}</span></button>`) })),
    { h: 'ほか', ic: 'more', items: [`<button type="button" data-nav="new"><span class="nl">種類の一覧から選ぶ（下書きの続き・よく使う）</span></button>`] }] };
  if (vw.list) out.list = { views: ['list', 'archive'], cols: [
    { h: 'わたしの申請', ic: 'doc', items: LF.filter(([k]) => !['no', 'wd'].includes(k) || cnt(k)).map(([k, l]) => `<button type="button" data-nav="list" data-lf="${k}" ${S.view === 'list' && !S.open && S.listFilter === k ? 'aria-current="page"' : ''}><span class="nl">${l}</span>${k === 'back' && cnt(k) ? `<span class="badge warn">${cnt(k)}</span>` : `<span class="dn num">${cnt(k)}</span>`}</button>`) },
    ...(vw.archive ? [{ h: '控え', ic: 'print', items: [`<button type="button" data-nav="archive" ${S.view === 'archive' && !S.open ? 'aria-current="page"' : ''}><span class="nl">書類の保管（A4）</span></button>`] }] : [])] };
  const wv = ['wait', 'done', 'sub'].filter(v => vw[v]);   // 受け箱・物品購入の一覧は承認する人でない人にもあるので「その他」のまま（人によって場所が変わらないように）
  if (vw.wait) out.wait = { views: wv, cols: [{ h: OKW() + 'する', ic: 'inbox', items: wv.map(v => `<button type="button" data-nav="${v}" ${S.view === v && !S.open ? 'aria-current="page"' : ''}><span class="nl">${esc(vw[v][1])}</span>${MGR_VIEWS.has(v) && v !== 'wait' ? mgrTag(true) : ''}${vw[v][2] || ''}</button>`) }] };
  return out;
}
function navHtmlTop() {
  const hs = hubDefs(), has = v => hs.some(h => h.views.some(x => x[0] === v));
  const dd = topDrops(), ddViews = new Set(Object.values(dd).flatMap(x => x.views));
  const cur = v => S.view === v && !S.open ? 'aria-current="page"' : '';
  const w = waitingForMe().length, back = S.ringi.filter(r => isMine(r) && r.status === 'back').length;
  const it = (v, label, ic, badge = '', cls = '') => !has(v) ? '' : dd[v]
    ? `<button type="button" class="tn tdd ${cls}" data-a="ddT" data-k="${v}" aria-expanded="${S.dd === v}" ${!S.open && dd[v].views.includes(S.view) ? 'aria-current="page"' : ''}>${icon(ic)}<span class="nl">${label}</span>${badge}<span class="tchev">${icon('chevr')}</span></button>`
    : `<button type="button" class="tn ${cls}" data-nav="${v}" ${cur(v)}>${icon(ic)}<span class="nl">${label}</span>${badge}</button>`;
  const inTop = new Set([...TOP_VIEWS, ...ddViews]);
  const rest = hs.map(h => ({ ...h, views: h.views.filter(v => !inTop.has(v[0])) })).filter(h => h.views.length);
  const groups = rest.filter(h => !TOP_SINGLE.includes(h.k)), singles = rest.filter(h => TOP_SINGLE.includes(h.k));
  const moreCur = !S.open && !inTop.has(S.view);
  const curLabel = moreCur ? (hs.flatMap(h => h.views).find(x => x[0] === S.view) || [])[1] : '';
  const dues = nowDue();
  const row = (v, l, b, admin) => `<button type="button" data-nav="${v}" ${cur(v)}><span class="nl">${esc(l)}</span>${!admin && MGR_VIEWS.has(v) ? mgrTag(true) : ''}${b || ''}</button>`;
  const grp = h => `<div class="tpg"><div class="tpgh">${icon(h.ic)}<b>${esc(h.k === 'req' ? '申請・購入（ほか）' : h.label)}</b>${h.k === 'admin' ? mgrTag(true) : ''}</div>${h.views.map(([v, l, b]) => row(v, l, b || (h.views.length === 1 && h.k !== 'req' ? h.badge : ''), h.k === 'admin')).join('')}</div>`;
  const one = singles.length ? `<div class="tpg"><div class="tpgh">${icon('more')}<b>そのほか</b></div>${singles.map(h => row(h.views[0][0], h.views[0][1], h.badge, false)).join('')}</div>` : '';
  return `<div class="tnrow">
    ${it('home', 'ホーム', 'home')}
    ${it('new', '申請する', 'new', '', 'tnew')}
    ${it('list', 'わたしの申請', 'doc', back ? `<span class="badge warn" title="差し戻し">${back}</span>` : '')}
    ${it('wait', OKW() + '待ち', 'inbox', w ? `<span class="badge" title="${OKW()}待ち">${w}</span>` : '')}
    ${rest.length ? `<button type="button" class="tn tmore" data-a="more" aria-expanded="${S.moreOpen}" ${moreCur ? 'aria-current="page"' : ''}>${icon('more')}<span class="nl">その他${curLabel ? `<small>：${esc(curLabel)}</small>` : ''}</span>${dues.length ? `<span class="badge warn" title="締め切りのあるもの">${dues.length}</span>` : ''}<span class="tchev">${icon('chevr')}</span></button>` : ''}
  </div>
  ${S.dd && dd[S.dd] ? `<div class="tpanel tddp open" data-for="${S.dd}"><div class="tpgrid">${dd[S.dd].cols.map(c => `<div class="tpg"><div class="tpgh">${icon(c.ic)}<b>${esc(c.h)}</b></div>${c.items.join('')}</div>`).join('')}</div></div>` : ''}
  <div class="tpanel ${S.moreOpen ? 'open' : ''}" ${S.moreOpen ? '' : 'hidden'}><div class="tpgrid">${groups.map(grp).join('')}${one}</div></div>`;
}
function hubTabs() {
  if (!MENU_NEW || S.open) return '';
  const h = hubOf(S.view); if (!h) return '';
  // 上のメニューの見本では、上に出ていない画面のときだけ、同じまとまりのほかの画面をタブで出す
  const ddv = MENU_TOP ? new Set(Object.values(topDrops()).flatMap(x => x.views)) : new Set();
  const vs = MENU_TOP ? (TOP_VIEWS.includes(S.view) || ddv.has(S.view) ? [] : h.views.filter(v => !TOP_VIEWS.includes(v[0]) && !ddv.has(v[0]))) : h.views;
  if (vs.length < 2) return '';
  return `<nav class="hubtabs" aria-label="${esc(h.label)}">${vs.map(([v, l]) => `<button type="button" data-nav="${v}" ${S.view === v ? 'aria-current="page"' : ''}>${esc(l)}</button>`).join('')}</nav>`;
}
// 上の帯の「だれが入っているか」：部署の札＋名前（12/17）。札の色は部署ごとに決まる（同じ部署はいつも同じ色）
function meBadge(me) {
  let h = 0; for (const ch of String(me.dept || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return `<span class="nmd" style="--av:${AV_COLORS[h % AV_COLORS.length]}">${esc(me.dept || '')}</span><b class="nmn">${esc(me.name)}</b>`;
}
let lastKey = '';
function render() {
  if (!S.me) return;
  document.body.classList.remove('at-login', 'booting');
  $('#bar').hidden = false; $('#navbar').hidden = false;
  $('#me').innerHTML = meBadge(S.me);   // 12/17 あがさん：頭文字の丸はなくし、部署を色つきの札に・名前を大きく。職種はここにだけ出さない
  renderBell(); punchChip();
  $('#qc').innerHTML = quickCards(); $('#qc').hidden = false;   // 案D：ホームでは同じ数字のタイルがあるので、上の帯は出さない   // 上の帯の件数（どの画面でも見える）。ホームの「やること」は、その中身を順に並べたもの（12/1 あがさん「上のカードはわかりやすい」で戻した）
  $('#nav').innerHTML = MENU_NEW ? navHtmlNew() : navHtml();
  if (MENU_TOP) { $('#topnav').innerHTML = navHtmlTop(); $('#topnav').hidden = false; }
  if (MENU_TOP && S.dd) { const b = $(`.tdd[data-k="${S.dd}"]`), p = $('.tddp'); if (b && p) p.style.left = Math.max(0, Math.min(b.offsetLeft, window.innerWidth - p.offsetWidth - 8)) + 'px'; }   // 押した所の真下に開く
  document.body.classList.toggle('menu-new', MENU_NEW);
  document.body.classList.toggle('menu-top', MENU_TOP);
  document.body.classList.toggle('more-open', S.moreOpen || (MENU_TOP && !!S.dd));
  renderNotes();
  requestAnimationFrame(fitA4);
  if (S.view === 'otbulk') requestAnimationFrame(a4Layout);   // 12/13 時間外をまとめて出すも紙の形（パソコンだけ）
  if (!winEnsure()) { $('#view').innerHTML = hubTabs() + winLoading(); return; }   // 12/12 この画面に要る分をまだ読んでいない → 読んでから描く
  const r = S.open ? R(S.open) : null;
  const key = r ? 'r' + r.id : S.view + (S.edit || '') + (S.view === 'new' ? S.step : '');
  $('#view').innerHTML = r ? detail(r) : hubTabs() + (h => h.includes('class="older"') ? h : h + olderBar())((VIEWS[S.view] || VIEWS.home)());
  if (key !== lastKey) { const v = $('#view'); v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); lastKey = key; }
  seenMark(r);   // 見た記録（12/13）
  if ($('#nf')) { updateForm(true); renderPick(); }
}

// お知らせの行を押したときの行き先（申請・院内のお知らせ）
const noteAttr = n => n.ringi_id ? `data-open="${n.ringi_id}"` : /^bulletin:\d+$/.test(n.link || '') ? `data-a="goBul" data-b="${n.link.split(':')[1]}"`
  : /^dnote:\d+$/.test(n.link || '') ? `data-a="goDn" data-id="${n.link.split(':')[1]}"`
  : /^(hr|contract|license|survey|stress|dorm|car|nenmatsu|mail|nikkei|attclose):\d+$/.test(n.link || '') ? `data-a="goLink" data-link="${esc(n.link)}"` : ['leave', 'access', 'audit'].includes(n.link) ? `data-a="goLink" data-link="${esc(n.link)}"` : '';
// ホームに出す「回覧」と「読んでほしいお知らせ」
// 発注されて、まだ受け取っていない自分の購入（届いたら「受け取った」を押す）
function homeAlerts() {
  const cs = myCirc(), bs = bulToRead();
  return `${duePanel()}${typeof carHomeAlert === 'function' ? carHomeAlert() : ''}${cs.length ? `<section class="alert info"><span class="ai">${icon('eye')}</span><div class="ax"><b>回覧が ${cs.length}件 届いています</b><p>${cs.slice(0, 3).map(r => esc(r.title)).join('・')}${cs.length > 3 ? ' ほか' : ''}。読んだら「見た」を押してください。</p></div><button class="btn" type="button" data-open="${cs[0].id}">見る</button></section>` : ''}
  ${bs.length ? `<section class="alert wait"><span class="ai">${icon('mega')}</span><div class="ax"><b>読んでほしいお知らせが ${bs.length}件 あります</b><p>${bs.slice(0, 3).map(b => esc(b.title)).join('・')}</p></div><button class="btn" type="button" data-nav="board">お知らせを見る</button></section>` : ''}`;
}
function renderNotes() {
  const box = $('#notes'); box.hidden = !S.notesOpen;
  $('#bell').setAttribute('aria-expanded', S.notesOpen);
  if (!S.notesOpen) return;
  const ns = S.notices.slice(0, 30);
  box.innerHTML = `<div class="nhead"><h2>お知らせ</h2><div class="row">
    ${S.notices.some(n => !n.is_read) ? '<button class="btn text sm" type="button" data-a="readAll">すべて読んだことにする</button>' : ''}
    <button class="btn sm" type="button" data-a="closeNotes">閉じる</button></div></div>
  <div class="list">${ns.length ? ns.map(n => `<div class="li ${noteAttr(n) ? 'click' : ''} ${n.is_read ? '' : 'unread'}" ${noteAttr(n)}><span class="ndot" aria-hidden="true"></span><div class="main"><b>${esc(n.text)}</b><div class="sub num">${fmtAt(n.at)}</div></div>${n.is_read ? '' : '<span class="lbl turn">新着</span>'}</div>`).join('') : emptyArt('お知らせはありません')}</div>
  ${tri('<p class="nfoot">本番では、スマホにも同じ知らせが届くようにできます（お試し版ではこの画面だけ）。</p>')}`;
}

// ---------------------------------------------------------------- 画面の上の帯：自分に関係する件数（どの画面でも見える）
// 読んでほしいもの（回覧・お知らせ など）。種類が増えたらここへ足す。
function readItems() {
  const out = [];
  myCirc().forEach(r => out.push({ ic: 'eye', kind: '回覧', title: r.title, attr: `data-open="${r.id}"`, sub: `${esc(P(r.owner_id).name)}さん・${esc(r.type_name)}` }));
  bulToRead().forEach(b => out.push({ ic: 'mega', kind: 'お知らせ', title: b.title, attr: `data-a="goBul" data-b="${b.id}"`, sub: '読んだら「読みました」を押す' }));
  (window.EXTRA_READ || []).forEach(f => out.push(...f()));
  // 締め切りや確認事項に出るものは、ここには重ねない（12/3）
  return HOME_ALT === 'd' ? out.filter(x => !x.inDue) : out;
}
// 期限が近いもの（3日以内・過ぎたもの）
function dueItems() {
  const out = [];
  S.ringi.filter(r => r.status === 'wait' && r.due_date && dueLeft(r) <= 3 && (isMine(r) || myTurn(r)))
    .forEach(r => out.push({ ic: 'clock', kind: myTurn(r) ? 'あなたの決裁' : '自分の申請', title: r.title, attr: `data-open="${r.id}"`, left: dueLeft(r), sub: `期限 ${md(r.due_date)}` }));
  (window.EXTRA_DUE || []).forEach(f => out.push(...f()));
  return out.sort((a, b) => a.left - b.left);
}
const leftText = n => n < 0 ? `${-n}日過ぎ` : n === 0 ? '今日まで' : `あと${n}日`;
function quickCards() {
  if (!S.me) return '';
  const back = S.ringi.filter(r => isMine(r) && r.status === 'back').length;
  const ap = isApprover();
  const items = [
    ['undo', 'back', '差し戻し', '戻し', back, 'data-nav="list" data-lf="back"', '差し戻されて、直して出し直すもの'],
    ...(ap ? [['inbox', 'turn', '承認待ち', '承認', waitingForMe().length, 'data-nav="wait"', 'あなたの承認を待っているもの']] : []),
    ['eye', 'info', '読んでほしい', '読む', readItems().length, 'data-nav="todo" data-to="tdRead"', '回覧・お知らせなどで、まだ見ていないもの'],
    ['clock', 'wait', '期限が近い', '期限', dueItems().length, 'data-nav="todo" data-to="tdDue"', '期限が近いもの・過ぎたもの'],
  ];
  const todo = myTodo();
  if (todo) items.push(['warn', 'back', '勤務の確かめ', '勤務', todo, 'data-nav="work"', '打刻もれ・退勤のずれなど、確かめること']);
  if (HOME_ALT === 'd') {   // 新しいホームと同じ言葉にそろえる（12/2）：差し戻し＋勤務の確かめ → 確認事項、期限が近い → 締め切り
    const ckn = myChecks().reduce((x, r) => x + r.n, 0);
    for (let i = items.length - 1; i >= 0; i--) if (['差し戻し', '勤務の確かめ', '期限が近い'].includes(items[i][2])) items.splice(i, 1);
    items.unshift(['warn', 'back', '確認事項', '確認', ckn, 'data-a="goChecks"', '打刻・時間のずれ・差し戻しなど、確かめること']);
    items.push(['clock', 'wait', '締め切り', '締切', nowDue().length, 'data-a="goShime" data-t="now"', '締め切りのあるもの（アンケート・年末調整など）']);
    // 院内メールは、まだ読んでいないものがなくても、いつも出す（すぐ開けるように。12/3 あがさん）
    if (S.mailReady) items.push(['mail', 'info', '院内メール', 'メール', mailUnreadN(), 'data-a="goMail"', 'まだ読んでいない院内メール', true]);
  }
  if (missApplies()) items.push(['file', 'back', '未提出', '未提出', missItems().length, 'data-nav="todo" data-to="tdMiss"', '出すものを、まだ出していない人（寮の証券の写し・休みの希望など）']);
  return items.filter(x => x[4] > 0 || x[7]).map(([ic, cls, l, sh, n, nav, tip]) => `<button type="button" class="qcard ${n ? cls : 'zero'} ${nav.includes('"work"') ? 'qwork' : ''}" ${nav} title="${tip}"><span class="qi">${icon(ic)}</span><span class="qn num">${n}</span><span class="ql">${l}</span><span class="qs">${sh}</span></button>`).join('');
}
// ---------------------------------------------------------------- それぞれの画面
const VIEWS = {};
// やること：読んでほしいもの・期限が近いもの をまとめて見る
VIEWS.todo = function () {
  const rd = readItems(), du = dueItems();
  const li = x => `<li class="click" ${x.attr}><span class="tdi">${icon(x.ic)}</span><div class="x"><b>${esc(x.title)}</b><span>${esc(x.kind)}・${x.sub}</span></div>${x.left != null ? `<span class="lbl ${x.left < 0 ? 'back' : x.left <= 1 ? 'wait' : 'line'} sm">${leftText(x.left)}</span>` : ''}${icon('chevr')}</li>`;
  return `${pageHead('やること', 'あなたに読んでほしいものと、期限が近いものです。画面のいちばん上の数と同じです。')}
  <section class="panel flush" id="tdRead"><div class="panel-h"><h2>読んでほしいもの（${rd.length}件）</h2></div>${rd.length ? `<ul class="mini">${rd.map(li).join('')}</ul>` : emptyArt('いま読んでほしいものはありません')}</section>
  <section class="panel flush" id="tdDue"><div class="panel-h"><h2>期限が近いもの（${du.length}件）</h2><span class="sub">3日以内に期限が来るもの・過ぎたもの</span></div>${du.length ? `<ul class="mini">${du.map(li).join('')}</ul>` : emptyArt('期限が近いものはありません')}</section>
  ${missApplies() ? missPanel(li) : ''}`;
};


// ---------------------------------------------------------------- ホームの「やること」（12/1）
// 差し戻し・決裁待ち・期日の来た用事・期限の近い申請・届が要る勤務のずれ・未提出・受け取り・読んでほしいもの を、急ぐ順に1つの一覧へ。
// 上の帯の件数と、ホームにばらばらに出ていた知らせは、ここにまとめた。
function homeTodoItems() {
  const out = [];
  const add = (pri, cls, ic, title, sub, mark, attr, extra = {}) => out.push({ pri, cls, ic, title, sub, mark, attr, ...extra });
  S.ringi.filter(r => isMine(r) && r.status === 'back').forEach(r => add(0, 'back', 'undo', `差し戻されています：${r.title}`, `${esc(P(r.last_by).name)}さんより「${esc(r.last_comment || '')}」`, '直して出し直す', `data-open="${r.id}"`));
  if (isApprover()) {
    const w = waitingForMe(), quick = w.filter(canBulk).slice(0, 4), rest = w.filter(r => !quick.includes(r)), late = rest.filter(r => waitDays(r) >= 3).length;
    // 休み・勤務の申請（お金のかからないもの）は1件ずつ出し、その場で「承認」を押せる
    quick.forEach(r => add(waitDays(r) >= 3 ? 0 : 1, 'turn', 'inbox', `${r.type_name}：${P(r.owner_id).name}さん`, esc(r.title + '・' + (waitDays(r) ? waitDays(r) + '日待ち' : '今日の申請')), '開く', `data-open="${r.id}"`, { qa: `<button type="button" class="btn sm primary tq" data-a="quickOk" data-id="${r.id}">${icon('check')}承認</button>` }));
    if (rest.length) add(late ? 0 : 1, late ? 'back' : 'turn', 'inbox', `${quick.length ? 'ほかに' : 'あなたの'}${OKW()}を待っている申請が ${rest.length}件`, late ? `うち ${late}件は3日以上待っています` : 'お金のかかる申請などは、中身を見て決裁します', '決裁する', 'data-nav="wait"');
  }
  // 自動で残した書きかけ（12/13 改善案6）：7日以内のものを「やること」に出す
  if (S.draftReady) S.drafts.filter(d => d.data && d.data.auto && Date.now() - Date.parse(d.updated_at) < 7 * 864e5).slice(0, 3)
    .forEach(d => add(1, 'wait', 'doc', `書きかけの申請があります：${d.title || T(d.type_id)?.name || '（件名なし）'}`, esc(`${T(d.type_id)?.name || ''}・${fmtAt(d.updated_at)} に自動で残しました`), '続きを書く', `data-a="openDraft" data-id="${d.id}"`));
  const np = needPunch();
  if (np) add(0, 'wait', 'clock', '今日の出勤の打刻がまだです', esc(`「出勤する」を押してください${np.text ? '。' + np.text : ''}`), '打刻する', 'data-nav="work"');
  const nd = nowDue();
  nd.forEach(x => add(x.due && daysTo(x.due) < 0 ? 0 : 1, dueCls(x), x.icon || 'info', x.label, esc(dueWhen(x) || '期日なし・お早めに'), x.mark || '未提出', dueAttr(x)));
  dueItems().filter(x => !nd.some(n => (x.attr || '').includes(`"${n.view}`) || n.label === x.kind)).forEach(x => add(x.left < 0 ? 0 : 1, x.left <= 1 ? 'back' : 'wait', x.ic, x.title, `${esc(x.kind)}・${x.sub}`, leftText(x.left), x.attr));
  const wt = S.workReady ? myTodo() : 0;
  if (wt) add(1, 'back', 'warn', `勤務に、届が出ていないずれが ${wt}件`, '遅刻・早退・時間外・打刻忘れなど。ボタンから入力済みの届を出せます', '届を出す', 'data-nav="work" data-to="dayList"');
  if (missApplies()) { const n = missItems().length; if (n) add(2, 'wait', 'file', `まだ出していないものが ${n}件`, '寮の証券の写し・雇用契約・休みの希望など（出していない人の一覧）', '見る', 'data-nav="todo" data-to="tdMiss"', { n }); }
  const rd = readItems();
  const qread = x => { const b = /data-b="(\d+)"/.exec(x.attr || ''), o = /data-open="(\d+)"/.exec(x.attr || '');
    return x.kind === 'お知らせ' && b ? `<button type="button" class="btn sm tq" data-a="bulRead" data-b="${b[1]}">${icon('check')}読みました</button>`
      : x.kind === '回覧' && o ? `<button type="button" class="btn sm tq" data-a="circSeen" data-id="${o[1]}">${icon('check')}見た</button>` : ''; };
  if (rd.length <= 3) rd.forEach(x => add(3, 'info', x.ic, x.title, `${esc(x.kind)}・${x.sub}`, '読む', x.attr, { qa: qread(x) }));
  else add(3, 'info', 'eye', `読んでほしいものが ${rd.length}件`, esc([...new Set(rd.map(x => x.kind))].map(k => `${k} ${rd.filter(x => x.kind === k).length}件`).join('・')), '読む', 'data-nav="todo" data-to="tdRead"');
  return out.sort((a, b) => a.pri - b.pri);
}
function todoPanel() {
  const its = homeTodoItems(), max = 12;
  const row = x => `<li class="${x.qa ? 'hasq' : ''}"><button type="button" class="todoi ${x.cls}" ${x.attr}><span class="si ${x.cls}">${icon(x.ic)}</span><span class="tx"><b>${esc(x.title)}</b><span class="sub">${x.sub}</span></span><span class="lbl ${x.cls === 'info' ? 'line' : x.cls} tm">${esc(x.mark)}${x.n != null ? ` <b class="qn num">${x.n}</b>` : ''}</span>${icon('chevr')}</button>${x.qa || ''}</li>`;
  return `<section class="panel flush hometodo" id="homeTodo"><div class="panel-h"><h2>やること${its.length ? `<span class="tcount num">${its.length}</span>` : ''}</h2>${its.length ? '<button class="btn text sm" type="button" data-nav="todo">読んでほしいもの・期限・未提出をまとめて見る</button>' : ''}</div>
    ${its.length ? `<ul class="todol">${its.slice(0, max).map(row).join('')}</ul>${its.length > max ? `<p class="small muted pfoot">ほか ${its.length - max}件は「まとめて見る」から</p>` : ''}`
      : `<div class="todonone"><span class="si ok">${icon('check')}</span><div><b>いま、やることはありません</b><p class="sub">差し戻しや期日の用事が来ると、ここに出ます。</p></div></div>`}</section>`;
}
// わたしの申請（短い一覧）：差し戻し・申請中・2週間以内に決裁されたものを5件まで
function myReqMini() {
  const mine = S.ringi.filter(isMine);
  const ord = { back: 0, wait: 1, ok: 2, no: 3, wd: 4 };
  const list = mine.filter(r => r.status === 'back' || r.status === 'wait' || (r.status === 'ok' && decidedAt(r) && Date.now() - Date.parse(decidedAt(r)) < 14 * 864e5))
    .sort((a, b) => ord[a.status] - ord[b.status] || b.id - a.id).slice(0, 5);
  const n = k => mine.filter(r => r.status === k).length;
  return `<section class="panel flush myreq"><div class="panel-h"><h2>わたしの申請</h2><span class="sub">申請中 ${n('wait')}件・差し戻し ${n('back')}件・決裁済み ${n('ok')}件</span><button class="btn text sm" type="button" data-nav="list">すべて見る</button></div>
    ${list.length ? `<ul class="mini">${list.map(r => `<li class="click" data-open="${r.id}">${pill(r)}<div class="x"><b>${esc(r.title)}</b><span>${esc(r.type_name)}・${r.status === 'wait' ? esc(curText(r)) : r.status === 'ok' ? fmtDay(decidedAt(r)) + ' 決裁' : '申請日 ' + fmtDay(r.created_at)}</span></div>${icon('chevr')}</li>`).join('')}</ul>`
      : emptyArt('いま動いている申請はありません', '左上の「申請する」から、有給休暇や物品購入などを出せます。')}</section>`;
}
// 「はじめての方へ」は、この端末で最初の3回だけ（「もう出さない」で消える）
let _howtoCounted = false;
function howtoTip() {
  if (!TRIAL) return '';
  let n = 1;
  try { n = +(localStorage.getItem('ringi_howto_n') || 0); if (!_howtoCounted) { _howtoCounted = true; n += 1; localStorage.setItem('ringi_howto_n', String(n)); } } catch (_) { n = 1; }
  if (n > 3) return '';
  return `<section class="panel tip"><span class="ai">${icon('info')}</span><div><b>はじめての方へ</b><p class="sub" style="margin:2px 0 0">お試しの進め方（1時間ほど）を見ながら、何人かの立場で試してみてください。</p></div><div class="row"><button class="btn" type="button" data-nav="howto">進め方を見る</button><button class="btn text sm" type="button" data-a="howtoOff">もう出さない</button></div></section>`;
}

// ホーム：決裁する人は「決裁待ち」、職員は「わたしの申請」の進み具合
VIEWS.home = function () {
  if (!isApprover()) return staffHome();
  if (!['a', 'b', 'c', 'd'].includes(HOME_ALT)) return inbox(true);
  const [h0, h1] = inbox('alt').split('<!--/head-->');   // 見出しと本体を分ける
  if (HOME_ALT === 'a' || HOME_ALT === 'd') return homeAlt(HOME_ALT, pageHead(`${esc(S.me.name)} さん`, todayLabel()), '');
  return homeAlt(HOME_ALT, h0, h1 + myReqMini());
};
VIEWS.wait = function () { return inbox(false); };

function inbox(withMinis) {
  const all = waitingForMe().sort((a, b) => waitDays(b) - waitDays(a) || a.id - b.id);
  const grp = r => T(r.type_id)?.grp || 'その他';
  const groups = [...new Set([...GRP_ORDER, ...all.map(grp)])];
  if (S.inboxTab !== 'all' && !groups.includes(S.inboxTab)) S.inboxTab = 'all';
  const list = all.filter(r => S.inboxTab === 'all' || grp(r) === S.inboxTab);
  [...S.sel].forEach(id => { if (!list.some(r => r.id === id && canBulk(r))) S.sel.delete(id); });
  const late = all.filter(r => waitDays(r) >= 3).length;
  const month = todayYmd().slice(0, 7);
  const doneMonth = S.route.filter(x => x.stamped_by === S.me.id && x.stamped_at && new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date(x.stamped_at)).startsWith(month)).length;
  const myPost = S.posts.filter(p => p.holder_id === S.me.id).map(postLabel).join('・') || `${S.me.dept}`;
  const mine = S.ringi.filter(isMine).slice(0, 3);
  const stuck = can('all') ? S.ringi.filter(r => r.status === 'wait' && waitDays(r) >= 3) : [];
  return `
  ${pageHead(OKW() + '待ち', `あなた（${esc(myPost)}）の${OKW()}を待っている申請です。待っている日数が長い順に並んでいます。`)}<!--/head-->
  ${withMinis ? homePunchTop() + todoPanel() + homePunchBottom() : ''}
  ${withMinis ? '' : summary([['inbox', 'turn', OKW() + '待ち', all.length, 'data-a="noop"'], ['clock', 'back', '3日以上待っている', late, 'data-a="noop"'], ['check', 'ok', '今月 決裁した', doneMonth, isApprover() ? 'data-nav="done"' : '']])}
  <section class="panel flush">
    ${tabs([['all', 'すべて', all.length], ...groups.filter(g => g !== 'その他' || all.some(r => grp(r) === g)).map(g => [g, g, all.filter(r => grp(r) === g).length])], S.inboxTab, 'data-ibt')}
    ${rows(list, `いま、あなたの${OKW()}を待っている申請はありません`, { wait: true, bulk: amBulk() })}
    ${S.sel.size ? `<div class="bulk"><span><b class="num">${S.sel.size}件</b>を選んでいます</span><span class="sp"></span>
      ${list.filter(canBulk).some(x => !S.sel.has(x.id)) ? `<button class="btn text" type="button" data-a="bulkAll">ここに出ている${list.filter(canBulk).length}件をすべて選ぶ</button>` : ''}<button class="btn text" type="button" data-a="clearSel">選ぶのをやめる</button><button class="btn primary" type="button" data-a="bulkApprove">${icon('check')}選んだ${S.sel.size}件を${[...S.sel].map(R).filter(Boolean).every(finalsHere) ? '決裁' : '承認'}する</button></div>`
      : list.some(canBulk) ? `<p class="bulkhint">${icon('info')}左のチェックを付けると、まとめて承認できます。<button class="btn sm" type="button" data-a="bulkAll">ここに出ている${list.filter(canBulk).length}件をすべて選ぶ</button>　中身を見たい申請は、行を押すと開きます。</p>` : ''}
  </section>
  ${stuck.length ? `<section class="panel flush"><div class="panel-h"><h2>止まっている申請（3日以上）</h2><span class="sub">いまの段の人へ、自動で催促のお知らせが届きます（1日1回）</span></div>${rows(stuck, '', { wait: true })}</section>` : ''}
  ${withMinis === 'alt' ? '' : withMinis ? myReqMini() + howtoTip() : ''}`;
}


// ---------------------------------------------------------------- ホームの案（12/1 試し：?home=a / b / c で切り替え。選んでもらったら1つに決める）
// 12/2 あがさん「わりといいんじゃない？」で、案D（AとCを合わせた形）を標準にした。?home=old で前のホームに戻せる（この端末だけ）。
const HOME_ALT = (() => { let v = ''; try { const q = new URLSearchParams(location.search).get('home'); if (q) localStorage.setItem('ringi_home_alt', q); v = (q || localStorage.getItem('ringi_home_alt') || '').toLowerCase(); } catch (_) { v = ''; } return v === 'old' ? '' : v || 'd'; })();
const WDJ = ['日', '月', '火', '水', '木', '金', '土'];
const wdOf = ymd => new Date(`${ymd}T12:00:00+09:00`).getDay();
const hText = m => m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + '分' : ''}` : `${m}分`;
// 今月の勤務の数字（本人）
function myMonthNums() {
  if (!S.workReady) return null;
  const ym = todayYmd().slice(0, 7), sm = monthSum(S.me.id, ym), ls = S.extraReady ? leaveStat(S.me.id) : null;
  const ws = S.planReady ? watchStat(S.me.id, ym) : null;
  return { ym, sm, ls, ws, otPct: Math.min(100, Math.round(sm.ot / Math.max(1, OT.month) * 100)) };
}
function wMonth() {
  const n = myMonthNums(); if (!n) return '';
  const row = (l, v, extra = '') => `<div class="wr"><span class="wl">${l}</span><b class="wv num">${v}</b>${extra}</div>`;
  return `<section class="panel wid"><div class="wh"><h3>${icon('clock')}今月の勤務</h3><button class="btn text sm" type="button" data-nav="work">くわしく</button></div>
    ${row('出勤した日', `${n.sm.workDays}<small>日</small>`)}
    ${row('時間外', hText(n.sm.ot), `<span class="wbar ${n.otPct >= 80 ? 'warn' : ''}"><i style="width:${n.otPct}%"></i></span><span class="wsub">上限 ${OT.month / 60}時間</span>`)}
    ${n.ls ? row('有給の残り', `${dtxt(n.ls.left)}<small>日</small>`, n.ls.granted >= 10 && n.ls.taken < 5 ? `<span class="wsub back">年5日まで あと${dtxt(5 - n.ls.taken)}日</span>` : '') : ''}
    ${n.ws ? row('夜勤', `${Math.max(n.ws.night, n.ws.pNight)}<small>回</small>`, `<span class="wsub">月${GAP.nightN}回まで</span>`) : ''}
  </section>`;
}
// この先7日の予定
function weekCells(n = 7) {
  const t = todayYmd();
  return Array.from({ length: n }, (_, i) => addDays(t, i)).map(d => {
    const pl = S.planReady ? planOf(S.me.id, d) : null, c = pl?.code || '', wd = wdOf(d);
    return `<div class="wkc ${d === t ? 'today' : ''} ${wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''}"><span class="wkd">${+d.slice(8)}<small>${WDJ[wd]}</small></span><b class="wkp c-${PLAN_CLS[c] || 'none'}">${c ? esc(c) : '—'}</b></div>`;
  }).join('');
}
function wWeek() {
  if (!S.workReady || !S.planReady) return '';
  return `<section class="panel wid"><div class="wh"><h3>${icon('cal')}この先の予定</h3><button class="btn text sm" type="button" data-nav="work">勤務表</button></div><div class="wk">${weekCells()}</div></section>`;
}
// お知らせ（新しいもの4件）
function wNews(n = 4) {
  if (!S.boardReady) return '';
  const list = S.bul.filter(b => bulLive(b) && isBulTarget(b)).sort((a, b) => b.id - a.id).slice(0, n);
  return `<section class="panel wid"><div class="wh"><h3>${icon('mega')}お知らせ</h3><button class="btn text sm" type="button" data-nav="board">すべて</button></div>
    ${list.length ? `<ul class="wn">${list.map(b => `<li class="click" data-a="goBul" data-b="${b.id}">${b.need_read && !bulRead(b) && b.author_id !== S.me.id ? '<i class="dot" title="まだ読んでいない"></i>' : '<i class="dot off"></i>'}<span class="wt">${esc(b.title)}</span><span class="wd num">${fmtDay(b.created_at)}</span></li>`).join('')}</ul>` : '<p class="sub wpad">いまお知らせはありません</p>'}</section>`;
}
// 部署の今日（所属長・全体の管理者）
function wTeam(deptId) {
  if (!S.workReady || !canTeam()) return '';
  const d0 = teamDepts()[0]; if (!d0) return '';
  const did = deptId || (S.teamDept && teamDepts().some(d => d.id === S.teamDept) ? S.teamDept : d0.id);
  const t = todayYmd(), people = S.staff.filter(x => x.dept_id === did);
  const dn = deptById(did)?.name || d0.name;
  // 勤務ごとに名前を並べる（12/2 あがさん「部署の今日は出勤者の名前が出るように」）。打刻した人には印、出勤の時間なのに打刻がない人は赤。
  const by = {}; let inN = 0, needN = 0;
  people.forEach(x => { const pl = S.planReady ? planOf(x.id, t) : null, c = pl?.code || '予定なし', w = workOf(x.id, t), sh = planShift(pl);
    const late = !w && sh && !['休み', '有給', '明け'].includes(c) && Date.now() >= atOf(t, sh.start_t);
    if (w) inN++; else if (late) needN++;
    (by[c] = by[c] || []).push(`<span class="wnm ${w ? 'in' : late ? 'late' : ''}" title="${w ? '出勤の打刻あり' : late ? '出勤の時間ですが、打刻がありません' : ''}">${esc(x.name.split(' ')[0])}${w ? icon('check') : ''}</span>`); });
  const order = [...PLAN_CODES.map(x => x[0]), '予定なし'].filter(c => by[c]);
  return `<section class="panel wid wteam"><div class="wh"><h3>${icon('cal')}部署の今日<small>${esc(dn)}・${md(t)}</small>${mgrTag()}</h3>${deptId ? '' : '<button class="btn text sm" type="button" data-nav="team">部署の勤務表</button>'}</div>
    <div class="wrows">${order.map(c => `<div class="wrow"><span class="wchip c-${PLAN_CLS[c] || 'none'}">${esc(c)} <b class="num">${by[c].length}</b></span><span class="wnms">${by[c].join('')}</span></div>`).join('')}</div>
    <div class="wfoot">出勤の打刻 <b class="num">${inN}</b>人${needN ? `<span class="wsub back">（まだ ${needN}人）</span>` : ''}</div></section>`;
}
// 数字のタイル（案B）
function homeTiles() {
  const ap = isApprover(), w = ap ? waitingForMe() : [], back = S.ringi.filter(x => isMine(x) && x.status === 'back').length;
  const ck = myChecks(), ckn = ck.reduce((a, r) => a + r.n, 0), cats = [...new Set(ck.map(r => r.cat))].map(c => `${c} ${ck.filter(r => r.cat === c).reduce((a, r) => a + r.n, 0)}`).join('・'), due = nowDue(), late = due.filter(x => x.due && daysTo(x.due) <= 3).length, un = bulToRead().length;
  const tl = (ic, cls, l, n, sub, nav) => `<button type="button" class="htile ${n ? cls : 'zero'}" ${nav}><span class="hti">${icon(ic)}</span><span class="htl">${l}</span><b class="htv num">${n}<small>件</small></b><span class="hts">${sub}</span></button>`;
  return `<div class="htiles">
    ${ap ? tl('inbox', w.some(x => waitDays(x) >= 3) ? 'back' : 'turn', `${OKW()}待ち${mgrTag(true)}`, w.length, `3日以上 ${w.filter(x => waitDays(x) >= 3).length}件`, 'data-nav="wait"') : ''}
    ${tl('warn', 'back', '確認事項', ckn, cats || '打刻・差し戻しなど', ck.length === 1 ? ck[0].attr : 'data-a="goChecks"')}
    ${tl('clock', late ? 'back' : 'wait', '締め切り', due.length, late ? `3日以内 ${late}件` : 'アンケート・年末調整など', 'data-a="goShime" data-t="now"')}
    ${S.boardReady ? tl('mega', 'info', 'お知らせ', un, 'まだ読んでいないもの', 'data-nav="board"') : ''}
  </div>`;
}
// 今日の帯（案C）
function todayBand() {
  const t = todayYmd(), pl = S.planReady ? planOf(S.me.id, t) : null, sh = planShift(pl), st = S.workReady ? myOpenWork() : null, n = myMonthNums();
  const pv = st?.state === 'in' ? `出勤 ${hmOf(Date.parse(st.w.in_at))}（勤務中）` : st?.state === 'done' ? `出勤 ${hmOf(Date.parse(st.w.in_at))}・退勤 ${hmOf(Date.parse(st.w.out_at))}` : needPunch() ? '<span class="txtback">まだ打刻していません</span>' : 'まだ打刻していません';
  return `<section class="panel tband">
    <div class="tb1"><span class="tbl">今日の勤務</span><b class="tbv">${pl ? esc(pl.code) : '予定なし'}${sh ? `<small class="num"> ${shiftTime(sh)}</small>` : ''}</b><span class="tbs">${pv}</span></div>
    ${S.planReady ? `<div class="tb2"><span class="tbl">この先の予定</span><div class="wk sm">${weekCells(7)}</div></div>` : ''}
    ${n ? `<div class="tb3"><div><span class="tbl">今月の時間外</span><b class="num">${hText(n.sm.ot)}</b></div>${n.ls ? `<div><span class="tbl">有給の残り</span><b class="num">${dtxt(n.ls.left)}日</b></div>` : ''}</div>` : ''}
  </section>`;
}

// カード型（案A）：お知らせ・決裁待ち・勤務の確かめ などを、件数と中身の先頭が見えるカードで並べる
function myWorkChecks() {
  if (!S.workReady) return [];
  const t = todayYmd(), out = [];
  const np = needPunch(); if (np) out.push({ t: '今日の出勤の打刻がまだです', sub: esc(np.text || '「出勤する」を押してください'), cls: 'wait', attr: 'data-nav="work"' });
  for (let i = 1; i <= 45 && out.length < 6; i++) { const d = addDays(t, -i); const x = dayInfo(S.me.id, d);
    x.todo.forEach(k => out.push({ t: k.t, sub: `${md(d)}（${WDJ[wdOf(d)]}）`, cls: 'back', attr: 'data-nav="work" data-to="dayList"' })); }
  confirmTodo(S.me.id).forEach(ym => out.push({ t: `${+ym.slice(5)}月の勤務の確認（本人確認）`, sub: `${md(confirmDue(ym))}まで`, cls: 'wait', attr: 'data-nav="work"' }));
  return out;
}
// 確認事項（12/2 あがさん）：「勤務　打刻の確認①」「稟議　差し戻し②」のように、種類ごとに件数で並べる
function myChecks() {
  const out = [], add = (cat, l, n, attr, cls) => { if (n) out.push({ cat, l, n, attr, cls: cls || 'back' }); };
  if (S.workReady) {
    const t = todayYmd(), c = { punch: needPunch() ? 1 : 0, gap: 0 };
    for (let i = 1; i <= 45; i++) dayInfo(S.me.id, addDays(t, -i)).todo.forEach(k => { if (['miss', 'nopunch'].includes(k.k)) c.punch++; else c.gap++; });
    add('勤務', '打刻の確認', c.punch, 'data-nav="work" data-to="dayList"');
    add('勤務', '時間のずれの届', c.gap, 'data-nav="work" data-to="dayList"');
    add('勤務', '勤務の本人確認', confirmTodo(S.me.id).length, 'data-nav="work"', 'wait');
  }
  add('稟議', '差し戻し', S.ringi.filter(x => isMine(x) && x.status === 'back').length, 'data-nav="list" data-lf="back"');
  if (S.mailReady) add('メール', 'たのまれたこと', mailTodoMine().length, 'data-a="goMailTodo"');
  const nb = nowDue().filter(x => x.mark === '差し戻し');
  nb.forEach(x => add('手続き', `${x.label.replace(/（.*$/, '')}の差し戻し`, 1, dueAttr(x)));
  return out;
}
function checksBody(rows) {
  return `<ul class="hcl hkl">${rows.map(r => `<li class="click" ${r.attr}><span class="hkc">${r.cat}</span><span class="hct">${esc(r.l)}</span><b class="hkn ${r.cls} num">${r.n}</b></li>`).join('')}</ul>`;
}
function hcard(o) {
  const n = o.n ?? o.items.length, more = Math.max(0, n - (o.max || 3));
  return `<section class="panel hcard ${n ? o.cls || '' : 'zero'} ${o.wide ? 'wide' : ''}"><div class="hch">
      <span class="si ${n ? o.cls || 'info' : 'info'}">${icon(o.ic)}</span><h3>${o.title}</h3>${o.noCount ? '' : `<b class="hcn num">${n}<small>件</small></b>`}</div>
    ${o.body != null ? o.body : n ? `<ul class="hcl">${o.items.slice(0, o.max || 3).map(x => `<li class="click ${o.two ? 'two' : ''}" ${x.attr || ''}>${x.dot ? '<i class="dot"></i>' : ''}${o.two ? `<span class="h2l"><span class="hct">${esc(x.t)}</span>${x.sub ? `<span class="hcs">${x.sub}</span>` : ''}</span>` : `<span class="hct">${esc(x.t)}</span>${x.sub ? `<span class="hcs">${x.sub}</span>` : ''}`}${x.qa || ''}</li>`).join('')}</ul>` : `<p class="hc0">${o.empty || 'ありません'}</p>`}
    ${o.foot ? `<div class="hcf"><button class="btn text sm" type="button" ${o.foot[1]}>${more ? `ほか${more}件 ・ ` : ''}${o.foot[0]}</button></div>` : ''}</section>`;
}
function homeCards(withTiles) {
  const ap = isApprover(), cards = [];
  const G = g => { cards.push(`<!--${g}-->`); };
  if (ap) { G('act'); const w = waitingForMe().sort((a, b) => waitDays(b) - waitDays(a));
    cards.push(hcard({ ic: 'inbox', cls: w.some(x => waitDays(x) >= 3) ? 'back' : 'turn', title: `${OKW()}待ち${mgrTag()}`, items: w.map(x => ({ t: x.title, sub: `${esc(P(x.owner_id).name)}・${waitDays(x) ? waitDays(x) + '日待ち' : '今日'}`, attr: `data-open="${x.id}"`,
      qa: canBulk(x) ? `<button type="button" class="btn sm primary tq" data-a="quickOk" data-id="${x.id}">承認</button>` : '' })), foot: [OKW() + '待ちの一覧', 'data-nav="wait"'], empty: 'いま決裁を待っている申請はありません' })); }
  const ck = myChecks(), ckn = ck.reduce((a, r) => a + r.n, 0);
  G('act'); if (withTiles) cards.push(hcard({ ic: 'warn', cls: ckn ? 'back' : '', title: '確認事項', n: ckn, items: ck, max: 99, body: ck.length ? checksBody(ck) : null, empty: '確かめることはありません' }));
  const back = S.ringi.filter(x => isMine(x) && x.status === 'back');
  const mine = S.ringi.filter(x => isMine(x) && (withTiles ? x.status === 'wait' : (x.status === 'back' || x.status === 'wait'))).sort((a, b) => (a.status === 'back' ? 0 : 1) - (b.status === 'back' ? 0 : 1) || b.id - a.id);
  G('act'); cards.push(hcard({ ic: back.length && !withTiles ? 'undo' : 'doc', cls: back.length && !withTiles ? 'back' : 'turn', title: `わたしの申請${back.length && !withTiles ? `<span class="hcx back">差し戻し ${back.length}件</span>` : '（申請中）'}`, items: mine.map(x => ({ t: x.title, sub: x.status === 'back' ? '<span class="txtback">差し戻し</span>' : esc(curText(x)), attr: `data-open="${x.id}"` })), foot: ['わたしの申請', 'data-nav="list"'], empty: '回っている申請はありません' }));
  const wc = myWorkChecks();
  G('act'); if (S.workReady && !withTiles) cards.push(hcard({ ic: 'warn', cls: wc.length ? 'back' : '', title: '勤務の確かめ', items: wc.map(x => ({ t: x.t, sub: esc(x.sub), attr: x.attr })), foot: ['わたしの勤務', 'data-nav="work" data-to="dayList"'], empty: '届が要るずれはありません' }));
  if (S.mailReady) { const un = mailThreads().filter(th => th.list.some(mUnreadTo));
    if (un.length) { G('read'); cards.push(hcard({ ic: 'mail', cls: 'info', title: '院内メール', n: un.length, two: true, items: un.map(th => ({ t: th.subject, sub: `${esc(P(th.last.from_id).name)}・${fmtAt(th.at)}`, dot: true, attr: `data-a="goLink" data-link="mail:${th.root}"` })), foot: ['院内メール', 'data-nav="mail"'] })); } }
  // 読んでほしい（上のカード「読んでほしい」と同じ数・同じ中身。12/3 あがさん「5がどこにも出ていない」）
  const rd = readItems();
  G('read'); cards.push(hcard({ ic: 'eye', cls: rd.length ? 'info' : '', title: '読んでほしい', n: rd.length, two: true, max: 4,
    items: rd.map(x => ({ t: x.title, sub: `${esc(x.kind)}${x.sub ? '・' + x.sub : ''}`, dot: true, attr: x.attr,
      qa: x.kind === 'お知らせ' ? `<button type="button" class="btn sm tq" data-a="bulRead" data-b="${(/data-b="(\d+)"/.exec(x.attr) || [])[1]}">読みました</button>` : '' })),
    foot: ['まとめて見る', 'data-nav="todo" data-to="tdRead"'], empty: `いま読んでほしいものはありません${S.boardReady ? '（院内のお知らせはメニューの「お知らせ」から）' : ''}` }));
  const due = nowDue();
  G('read'); cards.push(hcard({ ic: 'clock', cls: due.some(x => x.due && daysTo(x.due) < 0) ? 'back' : due.length ? 'wait' : '', title: '締め切り', items: due.map(x => ({ t: x.label, sub: esc(dueWhen(x) || '日にちの決まりなし'), attr: dueAttr(x) })), max: 4, foot: ['一覧・済んだもの', 'data-a="goShime" data-t="now"'], empty: 'いま締め切りのあるものはありません' }));
  // 未提出（上のカード「未提出」と同じ数）：出すものを、まだ出していない人
  if (missApplies()) { const mi = missItems();
    G('read'); cards.push(hcard({ ic: 'file', cls: mi.length ? 'back' : '', title: `未提出${mgrTag()}`, n: mi.length, two: true, max: 3, items: mi.map(x => ({ t: `${x.kind}：${x.title}`, sub: x.sub, attr: x.attr })), foot: ['出していない人の一覧', 'data-nav="todo" data-to="tdMiss"'], empty: 'いま出していない人はいません' })); }
  // 部署の今日はホームには出さない（12/2 あがさん）。「部署の勤務表」の上に出る。
  G('today'); const mo = withTiles ? '' : wMonth(); if (mo) cards.push(mo.replace('class="panel wid"', 'class="panel wid hcard"'));   // タイルがあるときは、今月の勤務の数字はタイルに
  G('today'); const wk = wWeek(); if (wk) cards.push(wk.replace('class="panel wid"', 'class="panel wid hcard"'));
  if (!withTiles) return `<div class="hcards">${cards.filter(c => !c.startsWith('<!--')).join('')}</div>`;
  // 案D（AとCを合わせた形）：すること／読むもの・期日／今日と今週 で、形と大きさを変える
  const grp = { act: [], read: [], today: [] }; let g = 'act';
  cards.forEach(c => { const m = /^<!--(\w+)-->$/.exec(c); if (m) g = m[1]; else grp[g].push(c); });
  return `${grp.today.length ? `<div class="zone-today">${grp.today.join('')}</div>` : ''}
    <div class="hzones"><div class="zone-act"><h2 class="zt">${icon('check')}あなたがすること</h2>${grp.act.join('')}</div>
    <div class="zone-read"><h2 class="zt">${icon('eye')}読むもの・締め切り</h2>${grp.read.join('')}</div></div>`;
}
function homeAlt(kind, head, mainParts) {
  const ap = isApprover();
  head += dnHome();   // 部署のお知らせはホームのいちばん上（12/17 あがさん）
  if (typeof carHomeAlert === 'function') head += carHomeAlert();   // 車検・保険の期限のお知らせ（まだ「確認しました」を押していないもの。12/17）
  if (kind === 'a') return `${head}${homeCards()}${homePunchBottom()}${howtoTip()}`;
  if (kind === 'd') return `<div class="homed">${head}${homeCards(true)}${homePunchBottom()}${howtoTip()}</div>`;   // AとCの間（12/2 あがさん）：上に数字のタイル、下にカード
  if (kind === 'b') return `${head}<div class="hgA"><div class="hcol">${mainParts}</div><aside class="hside">${wMonth()}${wWeek()}${wTeam()}${wNews()}</aside></div>${homePunchBottom()}${howtoTip()}`;
  return `${head}${homeTiles()}<div class="hgB"><div class="hcol">${mainParts}</div><aside class="hside">${wWeek()}${wTeam()}${wNews(5)}</aside></div>${homePunchBottom()}${howtoTip()}`;
}
function staffHome() {
  if (['a', 'b', 'c', 'd'].includes(HOME_ALT)) return homeAlt(HOME_ALT, pageHead(`${esc(S.me.name)} さん`, todayLabel()), HOME_ALT === 'a' || HOME_ALT === 'd' ? '' : todoPanel() + myReqMini());
  return `
  ${pageHead(`${esc(S.me.name)} さん`, `${todayLabel()}　差し戻しや、やらないといけないことは、上の「やること」にまとまって出ます。`)}
  ${dnHome()}
  ${homePunchTop()}
  ${todoPanel()}
  ${homePunchBottom()}
  ${myReqMini()}
  ${howtoTip()}`;
}

VIEWS.howto = function () {
  const steps = [
    '<b>職員の中村さん</b>（<code>nakamura</code>）で入り、「申請する」から<b>物品購入</b>を出す。回る順番は 所属長 → 財務部長（<b>西村さん</b>、<code>keiri5</code>）→ 事務局長 → 理事長（金額では分けない。12/18）',
    '<b>井上師長</b>（<code>inoue</code>）で入り、「承認待ち」から承認する（承認するのは師長だけ。副師長は承認しない）',
    '<b>西村財務部長</b>（<code>keiri5</code>）で入り、「承認待ち」から承認する',
    '<b>森事務局長</b>（<code>keiri1</code>）で入り、コメントを付けて<b>差し戻す</b>',
    'もう一度<b>中村さん</b>で入り、差し戻された申請を<b>直して出し直す</b>（最初の段から回り直す）',
    '<b>小林さん</b>（<code>kobayashi</code>）で<b>有給休暇</b>や<b>遅刻・早退届</b>を出す。<b>井上師長</b>で入り、「承認待ち」から1件ずつ承認する（有給休暇は、このあと事務局長が決裁する。チェックを付けて<b>まとめて承認</b>できるのは、理事長・診療支援局長・事務局長だけ）。遅刻・早退届は、決裁されると届く部署（財務部総務）の受け箱に入る（有給休暇は受け箱には届かない）',
    '<b>井上師長</b>で入り、<b>親睦会（慶弔）を中村さんの代わりに申請</b>する（代わりに出せるのは上長だけ）。<b>全体の管理者の管理 太郎</b>（<code>keiri4</code>）は「種類と回る順番」で回る順番や<b>届く部署</b>を変えられる',
    '<b>中村さん</b>で「わたしの勤務」を開き、<b>出勤する</b>を押す。3日前の<b>退勤が遅い日（ずれ）</b>の「時間外を申請する」から申請を出す（日にちや時刻は入った状態で開く）',
    '<b>井上師長</b>で「その他」の<b>部署の勤務</b>を開き、確かめることがある人を見る。中村さんの時間外の申請を承認する。時間外は所属長 → 事務局長（<b>森さん</b>）→ 診療支援局長（<b>加藤さん</b>）→ 理事長（<b>近藤さん</b>）の順に回り（12/13）、理事長が決裁すると、中村さんの勤務の記録に「時間外」と出る（財務部総務の<b>青木さん</b>の受け箱にも届く）',
    '<b>清水さん</b>（<code>shimizu</code>）で「わたしの勤務」を開き、<b>退勤の打刻もれ</b>から「打刻の修正」を申請する。<b>小林さん</b>はいま勤務中なので、<b>退勤する</b>を押せる',
    '<b>管理 太郎</b>で「全体の一覧」から<b>言葉や金額で探し</b>、<b>Excelで開ける形で書き出す</b>。3日以上止まっている申請には、<b>自動で催促のお知らせ</b>が届いている',
    '<b>岡田経理課長</b>（<code>keiri2</code>）で「財務部経理の受け箱」を開くと、経理に<b>届く部署</b>が付いた種類（物品購入・一般の稟議など）だけが出る。★などの<b>自分用の印</b>も付けられる。はじめはどの部署にも管理の機能は付いていない。<b>管理 太郎</b>が「使える機能」の<b>部署ごとの決まり</b>で、部署ごとに付けていく',
    '<b>小林さん</b>の「わたしの勤務」で<b>有給の残りと年5日の取得</b>を見る',
    '<b>管理 太郎</b>で「組織図」を開き、<b>3階病棟の井上師長のカードを、2階病棟の看護師長の席へ動かす</b>（2人が入れ替わる）。確定の前に、担当が変わる申請の一覧を見る',
    '<b>中村さん</b>で物品購入を出すと、金額に関係なく<b>所属長 → 財務部長 → 事務局長 → 理事長</b>の順に回る（12/18。診療支援局長は通らない。一般の稟議など、ほかの種類は今までどおり）。回る順番を変えられるのは<b>全体の管理者</b>（<b>管理 太郎</b>）だけで、「管理」の<b>種類と回る順番</b>で段を並べ替え・足す・外せる',
    '<b>岡田経理課長</b>（<code>keiri2</code>）で「その他」の<b>物品購入の一覧</b>を開くと、<b>決裁済み</b>の物品購入が見られる（決裁の前のものは見えない。見るだけ）。発注・納品・支払いは、この仕組みでは扱わない（今までどおり各部署で）',
    '<b>決裁のあとの訂正</b>（12/5）：訂正を出せるのは<b>申請した本人だけ</b>（上長は見る・承認・差し戻し・却下だけ）で、いつも<b>同じ順番でもう一度決裁</b>。<b>田中さん</b>の「遅刻」（本人が直した）と「試薬用冷蔵庫の修理」（本人が業者の名前を書き足した）を開くと、<b>直したところ（訂正前・訂正後）と理由</b>、訂正の履歴が出る。<b>山本さん</b>（<code>yamamoto</code>）の「中心温度計」は<b>訂正中</b>（青の印。訂正がもう一度決裁されると、ピンクの「訂正済み」に変わる）。<b>管理 太郎</b>も、ほかの人の申請を直せず、<b>「訂正のお願い」を送るだけ</b>。管理 太郎で「管理」の<b>作業ログ</b>を開くと、だれが・いつ・何をしたかを期間・人・操作でしぼって見られる',
    '<b>斎藤師長</b>（<code>saito</code>）で入ると、<b>回覧</b>が届いている（「見た」を押す）。<b>中村さん</b>は申請中の自分の申請を<b>取り下げ</b>られる。期限が近い申請には「期限」の印が出る',
    '<b>田中さん</b>（<code>tanaka</code>）で「出張 学会（大阪）」を開き、「旅行代理店への手配」で<b>依頼書のPDFを保存して、メールを開く</b>（宛先・件名・本文が入ったメールが開く。架空の宛先なので送らないでください）。FAX用の印刷もできる。<b>管理 太郎</b>は「その他」の「旅行代理店」で宛先を足す・直せる',
    '<b>管理 太郎</b>で「その他」の<b>勤怠の見張り</b>を開く。<b>有給の年5日</b>に届いていない人と、<b>有給の自動付与</b>の記録も出る。上限に近い人・超えた人が上に並ぶ（医師は別の上限）。<b>監査の記録</b>では、だれが何を変えたかと、<b>書きかえられていないか</b>を確かめられる',
    '<b>中村さん</b>で「お知らせ」を開き、年末調整のお知らせに<b>「読みました」</b>を押す。<b>管理 太郎</b>で入ると、<b>何人が読んだか・まだの人</b>が分かり、もう一度知らせられる',
    '<b>だれでも</b>「予約」で会議室・公用車・機材の<b>空いている所を押して予約</b>する。重なる時間は予約できない',
    '<b>だれでも</b>「文書」で就業規則や旅費規程を開き、<b>版を切り替えて変わった所</b>を見る。「規程の質問」で<b>「出張のホテル代の上限は？」</b>などを聞くと、<b>根拠の箇所と担当の部署</b>が出る（いまは見本の答え）',
    '<b>小林さん</b>で「申請する」から<b>経費の精算</b>を選び、<b>領収書を撮る</b>（どんな写真でも大丈夫）。日付・金額・支払った先が入る（いまは見本の値。AIのキーを入れると写真から読む）',
    '<b>中村さん</b>で「わたしの勤務」の<b>休みの希望</b>から、来月の休みたい日を押す。<b>井上師長</b>の「部署の勤務」で、みんなの希望を<b>勤務表のソフト用のCSV</b>で書き出せる。打刻のときに<b>「場所も残す」</b>にすると、院内・院外が記録に出る',
    '<b>藤田さん</b>（<code>fujita</code>・来月入職）で入り、<b>入職の手続き</b>に入れて出し、<b>雇用契約</b>に名前を入れて同意する。<b>管理 太郎</b>で手続きの確かめを付けて終える。<b>渡辺さん</b>の退職の手続きも並んでいる',
    '<b>だれでも</b>「資格・免許」で期限を見る（近いと上のカードに出る）。「アンケート」は<b>名前が残らない</b>形で答える。<b>ストレスチェック</b>は受けるとすぐ結果が出て、全員の結果は<b>実施者の長谷川医師</b>（<code>hasegawa</code>）だけが見られる',
    '打刻は、本人がログインして<b>「わたしの勤務」の「出勤する」「退勤する」</b>で押す（職員カードは使わない）。<b>管理 太郎</b>の「病院の場所」で、スマホの打刻を「院内」「院外」に分ける場所を決める',
    '申請に書類を付けるとき、<b>マクロ入りのExcel</b>や<b>名前を変えたプログラム</b>ははじかれる。付けた書類は<b>「のぞく」</b>で画面の中で中身を見られる。決裁された稟議の<b>印刷はA4の1枚</b>に収まる',
    '<b>年末調整（試し）</b>：<b>中村さん</b>でメニューのいちばん上の「年末調整」を開き、<b>去年の内容を写して始める</b>。保険料の金額だけ入れて提出する。<b>渡辺さん</b>は差し戻されている。<b>管理 太郎</b>で「年末調整の受付」を開き、<b>去年から変わったところ</b>を見ながら原本を受け取り、<b>まとめて確定</b>。給与ソフト用の CSV も書き出せる。まだの人へは<b>催促</b>を1回で送れる',
    '<b>管理 太郎</b>で「寮の火災保険」を開く。<b>切れそうなもの・切れたもの・解約が要るもの</b>（退寮・退職）が色で分かれる。証券の写しがまだの<b>前田さん</b>の保険を、PDF を付けて登録する。<b>中村さん</b>で入ると、メニューにも出ず見られない。上のカード<b>「未提出」</b>から、出していない人の一覧へ飛べる',
  ];
  return `${pageHead('お試しの進め方', '1時間ほどで、申請から決裁、勤怠、お知らせ・予約・文書までを一通り試せます。人を変えるときは、右上の「ログアウト」から入り直します。')}
  <section class="panel"><ol class="steps">${steps.map(s => `<li><div>${s}</div></li>`).join('')}</ol>
  <p class="sub" style="margin:16px 0 0">何人かで同じ人に入っても大丈夫です。全体の管理者（管理 太郎）で入ると「種類と回る順番」の下から、見本の状態に戻せます。</p></section>`;
};

// ---------------------------------------------------------------- 勤怠（軽め）
// 打刻と、決裁された申請（有給・欠勤・遅刻早退・時間外・打刻の修正）を合わせて、1日ごとの勤務の記録にする。
// 退勤が予定（時間外が認められていればその終わり）より遅いときは、切り捨てずに「ずれ」として出す。
// 打刻と予定のずれを、何分から「確かめること」にするか（仮の値。全体の管理者の「種類と回る順番」で変えられる。12/1）
const SETV = (k, d) => { const x = (S.settings || []).find(y => y.key === k); return x ? +x.value : d; };
const GAP = { get late() { return SETV('late_min', 5); }, get early() { return SETV('early_min', 5); }, get ot() { return SETV('ot_min', 15); },
  get rest() { return SETV('rest_h', 11) * 60; }, get consec() { return SETV('consec_days', 6); }, get nightN() { return SETV('night_count', 8); },
  get nightH() { return SETV('night_hours', 72); }, get confirmDays() { return SETV('confirm_days', 5); } };
const SH = id => S.shifts.find(x => x.id === id);
const ymdOf = fmtSafe({}, 'sv-SE');
const hmOf = fmtSafe({ hour: '2-digit', minute: '2-digit' });
const atOf = (ymd, t, plusDay = 0) => new Date(`${ymd}T${String(t).slice(0, 5)}:00+09:00`).getTime() + plusDay * DAY;
const addDays = (ymd, n) => ymdOf(atOf(ymd, '12:00') + n * DAY);
const dval = (r, k) => ((r.details || []).find(d => d.k === k) || {}).value || '';
const hmLen = m => m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? (m % 60) + '分' : ''}` : `${m}分`;
const hmShort = m => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const shiftTime = sh => `${sh.start_t.slice(0, 5)}〜${sh.next_day ? '翌' : ''}${sh.end_t.slice(0, 5)}`;
// 申請の種類を勤怠の見方で分ける
function wkind(r) {
  return ({ leave: 'leave', absent: 'absent', late: 'late', ot: 'ot', punch_fix: 'fix', furikae: 'off', special: 'off' })[rcode(r)] || null;
}
function reqDays(r) {
  const k = wkind(r); if (!k) return [];
  if (k === 'leave' || k === 'absent' || k === 'off') {
    const f = dval(r, 'from'); if (!isYmd(f)) return [];   // 日付の形でない字が入った申請は、勤務の計算に入れない
    const t = isYmd(dval(r, 'to')) ? dval(r, 'to') : f; const out = [];
    for (let x = f; x <= t && out.length < 62; x = addDays(x, 1)) out.push(x);
    return out;
  }
  const d = dval(r, 'date'); return isYmd(d) ? [d] : [];
}
const otLen = r => { const f = dval(r, 'from'), t = dval(r, 'to'); if (!f || !t) return 0; let m = (atOf('2000-01-01', t) - atOf('2000-01-01', f)) / 6e4; if (!Number.isFinite(m)) return 0; if (m <= 0) m += 1440; return Math.round(m); };
// 機能のスイッチ（全体で ON・OFF。12/5）。申請の種類はまとまりごとにスイッチがある（データの側の type_feat と同じ）
const featOff = k => !!(S.feats && S.feats.some(f => f.key === k && f.on_ === false));
const typeFeat = t => t.report ? 'g_report' : t.purchase ? 'g_money' : tcode(t) === 'seisan' ? 'g_seisan' : tcode(t) === 'move' ? 'g_move' : ({ '出張・研修': 'g_trip', '休み・勤務': 'g_work', '届け出': 'g_todoke', '行事・その他': 'g_other' })[t.grp] || 'g_ringi';
const typeOn = t => !featOff(typeFeat(t));
// 種類の変わらない印（12/7 監査の中8）。名前を変えても動きが変わらないように、名前ではなくこれで見分ける。
// 印の欄がまだない古いデータ（貼り直しの前）のときだけ、はじめの名前から決める
const CODE_OF_NAME = { '一般の稟議': 'ringi', '物品購入': 'buy', '時間外勤務': 'ot', '打刻の修正': 'punch_fix',
  '有給休暇': 'leave', '欠勤届': 'absent', '遅刻・早退届': 'late', '親睦会（慶弔）': 'shinboku', '振替休日': 'furikae',
  '特別休暇': 'special', '出張の申請': 'trip', '研修の参加': 'training', '経費の精算': 'seisan', '名刺の作成': 'meishi', '住所・家族の変更届': 'address',
  '退職の届け出': 'retire' };
const tcode = t => !t ? '' : ('code' in t) ? (t.code || '') : (CODE_OF_NAME[t.name] || '');
const rcode = r => { const t = T(r.type_id); return t ? tcode(t) : (CODE_OF_NAME[r.type_name] || ''); };
const typeByCode = c => S.types.find(t => tcode(t) === c && t.in_use) || S.types.find(t => tcode(t) === c);

// 1人の1日分。打刻・勤務の種類・申請・確かめること。
// 勤務の計算に使う申請：見られる申請＋所属長がまとめて出した自分の時間外（日・時間だけ。12/11）
const workReqs = () => S.otMine?.length ? S.ringi.concat(S.otMine) : S.ringi;
function dayInfo(sid, ymd) {
  const w = S.work.find(x => x.staff_id === sid && x.day === ymd);
  const reqs = workReqs().filter(r => r.owner_id === sid && (r.status === 'ok' || r.status === 'wait') && reqDays(r).includes(ymd)).sort((a, b) => a.id - b.id);
  const ok = k => reqs.filter(r => wkind(r) === k && r.status === 'ok');
  const wait = k => reqs.filter(r => wkind(r) === k && r.status === 'wait');
  const fix = ok('fix').pop();
  const plan = S.planReady ? planOf(sid, ymd) : null, planSh = planShift(plan);
  // 打刻がない日に「打刻の修正（打刻忘れ）」が決裁されたら、予定の勤務の種類で数える
  const sh = w ? SH(w.shift_id) : fix ? planSh || null : null;
  let inAt = w ? Date.parse(w.in_at) : null, outAt = w && w.out_at ? Date.parse(w.out_at) : null;
  if (fix) {
    const fi = dval(fix, 'in'), fo = dval(fix, 'out');
    if (fi) inAt = atOf(ymd, fi);
    if (fo) { let o = atOf(ymd, fo); if (inAt && o <= inAt) o += DAY; outAt = o; }
  }
  let start = sh ? atOf(ymd, sh.start_t) : null, end = sh ? atOf(ymd, sh.end_t, sh.next_day ? 1 : 0) : null;
  // 決裁された半日・時間単位の有給があれば、その分だけ予定の始まり・終わりをずらす（遅刻・早退にしない）（12/1）
  const lvOk = ok('leave')[0];
  if (lvOk && start && end) {
    const how = dval(lvOk, 'how'), mid = start + Math.round((end - start) / 2 / 6e4) * 6e4;
    if (how === '午前の半日') start = mid;
    else if (how === '午後の半日') end = mid;
    else if (how === '時間単位') {
      const h = toHalf(dval(lvOk, 'hours')); const m = /(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/.exec(h);
      if (m) { const a = atOf(ymd, `${m[1].padStart(2, '0')}:${m[2]}`), b = atOf(ymd, `${m[3].padStart(2, '0')}:${m[4]}`);
        if (a <= start + 30 * 6e4 && b > start) start = b; else if (b >= end - 30 * 6e4 && a < end) end = a; }
    }
  }
  const brk = w && w.break_min != null ? w.break_min : sh ? sh.break_min : 0;
  const worked = inAt && outAt && sh ? Math.max(0, Math.round((outAt - inAt) / 6e4) - brk) : null;
  const night = inAt && outAt ? nightMin(inAt, outAt) : 0;
  // 前の退勤から、この出勤まで（11時間あけるのが目安）
  const prevW = w ? S.work.filter(y => y.staff_id === sid && y.out_at && Date.parse(y.in_at) < Date.parse(w.in_at)).sort((a, b) => Date.parse(b.in_at) - Date.parse(a.in_at))[0] : null;
  const intv = prevW && inAt ? Math.round((inAt - Date.parse(prevW.out_at)) / 6e4) : null;
  const otOk = ok('ot').reduce((a, r) => a + otLen(r), 0);
  const otWait = wait('ot').reduce((a, r) => a + otLen(r), 0);
  const over = outAt && end ? Math.max(0, Math.round((outAt - end) / 6e4)) : 0;
  const late = inAt && start ? Math.max(0, Math.round((inAt - start) / 6e4)) : 0;
  const early = outAt && end && !(lvOk && dval(lvOk, 'how') === '1日') ? Math.max(0, Math.round((end - outAt) / 6e4)) : 0;
  const lateKinds = reqs.filter(r => wkind(r) === 'late');
  const lk = (st, kind) => lateKinds.some(r => r.status === st && (dval(r, 'kind') || '遅刻') === kind);
  const open = !!w && !outAt;
  const missing = open && Date.now() - inAt > 20 * 36e5;
  const issues = [];
  if (missing) issues.push(wait('fix').length ? { k: 'fixwait', t: '打刻の修正を申請中' } : { k: 'miss', t: '退勤の打刻もれ' });
  if (over - otOk >= GAP.ot) issues.push(otWait ? { k: 'otwait', t: `時間外 ${hmLen(over - otOk)} を申請中` } : { k: 'gap', t: `退勤が予定より ${hmLen(over - otOk)} 遅い`, mins: over - otOk });
  if (late >= Math.max(1, GAP.late) && !lk('ok', '遅刻')) issues.push(lk('wait', '遅刻') ? { k: 'latewait', t: '遅刻届を申請中' } : { k: 'late', t: `出勤が ${hmLen(late)} 遅い`, mins: late });
  if (early >= Math.max(1, GAP.early) && !lk('ok', '早退')) issues.push(lk('wait', '早退') ? { k: 'earlywait', t: '早退届を申請中' } : { k: 'early', t: `退勤が予定より ${hmLen(early)} 早い`, mins: early });
  if (intv != null && intv > 0 && intv < GAP.rest) issues.push({ k: 'intv', t: `前の退勤から ${hmLen(intv)} しかあいていない（${GAP.rest / 60}時間が目安）` });
  // 予定に勤務があるのに打刻がない日（打刻忘れ）。予定の終わりから2時間たったら出す。
  const lv1 = ok('leave').some(r => (dval(r, 'how') || '1日') === '1日');
  if (!w && !fix && planSh && atOf(ymd, planSh.end_t, planSh.next_day ? 1 : 0) + 2 * 36e5 < Date.now() && !lv1 && !ok('absent').length && !ok('off').length) {
    issues.push(wait('fix').length || wait('leave').length || wait('absent').length || wait('off').length ? { k: 'npwait', t: '届を申請中' } : { k: 'nopunch', t: `打刻がありません（予定は${plan.code}）` });
  }
  if (worked != null && brk < (worked > 480 ? 60 : worked > 360 ? 45 : 0)) issues.push({ k: 'brk', t: `休憩 ${brk}分（${worked > 480 ? '60' : '45'}分以上が必要）` });
  return { ymd, w, sh, plan, planSh, hol: !!w && plan?.code === '休み', reqs, fix, inAt, outAt, start, end, worked, brk, night, intv, otOk, over, late, open, missing,
    off: ok('off')[0], offWait: wait('off')[0],
    leave: ok('leave')[0], leaveWait: wait('leave')[0], absent: ok('absent')[0], absentWait: wait('absent')[0],
    lateOk: ok('late')[0], issues, todo: issues.filter(i => ['miss', 'gap', 'late', 'early', 'nopunch'].includes(i.k)) };
}
// 試験のときだけ（window.__test）：データの側の数字（att_days）と画面の数字が同じかを、外から突き合わせられるようにする
if (window.__test) window.__dayInfo = (sid, ymd) => dayInfo(sid, ymd);
function monthDays(ym) {
  const [y, m] = ym.split('-').map(Number); const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
}
const curMonth = () => S.workMonth || todayYmd().slice(0, 7);
const monthLabel = ym => `${+ym.slice(0, 4)}年${+ym.slice(5)}月`;
function monthSum(sid, ym) {
  const today = todayYmd();
  const days = monthDays(ym).filter(d => d <= today).map(d => dayInfo(sid, d));
  return {
    days,
    workDays: days.filter(x => x.w).length,
    leave: days.filter(x => x.leave).reduce((a, x) => { const how = dval(x.leave, 'how') || '1日';
      return a + (how === '1日' ? 1 : /半日$/.test(how) ? 0.5 : leaveDays([{ k: 'from', value: x.ymd }, { k: 'how', value: how }, { k: 'hours', value: dval(x.leave, 'hours') }])); }, 0),
    absent: days.filter(x => x.absent).length,
    late: days.filter(x => x.lateOk).length,
    ot: days.reduce((a, x) => a + x.otOk, 0),
    todo: days.reduce((a, x) => a + x.todo.length, 0),
  };
}
// 届が出ていないずれの内訳（上長の一覧用）
const TODO_L = { late: '遅刻届', early: '早退届', gap: '時間外の申請', miss: '打刻の修正', nopunch: '打刻忘れの申請' };
const todoBreak = s => { const c = {}; s.days.forEach(x => x.todo.forEach(i => c[i.k] = (c[i.k] || 0) + 1)); return Object.entries(c).map(([k, n]) => `${TODO_L[k] || k}がない ${n}`).join('・'); };
const myTodo = () => S.workReady ? monthSum(S.me.id, todayYmd().slice(0, 7)).todo + monthSum(S.me.id, addDays(todayYmd().slice(0, 7) + '-01', -1).slice(0, 7)).todo : 0;
// 12/13 あがさん「見える範囲は基本全部ダメ」：所属長の席に座っていても、「部下の勤務・休みを見る」（see_team）が付いていなければ出さない
const canTeam = () => isAdmin() || (can('see_team') && myBossDepts().length > 0);
const teamDepts = () => S.depts.filter(d => d.parent_id != null && S.staff.some(s => s.dept_id === d.id)
  && (isAdmin() || deptChain(d.id).some(x => myBossDepts().includes(x))));

// ---------------------------------------------------------------- 勤務の予定（勤務表）・見張り・振替休日・月末の本人確認（12/1）
// 予定は「日勤・早出・遅出・夜勤・明け・休み・有給」。所属長・全体の管理者が直すか、勤務表のソフトの書き出し（CSV）を取り込む。
const PLAN_CODES = [['日勤', '日'], ['早出', '早'], ['遅出', '遅'], ['夜勤', '夜'], ['明け', '明'], ['休み', '休'], ['有給', '有']];
const PLAN_CLS = { 日勤: 'day', 早出: 'early', 遅出: 'late', 夜勤: 'night', 明け: 'ake', 休み: 'rest', 有給: 'lv' };
const planShort = c => (PLAN_CODES.find(x => x[0] === c) || [c, (c || '').slice(0, 1)])[1];
let _pix = null, _pixSrc = null, _wix = null, _wixSrc = null;
function planOf(sid, ymd) {
  if (_pixSrc !== S.plans) { _pixSrc = S.plans; _pix = new Map((S.plans || []).map(p => [p.staff_id + p.day, p])); }
  return _pix.get(sid + ymd);
}
function workOf(sid, ymd) {
  if (_wixSrc !== S.work) { _wixSrc = S.work; _wix = new Map((S.work || []).map(w => [w.staff_id + w.day, w])); }
  return _wix.get(sid + ymd);
}
const planShift = pl => pl ? S.shifts.find(s => s.name === pl.code) : null;
const shiftLen = s => { let m = (atOf('2000-01-01', s.end_t) - atOf('2000-01-01', s.start_t)) / 6e4; if (m <= 0) m += 1440; return Math.round(m) - (s.break_min || 0); };
// その日まで何日続けて勤務しているか（今日までは打刻、明日からは予定で数える）
function streakAt(sid, ymd) {
  const today = todayYmd(); let n = 0;
  for (let d = ymd; n < 40; d = addDays(d, -1)) {
    const on = d < today ? !!workOf(sid, d) : d === today ? !!workOf(sid, d) || !!planShift(planOf(sid, d)) : !!planShift(planOf(sid, d));
    if (!on) break; n++;
  }
  return n;
}
// 1か月の夜勤・連続勤務・勤務の間（実績と、これからの予定）
function watchStat(sid, ym) {
  const today = todayYmd(); const out = { night: 0, nightMin: 0, pNight: 0, pNightMin: 0, consec: 0, consecDay: null, shortRest: 0 };
  monthDays(ym).forEach(d => {
    const w = workOf(sid, d), sh = w ? SH(w.shift_id) : null;
    if (sh && sh.next_day) { out.night++; const x = dayInfo(sid, d); out.nightMin += x.worked != null ? x.worked : shiftLen(sh); }
    const pl = planOf(sid, d);
    if (pl && pl.code === '夜勤') { out.pNight++; const ps = planShift(pl); out.pNightMin += ps ? shiftLen(ps) : 0; }
    if (w || (d >= today && planShift(pl))) { const k = streakAt(sid, d); if (k > out.consec) { out.consec = k; out.consecDay = d; } }
    if (w && d <= today) { const x = dayInfo(sid, d); if (x.issues.some(i => i.k === 'intv')) out.shortRest++; }
  });
  out.nightWarn = Math.max(out.night, out.pNight) > GAP.nightN;
  out.consecWarn = out.consec > GAP.consec;
  return out;
}
// 振替休日（前もって休日と勤務の日を入れ替えたもの）。12/11 あがさん：代休の制度はなくした
function compStat(sid) {
  const furi = S.ringi.filter(r => r.owner_id === sid && ['ok', 'wait'].includes(r.status) && rcode(r) === 'furikae');
  return { furi };
}
const confirmOf = (sid, ym) => (S.confirms || []).find(c => c.staff_id === sid && c.ym === ym);
const lastDayOf = ym => monthDays(ym).slice(-1)[0];
const confirmDue = ym => addDays(lastDayOf(ym), GAP.confirmDays);
// 本人確認を出してほしい月（月の終わり3日前から、締め切りの10日あとまで）
function confirmTodo(sid) {
  if (!S.planReady) return [];
  const today = todayYmd(), cur = today.slice(0, 7);
  return [ymAdd(cur, -1), cur].filter(ym => !confirmOf(sid, ym) && today >= addDays(lastDayOf(ym), -2) && today <= addDays(confirmDue(ym), 10)
    && S.work.some(w => w.staff_id === sid && w.day.startsWith(ym)));
}

// ---- 期日のある用事（メニューの上に出す。済んだら元の位置に戻る）
// ほかの機能（年末調整など）も、window.DUE_ITEMS に関数を足せば同じように上に出る。
// 関数は { view, label, icon, due:'YYYY-MM-DD' または null, mark:'未提出' など, link?:'survey:3' } か、その配列を返す。
window.DUE_ITEMS = window.DUE_ITEMS || [];
const BUILTIN_DUE = [
  // 勤務の確認は「確認事項」に出すので、締め切りには出さない（12/2 あがさん）
  () => S.workReady && HOME_ALT !== 'd' ? confirmTodo(S.me.id).map(ym => ({ view: 'work', label: `${+ym.slice(5)}月の勤務の確認`, icon: 'check', due: confirmDue(ym), mark: '未確認', link: 'confirm' })) : [],
  () => { if (!S.hrReady) return null; const wm = openWishMonth(); return wm && !S.wishes.some(w => w.staff_id === S.me.id && w.day.startsWith(wm.ym)) ? { view: 'work', label: `${+wm.ym.slice(5)}月の休みの希望`, icon: 'cal', due: wm.deadline, mark: '未提出', link: 'wish' } : null; },
  () => { if (!S.hrReady) return null; const run = stressRun(); return run && !myStress(run) && !futureHire(S.me.id) ? { view: 'stress', label: 'ストレスチェック', icon: 'heart', due: run.open_until, mark: '未受検', link: `stress:${run.id}` } : null; },
  () => S.hrReady ? S.surveys.filter(v => surveyOpen(v) && surveyFor(v) && !svAnswered(v)).map(v => ({ view: 'survey', label: 'アンケート', icon: 'form', due: v.until_d || null, mark: '未回答', link: `survey:${v.id}` })) : [],
  () => S.hrReady ? S.lics.filter(l => l.staff_id === S.me.id && l.expires_on && daysTo(l.expires_on) <= 30).map(l => ({ view: 'lics', label: '資格・免許', icon: 'badge', due: l.expires_on, mark: daysTo(l.expires_on) < 0 ? '期限切れ' : '期限が近い', link: `license:${l.id}` })) : [],
  () => S.hrReady ? S.contracts.filter(c => c.staff_id === S.me.id && c.status === 'sent').map(c => ({ view: 'contracts', label: '雇用契約', icon: 'pen', due: null, mark: '未同意', link: `contract:${c.id}` })) : [],
  () => S.hrReady ? (can('hr') ? S.procs.filter(p => p.status === 'input') : []).map(p => ({ view: 'hr', label: `${P(p.staff_id).name}さんの${p.kind}の手続き`, icon: 'user', due: p.due_d || null, mark: '未入力', link: `hr:${p.id}` })) : [],
];
// 済んだもの（12/2 あがさん）：自分が出したもの・答えたものを、出した日つきで新しい順に。ほかの機能は window.DONE_ITEMS に足す。
window.DONE_ITEMS = window.DONE_ITEMS || [];
const BUILTIN_DONE = [
  () => (S.confirms || []).filter(c => c.staff_id === S.me.id).map(c => ({ label: `${+c.ym.slice(5)}月の勤務の確認`, kind: '勤務', ic: 'check', at: c.at, attr: 'data-nav="work"' })),
  () => { if (!S.hrReady) return []; const by = {}; S.wishes.filter(w => w.staff_id === S.me.id).forEach(w => (by[w.day.slice(0, 7)] = by[w.day.slice(0, 7)] || []).push(w));
    return Object.entries(by).map(([ym, ws]) => ({ label: `${+ym.slice(5)}月の休みの希望（${ws.length}日）`, kind: '勤務', ic: 'cal', at: ws.map(w => w.at).sort().pop(), attr: 'data-nav="work"' })); },
  () => S.hrReady ? S.svDone.filter(x => x.staff_id === S.me.id).map(x => { const v = S.surveys.find(y => y.id === x.survey_id); return { label: v ? v.title : 'アンケート', kind: 'アンケート', ic: 'form', at: x.on_d, attr: `data-a="goLink" data-link="survey:${x.survey_id}"` }; }) : [],
  () => S.hrReady ? S.stress.filter(x => x.staff_id === S.me.id).map(x => { const r = S.stressRuns.find(y => y.id === x.run_id); return { label: r ? r.title : 'ストレスチェック', kind: 'ストレスチェック', ic: 'heart', at: x.at, attr: 'data-nav="stress"' }; }) : [],
  () => S.hrReady ? S.contracts.filter(c => c.staff_id === S.me.id && c.status === 'signed').map(c => ({ label: c.title, kind: '雇用契約', ic: 'pen', at: c.signed_at, attr: `data-a="goLink" data-link="contract:${c.id}"`, mark: '同意済み' })) : [],
  () => S.hrReady ? S.procs.filter(p => p.staff_id === S.me.id && p.status !== 'input').map(p => ({ label: `${p.kind}の手続き`, kind: '手続き', ic: 'user', at: p.done_at || p.updated_at, attr: `data-a="goLink" data-link="hr:${p.id}"`, mark: p.status === 'done' ? '終わり' : '担当が確かめ中' })) : [],
];
function doneItems() {
  const out = [];
  [...BUILTIN_DONE, ...window.DONE_ITEMS].forEach(f => { try { (f() || []).forEach(x => { if (x && x.label && x.at) out.push(x); }); } catch (err) { console.error(err); } });
  return out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
const atDay = at => { const d = /^\d{4}-\d{2}-\d{2}$/.test(at) ? at : new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date(at)); return (d.slice(0, 4) === todayYmd().slice(0, 4) ? '' : `${d.slice(0, 4)}年`) + md(d); };
VIEWS.shime = function () {
  const tab = S.shimeTab === 'done' ? 'done' : 'now', due = nowDue(), done = doneItems();
  const row = (ic, cls, t, sub, mark, attr) => `<li><button type="button" class="duei" ${attr}><span class="si ${cls}">${icon(ic)}</span><span class="dl"><b>${esc(t)}</b><span class="sub">${sub}</span></span>${mark ? `<span class="lbl ${cls === 'ok' ? 'ok' : cls}">${esc(mark)}</span>` : ''}${icon('chevr')}</button></li>`;
  const body = tab === 'now'
    ? (due.length ? `<ul class="duel">${due.map(x => row(x.icon || 'info', dueCls(x), x.label, esc(dueWhen(x) || '期日なし・お早めに'), x.mark || '未提出', dueAttr(x))).join('')}</ul>` : emptyArt('いま締め切りのあるものはありません'))
    : (done.length ? `<ul class="duel">${done.map(x => row(x.ic || 'check', 'ok', x.label, `${esc(x.kind)}・${atDay(x.at)}に出しました`, x.mark || '済み', x.attr)).join('')}</ul>` : emptyArt('まだ済んだものはありません'));
  return `${pageHead('締め切り', '出したり答えたりするもので、締め切りのあるものです。済むと「済んだもの」に移り、あとから中身を見られます。')}
  <section class="panel flush shimep">${tabs([['now', 'これから', due.length], ['done', '済んだもの', done.length]], tab, 'data-a="shimeTab" data-t')}${body}</section>`;
};
function nowDue() {
  const out = [];
  [...BUILTIN_DUE, ...window.DUE_ITEMS].forEach(f => { try { const r = f(); (Array.isArray(r) ? r : [r]).forEach(x => { if (x && x.view && x.label) out.push(x); }); } catch (err) { console.error(err); } });
  return out.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
}
const dueAttr = x => /^(hr|contract|license|stress):\d+$/.test(x.link || '') ? `data-a="goLink" data-link="${esc(x.link)}"`
  : ['confirm', 'wish'].includes(x.link) ? `data-a="goDue" data-view="${esc(x.view)}" data-link="${esc(x.link)}"` : `data-nav="${esc(x.view)}"`;
const dueWhen = x => { if (!x.due) return ''; const n = daysTo(x.due); return n < 0 ? `${md(x.due)}まで（${-n}日過ぎ）` : n === 0 ? '今日まで' : `${md(x.due)}まで（あと${n}日）`; };
const dueCls = x => x.due && daysTo(x.due) <= 3 ? 'back' : 'wait';
function dueNav(items) {
  if (!items.length) return '';
  const open = !!S.dueNavOpen;
  return `<div class="ndue ${open ? 'open' : ''}"><button type="button" class="nduehd" data-a="dueNavT" aria-expanded="${open}">${icon('clock')}<span class="nl">締め切り</span><b class="badge">${items.length}</b>${icon('chevr')}</button><div class="nduel">${!open ? '' : items.map(x => `<button type="button" class="nduei" ${dueAttr(x)}>${icon(x.icon || 'info')}<span class="nl"><span class="dlb">${esc(x.label)}</span><small><b class="${dueCls(x)}">${esc(x.mark || '未提出')}</b>${x.due ? '・' + md(x.due) + 'まで' : ''}</small></span></button>`).join('') + `<button type="button" class="nduei nduemore" data-a="goShime" data-t="done">${icon('check')}<span class="nl">済んだものを見る</span></button>`}</div></div>`;
}
function duePanel() {
  const items = nowDue(); if (!items.length) return '';
  return `<section class="panel duep"><div class="ph2"><h2>${icon('clock')}締め切り</h2><span class="sub">済むと、こことメニューの上から消えます</span></div>
    <ul class="duel">${items.map(x => `<li><button type="button" class="duei" ${dueAttr(x)}><span class="si ${dueCls(x)}">${icon(x.icon || 'info')}</span><span class="dl"><b>${esc(x.label)}</b><span class="sub">${esc(dueWhen(x) || '期日なし・お早めに')}</span></span><span class="lbl ${dueCls(x)}">${esc(x.mark || '未提出')}</span>${icon('chevr')}</button></li>`).join('')}</ul></section>`;
}

// ---- 横長の勤務表（上段が予定、下段が実績）
function actCell(sid, d, today) {
  if (d > today) return { cls: 'fut', html: '', tip: '' };
  const x = dayInfo(sid, d); const pl = x.plan;
  const lv1 = x.leave && (dval(x.leave, 'how') || '1日') === '1日';
  let html = '', cls = '', tip = [];
  if (x.w && x.sh) {
    html = `<b>${planShort(x.sh.name)}</b><span class="t">${x.inAt ? hmOf(x.inAt).replace(/^0/, '') : ''}</span><span class="t">${x.outAt ? hmOf(x.outAt).replace(/^0/, '') : x.open && !x.missing ? '勤務中' : '—'}</span>`;
    cls = 'c-' + (PLAN_CLS[x.sh.name] || 'day');
    tip.push(`${x.sh.name} ${x.inAt ? hmOf(x.inAt) : ''}〜${x.outAt ? hmOf(x.outAt) : ''}`);
    if (pl && pl.code !== x.sh.name) { cls += ' diff'; tip.push(`予定は${pl.code}`); }
    if (x.hol) { cls += ' hol'; tip.push('休みの予定の日に出勤'); }
    if (x.leave && !lv1) { html += '<i class="m lv">半有</i>'; tip.push('有給 ' + dval(x.leave, 'how')); }
  } else if (x.fix && x.inAt) {
    html = `<b>${planShort(x.sh?.name || pl?.code || '')}</b><span class="t">${hmOf(x.inAt).replace(/^0/, '')}</span><span class="t">${x.outAt ? hmOf(x.outAt).replace(/^0/, '') : ''}</span>`; cls = 'c-' + (PLAN_CLS[x.sh?.name] || 'day'); tip.push('打刻の修正で入れた時刻');
  } else if (lv1) { html = '<b>有</b>'; cls = 'c-lv'; tip.push('有給（決裁済み）'); }
  else if (x.absent) { html = '<b>欠</b>'; cls = 'c-abs'; tip.push('欠勤'); }
  else if (x.off) { html = `<b>${rcode(x.off) === 'furikae' ? '振' : '特'}</b>`; cls = 'c-lv'; tip.push(x.off.type_name); }
  else if (pl && ['休み', '明け', '有給'].includes(pl.code)) { html = `<span class="muted">${planShort(pl.code)}</span>`; cls = 'c-none'; }
  if (x.todo.length) { cls += ' bad'; tip.push(...x.todo.map(i => i.t)); }
  else if (x.issues.some(i => /wait$/.test(i.k)) || x.leaveWait || x.absentWait || x.offWait) { cls += ' pend'; tip.push('届を申請中'); }
  else if (x.issues.length) { cls += ' warn'; tip.push(...x.issues.map(i => i.t)); }
  return { cls, html, tip: tip.join('／') };
}
function hgrid(people, ym, opts = {}) {
  const today = todayYmd(), days = monthDays(ym), only = !!S.planOnly;
  const wdc = d => { const wd = new Date(`${d}T12:00:00+09:00`).getDay(); return wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''; };
  const head = days.map(d => `<th class="hd ${wdc(d)} ${d === today ? 'today' : ''}" scope="col"><b>${+d.slice(8)}</b><small>${WEEK[new Date(`${d}T12:00:00+09:00`).getDay()]}</small></th>`).join('');
  const body = people.map(p => {
    const canEd = opts.edit;
    const pcs = days.map(d => {
      const pl = planOf(p.id, d); const ed = canEd && S.planEdit && S.planEdit.sid === p.id && S.planEdit.day === d;
      const inner = ed ? `<select id="planSel" data-sid="${p.id}" data-day="${d}" aria-label="${md(d)}の予定"><option value="">（なし）</option>${PLAN_CODES.map(([c]) => `<option ${pl && pl.code === c ? 'selected' : ''}>${c}</option>`).join('')}</select>` : pl ? planShort(pl.code) : '';
      return `<td class="pc ${pl ? 'c-' + PLAN_CLS[pl.code] : ''} ${wdc(d)} ${d === today ? 'today' : ''} ${canEd ? 'ed' : ''} ${ed ? 'editing' : ''}" ${canEd && !ed ? `data-a="planCell" data-sid="${p.id}" data-day="${d}" tabindex="0"` : ''} title="${pl ? esc(pl.code) : '予定なし'}">${inner}</td>`;
    }).join('');
    const pN = days.filter(d => planShift(planOf(p.id, d))).length;
    const acts = only ? '' : days.map(d => { const c = actCell(p.id, d, today); return `<td class="ac ${c.cls} ${wdc(d)} ${d === today ? 'today' : ''}" ${d <= today ? `data-a="hgDay" data-sid="${p.id}" data-day="${d}"` : ''} title="${esc(c.tip)}">${c.html}</td>`; }).join('');
    const aN = days.filter(d => d <= today && workOf(p.id, d)).length;
    const nm = opts.noName ? '' : `<th class="nm" scope="row"><button type="button" class="nmb" data-who="${p.id}">${esc(p.name)}</button><span class="sub">${esc(titleOf(p))}</span></th>`;
    return `<tr class="prow ${only ? 'only' : ''}">${nm}<th class="rl">予定</th>${pcs}<td class="tot num">${pN}日</td></tr>${only ? '' : `<tr class="arow">${opts.noName ? '' : `<th class="nm nm2"><span class="sub">${esc(titleOf(p))}</span></th>`}<th class="rl">実績</th>${acts}<td class="tot num">${aN}日</td></tr>`}`;
  }).join('');
  return `<div class="hgrid ${opts.noName ? 'noname' : ''}"><table><thead><tr>${opts.noName ? '' : '<th class="nm" scope="col">名前</th>'}<th class="rl"></th>${head}<th class="tot">計</th></tr></thead><tbody>${body}</tbody></table></div>
  <div class="hlegend"><span><i class="c-day"></i>日勤</span><span><i class="c-early"></i>早出</span><span><i class="c-late"></i>遅出</span><span><i class="c-night"></i>夜勤</span><span><i class="c-rest"></i>明け・休み</span><span><i class="c-lv"></i>有給・振替休日など</span>${only ? '' : '<span><i class="bad"></i>届が出ていないずれ</span><span><i class="pend"></i>申請中</span><span><i class="diff"></i>予定と違う勤務</span>'}</div>`;
}
const planToggle = () => `<div class="seg" role="group" aria-label="表の見せ方"><button type="button" class="${S.planOnly ? '' : 'on'}" data-a="planOnly" data-v="0" aria-pressed="${!S.planOnly}">予定と実績</button><button type="button" class="${S.planOnly ? 'on' : ''}" data-a="planOnly" data-v="1" aria-pressed="${!!S.planOnly}">予定だけ</button></div>`;

// 勤務表のソフトの書き出し（CSV）を読む。横長（氏名・職員番号・1・2・…・31）と、縦長（氏名か職員番号・日にち・勤務）のどちらでも。
// 「実績」と書かれた行（上段が予定・下段が実績の書き出し）は読みとばす。
function planCode(v) {
  // 「日/当」「日/早出当番」のように当番が付いていても、勤務の種類だけを読む
  const c = toHalf(String(v ?? '')).trim().split(/[\/／]/)[0].trim(); if (!c) return null;
  const f = PLAN_CODES.find(([n, s]) => c === n || c === s);
  if (f) return f[0];
  if (['公', '公休', '休日', '週休', '×'].includes(c)) return '休み';
  if (['明', '夜明', '明勤'].includes(c)) return '明け';
  if (['年休', '有休', '年'].includes(c)) return '有給';
  if (['深', '準', '夜勤A', '夜勤B'].includes(c)) return '夜勤';
  return null;
}
// 表（行の並び）から予定を読む。CSV でも Excel でも同じ形にしてからここへ渡す。
// 見出しの行（1〜31の日にちが並ぶ行）を探す。その左の列（職員番号・氏名など）で人を見つける。「実績」の行は読みとばす。
// 見出しの上の題（「2026年11月」など）に年月があれば、その月として読む。
function parsePlanRows(lines, ym0, people) {
  const rows = [], skip = [];
  lines = lines.map(r => (r || []).map(c => c == null ? '' : String(c).trim()));
  const norm = s => toHalf(s || '').replace(/[\s　]/g, '');
  const findP = cells => people.find(p => cells.some(c => c && (norm(c) === norm(p.name) || (p.staff_no && norm(c) === norm(String(p.staff_no))))));
  const hi = lines.findIndex(r => r.filter(c => /^\d{1,2}日?$/.test(norm(c))).length >= 7);
  let ym = ym0;
  const title = lines.slice(0, Math.max(0, hi)).flat().map(c => toHalf(c)).join(' ');
  const tm = /(\d{4})\s*年\s*(\d{1,2})\s*月/.exec(title);
  if (tm) ym = `${tm[1]}-${String(+tm[2]).padStart(2, '0')}`;
  const nDays = monthDays(ym).length;
  if (hi >= 0) {
    const dayCols = lines[hi].map((h, i) => [norm(h).replace(/日$/, ''), i]).filter(([h]) => /^\d{1,2}$/.test(h)).map(([h, i]) => [+h, i]);
    const first = dayCols[0][1]; let lastP = null;
    lines.slice(hi + 1).forEach(cells => {
      const lead = cells.slice(0, first);
      if (lead.some(c => /実績/.test(c))) return;
      if (!cells.some(Boolean)) return;
      const p = findP(lead) || (lead.every(c => !c || /予定/.test(c)) ? lastP : null);
      if (!p) { if (lead.some(Boolean)) skip.push(`${lead.filter(Boolean).join(' ')}（この部署の人に見つかりません）`); return; }
      lastP = p;
      dayCols.forEach(([n, i]) => { if (n < 1 || n > nDays) return; const v = cells[i]; if (!v) return; const c = planCode(v);
        if (c) rows.push({ staff: p.id, day: `${ym}-${String(n).padStart(2, '0')}`, code: c }); else skip.push(`${p.name} ${n}日「${v}」（読めない勤務）`); });
    });
  } else {
    lines.forEach((cells, li) => {
      const p = findP(cells); const dc = cells.map(c => toHalf(c)).find(c => /^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}$/.test(c));
      const cc = cells.map(planCode).find(Boolean);
      if (!p || !dc || !cc) { if (li > 0 && cells.some(Boolean)) skip.push(cells.filter(Boolean).join(' ')); return; }
      const [y, m, dd] = dc.split(/[-\/]/).map(Number);
      rows.push({ staff: p.id, day: `${y}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, code: cc });
    });
  }
  return { rows, skip, ym };
}
const parsePlanCsv = (text, ym, people) => parsePlanRows(text.replace(/^﻿/, '').split(/\r?\n/).map(l => l.split(/[,\t]/).map(c => c.trim().replace(/^"|"$/g, ''))), ym, people);
// Excel（.xlsx）は、読むときだけ表計算の読み取り部品を読み込む
let _xlsx = null;
async function readXlsxRows(buf) {
  if (!_xlsx) _xlsx = new Promise((ok, ng) => { const sc = document.createElement('script'); sc.src = 'vendor/xlsx.full.min.js?v=0.18.5'; sc.onload = () => ok(window.XLSX); sc.onerror = () => { _xlsx = null; ng(new Error('Excel を読む部品を読み込めませんでした')); }; document.head.appendChild(sc); });
  const X = await _xlsx; const wb = X.read(buf, { type: 'array' });
  return X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' });
}
function planImportPanel() {
  const im = S.planImport; if (!im) return '';
  const byP = {}; im.rows.forEach(r => byP[r.staff] = (byP[r.staff] || 0) + 1);
  return `<section class="panel planimp"><div class="ph2"><h2>勤務表の取り込み（${esc(im.name)}・${monthLabel(im.ym)}）</h2></div>
    <p>${Object.keys(byP).length}人・${im.rows.length}日分の予定を読みました。${im.skip.length ? `<b class="neg">読めなかった行が ${im.skip.length}件</b>あります（取り込みません）。` : ''}取り込むと、同じ日の予定は入れ替わります。</p>
    <div class="tags">${Object.entries(byP).map(([sid, n]) => `<span class="lbl line">${esc(P(sid).name)} ${n}日</span>`).join('')}</div>
    ${im.skip.length ? `<details class="small" style="margin-top:8px"><summary>読めなかった行</summary><ul>${im.skip.slice(0, 30).map(s => `<li>${esc(s)}</li>`).join('')}${im.skip.length > 30 ? '<li>…</li>' : ''}</ul></details>` : ''}
    <div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-a="planImportGo" ${im.rows.length ? '' : 'disabled'}>取り込む</button><button class="btn" type="button" data-a="planImportOff">やめる</button></div></section>`;
}

// ---- 本人のカード：勤務の見張り・振替休日・月末の確認
function watchCard(sid, ym) {
  if (!S.planReady) return '';
  const w = watchStat(sid, ym);
  const tile = (label, v, sub, bad) => `<div class="wtile ${bad ? 'bad' : ''}"><span class="sub">${label}</span><b class="num">${v}</b><span class="sub">${sub}</span></div>`;
  return `<section class="panel watchc"><div class="ph2"><h2>働き方の見張り（${monthLabel(ym)}）</h2>${w.nightWarn || w.consecWarn || w.shortRest ? '<span class="lbl back">気をつけること があります</span>' : '<span class="lbl ok">範囲内</span>'}</div>
    <div class="wtiles">${tile('夜勤の回数', `${w.night}<small>回</small>`, `予定 ${w.pNight}回・${GAP.nightN}回まで`, w.nightWarn)}
      ${tile('夜勤の時間', hmShort(w.nightMin), `予定 ${hmShort(w.pNightMin)}・病棟の平均${GAP.nightH}時間の目安`, false)}
      ${tile('続けて勤務した日', `${w.consec}<small>日</small>`, `${GAP.consec}日まで${w.consecDay && w.consecWarn ? `・${md(w.consecDay)}まで` : ''}`, w.consecWarn)}
      ${tile('勤務の間が短かった日', `${w.shortRest}<small>日</small>`, `前の退勤から${GAP.rest / 60}時間あける`, w.shortRest > 0)}</div>
    <p class="small muted" style="margin:8px 0 0">夜勤の回数と時間は、打刻と、これからの予定の両方で見ます。数字の決まりは全体の管理者の「種類と回る順番」で変えられます（仮の値）。</p></section>`;
}
function compCard(sid) {
  if (!S.planReady) return '';
  const c = compStat(sid);
  if (!c.furi.length) return '';
  return `<section class="panel compc"><div class="ph2"><h2>振替休日</h2></div>
    <p class="small" style="margin:10px 0 0">${c.furi.map(r => `${md(dval(r, 'workday'))}に出勤 → ${md(dval(r, 'from'))}に休む${r.status === 'wait' ? '（申請中）' : ''}`).join('、')}</p></section>`;
}
function confirmPanel(sid, ym, mine) {
  if (!S.planReady) return '';
  const c = confirmOf(sid, ym), today = todayYmd(), sm = monthSum(sid, ym);
  if (c) return `<section class="panel confp ok" id="confirmPanel"><div class="ph2"><h2>${icon('check')}${monthLabel(ym)}の勤務：${mine ? 'あなた' : '本人'}が確かめました</h2><span class="sub">${fmtDay(c.at)}</span></div>
    ${!mine && !(sid === S.me.id) ? `<div class="row"><input id="ucNote" placeholder="差し戻す理由（書かなくても大丈夫）" style="flex:1;min-width:12em"><button class="btn sm" type="button" data-a="unconfirm" data-sid="${sid}" data-ym="${ym}">確認を差し戻す</button></div>` : '<p class="small muted" style="margin:0">あとで直したいところが見つかったら、所属長に伝えてください。</p>'}</section>`;
  if (!mine) return `<section class="panel confp" id="confirmPanel"><p style="margin:0"><span class="lbl wait">本人の確認はまだ</span> ${monthLabel(ym)}の締め切りは ${md(confirmDue(ym))} です。</p></section>`;
  const early = today < addDays(lastDayOf(ym), -2);
  return `<section class="panel confp" id="confirmPanel"><div class="ph2"><h2>${monthLabel(ym)}の勤務を確かめる</h2><span class="lbl ${early ? 'line' : 'wait'}">${early ? `${md(addDays(lastDayOf(ym), -2))}から` : `${md(confirmDue(ym))}まで`}</span></div>
    <p class="sub" style="margin:4px 0 10px">月の終わりに、1か月の記録を見て、まちがいがなければ押してください。給与の計算は、確かめた記録で進めます。</p>
    <div class="lvrow"><div><span class="sub">出勤した日</span><b class="num">${sm.workDays}日</b></div><div><span class="sub">有給</span><b class="num">${dtxt(sm.leave)}日</b></div><div><span class="sub">欠勤</span><b class="num">${sm.absent}日</b></div><div><span class="sub">認められた時間外</span><b class="num">${hmShort(sm.ot)}</b></div></div>
    ${sm.todo ? `<p class="neg small" style="margin:10px 0 0">届が出ていないずれが ${sm.todo}件 あります。先に届を出してください（${esc(todoBreak(sm))}）。</p>` : ''}
    <div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-a="confirmMonth" data-ym="${ym}" ${early || sm.todo ? 'disabled' : ''}>${icon('check')}この月の記録はまちがいありません</button></div></section>`;
}

// 今日の打刻（いちばん新しい勤務）
function myOpenWork() {
  const mine = S.work.filter(x => x.staff_id === S.me.id).sort((a, b) => Date.parse(b.in_at) - Date.parse(a.in_at));
  const last = mine[0];
  if (last && !last.out_at && Date.now() - Date.parse(last.in_at) < 20 * 36e5) return punchLooksIn(last) ? { state: 'none', miss: last } : { state: 'in', w: last };
  const today = mine.find(x => x.day === todayYmd());
  if (today) return { state: 'done', w: today };
  return { state: 'none' };
}
// 改善案8（12/13）：前の日に出勤して退勤していない勤務があるとき、いま押すと「出勤」になるか（データ側の punch_do と同じ決まり）
//   その勤務の種類の終わりから2時間より後で、今日の予定（勤務表）の始まりの前後3時間 → 出勤（前の日は「退勤の打刻もれ」）
//   今日の予定がないときは、終わりから10時間より後 → 出勤。同じ日に出勤した勤務は、いつも退勤。
function punchLooksIn(w, now = Date.now()) {
  const today = todayYmd(), sh = w && SH(w.shift_id);
  if (!w || !sh || w.day >= today) return false;
  const end = atOf(w.day, sh.end_t, sh.next_day ? 1 : 0);
  const ps = S.planReady ? planShift(planOf(S.me.id, today)) : null;
  return ps ? now > end + 2 * 36e5 && Math.abs(now - atOf(today, ps.start_t)) <= 3 * 36e5 : now > end + 10 * 36e5;
}
// 打刻のあとに出す「ちがうときは〇〇にする」：見分けがつきにくいときだけ（前の日の勤務の退勤・前の日に打刻もれがある出勤）
const punchFlipTo = x => !x ? '' : x.kind === 'in' && x.miss_day ? '退勤' : x.kind === 'out' && x.day && x.day !== ymdOf(Date.parse(x.at)) ? '出勤' : '';
function guessShift() {
  const now = Date.now(), d = todayYmd();
  const ps = S.planReady ? planShift(planOf(S.me.id, d)) : null;   // 今日の予定（勤務表）があれば、その勤務の種類（データ側と同じ）
  if (ps) return ps;
  return S.shifts.slice().sort((a, b) => Math.abs(now - atOf(d, a.start_t)) - Math.abs(now - atOf(d, b.start_t)))[0];
}
// 今日の打刻は、画面右上（ロゴのとなり）に小さく出す。どの画面でも同じ。押すと「わたしの勤務」（打刻のボタン）を開く。
// スマホでは、ホームの「やること」の下にもボタンつきの箱を出す（12/16 職員カードをやめ、打刻は本人が画面で押す形だけになった）。
// 出勤の日なのに、まだ打刻していない（ログインしているのに打刻がないのはおかしいので、知らせる。12/1 あがさん）
// 休み・有給・明け・欠勤の日は出さない。予定の勤務があれば、始まる1時間前から出す（夜勤の人に朝から出さない）。
function needPunch() {
  if (!S.workReady || myOpenWork().state !== 'none') return null;
  const t = todayYmd(), x = dayInfo(S.me.id, t);
  if ((x.leave && !/半/.test(dval(x.leave, 'how') || '')) || x.off || x.absent) return null;
  if (x.plan && ['休み', '有給', '明け'].includes(x.plan.code)) return null;
  const sh = x.planSh;
  if (sh && Date.now() < atOf(t, sh.start_t) - 36e5) return null;
  return { sh, text: sh ? `予定：${sh.name}（${shiftTime(sh)}）` : '' };   // text は直していない字。画面に差し込む側で esc する
}
function punchChip() {
  const el = $('#pnow'); if (!el) return;
  if (!S.workReady) { el.hidden = true; return; }
  const st = myOpenWork(), w = st.w;
  const how = w && w.via ? w.via.split('・')[0] : '';
  el.className = `pnow ${st.state}${st.state === 'none' && needPunch() ? ' need' : ''}`;
  el.innerHTML = st.state === 'in' ? `${icon('clock')}<span>出勤 <b class="num">${w.day !== todayYmd() ? md(w.day) + ' ' : ''}${hmOf(Date.parse(w.in_at))}</b></span>`
    : st.state === 'done' ? `${icon('clock')}<span>出勤 <b class="num">${hmOf(Date.parse(w.in_at))}</b>・退勤 <b class="num">${hmOf(Date.parse(w.out_at))}</b></span>`
    : needPunch() ? `${icon('warn')}<span class="lg">出勤の打刻がまだです</span><span class="st">未打刻</span>`
    : `${icon('clock')}<span class="lg">今日はまだ打刻していません</span><span class="st">未打刻</span>`;
  el.title = st.state === 'none' ? (needPunch() ? '出勤の時間です。' : '') + '押すと「わたしの勤務」を開きます。「出勤する」を押すと、ここに時刻が出ます'
    : `今日の打刻${how ? '（' + how + '）' : ''}。押すと「わたしの勤務」を開きます`;
  el.setAttribute('aria-label', el.textContent + '（わたしの勤務を開く）');
  el.hidden = false;
}
const homePunchTop = () => '';
const homePunchBottom = () => S.workReady ? `<div class="mobonly">${punchCard(true)}</div>` : '';
function punchCard(compact) {
  if (!S.workReady) return '';
  const st = myOpenWork();
  const nowTxt = hmOf(Date.now());
  let status, ctl;
  if (st.state === 'in') {
    const sh = SH(st.w.shift_id);
    status = `<b>勤務中</b>：${st.w.day !== todayYmd() ? md(st.w.day) + ' ' : ''}${hmOf(Date.parse(st.w.in_at))} に出勤（${esc(sh?.name || '')} ${sh ? shiftTime(sh) : ''}）`;
    ctl = `${!S.flowReady ? '' : `<label class="f pcshift"><span class="fl">実際に取れた休憩</span><select id="pcBreak"><option value="">決まりどおり（${sh ? sh.break_min : 60}分）</option>${[0, 15, 30, 45, 60, 90, 120].filter(m => !sh || m !== sh.break_min).map(m => `<option value="${m}">${m}分</option>`).join('')}</select></label>`}
      <button class="btn primary punchbtn out" type="button" data-a="punch">${icon('clock')}退勤する</button>`;
  } else if (st.state === 'done') {
    status = `今日は ${hmOf(Date.parse(st.w.in_at))} 出勤、${hmOf(Date.parse(st.w.out_at))} 退勤。おつかれさまでした`;
    ctl = `<button class="btn punchbtn" type="button" disabled>今日の打刻は終わりました</button>`;
  } else {
    const g = guessShift();
    status = st.miss ? `まだ出勤していません。<b class="warn">${md(st.miss.day)} の退勤が押されていません</b>（いま押すと今日の出勤になります。前の日の退勤は「打刻の修正」で申請してください）` : 'まだ出勤していません';
    ctl = `<label class="f pcshift"><span class="fl">勤務の種類</span><select id="pcShift">${S.shifts.map(s => `<option value="${s.id}" ${s.id === g?.id ? 'selected' : ''}>${esc(s.name)}（${shiftTime(s)}）</option>`).join('')}</select></label>
      <button class="btn primary punchbtn" type="button" data-a="punch">${icon('clock')}出勤する</button>`;
  }
  const lp = S.lastPunch, flip = lp && Date.now() < lp.until ? punchFlipTo(lp.x) : '';
  return `<section class="panel punch ${compact ? 'compact' : ''}">
    ${flip ? `<p class="pcflip">${icon('warn')}<span>いまの打刻（${hmOf(Date.parse(lp.x.at))}）は「${lp.x.kind === 'in' ? '出勤' : '退勤'}」として記録しました。ちがうときは、3分以内なら直せます</span><button class="btn sm" type="button" data-a="punchFlip">${flip}にする</button></p>` : ''}
    <div class="pcl"><span class="pct">今日の打刻</span><b class="pcclock num" id="pcClock">${nowTxt}</b><span class="pcs">${status}</span></div>
    <div class="pcr">${ctl}</div>
    ${S.hrReady && st.state !== 'done' ? `<label class="chk pcgeo"><input type="checkbox" id="pcGeo" ${geoPref() ? 'checked' : ''}><span>打刻した場所も残す（スマホの位置。病院の中か外かだけを記録の画面に出します）</span></label>` : ''}
  </section>`;
}

// 1か月の勤務の表（本人も所属長も同じ表）。mine=true なら直すためのボタンを出す。
function monthTable(sid, ym, mine) {
  const today = todayYmd();
  const rowsH = monthDays(ym).map(d => {
    const x = dayInfo(sid, d);
    const wd = new Date(`${d}T12:00:00+09:00`).getDay();
    const fut = d > today;
    const tags = [];
    if (x.leave) tags.push(`<span class="lbl ok">有給 ${esc(dval(x.leave, 'how') || '1日')}</span>`);
    if (x.leaveWait) tags.push(`<span class="lbl wait">有給（申請中）</span>`);
    if (x.off) tags.push(`<span class="lbl ok">${esc(x.off.type_name)}${rcode(x.off) === 'special' ? '（' + esc(dval(x.off, 'kind').replace(/\s*[0-9０-９年].*$/, '')) + '）' : ''}</span>`);
    if (x.offWait) tags.push(`<span class="lbl wait">${esc(x.offWait.type_name)}（申請中）</span>`);
    if (x.absent) tags.push(`<span class="lbl no">欠勤</span>`);
    if (x.absentWait) tags.push(`<span class="lbl wait">欠勤届（申請中）</span>`);
    if (x.lateOk) tags.push(`<span class="lbl ok">${esc(dval(x.lateOk, 'kind') || '遅刻')}届 ${esc(dval(x.lateOk, 'time'))}</span>`);
    x.reqs.filter(r => wkind(r) === 'ot' && r.status === 'ok').forEach(r => tags.push(`<span class="lbl ok">時間外 ${esc(dval(r, 'from'))}〜${esc(dval(r, 'to'))}</span>`));
    if (x.fix) tags.push(`<span class="lbl ok">打刻を修正</span>`);
    if (x.open && !x.missing) tags.push(`<span class="lbl turn">勤務中</span>`);
    if (x.w && S.hrReady) placeTags(x.w).forEach(t => tags.push(t));
    x.issues.forEach(i => tags.push(`<span class="lbl ${['miss', 'gap', 'late', 'early', 'nopunch'].includes(i.k) ? 'back' : 'wait'}">${esc(i.t)}</span>`));
    const acts = mine ? x.issues.map(i =>
      i.k === 'gap' ? `<button class="btn sm" type="button" data-a="wreq" data-kind="ot" data-day="${d}">時間外を申請する</button>`
      : i.k === 'miss' ? `<button class="btn sm" type="button" data-a="wreq" data-kind="fix" data-day="${d}">打刻の修正を申請する</button>`
      : i.k === 'late' ? `<button class="btn sm" type="button" data-a="wreq" data-kind="late" data-day="${d}">遅刻届を出す</button>`
      : i.k === 'early' ? `<button class="btn sm" type="button" data-a="wreq" data-kind="early" data-day="${d}">早退届を出す</button>`
      : i.k === 'nopunch' ? `<button class="btn sm" type="button" data-a="wreq" data-kind="nopunch" data-day="${d}">打刻の修正を申請する</button>` : '').join('') : '';
    if (S.planReady && x.w) { const k = streakAt(sid, d); if (k > GAP.consec) tags.push(`<span class="lbl wait">${k}日続けて勤務</span>`); }
    if (x.hol) tags.push(`<span class="lbl info">休みの予定の日に出勤</span>`);
    if (x.plan && x.sh && x.plan.code !== x.sh.name && x.w) tags.push(`<span class="lbl line">予定は${esc(x.plan.code)}</span>`);
    const orig = (v, ms) => x.fix && x.w && v && ms !== v ? `<s class="muted">${hmOf(v)}</s> ` : '';
    const tIn = x.inAt ? `${orig(x.w ? Date.parse(x.w.in_at) : null, x.inAt)}${hmOf(x.inAt)}` : '';
    const tOut = x.outAt ? `${orig(x.w && x.w.out_at ? Date.parse(x.w.out_at) : null, x.outAt)}${ymdOf(x.outAt) !== d ? '翌' : ''}${hmOf(x.outAt)}` : x.missing ? '<span class="miss">なし</span>' : '';
    return `<tr id="wd-${sid.slice(0, 8)}-${d}" class="${fut ? 'fut' : ''} ${fut && !x.w && !x.reqs.length && !S.showFut ? 'hidefut' : ''} ${d === today ? 'today' : ''} ${x.todo.length ? 'todo' : ''}">
      <td class="w-day num ${wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''}">${+d.slice(8)}<small>（${WEEK[wd]}）</small></td>
      <td class="w-sh">${x.sh ? esc(x.sh.name) : (x.leave || x.absent || x.off) ? '' : x.plan ? `<span class="muted">${esc(x.plan.code)}</span>` : '<span class="muted">—</span>'}</td>
      <td class="w-in num">${tIn}</td><td class="w-out num">${tOut}</td>
      <td class="w-hrs num">${x.worked != null ? hmShort(x.worked) : ''}${x.worked != null && x.w && x.w.break_min != null ? `<small class="muted">休${x.brk}</small>` : ''}</td>
      <td class="w-ot num">${x.otOk ? hmShort(x.otOk) : ''}</td>
      <td class="w-nt num">${x.night ? hmShort(x.night) : ''}</td>
      <td class="w-note"><div class="tags">${tags.join('')}</div>${acts ? `<div class="wacts">${acts}</div>` : ''}</td></tr>`;
  }).join('');
  const nHid = ym === today.slice(0, 7) && !S.showFut ? monthDays(ym).filter(d => d > today && !workOf(sid, d) && !S.ringi.some(r => r.owner_id === sid && ['ok', 'wait'].includes(r.status) && reqDays(r).includes(d))).length : 0;
  const more = ym === today.slice(0, 7) ? `<div class="futmore"><button class="btn text sm" type="button" data-a="showFut">${S.showFut ? 'これからの日をたたむ' : `これからの日（${nHid}日）も見る`}</button></div>` : '';
  return `<div class="wtable"><table><thead><tr><th>日</th><th>勤務</th><th>出勤</th><th>退勤</th><th>働いた時間</th><th>時間外</th><th>深夜</th><th>申請・確かめること</th></tr></thead><tbody>${rowsH}</tbody></table></div>${more}`;
}
const monthNav = ym => `<div class="mnav"><button class="btn sm" type="button" data-a="mprev" aria-label="前の月">${icon('back')}前の月</button><b class="num">${monthLabel(ym)}</b><button class="btn sm" type="button" data-a="mnext" ${ym >= todayYmd().slice(0, 7) ? 'disabled' : ''} aria-label="次の月">次の月${icon('chevr')}</button></div>`;
const hmHtml = m => m >= 60 ? `${Math.floor(m / 60)}<small>時間</small>${m % 60 ? (m % 60) + '<small>分</small>' : ''}` : `${m}<small>分</small>`;
// 勤務を開いたときの数字（12/2 あがさん：時間外・有給の残り・出勤した日は、ホームではなくここに。12/11 代休はなくした）
const workSums = (sm, ls) => summary([['cal', 'turn', '出勤した日', sm.workDays, 'data-a="noop"', '日'], ['clock', 'ok', `認められた時間外<small class="muted">（上限 ${OT.month / 60}時間）</small>`, hmHtml(sm.ot), 'data-a="noop"'],
  ...(ls ? [['star', 'wait', '有給の残り', `${dtxt(ls.left)}<small>日</small>`, 'data-a="noop"']] : []), ['info', 'back', '確かめること', sm.todo, 'data-a="noop"']]);
// 有給の残りと、年5日の取得（10日以上付いた人は、1年に5日は取ることが決まっている）
function leaveCard(ls, who) {
  if (!ls) return '';
  const need5 = ls.granted >= 10 ? Math.max(0, 5 - ls.taken) : 0;
  return `<section class="panel leave"><div class="ph2"><h2>有給休暇（${md(ls.g.from_d)}〜${md(ls.g.to_d)}）</h2>${who ? '' : `<button class="btn sm" type="button" data-a="newLeave">${icon('new')}有給を申請する</button>`}</div>
    <div class="lvrow"><div><span class="sub">残り</span><b class="num big">${dtxt(ls.left)}<small>日</small></b></div>
      <div><span class="sub">今年度に付いた日数</span><b class="num">${dtxt(ls.granted)}日</b></div><div><span class="sub">繰り越し</span><b class="num">${dtxt(ls.carried)}日</b></div>
      <div><span class="sub">使った日数</span><b class="num">${dtxt(ls.taken)}日</b></div>${ls.wait ? `<div><span class="sub">申請中</span><b class="num">${dtxt(ls.wait)}日</b></div>` : ''}</div>
    ${ls.granted >= 10 ? `<div class="five ${need5 ? 'short' : 'ok'}"><span>年5日の取得</span>${bar(Math.min(5, ls.taken), 0, 5)}<b class="num">${dtxt(Math.min(5, ls.taken))}/5日</b>${need5 ? `<span class="lbl back">あと ${dtxt(need5)}日</span>` : '<span class="lbl ok">済み</span>'}</div>` : ''}
    <p class="small muted" style="margin:8px 0 0">使った日数には、この仕組みを使う前に紙で届けた ${dtxt(ls.prior)}日を含みます。半日は0.5日、時間単位は8時間で1日として数えます（仮の値）。</p>
  </section>`;
}

VIEWS.work = function () {
  if (!S.workReady) return `${pageHead('わたしの勤務', '')}<section class="panel"><p>勤怠は、まだ準備中です（Supabase への貼り直しが終わると使えます）。</p></section>`;
  const ym = curMonth(); const sm = monthSum(S.me.id, ym);
  return `${pageHead('わたしの勤務', '出勤・退勤の打刻と、1か月の勤務です。有給・遅刻早退・時間外などの申請が決裁されると、その日に出ます。')}
  ${punchCard(false)}
  ${sm.todo ? guide(`<b>届が出ていないずれが ${sm.todo}件あります（${esc(todoBreak(sm))}）。</b>下の「1日ごとの記録」のボタンから、入力済みの届を出せます。上長が中身を見て決めます（切り捨てはしません）。`) : ''}
  ${workSums(sm, S.extraReady ? leaveStat(S.me.id) : null)}
  ${MENU_NEW ? wTeam() : ''}
  ${S.planReady ? `<section class="panel flush"><div class="panel-h"><h2>勤務表（上段が予定・下段が実績）</h2><div class="row">${planToggle()}${monthNav(ym)}</div></div>${hgrid([S.me], ym, { noName: true })}</section>` : ''}
  <div class="cards2">${S.extraReady ? leaveCard(leaveStat(S.me.id)) : ''}${otCard(S.me.id)}${watchCard(S.me.id, ym)}${compCard(S.me.id)}</div>
  ${S.hrReady ? wishPanel() : ''}
  <section class="panel flush" id="dayList"><div class="panel-h"><h2>1日ごとの記録</h2>${S.planReady ? '' : monthNav(ym)}</div>${monthTable(S.me.id, ym, true)}
  <p class="small muted pfoot">働いた時間は、休憩（決まりは日勤など60分・夜勤120分。退勤のときに実際の休憩を入れた日はその分）を差し引いた時間です。深夜は22時〜翌5時に働いた時間（割増の対象）です。予定より ${GAP.late}分以上遅い出勤・${GAP.early}分以上早い退勤・${GAP.ot}分以上遅い退勤と、予定があるのに打刻がない日を「届が出ていないずれ」にします。前の退勤から${GAP.rest / 60}時間あいていない日と、休憩が足りない日にも印を出します（どれも仮の値）。</p></section>
  ${confirmPanel(S.me.id, ym, true)}`;
};

VIEWS.team = function () {
  if (!S.workReady || !canTeam()) return VIEWS.home();
  const ds = teamDepts();
  if (!ds.some(d => d.id === S.teamDept)) S.teamDept = ds[0]?.id;
  const ym = curMonth();
  const people = S.staff.filter(s => s.dept_id === S.teamDept);
  const sums = people.map(p => [p, monthSum(p.id, ym), S.planReady ? watchStat(p.id, ym) : null]);
  const who = S.teamWho && people.some(p => p.id === S.teamWho) ? S.teamWho : null;
  const avgNight = sums.length && S.planReady ? Math.round(sums.reduce((a, [, , w]) => a + Math.max(w.nightMin, w.pNightMin), 0) / Math.max(1, sums.filter(([, , w]) => w.night || w.pNight).length)) : 0;
  const deptSel = ds.length > 1 ? `<label class="f"><span class="vh">部署</span><select id="tmDept">${ds.map(d => `<option value="${d.id}" ${d.id === S.teamDept ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>` : `<h2>${esc(ds[0]?.name || '')}</h2>`;
  return `${pageHead('部署の勤務表', '部署の人の勤務表（予定と実績）と、1か月のまとめです。予定のマスを押すと直せます。ずれや打刻もれのある人には、届を出してもらいます。')}
  ${S.teamDept ? wTeam(S.teamDept) : ''}
  ${S.planReady ? `<section class="panel flush"><div class="panel-h"><div class="teamsel">${deptSel}</div><div class="row">${planToggle()}${monthNav(ym)}</div></div>
    <div class="hgtools"><label class="btn sm filebtn">${icon('up')}勤務表のソフトから取り込む（Excel・CSV）<input type="file" id="planCsv" accept=".xlsx,.csv,.txt,text/csv" hidden></label><span class="small muted">看護部の勤務表のソフトの書き出し（上段が予定・下段が実績）や、部署の勤務表（職員番号・氏名・1〜31日）をそのまま読めます。「実績」の行と、当番の印（日/当 など）は読みとばします。</span></div>
    ${planImportPanel()}
    ${people.length ? hgrid(people, ym, { edit: true }) : emptyArt('この部署の人はいません')}
    ${avgNight ? `<p class="small pfoot ${avgNight > GAP.nightH * 60 ? 'neg' : 'muted'}">夜勤をする人の夜勤の時間の平均：<b class="num">${hmShort(avgNight)}</b>（目安 ${GAP.nightH}時間。予定と実績の多いほうで計算）</p>` : ''}</section>` : ''}
  <section class="panel flush"><div class="panel-h">${S.planReady ? '<h2>1か月のまとめ</h2>' : `<div class="teamsel">${deptSel}</div>${monthNav(ym)}`}</div>
  ${sums.length ? `<div class="ttable"><table class="teamt"><thead><tr><th>職員</th><th class="r">出勤した日</th><th class="r">有給</th><th class="r">欠勤</th><th class="r">遅刻・早退</th><th class="r">認められた時間外</th>${S.extraReady ? '<th class="r">有給の残り</th>' : ''}${S.planReady ? '<th class="r">夜勤</th><th class="r">続けて勤務</th><th>本人確認</th>' : ''}<th>届が出ていないずれ</th></tr></thead><tbody>
    ${sums.map(([p, s, w]) => `<tr class="click ${who === p.id ? 'sel' : ''}" data-who="${p.id}" tabindex="0">
      <td class="t-who"><span class="whowrap">${avatar(p.id, 'sm')}<span><span class="tlink">${esc(p.name)}</span><span class="sub">${esc(titleOf(p))}</span></span></span></td>
      <td class="r num">${s.workDays}日</td><td class="r num">${s.leave ? dtxt(s.leave) + '日' : '—'}</td><td class="r num">${s.absent ? s.absent + '日' : '—'}</td><td class="r num">${s.late ? s.late + '回' : '—'}</td>
      <td class="r num">${s.ot ? hmShort(s.ot) : '—'}</td>
      ${S.extraReady ? (() => { const ls = leaveStat(p.id); return `<td class="r num">${ls ? `${dtxt(ls.left)}日${ls.granted >= 10 && ls.taken < 5 ? `<span class="lbl back sm" title="年5日の取得まで">5日まで あと${dtxt(5 - ls.taken)}</span>` : ''}` : '—'}</td>`; })() : ''}
      ${S.planReady ? `<td class="r num ${w.nightWarn ? 'neg' : ''}">${w.night || w.pNight ? `${w.night}回<small class="muted">（予定${w.pNight}）</small>` : '—'}</td>
        <td class="r num ${w.consecWarn ? 'neg' : ''}">${w.consec ? w.consec + '日' : '—'}</td>
        <td>${confirmOf(p.id, ym) ? `<span class="lbl ok">${icon('check')}済み</span>` : '<span class="muted">まだ</span>'}</td>` : ''}
      <td>${s.todo ? `<span class="lbl back">${icon('info')}${s.todo}件</span><span class="sub todok">${todoBreak(s)}</span>` : '<span class="muted">—</span>'}</td></tr>`).join('')}
  </tbody></table></div>` : emptyArt('この部署の勤務の記録はまだありません')}</section>
  ${who ? `<section class="panel flush" id="teamWho"><div class="panel-h"><h2>${esc(P(who).name)}さんの勤務（${monthLabel(ym)}）</h2><button class="btn text sm" type="button" data-a="closeWho">閉じる</button></div>${monthTable(who, ym, who === S.me.id)}</section>
    ${confirmPanel(who, ym, who === S.me.id)}
    <div class="cards2">${S.extraReady ? leaveCard(leaveStat(who), true) : ''}${otCard(who)}${watchCard(who, ym)}${compCard(who)}</div>` : guide('名前を押すと、その人の1日ごとの記録と有給の日数が見られます。')}`;
};

// 勤務の記録から、申請の画面を中身を入れた状態で開く
function openWorkReq(kind, day) {
  const x = dayInfo(S.me.id, day);
  let t, vals = {}, body = '';
  if (kind === 'ot') {
    t = typeByCode('ot');
    const from = x.end ? hmOf(x.end + x.otOk * 6e4) : '';
    vals = { date: day, kind: '残業', from, to: x.outAt ? hmOf(x.outAt) : '' };
    body = `打刻では ${x.outAt ? hmOf(x.outAt) : ''} に退勤しています（予定の終わりは ${x.end ? hmOf(x.end) : ''}）。`;
  } else if (kind === 'fix') {
    t = typeByCode('punch_fix');
    vals = { date: day, in: x.inAt ? hmOf(x.inAt) : '' };
    body = '退勤の打刻を忘れました。';
  } else if (kind === 'nopunch') {
    t = typeByCode('punch_fix');
    vals = { date: day, in: x.planSh ? x.planSh.start_t.slice(0, 5) : '', out: x.planSh ? x.planSh.end_t.slice(0, 5) : '' };
    body = '出勤・退勤の打刻を忘れました。時刻は予定の時刻を入れています。ちがうときは直してください。';
  } else if (kind === 'early') {
    t = typeByCode('late');
    vals = { date: day, kind: '早退', time: x.outAt ? hmOf(x.outAt) : '' };
  } else {
    t = typeByCode('late');
    vals = { date: day, kind: '遅刻', time: x.inAt ? hmOf(x.inAt) : '' };
  }
  if (!t) { toast('この申請の種類が見つかりません。全体の管理者に「種類と回る順番」で「使う」にしてもらってください'); return; }
  S.prefill = { type: t.id, vals, body };
  S.view = 'new'; S.open = null; S.edit = null; S.step = 2; S.newType = t.id; S.pick = []; S.titleTouched = false; S.notesOpen = false;
  render(); window.scrollTo({ top: 0 });
}

// ---- 探す（言葉・金額・申請日・種類）と、Excel で開ける形（CSV）の書き出し
const Q = () => S.qs[S.view] || (S.qs[S.view] = { q: '', type: '', kubun: '', min: '', max: '', from: '', to: '' });
const qOn = q => !!(q.q || q.type || q.kubun || q.min || q.max || q.from || q.to);
const toHalf = t => String(t || '').replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
function qMatch(r, q) {
  if (q.type && r.type_name !== q.type) return false;
  if (q.kubun && kubunOf(r) !== q.kubun) return false;
  const amt = r.amount == null ? null : +r.amount;
  const yenv = v => parseInt(toHalf(v).replace(/[^0-9]/g, ''), 10);
  if (q.min && !(amt != null && amt >= yenv(q.min))) return false;
  if (q.max && !(amt != null && amt <= yenv(q.max))) return false;
  const day = ymdOf(Date.parse(r.created_at));
  if (q.from && day < q.from) return false;
  if (q.to && day > q.to) return false;
  if (q.q) {
    const hay = [no(r), r.title, r.body, r.type_name, P(r.owner_id).name, P(r.owner_id).dept, P(r.filer_id).name, r.last_comment,
      ...(r.details || []).map(d => detailText(T(r.type_id), d)), ...logOf(r.id).map(l => l.comment)].join(' ').toLowerCase();
    if (!toHalf(q.q).toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w))) return false;
  }
  return true;
}
function searchBar(list) {
  const q = Q();
  const types = [...new Set(list.map(r => r.type_name))];
  // 購入の区分（購入・修理・保守）。種類で決めた順に並べる
  const kOpts = S.types.flatMap(x => x.fields || []).find(f => f.k === 'kubun')?.options || [];
  const kHas = [...new Set(list.map(kubunOf).filter(Boolean))];
  const kubuns = [...kOpts.filter(k => kHas.includes(k)), ...kHas.filter(k => !kOpts.includes(k))];
  return `<form class="sbar" id="sf" role="search">
    <label class="f sq"><span class="fl">言葉で探す</span><span class="sin">${icon('search')}<input id="sfQ" value="${esc(q.q)}" placeholder="件名・内容・申請者・申請番号など"></span></label>
    <label class="f"><span class="fl">種類</span><select id="sfType"><option value="">すべて</option>${types.map(t => `<option ${t === q.type ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
    ${kubuns.length || q.kubun ? `<label class="f"><span class="fl">購入の区分</span><select id="sfKubun"><option value="">すべて</option>${kubuns.map(k => `<option ${k === q.kubun ? 'selected' : ''}>${esc(k)}</option>`).join('')}</select></label>` : ''}
    <div class="f"><span class="fl">金額（円・税込）</span><span class="rng"><input id="sfMin" inputmode="numeric" value="${esc(q.min)}" placeholder="下限" aria-label="金額の下限">〜<input id="sfMax" inputmode="numeric" value="${esc(q.max)}" placeholder="上限" aria-label="金額の上限"></span></div>
    <div class="f"><span class="fl">申請日</span><span class="rng"><input id="sfFrom" type="date" value="${esc(q.from)}" aria-label="申請日（から）">〜<input id="sfTo" type="date" value="${esc(q.to)}" aria-label="申請日（まで）"></span></div>
    <div class="sbtn"><button class="btn" type="submit">${icon('search')}探す</button>${qOn(q) ? '<button class="btn text" type="button" data-a="qClear">条件を消す</button>' : ''}</div>
  </form>`;
}
// 一覧の下の「何件」と書き出しのボタン
const listFoot = (n, total) => `<div class="lfoot"><span class="sub">${n === total ? `${n}件` : `${total}件のうち <b>${n}件</b> が当てはまります`}</span><span class="sp"></span>
  ${n ? `<button class="btn sm" type="button" data-a="csv">${icon('down')}Excelで開ける形で書き出す（CSV）</button>` : ''}</div>${olderBar()}`;
const STL = { wait: '申請中', ok: '決裁済み', back: '差し戻し', no: '却下', wd: '取り下げ', fx: '訂正前' };
function downloadCsv(list) {
  const cell = csvCell;
  const head = ['申請番号', '種類', '区分', '件名', '申請者', '部署', '代わりに申請した人', '金額（税込）', '申請日', '状況', 'いまの段', '決裁日', '内容', '項目', '訂正'];
  const lines = list.map(r => { const c = cur(r); return [no(r), r.type_name, kubunOf(r), r.title, P(r.owner_id).name, P(r.owner_id).dept,
    r.filer_id !== r.owner_id ? P(r.filer_id).name : '', r.amount ?? '', ymdOf(Date.parse(r.created_at)), STL[r.status] || r.status,
    c ? `${c.label}（${names(c.approver_ids)}）` : '', decidedAt(r) ? ymdOf(Date.parse(decidedAt(r))) : '', r.body,
    (r.details || []).map(d => `${d.label}：${detailText(T(r.type_id), d)}`).join(' ／ '),
    r.fix_of ? `${no(R(r.fix_of) || { id: r.fix_of })} の訂正　理由：${r.fix_reason || ''}` : fixPending(r) ? '訂正中' : ''].map(cell).join(','); });
  const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  // 名前は英数字にする（日本語の名前は、パソコンによっては「download」になるため）
  a.download = `ringi_${todayYmd().replace(/-/g, '')}.csv`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${list.length}件を書き出しました。Excelで開けます`);
}
// いま画面に出ている一覧（書き出しで使う）
let shownList = [];
const withQ = list => { const q = Q(); const out = qOn(q) ? list.filter(r => qMatch(r, q)) : list; shownList = out; return out; };

const LF = [['wait', '申請中'], ['back', '差し戻し'], ['ok', '決裁済み'], ['no', '却下'], ['wd', '取り下げ'], ['all', 'すべて']];
VIEWS.list = function () {
  const mine = S.ringi.filter(isMine);
  const m = (r, k) => k === 'all' || r.status === k;
  const items = LF.filter(([k]) => !['no', 'wd'].includes(k) || mine.some(r => r.status === k));
  if (!items.some(([k]) => k === S.listFilter)) S.listFilter = 'all';
  const base = mine.filter(r => m(r, S.listFilter));
  const list = withQ(base);
  return `${pageHead('わたしの申請', '自分が出したもの（代わりに出してもらったものも）です。申請中のものは、ほかの人の承認を待っています。', `<button class="btn primary" type="button" data-nav="new">${icon('new')}申請する</button>`)}
  ${searchBar(mine)}
  <section class="panel flush">${tabs(items.map(([k, l]) => [k, l, mine.filter(r => m(r, k)).length]), S.listFilter, 'data-lf')}
  ${rows(list, qOn(Q()) ? '条件に当てはまる申請はありません' : S.listFilter === 'wait' ? 'いま申請中の申請はありません' : '当てはまる申請はありません', { wait: true, dec: true })}
  ${listFoot(list.length, base.length)}</section>`;
};

VIEWS.done = function () {
  const id = S.me.id;
  const base = S.ringi.filter(r => routeOf(r.id).some(x => x.stamped_by === id));
  const list = withQ(base);
  return `${pageHead(OKW() + 'した履歴', 'あなたが承認・決裁した申請です。そのあとの進み具合もここで分かります。')}
  ${searchBar(base)}
  <section class="panel flush">${rows(list, qOn(Q()) ? '条件に当てはまる申請はありません' : 'まだ承認した申請はありません', { dec: true })}${listFoot(list.length, base.length)}</section>`;
};

// 全体の一覧（12/3）：見られる種類のまとまりは「使える機能」で部署ごと・人ごとに決まる（全体の管理者が付ける）
const ALLCAT = [['all', 'すべての種類', null], ['money', '稟議・購入', 'all_money'], ['work', '休み・勤務・届け出', 'all_work'], ['other', '行事・その他', null]];
const allCatOf = r => { const k = listKeyOf(T(r.type_id)); return k === 'all_money' ? 'money' : k === 'all_work' ? 'work' : 'other'; };
VIEWS.all = function () {
  if (!listAny()) return VIEWS.home();
  const cats = ALLCAT.filter(([, , f]) => can('all') || (f && can(f)));
  const cat = cats.some(c => c[0] === S.allCat) ? S.allCat : cats[0][0];
  const vis = S.ringi.filter(canList);
  const inCat = (r, k) => k === 'all' || allCatOf(r) === k;
  const mine = vis.filter(r => inCat(r, cat));
  const f = S.filter;
  const match = (r, k) => k === 'all' || (k === 'wait' && r.status === 'wait') || (k === 'ok' && r.status === 'ok') || (k === 'back' && ['back', 'no', 'wd'].includes(r.status));
  const base = mine.filter(r => match(r, f));
  const list = withQ(base);
  const names = cats.filter(c => c[0] !== 'all').map(c => `「${c[1]}」`).join('と');
  return `${pageHead('全体の一覧', can('all') ? '病院全体の申請です。種類のまとまりで分けて、言葉や金額で探し、Excelで開ける形で書き出せます（台帳づくりに使えます）。'
    : `病院全体の申請のうち、${names}です。言葉や金額で探して、Excelで開ける形で書き出せます。見られるまとまりは、全体の管理者が「使える機能」で部署ごとに決めます。`)}
  ${cats.length > 1 ? `<div class="row allcat" role="group" aria-label="種類のまとまり">${cats.filter(([k]) => k === cat || vis.some(r => inCat(r, k))).map(([k, l]) => `<button type="button" class="btn sm ${k === cat ? 'tq' : ''}" aria-pressed="${k === cat}" data-a="allCat" data-k="${k}">${l}<span class="num">（${vis.filter(r => inCat(r, k)).length}）</span></button>`).join('')}</div>` : ''}
  ${searchBar(mine)}
  <section class="panel flush">${tabs([['all', 'すべて'], ['wait', '申請中'], ['ok', '決裁済み'], ['back', '差し戻し・却下・取り下げ']].map(([k, l]) => [k, l, mine.filter(r => match(r, k)).length]), f, 'data-filter')}
  ${rows(list, qOn(Q()) ? '条件に当てはまる申請はありません' : '当てはまる申請はありません', { wait: true, dec: true })}${listFoot(list.length, base.length)}</section>`;
};

// 部下の申請（12/6 あがさん）：下の部署の人が出した申請を探せる。12/10 あがさん：出るのは、いま自分の番のものと自分を通ったものだけ（データの側で決める）。
// 見るだけ。直せるのは本人だけ。データの側（is_boss_for）と同じ決め方。理事への報告は入れない。
const subOf = () => S.ringi.filter(r => r.status !== 'fx' && !T(r.type_id)?.report && r.owner_id !== S.me.id && isBossOf(r.owner_id));
VIEWS.sub = function () {
  if (!S.me.is_boss) return VIEWS.home();
  const all = subOf();
  const depts = [...new Set(all.map(r => P(r.owner_id).dept))].sort((a, b) => (S.depts.find(x => x.name === a)?.sort ?? 0) - (S.depts.find(x => x.name === b)?.sort ?? 0));
  const dp = depts.includes(S.subDept) ? S.subDept : '';
  const mine = dp ? all.filter(r => P(r.owner_id).dept === dp) : all;
  const f = S.filter;
  const match = (r, k) => k === 'all' || (k === 'wait' && r.status === 'wait') || (k === 'ok' && r.status === 'ok') || (k === 'back' && ['back', 'no', 'wd'].includes(r.status));
  const base = mine.filter(r => match(r, f));
  const list = withQ(base);
  return `${pageHead('部下の申請', '下の部署の人が出した申請のうち、いまあなたの番のものと、あなたを通ったもの（印・差し戻し・却下）が出ます。言葉や金額で探せます。見るだけで、直せるのは出した本人だけです。')}
  ${depts.length > 1 ? `<div class="row allcat" role="group" aria-label="部署">${[['', 'すべての部署', all.length], ...depts.map(d => [d, d, all.filter(r => P(r.owner_id).dept === d).length])].map(([k, l, n]) => `<button type="button" class="btn sm ${k === dp ? 'tq' : ''}" aria-pressed="${k === dp}" data-a="subDept" data-k="${esc(k)}">${esc(l)}<span class="num">（${n}）</span></button>`).join('')}</div>` : ''}
  ${searchBar(mine)}
  <section class="panel flush">${tabs([['all', 'すべて'], ['wait', '申請中'], ['ok', '決裁済み'], ['back', '差し戻し・却下・取り下げ']].map(([k, l]) => [k, l, mine.filter(r => match(r, k)).length]), f, 'data-filter')}
  ${rows(list, qOn(Q()) ? '条件に当てはまる申請はありません' : '部下の申請はありません', { wait: true, dec: true })}${listFoot(list.length, base.length)}</section>`;
};

// ---- 表の形の欄（明細など。12/5 あがさん決定、12/6 作り。捨てる物の欄は 12/16 になくした）。中身は JSON で1つの欄に入れる
// 明細：{mode:'in'|'ex', rows:[{name,maker,model,qty,unit,price,rate,place}]}。単価は税込か税抜で入れる。税率は 10%（8% に変えられる）
const NET_NOTE = 'ネット価格の為、変動する場合がございます。';   // 12/12 あがさん：明細にチェックを入れられるように（印刷にも出る）
const ROWS_BLANK = fd => Object.fromEntries((fd.cols || []).map(c => [c.k, c.kind === 'rate' ? '10' : '']));
const rowsParse = (fd, v) => { let o = null; try { o = JSON.parse(v || ''); } catch (_) { o = null; }
  if (Array.isArray(o)) o = { rows: o }; o = o && typeof o === 'object' ? o : {}; o.mode = o.mode === 'ex' ? 'ex' : 'in';
  o.rows = Array.isArray(o.rows) && o.rows.length ? o.rows : [ROWS_BLANK(fd)]; return o; };
const numOf = v => { const n = parseFloat(toHalf(String(v ?? '')).replace(/[^0-9.]/g, '')); return Number.isFinite(n) ? n : 0; };
// 1行の金額（税込・税抜・消費税）。端数は行ごとに切り捨て
const lineAmt = (row, mode) => { const base = Math.floor(numOf(row.qty) * numOf(row.price)); const rate = numOf(row.rate || 10) / 100;
  if (mode === 'ex') { const tax = Math.floor(base * rate); return { inc: base + tax, ex: base, tax }; }
  const ex = Math.ceil(base / (1 + rate)); return { inc: base, ex, tax: base - ex }; };
const rowsTotal = o => o.rows.reduce((a, r) => { const x = lineAmt(r, o.mode); return { inc: a.inc + x.inc, ex: a.ex + x.ex, tax: a.tax + x.tax }; }, { inc: 0, ex: 0, tax: 0 });
const rowsFilled = (fd, o) => o.rows.filter(r => (fd.cols || []).some(c => c.kind !== 'rate' && String(r[c.k] ?? '').trim()));
function rowsEditor(fd, o) {
  const cols = fd.cols || [];
  const cell = (c, r, i) => c.kind === 'rate' ? `<select data-rf="${esc(fd.k)}" data-ri="${i}" data-rc="${c.k}" aria-label="${esc(c.label)}">${['10', '8'].map(x => `<option value="${x}" ${String(r[c.k] || '10') === x ? 'selected' : ''}>${x}%</option>`).join('')}</select>`
    : `<input data-rf="${esc(fd.k)}" data-ri="${i}" data-rc="${c.k}" aria-label="${esc(c.label)}${i + 1}行目" value="${esc(r[c.k] ?? '')}" ${c.kind === 'num' ? 'inputmode="numeric"' : ''} ${c.ph ? `placeholder="${esc(c.ph)}"` : ''} ${c.suggest ? `list="dl_${esc(fd.k)}_${esc(c.k)}" autocomplete="off"` : ''}>`;
  const tot = fd.total ? rowsTotal(o) : null;
  // 候補の出る列（購入先など）：前に書いた名前＋決まった候補（12/7）
  const lists = cols.filter(c => c.suggest).map(c => `<datalist id="dl_${esc(fd.k)}_${esc(c.k)}">${[...new Set([...pastRowVals(fd.k, c.k), ...(c.list || [])])].map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist>`).join('');
  return `${fd.total ? `<div class="row rowsmode"><span class="sub">単価は</span><label class="chk"><input type="radio" name="rm_${esc(fd.k)}" data-rmode="${esc(fd.k)}" value="in" ${o.mode === 'in' ? 'checked' : ''}><span>税込で入れる</span></label><label class="chk"><input type="radio" name="rm_${esc(fd.k)}" data-rmode="${esc(fd.k)}" value="ex" ${o.mode === 'ex' ? 'checked' : ''}><span>税抜で入れる（見積書が税抜のとき）</span></label></div>` : ''}
  <div class="rcards">${o.rows.map((r, i) => `<div class="rrow"><span class="rno num" aria-hidden="true">${i + 1}</span><div class="rcells">${cols.map(c => `<label class="rc rc-${esc(c.k)}"><span class="rl">${esc(c.label)}${c.req ? '<span class="req">※</span>' : ''}</span>${cell(c, r, i)}</label>`).join('')}${fd.total ? `<span class="rc ramt"><span class="rl">金額（税込）</span><b class="num">${yen(lineAmt(r, o.mode).inc)}</b></span>` : ''}<button class="btn text sm danger rdel" type="button" data-rowdel="${esc(fd.k)}" data-ri="${i}" ${o.rows.length < 2 ? 'disabled' : ''} aria-label="${i + 1}行目を消す">消す</button></div></div>`).join('')}</div>
  ${lists}<div class="rowadds"><button class="rowadd" type="button" data-rowadd="${esc(fd.k)}">${icon('new')}行を足す</button><button class="rowadd copy" type="button" data-rowadd="${esc(fd.k)}" data-rowcopy="1" title="いちばん下の行と同じ中身の行を足します（品名などを少しだけ変えるときに）">${icon('new')}上の行をコピーして足す</button></div>
  <div class="row">${fd.total ? `<label class="chk rownet"><input type="checkbox" data-rnet="${esc(fd.k)}" ${o.net ? 'checked' : ''}><span>${NET_NOTE}</span></label>` : ''}${tot ? `<span class="sp"></span><span class="rowsum">合計（税込）<b class="num">${yen(tot.inc)}</b><span class="sub">税抜 ${yen(tot.ex)}・消費税 ${yen(tot.tax)}</span></span>` : ''}</div>`;
}
// 表の形の欄を、見るための表にする（申請の画面・確かめる画面・印刷）
function rowsView(fd, v) {
  const o = rowsParse(fd, v), rows = rowsFilled(fd, o); if (!rows.length) return '';
  const tot = fd.total ? rowsTotal({ ...o, rows }) : null;
  return `<table class="plain rowsv"><thead><tr>${(fd.cols || []).map(c => `<th>${esc(c.label)}</th>`).join('')}${fd.total ? '<th class="r">金額（税込）</th>' : ''}</tr></thead><tbody>
  ${rows.map(r => `<tr>${(fd.cols || []).map(c => `<td class="${c.kind === 'num' ? 'r num' : ''}">${c.kind === 'rate' ? esc((r[c.k] || '10') + '%') : c.k === 'price' ? `${esc(r[c.k] ?? '')}${o.mode === 'ex' ? '<span class="sub">税抜</span>' : ''}` : esc(r[c.k] ?? '')}</td>`).join('')}${fd.total ? `<td class="r num">${yen(lineAmt(r, o.mode).inc)}</td>` : ''}</tr>`).join('')}
  ${tot ? `<tr class="sum"><td colspan="${(fd.cols || []).length}" class="r">合計（税抜 ${yen(tot.ex)}・消費税 ${yen(tot.tax)}）</td><td class="r num"><b>${yen(tot.inc)}</b></td></tr>` : ''}
  ${fd.total && o.net ? `<tr class="netnote"><td colspan="${(fd.cols || []).length + 1}">☑ ${NET_NOTE}</td></tr>` : ''}</tbody></table>`;
}
const rowsText = (fd, v) => { const o = rowsParse(fd, v); return rowsFilled(fd, o).map(r => (fd.cols || []).map(c => r[c.k]).filter(Boolean).join(' ')).join(' ／ '); };
// 申請の中身の欄を、画面に出す形にする（表の形の欄は表に）
const fieldOf = (t, k) => (t?.fields || []).find(f => f.k === k);
function detailHtml(t, d) {
  const fd = fieldOf(t, d.k);
  if (fd && fd.kind === 'rows') return rowsView(fd, d.value) || '<span class="muted">なし</span>';
  return esc(/^\d{4}-\d{2}-\d{2}$/.test(d.value) ? md(d.value) : d.value);
}
const detailText = (t, d) => { const fd = fieldOf(t, d.k); return fd && fd.kind === 'rows' ? rowsText(fd, d.value) : d.value; };
// 前に書かれた言葉（取引先など）を候補に出す。12/13 あがさん：過去のものを参照するのは自分が出した申請だけ（ほかの人の申請から拾わない）
const myPast = () => S.ringi.filter(r => r.owner_id === S.me.id);
const pastVals = k => [...new Set(myPast().flatMap(r => (r.details || []).filter(d => d.k === k).map(d => d.value)).filter(Boolean))].slice(0, 50);
// 明細の列の、前に書いた値（購入先など。12/7）。古い申請の「取引先」も候補に入れる
const pastRowVals = (fk, ck) => [...new Set(myPast().flatMap(r => (r.details || []).flatMap(d => d.k === fk ? (() => { try { const o = JSON.parse(d.value || ''); return (Array.isArray(o) ? o : o.rows || []).map(x => String(x[ck] ?? '').trim()); } catch (_) { return []; } })() : ck === 'shop' && d.k === 'vendor' ? [d.value] : [])).filter(Boolean))].slice(0, 50);
function fieldInput(fd, val) {
  const id = `fd_${fd.k}`;
  const req = fd.required ? '<span class="req">※必須</span>' : '';
  let input;
  if (fd.kind === 'select') input = `<select id="${id}" data-fd="${esc(fd.k)}">${fd.required && !fd.blank ? '' : `<option value="">${fd.blank ? '（選んでください）' : ''}</option>`}${(fd.options || []).map(o => `<option ${o === val ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else if (fd.kind === 'date') input = `<input id="${id}" data-fd="${esc(fd.k)}" type="date" value="${esc(val || '')}">`;
  else if (fd.kind === 'time') input = `<input id="${id}" data-fd="${esc(fd.k)}" type="time" step="300" value="${esc(val || '')}">`;
  else if (fd.kind === 'dept') input = `<select id="${id}" data-fd="${esc(fd.k)}">${fd.nodef ? `<option value="" ${val ? '' : 'selected'}>選んでください</option>` : ''}${S.depts.filter(d => d.parent_id && !isFacility(d)).map(d => `<option ${d.name === val ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select>`;
  else if (fd.kind === 'textarea') input = `<textarea id="${id}" data-fd="${esc(fd.k)}" rows="2">${esc(val || '')}</textarea>`;
  else if (fd.kind === 'rows') {
    const o = rowsParse(fd, val);
    return `<div class="f wide rowsf" id="fw_${esc(fd.k)}"><span class="fl">${esc(fd.label)}${req}</span><input type="hidden" id="${id}" data-fd="${esc(fd.k)}" value="${esc(rowsFilled(fd, o).length ? JSON.stringify(o) : '')}">
      <div id="re_${esc(fd.k)}">${rowsEditor(fd, o)}</div>${fd.hint ? `<span class="hint">${esc(fd.hint)}</span>` : ''}</div>`;
  }
  else if (fd.staff) input = staffPick(fd.k, val);   // 12/12 立て替えた人：院内メールと同じく、名前を入れて選ぶ（部署・フルネーム・役職が出る）
  else input = `<input id="${id}" data-fd="${esc(fd.k)}" value="${esc(val || '')}" ${fd.suggest ? `list="dl_${esc(fd.k)}" autocomplete="off"` : ''}>${fd.suggest ? `<datalist id="dl_${esc(fd.k)}">${pastVals(fd.k).map(x => `<option value="${esc(x)}">`).join('')}</datalist>` : ''}
    ${(fd.quick || []).length ? `<span class="phr">${fd.quick.map(x => `<button type="button" class="chipbtn" data-quick="${esc(fd.k)}" data-v="${esc(x)}">${esc(x)}</button>`).join('')}</span>` : ''}`;
  const dnote = fd.kind === 'date' ? '<span class="a4only">西暦で入れます（カレンダーから選べます）。</span>' : '';   // 12/12 紙の横の注意書き（パソコンだけ）
  return `<label class="f${fd.kind === 'textarea' ? ' wide' : ''}" id="fw_${esc(fd.k)}"><span class="fl">${esc(fd.label)}${req}</span>${input}${fd.hint || dnote ? `<span class="hint">${dnote}${esc(fd.hint || '')}</span>` : ''}</label>`;
}

// ---- A4の紙の形で書く（12/12 あがさん「入力した時も印刷した時も同じ書式に」）。
//   12/13 あがさん「購入伝票以外もA4・1枚になるように、購入伝票を参考に仮で」：申請の種類はすべて（入りきらない分は縦長でよい）
// パソコン（幅761px以上）では、印刷の申請書（printDoc）と同じ題・印の欄・表の形の上に直接書く。スマホは今までの形のまま（style.css の .a4mode）
const a4Form = t => !!t && !t.report;
// 12/15 あがさん「有給・特休の用紙はA5でいいよ」：紙の届（有給休暇届の用紙）と同じA5の大きさで書く・確かめる・印刷する種類。
//   有給と特休は別の届のまま（あがさん「別にしていいよ」）。欠勤・遅刻・早退・子の看護休暇も同じA5（用紙が届いたらここに足す）
//   12/15 欠勤・遅刻・早退も用紙「欠勤・遅刻・早退 届」に合わせてA5に（届は2つのまま。あがさん「1 OK」）
const A5_CODES = ['leave', 'special', 'absent', 'late'];
const a5Form = t => !!t && A5_CODES.includes(tcode(t));
const a5Lead = t => `<p class="pda5lead">${['absent', 'late'].includes(tcode(t)) ? `${esc(t.name.replace(/届$/, ''))}につき、下記の通りお届けいたします。` : `${esc(t.name)}を下記の通りお届けいたします。`}</p>`;   // 用紙の「〜を下記の通りお届けいたします」
// 用紙のいちばん下の注意書き（欠勤・遅刻・早退 届。12/15 あがさん「とりあえずそれで」＝印刷するだけ。仕組みで止めたり無届けにしたりはしない）
const A5_NOTES = { absent: ['病欠が7日以上、又は他科受診3日以上の時は診断書を所属長へ提出すること。', '届出が勤務計画時に遅れた時は、無届けとなる。'] };
A5_NOTES.late = A5_NOTES.absent;
const a5Notes = t => (A5_NOTES[tcode(t)] ? `<ol class="pda5notes">${A5_NOTES[tcode(t)].map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '');
// 「日数」の行を置く場所（日にち・時刻の欄のすぐ下）と名前。遅刻・早退は「時間」
const A5_DAYS_AFTER = { leave: 'hours', special: 'to', absent: 'tto', late: 'plan_t' };
const a5DaysLabel = t => tcode(t) === 'late' ? '時間' : '日数';
// 12/15 あがさん「1日と入れたら日勤者なら日勤の時間が自動ではいって、あとから訂正できるように」：
//   欠勤の時刻（から・まで）と、遅刻・早退の予定の時刻は、その日の勤務の予定（勤務表）の勤務の種類から入れる。手で直した値は上書きしない
function a5AutoTimes(t, owner) {
  const c = tcode(t); if (!S.planReady || !owner || !['absent', 'late'].includes(c)) return;
  const v = k => ($(`#fd_${k}`)?.value || '').trim();
  const sh = d => /^\d{4}-\d{2}-\d{2}$/.test(d) ? planShift(planOf(owner, d)) : null;
  const hm = x => x ? String(x).slice(0, 5) : '';
  const put = (k, val) => { const el = $(`#fd_${k}`); if (!el) return; if (!el.value || el.value === el.dataset.auto) { el.value = val; el.dataset.auto = val; } };
  if (c === 'absent') { const f = v('from'), to = v('to') || f; put('tfrom', hm(sh(f)?.start_t)); put('tto', hm(sh(to)?.end_t)); }
  else { const s = sh(v('date')); put('plan_t', hm(v('kind') === '早退' ? s?.end_t : s?.start_t)); }
}
// 用紙の「日間／時間 分」：休む日（から・まで）と取り方から自動で数える（有給の残りと同じ数え方）
function a5Days(t, details) {
  const v = k => String(dval({ details }, k) || '').trim();
  if (tcode(t) === 'late') {   // 遅刻：来た時刻 − 予定の始まり、早退：予定の終わり − 帰る時刻
    const a = v('plan_t'), b = v('time'), ok = x => /^\d{1,2}:\d{2}/.test(x), mm = x => +x.split(':')[0] * 60 + +x.split(':')[1].slice(0, 2);
    if (!ok(a) || !ok(b)) return '';
    const m = v('kind') === '早退' ? mm(a) - mm(b) : mm(b) - mm(a); if (m <= 0) return '';
    return [Math.floor(m / 60) ? `${Math.floor(m / 60)}時間` : '', m % 60 ? `${m % 60}分` : ''].filter(Boolean).join(' ');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v('from'))) return '';
  if (tcode(t) === 'leave' && v('how') === '時間単位') {
    const d = leaveDays(details); if (!d) return '';
    const m = Math.round(d * 8 * 60); return `${Math.floor(m / 60)}時間${m % 60 ? ` ${m % 60}分` : ''}`;
  }
  if (tcode(t) === 'leave') { const d = leaveDays(details); return d ? `${dtxt(d)}日間${/半日$/.test(v('how')) ? `（${esc(v('how'))}）` : ''}` : ''; }
  const f = v('from'), to = /^\d{4}-\d{2}-\d{2}$/.test(v('to')) && v('to') >= f ? v('to') : f;
  return `${Math.round((atOf(to, '12:00') - atOf(f, '12:00')) / DAY) + 1}日間`;
}
const a4Total = t => (t.fields || []).some(fd => fd.kind === 'rows' && fd.total);   // 明細の合計が金額になる種類（金額は表示だけ）。ほかの種類は金額の欄に書く
const jaDay = at => new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, year: 'numeric', month: 'long', day: 'numeric' }).format(new Date(at));
// 紙のいちばん上：申請番号・申請日・題名・印の欄（stamps に入れた物）
function a4Top(t, ed, stamps) { return `<div class="printdoc onscreen a4top">${a4TopIn(t, ed, stamps)}</div>`; }
function a4TopIn(t, ed, stamps) {
  const title = docTitle({ type_id: t.id, type_name: t.name });
  return `<div class="pdtop"><div class="pdno">申請番号 ${ed && !S.fixMode ? esc(no(ed)) : '<span class="pdmute">（出すと付きます）</span>'}<br>申請日 ${jaDay(ed && !S.fixMode ? ed.created_at : Date.now())}</div></div>
    <div class="pdtitle ${title.length > 8 ? 'long' : ''}">${title}</div>${a5Form(t) ? a5Lead(t) : ''}${stamps}`;
}
// 印の欄（まだ空）。並びは印刷と同じ：右に申請者、左へ行くほど上の人、いちばん左が決裁
function a4StampTable(live, owner) {
  const last = live[live.length - 1];
  const cell = (l, w) => `<td><div class="ph">${esc(l)}</div><div class="pb"></div><div class="pw">${w}</div></td>`;
  const cells = live.slice().reverse().flatMap(s => { const l = s.label + (s === last && isChairStep(s) ? '（決裁）' : '');
    return s.all ? s.ids.slice().reverse().map(x => cell(l + '（合議）', esc(P(x).name))) : [cell(l, esc(names(s.ids)))]; });
  cells.push(cell('申請者', owner && P(owner) ? esc(P(owner).name) : ''));
  return `<table class="pstamp" style="--cw:${Math.min(24, Math.floor(178 / Math.max(1, cells.length)))}mm"><tr>${cells.join('')}</tr></table>`;
}
// ---- 紙の形の並べ方（12/12 あがさん「横に並べられそうなのは横に」「A4ぴったりに」「開いてある程度見渡せないと意味がない」「左右に注意書き」）
const a4Desk = () => matchMedia('(min-width:761px)').matches;
// 種類の説明は、パソコンでは紙の上の帯へ（スマホは元の場所に戻す）
// 注意書きの見出し：欄の名前だけ（「※必須」「なくても大丈夫」は除く）
const a4Label = row => { const fl = row.querySelector('.fl'); if (!fl) return ''; const c = fl.cloneNode(true); c.querySelectorAll('.req,.opt').forEach(x => x.remove()); return c.textContent.replace(/※.*$/, '').trim(); };
function a4Place() {
  const bar = $('#a4Bar'), th = $('#nfEdit .typehead'), rc = $('#nfReceipt'); if (!bar) return;
  // 12/13 経費の精算の「領収書を撮って読み取る」も、紙の外（上の帯）に置く道具
  if (a4Desk()) { if (th && th.parentElement !== bar) bar.prepend(th); if (rc && rc.parentElement !== bar) bar.appendChild(rc); }
  else { const pt = $('#a4PhType'), ph = $('#a4PhHist'); if (th && pt && th.previousElementSibling !== pt) pt.after(th); if (rc && ph && rc.nextElementSibling !== ph) ph.before(rc); }
}
// 短い欄（選ぶ欄・日付・短い文）は2つずつ横に並べ、1つ余ったら横いっぱいに。最後に、中身が紙1枚（A4）に収まるよう少し縮める
function a4Layout() {
  const paper = $('.a4paper'); if (!paper) return;
  a4Place();
  if (!a4Desk()) { paper.style.removeProperty('--a4z'); return; }
  const form = paper.querySelector(':scope > .form'); if (!form) return;
  const items = [...form.children].flatMap(el => el.id === 'nfFields' ? [...el.children] : [el]);
  const shown = items.filter(el => !el.hidden && el.tagName !== 'I' && el.childElementCount && getComputedStyle(el).display !== 'none')
    .map((el, i) => ({ el, i, o: +getComputedStyle(el).order || 0 })).sort((a, b) => a.o - b.o || a.i - b.i).map(x => x.el);
  const short = el => el.classList.contains('f') && !el.classList.contains('wide') && !el.classList.contains('rowsf') && !el.querySelector('textarea');
  items.forEach(el => el.classList.remove('a4half', 'a4solo', 'a4tt', 'a4tk', 'a4tall', 'a4under'));
  // 12/12 あがさん：区分は件名の行の右端に置く
  const tt = $('#nfTitleWrap'), tk = $('#fw_kubun');
  const pairTK = tt && tk && shown.includes(tt) && shown.includes(tk);
  if (pairTK) { tt.classList.add('a4tt'); tk.classList.add('a4tk'); }
  let run = [];
  const flush = () => { run.forEach(el => el && el.classList.add('a4half')); if (run.length % 2) run[run.length - 1].classList.add('a4solo'); run = []; };
  // 12/12 あがさん「廃棄するの下に表示」：商品区分（左）・古い物の扱い（右）の次の段の右に、古い物の名前・番号（左は商品区分が2段ぶん）
  const under = el => el.id === 'fw_oldname' && run.length >= 2 && run.length % 2 === 0 && run[run.length - 1] && run[run.length - 1].id === 'fw_old' && run[run.length - 2] && run[run.length - 2].id === 'fw_med';
  shown.forEach(el => {
    if (pairTK && el === tk) return;
    if (short(el) && under(el)) { run[run.length - 2].classList.add('a4tall'); el.classList.add('a4under'); run.push(null, el); }
    else if (short(el)) run.push(el); else flush();
  }); flush();
  a4NoteMode();
  a4Fit();
}
// 紙は A4 の縦横（210×297mm）。中身がはみ出すときは、印刷と同じく少し縮めて1枚に収める（縮めすぎるときは紙を伸ばす）
function a4Fit() {
  const paper = $('.a4paper'); if (!paper || !a4Desk()) return;
  const inner = [...paper.children].filter(el => el.matches('.a4head, .form, .a4foot'));
  paper.style.zoom = ''; inner.forEach(el => el.style.zoom = '');
  paper.classList.remove('a4long');
  const cs = getComputedStyle(paper), room = paper.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const used = inner.reduce((a, el) => a + el.getBoundingClientRect().height + parseFloat(getComputedStyle(el).marginTop) + parseFloat(getComputedStyle(el).marginBottom), 0);
  const z = Math.min(1, room / Math.max(1, used));
  if (z < 0.8) paper.classList.add('a4long');   // 品が多いときなど：字が小さくなりすぎないよう、紙を下へ伸ばす（印刷では縮めて1枚）
  else if (z < 1) inner.forEach(el => el.style.zoom = String(Math.floor(z * 1000) / 1000));
  a4Whole();
}
// 「紙全体を見る」：紙1枚が画面にまるごと入る大きさにする。もう一度押すと、もとの大きさで書ける
function a4Whole() {
  const paper = $('.a4paper'); if (!paper) return;
  paper.style.zoom = '';
  if (S.a4Whole && a4Desk()) {
    const z = Math.min(1, (window.innerHeight - 40) / paper.offsetHeight);
    if (z < 1) paper.style.zoom = String(Math.floor(z * 1000) / 1000);
  }
  a4AllNotes();
}
// 12/12 あがさん「注意書きはつねにだしとく」：欄を選ばなくても、説明をいつも出す。
//   紙の横に余白があれば（広い画面）余白に並べる（左の列の欄は左、右の列と横いっぱいの欄は右）。余白がなければ、紙の中の欄の下に小さく出す
const A4_SIDE = 170;
function a4NoteMode() {
  const wrap = $('#nfEdit'), paper = $('.a4paper'); if (!wrap || !paper) return;
  const side = a4Desk() && (wrap.clientWidth - Math.min(paper.offsetWidth, 794)) / 2 >= A4_SIDE;
  wrap.classList.toggle('a4side', side); wrap.classList.toggle('a4inline', a4Desk() && !side);
}
const CIRC_NO = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'.split('');
function a4AllNotes() {
  const wrap = $('#nfEdit'), paper = $('.a4paper'); if (!wrap || !paper) return;
  wrap.querySelectorAll(':scope > .a4sn, :scope > .a4lines').forEach(x => x.remove());
  paper.querySelectorAll('.a4num').forEach(x => x.remove());
  if (!a4Desk() || !wrap.classList.contains('a4side')) return;
  const W = wrap.getBoundingClientRect(), Pp = paper.getBoundingClientRect();
  const rows = [...paper.querySelectorAll('.form > *, #nfFields > *')].filter(el => !el.hidden && el.offsetParent && el.id !== 'nfFilesWrap')
    .map(row => ({ row, h: row.querySelector(':scope > .hint, .rowsf > .hint') })).filter(x => x.h && x.h.textContent.trim())
    .map(x => ({ ...x, r: x.row.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top);
  const gap = 10, last = { l: -1e9, r: -1e9 }, lines = [];
  let no = 0;
  rows.forEach(({ row, h, r }) => {
    const half = (row.classList.contains('a4half') && !row.classList.contains('a4solo')) || row.classList.contains('a4tt') || row.classList.contains('a4tk');
    // 左の列の欄は左、右の列の欄は右。横いっぱいの欄は、注意書きを欄の高さに近く置ける側（線が短くなる側）
    const sideL = half ? r.left - Pp.left < Pp.width / 2 - 20 : Math.max(r.top - W.top, last.l + 6) < Math.max(r.top - W.top, last.r + 6);
    const room = sideL ? Pp.left - W.left : W.right - Pp.right, w = Math.min(260, room - gap * 2); if (w < 120) return;
    const n = document.createElement('div');
    n.className = 'a4sn ' + (sideL ? 'side-l' : 'side-r'); n.dataset.for = row.id || '';
    // 12/12 あがさん「どれがどれの注意書きか、矢印などでパッと分かるように」：番号を欄の名前と注意書きの両方に付け、注意書きから欄まで線と矢印でつなぐ
    const num = CIRC_NO[no++] || String(no);
    n.innerHTML = `<b><span class="a4snno">${num}</span>${esc(a4Label(row))}</b>${h.innerHTML}`;
    n.style.width = w + 'px'; wrap.appendChild(n);
    const k = sideL ? 'l' : 'r', top = Math.max(r.top - W.top, last[k] + 6);
    const nl = sideL ? Pp.left - W.left - gap - w : Pp.right - W.left + gap;
    n.style.top = top + 'px'; n.style.left = nl + 'px';
    last[k] = top + n.offsetHeight;
    const ry = Math.min(r.bottom - W.top - 8, r.top - W.top + Math.min(r.height / 2, 18));
    const F = (paper.querySelector(':scope > .form') || paper).getBoundingClientRect();   // 線は表の外の線（紙の中の表の左右のふち）まで
    lines.push({ id: row.id || '', num, x1: sideL ? nl + w : nl, y1: top + 10, x2: sideL ? F.left - W.left : F.right - W.left, y2: ry, sideL });
  });
  if (lines.length) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'a4lines'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', wrap.scrollWidth); svg.setAttribute('height', wrap.scrollHeight);
    svg.innerHTML = '<defs><marker id="a4arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#c08a00"/></marker><marker id="a4arrOn" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#0017c1"/></marker></defs>'
      + lines.map(l => { const d = l.sideL ? -1 : 1, cx = l.x2 + d * 13, mx = l.x2 + d * 24;   // 線の先、表のすぐ外に注意書きと同じ番号の丸
        return `<g data-for="${esc(l.id)}"><polyline points="${l.x1},${l.y1} ${mx},${l.y2} ${l.x2 + d},${l.y2}" fill="none"/><circle cx="${cx}" cy="${l.y2}" r="8"/><text x="${cx}" y="${l.y2}">${esc(l.num)}</text></g>`; }).join('');
    wrap.appendChild(svg);
  }
}
// 紙の横の注意書き：選んだ欄の説明を、左の列の欄なら左の余白、右の列や横いっぱいの欄なら右の余白に出す。余白がないときは欄のすぐ下に
function a4Note(el) {
  const box = $('#a4Note'), paper = $('.a4paper'), wrap = $('#nfEdit'); if (!box || !paper || !a4Desk()) return;
  if (wrap.classList.contains('a4side') || wrap.classList.contains('a4inline')) {   // 注意書きはいつも出ているので、選んだ欄の分を目立たせるだけ
    box.hidden = true; const row = el && el.closest('.a4paper .form > *, #nfFields > *');
    wrap.querySelectorAll(':scope > .a4sn, :scope > .a4lines g').forEach(n => n.classList.toggle('on', !!row && !!row.id && n.dataset.for === row.id));
    return;
  }
  const row = el && el.closest('.a4paper .form > *, #nfFields > *');
  const h = row && row.querySelector(':scope > .hint, .rowsf > .hint');
  if (!row || !h || !h.textContent.trim()) { box.hidden = true; return; }
  box.innerHTML = `<b>${esc(a4Label(row))}</b>${h.innerHTML}`;
  box.hidden = false;
  const W = wrap.getBoundingClientRect(), Pp = paper.getBoundingClientRect(), Rr = row.getBoundingClientRect();
  const left = Pp.left - W.left, right = W.right - Pp.right, gap = 12;
  const onLeft = row.classList.contains('a4half') && !row.classList.contains('a4solo') && Rr.left - Pp.left < Pp.width / 2 - 20;
  box.className = 'a4notebox';
  if ((onLeft ? left : right) >= 150) {
    const w = Math.min(280, (onLeft ? left : right) - gap * 2);
    box.style.width = w + 'px'; box.style.top = (Rr.top - W.top) + 'px';
    box.style.left = (onLeft ? Pp.left - W.left - gap - w : Pp.right - W.left + gap) + 'px';
    box.classList.add(onLeft ? 'side-l' : 'side-r');
  } else {
    const inp = row.querySelector('input:not([type=hidden]),select,textarea') || row; const I = inp.getBoundingClientRect();
    box.style.width = Math.min(360, Rr.right - I.left) + 'px'; box.style.top = (Rr.bottom - W.top + 4) + 'px'; box.style.left = (I.left - W.left) + 'px';
    box.classList.add('below');
  }
}
document.addEventListener('focusin', e => { if (e.target.closest && e.target.closest('.a4paper')) a4Note(e.target); });
document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!(a && a.closest && a.closest('.a4paper'))) { const b = $('#a4Note'); if (b) b.hidden = true; } }, 120));
window.addEventListener('resize', () => requestAnimationFrame(() => { if ($('.a4paper')) { a4Layout(); const b = $('#a4Note'); if (b) b.hidden = true; } }));

const stepBar = n => `<ol class="stepbar">${['種類', '内容', '確かめて出す'].map((l, i) => `<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''}"><i></i><span>${l}</span></li>`).join('')}</ol>`;

// 申請する：種類 → 内容 → 確かめて出す
VIEWS.new = function () {
  const ed = S.edit ? R(S.edit) : null;
  const fx = !!(ed && S.fixMode);
  const types = S.types.filter(t => (t.in_use && typeOn(t)) || (ed && t.id === ed.type_id));
  if (!types.length) return `<section class="panel"><p>いま使える種類がありません。全体の管理者に「種類と回る順番」で「使う」にしてもらってください。</p></section>`;
  if (!ed && (S.step === 1 || !S.newType || !T(S.newType))) return typeStep(types);
  const t = T(ed ? ed.type_id : S.newType);
  const vals = {};
  if (ed) (ed.details || []).forEach(d => vals[d.k] = d.value);
  const pf = !ed && S.prefill && S.prefill.type === t.id ? S.prefill : null;
  if (pf) Object.assign(vals, pf.vals);
  (t.fields || []).filter(fd => fd.kind === 'dept' && !fd.nodef && !vals[fd.k]).forEach(fd => vals[fd.k] = P(S.me.id).dept);
  // 設置場所は、一覧に自分の部署があればそれを最初に選んでおく
  (t.fields || []).filter(fd => fd.k === 'place' && !vals[fd.k] && (fd.options || []).includes(P(S.me.id).dept)).forEach(fd => vals[fd.k] = P(S.me.id).dept);
  const a5k = a4Form(t) && a5Form(t) ? A5_DAYS_AFTER[tcode(t)] : null;   // 12/15 A5の届：日にち・時刻の欄のすぐ下に「日数」（自動）
  const daysRow = `<div class="f a4only" id="a5DaysRow"><span class="fl">${a5DaysLabel(t)}</span><div id="a5Days"></div></div>`;
  const fieldsHtml = `<div class="wide form" id="nfFields">${(t.fields || []).filter(fd => !fd.off || vals[fd.k]).map(fd => fieldInput(fd, vals[fd.k]) + (fd.k === a5k ? daysRow : '')).join('')}${a5k && !(t.fields || []).some(fd => fd.k === a5k) ? daysRow : ''}</div>`;   // 使わない欄（12/13）は、前から中身が入っているときだけ出す
  const amountHtml = `<label class="f" id="nfAmountWrap"><span class="fl">金額（円・税込）</span><input id="nfAmount" inputmode="numeric" value="${ed && ed.amount != null ? ed.amount : pf && pf.amount != null ? pf.amount : ''}" placeholder="例：98000"><span class="hint">消費税を含めた金額（税込）で入れてください。金額の境目も税込で決まります。お金がかからない場合は空のままで大丈夫です。</span></label>`;
  const titleHtml = `<label class="f wide" id="nfTitleWrap"><span class="fl">件名<span class="req">※必須</span></span><input id="nfTitle" value="${esc(ed ? ed.title : pf && pf.title ? pf.title : '')}" placeholder="${tcode(t) === 'buy' ? '例：車いすの購入' : t.title_first ? '例：院内接遇研修の開催' : '例：鉛筆の購入'}">${(t.fields || []).some(fd => fd.kind === 'rows' && fd.total) ? '<span class="hint">明細の1行目の品名から自動で入ります（2品目からは「ほか〇品」）。書き直すこともできます。</span>' : ''}</label>
    <div class="wide" id="nfSimilar"></div>`;
  const slotFd = slotField(t);
  // 12/12 あがさん：パソコンでは、印刷のA4（申請書）と同じ形の紙の上に直接書く。スマホは今までの形（画面の幅で切り替え・CSS の .a4mode）
  const a4 = a4Form(t), a5 = a4 && a5Form(t);
  return `
  ${pageHead(fx ? '決裁のあとに訂正する' : ed ? '直して出し直す' : esc(t.name), fx ? '直したいところだけ変えて、訂正の理由を書いてください。元の申請は「訂正前」として残ります。' : ed ? '直した内容で出し直すと、最初の段から回り直します。' : '入力し終わったら「確かめる画面へ進む」を押してください。まだ出されません。')}
  ${stepBar(2)}
  ${S.draftId && pf ? guide(`<b>下書きの続きです。</b>入力し終わったら「確かめる画面へ進む」を押してください。出すと、この下書きは消えます。添付書類は下書きに残らないので、付け直してください。`) : ''}
  ${fx ? guide(`<b>${no(ed)}「${esc(ed.title)}」を訂正します。</b>訂正は、どんな訂正でも<b>同じ順番でもう一度決裁</b>します。番号は同じ番号の枝番（1回目の訂正が「-2」）になります。決裁されるまでは、今の形が有効です。`) : ''}
  <form id="nf" novalidate>
  <input type="hidden" id="nfType" value="${t.id}">
  <div id="nfEdit" class="formcols${a4 ? ' a4mode' : ''}${a5 ? ' a5' : ''}">
   ${a4 ? `<div class="a4bar a4only" id="a4Bar"><div class="a4tools"><span class="sub">注意書きは紙の横（狭い画面では欄の下）に出ます。</span><span class="sp"></span>
     <button type="button" class="btn sm" data-a="a4Zoom" aria-pressed="${S.a4Whole ? 'true' : 'false'}">${icon('eye')}<span>${S.a4Whole ? '大きくして書く' : '紙全体を見る'}</span></button>${ed ? '' : `<button type="button" class="btn sm a4chg" data-a="chgType">${icon('doc')}<span>申請書を変更する</span></button>`}</div></div>` : ''}
   <section class="panel${a4 ? ' a4paper' : ''}${a5 ? ' a5' : ''}">
    ${a4 ? `<div class="a4only a4head">${a4Top(t, ed, '')}<div id="a4Warn"></div></div><i id="a4PhType" hidden></i>` : ''}
    <div class="typehead">${icon(GRP_ICON[t.grp] || 'doc')}<div><b>${esc(t.name)}</b><span class="sub" id="nfDesc"></span></div>${ed ? '' : '<button class="btn text sm" type="button" data-a="chgType">種類を変える</button>'}</div>
    <div class="form">
    ${fx ? `<label class="f wide fixreason"><span class="fl">訂正の理由<span class="req">※必須</span></span><textarea id="nfFixReason" rows="2" maxlength="500" placeholder="例：休む日を 12/8 と入れてしまいました。本当は 12/9 です">${esc(S.fixReason || '')}</textarea><span class="hint">何をどうまちがえたかを書いてください。回る先の人と、あとで見る人に出ます。</span></label>
      <div class="wide" id="nfFixKind"></div>` : ''}
    ${!ed && canProxy() ? `<label class="f wide" id="nfProxyWrap"><span class="fl">代わりに申請する相手</span><select id="nfProxy"><option value="">（自分の分として出す）</option>${proxyTargets().map(s => `<option value="${s.id}">${esc(s.staff_no)}　${esc(s.name)}（${esc(s.dept)}）</option>`).join('')}</select><span class="hint">本人が出せないときだけ選びます。</span></label>` : ''}
    ${a4 ? `<div class="f a4only" id="a4WhoRow"><span class="fl">申請者</span><div id="a4Who"></div></div>
      ${t.use_amount && a4Total(t) ? '<div class="f a4only" id="a4AmtRow"><span class="fl">金額（税込）</span><div><b class="num" id="a4Amt"></b><span class="sub" id="a4AmtSub"></span></div></div>' : ''}` : ''}
    <div class="wide" id="nfLeave"></div>
    ${tcode(t) === 'seisan' && !ed && S.boardReady ? `<div class="wide" id="nfReceipt">${receiptBox()}</div>` : ''}${a4 ? '<i id="a4PhHist" hidden></i>' : ''}
    ${t.title_first ? titleHtml + amountHtml + fieldsHtml : fieldsHtml + amountHtml + titleHtml}
    <label class="f wide" id="nfBodyWrap"><span class="fl" id="nfBodyLabel">内容</span><textarea id="nfBody" rows="4">${esc(ed ? ed.body : pf ? pf.body : '')}</textarea></label>
    ${S.flowReady && !ed && t.report ? `<label class="f"><span class="fl">理事会の日</span><input id="nfDue" type="date" min="${todayYmd()}" value="" required><span class="hint">この日までに見てもらいます。2日前から、まだ見ていない人にお知らせが届きます。</span></label>
      <div class="f wide"><span class="fl">数字のまとめ<span class="opt">なくても大丈夫</span></span><label class="chk"><input type="checkbox" id="nfSum" ${S.repNums ? 'checked' : ''}><span>勤怠と稟議の数字のまとめ（1枚）を付ける：時間外の多い部署・今月の購入の合計</span></label><div id="nfSumBox">${S.repNums ? repSumHtml(S.repNums) : ''}</div></div>`
    : S.flowReady && !ed && !(t.fields || []).some(f => f.k === 'urgent') ? `<label class="f"><span class="fl">決裁の期限<span class="opt">なくても大丈夫</span></span><input id="nfDue" type="date" min="${todayYmd()}" value="${esc(pf && pf.due && pf.due >= todayYmd() ? pf.due : '')}"><span class="hint">この日までに決めてほしいとき。2日前から回る先の人にお知らせが届きます。</span></label>` : ''}
    <div class="f wide" id="nfFilesWrap"><span class="fl">添付書類<span class="opt">なくても大丈夫</span></span>
      ${ed && filesOf(ed.id).length ? `<p class="hint" style="margin:0 0 6px">今の添付：${filesOf(ed.id).map(f => esc(fileLabel(f))).join('、')}${fx ? '（元の申請に残ります。訂正の画面からも見られます。足したい書類だけ付けてください）' : '（付けた書類は外せません。足したい書類だけ付けてください）'}</p>` : ''}
      ${!S.filesReady ? '<p class="hint" style="margin:0">添付書類は、まだ準備中です（Supabase への貼り直しが終わると使えます）。</p>' : ''}
      ${slotFd ? `<div id="nfSlots" class="aslots"></div>` : `<label class="filebtn" ${S.filesReady ? '' : 'hidden'}>${icon('clip')}<span>書類・写真を付ける</span><input type="file" id="nfFiles" multiple accept="${ACCEPT}"></label>`}
      <span class="hint">${slotFd ? `上の「${esc(slotFd.label)}」で選んだ数だけ、付ける欄が出ます。` : ''}${FILE_RULE}。提出したあとは、付けた書類を外したり差し替えたりできません。</span>
      ${fieldOf(t, 'cert') ? '<p class="hint certnote" id="nfCertNote" hidden><b>診断書はPDFで付けられます</b>（写真でも大丈夫です）。</p>' : ''}
      <ul class="filelist" id="nfPick"></ul><div class="peek" id="peekPick" hidden></div></div>
    </div>
    ${a4 ? `<div class="a4only a4foot printdoc onscreen"><div id="a4Stamps"></div>${a5 ? a5Notes(t) : ''}</div>` : ''}
   </section>
   <aside class="panel routebox"><h2>この順番で回ります</h2><div id="nfProxyNote"></div><div class="route" id="nfRoute"></div><p class="hint" id="nfRouteNote"></p></aside>
   ${a4 ? '<div id="a4Note" class="a4notebox" hidden></div>' : ''}
  </div>
  <div id="nfConfirm" hidden></div>
  ${!ed && S.draftReady ? '<p class="nfauto" id="nfAuto" hidden></p>' : ''}
  <div class="actbar" id="nfActEdit">${ed ? `<button class="btn" type="button" data-open="${ed.id}">やめる</button>` : `<button class="btn" type="button" data-a="chgType">${icon('back')}種類を選び直す</button>`}<span class="sp"></span>${!ed && S.draftReady ? `<button class="btn" type="button" data-a="saveDraft">${icon('doc')}下書きに残す</button>` : ''}<button class="btn primary" type="button" data-a="toConfirm">確かめる画面へ進む${icon('chevr')}</button></div>
  <div class="actbar" id="nfActConfirm" hidden><button class="btn" type="button" data-a="backToEdit">${icon('back')}戻って直す</button><span class="sp"></span><button class="btn primary" type="submit">${icon('send')}${fx ? 'この内容で訂正を出す' : ed ? 'この内容で出し直す' : 'この内容で申請する'}</button></div>
  </form>`;
};
function typeStep(types) {
  const gOf = x => x.grp || 'その他';
  const groups = [...new Set([...GRP_ORDER, ...types.map(gOf)])].filter(g => types.some(x => gOf(x) === g));
  // よく使う：自分が出したことの多い種類（足りない分はよく出る種類で埋める）
  const cnt = {}; S.ringi.filter(isMine).forEach(r => cnt[r.type_id] = (cnt[r.type_id] || 0) + 1);
  const dflt = ['leave', 'ot', 'buy', 'ringi'];
  const rank = x => (cnt[x.id] || 0) * 100 + (dflt.includes(tcode(x)) ? 10 - dflt.indexOf(tcode(x)) : 0);
  const fav = types.filter(x => rank(x) > 0).sort((a, b) => rank(b) - rank(a)).slice(0, 4);
  const gid = g => 'tg' + GRP_ORDER.concat(groups).indexOf(g);
  return `${pageHead('新しく申請する', '出したい申請の種類を選んでください。すべての種類がこの画面に並んでいます。')}
  ${stepBar(1)}
  ${draftsPanel()}
  ${fav.length ? `<section class="tfav"><h2 class="tfh">${icon('star')}よく使う</h2><ul class="favlist">${fav.map(x => `<li><button type="button" class="typeitem" data-type="${x.id}" title="${esc(x.description || '')}"><span class="x"><b>${esc(x.name)}</b><span>${esc((x.description || '').split('。')[0])}</span></span>${icon('chevr')}</button></li>`).join('')}</ul></section>` : ''}
  <nav class="tjump" aria-label="申請の区分">${groups.map(g => `<a href="#${gid(g)}" data-jump="${gid(g)}">${icon(GRP_ICON[g] || 'doc')}${esc(g)}<i>${types.filter(x => gOf(x) === g).length}</i></a>`).join('')}</nav>
  <div class="typerows">${groups.map(g => `<section class="tgroup" id="${gid(g)}"><h2 class="tgh">${icon(GRP_ICON[g] || 'doc')}${esc(g)}</h2>
    <ul class="tsmall">${types.filter(x => gOf(x) === g).map(x => `<li><button type="button" class="tbtn" data-type="${x.id}" title="${esc(x.description || '')}">${esc(x.name)}</button></li>`
      // 12/13 あがさん：所属長は「申請する」から部下の時間外をまとめて出せる
      + (tcode(x) === 'ot' && otbCan() ? `<li><button type="button" class="tbtn tbulk" data-a="otbOpenNew" title="部下の時間外を、人ごと・日ごとにまとめて出します">時間外勤務（部下の分をまとめて）</button></li>` : '')).join('')}</ul></section>`).join('')}</div>`;
}
// 確かめる画面（出す前に、入れた内容と回る順番をまとめて見せる）
// 訂正のとき：「これがこう変わります」を見せて、ふつうの順番でもう一度決裁（12/5）
function fixRoute(t, amount, owner, filer, details) {
  const ed = S.edit ? R(S.edit) : null;
  if (!(ed && S.fixMode)) return previewRoute(t.id, amount, owner, filer, details, ed ? ed.id : null);
  const k = fixKindOf(ed, $('#nfTitle')?.value.trim() || '', $('#nfBody')?.value.trim() || '', amount, details);
  const box = $('#nfFixKind');
  if (box) box.innerHTML = k === 'same' ? `<div class="infobox">${icon('info')}<div><b>まだ直したところがありません</b><span class="sub">直したい項目を変えてください。</span></div></div>`
    : `<div class="infobox">${icon('edit')}<div><b>これがこう変わります</b><span class="sub">訂正は、最初の申請と同じ順番で、もう一度決裁をもらいます。決裁されるまでは、訂正前の形が有効です。</span>${diffTable(fixDiff(ed, { title: $('#nfTitle')?.value.trim() || '', body: $('#nfBody')?.value.trim() || '', amount, details }))}</div></div>`;
  return previewRoute(t.id, amount, owner, filer, details, ed.id);
}
// 12/12 あがさん「印刷したあとは、入力したのと全く同じに」：A4の書式の種類は、印刷・保管・確かめる画面も書く画面と同じ表（2つずつ横に並べる・区分は件名の右・古い物の名前は廃棄するの下）
function a4FieldOnD(t, fd, details, amount, depth = 0) {
  if (fd && fd.off) return !!String(dval({ details }, fd.k) || '').trim();   // 使わない欄（12/13）は、中身が入っているときだけ
  if (!fd || !fd.show) return true;
  if (fd.show.proxy) return !!String(dval({ details }, fd.k) || '').trim();   // 12/15 代わりに出したときの欄（連絡を受けた日時など）は、中身があるときだけ
  if (fd.show.amt_min != null && !((amount || 0) >= fd.show.amt_min)) return false;
  if (fd.show.k) {
    if (!(fd.show.in || []).includes(String(dval({ details }, fd.show.k) || '').trim())) return false;
    const up = fieldOf(t, fd.show.k); if (up && depth < 5 && !a4FieldOnD(t, up, details, amount, depth + 1)) return false;
  }
  return true;
}
function a4GridHtml(t, o) {
  const details = o.details || [], val = k => details.find(d => d.k === k);
  const cells = [];   // { label, html, kind: 'short' | 'full' | 'rows', id }
  (o.before || []).forEach(([k, v]) => cells.push({ label: k, html: v, kind: 'full' }));
  const bd = val('buydept'), bdf = fieldOf(t, 'buydept');
  cells.push({ label: '申請者', html: o.who, kind: 'short', id: 'who' });
  if (bdf && a4FieldOnD(t, bdf, details, o.amount)) cells.push({ label: esc(bd ? bd.label : bdf.label), html: bd ? detailHtml(t, bd) : '', kind: 'short', id: 'buydept' });
  const kb = val('kubun'), kbf = fieldOf(t, 'kubun');
  cells.push({ label: '件名', html: o.title, kind: 'tt', id: 'title' });
  if (kbf) cells.push({ label: esc(kbf.label), html: kb ? esc(kb.value) : '', kind: 'tk', id: 'kubun' });
  if (t.use_amount) cells.push({ label: '金額（税込）', html: o.amountHtml, kind: 'full' });
  const late = ['contract', 'att_n'];
  const fcell = fd => { const d = val(fd.k); return { label: esc(d ? d.label : fd.label), html: d ? detailHtml(t, d) : '', kind: fd.kind === 'rows' ? 'rows' : fd.kind === 'textarea' ? 'full' : 'short', id: fd.k }; };
  const use = fd => a4FieldOnD(t, fd, details, o.amount) && (!fd.off || val(fd.k));   // 使わない欄（12/13）は、中身が入っているときだけ
  const a5k = a5Form(t) ? A5_DAYS_AFTER[tcode(t)] : null, daysCell = () => ({ label: a5DaysLabel(t), html: a5Days(t, details), kind: 'short', id: 'days' });   // 12/15 A5の届：用紙の「日間／時間 分」
  (t.fields || []).filter(fd => !['kubun', 'buydept', ...late].includes(fd.k) && use(fd)).forEach(fd => { cells.push(fcell(fd)); if (fd.k === a5k) cells.push(daysCell()); });
  if (a5k && !cells.some(c => c.id === 'days')) cells.push(daysCell());
  // 欄の形にない中身（領収書の読み取りの記録・前の版の欄など）も落とさずに出す
  details.filter(d => d.k !== 'summary' && !fieldOf(t, d.k) && d.value).forEach(d => cells.push({ label: esc(d.label), html: detailHtml(t, d), kind: 'full', id: d.k }));
  (o.mid || []).forEach(([k, v]) => cells.push({ label: k, html: v, kind: 'full' }));
  cells.push({ label: esc(t.body_label || '内容'), html: o.body, kind: 'full', id: 'body' });
  (t.fields || []).filter(fd => late.includes(fd.k) && use(fd)).forEach(fd => cells.push(fcell(fd)));
  cells.push({ label: '添付書類', html: o.files, kind: 'full', id: 'files' });
  (o.after || []).forEach(([k, v]) => cells.push({ label: k, html: v, kind: 'full' }));
  // 書く画面（a4Layout）と同じ並べ方：短い欄は2つずつ、余った1つは横いっぱい
  let run = [];
  const flush = () => { run.forEach(c => c && (c.cls = (c.cls || '') + ' h')); if (run.length % 2) run[run.length - 1].cls += ' solo'; run = []; };
  cells.forEach(c => {
    if (c.kind === 'tt' || c.kind === 'tk') { flush(); c.cls = c.kind; return; }
    if (c.kind !== 'short') { flush(); c.cls = c.kind === 'rows' ? 'rows' : ''; return; }
    const n = run.length;
    if (c.id === 'oldname' && n >= 2 && n % 2 === 0 && run[n - 1] && run[n - 1].id === 'old' && run[n - 2] && run[n - 2].id === 'med') { run[n - 2].cls = (run[n - 2].cls || '') + ' tall'; c.cls = 'under'; run.push(null, c); return; }
    run.push(c);
  }); flush();
  if (!cells.some(c => c.kind === 'tk')) cells.forEach(c => { if (c.kind === 'tt') c.cls = ''; });
  return `<div class="a4pg pkv">${cells.map(c => `<div class="pc ${(c.cls || '').trim()}"${c.id ? ` data-k="${esc(c.id)}"` : ''}><div class="pl">${c.label}</div><div class="pv">${c.html || ''}</div></div>`).join('')}</div>`;
}
// 12/12 あがさん「申請者の方を上に…どこの部課って分かって次が件名」：A4の書式の種類は 申請者→設置部署→件名 の順（書く画面・確かめる画面・印刷・保管で同じ）
function a4Order(kv, t) {
  if (!a4Form(t)) return kv;
  const top = ['申請者', '設置部署', '購入部署'].flatMap(k => kv.filter(([x]) => x === k));
  const rest = kv.filter(r => !top.includes(r));
  const at = rest.findIndex(([x]) => x === '件名');
  return at < 0 ? top.concat(rest) : rest.slice(0, at).concat(top, rest.slice(at));
}
// 確かめる画面（パソコン・A4の種類）：印刷・保管される申請書と同じ紙の形で見せる。並びは printDoc と同じ
function a4Confirm({ ed, t, amount, owner, filer, details, pr, extra, self }) {
  const ow = P(owner) || {}, kb = dval({ details }, 'kubun');
  const kv = [
    ...extra.filter(([k]) => /^(訂正の理由|直したところ)/.test(k)),
    ['件名', `<b>${esc($('#nfTitle').value.trim())}</b>`],
    ['種類', esc(t.name) + (kb ? `（区分：<b>${esc(kb)}</b>）` : '')],
    ['申請者', `${esc(ow.name || '')}（${esc(ow.dept || '')}・${esc(titleOf(ow) || '')}）${owner !== filer ? `　${esc(P(filer).name)}が代わりに申請` : ''}`],
    ...(t.use_amount ? [['金額（税込）', amount != null ? `<b>${yen(amount)}</b>` : 'なし']] : []),
    ...details.filter(d => d.k !== 'summary' && d.k !== 'kubun' && !['contract', 'att_n'].includes(d.k)).map(d => [esc(d.label), detailHtml(t, d)]),
    [esc(t.body_label || '内容'), `<span class="pre">${esc($('#nfBody').value.trim())}</span>`],
    ...['contract', 'att_n'].flatMap(k => details.filter(d => d.k === k)).map(d => [esc(d.label), detailHtml(t, d)]),   // 12/12 契約書・見積もりの数は添付書類のすぐ上
    ['添付書類', S.pick.length ? S.pick.map(f => esc(fileLabel(f))).join('、') : (ed && filesOf(ed.id).length ? filesOf(ed.id).map(f => esc(fileLabel(f))).join('、') : 'なし')],
    ...extra.filter(([k]) => !/^(訂正の理由|直したところ)/.test(k)),
  ];
  const live = pr, last = live[live.length - 1];
  return `<div class="a4only a4conf">
    <p class="a4note">${icon('print')}${ed && S.fixMode ? '<b>この内容で訂正を出します。</b>' : ''}この形のまま${a5Form(t) ? '（A5の紙）' : ''}、印刷・PDF・書類の保管に残ります。${last ? `印は右から順に押され、いちばん左の<b>${esc(last.label)}</b>（${esc(names(last.ids))}）が決裁します。` : self ? '<b>所属長本人の申請なので、承認なしでそのまま通ります。</b>' : '回る段がないため、出すとそのまま決裁になります。'}</p>
    <div class="a4wrap"><div class="a4${a5Form(t) ? ' a5' : ''}"><div class="printdoc onscreen a4cdoc a4low${a5Form(t) ? ' a5' : ''}">${a4TopIn(t, ed, '')}
      ${a4GridHtml(t, { details, amount, before: kv.slice(0, kv.findIndex(([k]) => k === '件名')),
        who: kv.find(([k]) => k === '申請者')[1], title: kv.find(([k]) => k === '件名')[1], amountHtml: amount != null ? `<b>${yen(amount)}</b>` : 'なし',
        body: kv.find(([k]) => k === esc(t.body_label || '内容'))[1], files: kv.find(([k]) => k === '添付書類')[1],
        after: extra.filter(([k]) => !/^(訂正の理由|直したところ)/.test(k)) })}${a4StampTable(live, owner)}${a5Form(t) ? a5Notes(t) : ''}</div></div></div></div>`;
}
function confirmHtml() {
  const { ed, t, amount, owner, filer, details } = formState();
  const pr0 = fixRoute(t, amount, owner, filer, details), pr = (pr0 || []).filter(s => s.on && s.ids.length);
  const rowsKv = [
    ['種類', esc(t.name)],
    ['申請者', `${esc(P(owner).name)}（${esc(P(owner).dept)}）${owner !== filer ? `<span class="sub">${esc(P(filer).name)}が代わりに申請</span>` : ''}`],
    ...details.filter(d => d.k !== 'summary').map(d => [esc(d.label), detailHtml(t, d)]),
    ...(details.some(d => d.k === 'summary') ? [['数字のまとめ', '付ける（1枚）']] : []),
    ...(t.use_amount ? [['金額（税込）', amount != null ? `<b class="num">${yen(amount)}</b>` : '<span class="muted">なし</span>']] : []),
    ['件名', `<b>${esc($('#nfTitle').value.trim())}</b>`],
    ...($('#nfBody').value.trim() ? [[esc(t.body_label || '内容'), `<span class="pre">${esc($('#nfBody').value.trim())}</span>`]] : []),
    ...($('#nfDue')?.value ? [[t.report ? '理事会の日' : '決裁の期限', `<span class="num">${md($('#nfDue').value)}</span>`]] : []),
    ['添付書類', S.pick.length ? S.pick.map(f => esc(fileLabel(f))).join('<br>') : (ed && filesOf(ed.id).length ? filesOf(ed.id).map(f => esc(fileLabel(f))).join('<br>') : '<span class="muted">なし</span>')],
  ];
  if (S.extraReady && tcode(t) === 'leave') { const ls = leaveStat(owner, ed ? ed.id : null); const need = leaveDays(details);
    if (ls) rowsKv.push(['有給の残り', `<span class="num">${dtxt(ls.after)}日 → 出したあと <b>${dtxt(ls.after - need)}日</b></span>${ls.wait ? '<span class="sub">申請中の分も引いた日数</span>' : ''}`]); }
  if (ed && S.fixMode) {
    rowsKv.unshift(['訂正の理由', `<span class="pre">${esc(($('#nfFixReason')?.value || '').trim())}</span>`]);
    rowsKv.splice(1, 0, ['直したところ', diffTable(fixDiff(ed, { title: $('#nfTitle').value.trim(), body: $('#nfBody').value.trim(), amount, details }))]);
  }
  const a4 = a4Form(t) ? a4Confirm({ ed, t, amount, owner, filer, details, pr, self: routeSelfPass(pr0), extra: rowsKv.filter(([k]) => /^(訂正の理由|直したところ|有給の残り)/.test(k)) }) : '';
  return `${a4}<div class="formcols${a4 ? ' noa4' : ''}"><section class="panel flush"><div class="panel-h"><h2>${ed && S.fixMode ? 'この内容で訂正を出します' : 'この内容で出します'}</h2></div>
    <table class="kvt">${rowsKv.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table></section>
    <aside class="panel routebox"><h2>この順番で回ります</h2>${pr.length ? `<ol class="vflow">${pr.map((s, i) => `<li class="${i === pr.length - 1 && isChairStep(s) ? 'kes' : ''}"><span class="vd">${i === pr.length - 1 && isChairStep(s) ? '決' : ''}</span><div><span class="sub">${esc(s.label)}${i === pr.length - 1 && isChairStep(s) ? '（決裁）' : ''}${s.all ? '（全員が確認）' : ''}</span><b>${esc(names(s.ids))}</b></div></li>`).join('')}</ol>
    <p class="hint">上から順に回り、最後の${esc(pr[pr.length - 1].label)}が${finWord(pr[pr.length - 1])}します。出すと、最初の段の人にお知らせが届きます。</p>` : routeSelfPass(pr0) ? '<p class="hint"><b>所属長本人の申請なので、承認なしでそのまま通ります。</b>出すと、承認を待たずに「決裁済み」になります。</p>' : t.report ? `<p class="hint">決裁はありません。出すと、${esc(sanNames(S.posts.filter(p => (t.circ_posts || []).includes(p.id) && p.holder_id && p.holder_id !== owner).map(p => p.holder_id)))}に回覧し、「見た」とひとことをもらいます。見られるのは、出した人・見てもらう人・全体の管理者・事務局長だけです。</p>` : '<p class="hint">回る段がないため、出すとそのまま決裁になります。</p>'}</aside></div>`;
}

// ---- 添付書類
const BUCKET = 'ringi-files';
const MAX_FILE = 10 * 1024 * 1024, MAX_FILES = 10;
const EXT = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', heic: 'image/heic', webp: 'image/webp',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword' };
const ACCEPT = Object.keys(EXT).map(e => '.' + e).join(',') + ',image/*';
const FILE_RULE = 'PDF・写真・Excel・Word、1つ10MBまで、10個まで';
const canPeek = name => /\.(pdf|jpe?g|png|webp|xlsx|docx)$/i.test(name || '');
const kb = n => n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB';
function fileKind(f) {
  let ext = ((f.name || '').split('.').pop() || '').toLowerCase();
  if (!EXT[ext]) ext = Object.keys(EXT).find(k => EXT[k] === f.type) || '';
  return ext ? { ext: ext === 'jpeg' ? 'jpg' : ext, mime: EXT[ext] } : null;
}
// 選んだ書類を確かめて足す。だめなものは理由を出す。
async function acceptFiles(list, already) {
  const ok = [], bad = [];
  for (const f of list) {
    const k = fileKind(f);
    // 名前がだめなもの（マクロ入り・プログラム）は先に断る。大きさと数を見てから、中身を確かめる
    const byName = BAD_EXT.test(f.name || '') ? await inspectFile(f, k || { ext: '' }).catch(() => null) : null;
    if (byName) bad.push(`「${f.name}」は付けられません：${byName}`);
    else if (!k) bad.push(`「${f.name}」はこの形の書類は付けられません（PDF・写真・Excel・Word）`);
    else if (f.size > MAX_FILE) bad.push(`「${f.name}」は大きすぎます（1つ10MBまで）`);
    else if (already + ok.length >= MAX_FILES) bad.push('添付は1件に10個までです');
    else { const why = await inspectFile(f, k).catch(() => null); if (why) bad.push(`「${f.name}」は付けられません：${why}`); else ok.push(f); }
  }
  if (bad.length) toast(bad[0]);
  return ok;
}
// 添付の欄：種類の項目に slots があれば、その項目で選んだ数だけ「見積もり・添付1、2…」の欄を出す（12/6 あがさん）
const slotField = t => (t?.fields || []).find(f => f.slots);
const slotCount = t => { const fd = slotField(t); if (!fd) return 0; const v = $(`#fd_${fd.k}`)?.value || ''; return parseInt(v, 10) || 0; };
const slotName = (fd, i) => `${fd.slots}${i}`;
const fileLabel = f => (f.slot ? `${f.slot}：` : '') + f.name;
function renderSlots() {
  const box = $('#nfSlots'); if (!box) return;
  const t = formState().t, fd = slotField(t), n = slotCount(t);
  box.dataset.n = String(n);
  const ed = S.edit ? R(S.edit) : null, had = ed ? filesOf(ed.id) : [];
  const names = Array.from({ length: n }, (_, i) => slotName(fd, i + 1));
  box.innerHTML = !n ? '<p class="hint" style="margin:0">付ける書類はありません（数を選ぶと欄が出ます）。</p>'
    : names.map(nm => { const f = S.pick.find(x => x.slot === nm), o = had.find(x => x.slot === nm), i = S.pick.indexOf(f);
      return `<div class="aslot ${f || o ? 'has' : ''}"><span class="asl">${esc(nm)}<span class="req">※必須</span></span>
        <span class="fn">${f ? `${esc(f.name)}<span class="fs num">${kb(f.size)}</span>` : o ? `${esc(o.name)}<span class="sub">（付けてあります）</span>` : '<span class="muted">まだ付けていません</span>'}</span>
        ${S.filesReady && !o ? `<label class="btn sm filebtn">${icon('clip')}${f ? '付け直す' : '付ける'}<input type="file" class="slotfile" data-slot="${esc(nm)}" accept="${ACCEPT}" hidden></label>` : ''}
        ${f && canPeek(f.name) ? `<button type="button" class="btn sm text" data-a="hPeekPick" data-i="${i}">${icon('eye')}のぞく</button>` : ''}
        ${f ? `<button type="button" class="btn sm" data-a="unpick" data-i="${i}">外す</button>` : ''}</div>`; }).join('');
}
function renderPick() {
  renderSlots();
  const ul = $('#nfPick'); if (!ul) return;
  if ($('#nfSlots')) { ul.innerHTML = ''; const pk = $('#peekPick'); if (pk && !S.pick.length) { pk.hidden = true; pk.innerHTML = ''; } return; }
  ul.innerHTML = S.pick.map((f, i) => `<li>${icon(/^image/.test(fileKind(f)?.mime) ? 'img' : 'file')}<span class="fn">${esc(f.name)}</span><span class="fs num">${kb(f.size)}</span>${canPeek(f.name) ? `<button type="button" class="btn sm text" data-a="hPeekPick" data-i="${i}">${icon('eye')}のぞく</button>` : ''}<button type="button" class="btn sm" data-a="unpick" data-i="${i}">外す</button></li>`).join('');
  const pk = $('#peekPick'); if (pk && !S.pick.length) { pk.hidden = true; pk.innerHTML = ''; }
}
async function uploadFiles(rid, files) {
  let done = 0; const fails = [];
  for (const f of files) {
    const k = fileKind(f);
    const path = `${rid}/${crypto.randomUUID()}.${k.ext}`;
    try {
      const up = await sb.storage.from(BUCKET).upload(path, await f.arrayBuffer(), { contentType: k.mime, upsert: false });
      if (up.error) throw up.error;
      const { error } = await sb.rpc('add_file', { p_ringi: rid, p_path: path, p_name: f.name, ...(f.slot ? { p_slot: f.slot } : {}) });
      if (error) { await sb.storage.from(BUCKET).remove([path]); throw error; }
      done++;
    } catch (e) { fails.push(`「${f.name}」を付けられませんでした（${e.message || 'つながりませんでした'}）`); }
  }
  return { done, fails };
}
// 書類は、別の窓で開く。開いた先から元の画面をさわれないように切り離し、画面に出さずに保存させる（名前をつけて渡す）
const blankWin = () => { const w = window.open('', '_blank'); if (w) { try { w.opener = null; } catch (_) {} } return w; };
const dlName = n => String(n || '').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120) || 'file';
async function openFile(f) {
  const w = blankWin();   // 先に窓を開いておく（あとから開くと止められることがあるため）
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(f.path, 300, { download: dlName(f.name) });
  if (error || !data) { w?.close(); toast('書類を開けませんでした。見られるのは申請した人・回る先の人・見られる部署の人だけです'); return; }
  if (w) w.location.href = data.signedUrl; else location.href = data.signedUrl;
}

// ---- 下書き（12/1）：途中で止めて、あとで続きを書ける。見られるのは自分だけ。
function draftsPanel() {
  if (!S.draftReady || !S.drafts.length) return '';
  return `<section class="panel flush drafts"><div class="panel-h"><h2>${icon('doc')}書きかけの下書き（${S.drafts.length}件）</h2></div>
    <ul class="mini">${S.drafts.map(d => `<li><div class="x"><b>${esc(d.title || '（件名なし）')}</b><span class="sub">${esc(T(d.type_id)?.name || '')}・${fmtAt(d.updated_at)} に残した</span></div>
      <button class="btn sm primary" type="button" data-a="openDraft" data-id="${d.id}">続きを書く</button><button class="btn sm" type="button" data-a="delDraft" data-id="${d.id}">消す</button></li>`).join('')}</ul></section>`;
}
function draftData() {
  const { t } = formState();
  const vals = {}; (t.fields || []).forEach(fd => { const v = ($(`#fd_${fd.k}`)?.value || '').trim(); if (v) vals[fd.k] = v; });
  const am = parseInt(($('#nfAmount')?.value || '').replace(/[^0-9]/g, ''), 10);
  return { t, title: $('#nfTitle').value.trim(), data: { vals, amount: Number.isFinite(am) ? am : null, title: $('#nfTitle').value.trim(), body: $('#nfBody').value, due: $('#nfDue')?.value || '' } };
}
function openDraft(id) {
  const d = S.drafts.find(x => x.id === id), t = d && T(d.type_id);
  if (!t || !t.in_use) { toast('この種類はいま使えません'); return; }
  const x = d.data || {};
  S.prefill = { type: t.id, vals: x.vals || {}, body: x.body || '', title: x.title || '', amount: x.amount ?? null, due: x.due || '' };
  autoReset();
  S.view = 'new'; S.open = null; S.edit = null; S.step = 2; S.newType = t.id; S.pick = []; S.titleTouched = !!x.title; S.notesOpen = false; S.draftId = d.id;
  render(); window.scrollTo({ top: 0 });
}
// ---- 書きかけの自動保存（12/13 改善案6）：新しい申請を書いているあいだ、30秒ごとと自動ログアウトの直前に、自分の下書きへ残す。
// 残すのは、さわった（入れた・変えた）ときだけ。見られるのは今の下書きと同じく本人だけ。添付は残らない（今の下書きと同じ）。
// 出すと下書きは消える。次に入ると、ホームの「やること」に「書きかけの申請があります」と出る。
const AUTO = { dirty: false, last: '', busy: false };
const autoForm = () => !!(S.me && S.draftReady && S.view === 'new' && S.step === 2 && !S.edit && $('#nf') && $('#nfTitle'));
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#nf')) AUTO.dirty = true; }, true);
document.addEventListener('change', e => { if (e.target.closest && e.target.closest('#nf') && e.target.type !== 'file') AUTO.dirty = true; }, true);
async function autoSave() {
  if (!autoForm() || !AUTO.dirty || AUTO.busy) return false;
  let x; try { x = draftData(); } catch (_) { return false; }
  const key = JSON.stringify([x.t.id, x.data]);
  if (key === AUTO.last) { AUTO.dirty = false; return true; }
  // 12/17：残している最中に書き足した分が消えないよう、「さわった」の印は送る前に下ろす（送るあいだに書けばまた立つ。失敗したら立て直す）
  AUTO.busy = true; AUTO.dirty = false;
  try {
    const { data, error } = await sb.rpc('save_draft', { p_id: S.draftId || null, p_type: x.t.id, p_title: x.title, p_data: { ...x.data, auto: true } }).abortSignal(AbortSignal.timeout(5000));
    if (error || !data) { AUTO.dirty = true; return false; }
    S.draftId = data; AUTO.last = key;
    const row = { id: data, owner_id: S.me.id, type_id: x.t.id, title: x.title, data: { ...x.data, auto: true }, updated_at: new Date().toISOString() };
    S.drafts = [row, ...S.drafts.filter(d => d.id !== data)];
    const el = $('#nfAuto'); if (el) { el.hidden = false; el.textContent = `${hmOf(Date.now())} に自動で下書きに残しました（添付は残りません）`; }
    return true;
  } catch (_) { AUTO.dirty = true; return false; }
  finally { AUTO.busy = false; }
}
setInterval(() => { autoSave(); }, (TEST_HOST && +window.__autoMs) || 30000);
// 新しい申請の画面を開き直したら、さわるまでは残さない（開いただけの空の下書きを作らない）
const autoReset = () => { AUTO.dirty = false; AUTO.last = ''; };

// ---- 物品購入：同じ物を最近買っていないかの注意（12/1）
// 記録は部署ごとに1回だけ読みに行く（purchase_history。件名・金額・日付・状況だけが返る）
// 12/13 あがさん：出るのは自分が出した申請だけ（同じ部署のほかの人の申請は出さない。データの側でしぼっている）
// 12/13 あがさん：「前に買った物から選ぶ」（前の申請の中身を写す欄）は、間違いのもとになるのでなくした
S.hist = {};
function histOf(deptId) {
  if (!deptId || !S.draftReady) return null;
  if (!S.hist[deptId]) {
    S.hist[deptId] = { loading: true, list: [] };
    sb.rpc('purchase_history', { p_dept: deptId }).then(({ data, error }) => {
      S.hist[deptId] = { list: error ? [] : (data || []) };
      if ($('#nf')) updateForm(false);
    });
  }
  return S.hist[deptId];
}
const PNOISE = /(の)?(購入|更新|修理|入れ替え|入替|交換|補充|買い替え|買替|新規|追加|増設|の件|について)|[\s　・、。（）()「」]/g;
const pnorm = t => toHalf(t).toLowerCase().replace(PNOISE, '');
function similarTitle(a, b) {
  const x = pnorm(a), y = pnorm(b);
  if (x.length < 2 || y.length < 2) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const bg = z => new Set([...Array(z.length - 1).keys()].map(i => z.slice(i, i + 2)));
  const bx = bg(x), by = bg(y); let n = 0; bx.forEach(k => { if (by.has(k)) n++; });
  return n >= 2 && n / Math.min(bx.size, by.size) >= 0.6;
}
function histBoxes(t, details, owner, ed) {
  const sb2 = $('#nfSimilar');
  if (!sb2) return;
  const h = (t.fields || []).some(f => f.k === 'buydept') ? histOf(formBuyDept(details, owner)) : null;
  const title = $('#nfTitle').value.trim();
  const since = Date.now() - 180 * DAY;
  const hits = h && !h.loading && title ? h.list.filter(x => Date.parse(x.created_at) >= since && (!ed || x.id !== ed.id) && similarTitle(title, x.title)).slice(0, 3) : [];
  sb2.innerHTML = hits.length ? `<div class="infobox warn">${icon('warn')}<div><b>最近、自分で似た物を申請しています</b>
    <span class="sub">同じ物を二重に買っていないか確かめてください（出すことはできます）。</span>
    <ul class="simlist">${hits.map(x => `<li><b>${esc(x.title)}</b>　${x.amount != null ? yen(x.amount) : ''}・${md(ymdOf(Date.parse(x.created_at)))}・${x.status === 'ok' ? '決裁済み' : '申請中'}</li>`).join('')}</ul></div></div>` : '';
}

// 承認・差し戻しのときの、よく使うひとこと（押すとコメント欄に入る）
const CM_PHRASES = ['了承します', '急いで進めてください', '見積もりを2社分そろえてください', '金額の根拠を内容に書いてください', '今年度は見送ってください'];

// 区分しだいで出る項目（show: {k, in}）。見えていない項目は、出さない・必須にもしない。
// 欄を出すか：ほかの欄の値（show.k・in）か、金額（show.amt_min 円以上・税込）で決まる。もとの欄が出ていなければ出さない
function fieldOn(fd, depth = 0) {
  if (fd.off) return !!($(`#fd_${fd.k}`)?.value || '').trim();   // 使わない欄（12/13）：前から中身が入っているものだけ残す
  if (!fd.show) return true;
  // 12/15 代わりに出すときだけ出る欄（欠勤・遅刻・早退の「連絡を受けた日時・方法・頼まれた内容」）
  if (fd.show.proxy) { const ed = S.edit ? R(S.edit) : null; return ed ? ed.owner_id !== ed.filer_id : !!($('#nfProxy')?.value); }
  if (fd.show.amt_min != null) { const a = parseInt(($('#nfAmount')?.value || '').replace(/[^0-9]/g, ''), 10); if (!(a >= fd.show.amt_min)) return false; }
  if (fd.show.k) {
    if (!(fd.show.in || []).includes(($(`#fd_${fd.show.k}`)?.value || '').trim())) return false;
    const t = T(+($('#nfType')?.value || 0)) || (S.edit ? T(R(S.edit)?.type_id) : null); const up = fieldOf(t, fd.show.k);
    if (up && depth < 5 && !fieldOn(up, depth + 1)) return false;
  }
  return true;
}
const kubunOf = r => dval(r, 'kubun');
// 決裁された休み・勤務の届で、その日がまだ来ていないもの（申請した人が取り消せる）
const canCancelOk = r => r.status === 'ok' && T(r.type_id)?.grp === '休み・勤務' && (d => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= todayYmd())(dval(r, 'from') || dval(r, 'date'));
function formState() {
  const ed = S.edit ? R(S.edit) : null;
  const t = T(ed ? ed.type_id : +$('#nfType').value);
  const amount = t.use_amount ? (parseInt(($('#nfAmount').value || '').replace(/[^0-9]/g, ''), 10)) : null;
  const px = $('#nfProxy');
  let owner = S.me.id, filer = S.me.id;
  if (ed && S.fixMode) { owner = ed.owner_id; filer = S.me.id; }
  else if (ed) { owner = ed.owner_id; filer = ed.filer_id; }
  else if (px && t.allow_proxy && px.value) owner = px.value;
  const details = (t.fields || []).filter(fieldOn).map(fd => ({ k: fd.k, label: fd.label, value: ($(`#fd_${fd.k}`)?.value || '').trim() })).filter(d => d.value);
  if (t.report && !ed && $('#nfSum')?.checked && S.repNums) details.push({ k: 'summary', label: '数字のまとめ', value: JSON.stringify(S.repNums) });
  if (S.receipt && S.receipt.read && tcode(t) === 'seisan' && !ed) details.push({ k: 'ai', label: '領収書の読み取り', value: S.receipt.sample ? '見本の読み取り（AIは未接続）・本人が確かめた' : 'AIが読み取り・本人が確かめた' });
  return { ed, t, amount: Number.isFinite(amount) ? amount : null, owner, filer, details };
}

function autoTitle(t, details) {
  const v = k => (details.find(d => d.k === k) || {}).value;
  const day = v('date') || v('from');
  const rf = (t.fields || []).find(fd => fd.kind === 'rows' && fd.total);
  if (rf) { const rs = rowsFilled(rf, rowsParse(rf, v(rf.k))).filter(r => String(r.name ?? '').trim());   // 12/7 件名は明細の1行目の品名から
    return rs.length ? `${String(rs[0].name).trim()}${rs.length > 1 ? ` ほか${rs.length - 1}品` : ''}`.slice(0, 60) : ''; }
  if (t.use_amount) return '';
  let s = t.name.replace(/（.*?）/g, '').replace(/届$/, '');
  if (tcode(t) === 'late') s = v('kind') || '遅刻・早退';
  const isDay = x => /^\d{4}-\d{2}-\d{2}$/.test(x || '');
  if (isDay(day)) s += ' ' + md(day) + (isDay(v('to')) && v('to') !== day ? '〜' + md(v('to')) : '');
  if (tcode(t) === 'ot' && v('kind')) s += ' ' + v('kind');
  return s;
}

function updateForm(first) {
  { const f0 = formState(); if (a5Form(f0.t)) a5AutoTimes(f0.t, f0.owner); }   // 12/15 勤務の予定から時刻を入れてから、日数などを数える
  const { ed, t, amount, owner, filer, details } = formState();
  $('#nfDesc').textContent = t.description;
  if ($('#nfSlots') && $('#nfSlots').dataset.n !== String(slotCount(t))) renderSlots();
  // 明細があれば、金額は明細の合計（税込）から入る（手では変えない）
  (t.fields || []).filter(fd => fd.kind === 'rows' && fd.total).forEach(fd => { const a = $('#nfAmount'); if (!a) return;
    const o = rowsParse(fd, $(`#fd_${fd.k}`)?.value); const on = fieldOn(fd) && rowsFilled(fd, o).some(r => numOf(r.price) > 0);
    a.readOnly = on; if (on) a.value = rowsTotal({ ...o, rows: rowsFilled(fd, o) }).inc; });
  // 代わりに申請する相手を変えたら、購入部署もその人の部署に合わせる（自分で選び直していなければ）
  (t.fields || []).filter(fd => fd.kind === 'dept' && !fd.nodef).forEach(fd => { const el = $(`#fd_${fd.k}`);
    if (el && owner && P(owner) && (!el.value || (S.deptOwner && S.deptOwner !== owner && P(S.deptOwner) && el.value === P(S.deptOwner).dept))) el.value = P(owner).dept; });
  if (owner) S.deptOwner = owner;
  (t.fields || []).forEach(fd => { const w = $(`#fw_${fd.k}`); if (w && fd.show && !fd.off) w.hidden = !fieldOn(fd); });
  $('#nfAmountWrap').hidden = !t.use_amount || (t.fields || []).some(fd => fd.kind === 'rows' && fd.total);   // 明細の合計が金額になる種類は、金額の欄を出さない（12/7）
  $('#nfBodyLabel').textContent = t.body_label || '内容';
  const pw = $('#nfProxyWrap'); if (pw) pw.hidden = !t.allow_proxy;
  if (!first && !S.titleTouched && !ed) { const at = autoTitle(t, details); $('#nfTitle').value = at; }
  if (first && !ed && !$('#nfTitle').value) $('#nfTitle').value = autoTitle(t, details);
  $('#nfProxyNote').innerHTML = owner && owner !== filer && !ed
    ? `<div class="proxybox" style="margin-bottom:8px">${esc(P(owner).name)}さん（${esc(P(owner).dept)}）の代わりに申請します。本人にお知らせが届きます。代わりに申請した人は、自分では印を押せません。</div>` : '';
  // 有給の残り
  const dz = $('#a5Days'); if (dz) dz.innerHTML = a5Days(t, details) || `<span class="pdmute">${tcode(t) === 'late' ? '時刻を入れると' : '休む日を入れると'}、自動で入ります</span>`;   // 12/15 A5の届
  const cn = $('#nfCertNote'); if (cn) cn.hidden = dval({ details }, 'cert') !== '有';
  const lb = $('#nfLeave');
  if (lb) {
    const ls = tcode(t) === 'leave' && S.extraReady ? leaveStat(owner, ed ? ed.id : null) : null;
    if (!ls) lb.innerHTML = '';
    else {
      const need = leaveDays(details);
      const short = need > ls.after;
      lb.innerHTML = `<div class="infobox ${short ? 'bad' : ''}">${icon('cal')}<div><b>有給の残り ${dtxt(ls.left)}日</b>${owner !== S.me.id ? `（${esc(P(owner).name)}さん）` : ''}
        <span class="sub">今年度 ${dtxt(ls.granted)}日＋繰り越し ${dtxt(ls.carried)}日のうち、使った ${dtxt(ls.taken)}日${ls.wait ? `・申請中 ${dtxt(ls.wait)}日` : ''}（${md(ls.g.to_d)}まで使えます）</span>
        ${need ? `<span class="nx">この申請で <b>${dtxt(need)}日</b> → 出したあとの残り <b class="${short ? 'neg' : ''}">${dtxt(ls.after - need)}日</b>${short ? '　残りが足りません' : ''}</span>` : ''}
        ${(() => { const hs = dval({ details }, 'how') === '時間単位' ? hourlyStat(owner, ed ? ed.id : null) : null; if (!hs) return '';
          const over = hs.used + need > 5 + 1e-9;
          return `<span class="nx ${over ? 'neg' : ''}">時間単位で取れるのは1年で40時間（5日分）まで：今年度 ${dtxt(hs.used * 8)}時間 → この申請で ${dtxt((hs.used + need) * 8)}時間${over ? '　超えてしまいます' : ''}</span>`; })()}</div></div>`;
    }
    // 特別休暇：種類ごとの日数の目安（超えても出せるが、知らせる）
    if (tcode(t) === 'special') {
      const kind = dval({ details }, 'kind'), lim = +((/(\d+)日まで/.exec(kind) || [])[1] || 0);
      const f = dval({ details }, 'from'), to = dval({ details }, 'to') || f;
      const n = /^\d{4}-\d{2}-\d{2}$/.test(f) && to >= f ? Math.round((atOf(to, '12:00') - atOf(f, '12:00')) / DAY) + 1 : 0;
      lb.innerHTML = kind ? `<div class="infobox ${lim && n > lim ? 'bad' : ''}">${icon('cal')}<div><b>${esc(kind.replace(/\s*[（(]?年?\d+日まで[）)]?/, ''))}${lim ? `は ${lim}日まで` : ''}（就業規則 第22条・仮）</b>
        <span class="sub">有給休暇の日数は減りません。</span>${n ? `<span class="nx">この申請は <b>${n}日</b>${lim && n > lim ? `　決まった日数（${lim}日）を超えています。理由を書いてください` : ''}</span>` : ''}</div></div>` : '';
    }
  }
  histBoxes(t, details, owner, ed);
  const pr0 = fixRoute(t, amount, owner, filer, details), pr = pr0 || [];   // null＝データの側の答えを待っている（12/13）
  const live = pr.filter(s => s.on && s.ids.length), last = live[live.length - 1];
  const chips = pr.filter(s => !(s.on && !s.ids.length)).map(s => {
    const cond = [s.min != null ? `${yen(s.min)}以上` : '', s.cond ? `${s.cond}` : ''].filter(Boolean).join('・');
    const k = s === last && isChairStep(s);   // 「決」は理事長の段だけ（12/13）
    return `<div class="chip ${s.on ? '' : 'skip'} ${s.all ? 'all' : ''} ${k ? 'kes' : ''}">${k ? '<span class="kesm" title="決裁">決</span>' : ''}<span class="l">${esc(s.label)}${k ? '（決裁）' : ''}${cond ? `（${esc(cond)}のとき）` : ''}</span><b>${s.ids.length ? esc(names(s.ids)) : '—'}</b>${s.all && s.on ? '<span class="sub">全員が確認</span>' : ''}</div>`;
  });
  $('#nfRoute').innerHTML = !pr0 ? routeWait() : chips.length ? `<p class="routeline">${['申請', ...live.map(s => s === last ? `<b>${esc(s.label)}${isChairStep(s) ? '（決裁）' : ''}</b>` : esc(s.label)), ...(routeSelfPass(pr) ? ['<b>そのまま通る</b>'] : [])].join('<span class="ra">→</span>')}</p>`
      + chips.join('<span class="arrow" aria-hidden="true">↓</span>')
    : '<span class="muted">回る段がありません</span>';
  { const why = pr0 && routeBlock(pr, t); if (why) $('#nfRoute').innerHTML = `<div class="infobox bad" id="nfRouteBlock">${icon('warn')}<div><b>${esc(why)}</b><span class="sub">このままでは申請を出せません。</span></div></div>` + $('#nfRoute').innerHTML; }
  $('#nfRouteNote').innerHTML = (last ? `上から順に1段ずつ回り、最後の<b>${esc(last.label)}</b>（${esc(names(last.ids))}）が決裁します。1つの段に何人かいるときは、どなたか1人が承認すれば次へ進みます${pr.some(s => s.on && s.all) ? '（合議の段は、全員の確認がそろうと次へ）' : ''}。${pr.some(s => !s.on && !s.self) ? '<br><b>点線の段は、今の金額・区分では回りません。</b>' : ''}` : '')
    + (pr.self ? `${last ? '<br>' : ''}<b>${routeSelfPass(pr) ? '所属長本人の申請なので、承認なしでそのまま通ります（12/16 の決まり）。' : '所属長本人の申請なので、所属長の段は省きます。'}</b>` : '');
  // A4の紙の形（パソコン）：印の欄・申請者・金額を、今の入力に合わせて書き直す
  if ($('#a4Stamps')) {
    $('#a4Stamps').innerHTML = a4StampTable(live, owner);
    const why = pr0 && routeBlock(pr, t);
    $('#a4Warn').innerHTML = (why ? `<div class="infobox bad">${icon('warn')}<div><b>${esc(why)}</b><span class="sub">このままでは申請を出せません。</span></div></div>` : '')
      + (pr0 && routeSelfPass(pr) ? `<div class="infobox" id="a4SelfPass">${icon('check')}<div><b>所属長本人の申請なので、承認なしでそのまま通ります</b><span class="sub">打刻の修正・振替休日・住所や家族の変更届は、所属長本人が出すと、所属長の印の段を省いて「決裁済み」になります（12/16 の決まり）。</span></div></div>` : '') + $('#nfProxyNote').innerHTML;
    $('#a4Who').innerHTML = owner && P(owner) ? `${esc(P(owner).name)}（${esc(P(owner).dept)}・${esc(titleOf(P(owner)) || '')}）${owner !== filer && !ed ? `<span class="sub">${esc(P(filer).name)}が代わりに申請</span>` : ''}` : '';
    if ($('#a4Amt')) { const av = parseInt(($('#nfAmount')?.value || '').replace(/[^0-9]/g, ''), 10);
      $('#a4Amt').textContent = Number.isFinite(av) && av > 0 ? yen(av) : '—'; $('#a4AmtSub').textContent = '明細の合計（税込）が入ります'; }
    requestAnimationFrame(a4Layout);
  }
}

async function afterSubmitFiles(rid) {
  if (!S.pick.length) return;
  const files = S.pick; S.pick = [];
  const { done, fails } = await uploadFiles(rid, files);
  try { await loadAll(); } catch (_) {}
  const c = routeOf(rid)[R(rid)?.stage ?? 0];
  const head = c && R(rid)?.status === 'wait' ? `いま${c.label}（${turnNames(c.approver_ids)}）の番です。` : '';
  toast(fails.length ? fails[0] : `${head}添付書類を${done}つ付けました`);
}
function validateForm() {
  const { t, details } = formState();
  const miss = (t.fields || []).filter(fd => fd.required && fieldOn(fd) && !details.find(d => d.k === fd.k));
  if (miss.length) { toast(`「${miss[0].label}」を入れてください`); (miss[0].kind === 'rows' ? $(`#re_${miss[0].k} input`) : $(`#fd_${miss[0].k}`))?.focus(); return false; }
  for (const fd of (t.fields || []).filter(f => f.kind === 'rows' && fieldOn(f))) {
    const o = rowsParse(fd, $(`#fd_${fd.k}`)?.value);
    for (const [i, r] of rowsFilled(fd, o).entries()) { const c = (fd.cols || []).find(c => c.req && !String(r[c.k] ?? '').trim());
      if (c) { toast(`「${fd.label}」の${i + 1}行目の「${c.label}」を入れてください`); return false; } }
  }
  { const ed1 = S.edit ? R(S.edit) : null; const hasFile = S.pick.length || (ed1 && filesOf(ed1.id).length);
    const nf = (t.fields || []).find(fd => fd.need_file && fieldOn(fd) && (fd.need_file.in || []).includes(dval({ details }, fd.k)));
    if (nf && !hasFile) { toast(nf.need_file.msg || '書類を「添付書類」で付けてください'); return false; } }
  const ed0 = S.edit ? R(S.edit) : null;
  { const fd = slotField(t), n = slotCount(t);
    // 数を減らしたときは、はみ出た欄の書類は付けない（出すときにだけ外す。画面を描き直したときに消えないように）
    if (fd) { const keep = Array.from({ length: n }, (_, i) => slotName(fd, i + 1)); S.pick = S.pick.filter(f => !f.slot || keep.includes(f.slot)); }
    for (let i = 1; fd && i <= n; i++) { const nm = slotName(fd, i);
      if (!S.pick.some(f => f.slot === nm) && !(ed0 && filesOf(ed0.id).some(f => f.slot === nm))) { toast(`「${nm}」の書類を付けてください（付けないときは「${fd.label}」の数を減らしてください）`); return false; } } }
  if (dval({ details }, 'quote') === '添付した' && !S.pick.length && !(ed0 && filesOf(ed0.id).length)) { toast(slotField(t) ? `見積書を付けてください（「${slotField(t).label}」で数を選ぶと付ける欄が出ます。まだないときは「施設管理課・業者に見積もりを頼む」を選びます）` : '見積書を「添付書類」で付けてください（まだないときは「施設管理課・業者に見積もりを頼む」を選びます）'); return false; }
  if (!$('#nfTitle').value.trim()) { toast('件名を入れてください'); $('#nfTitle').focus(); return false; }
  { const { amount: am, owner: ow, filer: fl } = formState(); const pr = fixRoute(t, am, ow, fl, details);
    if (!pr) { toast(RP.fail ? `回る順番を確かめられませんでした。少し待ってからもう一度お試しください（${RP.err}）` : '回る順番を確かめています。少し待ってからもう一度押してください'); return false; }
    const why = routeBlock(pr, t); if (why) { toast(why); return false; } }
  if (ed0 && S.fixMode) {
    if (!($('#nfFixReason')?.value || '').trim()) { toast('訂正の理由を書いてください'); $('#nfFixReason')?.focus(); return false; }
    const { amount: a0 } = formState();
    if (fixKindOf(ed0, $('#nfTitle').value.trim(), $('#nfBody').value.trim(), a0, details) === 'same') { toast('まだ直したところがありません'); return false; }
  }
  if (t.report && $('#nfDue') && !$('#nfDue').value) { toast('理事会の日を入れてください'); $('#nfDue').focus(); return false; }
  const { ed, owner } = formState();
  if (S.receipt && S.receipt.read && tcode(t) === 'seisan' && !ed && !$('#rcOk')?.checked) { toast('読み取った内容を領収書と見比べて、「確かめました」に印を付けてください'); $('#rcOk')?.focus(); return false; }
  if (tcode(t) === 'leave' && details.find(d => d.k === 'how')?.value === '時間単位') {
    const hs = hourlyStat(owner, ed ? ed.id : null); const need = leaveDays(details);
    if (hs && hs.used + need > 5 + 1e-9) { toast(`時間単位の有給は1年で5日分（40時間）までです（今年度 ${dtxt(hs.used * 8)}時間 使っているか申請中です）`); return false; }
  }
  if (tcode(t) === 'leave' && S.extraReady) {
    const need = leaveDays(details), ls = leaveStat(owner, ed ? ed.id : null);
    if (details.find(d => d.k === 'how')?.value === '時間単位' && !need) { toast('時間単位のときは、時間を「13:00〜15:00」の形で入れてください'); $('#fd_hours')?.focus(); return false; }
    if (ls && need > ls.after && dval({ details }, 'from') >= ls.g.from_d && dval({ details }, 'from') <= ls.g.to_d) { toast(`有給の残りが足りません（申請中を引いた残り ${dtxt(ls.after)}日、この申請は ${dtxt(need)}日）`); return false; }
  }
  return true;
}
function showConfirm(on) {
  if (on) $('#nfConfirm').innerHTML = confirmHtml();
  $('#nfEdit').hidden = on; $('#nfActEdit').hidden = on; $('#nfConfirm').hidden = !on; $('#nfActConfirm').hidden = !on;
  if (on) { const d = $('#nfConfirm .a4cdoc'); if (d && d.offsetParent) fitPrint(d); fitA4(); }   // 見えてから：中身を紙1枚に収め（印刷と同じ）、紙を幅に合わせる
  $('.stepbar').outerHTML = stepBar(on ? 3 : 2);
  const ps = $('.phead .psub'); if (ps) { ps.dataset.edit ??= ps.textContent; ps.textContent = on ? 'この内容でよければ、下の青いボタンで出してください。直すときは「戻って直す」を押します。' : ps.dataset.edit; }
  window.scrollTo({ top: 0 });
}
async function submitForm() {
  const { ed, t, amount, owner, details } = formState();
  const title = $('#nfTitle').value.trim(), body = $('#nfBody').value.trim();
  await routeSettle();
  if (!validateForm()) { showConfirm(false); return; }
  if (ed && S.fixMode) {
    const ok = await rpc('fix_ringi', { p_id: ed.id, p_title: title, p_body: body, p_amount: amount, p_details: details, p_reason: ($('#nfFixReason')?.value || '').trim() }, id => {
      const c = routeOf(id)[0];
      return c ? `訂正を出しました。いま${c.label}（${turnNames(c.approver_ids)}）の番です。決裁されるまでは、今の形が有効です` : '訂正を出しました';
    });
    if (ok) { S.edit = null; S.fixMode = false; S.fixReason = ''; S.open = ok.data; await afterSubmitFiles(ok.data); render(); window.scrollTo({ top: 0 }); }
    return;
  }
  if (ed) {
    const ok = await rpc('resubmit_ringi', { p_id: ed.id, p_title: title, p_body: body, p_amount: amount, p_details: details }, () => R(ed.id)?.status === 'ok' ? '出し直しました。所属長本人の申請なので、承認なしでそのまま通りました' : '出し直しました。最初の段から回り直します');
    if (ok) { S.edit = null; S.open = ed.id; await afterSubmitFiles(ed.id); render(); window.scrollTo({ top: 0 }); }
    return;
  }
  const args = { p_type: t.id, p_title: title, p_body: body, p_amount: amount, p_details: details };
  if (owner && owner !== S.me.id) args.p_owner = owner;
  if ($('#nfDue')?.value) args.p_due = $('#nfDue').value;
  // 読み取った領収書の写真は、添付書類として付ける
  if (S.receipt && S.receipt.file && tcode(t) === 'seisan' && !S.pick.includes(S.receipt.file)) S.pick.push(S.receipt.file);
  const ok = await rpc('submit_ringi', args, id => {
    const c = routeOf(id)[0];
    if (t.report) return `報告を出しました。${sanNames(S.circ.filter(x => x.ringi_id === id).map(x => x.staff_id))}に回覧しました`;
    return c ? `申請しました。いま${c.label}（${turnNames(c.approver_ids)}）の番です` : R(id) && selfPassed(R(id)) ? '申請しました。所属長本人の申請なので、承認なしでそのまま通りました' : '申請しました。回る段がないため、そのまま決裁になりました';
  });
  if (ok && S.draftId) { const did = S.draftId; S.draftId = null; S.drafts = S.drafts.filter(x => x.id !== did); sb.rpc('delete_draft', { p_id: did }).then(() => {}); }
  if (ok) { S.open = ok.data; S.titleTouched = false; S.receipt = null; S.repNums = null; await afterSubmitFiles(ok.data); render(); window.scrollTo({ top: 0 }); }
}

// ---- 申請の中身
function filesCard(r) {
  if (!S.filesReady) return '';
  if (!canSeeFiles(r)) return `<section class="panel"><h2>添付書類</h2><p class="sub" style="margin:8px 0 0">添付書類を見られるのは、申請した人・回る先の人・回覧された人と、この申請を見てよい部署の人だけです。</p></section>`;
  const fs = filesOf(r.id), can = canChangeFiles(r);
  const olds = fixBefore(r).flatMap(x => filesOf(x.id).map(f => ({ ...f, from: x })));   // 訂正前の形に付いていた添付（12/5）
  if (!fs.length && !can && !olds.length) return '';
  return `<section class="panel files"><div class="ph2"><h2>添付書類 <span class="sub">${fs.length}件</span></h2>
    ${can ? `<label class="filebtn sm">${icon('new')}<span>書類を足す</span><input type="file" id="dfFiles" data-id="${r.id}" multiple accept="${ACCEPT}"></label>` : ''}</div>

    ${fs.length ? `<ul class="filelist">${fs.map(f => `<li>${icon(/^image/.test(f.mime) ? 'img' : 'file')}
      ${f.slot ? `<span class="lbl info sm">${esc(f.slot)}</span>` : ''}<button type="button" class="fn link" data-a="viewFile" data-f="${f.id}">${esc(f.name)}</button>
      <span class="fs num">${kb(f.size)}・${esc(P(f.uploaded_by).name)}・${fmtDay(f.at)}</span>
      ${canPeek(f.name) ? `<button type="button" class="btn sm text" data-a="hPeek" data-f="${f.id}">${icon('eye')}のぞく</button>` : ''}
</li>`).join('')}</ul>`
      : olds.length ? '' : '<p class="sub" style="margin:0">まだありません。見積書やカタログ、写真などを付けられます。</p>'}
    ${olds.length ? `<p class="sub" style="margin:10px 0 4px">訂正前の形に付いている添付</p><ul class="filelist">${olds.map(f => `<li>${icon(/^image/.test(f.mime) ? 'img' : 'file')}
      ${f.slot ? `<span class="lbl info sm">${esc(f.slot)}</span>` : ''}<button type="button" class="fn link" data-a="viewFile" data-f="${f.id}">${esc(f.name)}</button><span class="fs num">${kb(f.size)}・${no(f.from)}</span>
      ${canPeek(f.name) ? `<button type="button" class="btn sm text" data-a="hPeek" data-f="${f.id}">${icon('eye')}のぞく</button>` : ''}</li>`).join('')}</ul>` : ''}
    <div class="peek" id="peek" hidden></div>
    ${can ? `<p class="hint" style="margin:10px 0 0">${FILE_RULE}。書類を足せるのは、まだだれも承認していない間と、差し戻されている間だけです。付けた書類は、あとから外したり差し替えたりできません（書類を残すため）。間違えたときは、正しい書類を足してください。</p>` : ''}
  </section>`;
}
// 決裁のあとの訂正：申請の画面のいちばん上に出す知らせ（12/5）
function fixBanner(r) {
  if (!S.fixReady) return '';
  let h = '';
  if (r.status === 'fx') {
    const nx = fixLatest(r), nn = fixNewer(r);
    h += `<section class="alert no fixb"><span class="ai">${icon('hist')}</span><div class="ax"><b>これは訂正前の形です。${nn ? `${fmtDay(decidedAt(nn) || nn.updated_at)} に ${no(nn)} に訂正されました` : '訂正されました'}</b>
      <p>一覧・合計・勤務表には、いちばん新しい形（${no(nx)}）だけが出ます。この形は記録として残しています。${nn?.fix_reason ? `<br>訂正の理由：「${esc(nn.fix_reason)}」` : ''}</p></div>
      ${nx && nx.id !== r.id ? `<button class="btn primary" type="button" data-open="${nx.id}">いちばん新しい形を開く</button>` : ''}</section>`;
  }
  if (r.fix_of) {
    const o = R(r.fix_of), dif = o ? fixDiff(o, r) : [];
    const fs = r.status === 'ok' ? ['done', 'fixdone', '訂正済み'] : ['wait', 'back'].includes(r.status) ? ['ing', 'fixing', '訂正中'] : ['', 'no', '使われなかった訂正'];
    h += `<section class="panel fixcard ${fs[0]}"><div class="ph2"><h2>${icon('edit')}${o ? no(o) : ''} の訂正です<span class="lbl ${fs[1]} sm">${fs[2]}</span><span class="lbl info sm">もう一度決裁</span></h2>${o ? `<button class="btn sm text" type="button" data-open="${o.id}">訂正前の形を見る</button>` : ''}</div>
      <p class="sub" style="margin:4px 0 8px">${esc(P(r.filer_id).name)}さんが ${fmtAt(r.created_at)} に出しました。${r.status === 'ok' ? '決裁されたので、この形がいちばん新しい形です。' : r.status === 'wait' ? '決裁されるまでは、訂正前の形が有効です。' : r.status === 'back' ? '差し戻されています。決裁されるまでは、訂正前の形が有効です。' : 'この訂正は使われませんでした。訂正前の形が有効のままです。'}</p>
      <div class="fixwhy"><span class="fl">訂正の理由</span><p>${esc(r.fix_reason || '')}</p></div>
      ${dif.length ? diffTable(dif) : ''}</section>`;
  }
  const pf = r.status === 'ok' ? fixPending(r) : null;
  if (pf) {
    const pc = cur(pf);
    h += `<section class="alert fixing fixb"><span class="ai">${icon('edit')}</span><div class="ax"><b>この申請は、いま訂正中です（${no(pf)}）</b>
      <p>${pf.status === 'back' ? '訂正が差し戻されています。' : pc ? `いま ${esc(turnNames(pendingOf(pf, pc)))}の番です。` : ''}訂正が決裁されるまでは、この形が有効です。理由：「${esc(pf.fix_reason || '')}」</p></div>
      <button class="btn" type="button" data-open="${pf.id}">訂正を開く</button></section>`;
  }
  return h;
}
// 訂正のお願い：送る人は送るだけ（自分では直さない）。本人・上長には、届いたお願いと「訂正する」を出す（12/5）
function fixAskPanel(r) {
  if (!S.fixReady || r.status !== 'ok') return '';
  const asks = fixAsks(r);
  const list = asks.map(l => `<li><b>${esc(P(l.actor_id).name)}さん</b>（${fmtAt(l.at)}）「${esc(l.comment || '')}」</li>`).join('');
  if (canFix(r) && asks.length) return `<section class="alert back fixb fixreqb"><span class="ai">${icon('mail')}</span><div class="ax"><b>訂正のお願いが届いています</b><ul class="fixreql">${list}</ul>
    <p>「訂正する」から直すと、直したところを見せて、もう一度決裁をもらいます。</p></div><button class="btn primary" type="button" data-a="fix" data-id="${r.id}">${icon('edit')}訂正する</button></section>`;
  if (canFixAsk(r)) return `<details class="fixreq" data-id="${r.id}" ${S.fixReqOpen === r.id ? 'open' : ''}><summary>${icon('mail')}本人に訂正のお願いを送る<span class="sub">（${can('perm') ? '全体の管理者' : '届く部署'}から。直すのは本人です）</span></summary>
    ${asks.length ? `<p class="sub">これまでに送ったお願い</p><ul class="fixreql">${list}</ul>` : ''}
    <div class="row"><textarea id="fixReqNote" rows="2" maxlength="500" placeholder="例：日付が 11/26 になっていますが、打刻は 11/27 です。直して、もう一度決裁をもらってください。"></textarea>
    <button class="btn" type="button" data-a="fixReqSend" data-id="${r.id}">${icon('send')}お願いを送る</button></div></details>`;
  if (asks.length) return `<p class="fixask">${icon('mail')}訂正のお願いを送っています（${asks.map(l => `${esc(P(l.actor_id).name)}・${fmtDay(l.at)}`).join('、')}）。直すのは${esc(P(r.owner_id).name)}さん本人です。</p>`;
  return '';
}
// 訂正の履歴（元の申請 → 訂正1 → 訂正2 …）
function fixHist(r) {
  if (!S.fixReady) return '';
  const chain = fixBefore(r).concat([r]);
  let x = r, n = 0; while (x && n++ < 30) { const y = S.ringi.concat(S.ringiOld || []).find(z => z.fix_of === x.id); if (!y) break; chain.push(y); x = y; }
  if (chain.length < 2) return '';
  return `<section class="panel"><h2>訂正の履歴</h2><ol class="fixh">${chain.map((y, i) => `<li class="${y.id === r.id ? 'on' : ''}">
    <button type="button" class="link" data-open="${y.id}">${no(y)}</button>　${i ? `訂正${chain.length > 2 ? i : ''}` : '元の申請'}　${pill(y)}
    <span class="sub">${y.fix_of ? `${esc(P(y.filer_id).name)}・${fmtDay(y.created_at)}` : `${esc(P(y.owner_id).name)}・${fmtDay(y.created_at)}`}</span></li>`).join('')}</ol></section>`;
}
// 所属長本人の申請で、承認なしで通ったもの（12/16 あがさん。データの側の self_pass が記録に残す文で見分ける）
const selfPassed = r => r.status !== 'wait' && logOf(r.id).some(l => l.action === 'final' && /^所属長本人の申請なので/.test(l.text || ''));
function detail(r) {
  const route = routeOf(r.id);
  const c = cur(r);
  const mine = myTurn(r);
  const isOwner = isMine(r);
  const t = T(r.type_id);
  const owner = P(r.owner_id), filer = P(r.filer_id);
  let action = '';
  if (mine) {
    action = `<section class="panel actcard"><h2>あなたの番です（${esc(c.label)}として）</h2>
    ${c.mode === 'all' ? `<p class="sub" style="margin:4px 0 0">この段は<b>合議</b>です。${esc(names(c.approver_ids))} の全員が確認すると次へ進みます。${c.approver_ids.some(x => signedBy(r, x)) ? `確認済み：${esc(names(c.approver_ids.filter(x => signedBy(r, x))))}。` : ''}</p>`
      : c.approver_ids.length > 1 ? `<p class="sub" style="margin:4px 0 0">この段は ${esc(names(c.approver_ids))} のどなたか1人が承認すると次へ進みます。</p>` : ''}
    <label class="f" style="margin-top:14px"><span class="fl">コメント</span><textarea id="cm" rows="2" placeholder="例：見積もりを2社分そろえてください"></textarea><span class="phr">${CM_PHRASES.map(t => `<button type="button" class="chipbtn" data-a="cmPhrase" data-t="${esc(t)}">${esc(t)}</button>`).join('')}</span><span class="hint">承認のときはなくても大丈夫です。差し戻し・却下のときは理由を書いてください。</span></label>
    <div class="actbar inpanel"><button class="btn primary" type="button" data-a="approve" data-id="${r.id}">${icon('check')}${c.mode === 'all' ? '確認した（合議）' : '承認する'}</button><button class="btn" type="button" data-a="back" data-id="${r.id}">${icon('undo')}差し戻す</button>${canIchinin(r) ? `<button class="btn" type="button" data-a="ichinin" data-id="${r.id}">${icon('send')}理事長に一任</button>` : ''}<span class="sp"></span><button class="btn text danger" type="button" data-a="reject" data-id="${r.id}">却下する</button></div></section>`;
  } else if (seatGone(c)) {
    // いまの番の席が空（12/12）：だれも進められない。次の人が座ると、その人へ回る
    action = `<section class="panel infocard"><p style="margin:0"><b>いま ${esc(goneText(c))}</b>（${waitDays(r)}日）。次の人が席に座ると、その人へ回ります。それまでは進みません。${route.some(x => x.approver_ids.includes(S.me.id) && x.step_no > r.stage) ? 'あなたの番はこのあとです。' : ''}</p>
    ${isOwner ? '<p class="sub" style="margin:6px 0 0">急ぐときは、管理者に連絡してください。</p>' : ''}</section>`;
  } else if (c) {
    action = `<section class="panel infocard"><p style="margin:0"><b>いま ${esc(sanNames(pendingOf(r, c)))}の${c.mode === 'all' ? '確認の' : ''}番です</b>（${esc(c.label)}${c.mode === 'all' ? '・合議' : ''}・${waitDays(r)}日）。${c.mode === 'all' && c.approver_ids.some(x => signedBy(r, x)) ? `${esc(names(c.approver_ids.filter(x => signedBy(r, x))))}は確認済み。` : ''}${route.some(x => x.approver_ids.includes(S.me.id) && x.step_no > r.stage) ? 'あなたの番はこのあとです。' : ''}</p>
    ${isOwner ? `<p class="sub" style="margin:6px 0 0">${esc(sanNames(c.approver_ids))}の画面の「${finalsHere(r) && isChairStep(c) ? '決裁待ち' : '承認待ち'}」に出ています。${tri(`お試しで確かめるときは、ログアウトして <code>${pendingOf(r, c).map(i => esc(P(i).login)).join('</code> か <code>')}</code> で入り直してください。`)}</p>` : ''}
    ${S.extraReady && (isOwner || listPerm(r)) ? (() => { const last = logOf(r.id).filter(l => l.action === 'remind').pop();
      const recent = logOf(r.id).some(l => l.action === 'remind' && fmtSafe({}, 'sv-SE')(l.at) === todayYmd());   // 催促は1日に1回まで（12/13 あがさん。自動の催促が出た日も数える）
      return `<div class="row rmd"><button class="btn sm" type="button" data-a="remind" data-id="${r.id}" ${recent ? 'disabled' : ''}>${icon('bell')}催促のお知らせを送る</button>
        <span class="sub">${recent ? '今日はもう催促のお知らせが送られています（1日に1回まで）' : '3日止まると自動でも送られます（1日1回）'}</span></div>`; })() : ''}</section>`;
  } else if (r.status === 'back' && canEditFor(r)) {
    action = `<section class="alert back"><span class="ai">${icon('undo')}</span><div class="ax"><b>${esc(P(r.last_by).name)}さんから差し戻されました</b><p>「${esc(r.last_comment)}」</p></div><button class="btn primary" type="button" data-a="edit" data-id="${r.id}">直して出し直す</button></section>`;
  } else if (r.status === 'back') {
    action = `<section class="alert back"><span class="ai">${icon('undo')}</span><div class="ax"><b>申請した人（${esc(owner.name)}さん）が直して出し直すのを待っています</b><p>理由：「${esc(r.last_comment)}」</p></div></section>`;
  } else if (r.status === 'wd') {
    action = `<section class="alert no"><span class="ai">${icon('undo')}</span><div class="ax"><b>${esc(P(r.last_by).name)}さんが取り下げました</b>${r.last_comment ? `<p>理由：「${esc(r.last_comment)}」</p>` : '<p>決裁は要らなくなりました。</p>'}</div></section>`;
  } else if (r.status === 'no') {
    action = `<section class="alert no"><span class="ai">${icon('ban')}</span><div class="ax"><b>${esc(P(r.last_by).name)}さんが却下しました</b><p>理由：「${esc(r.last_comment)}」</p></div></section>`;
  }
  action = fixBanner(r) + (vbAny() && (myTag(t) || (S.vbox || []).some(x => x.ringi_id === r.id)) && !isOwner ? `<section class="panel mkcard"><div class="row"><span class="sub">自分用の印（ほかの人には見えません）</span>${markBtns(r)}${(S.vbox || []).filter(x => x.ringi_id === r.id).map(x => `<button type="button" class="btn text sm" data-vbunseen="${x.id}">未読に戻す</button>`).join('')}</div></section>` : '') + action;
  const okCancel = canCancelOk(r) && !fixPending(r);
  if (isOwner && (['wait', 'back'].includes(r.status) || okCancel) && S.flowReady && S.wdOpen) {
    action += okCancel ? `<section class="panel wdcard"><h2>決裁された届を取り消す</h2><p class="sub" style="margin:4px 0 10px">その日がまだ来ていないので取り消せます。取り消すと、勤務の記録と有給の残りは元に戻り、承認した人に知らせます。取り消した届は元に戻せません。</p>
      <label class="f"><span class="fl">理由<span class="opt">なくても大丈夫</span></span><textarea id="wdReason" rows="2" placeholder="例：予定が変わって出勤できるようになったため"></textarea></label>
      <div class="actbar inpanel"><button class="btn danger" type="button" data-a="withdraw" data-id="${r.id}">${icon('undo')}取り消す</button><button class="btn" type="button" data-a="wdOpen">やめる</button></div></section>`
    : `<section class="panel wdcard"><h2>この申請を取り下げる</h2><p class="sub" style="margin:4px 0 10px">要らなくなった申請を、決裁の前に取り下げます。取り下げた申請は元に戻せません（必要なら、新しく申請を書いて出し直します）。${r.status === 'wait' ? '回っていた先の人にも知らせます。' : ''}</p>
      <label class="f"><span class="fl">理由<span class="opt">なくても大丈夫</span></span><textarea id="wdReason" rows="2" placeholder="例：日程が変わったため"></textarea></label>
      <div class="actbar inpanel"><button class="btn danger" type="button" data-a="withdraw" data-id="${r.id}">${icon('undo')}取り下げる</button><button class="btn" type="button" data-a="wdOpen">やめる</button></div></section>`;
  }
  const details = r.details || [];
  const kv = [
    ['申請番号', `<span class="num">${no(r)}</span>`],
    ['種類', esc(r.type_name) + (kubunOf(r) ? `（${esc(kubunOf(r))}）` : '')],
    ['申請者', `${esc(owner.name)}（${esc(owner.dept)}）${viaText(r) ? `<span class="sub">${esc(viaText(r, true))}</span>` : ''}`],
    ['申請日', `<span class="num">${fmtAt(r.created_at)}</span>`],
    ['決裁日', decidedAt(r) ? `<span class="num">${fmtAt(decidedAt(r))}</span>` : '<span class="muted">—（まだ決裁されていません）</span>'],
    ...(r.due_date ? [['決裁の期限', dueTag(r) || `<span class="num">${md(r.due_date)}</span>`]] : []),
    ...(r.amount != null && t?.use_amount ? [['金額（税込）', `<b class="num">${yen(r.amount)}</b>`]] : []),
    ...details.filter(d => d.k !== 'summary' && d.k !== 'kubun').map(d => [esc(d.label), detailHtml(t, d)]),
    ...(r.body ? [[esc(t?.body_label || '内容'), `<span class="pre">${esc(r.body)}</span>`]] : []),
  ];
  if (t?.report) { const i = kv.findIndex(x => x[0] === '決裁日'); if (i >= 0) kv.splice(i, 1); const j = kv.findIndex(x => x[0] === '決裁の期限'); if (j >= 0) kv[j][0] = '理事会の日'; }
  // 承認の流れ（申請 → 各段 → 決裁）を横に並べた図
  const stateOf = i => route[i].ichinin === 'skip' ? 'skip' : route[i].stamped_by ? 'done' : (c && i === r.stage) ? 'now' : ((r.status === 'back' || r.status === 'no') && i === r.stage) ? 'stop' : 'todo';
  const node = (st, mark, label, who, when, tag = '') => `<li class="${st}"><span class="fd">${mark}</span><div class="fb"><div class="fl">${label}${tag}</div><div class="fw">${who}</div>${when ? `<div class="ft num">${when}</div>` : ''}</div></li>`;
  // 段ごとにかかった日数（前の段が終わってから、この段が終わるまで）と、申請からの日数（12/1）
  const span = (a, b) => { const d = Math.floor((Date.parse(b) - Date.parse(a)) / DAY); return d <= 0 ? 'その日のうち' : `${d}日`; };
  const doneAt = i => { for (let j = i - 1; j >= 0; j--) if (route[j].stamped_at) return route[j].stamped_at; return r.created_at; };
  const took = i => route[i].stamped_at ? `<span class="took">${span(doneAt(i), route[i].stamped_at)}かかった</span>` : '';
  const totalD = Math.floor(((decidedAt(r) ? Date.parse(decidedAt(r)) : Date.now()) - Date.parse(r.created_at)) / DAY);
  const cNow = c && r.status === 'wait' ? c : null;
  const daysLine = t?.report ? '' : `<p class="daysline">${icon('clock')}${r.status === 'ok' && decidedAt(r) ? `申請から決裁まで <b>${totalD <= 0 ? 'その日のうち' : totalD + '日'}</b>`
    : `申請から <b>${totalD}日</b>${cNow ? `・いま <b>${esc(cNow.label)}</b> で <b>${waitDays(r)}日</b> 止まっています` : ''}`}</p>`;
  const flow = `${daysLine}<ol class="flow">
    ${node('done', icon('send'), '申請', esc(owner.name), fmtAt(r.created_at))}
    ${route.map((s, i) => { const st = stateOf(i), fin = i === route.length - 1 && !t?.report && isChairStep(s); return node(st + (fin ? ' kes' : ''), fin && st !== 'stop' ? '決' : st === 'done' ? icon('check') : st === 'stop' ? '!' : st === 'skip' ? '－' : i + 1,
      esc(s.label) + (fin ? '（決裁）' : ''), s.mode === 'all' ? `${s.approver_ids.map(x => `${S.signs.some(g => g.ringi_id === r.id && g.step_no === s.step_no && g.staff_id === x) || s.stamped_by === x ? '✓' : ''}${esc(P(x).name)}`).join('・')}<span class="muted">（合議・全員）</span>` : seatGone(s) && !s.stamped_by ? `<span class="neg">（${seatSelf(s) ? '承認できる人がいません' : '席が空'}）</span>` : `${esc(names(s.approver_ids))}${s.approver_ids.length > 1 ? '<span class="muted">（どなたか1人）</span>' : ''}`,
      st === 'skip' ? '一任のため飛ばしました' : s.mode === 'all' && s.stamped_by ? `${fmtAt(s.stamped_at)} 全員の確認がそろう` : s.stamped_by ? `${fmtAt(s.stamped_at)} ${esc(P(s.stamped_by).name)}${s.ichinin === 'ichinin' ? '（理事長に一任）' : ''}${took(i)}` : st === 'now' ? `${waitDays(r)}日待っています` : '',
      st === 'now' ? '<span class="lbl wait">いまの番</span>' : st === 'stop' ? `<span class="lbl back">${r.status === 'back' ? '差し戻し' : '却下'}</span>` : fin && r.status === 'ok' ? '<span class="lbl ok">決裁しました</span>' : ''); }).join('')}
    ${route.length || t?.report ? '' : node(r.status === 'ok' ? 'done fin' : 'todo fin', icon('flag'), '決裁', r.status === 'ok' ? (selfPassed(r) ? '所属長本人の申請なので、承認なしで通りました' : '決裁されました（回る段なし）') : '回る段がないため、出すとそのまま決裁', decidedAt(r) ? fmtAt(decidedAt(r)) : '')}
  </ol>`;
  return `
  <div class="crumb"><button class="btn text sm" type="button" data-a="back2list">${icon('back')}一覧へ戻る</button></div>
  <section class="dhead">
    <div class="dmeta"><span class="num">${no(r)}</span>・${esc(r.type_name)}</div>
    <div class="dtitle"><h1>${esc(r.title)}</h1>${pill(r)}</div>
    <dl class="dfacts">
      <div><dt>申請者</dt><dd class="whowrap">${avatar(r.owner_id, 'sm')}${esc(owner.name)}<span class="sub">${esc(owner.dept)}</span></dd></div>
      <div><dt>申請日</dt><dd class="num">${fmtDay(r.created_at)}</dd></div>
      ${t?.report ? '' : `<div><dt>決裁日</dt><dd class="num">${decidedAt(r) ? fmtDay(decidedAt(r)) : '—'}</dd></div>`}
      ${r.amount != null && t?.use_amount ? `<div><dt>金額（税込）</dt><dd class="num big">${yen(r.amount)}</dd></div>` : ''}
      ${r.due_date ? `<div><dt>${t?.report ? '理事会の日' : '決裁の期限'}</dt><dd class="num">${md(r.due_date)}</dd></div>` : ''}
    </dl>
    <div class="dacts">
      ${S.mailReady ? `<button class="btn sm" type="button" data-a="mailAsk" data-id="${r.id}">${icon('mail')}この申請について聞く</button>` : ''}
      <button class="btn sm" type="button" data-a="print">${icon('print')}${t?.report ? '報告書を印刷（A4 1枚）' : a5Form(t) ? '届の形で印刷（A5 1枚）' : '紙の稟議書の形で印刷（A4 1枚）'}</button>
      ${repSummary(r) ? `<button class="btn sm" type="button" data-a="printSum">${icon('print')}数字のまとめを印刷（A4 1枚）</button>` : ''}
      ${canArrange(r) ? `<button class="btn sm" type="button" data-jump="tripP">${icon('plane')}旅行代理店に手配を頼む</button>` : ''}
      ${isOwner && ['wait', 'back'].includes(r.status) && S.flowReady ? `<button class="btn sm text danger" type="button" data-a="wdOpen" aria-expanded="${S.wdOpen}">${icon('undo')}取り下げる</button>` : ''}
      ${canFix(r) ? `<button class="btn sm" type="button" data-a="fix" data-id="${r.id}">${icon('edit')}訂正する（もう一度決裁）</button>` : ''}
      ${isOwner && canCancelOk(r) && !fixPending(r) && S.flowReady ? `<button class="btn sm text danger" type="button" data-a="wdOpen" aria-expanded="${S.wdOpen}">${icon('undo')}決裁された届を取り消す</button>` : ''}
    </div>
    ${fixAskPanel(r)}
  </section>
  ${t?.report ? '' : `<section class="panel"><h2>承認の流れ</h2>${flow}</section>`}
  <div class="dgrid">
    <div class="dmain">
      ${action}
      <section class="panel flush"><div class="panel-h"><h2>申請の内容</h2></div>
        <table class="kvt">${kv.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table></section>
      ${repSummary(r) ? `<section class="panel"><h2>数字のまとめ（${esc(repSummary(r).ym.replace('-', '年'))}月・出したときの数字）</h2>${repSumHtml(repSummary(r))}</section>` : ''}
      ${filesCard(r)}
      ${tripCard(r)}
      ${circCard(r)}
      ${t?.report ? '' : `<section class="panel"><h2>承認欄<span class="sub" style="font-size:13px;font-weight:400;margin-left:8px">右から順に回ります（印刷と同じ並び）</span></h2>
        ${route.length ? `<div class="stamps">${route.map((s, i) => s.mode === 'all' ? s.approver_ids.map(x => { const g = S.signs.find(y => y.ringi_id === r.id && y.step_no === s.step_no && y.staff_id === x);
            return `<div class="gogi"><div class="hd">${esc(s.label)}${i === route.length - 1 && isChairStep(s) ? '（決裁）' : ''}<span>合議</span></div><div class="bx ${c && i === r.stage && !g ? 'now' : ''}">${g ? `<div class="hanko">${g.by_id !== x ? '<span class="dai">代</span>' : ''}<span class="n">${esc(P(x).name.split(' ')[0])}</span><span class="d">${fmtDay(g.at)}</span><span style="font-size:10px">確認</span></div>` : c && i === r.stage ? '確認待ち' : (r.status === 'back' || r.status === 'no') && i === r.stage ? (r.status === 'back' ? '差し戻し' : '却下') : '順番待ち'}</div><div class="ft">${esc(P(x).name)}${g && g.by_id !== x ? `<br>（${esc(P(g.by_id).name)}が代わり）` : ''}</div></div>`; }).join('') : `<div class="${i === route.length - 1 && isChairStep(s) ? 'kes' : ''}"><div class="hd">${esc(s.label)}${i === route.length - 1 && isChairStep(s) ? '（決裁）' : ''}</div><div class="bx ${c && i === r.stage ? 'now' : ''}">${s.ichinin === 'skip' ? '<span class="muted">一任のため省略</span>' : s.ichinin === 'ichinin' && s.stamped_by ? `<div class="ichi"><span class="n">一任</span><span class="d">${fmtDay(s.stamped_at)}</span></div>` : s.stamped_by ? `<div class="hanko"><span class="n">${esc(P(s.stamped_by).name.split(' ')[0])}</span><span class="d">${fmtDay(s.stamped_at)}</span><span style="font-size:10px">承認</span></div>` : (c && i === r.stage ? 'いまの番' : (r.status === 'back' || r.status === 'no') && i === r.stage ? (r.status === 'back' ? '差し戻し' : '却下') : '順番待ち')}</div><div class="ft">${esc(names(s.approver_ids))}${s.approver_ids.length > 1 ? '<br>（どなたか1人）' : ''}</div></div>`).join('')}</div>` : `<p class="sub" style="margin:0">${selfPassed(r) ? '所属長本人の申請なので、所属長の印の段を省き、出したときにそのまま決裁になりました（12/16 の決まり）。' : '回る段がないため、出したときにそのまま決裁になりました。'}</p>`}
      </section>`}
    </div>
    <aside class="dside">
      ${fixHist(r)}
      <section class="panel"><h2>やり取りの記録</h2><p class="sub" style="margin:2px 0 8px">だれが・いつ・何をしたか（印刷も残ります）${fixBefore(r).length ? '。訂正前の形の分もいっしょに出しています' : ''}</p><ul class="timeline">
        ${fixBefore(r).concat([r]).flatMap(x => logOf(x.id).map(l => ({ ...l, from: x.id === r.id ? null : x }))).filter(l => !(l.from && l.action === 'fix')).sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id - b.id).map(l => `<li class="${l.action === 'remind' ? 'rmd' : ''}">${l.action === 'remind' ? `<span class="avt sm sys bell">${icon('bell')}</span>` : l.actor_id ? avatar(l.actor_id, 'sm') : `<span class="avt sm sys">${icon('org')}</span>`}<div><div>${l.from ? `<span class="lbl line sm" style="margin:0 4px 0 0">${no(l.from)}</span>` : ''}${esc(l.text)}</div>${l.comment ? `<div class="c">「${esc(l.comment)}」</div>` : ''}<div class="tt num">${fmtAt(l.at)}</div></div></li>`).join('')}
        ${c ? `<li class="pending"><span class="avt sm sys">${icon('clock')}</span><div><div class="sub">${seatGone(c) ? esc(goneShort(c)) + '（次の人が座るまで進みません）' : `${esc(c.label)}の番（${esc(names(c.approver_ids))}）`}</div></div></li>` : ''}
      </ul></section>
    </aside>
  </div>
  ${printDoc(r)}${faxDoc(r)}${sumDoc(r)}`;
}


// 紙の題名（12/3 あがさん「申請書の形で」）：一般の稟議は「稟議書」、届は「〇〇届」、ほかは「〇〇申請書」
function docTitle(r) {
  const t = T(r.type_id), nm = (r.type_name || t?.name || '').trim();
  if (t?.report) return '報 告 書';
  if (!nm || rcode(r) === 'ringi') return '稟 議 書';
  if (a5Form(t)) return esc(nm.replace(/届$/, '')) + '届';   // 12/15 有給休暇届・特別休暇届（用紙の題）
  if (/届(け出)?$/.test(nm)) return esc(nm.replace(/の?届け出$/, '届'));
  const m = /^(.+?)（(.+?)(の申請)?）$/.exec(nm);
  return m ? `${esc(m[1])} 申請書<small>（${esc(m[2])}）</small>` : `${esc(nm.replace(/の申請$/, ''))} 申請書`;
}
// 紙の稟議書の形（印刷のときだけ出る）。印の欄は右に申請者、左へ行くほど上の人。
function printDoc(r) {
  const t = T(r.type_id), owner = P(r.owner_id);
  const base = r, route = routeOf(r.id);
  const cell = (label, stamp, who) => `<td><div class="ph">${esc(label)}</div><div class="pb">${stamp}</div><div class="pw">${who}</div></td>`;
  const hk = (id, at, dai) => `<div class="hanko">${dai ? '<span class="dai">代</span>' : ''}<span class="n">${esc(P(id).name.split(' ')[0])}</span><span class="d">${fmtDay(at)}</span></div>`;
  const finNo = route.length ? route[route.length - 1].step_no : null, kl = s => s.label + (s.step_no === finNo && !t?.report && isChairStep(s) ? '（決裁）' : '');   // 「決裁」は理事長の段だけ（12/13）
  const cells = route.slice().reverse().flatMap(s => s.mode === 'all' ? s.approver_ids.slice().reverse().map(x => { const g = S.signs.find(y => y.ringi_id === base.id && y.step_no === s.step_no && y.staff_id === x);
      return cell(kl(s) + '（合議）', g ? hk(x, g.at, g.by_id !== x) : '', esc(P(x).name)); })
    : s.ichinin === 'skip' ? [cell(kl(s), '<span class="ichiskip">一任のため省略</span>', esc(names(s.approver_ids)))]
    : s.ichinin === 'ichinin' && s.stamped_by ? [cell(kl(s), `<div class="ichi"><span class="n">一任</span><span class="d">${fmtDay(s.stamped_at)}</span></div>`, esc(P(s.stamped_by).name) + '<br>（理事長に一任）')]
    : [cell(kl(s), s.stamped_by ? hk(s.stamped_by, s.stamped_at, false) : '',
    s.stamped_by ? esc(P(s.stamped_by).name) : esc(names(s.approver_ids)))]);
  cells.push(cell('申請者', hk(r.owner_id, r.created_at, false), esc(owner.name)));
  const circ = S.flowReady ? S.circ.filter(c => c.ringi_id === r.id).sort((a, b) => a.id - b.id) : [];
  const ccells = circ.map(c => cell('回覧', c.seen_at ? `<div class="hanko seen"><span class="n">${esc(P(c.staff_id).name.split(' ')[0])}</span><span class="d">${fmtDay(c.seen_at)}</span><span class="m">見</span></div>` : '', esc(P(c.staff_id).name)));
  const a5 = a5Form(t);   // 12/15 A5の届（有給休暇届・特別休暇届）
  const cw = n => `--cw:${Math.min(24, Math.floor((a5 ? 124 : 178) / Math.max(1, n)))}mm`;
  const report = !!t?.report;
  const kv = [
    ['件名', `<b>${esc(r.title)}</b>`], ['種類', esc(r.type_name) + (kubunOf(r) ? `（区分：<b>${esc(kubunOf(r))}</b>）` : '')],
    ['申請者', `${esc(owner.name)}（${esc(owner.dept)}・${esc(titleOf(owner))}）${viaText(r) ? `　${esc(viaText(r))}` : ''}`],
    ...(r.amount != null && t?.use_amount ? [['金額（税込）', `<b>${yen(r.amount)}</b>`]] : []),
    ...(r.details || []).filter(d => d.k !== 'summary' && d.k !== 'kubun' && !(a4Form(t) && ['contract', 'att_n'].includes(d.k))).map(d => [esc(d.label), detailHtml(t, d)]),
    ...(r.due_date ? [[report ? '理事会の日' : '決裁の期限', md(r.due_date)]] : []),
    [esc(t?.body_label || '内容'), `<span class="pre">${esc(r.body || '')}</span>`],
    ...(circ.some(c => c.comment) ? [['見た人のひとこと', circ.filter(c => c.comment).map(c => `${esc(P(c.staff_id).name)}：「${esc(c.comment)}」`).join('<br>')]] : []),
    ...(a4Form(t) ? ['contract', 'att_n'].flatMap(k => (r.details || []).filter(d => d.k === k)).map(d => [esc(d.label), detailHtml(t, d)]) : []),   // 12/12 契約書・見積もりの数は添付書類のすぐ上
    ['添付書類', filesOf(r.id).length ? filesOf(r.id).map(f => esc(fileLabel(f))).join('、') : 'なし'],
    ['状況', report ? `報告（${circ.filter(c => c.seen_at).length}/${circ.length}人が見た）` : `${STL[r.status] || ''}${decidedAt(r) ? `（${fmtAt(decidedAt(r))} 決裁）` : ''}`],
    ...(r.fix_of && S.fixReady ? [['訂正', `${no(R(r.fix_of) || { id: r.fix_of })} の訂正（${fixNth(r)}回目・もう一度決裁）${esc(P(r.filer_id).name)}・${fmtDay(r.created_at)}<br>理由：${esc(r.fix_reason || '')}${R(r.fix_of) ? `<br>直したところ：${fixDiff(R(r.fix_of), r).map(([k, a, b]) => `${esc(k)}（${esc(String(a || 'なし').slice(0, 30))} → ${esc(String(b || 'なし').slice(0, 30))}）`).join('、')}` : ''}`]] : []),
    ...(r.status === 'fx' ? [['訂正', `この形は訂正前です。${fixNewer(r) ? `${no(fixNewer(r))} に訂正されました` : ''}`]] : []),
  ];
  const cm = fixBefore(r).concat([r]).flatMap(x => logOf(x.id)).filter(l => l.comment && l.action !== 'fix');
  const d = new Date(Date.parse((base.id !== r.id ? base : r).created_at)); const dd = new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, year: 'numeric', month: 'long', day: 'numeric' }).format(d);
  const low = a4Form(t) && !report;   // 12/12 あがさん：物品購入は印の欄を紙のいちばん下に（書く画面・確かめる画面・印刷・保管で同じ形）
  const stampHtml = report ? '' : `<table class="pstamp" style="${cw(cells.length)}"><tr>${cells.join('')}</tr></table>`;
  return `<section class="printdoc pmain${low ? ' a4low' : ''}${a5 ? ' a5' : ''}" aria-hidden="true">
    <div class="pdtop"><div class="pdno">申請番号 ${no(r)}<br>申請日 ${dd}</div></div>
    ${r.fix_of && S.fixReady ? '<div class="pdfix">訂正あり</div>' : r.status === 'fx' ? '<div class="pdfix old">訂正前</div>' : ''}
    <div class="pdtitle ${docTitle(r).length > 8 ? 'long' : ''}">${docTitle(r)}</div>${a5 ? a5Lead(t) : ''}
    ${low ? '' : stampHtml}
    ${ccells.length ? `<div class="pdcirc"><span>${report ? '見た人（回覧）' : '回覧'}</span><table class="pstamp pcirc" style="${cw(ccells.length + 1)}"><tr>${ccells.join('')}</tr></table></div>` : ''}
    ${low ? a4GridHtml(t, { details: r.details || [], amount: r.amount, who: kv.find(([k]) => k === '申請者')[1], title: kv.find(([k]) => k === '件名')[1],
      amountHtml: r.amount != null ? `<b>${yen(r.amount)}</b>` : 'なし', body: kv.find(([k]) => k === esc(t?.body_label || '内容'))[1], files: kv.find(([k]) => k === '添付書類')[1],
      mid: kv.filter(([k]) => k === '決裁の期限'), after: kv.filter(([k]) => ['見た人のひとこと', '状況', '訂正'].includes(k)) })
    : `<table class="pkv">${a4Order(kv, t).map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>`}
    ${low ? stampHtml : ''}${a5 ? a5Notes(t) : ''}
    ${cm.length ? `<div class="pdh2">意見・コメント</div><ul class="pcm">${cm.map(l => `<li>${esc(l.text)}（${fmtAt(l.at)}）：「${esc(l.comment)}」</li>`).join('')}</ul>` : ''}
    <p class="pfoot">稟議・申請${tri('（お試し版）')}から印刷　${new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}${tri('　※架空のデータです')}</p>
  </section>`;
}

// ---- 書類の保管（12/3 あがさん）：申請はすべて、申請書の形（印つき）でA4・1枚に。表の印刷ではない。
// 画面でA4のまま見て、1件ずつ、またはまとめて（1件1枚）印刷・PDFにできる。見られるのは、ふだん見られる申請だけ。
const AR = { ym: '', type: '', st: 'ok', sel: new Set(), view: null };
// ほかの書類もここに並べられる（例：受付の日計表）。
// ARC_MORE.push({ key: 'nk', name: '受付の日計表', items: () => [{ id: 'nk:2026-12-01', title, sub, at: '2026-12-01', st: 'ok', pill: '<span ...>', doc: () => '<div class="printdoc pmain">…</div>' }] })
const ARC_MORE = [];
function arcAll() {
  const rg = S.ringi.map(r => ({ id: 'r' + r.id, rid: r.id, title: r.title, pill: pill(r), type: 't' + r.type_id, st: r.status,
    at: String(decidedAt(r) || r.created_at), sub: `${no(r)}・${esc(r.type_name)}・${esc(P(r.owner_id).name)}・${fmtDay(decidedAt(r) || r.created_at)}`, doc: () => printDoc(r) }));
  const more = ARC_MORE.flatMap(m => { try { return (m.items() || []).map(x => ({ ...x, type: 'x' + m.key, at: String(x.at || '') })); } catch (_) { return []; } });
  return rg.concat(more);
}
function arcList() {
  return arcAll().filter(x => (!AR.type || x.type === AR.type) && (AR.st === 'all' || x.st === AR.st) && (!AR.ym || x.at.slice(0, 7) === AR.ym))
    .sort((a, b) => b.at.localeCompare(a.at) || String(b.id).localeCompare(String(a.id), 'ja', { numeric: true }));
}
const arcItem = id => arcAll().find(x => x.id === id);
const onscreen = html => html.replace(/class="printdoc pmain((?: a4low)?(?: a5)?)"/, 'class="printdoc pmain$1 onscreen"').replace(' aria-hidden="true"', '');
VIEWS.archive = function () {
  const all = arcAll(), list = arcList(), yms = [...new Set(all.map(x => x.at.slice(0, 7)).filter(Boolean))].sort().reverse();
  const cur = AR.view && list.find(x => x.id === AR.view);
  [...AR.sel].forEach(id => { if (!list.some(x => x.id === id)) AR.sel.delete(id); });
  const types = S.types.map(t => ['t' + t.id, t.name]).concat(ARC_MORE.filter(m => !m.can || m.can()).map(m => ['x' + m.key, m.name]));   // 見られない人には種類も出さない
  return `${pageHead('書類の保管（A4）', '申請はすべて、申請書の形（印つき）でA4・1枚にできます。印刷の画面で「PDFに保存」を選ぶと、PDFで残せます。', `<button class="btn primary" type="button" data-a="arcPrint" ${AR.sel.size || list.length ? '' : 'disabled'}>${icon('print')}${AR.sel.size ? `選んだ ${AR.sel.size}件を印刷・PDF` : `表示中の ${list.length}件を印刷・PDF`}</button>`)}
  <section class="panel arcf"><div class="row">
    <label class="f"><span class="fl">月（決裁した月・まだなら申請した月）</span><select id="arcYm"><option value="">すべて</option>${yms.map(y => `<option value="${y}" ${AR.ym === y ? 'selected' : ''}>${+y.slice(0, 4)}年${+y.slice(5)}月</option>`).join('')}</select></label>
    <label class="f"><span class="fl">種類</span><select id="arcType"><option value="">すべて</option>${types.map(([v, nm]) => `<option value="${v}" ${AR.type === v ? 'selected' : ''}>${esc(nm)}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">状況</span><select id="arcSt">${[['ok', '決裁済み'], ['wait', '申請中'], ['back', '差し戻し'], ['no', '却下'], ['wd', '取り下げ'], ['all', 'すべて']].map(([k, l]) => `<option value="${k}" ${AR.st === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
  </div></section>
  <div class="arcw ${cur ? 'has-open' : ''}"><section class="panel flush arcl">
    <div class="arch"><label class="chk"><input type="checkbox" id="arcAll" ${list.length && list.every(x => AR.sel.has(x.id)) ? 'checked' : ''}> すべて選ぶ</label><span class="sub">${list.length}件</span></div>
    ${list.length ? `<ul class="arclist">${list.map(x => `<li class="${AR.view === x.id ? 'on' : ''}"><input type="checkbox" class="arcck" data-id="${x.id}" ${AR.sel.has(x.id) ? 'checked' : ''} aria-label="選ぶ"><button type="button" class="arci" data-a="arcView" data-id="${x.id}"><span class="arct"><b>${esc(x.title)}</b>${x.pill || ''}</span><span class="sub">${x.sub || ''}</span></button></li>`).join('')}</ul>` : emptyArt('この条件の書類はありません')}
  </section>
  <div class="arcp">${cur ? `<div class="arcbar"><button type="button" class="btn text sm arcback" data-a="arcBack">${icon('back')}一覧へ戻る</button><b>${esc(cur.title)}</b><button type="button" class="btn sm" data-a="arcPrint1" data-id="${cur.id}">${icon('print')}この1件を印刷・PDF</button>${cur.rid ? `<button type="button" class="btn sm text" data-open="${cur.rid}">申請を開く</button>` : ''}</div>
    <div class="a4wrap"><div class="a4${a5Doc(cur.doc()) ? ' a5' : ''}">${onscreen(cur.doc())}</div></div>` : `<section class="panel mempty">${emptyArt('左の一覧から選ぶと、A4の形で見られます')}</section>`}</div></div>
  <div class="pbatch" aria-hidden="true"></div>`;
};
// 12/15 A5の届の紙かどうか（画面の紙の大きさ・印刷の紙の大きさを分ける）
const a5Doc = html => /class="printdoc [^"]*\ba5\b/.test(html || '');
// 12/15 年末調整の用紙（国税庁の様式と同じ A4 横）
const landDoc = html => /class="printdoc [^"]*\bnmland-doc\b/.test(html || '');
// 書類をA4で印刷する入口（見本 → 印刷）。docs は '<div class="printdoc pmain">…</div>' の並び。1件1枚になる
function printA4(docs) { docs = docs.filter(Boolean); if (docs.length) printPreview(docs, () => arcPrintNow(docs)); }
function arcPrint(ids) { const all = arcAll(), its = ids.map(id => all.find(x => x.id === id)).filter(Boolean), docs = its.map(x => x.doc()).filter(Boolean);
  if (docs.length) printPreview(docs, () => { logPrint(its.map(x => x.rid)); arcPrintNow(docs); }); }
function arcPrintNow(docs) {
  let box = $('#view > .pbatch'); if (!box) { box = document.createElement('div'); box.className = 'pbatch'; box.setAttribute('aria-hidden', 'true'); $('#view').appendChild(box); }
  box.innerHTML = docs.join('');
  box.querySelectorAll('.printdoc').forEach(fitPrint);
  document.body.classList.add('pr-batch');
  const off = () => { document.body.classList.remove('pr-batch'); box.innerHTML = ''; window.removeEventListener('afterprint', off); };
  window.addEventListener('afterprint', off);
  window.print();
}
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'arcYm') { AR.ym = e.target.value; AR.view = null; render(); }
  else if (id === 'arcType') { AR.type = e.target.value; AR.view = null; render(); }
  else if (id === 'arcSt') { AR.st = e.target.value; AR.view = null; render(); }
  else if (id === 'arcAll') { const l = arcList(); if (e.target.checked) l.forEach(r => AR.sel.add(r.id)); else AR.sel.clear(); render(); }
  else if (e.target.classList?.contains('arcck')) { const x = e.target.dataset.id; if (e.target.checked) AR.sel.add(x); else AR.sel.delete(x); render(); }
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'arcView') { AR.view = t.dataset.id; render(); setTimeout(() => $('.arcp')?.scrollIntoView({ block: 'nearest' }), 0); }
  else if (a === 'arcBack') { AR.view = null; render(); }
  else if (a === 'arcPrint1') arcPrint([t.dataset.id]);
  else if (a === 'arcPrint') { const l = arcList().map(x => x.id); arcPrint(AR.sel.size ? l.filter(id => AR.sel.has(id)) : l); }
});

// ---- 組織図（カードを動かす看板の形）
// 動かした内容はすぐには決まらず「下書き」になる。確定する前に、回っている途中のどの稟議の担当が変わるかを見せる。
function orgSim() {
  const holder = Object.fromEntries(S.posts.map(p => [p.id, p.holder_id]));
  const dept = Object.fromEntries(S.staff.map(x => [x.id, x.dept_id]));
  const away = Object.fromEntries(S.posts.map(p => [p.id, !!p.away]));
  for (const g of S.orgDraft) for (const o of g.ops) {
    if (o.op === 'seat') {
      holder[o.post] = o.staff;
      const ps = S.posts.find(p => p.id === o.post);
      if (o.staff && ps.is_boss) dept[o.staff] = ps.dept_id;
    } else if (o.op === 'move') dept[o.staff] = o.dept;
    else if (o.op === 'away') away[o.post] = o.on;
    if (o.op === 'seat') away[o.post] = false;   // 別の人を座らせたら「不在」は外れる
  }
  return { holder, dept, away };
}
function orgDrop(person, from, target) {
  const sim = orgSim();
  const nm = id => P(id).name + 'さん';
  const ops = []; let text = '';
  if (target.type === 'seat') {
    const B = S.posts.find(p => p.id === target.id);
    if (sim.holder[B.id] === person) return;
    const Y = sim.holder[B.id];
    ops.push({ op: 'seat', post: B.id, staff: person });
    text = `${nm(person)}を ${postLabel(B)} に`;
    if (from.type === 'seat' && from.id !== B.id) {
      const A = S.posts.find(p => p.id === from.id);
      ops.push({ op: 'seat', post: A.id, staff: Y || null });
      text += Y ? `（${nm(Y)}は ${postLabel(A)} へ）` : `（${postLabel(A)} は空席に）`;
    } else if (Y) text += `（${nm(Y)}は席からはずれます）`;
  } else {
    const D = deptById(target.id);
    if (from.type === 'seat') {
      const A = S.posts.find(p => p.id === from.id);
      ops.push({ op: 'seat', post: A.id, staff: null });
      text = `${nm(person)}を ${D.name} の所属に（${postLabel(A)} は空席に）`;
    } else {
      if (sim.dept[person] === D.id) return;
      text = `${nm(person)}を ${D.name} の所属に`;
    }
    ops.push({ op: 'move', staff: person, dept: D.id });
  }
  S.orgDraft.push({ ops, text });
  S.orgPick = null;
  orgChanged();
}
let previewSeq = 0;
async function orgChanged() {
  const ops = S.orgDraft.flatMap(g => g.ops);
  S.orgPreview = ops.length ? { loading: true } : null;
  render();
  if (!ops.length) return;
  const seq = ++previewSeq;
  const { data, error } = await sb.rpc('org_preview', { p_ops: ops });
  if (seq !== previewSeq) return;
  S.orgPreview = error ? { error: error.message } : { items: data || [] };
  if (S.view === 'org' && !S.open) render();
}
function orgWarnings(sim) {
  // 所属長の席がある部署で、所属長の席がすべて空になるところ
  return S.depts.filter(d => {
    const seats = S.posts.filter(p => p.dept_id === d.id && p.is_boss);
    return seats.length && seats.every(p => !sim.holder[p.id]) && seats.some(p => p.holder_id);
  }).map(d => `${d.name}の所属長の席が空になります。${d.name}の稟議・申請は、一つ上の部署の長へ回ります。`)
  // 回る順番に入っている席（事務局長・診療支援局長・理事長など）が空になるところ（12/7 あがさん：空のあいだは申請を出せない）
  .concat(S.posts.filter(p => p.holder_id && !sim.holder[p.id]).map(p => {
    const ts = S.types.filter(t => t.in_use && stepsOf(t.id).some(st => (st.posts || []).includes(p.id))).map(t => t.name);
    return ts.length ? `${deptById(p.dept_id)?.name || ''} ${p.name}の席が空になります。この席を通る申請（${ts.join('・')}）は、席に人が入るまで出せなくなります。いまこの席で待っている申請も、次の人が座るまで止まります（前に座っていた人は承認できません）。` : '';
  }).filter(Boolean));
}

VIEWS.org = function () {
  const edit = can('org');
  const sim = orgSim();
  const touched = new Set(S.orgDraft.flatMap(g => g.ops.map(o => o.staff)).filter(Boolean));
  const card = (id, from) => {
    const x = P(id);
    const picked = S.orgPick && S.orgPick.person === id && S.orgPick.from === from;
    return `<div class="pcard ${edit ? 'can' : ''} ${touched.has(id) ? 'moved' : ''} ${picked ? 'picked' : ''}" ${edit ? `data-person="${id}" data-from="${from}" role="button" tabindex="0" aria-label="${esc(x.name)}さんを動かす"` : ''}><b>${esc(x.name)}</b><span>${esc(x.title)}</span></div>`;
  };
  const path = d => deptChain(d.id).slice().reverse().filter(id => deptById(id).parent_id).map(id => deptById(id).name).join(' ＞ ');
  const ops = S.orgDraft.flatMap(g => g.ops);
  const pv = S.orgPreview;
  const warns = orgWarnings(sim);
  return `
  ${pageHead('組織図', edit ? '職員のカードを動かして、席や所属を変えられます。' : '稟議・申請の「所属長」は、ここで決まった席に座っている人へ回ります。')}
  ${guide(edit
    ? '職員のカードを<b>マウスや指で動かして</b>、席に置いたり、ほかの部署へ移したりできます（カードを押して選び、置きたい所を押す動かし方もできます）。動かしただけではまだ決まりません。下に出る<b>「確定すると変わること」</b>を見てから「確定する」を押してください。'
    : '病院の組織図です。稟議・申請の「所属長」は、ここで決まった席に座っている人へ回ります。所属長がいないときは、一つ上の部署の長へ回ります。')}
  ${edit && (ops.length || S.orgPick) ? `<section class="panel draft">
    ${S.orgPick ? `<div class="pickbar">${esc(P(S.orgPick.person).name)}さんを選んでいます。置きたい席か部署を押してください。<button class="btn sm" type="button" data-a="orgUnpick">選ぶのをやめる</button></div>` : ''}
    ${ops.length ? `<h3>動かした内容（まだ決まっていません）</h3>
    <ol class="draftlist">${S.orgDraft.map(g => `<li>${esc(g.text)}</li>`).join('')}</ol>
    ${warns.map(w => `<div class="backnote small" style="margin-top:8px">${esc(w)}</div>`).join('')}
    <h3 class="sect">確定すると変わること</h3>
    ${!pv || pv.loading ? '<p class="muted small">調べています…</p>'
      : pv.error ? `<div class="errnote">${esc(pv.error)}</div>`
      : pv.items.length ? `${pv.items.some(i => !i.wd) ? `<p class="small" style="margin:0 0 6px">回っている途中の稟議・申請 <b>${pv.items.filter(i => !i.wd).length}件</b>の担当が変わります（もう押された印はそのまま残ります）。</p>` : ''}
        ${pv.items.some(i => i.wd) ? `<p class="small" style="margin:0 0 6px">部署が変わる人の申請中・差し戻し中の申請 <b>${pv.items.filter(i => i.wd).length}件</b>は、異動のため取り下げになります（本人に「新しい部署で出し直してください」と知らせます。12/13）。</p>` : ''}
        <ul class="affect">${pv.items.map(i => i.wd ? `<li><b>${esc(i.title)}</b>　${esc(i.who)}さんの申請：<b>異動のため取り下げ</b><span class="lbl back">取り下げ</span></li>`
          : `<li><b>${esc(i.title)}</b>　${esc(i.label)}：${esc(i.from)} → <b>${esc(i.to)}</b>${i.now ? '<span class="lbl wait">いまの番</span>' : '<span class="muted small">（このあとの段）</span>'}</li>`).join('')}</ul>`
      : '<p class="small muted" style="margin:0">回っている途中の稟議・申請への影響はありません。これから出すものから新しい組織図で回ります。</p>'}
    <div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-a="orgApply" ${!pv || pv.loading || pv.error ? 'disabled' : ''}>確定する</button><button class="btn" type="button" data-a="orgUndo">1つ戻す</button><button class="btn danger" type="button" data-a="orgClear">全部やめる</button></div>
    <div class="row orgplanrow"><label class="f"><span class="fl">または、日付を決めて前もって入れる（4月の異動など）</span><input type="date" id="orgOn" min="${todayYmd(1)}" value="${esc(S.orgOn || '')}"></label><button class="btn" type="button" data-a="orgPlan" ${!pv || pv.error ? 'disabled' : ''}>${icon('cal')}この日から変える（予約）</button></div>` : ''}
  </section>` : ''}
  ${edit ? orgPlanPanel() : ''}
  <div class="board ${edit ? 'editable' : ''}">
  ${S.depts.filter(d => d.parent_id != null).map(d => {
    const seats = S.posts.filter(p => p.dept_id === d.id);
    const seated = new Set(seats.map(p => sim.holder[p.id]).filter(Boolean));
    const members = S.staff.filter(x => sim.dept[x.id] === d.id && !seated.has(x.id));
    const pickOn = edit && S.orgPick ? 'pickon' : '';
    return `<section class="col"><div class="colhd"><b>${esc(d.name)}</b>${deptDepth(d.id) > 1 ? `<div class="small muted">${esc(path(d))}</div>` : ''}</div>
      ${seats.map(p => `<div class="slot ${pickOn} ${sim.away[p.id] ? 'away' : ''}" ${edit ? `data-drop="seat:${p.id}"` : ''}><span class="sl">${esc(p.name)}${sim.away[p.id] ? '<span class="lbl back awaytag">不在（飛ばす）</span>' : ''}</span>${sim.holder[p.id] ? card(sim.holder[p.id], 'seat:' + p.id) : '<div class="empty">空席</div>'}${edit && sim.holder[p.id] ? `<button class="btn text sm awaybtn" type="button" data-a="orgAway" data-post="${p.id}" data-on="${sim.away[p.id] ? '' : '1'}">${sim.away[p.id] ? '不在を戻す' : '長く不在にする'}</button>` : ''}</div>`).join('')}
      <div class="zone ${pickOn}" ${edit ? `data-drop="dept:${d.id}"` : ''}><span class="sl">所属</span>${members.map(x => card(x.id, 'dept:' + d.id)).join('') || '<div class="empty small">（だれもいません）</div>'}</div>
    </section>`;
  }).join('')}
  </div>`;
};

// ---- カードを動かす（マウス・指どちらも）
let drag = null;
const parseSpot = v => { const [type, id] = String(v).split(':'); return { type: type === 'seat' ? 'seat' : 'dept', id: +id }; };
document.addEventListener('pointerdown', e => {
  const c = e.target.closest('.pcard.can'); if (!c || e.button > 0) return;
  drag = { el: c, person: c.dataset.person, from: c.dataset.from, x: e.clientX, y: e.clientY, moved: false, ghost: null, over: null };
});
document.addEventListener('pointermove', e => {
  if (!drag) return;
  if (!drag.moved) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    drag.moved = true;
    const r = drag.el.getBoundingClientRect();
    drag.dx = drag.x - r.left; drag.dy = drag.y - r.top;
    drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('ghost'); drag.ghost.style.width = r.width + 'px';
    document.body.appendChild(drag.ghost); drag.el.classList.add('dragging'); document.body.classList.add('is-dragging');
  }
  e.preventDefault();
  drag.ghost.style.transform = `translate(${e.clientX - drag.dx}px, ${e.clientY - drag.dy}px)`;
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-drop]');
  if (under !== drag.over) { drag.over?.classList.remove('over'); under?.classList.add('over'); drag.over = under; }
  if (e.clientY < 70) window.scrollBy(0, -12); else if (e.clientY > innerHeight - 70) window.scrollBy(0, 12);
}, { passive: false });
function endDrag(e, cancel) {
  if (!drag) return;
  const d = drag; drag = null;
  d.ghost?.remove(); d.el.classList.remove('dragging'); document.body.classList.remove('is-dragging'); d.over?.classList.remove('over');
  if (cancel) return;
  if (d.moved) { if (d.over) orgDrop(d.person, parseSpot(d.from), parseSpot(d.over.dataset.drop)); return; }
  // 動かさずに離した：ほかの人を選んでいるなら、このカードのある所へ置く。そうでなければ押して選ぶ
  if (S.orgPick && S.orgPick.person !== d.person) {
    const spot = d.el.closest('[data-drop]');
    if (spot) { orgDrop(S.orgPick.person, parseSpot(S.orgPick.from), parseSpot(spot.dataset.drop)); return; }
  }
  const same = S.orgPick && S.orgPick.person === d.person && S.orgPick.from === d.from;
  S.orgPick = same ? null : { person: d.person, from: d.from };
  render();
}
document.addEventListener('pointerup', e => endDrag(e, false));
document.addEventListener('pointercancel', e => endDrag(e, true));
document.addEventListener('keydown', e => {
  const c = e.target.closest && e.target.closest('.pcard.can');
  if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const same = S.orgPick && S.orgPick.person === c.dataset.person; S.orgPick = same ? null : { person: c.dataset.person, from: c.dataset.from }; render(); }
});

// ---- 管理画面
VIEWS.admin = function () {
  if (!can('types')) return VIEWS.home();
  const routeTxt = t => stepsOf(t.id).map(s => s.label + (s.min_amount != null ? `（${yen(s.min_amount)}以上）` : '') + ((s.depts || []).length ? `（${s.depts.map(deptName).join('・')}の申請だけ）` : '') + (s.self_skip ? '（本人なら省く）' : '')).join(' → ');
  return `
  ${pageHead('種類と回る順番', '申請の種類と、だれの順に回るかを全体の管理者が決めます。')}
  ${guide('<b>種類ごとに、回る順番を全体の管理者が自分で変えられる</b>画面です（ほかの人に任せるときは「使える機能」で付けます）。規程が変わったときも、業者に頼まずにここで直せます。直した内容は<b>これから出すものから</b>使われ、回っている途中のものは変わりません。')}
  <section class="panel flush"><div class="panel-h"><h2>種類の一覧</h2>${can('types') ? `<button class="btn sm" type="button" data-a="addType">${icon('new')}種類を足す</button>` : ''}</div>
  <div class="dtable"><table class="plain"><thead><tr><th>種類の名前</th><th>回る順番</th><th>代わりに申請</th><th>使う</th></tr></thead><tbody>
  ${S.types.map(t => `<tr class="${can('types') ? 'click' : ''} ${S.adminSel === t.id ? 'sel' : ''}" ${can('types') ? `data-a="selType" data-id="${t.id}"` : ''}><td><b>${esc(t.name)}</b></td><td>${esc(routeTxt(t))}</td><td>${t.allow_proxy ? 'できる' : '—'}</td><td>${t.in_use ? '使う' : '使わない'}</td></tr>`).join('')}
  </tbody></table></div><p class="small muted pfoot">${can('types') ? '行を押すと中身を直せます。' : '回る順番を変えられるのは、全体の管理者だけです。'}</p></section>
  ${S.draft && can('types') ? adminEdit(S.draft) : ''}
  ${can('types') && S.procReady && S.hrReady ? procTagPanel() : ''}
  ${can('types') && (S.settings || []).length ? (() => { const rowsOf = g => S.settings.filter(x => (x.grp || 'gap') === g).map(x => `<label class="f setrow"><span class="fl">${esc(x.label)}</span><span class="row"><input id="set_${esc(x.key)}" inputmode="numeric" value="${esc(x.value)}" style="width:6em"> ${esc(x.unit || '分')}<button class="btn sm" type="button" data-a="setSave" data-k="${esc(x.key)}">変える</button></span></label>`).join('');
    return `<section class="panel"><h2>打刻と予定のずれ（何分から届を出してもらうか）</h2>
    <p class="small muted" style="margin:6px 0 12px">これより小さいずれは見逃します。変えると、すぐに全員の勤務の記録に使われます（仮の値）。</p>
    <div class="setrows">${rowsOf('gap')}</div></section>
    ${rowsOf('watch') ? `<section class="panel"><h2>働き方の見張りの決まり</h2><p class="small muted" style="margin:6px 0 12px">時間外の上限・勤務の間の休み・続けて勤務・夜勤・月末の本人確認の数字です。超えそうな人に印とお知らせが出ます（どれも仮の値。就業規則と36協定に合わせて直してください）。</p><div class="setrows">${rowsOf('watch')}</div></section>` : ''}
    ${can('perm') && rowsOf('sec') ? `<section class="panel" id="secSet"><h2>安全の決まり</h2><p class="small muted" style="margin:6px 0 12px">国のチェックリスト（厚生労働省・医療機関のサイバーセキュリティ対策チェックリスト）は、二要素認証を入れるまでは、パスワードを英字と数字をまぜた13文字以上にするよう求めています。8文字より短くはできません。変えられるのは全体の管理者だけで、変えたことは作業ログに残ります。新しく決める・変えるパスワードから使われます。</p><div class="setrows">${rowsOf('sec')}</div></section>` : ''}
    ${can('perm') && rowsOf('ai') ? `<section class="panel" id="aiSet"><h2>AI の回数の上限</h2><p class="small muted" style="margin:6px 0 12px">AI（Claude）を使う機能の回数の上限です。お金がかかりすぎないための歯止めです。変えられるのは全体の管理者だけで、変えたことは作業ログに残ります。</p><div class="setrows">${rowsOf('ai')}</div></section>` : ''}`; })() : ''}
`;
};
function adminEdit(d) {
  const seats = S.posts.filter(p => p.is_boss);
  return `<section class="panel" id="adm"><h2>${d.id ? `「${esc(d.name)}」を直す` : '新しい種類を足す'}</h2>
  <div class="form">
    <label class="f"><span class="fl">種類の名前</span><input id="adName" value="${esc(d.name)}"><span class="hint">${d.id && T(d.id)?.no_head ? `申請番号の頭の字は「${esc(T(d.id).no_head)}」のままです。名前やまとまりを変えても変わりません。` : '申請番号の頭の字は、足したときのまとまりで決まり、あとで名前を変えても変わりません。'}</span></label>
    <label class="f"><span class="fl">説明（申請の画面に出ます）</span><input id="adDesc" value="${esc(d.description)}"></label>
    <label class="f"><span class="fl">申請の画面でのまとまり</span><select id="adGrp">${[...new Set([...GRP_ORDER, 'その他', d.grp || 'その他'])].map(g => `<option ${g === (d.grp || 'その他') ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
    <div class="checks wide"><label><input type="checkbox" id="adProxy" ${d.allow_proxy ? 'checked' : ''}> 代わりに申請できる（親睦会など）</label><label><input type="checkbox" id="adUse" ${d.in_use ? 'checked' : ''}> 使う（使わなくなった種類は消さずにここを外します）</label></div>
  </div>
  <h3 class="sect">回る段</h3>
  <div class="stages">
  ${d.steps.map((s, i) => `<div class="stage" data-st="${i}">
    <div class="top"><span class="no">${i + 1}</span><input type="text" aria-label="段の名前" data-f="label" value="${esc(s.label)}">
      <span style="margin-left:auto" class="row"><button class="btn sm" type="button" data-a="stUp" data-i="${i}" ${i === 0 ? 'disabled' : ''} aria-label="上へ">↑</button><button class="btn sm" type="button" data-a="stDown" data-i="${i}" ${i === d.steps.length - 1 ? 'disabled' : ''} aria-label="下へ">↓</button><button class="btn sm danger" type="button" data-a="stDel" data-i="${i}">この段を消す</button></span></div>
    <div class="small muted">この段で印を押せる人（どなたか1人が押せば次へ）</div>
    <div class="checks"><label><input type="checkbox" data-f="boss" ${s.use_boss ? 'checked' : ''}> 申請した人の部署の上長</label>
      ${(d.fields || []).some(f => f.kind === 'dept') ? `<label><input type="checkbox" data-f="dkey" ${s.dept_key ? 'checked' : ''}> 申請で選んだ部署（${esc((d.fields.find(f => f.kind === 'dept' && (!s.dept_key || f.k === s.dept_key)) || {}).label || '')}）の上長</label>` : ''}
    <label title="打刻の修正・振替休日・住所や家族の変更届（12/16）"><input type="checkbox" data-f="self" ${s.self_skip ? 'checked' : ''}> 上長本人が出したときは、この段を省く（一つ上へ回さない。ほかに段がなければ承認なしで通る）</label>
    </div>
    <details ${s.posts.length ? 'open' : ''}><summary class="small">決まった席を選ぶ（事務局長・理事長など）${s.posts.length ? `：${esc(S.posts.filter(p => s.posts.includes(p.id)).map(postLabel).join('、'))}` : ''}</summary>
    <div class="checks" style="margin-top:6px">${seats.map(p => `<label><input type="checkbox" data-f="p" value="${p.id}" ${s.posts.includes(p.id) ? 'checked' : ''}> ${esc(postLabel(p))}<span class="muted small">（${p.holder_id ? esc(P(p.holder_id).name) : '空席'}）</span></label>`).join('')}</div></details>
    <div class="row small"><span class="muted">金額の条件：</span><input inputmode="numeric" data-f="min" value="${s.min_amount ?? ''}" placeholder="空ならいつも"> 円以上（税込）のときだけ回る</div>
    <details ${(s.depts || []).length ? 'open' : ''}><summary class="small">この段を通る部署${(s.depts || []).length ? `：${esc(s.depts.map(deptName).join('、'))}の申請だけ` : '：すべての部署'}</summary>
    <p class="small muted" style="margin:6px 0">選ぶと、その部署（下の部署も）から出た申請だけがこの段を通ります。何も選ばなければ、すべての部署の申請が通ります。例：診療支援局長の段で「看護部」だけを選ぶと、看護部以外の申請は診療支援局長を通りません。</p>
    <div class="checks">${S.depts.filter(x => x.parent_id && !isFacility(x) && deptChain(x.id).length <= 3).map(x => `<label><input type="checkbox" data-f="dp" value="${x.id}" ${(s.depts || []).includes(x.id) ? 'checked' : ''}> ${esc(deptPathName(x))}</label>`).join('')}</div></details>
  </div>`).join('')}
  </div>
  <div class="row" style="margin-top:12px"><button class="btn sm" type="button" data-a="stAdd">${icon('new')}段を足す</button></div>
  ${tagEdit(d)}
  ${fieldsEdit(d)}
  <div class="row foot"><button class="btn primary" type="button" data-a="saveType">保存する</button><button class="btn" type="button" data-a="cancelType">やめる</button></div>
  </section>`;
}
// 入職・退職の手続きの届く部署（12/12 あがさん。案14）：総務が入力して出した時点で（12/16）、その部署の人に知らせて見られるようにする（見るだけ）
function procTagPanel() {
  const row = k => { const on = S.procDepts.filter(x => x.kind === k).map(x => x.dept_id);
    const opts = S.depts.filter(x => x.parent_id && !isFacility(x) && !on.includes(x.id)).map(x => `<option value="${x.id}">${esc(deptPathName(x))}</option>`).join('');
    return `<div class="tagrow"><b style="min-width:5em">${k}の手続き</b>${on.length ? on.map(id => `<span class="lbl info">${esc(deptName(id))}<button class="btn text sm danger" type="button" data-a="procTagDel" data-k="${k}" data-d="${id}" aria-label="${k}の手続きから${esc(deptName(id))}を外す">外す</button></span>`).join(' ') : '<span class="small muted">届く部署はありません</span>'}
      <span class="row"><select class="procTagSel" data-k="${k}" aria-label="${k}の手続きに足す部署"><option value="">部署を選ぶ…</option>${opts}</select><button class="btn sm" type="button" data-a="procTagAdd" data-k="${k}">${icon('new')}足す</button></span></div>`; };
  return `<section class="panel" id="procTags"><h2>入職・退職の手続きの届く部署</h2>
  <p class="small muted" style="margin:6px 0 12px">総務が入職・退職の情報を入力して出した時点で、その部署の人にお知らせが届き、手続きの中身（総務が入力した住所なども。本人には見えません）を見られます。見るだけで、入力・確かめの印・終えるは総務がします。</p>
  <div class="tagrows">${row('入職')}${row('退職')}</div></section>`;
}
// 申請の欄を管理の画面から変える（12/13 改善案7。変えられるのは全体の管理者だけ。データの側の fields_save と同じ決まり）
const FIELD_KIND = { text: '文字', textarea: '長い文', date: '日付', time: '時刻', select: '選ぶ', rows: '明細', dept: '部署' };
const FIELD_LOCK_KEYS = new Set(['date', 'from', 'to', 'how', 'hours', 'in', 'out', 'kind', 'time', 'workday', 'leave_on', 'last_day',
  'buydept', 'kubun', 'pay', 'pay_how', 'payee', 'urgent', 'att_n', 'old', 'oldname', 'quote', 'med', 'contract',
  'dest', 'arrange', 'place', 'place_from', 'go_time', 'arrive', 'back_time', 'move', 'stay', 'hotel', 'purpose', 'with', 'who', 'reason']);
function fieldLock(d, f) {
  if (!f.k || /^new/.test(f.k)) return null;
  if (['rows', 'dept'].includes(f.kind)) return '明細・部署の欄';
  if ((d.fields || []).some(x => x.show && x.show.k === f.k)) return 'ほかの欄の出し方を決める欄';
  if (stepsOf(d.id).some(s => s.cond_key === f.k)) return '回る順番を決める欄';
  if (FIELD_LOCK_KEYS.has(f.k)) return '計算・印刷などに使う欄';
  return null;
}
function fieldsEdit(d) {
  if (!d.id || !isAdmin()) return '';
  const fs = d.fields || [];
  return `<h3 class="sect">申請の欄</h3>
  <p class="small muted" style="margin-top:0">欄の名前・説明・並び・必須・使う／使わないを変え、新しい欄を足せます。欄は消さず、使わなくなったら「使う」を外します（前の申請の中身はそのまま見られます）。
    計算・回る順番・印刷・勤怠に使う欄は、名前・説明・並びだけ変えられます。変えた欄は、これから出す申請から使われます。変えられるのは全体の管理者だけです。</p>
  <div class="dtable"><table class="plain fldt"><thead><tr><th>順</th><th>使う</th><th>必須</th><th>欄の名前</th><th>説明（書き方の例など）</th><th>種類</th></tr></thead><tbody>
  ${fs.map((f, i) => { const lk = fieldLock(d, f); return `<tr data-fl="${i}" class="${f.off ? 'off' : ''}"><td class="nowrap"><button class="btn text sm" type="button" data-a="fldUp" data-i="${i}" ${i ? '' : 'disabled'} aria-label="上へ">↑</button><button class="btn text sm" type="button" data-a="fldDown" data-i="${i}" ${i < fs.length - 1 ? '' : 'disabled'} aria-label="下へ">↓</button></td>
    <td><input type="checkbox" data-f="use" ${f.off ? '' : 'checked'} ${lk ? 'disabled' : ''} aria-label="${esc(f.label)}を使う"></td>
    <td><input type="checkbox" data-f="req" ${f.required ? 'checked' : ''} ${lk ? 'disabled' : ''} aria-label="${esc(f.label)}を必須にする"></td>
    <td><input data-f="label" value="${esc(f.label)}" maxlength="40" aria-label="欄の名前">${lk ? `<span class="sub">${esc(lk)}なので、使う・必須は変えられません</span>` : ''}${f.show && f.show.proxy ? '<span class="sub">代わりに申請するときだけ出る欄</span>' : f.show ? `<span class="sub">「${esc((fs.find(x => x.k === f.show.k) || {}).label || '')}」の答えで出る欄</span>` : ''}</td>
    <td><input data-f="hint" value="${esc(f.hint || '')}" maxlength="200" aria-label="説明"></td>
    <td class="small">${FIELD_KIND[f.kind] || esc(f.kind)}${f.kind === 'select' && (/^c_\d+$/.test(f.k) || /^new/.test(f.k)) ? `<input data-f="opts" value="${esc((f.options || []).join('、'))}" aria-label="答えの候補（、で区切る）" placeholder="候補を、で区切る">` : f.kind === 'select' ? `<span class="sub">${esc((f.options || []).slice(0, 4).join('・'))}${(f.options || []).length > 4 ? '…' : ''}</span>` : ''}</td></tr>`; }).join('')}
  </tbody></table></div>
  <div class="row fldadd"><label class="f"><span class="fl">足す欄の種類</span><select id="fldKind">${['text', 'textarea', 'date', 'time', 'select'].map(k => `<option value="${k}">${FIELD_KIND[k]}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">足す欄の名前</span><input id="fldLabel" maxlength="40"></label>
    <label class="f"><span class="fl">答えの候補（選ぶ欄だけ。、で区切る）</span><input id="fldOpts"></label>
    <button class="btn sm" type="button" data-a="fldAdd">${icon('new')}欄を足す</button></div>
  <div class="row" style="margin-top:8px"><span class="sp"></span><button class="btn primary" type="button" data-a="fieldsSave">欄を保存する</button></div>`;
}
function fieldsRead(d) {
  document.querySelectorAll('#adm .fldt tr[data-fl]').forEach(tr => { const f = d.fields[+tr.dataset.fl]; if (!f) return;
    const u = tr.querySelector('[data-f=use]'), r = tr.querySelector('[data-f=req]'), o = tr.querySelector('[data-f=opts]');
    if (u && !u.disabled) f.off = !u.checked; if (r && !r.disabled) f.required = r.checked;
    f.label = tr.querySelector('[data-f=label]').value; f.hint = tr.querySelector('[data-f=hint]').value;
    if (o) f.options = o.value.split(/[、,，\n]/).map(x => x.trim()).filter(Boolean); });
}
// 届く部署（12/6 あがさん）：組織図の部署をタグのように付け外しし、部署ごとにできることを選ぶ。見るだけで、印は押さない
function tagEdit(d) {
  if (!S.vbReady) return '';
  if (d.report) return `<h3 class="sect">届く部署</h3><p class="small muted">理事への報告は見られる人を限っているので、届く部署は付けられません。</p>`;
  const used = new Set(d.tags.map(x => x.dept_id));
  const opts = S.depts.filter(x => x.parent_id && !isFacility(x) && !used.has(x.id)).map(x => `<option value="${x.id}">${esc(deptPathName(x))}</option>`).join('');
  return `<h3 class="sect">届く部署</h3>
  <p class="small muted" style="margin-top:0">この種類を、決まった部署の人が見られるようにします。見るだけで、印は押しません（回る順番には入りません）。書き込み・訂正もできません。その部署の人だけで、下の部署には届きません。</p>
  <div class="tagrows">${d.tags.length ? d.tags.map((g, i) => `<div class="tagrow" data-tg="${i}"><span class="lbl info">${esc(deptName(g.dept_id))}</span>
    <label><input type="checkbox" data-f="notify" ${g.notify ? 'checked' : ''}> 決裁されたら、お知らせと受け箱に届く</label>
    <label><input type="checkbox" data-f="see_wait" ${g.see_wait ? 'checked' : ''}> 申請中も含めて、全部見て探せる</label>
    <label><input type="checkbox" data-f="early" ${g.early ? 'checked' : ''}> 申請が出た時点で知らせる（決裁の前。取りやめになったときも知らせる）</label>
    <button class="btn text sm danger" type="button" data-a="tagDel" data-i="${i}" aria-label="${esc(deptName(g.dept_id))}を外す">外す</button></div>`).join('') : '<p class="small muted">まだ届く部署はありません。</p>'}</div>
  <div class="row" style="margin-top:8px"><select id="tagAddSel" aria-label="足す部署"><option value="">部署を選ぶ…</option>${opts}</select><button class="btn sm" type="button" data-a="tagAdd">${icon('new')}届く部署を足す</button></div>`;
}
const deptPathName = x => deptChain(x.id).slice().reverse().filter(id => deptById(id).parent_id && !isFacility(deptById(id))).map(id => deptById(id).name).join(' ＞ ');
function draftFrom(t) {
  return { id: t.id, name: t.name, description: t.description, allow_proxy: t.allow_proxy, in_use: t.in_use, grp: t.grp, report: !!t.report,
    tags: tagsOf(t).map(x => ({ dept_id: x.dept_id, notify: x.notify, see_wait: x.see_wait, early: !!x.early })),
    fields: (t.fields || []).map(f => ({ ...f, options: f.options ? [...f.options] : f.options })),
    steps: stepsOf(t.id).map(s => ({ label: s.label, use_boss: s.use_boss, use_soumu: s.use_soumu, posts: [...s.posts], min_amount: s.min_amount,
      cond_key: s.cond_key || null, cond_vals: s.cond_vals ? [...s.cond_vals] : null, together: !!s.together, depts: [...(s.depts || [])], dept_key: s.dept_key || null, self_skip: !!s.self_skip })) };
}
function readDraft() {
  const d = S.draft; if (!d || !$('#adm')) return;
  d.name = $('#adName').value; d.description = $('#adDesc').value; d.grp = $('#adGrp').value; d.allow_proxy = $('#adProxy').checked; d.in_use = $('#adUse').checked;
  fieldsRead(d);
  document.querySelectorAll('#adm .tagrow').forEach(el => { const g = d.tags[+el.dataset.tg]; g.notify = el.querySelector('[data-f=notify]').checked; g.see_wait = el.querySelector('[data-f=see_wait]').checked; g.early = el.querySelector('[data-f=early]').checked; });
  document.querySelectorAll('#adm .stage').forEach(el => {
    const s = d.steps[+el.dataset.st];
    s.label = el.querySelector('[data-f=label]').value;
    s.use_boss = el.querySelector('[data-f=boss]').checked;
    const dk = el.querySelector('[data-f=dkey]');   // 申請で選んだ部署の上長（部署の異動の「新しい部署の所属長」。12/16）
    s.dept_key = dk && dk.checked ? (s.dept_key || ((d.fields || []).find(f => f.kind === 'dept') || {}).k || null) : null;
    s.self_skip = s.use_boss && el.querySelector('[data-f=self]').checked;   // 上長の段だけ（12/16）
    s.use_soumu = false;   // 「総務のだれか」はなくした（12/6）
    s.posts = [...el.querySelectorAll('[data-f=p]:checked')].map(x => +x.value);
    const mv = (el.querySelector('[data-f=min]').value || '').replace(/[^0-9]/g, '');
    s.min_amount = mv ? +mv : null;
    s.depts = [...el.querySelectorAll('[data-f=dp]:checked')].map(x => +x.value);
  });
}

// ---------------------------------------------------------------- 稟議の流れを広げる（期限・合議・回覧・購入の進み・出張の依頼書）
const dueLeft = r => r.due_date ? Math.round((atOf(r.due_date, '12:00') - atOf(todayYmd(), '12:00')) / DAY) : null;
function dueTag(r) {
  if (!r.due_date || r.status !== 'wait') return '';
  const n = dueLeft(r);
  return n < 0 ? `<span class="lbl back sm">期限 ${md(r.due_date)} 過ぎ</span>` : n <= 2 ? `<span class="lbl wait sm">期限 ${md(r.due_date)}${n === 0 ? '（今日）' : `（あと${n}日）`}</span>` : `<span class="lbl line sm">期限 ${md(r.due_date)}</span>`;
}

// 回覧（「見た」の印だけ）
function circCard(r) {
  if (!S.flowReady) return '';
  const list = S.circ.filter(c => c.ringi_id === r.id).sort((a, b) => a.id - b.id);
  const rep = isReport(r);
  const canAdd = rep ? isAdmin() : isMine(r) || listPerm(r) || routeOf(r.id).some(x => x.approver_ids.includes(S.me.id) || x.stamped_by === S.me.id);
  if (!list.length && !canAdd) return '';
  const mine = list.find(c => c.staff_id === S.me.id);
  const cand = S.staff.filter(x => !list.some(c => c.staff_id === x.id) && x.id !== r.owner_id);
  return `<section class="panel circ" id="circ"><div class="ph2"><h2>回覧 <span class="sub">${list.filter(c => c.seen_at).length}/${list.length}人が見ました</span></h2></div>
    <p class="sub" style="margin:4px 0 10px">${rep ? '理事長と経理課長に回っています。それぞれ「見た」とひとことを返します。理事会の2日前から、まだの人にお知らせが届きます。' : '決裁には加わらず、内容を知っておいてほしい人に回します。読んだら「見た」を押してもらいます。'}</p>
    ${mine && !mine.seen_at ? (rep ? `<div class="infobox col">${icon('eye')}<div><b>理事への報告です。読んだら「見た」を押してください</b><span class="sub">${r.due_date ? `${md(r.due_date)}（理事会）までにお願いします。` : ''}ひとことを残せます（なくても大丈夫です）。</span>
        <label class="f" style="margin-top:8px"><span class="vh">ひとこと</span><textarea id="circCm" rows="2" maxlength="300" placeholder="例：了解しました。理事会で質問します"></textarea></label></div>
        <button class="btn primary" type="button" data-a="circSeen" data-id="${r.id}">${icon('check')}見た</button></div>`
      : `<div class="infobox">${icon('eye')}<div><b>この申請はあなたに回覧されています</b><span class="sub">中身を読んだら「見た」を押してください。</span></div><button class="btn primary" type="button" data-a="circSeen" data-id="${r.id}">${icon('check')}見た</button></div>`) : ''}
    ${list.length ? `<ul class="circlist">${list.map(c => `<li>${avatar(c.staff_id, 'sm')}<span class="cn">${esc(P(c.staff_id).name)}<span class="sub">${esc(P(c.staff_id).dept)}</span></span>
      ${c.seen_at ? `<span class="lbl ok">${icon('check')}見た ${fmtAt(c.seen_at)}</span>` : '<span class="lbl wait">まだ</span>'}${c.comment ? `<span class="ccm">「${esc(c.comment)}」</span>` : ''}</li>`).join('')}</ul>` : ''}
    ${canAdd ? `<div class="row circadd"><label class="f"><span class="vh">回覧する人</span><select id="circWho"><option value="">回覧する人を選ぶ</option>${cand.map(x => `<option value="${x.id}">${esc(x.name)}（${esc(x.dept)}・${esc(titleOf(x))}）</option>`).join('')}</select></label>
      <button class="btn" type="button" data-a="circAdd" data-id="${r.id}">${icon('eye')}回覧に回す</button></div>` : ''}
  </section>`;
}
const myCirc = () => S.flowReady ? S.circ.filter(c => c.staff_id === S.me.id && !c.seen_at).map(c => R(c.ringi_id)).filter(Boolean) : [];
const isReport = r => !!T(r.type_id)?.report;


// ---------------------------------------------------------------- 出張：旅行代理店への手配（依頼書のPDF・FAX用の印刷・依頼のメール）
// メールはこちらからは送らない。依頼書のPDFを保存して、宛先・件名・本文の入ったいつものメールソフトを開く（PDFは自分で付けて送る）。
const wantsArrange = r => rcode(r) === 'trip' && ['旅行代理店に手配を頼む', '総務から業者に手配を頼む' /* 古いデータの言葉 */].includes(dval(r, 'arrange'));
// 申請した人・回る先の人（上長）・全体の管理者が頼める
const canArrange = r => wantsArrange(r) && r.status === 'ok'
  && (isMine(r) || isAdmin() || routeOf(r.id).some(x => x.approver_ids.includes(S.me.id) || x.stamped_by === S.me.id));
// 貼り直しの前に使う見本の宛先（架空。.example は送っても届かない）
const AGENTS_DEMO = [
  { id: -1, name: '〇〇トラベル 法人営業所（架空）', contact: '法人担当 御中', email: 'houjin@maru-travel.example', fax: '00-0000-0000', tel: '00-0000-0001', note: '出発の3日前までに依頼。見積もりはメールで届く', in_use: true },
  { id: -2, name: '△△ツーリスト 駅前支店（架空）', contact: '出張手配係 御中', email: 'tehai@sankaku-tourist.example', fax: '00-0000-1111', tel: '00-0000-1112', note: '飛行機の手配が得意', in_use: true }];
const agentList = () => (S.tripReady ? S.agents : AGENTS_DEMO).filter(a => a.in_use);
const tripAgent = () => agentList().find(a => a.id === S.tripAgentId) || agentList()[0] || null;
const HOSP = Object.assign({ name: '〇〇病院', tel: '00-0000-0201', fax: '00-0000-0299' }, CFG.hosp || {});   // はじめの値は架空。本番は config.js の hosp（病院の名前・電話・FAX）
const hmTxt = v => { const m = /^(\d{1,2}):(\d{2})/.exec(v || ''); return m ? `${+m[1]}時${+m[2] ? `${+m[2]}分` : ''}` : (v || ''); };
const ymdJa = v => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) return v || ''; const w = '日月火水木金土'[new Date(+m[1], +m[2] - 1, +m[3]).getDay()]; return `${+m[2]}月${+m[3]}日（${w}）`; };
// 依頼書と本文の両方で使う中身（申請の欄から）
function tripRows(r) {
  const o = P(r.owner_id), v = k => dval(r, k);
  const go = [ymdJa(v('from')), v('place_from') ? `${v('place_from')}から` : '', v('go_time') ? `${hmTxt(v('go_time'))}ごろ出発` : '', v('arrive') ? `現地に${hmTxt(v('arrive'))}までに着きたい` : ''].filter(Boolean).join('　');
  const back = [ymdJa(v('to')), v('back_time') ? `現地を${hmTxt(v('back_time'))}ごろ出たい` : ''].filter(Boolean).join('　');
  return [['出張する人', `${o.name}（${o.dept}・${titleOf(o)}）`], ['一緒に行く人', v('with')], ['行き先', v('dest')], ['用件', v('purpose')],
    ['行き', go], ['帰り', back], ['交通', v('move')], ['宿泊', v('stay') === 'あり' ? `あり${v('hotel') ? `（${v('hotel')}）` : ''}` : v('stay')],
    ['ご予算の目安', r.amount != null ? yen(r.amount) : '']].filter(([, x]) => x);
}
const tripFile = r => `出張手配の依頼書_${P(r.owner_id).name.replace(/\s+/g, '')}_${dval(r, 'from') || ''}出発_${no(r)}.pdf`;
function tripMail(r, a) {
  const me = P(S.me.id), o = P(r.owner_id);
  const subject = `【出張の手配のお願い】${o.name.replace(/\s+/g, '')}・${md(dval(r, 'from'))}〜${md(dval(r, 'to'))}・${dval(r, 'dest')}（${HOSP.name}）`;
  const body = [`${a ? `${a.name}\n${a.contact || 'ご担当者'}${/様|御中$/.test(a.contact || '') ? '' : ' 様'}` : ''}`, '',
    `いつもお世話になっております。${HOSP.name} ${me.dept}の${me.name}です。`,
    '下記の出張について、乗り物と宿の手配をお願いいたします。',
    `同じ内容の依頼書（PDF「${tripFile(r)}」）を添付しております。`, '',
    ...tripRows(r).map(([k, x]) => `■${k}：${x}`), '',
    '見積もりと予約の内容は、このメールへの返信でお知らせください。', 'どうぞよろしくお願いいたします。', '',
    '――――――――――', `${HOSP.name} ${me.dept} ${me.name}`, `電話 ${HOSP.tel}・FAX ${HOSP.fax}${tri('（架空）')}`, `（申請番号 ${no(r)}）`].join('\n');
  return { subject, body };
}
function faxDoc(r, ag) {
  if (!wantsArrange(r)) return '';
  const a = ag || tripAgent(), me = P(S.me.id);
  const kv = tripRows(r).map(([k, x]) => [k, esc(x)]).concat([['くわしい内容', `<span class="pre">${esc(r.body || '')}</span>`]]);
  const today = new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, year: 'numeric', month: 'long', day: 'numeric' }).format(new Date());
  return `<section class="printdoc fax" aria-hidden="true">
    <div class="pdtop"><div class="pdno">${today}<br>申請番号 ${no(r)}${decidedAt(r) ? `（${fmtDay(decidedAt(r))} 決裁）` : ''}</div></div>
    <div class="faxto">${esc(a ? a.name : '旅行代理店')} ${esc(a?.contact || '御中')}<br><span>${a?.fax ? `FAX ${esc(a.fax)}` : ''}${a?.fax && a?.email ? '・' : ''}${a?.email ? esc(a.email) : ''}</span></div>
    <div class="faxfrom">${HOSP.name} ${esc(me.dept)} ${esc(me.name)}<br>電話 ${HOSP.tel}・FAX ${HOSP.fax}${tri('（架空）')}</div>
    <div class="pdtitle">出張の手配のお願い</div>
    <p>いつもお世話になっております。下記の出張について、乗り物と宿の手配をお願いいたします。見積もりと予約の内容は、上の連絡先あてにご連絡ください。</p>
    <table class="pkv">${kv.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</table>
    <p class="pfoot">稟議・申請${tri('（お試し版）')}から作成${tri('　※架空の依頼書です。実際には送らないでください')}</p>
  </section>`;
}
// 申請の画面の「旅行代理店への手配」
function tripCard(r) {
  if (!canArrange(r)) return '';
  const as = agentList(), a = tripAgent();
  const done = logOf(r.id).filter(l => l.action === 'arrange');
  const m = a ? tripMail(r, a) : null;
  setTimeout(() => pdfLibs().catch(() => {}), 0);   // 押したときにすぐ作れるよう、先に読んでおく
  return `<section class="panel trip" id="tripP"><h2>${icon('plane')}旅行代理店への手配</h2>
    ${done.length ? `<p class="hint tdone">${icon('check')}もう頼んでいます：${done.map(l => `${esc(l.text)}（${fmtAt(l.at)}）`).join('／')}</p>` : ''}
    ${as.length ? `<div class="form">
      <label class="f"><span class="fl">頼む旅行代理店</span><select id="tripAg">${as.map(x => `<option value="${x.id}" ${x.id === a.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
        <span class="hint">${a.email ? `メール ${esc(a.email)}` : 'メールの宛先なし'}${a.fax ? `・FAX ${esc(a.fax)}` : ''}${a.note ? `<br>${esc(a.note)}` : ''}</span></label>
      <div class="f"><span class="fl">やり方</span><ol class="tsteps"><li>下の青いボタンで、<b>依頼書のPDFが保存</b>され、<b>宛先・件名・本文が入ったメール</b>が開きます</li><li>保存したPDF（<b>${esc(tripFile(r))}</b>）をメールに付けて送ります</li></ol></div>
    </div>
    <div class="actbar inpanel">${a.email ? `<button class="btn primary" type="button" data-a="tripMail" data-id="${r.id}">${icon('mail')}依頼書のPDFを保存して、メールを開く</button>` : ''}
      <button class="btn" type="button" data-a="tripFax" data-id="${r.id}">${icon('print')}依頼書をFAX用に印刷</button>
      <button class="btn text" type="button" data-a="tripPdf" data-id="${r.id}">${icon('file')}PDFだけ保存</button></div>
    ${m ? `<details class="tprev"><summary>メールの中身を見る・コピーする</summary>
      <p class="sub">メールが開かないとき（ブラウザでメールを使っているときなど）は、コピーして貼り付けてください。</p>
      <div class="tcp"><b>宛先</b><span>${esc(a.email || '')}</span><button class="btn sm text" type="button" data-a="tripCopy" data-what="to" data-id="${r.id}">${icon('copy')}コピー</button></div>
      <div class="tcp"><b>件名</b><span>${esc(m.subject)}</span><button class="btn sm text" type="button" data-a="tripCopy" data-what="subject" data-id="${r.id}">${icon('copy')}コピー</button></div>
      <div class="tcp"><b>本文</b><button class="btn sm text" type="button" data-a="tripCopy" data-what="body" data-id="${r.id}">${icon('copy')}コピー</button></div>
      <pre class="tbody">${esc(m.body)}</pre>
      <p id="tripLink" class="sub" hidden>メールが開かないときは <a id="tripHref" href="#">こちらを押す</a></p></details>` : ''}`
    : `<p class="sub">頼める旅行代理店がまだ登録されていません。${can('trip') && S.tripReady ? '「その他」の「旅行代理店」から足してください。' : '全体の管理者に登録を頼んでください。'}</p>`}
    ${!S.tripReady ? '<p class="small muted pfoot">いまは見本の宛先（架空）です。データの貼り直しのあとは、全体の管理者が「旅行代理店」の画面で宛先を足す・直せます。</p>' : ''}
  </section>`;
}
// PDFを作る道具（押したときだけ読む。表をそのまま絵にして、A4の紙にのせる）
const PDF_LIBS = ['vendor/html2canvas.min.js?v=1.4.1', 'vendor/jspdf.umd.min.js?v=4.2.1'];   // 外の置き場所からは読まず、この画面と同じ場所に置いたものを使う
let pdfLibsP = null;
function pdfLibs() {
  if (!pdfLibsP) pdfLibsP = Promise.all(PDF_LIBS.map(u => new Promise((ok, ng) => { const x = document.createElement('script'); x.src = u; x.onload = ok; x.onerror = () => { pdfLibsP = null; ng(new Error('load')); }; document.head.appendChild(x); })));
  return pdfLibsP;
}
async function tripPdfBlob(r, ag) {
  await pdfLibs();
  const box = document.createElement('div');
  box.innerHTML = faxDoc(r, ag);
  const el = box.firstElementChild; el.removeAttribute('aria-hidden'); el.classList.add('measure', 'topdf');
  Object.assign(el.style, { display: 'block', position: 'absolute', left: '-10000px', top: '0', width: `${182 * MM}px`, background: '#fff', padding: '0' });
  document.body.appendChild(el);
  try {
    const cv = await window.html2canvas(el, { scale: 2, backgroundColor: '#ffffff', logging: false });
    const pdf = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' });
    let w = 182, h = cv.height * w / cv.width;
    if (h > 269) { w = w * 269 / h; h = 269; }
    pdf.addImage(cv.toDataURL('image/jpeg', 0.92), 'JPEG', (210 - w) / 2, 14, w, h);
    pdf.setProperties({ title: '出張の手配のお願い' });
    return pdf.output('blob');
  } finally { el.remove(); }
}
function saveBlob(blob, name) {
  const u = URL.createObjectURL(blob), x = document.createElement('a');
  x.href = u; x.download = name; document.body.appendChild(x); x.click(); x.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
const mailtoOf = (to, m) => `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body.replace(/\n/g, '\r\n'))}`;
async function tripLog(r, how, a) {
  if (!S.tripReady || !a || a.id < 0) return;
  const { error } = await sb.rpc('trip_request_made', { p_ringi: r.id, p_agent: a.id, p_how: how });
  if (!error) { await loadAll(); render(); }
}
async function tripAct(a, r, d) {
  const ag = tripAgent(); if (!ag) return;
  if (a === 'tripCopy') {
    const m = tripMail(r, ag), txt = d.what === 'to' ? ag.email : m[d.what];
    try { await navigator.clipboard.writeText(txt); toast('コピーしました'); } catch { toast('コピーできませんでした。文を選んでコピーしてください'); }
    return;
  }
  if (a === 'tripFax') { doPrint('fax'); tripLog(r, 'fax', ag); return; }
  if (S.busy) return;
  // 作っている間に代理店を変えられても、PDF・宛先・記録が同じ代理店になるよう、ここで決めた ag だけを使う
  S.busy = true; document.body.classList.add('busy'); const sel = $('#tripAg'); if (sel) sel.disabled = true; toast('依頼書のPDFを作っています…');
  let blob = null;
  try { blob = await tripPdfBlob(r, ag); } catch { toast('PDFを作れませんでした。つながりを確かめるか、「依頼書をFAX用に印刷」で「PDFに保存」を選んでください'); }
  finally { S.busy = false; document.body.classList.remove('busy'); if (sel) sel.disabled = false; }
  if (!blob) return;
  saveBlob(blob, tripFile(r));
  if (a === 'tripPdf') { toast(`保存しました：${tripFile(r)}`); return; }
  const href = mailtoOf(ag.email, tripMail(r, ag));
  const x = document.createElement('a'); x.href = href; document.body.appendChild(x); x.click(); x.remove();
  toast('PDFを保存して、メールを開きました。保存したPDFを付けて送ってください');
  await tripLog(r, 'mail', ag);
  const l = $('#tripLink'), h = $('#tripHref'); if (l && h) { h.href = href; l.hidden = false; }
}

// ---------------------------------------------------------------- 旅行代理店の登録（「旅行代理店の登録」を使える人）
VIEWS.agents = function () {
  if (!S.tripReady || !can('trip')) return VIEWS.home();
  const e = S.agentEdit, cur = typeof e === 'number' ? S.agents.find(x => x.id === e) : null;
  const form = e ? `<section class="panel" id="agFormP"><h2>${cur ? '旅行代理店を直す' : '旅行代理店を足す'}</h2>
    <form id="agForm" class="form" data-id="${cur ? cur.id : ''}">
      <label class="f"><span class="fl">会社の名前<span class="req">※必須</span></span><input id="agName" required maxlength="100" value="${esc(cur?.name || '')}" placeholder="例：〇〇トラベル 〇〇支店"></label>
      <label class="f"><span class="fl">担当<span class="opt">なくてもよい</span></span><input id="agContact" maxlength="100" value="${esc(cur?.contact || '')}" placeholder="例：法人担当 御中"></label>
      <label class="f"><span class="fl">メールの宛先</span><input id="agEmail" type="email" maxlength="200" value="${esc(cur?.email || '')}" placeholder="例：houjin@example.co.jp"><span class="hint">メールかFAXの、どちらかは入れてください</span></label>
      <label class="f"><span class="fl">FAX</span><input id="agFax" inputmode="tel" maxlength="40" value="${esc(cur?.fax || '')}"></label>
      <label class="f"><span class="fl">電話<span class="opt">なくてもよい</span></span><input id="agTel" inputmode="tel" maxlength="40" value="${esc(cur?.tel || '')}"></label>
      <label class="f"><span class="fl">メモ<span class="opt">なくてもよい</span></span><input id="agNote" maxlength="300" value="${esc(cur?.note || '')}" placeholder="例：出発の3日前までに依頼"></label>
      <label class="f wide ckrow"><input id="agUse" type="checkbox" ${!cur || cur.in_use ? 'checked' : ''}> 出張の申請で選べるようにする</label>
      <div class="actbar inpanel wide"><span class="sp"></span><button class="btn" type="button" data-a="agClose">やめる</button><button class="btn primary" type="submit">保存</button></div>
    </form></section>` : '';
  return `${pageHead('旅行代理店', '決裁された出張の申請から、ここに登録した旅行代理店あてに、依頼書（PDF・FAX用）と依頼のメールを作れます。メールはこのシステムからは送らず、いつものメールソフトで送ります。', `<button class="btn primary" type="button" data-a="agNew">${icon('new')}足す</button>`)}
  ${form}
  <section class="panel flush"><div class="dtable"><table class="plain"><thead><tr><th>会社の名前・担当</th><th>メール</th><th>FAX・電話</th><th>メモ</th><th></th></tr></thead><tbody>
    ${S.agents.map(x => `<tr class="${x.in_use ? '' : 'muted'}"><td><b>${esc(x.name)}</b><span class="sub">${esc(x.contact)}</span>${x.in_use ? '' : '<span class="lbl sm">使っていない</span>'}</td><td>${esc(x.email)}</td><td class="num">${x.fax ? `FAX ${esc(x.fax)}` : ''}${x.tel ? `<span class="sub">電話 ${esc(x.tel)}</span>` : ''}</td><td>${esc(x.note)}</td>
      <td class="r"><button class="btn sm" type="button" data-a="agEdit" data-ag="${x.id}">直す</button></td></tr>`).join('') || '<tr><td colspan="5" class="muted">まだありません</td></tr>'}
  </tbody></table></div></section>`;
};
document.addEventListener('change', e => { if (e.target.id === 'tripAg') { S.tripAgentId = +e.target.value; render(); } });
document.addEventListener('change', e => { if (e.target.id === 'vbYm') { VB.ym = e.target.value; render(); } });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'agForm') return;
  e.preventDefault();
  const v = id => $('#' + id).value;
  const ok = await rpc('agent_save', { p_id: +e.target.dataset.id || null, p_name: v('agName'), p_contact: v('agContact'), p_email: v('agEmail'), p_fax: v('agFax'), p_tel: v('agTel'), p_note: v('agNote'), p_in_use: $('#agUse').checked }, '保存しました');
  if (ok) { S.agentEdit = null; render(); }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t || t.disabled) return;
  const a = t.dataset.a;
  if (a === 'agNew') { S.agentEdit = 'new'; render(); setTimeout(() => $('#agName')?.focus(), 0); return; }
  if (a === 'agEdit') { S.agentEdit = +t.dataset.ag; render(); setTimeout(() => $('#agFormP')?.scrollIntoView({ block: 'start' }), 0); return; }
  if (a === 'agClose') { S.agentEdit = null; render(); return; }
  if (/^trip(Mail|Pdf|Fax|Copy)$/.test(a)) { const r = R(+t.dataset.id); if (r) await tripAct(a, r, t.dataset); }
});

// 印刷の紙を、必ずA4 1枚に収める（長いときは全体を少し小さくする）
const MM = 96 / 25.4;
function fitPrint(el) {
  if (!el) return;
  el.style.zoom = '';
  const box = el.cloneNode(true);
  box.removeAttribute('aria-hidden');
  const a5 = el.classList.contains('a5');   // 12/15 A5の届：A5（148×210mm）の紙に収める
  const land = el.classList.contains('nmland-doc');   // 12/15 年末調整の用紙：A4 横（297×210mm）の紙に収める
  Object.assign(box.style, { display: 'block', position: 'absolute', left: '-10000px', top: '0', width: `${(a5 ? 128 : land ? 281 : 182) * MM}px`, visibility: 'hidden', zoom: '1' });
  box.classList.add('measure');
  document.body.appendChild(box);
  const h = box.scrollHeight;
  box.remove();
  const z = Math.min(1, ((a5 ? 188 : land ? 192 : 262) * MM) / Math.max(1, h));
  el.style.zoom = z < 1 ? String(Math.floor(z * 1000) / 1000) : '';
  el.dataset.fit = z < 1 ? Math.round(z * 100) + '%' : '100%';
}
// 印刷の前に、いちど画面で見てもらう（12/3 あがさん）。「印刷する」を押してから印刷の画面を出す
// 画面のA4は、置き場所の幅に合わせて縮めて、紙1枚がそのまま見えるようにする
function fitA4() {
  document.querySelectorAll('.a4wrap .a4, .pvpages .a4').forEach(el => {
    el.style.zoom = '';
    const box = el.parentElement; const cs = getComputedStyle(box);
    const room = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const z = Math.min(1, room / el.offsetWidth);
    if (z < 1) el.style.zoom = String(Math.floor(z * 1000) / 1000);
  });
}
window.addEventListener('resize', () => requestAnimationFrame(fitA4));
function printPreview(pages, go) {
  let ov = $('#pvov'); if (!ov) { ov = document.createElement('div'); ov.id = 'pvov'; ov.className = 'pvov'; document.body.appendChild(ov); }
  const n5 = pages.filter(a5Doc).length, nl = pages.filter(landDoc).length, sz = [pages.length - n5 - nl ? `A4 ${pages.length - n5 - nl}枚` : '', nl ? `A4横 ${nl}枚` : '', n5 ? `A5 ${n5}枚` : ''].filter(Boolean).join('・');
  ov.innerHTML = `<div class="pvbar"><b>${icon('print')}印刷の前に確かめてください（${sz}）</b><span class="sub">印刷の画面で「PDFに保存」を選ぶと、PDFで残せます。</span><span class="sp"></span>
    <button type="button" class="btn" data-a="pvClose">やめる</button><button type="button" class="btn primary" data-a="pvGo">${icon('print')}印刷する・PDFにする</button></div>
    <div class="pvpages">${pages.map((h, i) => `<div class="a4${a5Doc(h) ? ' a5' : landDoc(h) ? ' land' : ''}"><span class="pvno">${i + 1}／${pages.length}</span>${h.replace(/class="printdoc /, 'class="printdoc onscreen ').replace(/ aria-hidden="true"/, '')}</div>`).join('')}</div>`;
  ov.querySelectorAll('.printdoc').forEach(fitPrint); fitA4();
  ov.hidden = false; document.body.classList.add('pv-open');
  PV_GO = go; ov.querySelector('[data-a=pvGo]').focus();
}
let PV_GO = null;
function pvClose() { const ov = $('#pvov'); if (ov) { ov.hidden = true; ov.innerHTML = ''; } document.body.classList.remove('pv-open'); }
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a=pvGo],[data-a=pvClose]'); if (!t) return;
  const go = PV_GO; pvClose(); PV_GO = null;
  if (t.dataset.a === 'pvGo' && go) go();
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#pvov') && !$('#pvov').hidden) { pvClose(); PV_GO = null; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.moreOpen) { S.moreOpen = false; render(); $('.tmore')?.focus(); } if (e.key === 'Escape' && S.dd) { const k = S.dd; S.dd = null; render(); $(`.tdd[data-k="${k}"]`)?.focus(); } });
function doPrint(kind) {
  const el = $(kind === 'fax' ? '.printdoc.fax' : kind === 'sum' ? '.printdoc.psum' : '.printdoc.pmain');
  if (!el) return;
  fitPrint(el);
  const rid = kind === 'main' && S.open ? S.open : null;
  printPreview([el.outerHTML], () => { if (rid) logPrint([rid]); doPrintNow(kind); });
}
function doPrintNow(kind) {
  document.body.classList.toggle('pr-fax', kind === 'fax');
  document.body.classList.toggle('pr-sum', kind === 'sum');
  fitPrint($(kind === 'fax' ? '.printdoc.fax' : kind === 'sum' ? '.printdoc.psum' : '.printdoc.pmain'));
  // 印刷の画面を閉じたら元に戻す（すぐ戻ると、印刷を待たない端末で別の紙が出るため）
  const off = () => { document.body.classList.remove('pr-fax', 'pr-sum'); window.removeEventListener('afterprint', off); };
  window.addEventListener('afterprint', off);
  window.print();
}

// ---------------------------------------------------------------- 勤怠の見張り（時間外の上限・深夜・勤務の間・休憩）
// 値は一般的な法令に合わせた仮の値（データの側と同じ）。
const OT = { get month() { return SETV('ot_month_h', 45) * 60; }, get monthWarn() { return Math.round(this.month * 0.8); }, get year() { return SETV('ot_year_h', 360) * 60; }, get yearWarn() { return Math.round(this.year * 5 / 6); }, special: 720 * 60, avg: 80 * 60, cap: 100 * 60, docMonthWarn: 80 * 60, docYear: 960 * 60, docYearWarn: 800 * 60 };
const isDoc = sid => P(sid).title === '医師';
function otMonth(sid, ym) {
  const h = S.otHist.find(x => x.staff_id === sid && x.ym === ym);
  // 要る分だけ読んでいるとき（12/12）：決裁された時間外の月ごとの合計は、データの側で足したもの（所属長がまとめて出した自分の分は、前と同じく別に足す）
  if (S.otSums) return (h ? h.minutes : 0) + num((S.otSums[sid] || {})[ym])
    + (S.otMine || []).filter(r => r.owner_id === sid && r.status === 'ok' && wkind(r) === 'ot' && dval(r, 'date').startsWith(ym)).reduce((a, r) => a + otLen(r), 0);
  return (h ? h.minutes : 0) + workReqs().filter(r => r.owner_id === sid && r.status === 'ok' && wkind(r) === 'ot' && dval(r, 'date').startsWith(ym)).reduce((a, r) => a + otLen(r), 0);
}
const ymAdd = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`; };
function otStat(sid) {
  const ym = todayYmd().slice(0, 7), fy = curFy();
  const months = []; for (let x = `${fy}-04`; x <= ym; x = ymAdd(x, 1)) months.push([x, otMonth(sid, x)]);
  const m = otMonth(sid, ym), prev = otMonth(sid, ymAdd(ym, -1));
  const year = months.reduce((a, [, v]) => a + v, 0);
  const n45 = months.filter(([, v]) => v > OT.month).length;
  const last = [0, 1, 2, 3, 4, 5].map(i => otMonth(sid, ymAdd(ym, -i)));
  let avg = 0, avgK = 0; for (let k = 2; k <= 6; k++) { const a = last.slice(0, k).reduce((x, y) => x + y, 0) / k; if (a > avg) { avg = a; avgK = k; } }
  const doc = isDoc(sid);
  const level = doc ? (m >= OT.cap || year >= OT.docYear ? 'over' : m >= OT.docMonthWarn || year >= OT.docYearWarn ? 'warn' : 'ok')
    : (m >= OT.cap || year > OT.special || avg > OT.avg || n45 > 6 ? 'over' : m > OT.month || year > OT.year ? 'over1' : m >= OT.monthWarn || year >= OT.yearWarn ? 'warn' : 'ok');
  return { m, prev, year, n45, avg: Math.round(avg), avgK, months, doc, level };
}
const OT_LV = { over: ['back', '上限を超えています'], over1: ['back', '原則の上限を超えています'], warn: ['wait', '上限に近づいています'], ok: ['ok', '範囲内'] };
const otLimitText = st => st.doc ? '医師（A水準）：月100時間未満・年960時間（仮）' : `原則 月${OT.month / 60}時間・年${OT.year / 60}時間、特別条項 月100時間未満・2〜6か月平均80時間・年720時間、45時間超は年6回まで（仮）`;
function otCard(sid) {
  if (!S.flowReady) return '';
  const st = otStat(sid);
  const mLim = st.doc ? OT.cap : OT.month, yLim = st.doc ? OT.docYear : OT.year;
  return `<section class="panel otcard"><div class="ph2"><h2>時間外の合計</h2><span class="lbl ${OT_LV[st.level][0]}">${OT_LV[st.level][1]}</span></div>
    <div class="otrow"><div><span class="sub">今月</span><b class="num">${hmShort(st.m)}</b>${bar(st.m, 0, mLim)}<span class="sub num">上限 ${mLim / 60}時間${st.doc ? '未満' : ''}</span></div>
      <div><span class="sub">今年度（4月から）</span><b class="num">${hmShort(st.year)}</b>${bar(st.year, 0, yLim)}<span class="sub num">上限 ${yLim / 60}時間</span></div>
      ${st.doc ? '' : `<div><span class="sub">45時間を超えた月</span><b class="num">${st.n45}<small>回</small></b><span class="sub">年6回まで</span></div>
      <div><span class="sub">直近${st.avgK}か月の平均（いちばん高いもの）</span><b class="num">${hmShort(st.avg)}</b><span class="sub">80時間まで</span></div>`}</div>
    <p class="small muted" style="margin:8px 0 0">${otLimitText(st)}。この仕組みを使う前の分${tri('（架空）')}と、決裁された時間外の申請を足しています。上限に近づくと、本人と上長にお知らせが届きます。</p></section>`;
}
// 22時〜翌5時の時間（分）
function nightMin(a, b) {
  if (!a || !b) return 0; let m = 0; const d0 = ymdOf(a);
  for (let k = -1; k <= 1; k++) { const s = atOf(addDays(d0, k), '22:00'), e = s + 7 * 36e5; m += Math.max(0, Math.min(b, e) - Math.max(a, s)); }
  return Math.round(m / 6e4);
}
// 時間単位の有給（1年で5日＝40時間まで）
function hourlyStat(sid, skipId) {
  const g = S.leave.find(x => x.staff_id === sid); if (!g) return null;
  const local = skip => S.ringi.filter(r => r.owner_id === sid && rcode(r) === 'leave' && ['ok', 'wait'].includes(r.status) && r.id !== skip
    && dval(r, 'how') === '時間単位' && dval(r, 'from') >= g.from_d && dval(r, 'from') <= g.to_d).reduce((a, r) => a + leaveDays(r.details), 0);
  if (S.leaveSums) return { used: r6(num((S.leaveSums[sid] || [0, 0, 0])[2]) - (skipId == null ? 0 : local(null) - local(skipId))) };   // 12/12 合計はデータの側で足したもの
  return { used: local(skipId) };
}
const watchPeople = () => S.staff.filter(x => isAdmin() || deptChain(x.dept_id).some(d => myBossDepts().includes(d)) && x.id !== S.me.id);
VIEWS.ot = function () {
  if (!S.flowReady || !canTeam()) return VIEWS.home();   // 12/13 部下の勤務を見る機能（see_team）が付いた所属長だけ
  const order = { over: 0, over1: 1, warn: 2, ok: 3 };
  const rowsP = watchPeople().map(x => [x, otStat(x.id)]).sort((a, b) => order[a[1].level] - order[b[1].level] || b[1].year - a[1].year);
  const shown = S.otScope === 'all' ? rowsP : rowsP.filter(([, s]) => s.level !== 'ok');
  const cnt = k => rowsP.filter(([, s]) => k.includes(s.level)).length;
  return `${pageHead('働き方の見張り', `${isAdmin() ? '病院の全員' : 'あなたの部署の人'}の時間外の合計です。上限を超えそうな人を早めに見つけて、仕事の分け方を見直すために使います。`, S.me.is_boss ? `<button class="btn" type="button" data-a="otbOpen">${icon('new')}時間外をまとめて出す</button>` : '')}
  ${summary([['warn', 'back', '上限を超えている', cnt(['over', 'over1']), 'data-a="noop"', '人'], ['clock', 'wait', '上限に近い', cnt(['warn']), 'data-a="noop"', '人'], ['check', 'ok', '範囲内', cnt(['ok']), 'data-a="noop"', '人']])}
  ${guide(`上限（仮の値）：<b>原則 月${OT.month / 60}時間・年${OT.year / 60}時間</b>。特別な事情があっても<b>月100時間未満・2〜6か月の平均80時間・年720時間</b>、45時間を超えるのは<b>年6回まで</b>。<b>医師は年960時間・月100時間未満</b>（月100時間に達したら面接指導）。上限の8割を超えると、本人と上長にお知らせが届きます。`)}
  <section class="panel flush">${tabs([['all', 'すべて', rowsP.length], ['warn', '気をつける人', rowsP.filter(([, s]) => s.level !== 'ok').length]], S.otScope, 'data-ots')}
  <div class="dtable"><table class="plain ott"><thead><tr><th>職員</th><th class="r">今月</th><th class="r">先月</th><th class="r">2〜6か月平均（最大）</th><th class="r">今年度</th><th class="r">${OT.month / 60}時間超</th>${S.planReady ? '<th class="r">夜勤（今月）</th><th class="r">続けて勤務</th><th class="r">勤務の間が短い日</th>' : ''}<th>状況</th></tr></thead><tbody>
  ${shown.map(([x, s]) => `<tr class="click" data-otwho="${x.id}"><td class="whowrap">${avatar(x.id, 'sm')}<span>${esc(x.name)}<span class="sub">${esc(x.dept)}・${esc(x.title)}</span></span></td>
    <td class="r num ${s.m > (s.doc ? OT.docMonthWarn : OT.month) ? 'neg' : ''}">${hmShort(s.m)}</td><td class="r num">${hmShort(s.prev)}</td>
    <td class="r num ${!s.doc && s.avg > OT.avg ? 'neg' : ''}">${s.doc ? '<span class="muted">—</span>' : `${hmShort(s.avg)}<span class="sub">（${s.avgK}か月）</span>`}</td>
    <td class="r num ${s.year > (s.doc ? OT.docYearWarn : OT.year) ? 'neg' : ''}">${hmShort(s.year)}</td><td class="r num">${s.doc ? '<span class="muted">—</span>' : s.n45 + '回'}</td>
    ${S.planReady ? (w => `<td class="r num ${w.nightWarn ? 'neg' : ''}">${w.night || w.pNight ? `${w.night}回<span class="sub">予定 ${w.pNight}回</span>` : '—'}</td><td class="r num ${w.consecWarn ? 'neg' : ''}">${w.consec ? w.consec + '日' : '—'}</td><td class="r num ${w.shortRest ? 'neg' : ''}">${w.shortRest ? w.shortRest + '日' : '—'}</td>`)(watchStat(x.id, todayYmd().slice(0, 7))) : ''}
    <td><span class="lbl ${OT_LV[s.level][0]}">${OT_LV[s.level][1]}</span>${s.doc ? '<span class="lbl line sm">医師</span>' : ''}</td></tr>`).join('') || `<tr><td colspan="${S.planReady ? 10 : 7}">${emptyArt('気をつける人はいません')}</td></tr>`}
  </tbody></table></div><p class="small muted pfoot">時間は「時間:分」。この仕組みを使う前の分${tri('（架空）')}と、決裁された時間外の申請を足しています。</p></section>`;
};

// ---------------------------------------------------------------- 所属長が部署の時間外をまとめて出す（12/11 あがさん）
// 1人1件ずつの申請として残り、出した所属長の承認が付いて上へ回る（12/13 理事長まで）。本人には知らせない（月80時間を超えたときの法律で決まったお知らせだけは届く）
// 12/13 あがさん「同じ申請で名前や内容を複数選んで出せたら楽」：人ごとに日にち・区分・時間を変えられ、同じ人の何日分かを行を足して1回で出せる。「申請する」からも入れる
const OTB = { people: null, on: {}, lines: {}, type: null, date: '', kind: '残業', from: '17:30', to: '18:30', body: '' };
const OTB_KINDS = ['残業', '早出', '休日の出勤'];
const otbNew = () => ({ date: OTB.date, kind: OTB.kind, from: OTB.from, to: OTB.to });
const otbLines = sid => (OTB.lines[sid] && OTB.lines[sid].length ? OTB.lines[sid] : (OTB.lines[sid] = [otbNew()]));
async function otbOpen() {
  S.view = 'otbulk'; S.open = null; OTB.people = null; render(); window.scrollTo({ top: 0 });
  const r = await sb.rpc('ot_bulk_people');
  OTB.people = r.error ? [] : (r.data || []);
  if (r.error) toast(r.error.message);
  await otbRoute();
  render();
}
// 12/13 あがさん「紙に書いたような形に」：紙の下の印の欄に出す回る人。
//   見込みは出す人（あなた）を除いて聞くことになるので、所属長の段はあなた、ほかの段は見込みの答えから名前を拾う（あなたを除いたために上の段とまとまった名前も拾う）
async function otbRoute() {
  OTB.route = null;
  const t = OTB.type || otbTypes()[0]?.id, first = (OTB.people || [])[0]; if (!t || !first) return;
  try { const { data, error } = await sb.rpc('route_preview', routeArgs(t, 0, first, S.me.id, [], null)); if (!error) OTB.route = routeSteps(data); } catch (e) { /* 印の欄は名前なし */ }
}
function otbStamps() {
  const st = stepsOf(OTB.type).map(s => s.label), pr = OTB.route || [];
  const who = (l, i) => { if (!i) return [S.me.id];
    const hit = pr.find(s => s.label === l && s.ids.length) || pr.find(s => s.label.split('・').includes(l) && s.ids.length); return hit ? hit.ids : []; };
  const cell = (l, w) => `<td><div class="ph">${esc(l)}</div><div class="pb"></div><div class="pw">${w}</div></td>`;
  const cells = st.map((l, i) => cell(l + (i === st.length - 1 && isChairStep({ label: l }) ? '（決裁）' : ''), esc(names(who(l, i))))).reverse();
  return `<table class="pstamp" style="--cw:${Math.min(24, Math.floor(178 / Math.max(1, cells.length)))}mm"><tr>${cells.join('')}</tr></table>`;
}
const otbTypes = () => S.types.filter(t => t.in_use !== false && tcode(t) === 'ot');
// 「申請する」の画面に、まとめて出す入り口を出すか（部下の時間外を承認する所属長の席にいる人）
const otbCan = () => !!(S.flowReady && S.me.is_boss && otbTypes().length);
function otbRead() {
  const v = id => $(id)?.value;
  if ($('#otbDate')) { OTB.date = v('#otbDate'); OTB.kind = v('#otbKind'); OTB.from = v('#otbFrom'); OTB.to = v('#otbTo'); OTB.body = v('#otbBody'); }
  const got = {};
  document.querySelectorAll('.otbrow').forEach(tr => { const id = tr.dataset.sid;
    if (tr.querySelector('.otbOn')) OTB.on[id] = tr.querySelector('.otbOn').checked;
    (got[id] = got[id] || []).push({ date: tr.querySelector('.otbD').value, kind: tr.querySelector('.otbK').value, from: tr.querySelector('.otbF').value, to: tr.querySelector('.otbT').value }); });
  Object.entries(got).forEach(([id, ls]) => { OTB.lines[id] = ls; });
}
// チェックを変えたとき、件数の表示だけを直す（書きかけの欄は消さない）
function otbCount() {
  otbRead();
  const c = $('#otbCnt'); if (!c) return;
  const n = Object.values(OTB.on).filter(Boolean).length;
  c.innerHTML = `選んだ人 <b>${n}人</b>・出す時間外 <b>${otbRows().length}件</b>（一度に100件まで）`;
}
// 出す行（チェックした人の行すべて）
const otbRows = () => Object.entries(OTB.on).filter(([, on]) => on).flatMap(([sid]) => otbLines(sid).map(l => ({ staff_id: sid, ...l })));
VIEWS.otbulk = function () {
  if (!S.flowReady || !S.me.is_boss) return VIEWS.home();
  const types = otbTypes();
  if (!OTB.type || !types.some(t => t.id === OTB.type)) OTB.type = types[0]?.id || null;
  if (!OTB.date) OTB.date = todayYmd();
  const ppl = (OTB.people || []).map(id => P(id)).filter(x => x && x.id);
  const n = ppl.filter(x => OTB.on[x.id]).length, nRows = otbRows().length;
  const kindSel = k => `<select class="otbK" aria-label="区分">${OTB_KINDS.map(x => `<option ${x === k ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
  return `${pageHead('時間外をまとめて出す', '部署の人の時間外を、所属長がまとめて出します。1人1日1件ずつの申請として残り、あなたの承認が付いた状態で事務局長 → 診療支援局長 → 理事長へ回ります（理事長が決裁）。本人にはお知らせは届きません。', `<button class="btn" type="button" data-a="otbBack">${icon('back')}もどる</button>`)}
  ${guide('上の日にち・区分・時間は、表の行のはじめの値です。人ごとに日にち・区分・時間を変えられます。同じ人の何日分かを出すときは「＋日を足す」で行を増やします。前もって出すときも、終わったあとに出すときも同じです。許可された時間外だけが給与に入ります。月80時間を超えた人には、法律で決まったお知らせが本人に届きます。')}
  ${!types.length ? emptyArt('時間外勤務の申請の種類が使えません') : `<form id="otbf" novalidate><div class="a4mode otba4"><section class="panel a4paper">
    <div class="a4only a4head"><div class="printdoc onscreen a4top"><div class="pdtop"><div class="pdno">申請番号 <span class="pdmute">（出すと1人1件ずつ付きます）</span><br>申請日 ${jaDay(Date.now())}</div></div>
      <div class="pdtitle long">${docTitle({ type_id: OTB.type, type_name: T(OTB.type)?.name })}<span class="otbsub">部下の分をまとめて</span></div></div></div>
    <div class="form">
    <div class="f a4only" id="otbWho"><span class="fl">申請者</span><div>${esc(S.me.name)}<span class="sub">${esc(S.me.dept)}・${esc(titleOf(S.me))}</span></div></div>
    <label class="f"><span class="fl">日にち</span><input id="otbDate" type="date" value="${esc(OTB.date)}"></label>
    <label class="f"><span class="fl">区分</span><select id="otbKind">${OTB_KINDS.map(k => `<option ${k === OTB.kind ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
    <div class="f"><span class="fl">時間</span><span class="rng"><input id="otbFrom" type="time" step="300" value="${esc(OTB.from)}" aria-label="始まり">〜<input id="otbTo" type="time" step="300" value="${esc(OTB.to)}" aria-label="終わり"></span></div>
    <label class="f wide"><span class="fl">理由（どんな仕事か）<span class="req">※必須</span></span><textarea id="otbBody" rows="2" maxlength="2000" placeholder="例：急な入院の対応">${esc(OTB.body)}</textarea></label>
    <div class="wide otbwrap">${OTB.people === null ? '<p class="muted">部署の人を読んでいます…</p>' : !ppl.length ? emptyArt('まとめて出せる人がいません（あなたが時間外を承認する所属長の部署の人だけ出せます）') : `
      <div class="otbcnt"><p class="small" id="otbCnt">選んだ人 <b>${n}人</b>・出す時間外 <b>${nRows}件</b>（一度に100件まで）</p><button class="btn sm" type="button" data-a="otbFill">上の日にち・区分・時間を、選んだ人の行に入れる</button></div>
      <div class="dtable"><table class="plain otbt"><thead><tr><th><label class="ck"><input type="checkbox" id="otbAll" ${n && n === ppl.length ? 'checked' : ''}> 出す</label></th><th>職員</th><th>日にち</th><th>区分</th><th>始まり</th><th>終わり</th><th></th></tr></thead><tbody>
      ${ppl.map(x => otbLines(x.id).map((l, i) => `<tr class="otbrow${i ? ' otbmore' : ''}" data-sid="${x.id}" data-i="${i}">
        <td>${i ? '' : `<input type="checkbox" class="otbOn" aria-label="${esc(x.name)}を出す" ${OTB.on[x.id] ? 'checked' : ''}>`}</td>
        <td class="otbwho">${i ? '<span class="muted small">同じ人の別の日</span>' : `<div class="whowrap">${avatar(x.id, 'sm')}<span>${esc(x.name)}<span class="sub">${esc(x.dept)}・${esc(x.title || '')}</span></span></div><button class="btn sm text" type="button" data-a="otbAdd" data-sid="${x.id}">＋日を足す</button>`}</td>
        <td><input type="date" class="otbD" value="${esc(l.date)}" aria-label="日にち"></td><td>${kindSel(l.kind)}</td>
        <td><input type="time" step="300" class="otbF" value="${esc(l.from)}" aria-label="始まり"></td><td><input type="time" step="300" class="otbT" value="${esc(l.to)}" aria-label="終わり"></td>
        <td>${i ? `<button class="btn sm text" type="button" data-a="otbDel" data-sid="${x.id}" data-i="${i}">消す</button>` : ''}</td></tr>`).join('')).join('')}
      </tbody></table></div>`}</div>
    </div>
    <div class="a4only a4foot printdoc onscreen">${otbStamps()}</div>
  </section></div>
  <div class="actbar"><span class="sp"></span><button class="btn primary" type="submit" ${ppl.length ? '' : 'disabled'}>${icon('check')}選んだ人の分を出して承認する</button></div>
  </form>`}`;
};

// ---------------------------------------------------------------- 物品購入の一覧（見るだけ）
VIEWS.buy = function () {
  if (!S.flowReady) return VIEWS.home();
  // 物品購入の一覧（見るだけ）。決裁のあとの発注・納品・支払いは、この仕組みでは扱わない（12/6 あがさん「許可のみ電子化」）
  // 決裁の前（申請中・差し戻し中）は、出した本人と、いま番が来ている・通った上の人だけ見られる。経理など届く部署は決裁済みだけ（12/10 あがさん）。見るだけで、書き込み・訂正はできない
  // 12/13 あがさん「経理は決裁後でいい。決裁前・決裁後を見られるかは、届く部署ごとに別々に設定で」：
  // 「決裁の前」のタブと文は、決裁の前も見られる設定の人（届く部署の「申請中も含めて見て探せる」「申請が出た時点で知らせる」か、一覧の機能を付けた人）にだけ出す
  const canPre = can('all') || can('all_money') || S.types.some(t => t.purchase && (myTag(t)?.see_wait || myTag(t)?.early));
  const f = !canPre || S.buyFilter === 'ok' ? 'ok' : 'pre';
  const mine = r => T(r.type_id)?.purchase && (canList(r) || isMine(r));
  const pre = S.ringi.filter(r => mine(r) && ['wait', 'back'].includes(r.status)).sort((a, b) => b.id - a.id);
  const done = S.ringi.filter(r => mine(r) && r.status === 'ok').sort((a, b) => (decidedAt(b) || '').localeCompare(decidedAt(a) || '') || b.id - a.id);
  const list = f === 'ok' ? done : pre;
  return `${pageHead('物品購入の一覧', (canPre ? '物品購入の、決裁の前の様子と、決裁されたものです。' : '決裁された物品購入です。') + '見るだけで、ここからは書き込み・訂正はできません（直せるのは申請した本人だけ）。発注・納品・支払いは、今までどおり各部署でします。')}
  <section class="panel flush">${canPre ? tabs([['pre', '決裁の前', pre.length], ['ok', '決裁済み', done.length]], f, 'data-buyf') : ''}
  ${list.length ? `<div class="dtable"><table class="plain buyt"><thead><tr><th>申請</th><th class="r">金額（税込）</th><th>区分</th><th>申請した日</th><th>${f === 'ok' ? '決裁の日' : 'いま'}</th></tr></thead><tbody>
  ${list.map(r => { const c = cur(r); return `<tr class="click" data-open="${r.id}"><td><span class="tlink">${esc(r.title)}</span><span class="sub">${no(r)}・${esc(P(r.owner_id).name)}・${esc(P(r.owner_id).dept)}</span></td>
    <td class="r num">${yen(r.amount)}</td><td>${esc(kubunOf(r) || '')}</td><td class="num">${fmtDay(r.created_at)}</td>
    <td>${f === 'ok' ? `<span class="num">${decidedAt(r) ? fmtDay(decidedAt(r)) : ''}</span>${fixLbl(r, true)}` : `${pill(r)}${r.status === 'wait' && c ? `<span class="sub">${seatGone(c) ? esc(goneShort(c)) : esc(sanNames(pendingOf(r, c))) + 'の番'}</span>` : ''}`}</td></tr>`; }).join('')}
  </tbody></table></div>` : emptyArt(f === 'ok' ? '決裁された物品購入はありません' : '決裁の前の物品購入はありません')}</section>`;
};

// ---------------------------------------------------------------- 課の受け箱（12/6 あがさん）
// 決裁された申請が、その種類を見る課（届く部署に付けた課）の人に届く。
// 課の人は印を押さない（回る順番には入らない）。見るだけで、書き込み・訂正はできない（直せるのは申請した本人だけ）。
// 「申請中」のタブでは、その課にかかわる、まだ決裁されていない申請も見られる。
const VB = { q: '', from: '', to: '', type: '', mark: '', page: 0 };
// 給与精算（立て替え）の購入（12/12 あがさん）：本人が立て替えて払い、本人の給与に足して返す。
// 決裁が20日（給与の締め）までなら翌月25日の給与、21日からは翌々月の給与。申請する画面には締めを出さない（あがさん「明示はしない」）。
// 経理の受け箱の「給与精算」で、給与の月ごとに一覧にして CSV で書き出す
const PAYROLL_HOW = '給与精算（立て替え）';
const isPayroll = r => !!r && T(r.type_id)?.purchase && dval(r, 'pay') === '前払い' && dval(r, 'pay_how') === PAYROLL_HOW;
const finalAt = r => { const st = routeOf(r.id).map(x => x.stamped_at).filter(Boolean).sort(); return st.length ? st[st.length - 1] : r.updated_at; };
const payMonth = r => { const [y, m, d] = ymdOf(Date.parse(finalAt(r))).split('-').map(Number); const k = (y * 12 + (m - 1)) + (d <= 20 ? 1 : 2); return `${Math.floor(k / 12)}-${String(k % 12 + 1).padStart(2, '0')}`; };
const ymJa = ym => `${+ym.slice(0, 4)}年${+ym.slice(5, 7)}月`;
const payRows = () => S.ringi.filter(r => r.status === 'ok' && isPayroll(r) && canList(r));
// 立て替えた人（12/12 あがさん「申請者と実際に買った人が違うことが結構ある」）：欄に職員番号か名前があればその人、空なら申請者
const payeeOf = r => { const v = dval(r, 'payee').trim(); if (!v) return P(r.owner_id);
  const no6 = (v.match(/^\s*(\d+)/) || [])[1]; const hit = S.staff.find(x => (no6 && String(x.staff_no) === no6) || x.name === v || x.name === v.replace(/^\d+\s*/, ''));
  return hit ? P(hit.id) : { name: v.replace(/^\d+\s*/, ''), staff_no: no6 || '', dept: '（職員の一覧にない名前）' }; };
function vbPayView() {
  const all = payRows(), months = [...new Set(all.map(payMonth))].sort().reverse();
  const ym = months.includes(VB.ym) ? VB.ym : months[0] || '';
  const list = all.filter(r => payMonth(r) === ym).sort((a, b) => String(payeeOf(a).staff_no || '').localeCompare(String(payeeOf(b).staff_no || '')) || a.id - b.id);
  const sum = list.reduce((a, r) => a + (+r.amount || 0), 0);
  return `<div class="pad row"><label class="f"><span class="fl">給与の月</span><select id="vbYm">${months.length ? months.map(m => `<option value="${m}" ${m === ym ? 'selected' : ''}>${ymJa(m)}の給与（25日払い）</option>`).join('') : '<option value="">まだありません</option>'}</select></label>
    <span class="sp"></span>${list.length ? `<button class="btn" type="button" data-a="vbPayCsv" data-ym="${ym}">${icon('down')}この月の分をCSVで書き出す（${list.length}件）</button>` : ''}</div>
  ${list.length ? `<div class="dtable"><table class="plain vbt"><thead><tr><th>職員番号</th><th>立て替えた人</th><th>申請（申請者）</th><th class="r">金額（税込）</th><th>決裁日</th></tr></thead><tbody>
    ${list.map(r => { const py = payeeOf(r); return `<tr class="click" data-open="${r.id}"><td class="num">${esc(py.staff_no || '')}</td><td>${esc(py.name)}<span class="sub">${esc(py.dept || '')}</span></td>
      <td><span class="tlink">${esc(r.title)}</span><span class="sub">${no(r)}（${esc(P(r.owner_id).name)}）</span></td><td class="r num">${yen(r.amount || 0)}</td><td class="num">${md(ymdOf(Date.parse(finalAt(r))))}</td></tr>`; }).join('')}
    <tr class="sum"><td colspan="3" class="r">合計</td><td class="r num"><b>${yen(sum)}</b></td><td></td></tr></tbody></table></div>`
    : emptyArt('給与精算（立て替え）で決裁された購入はまだありません')}`;
}
function vbPayCsv(ym) {
  const list = payRows().filter(r => payMonth(r) === ym).sort((a, b) => String(payeeOf(a).staff_no || '').localeCompare(String(payeeOf(b).staff_no || '')) || a.id - b.id);
  const head = ['給与の月', '職員番号', '立て替えた人', '部署', '申請番号', '件名', '申請者', '金額（税込）', '決裁日'];
  const lines = list.map(r => { const py = payeeOf(r); return [ymJa(ym), py.staff_no || '', py.name, py.dept || '', no(r), r.title, P(r.owner_id).name, +r.amount || 0, ymdOf(Date.parse(finalAt(r)))].map(csvCell).join(','); });
  const blob = new Blob(['\ufeff' + [head.join(','), ...lines].join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `kyuyo_seisan_${ym.replace('-', '')}.csv`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${lines.length}件を書き出しました。Excelで開けます`);
}
const VB_PAGE = 20;
VIEWS.vbox = function () {
  if (!vbAny()) return VIEWS.home();
  const payOn = vbTypes().some(t => t.purchase);
  const tab = ['new', 'all', 'wait', 'mark'].includes(S.vbTab) || (payOn && S.vbTab === 'pay') ? S.vbTab : 'new';
  const rows = S.vbox.filter(x => R(x.ringi_id)).sort((a, b) => b.at.localeCompare(a.at) || b.id - a.id);
  const fresh = rows.filter(x => !x.seen_at);
  const tids = new Set(vbTypes().filter(t => myTag(t).see_wait || myTag(t).early).map(t => t.id));
  const wait = S.ringi.filter(r => tids.has(r.type_id) && ['wait', 'back'].includes(r.status) && canList(r)).sort((a, b) => b.id - a.id);
  const vbOf = id => S.vbox.find(x => x.ringi_id === id);
  // 印を付けたもの：受け箱に届いたもの・申請中のもののうち、自分が印を付けた申請
  const marked = [...new Set((S.marks || []).map(m => m.ringi_id))].map(R).filter(r => r && (vbOf(r.id) || tids.has(r.type_id)))
    .sort((a, b) => Math.max(...(S.marks.filter(m => m.ringi_id === b.id).map(m => Date.parse(m.at)))) - Math.max(...(S.marks.filter(m => m.ringi_id === a.id).map(m => Date.parse(m.at)))));
  const base = tab === 'wait' ? wait.map(r => ({ r, x: null })) : tab === 'mark' ? marked.map(r => ({ r, x: vbOf(r.id) || null }))
    : (tab === 'new' ? fresh : rows).map(x => ({ r: R(x.ringi_id), x }));
  const q = VB.q.toLowerCase();
  const day = o => ymdOf(Date.parse(o.x ? o.x.at : o.r.created_at || o.r.updated_at));
  const list = base.filter(o => (!q || [o.r.title, no(o.r), o.r.type_name, P(o.r.owner_id).name, P(o.r.owner_id).dept].join(' ').toLowerCase().includes(q))
    && (!VB.type || o.r.type_id === +VB.type) && (!VB.mark || marksOf(o.r.id).includes(VB.mark))
    && (!VB.from || day(o) >= VB.from) && (!VB.to || day(o) <= VB.to));
  const pages = Math.max(1, Math.ceil(list.length / VB_PAGE)), pg = Math.min(VB.page, pages - 1);
  const shown = list.slice(pg * VB_PAGE, pg * VB_PAGE + VB_PAGE);
  const tr = ({ r, x }) => { const c = cur(r); return `<tr class="click${x && !x.seen_at ? ' unread' : ''}" data-open="${r.id}"><td>${x && !x.seen_at ? '<span class="lbl info sm">新しい</span> ' : ''}<span class="tlink">${esc(r.title)}</span><span class="sub">${no(r)}・${esc(r.type_name)}</span></td>
    <td>${esc(P(r.owner_id).name)}<span class="sub">${esc(P(r.owner_id).dept)}</span></td><td class="r num">${r.amount != null ? yen(r.amount) : ''}</td>
    <td>${x && r.status === 'ok' ? `<span class="num">${fmtAt(x.at)}</span>${fixLbl(r, true)}` : `${pill(r)}${r.status === 'wait' && c ? `<span class="sub">${seatGone(c) ? esc(goneShort(c)) : esc(sanNames(pendingOf(r, c))) + 'の番'}</span>` : ''}`}</td>
    <td class="r nowrap">${markBtns(r, true)}${x && x.seen_at ? `<button type="button" class="btn text sm" data-vbunseen="${x.id}" title="「新しく届いたもの」に戻します">未読に戻す</button>` : ''}</td></tr>`; };
  const filtered = VB.q || VB.from || VB.to || VB.type || VB.mark;
  const earlyTs = vbTypes().filter(t => myTag(t).early).map(t => t.name);
  return `${pageHead(vbTitle(), `決裁された申請が、ここに届きます（${esc(vbTypes().filter(t => myTag(t).notify).map(t => t.name).join('・') || 'お知らせの種類なし')}）。${earlyTs.length ? `${esc(earlyTs.join('・'))}は、申請が出た時点（決裁の前）に届き、取りやめになったときも届きます。` : ''}印は押しません。見るだけで、書き込み・訂正はできません（直せるのは申請した本人だけ）。★などの印は自分用で、ほかの人には見えません。`,
    fresh.length ? `<button class="btn" type="button" data-a="vbSeenAll">${icon('check')}全部見たことにする</button>` : '')}
  <form class="sbar wlf" id="vbf" role="search"><div class="row">
    <label class="f sq"><span class="fl">言葉で探す</span><span class="sin">${icon('search')}<input id="vbQ" value="${esc(VB.q)}" placeholder="件名・申請番号・名前・部署・種類"></span></label>
    <label class="f"><span class="fl">種類</span><select id="vbType"><option value="">すべて</option>${vbTypes().map(t => `<option value="${t.id}" ${+VB.type === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">印</span><select id="vbMark"><option value="">しぼらない</option>${MARKS.map(([k, l]) => `<option value="${k}" ${VB.mark === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">いつから</span><input type="date" id="vbFrom" value="${esc(VB.from)}"></label>
    <label class="f"><span class="fl">いつまで</span><input type="date" id="vbTo" value="${esc(VB.to)}"></label>
    <button class="btn primary" type="submit">${icon('search')}しぼる</button>${filtered ? '<button class="btn text" type="button" data-a="vbClear">しぼるのをやめる</button>' : ''}
  </div></form>
  <section class="panel flush">${tabs([['new', '新しく届いたもの', fresh.length], ['all', '届いたものすべて', rows.length], ['wait', '申請中', wait.length], ['mark', '印を付けたもの', marked.length], ...(payOn ? [['pay', '給与精算', payRows().length]] : [])], tab, 'data-vbt')}
  ${tab === 'pay' ? vbPayView() : shown.length ? `<div class="dtable"><table class="plain vbt"><thead><tr><th>申請</th><th>申請した人</th><th class="r">金額（税込）</th><th>${tab === 'wait' ? 'いま' : '届いた日時'}</th><th class="r">自分用の印</th></tr></thead><tbody>${shown.map(tr).join('')}</tbody></table></div>
    <div class="pad row vbpg"><span class="sub">${list.length}件中 ${pg * VB_PAGE + 1}〜${pg * VB_PAGE + shown.length}件目</span><span class="sp"></span>
      <button class="btn sm" type="button" data-vbpg="${pg - 1}" ${pg === 0 ? 'disabled' : ''}>前の${VB_PAGE}件</button><button class="btn sm" type="button" data-vbpg="${pg + 1}" ${pg >= pages - 1 ? 'disabled' : ''}>次の${VB_PAGE}件</button></div>`
    : emptyArt(filtered ? 'しぼった条件に合うものはありません' : tab === 'wait' ? 'いま申請中のものはありません' : tab === 'new' ? '新しく届いたものはありません' : tab === 'mark' ? 'まだ印を付けたものはありません' : 'まだ届いたものはありません')}</section>`;
};

// ---------------------------------------------------------------- 機能のスイッチ（12/5 あがさん）
// 全体の管理者が、機能ごとにシステム全体で ON・OFF する。OFF の機能は全員のメニューから消える（データは消えない）。
VIEWS.feat = function () {
  if (!S.feats || !can('perm')) return VIEWS.home();
  const row = f => `<tr><td><b>${esc(f.name)}</b><span class="sub">${esc(f.about)}</span></td>
    <td class="num small">${f.set_at ? `${fmtAt(f.set_at)}<span class="sub">${esc(P(f.set_by).name)}</span>` : '<span class="muted">—</span>'}</td>
    <td class="r">${f.locked ? '<span class="lbl ok">いつも ON</span>' : `<button type="button" class="swbtn ${f.on_ ? 'on' : ''}" role="switch" aria-checked="${!!f.on_}" data-a="featSet" data-k="${esc(f.key)}" data-on="${f.on_ ? 0 : 1}"><i></i>${f.on_ ? 'ON' : 'OFF'}</button>`}</td></tr>`;
  const tbl = g => `<section class="panel flush"><div class="panel-h"><h2>${g}</h2></div><div class="dtable"><table class="plain featt"><thead><tr><th>機能</th><th>最後に変えた</th><th class="r">全体のスイッチ</th></tr></thead><tbody>
    ${S.feats.filter(f => f.grp === g).map(row).join('')}</tbody></table></div></section>`;
  return `${pageHead(`機能のスイッチ${mgrTag()}`, '機能ごとに、病院全体で使う・使わないを切り替えます。OFF にした機能は、全員のメニューから消えます。入っているデータは消えないので、ON に戻せばそのまま使えます。')}
  ${guide('先行して一部だけ使うときは、「物品購入」と「一般の稟議」の2つを ON にして始め、使い心地を見ながら ON を増やしていきます。だれが使えるか（人・部署ごと）は「使える機能」の画面で決めます。両方が ON のときだけ使えます。')}
  ${tbl('申請の種類')}${tbl('機能')}`;
};

// ---------------------------------------------------------------- 作業ログ（12/5 あがさん「作業ログも確認できるように」）
// 申請の作業（申請・承認・決裁・差し戻し・却下・取り下げ・出し直し・訂正・回覧・購入の進み・添付・印刷・催促）を、
// だれが・いつ・何をしたか一覧で見る。見られるのは、全体の一覧で見られる申請の分だけ（すべて／稟議・購入／休み・勤務・届け出）。
// 申請ごとの経過は、申請の画面の「やり取りの記録」にも出る。監査の記録（表の変更の記録・書きかえの確かめ）とは別。
const WL_ACT = [['submit', '申請'], ['approve', '承認'], ['ichinin', '理事長に一任'], ['sign', '合議の確認'], ['final', '決裁'], ['back', '差し戻し'], ['reject', '却下'], ['resubmit', '出し直し'],
  ['withdraw', '取り下げ・取り消し'], ['fix', '訂正'], ['fixreq', '訂正のお願い'], ['circ', '回覧に回した'], ['seen', '回覧を見た'], ['purchase', '支払（日計表）'], ['arrange', '出張の手配'], ['file', '添付'], ['print', '印刷・PDF'], ['remind', '催促']];
const WL_NAME = Object.fromEntries(WL_ACT);
const WL_CLS = { final: 'ok', approve: 'ok', sign: 'ok', back: 'back', reject: 'no', withdraw: 'no', fix: 'info', fixreq: 'back', submit: 'wait', resubmit: 'wait' };
const WL = { from: '', to: '', who: '', act: '', grp: '', q: '', more: 0 };
function wlRows() {
  const all = S.ringi.concat(S.ringiOld || []);
  const byId = new Map(all.map(r => [r.id, r]));
  const from = WL.from || ymdOf(Date.now() - 30 * DAY), to = WL.to || todayYmd(), q = WL.q.toLowerCase();
  return S.log.map(l => ({ l, r: byId.get(l.ringi_id) })).filter(({ l, r }) => r && canList(r)
      && ymdOf(Date.parse(l.at)) >= from && ymdOf(Date.parse(l.at)) <= to
      && (!WL.who || l.actor_id === WL.who) && (!WL.act || l.action === WL.act || (WL.act === 'other' && !WL_NAME[l.action]))
      && (!WL.grp || T(r.type_id)?.grp === WL.grp)
      && (!q || [l.text, l.comment, r.title, no(r), r.type_name, P(l.actor_id).name].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => Date.parse(b.l.at) - Date.parse(a.l.at) || b.l.id - a.l.id);
}
VIEWS.worklog = function () {
  if (!logAny()) return VIEWS.home();
  const list = wlRows(), lim = 200 + WL.more * 200, shown = list.slice(0, lim);
  const from = WL.from || ymdOf(Date.now() - 30 * DAY), to = WL.to || todayYmd();
  const cnt = {}; list.forEach(({ l }) => cnt[l.action] = (cnt[l.action] || 0) + 1);
  const people = S.staff.filter(s => S.log.some(l => l.actor_id === s.id));
  const grps = [...new Set(S.types.map(t => t.grp || 'その他'))];
  const scope = can('all') ? 'すべての申請' : [can('all_money') ? '稟議・購入（お金・購入、出張・研修）' : '', can('all_work') ? '休み・勤務・届け出' : '', vbTypes().length ? `${P(S.me.id).dept}に届く種類（${vbTypes().map(t => t.name).join('・')}）` : ''].filter(Boolean).join('と');
  return `${pageHead('作業ログ', `申請・承認・差し戻し・訂正・印刷などを、だれが・いつ・何をしたか一覧で見られます。見られるのは、${esc(scope)}の分です。1件ごとの経過は、申請の画面の「やり取りの記録」にも出ます。`, `<button class="btn" type="button" data-a="wlCsv" ${list.length ? '' : 'disabled'}>${icon('down')}Excelに書き出す（${list.length}件）</button>`)}
  <form class="sbar wlf" id="wlf" role="search"><div class="row">
    <label class="f"><span class="fl">いつから</span><input type="date" id="wlFrom" value="${esc(from)}"></label>
    <label class="f"><span class="fl">いつまで</span><input type="date" id="wlTo" value="${esc(to)}"></label>
    <label class="f"><span class="fl">だれが</span><select id="wlWho"><option value="">すべての人</option>${people.map(s => `<option value="${s.id}" ${WL.who === s.id ? 'selected' : ''}>${esc(s.name)}（${esc(s.dept)}）</option>`).join('')}</select></label>
    <label class="f"><span class="fl">何をした</span><select id="wlAct"><option value="">すべて</option>${WL_ACT.map(([k, n]) => `<option value="${k}" ${WL.act === k ? 'selected' : ''}>${n}</option>`).join('')}<option value="other" ${WL.act === 'other' ? 'selected' : ''}>そのほか</option></select></label>
    <label class="f"><span class="fl">申請のまとまり</span><select id="wlGrp"><option value="">すべて</option>${grps.map(g => `<option ${WL.grp === g ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label>
    <label class="f sq"><span class="fl">言葉で探す</span><span class="sin">${icon('search')}<input id="wlQ" value="${esc(WL.q)}" placeholder="件名・申請番号・名前・コメント"></span></label>
    <button class="btn primary" type="submit">${icon('search')}しぼる</button>
  </div></form>
  ${list.length ? `<div class="wlsum">${WL_ACT.filter(([k]) => cnt[k]).map(([k, n]) => `<button type="button" class="chipbtn ${WL.act === k ? 'on' : ''}" data-a="wlAct" data-k="${k}">${n}<b class="num">${cnt[k]}</b></button>`).join('')}${WL.act ? '<button type="button" class="chipbtn" data-a="wlAct" data-k="">すべて</button>' : ''}</div>` : ''}
  <section class="panel flush">${shown.length ? `<div class="dtable"><table class="plain wlt"><thead><tr><th>日時</th><th>だれが</th><th>申請</th><th>何をした</th><th>中身</th></tr></thead><tbody>
    ${shown.map(({ l, r }) => `<tr><td class="num c-at">${fmtAt(l.at)}</td>
      <td class="c-who">${l.actor_id ? `<span class="whowrap">${avatar(l.actor_id, 'sm')}<span>${esc(P(l.actor_id).name)}<span class="sub">${esc(P(l.actor_id).dept)}</span></span></span>` : '<span class="muted">自動</span>'}</td>
      <td class="c-ttl"><button type="button" class="link" data-open="${r.id}">${esc(r.title)}</button><span class="sub"><span class="num">${no(r)}</span>・${esc(r.type_name)}${r.status === 'fx' ? '・訂正前の形' : ''}</span></td>
      <td><span class="lbl sm ${WL_CLS[l.action] || 'line'}" style="margin:0">${esc(WL_NAME[l.action] || 'そのほか')}</span></td>
      <td class="small">${esc(l.text)}${l.comment ? `<div class="c">「${esc(l.comment)}」</div>` : ''}</td></tr>`).join('')}
  </tbody></table></div>${list.length > lim ? `<div class="pad"><button class="btn" type="button" data-a="wlMore">もっと見る（あと ${list.length - lim}件）</button></div>` : ''}`
    : '<p class="pad muted">この条件の作業はありません。期間や条件を変えてみてください。</p>'}</section>`;
};
function wlCsv() {
  const list = wlRows();
  const cell = csvCell;
  const head = ['日時', 'だれが', '部署', '何をした', '申請番号', '種類', '件名', '中身', 'コメント・理由'];
  const lines = list.map(({ l, r }) => [fmtAt(l.at), l.actor_id ? P(l.actor_id).name : '自動', l.actor_id ? P(l.actor_id).dept : '', WL_NAME[l.action] || 'そのほか', no(r), r.type_name, r.title, l.text, l.comment || ''].map(cell).join(','));
  const blob = new Blob(['\ufeff' + [head.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `worklog_${todayYmd().replace(/-/g, '')}.csv`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${list.length}件を書き出しました。Excelで開けます`);
}
// ---------------------------------------------------------------- 書き出し（CSV）（12/6 あがさん）
// 決裁された申請などを、種類ごとに CSV で書き出す。ほかのシステムへ移すときに、ここから変換できるように。
// 1つの申請を5つの表に分ける：申請（1件1行）・明細（1行1品）・回った人と日時・やり取りの記録・添付書類の一覧。どれも「内部番号」でつながる。
// 書き出せるのは、その人が見られる申請だけ（データの側の決まりのとおり）。はじめは全体の管理者だけ（「使える機能」の export）。
const EX = { type: '', st: 'ok', from: '', to: '' };
const fullAt = fmtSafe({ year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, 'sv-SE');
const EX_ST = [['ok', '決裁済みだけ'], ['okfx', '決裁済みと、その訂正前の形'], ['all', 'すべて（申請中・差し戻し・却下・取り下げも）']];
function exList() {
  return S.ringi.filter(r => (!EX.type || r.type_id === +EX.type)
    && (EX.st === 'all' || r.status === 'ok' || (EX.st === 'okfx' && r.status === 'fx'))
    && (!EX.from || ymdOf(Date.parse(r.created_at)) >= EX.from) && (!EX.to || ymdOf(Date.parse(r.created_at)) <= EX.to))
    .sort((a, b) => a.id - b.id);
}
function exSave(name, head, lines) {
  const blob = new Blob(['\ufeff' + [head.map(csvCell).join(','), ...lines.map(l => l.map(csvCell).join(','))].join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  const tp = EX.type ? `type${EX.type}` : 'all';
  a.download = `${name}_${tp}_${EX.st}_${todayYmd().replace(/-/g, '')}.csv`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${lines.length}行を書き出しました。Excelで開けます`);
}
const exPerson = id => id ? [P(id).staff_no || '', P(id).name] : ['', ''];
function exCsv(k) {
  const list = exList(); if (!list.length) { toast('書き出す申請がありません'); return; }
  const ids = new Set(list.map(r => r.id));
  const base = r => [r.id, no(r), r.type_name];
  if (k === 'main') {
    // 種類ごとの項目は、その種類の項目をそのまま列に（すべての種類のときは、出てくる項目をすべて並べる）
    const cols = []; list.forEach(r => (T(r.type_id)?.fields || []).forEach(fd => { if (!cols.some(c => c.k === fd.k && c.label === fd.label)) cols.push({ k: fd.k, label: fd.label }); }));
    (list.flatMap(r => r.details || [])).forEach(d => { if (!cols.some(c => c.k === d.k)) cols.push({ k: d.k, label: d.label }); });
    const head = ['内部番号', '申請番号', '種類', '件名', '状況', '申請者の職員番号', '申請者', '出したときの部署', '入力した人の職員番号', '入力した人', '金額（税込）', '申請日時', '決裁日時', '決裁した人', '内容',
      '訂正元の内部番号', '訂正元の申請番号', '訂正の理由', '添付の数', ...cols.map(c => c.label)];
    const lines = list.map(r => { const rt = routeOf(r.id), lastS = rt[rt.length - 1];
      return [...base(r), r.title, STL[r.status] || r.status, ...exPerson(r.owner_id), deptById(r.dept_id)?.name || P(r.owner_id).dept, ...exPerson(r.filer_id),
        r.amount ?? '', fullAt(r.created_at), decidedAt(r) ? fullAt(decidedAt(r)) : '', r.status === 'ok' && lastS?.stamped_by ? P(lastS.stamped_by).name : '', r.body || '',
        r.fix_of || '', r.fix_of ? no(R(r.fix_of) || { id: r.fix_of }) : '', r.fix_reason || '', filesOf(r.id).length,
        ...cols.map(c => { const d = (r.details || []).find(x => x.k === c.k); return d ? detailText(T(r.type_id), d) : ''; })]; });
    return exSave('shinsei', head, lines);
  }
  if (k === 'rows') {
    const lines = [], cset = [];
    list.forEach(r => { const t = T(r.type_id); (t?.fields || []).filter(fd => fd.kind === 'rows').forEach(fd => {
      const d = (r.details || []).find(x => x.k === fd.k); if (!d) return; const o = rowsParse(fd, d.value);
      (fd.cols || []).forEach(c => { if (!cset.includes(c.label)) cset.push(c.label); });
      rowsFilled(fd, o).forEach((row, i) => { const m = lineAmt(row, o.mode), v = {};
        (fd.cols || []).forEach(c => v[c.label] = c.kind === 'rate' ? `${row[c.k] || 10}%` : row[c.k] ?? '');
        lines.push({ r, fd, i, v, m, mode: o.mode }); }); }); });
    if (!lines.length) { toast('明細のある申請がありません（物品購入などの明細だけが出ます）'); return; }
    const head = ['内部番号', '申請番号', '種類', '件名', '状況', '表の名前', '行', ...cset, '単価の入れ方', '金額（税込）', '金額（税抜）', '消費税'];
    return exSave('meisai', head, lines.map(({ r, fd, i, v, m, mode }) => [...base(r), r.title, STL[r.status] || r.status, fd.label, i + 1, ...cset.map(c => v[c] ?? ''), mode === 'ex' ? '税抜' : '税込', m.inc, m.ex, m.tax]));
  }
  if (k === 'route') {
    const head = ['内部番号', '申請番号', '種類', '件名', '状況', '段', '段の名前', '決裁の段', '回る人', '印を押した人の職員番号', '印を押した人', '押した日時', 'だれの代わり', '合議の確認'];
    const lines = list.flatMap(r => { const rt = routeOf(r.id); return rt.map((x, i) => [...base(r), r.title, STL[r.status] || r.status, i + 1, x.label, i === rt.length - 1 ? '決裁' : '',
      names(x.approver_ids), ...exPerson(x.stamped_by), x.stamped_at ? fullAt(x.stamped_at) : '', x.proxy_for ? P(x.proxy_for).name : '',
      x.mode === 'all' ? S.signs.filter(g => g.ringi_id === r.id && g.step_no === x.step_no).map(g => `${P(g.staff_id).name} ${fullAt(g.at)}`).join(' ／ ') : '']); });
    return exSave('junban', head, lines);
  }
  if (k === 'log') {
    const head = ['内部番号', '申請番号', '種類', '件名', '日時', 'した人の職員番号', 'した人', '何をした', '中身', 'コメント・理由'];
    const lines = S.log.filter(l => ids.has(l.ringi_id)).sort((a, b) => a.ringi_id - b.ringi_id || a.id - b.id).map(l => { const r = R(l.ringi_id);
      return [...base(r), r.title, fullAt(l.at), ...exPerson(l.actor_id), WL_NAME[l.action] || l.action, l.text || '', l.comment || '']; });
    return exSave('kiroku', head, lines);
  }
  if (k === 'files') {
    const head = ['内部番号', '申請番号', '種類', '件名', '欄', 'ファイルの名前', '大きさ（バイト）', '形', '付けた人の職員番号', '付けた人', '付けた日時', '置き場所の名前'];
    const lines = S.files.filter(f => ids.has(f.ringi_id)).sort((a, b) => a.ringi_id - b.ringi_id || a.id - b.id).map(f => { const r = R(f.ringi_id);
      return [...base(r), r.title, f.slot || '', f.name, f.size, f.mime, ...exPerson(f.uploaded_by), fullAt(f.at), f.path]; });
    if (!lines.length) { toast('添付書類はありません'); return; }
    return exSave('tenpu', head, lines);
  }
}
// ---------------------------------------------------------------- 月の締め・給与の書き出し（12/13 改善案2）
// 数字はデータの側で出す（app_private.att_days・att_sums。画面の dayInfo と同じ決まり）。画面は見せるだけ。
// 月の締め：所属長が自分の部署の給与の月を確定する。確定を外せるのは全体の管理者だけ（理由を残す）。
// 給与の書き出し：はじめは全体の管理者だけ（「使える機能」の「給与の書き出し（給与大臣）」で付ける）。列の名前・並びを変えられる。
const ATT = { ym: null, dept: null, data: null, busy: false, key: '', err: null };
const PAYX = { ym: null, data: null, busy: false, key: '', err: null, cols: null, enc: 'sjis' };
const attKeyOf = () => `${ATT.ym}|${ATT.dept}`;
async function attLoad() {
  ATT.busy = true;
  const { data, error } = await sb.rpc('att_month', { p_ym: ATT.ym, p_dept: ATT.dept });
  ATT.busy = false;
  if (error) { ATT.err = error.message; ATT.data = null; } else { ATT.err = null; ATT.data = data; ATT.ym = data.ym; }
  ATT.key = attKeyOf();
  if (S.view === 'attclose') render();
}
const ATT_NUM = [['work_days', '出勤', 'd'], ['work_min', '実働', 't'], ['ot_min', '時間外', 't'], ['night_min', '深夜', 't'], ['hol_days', '休日出勤', 'd'],
  ['leave_days', '有給', 'd'], ['absent_days', '欠勤', 'd'], ['late_n', '遅刻・早退', 'n'], ['miss_days', '打刻もれ', 'd']];
const attCell = (v, k) => k === 't' ? hmShort(+v || 0) : k === 'n' ? `${+v || 0}回` : `${+v || 0}日`;
const attShifts = s => Object.entries(s.shifts || {}).sort((a, b) => a[0].localeCompare(b[0], 'ja')).map(([k, n]) => `${esc(k)} ${n}`).join('・');
const attSame = (a, b) => !b || ATT_NUM.every(([k]) => String(a[k] ?? 0) === String(b[k] ?? 0)) && JSON.stringify(a.shifts || {}) === JSON.stringify(b.shifts || {});
const payYmJa = ym => `${ymJa(ym)}分`;
VIEWS.attclose = function () {
  if (!S.workReady || !canTeam()) return VIEWS.home();
  const depts = teamDepts();
  if (!ATT.dept || !depts.some(d => d.id === ATT.dept)) ATT.dept = (depts.find(d => d.id === S.me.dept_id) || depts[0] || {}).id || null;
  const head = pageHead('月の締め', '給与の月ごとに、部署の勤怠の数字を所属長が確かめて「確定」します。確定した数字が、給与の書き出し（給与大臣）に使われます。確定を外せるのは全体の管理者だけです。');
  if (!ATT.dept) return head + `<section class="panel">${emptyArt('締めをする部署がありません')}</section>`;
  if (!ATT.busy && ATT.key !== attKeyOf()) { attLoad(); }
  const x = ATT.data && ATT.data.dept_id === ATT.dept ? ATT.data : null;
  const nav = `<div class="row attnav"><button class="btn sm" type="button" data-a="attYm" data-n="-1" ${x ? '' : 'disabled'}>${icon('back')}前の月</button>
    <b class="attym">${x ? `${payYmJa(x.ym)}（${md(x.from)}〜${md(x.to)}）` : '読んでいます…'}</b>
    <button class="btn sm" type="button" data-a="attYm" data-n="1" ${x ? '' : 'disabled'}>次の月${icon('chevr')}</button><span class="sp"></span>
    <label class="f"><span class="fl">部署</span><select id="attDept">${depts.map(d => `<option value="${d.id}" ${d.id === ATT.dept ? 'selected' : ''}>${esc(deptName(d.id))}</option>`).join('')}</select></label></div>`;
  if (!x) return `${head}<section class="panel">${nav}${ATT.err ? `<p class="sub">${esc(ATT.err)}</p>` : '<p class="sub">数字を集めています…</p>'}</section>`;
  const rows = x.rows || [];
  const miss = rows.filter(r => +(r.now || r.sums).miss_days > 0).length;
  const changed = x.close ? rows.filter(r => !attSame(r.sums, r.now)).length : 0;
  const st = x.close ? `<section class="alert ok"><span class="ai">${icon('check')}</span><div class="ax"><b>確定しています</b><p>${fmtAt(x.close.at)} ${esc(x.close.by || '')}さん。給与の書き出しには、このときの数字が使われます。${changed ? `<br><b>確定のあとで数字が変わった人が ${changed}人います</b>（打刻の修正などが決裁されたため）。直すときは、全体の管理者に確定を外してもらってください。` : ''}</p></div></section>`
    : `<section class="alert ${x.today < x.to ? 'info' : 'warn'}"><span class="ai">${icon(x.today < x.to ? 'info' : 'warn')}</span><div class="ax"><b>まだ確定していません</b><p>${x.today < x.to ? `締め日（${md(x.to)}）になってから確定できます。いまの数字は ${md(x.today)} までの分です。` : '数字を確かめて「確定する」を押してください。'}${x.heads.length ? `確定するのは所属長（${esc(x.heads.join('・'))}さん）です。` : 'この部署には所属長がいないので、全体の管理者が確定します。'}</p></div></section>`;
  const warn = !x.close && miss ? `<p class="hint warn">${icon('warn')}退勤の打刻もれがある人が ${miss}人います。確定の前に「打刻の修正」を出してもらってください。</p>` : '';
  const tbl = rows.length ? `<div class="dtable"><table class="plain attt"><thead><tr><th>名前</th>${ATT_NUM.map(([, l]) => `<th class="r">${l}</th>`).join('')}<th>勤務の種類</th></tr></thead><tbody>
    ${rows.map(r => { const s = r.sums, chg = x.close && !attSame(s, r.now); return `<tr class="${chg ? 'chg' : ''}"><td>${esc(P(r.staff_id).name)}<span class="sub">${esc(String(P(r.staff_id).staff_no || ''))}${chg ? '・<b>確定のあとで変わった</b>' : ''}</span></td>
      ${ATT_NUM.map(([k, , f]) => `<td class="r num ${k === 'miss_days' && +s[k] > 0 ? 'warn' : ''}">${attCell(s[k], f)}${chg && String(s[k] ?? 0) !== String(r.now[k] ?? 0) ? `<span class="sub">いま ${attCell(r.now[k], f)}</span>` : ''}</td>`).join('')}
      <td class="small">${attShifts(s) || '—'}</td></tr>`; }).join('')}</tbody></table></div>` : emptyArt('この部署には、この月の職員がいません');
  const act = x.can_close ? `<div class="actbar inpanel"><span class="sp"></span><button class="btn primary" type="button" data-a="attClose" ${x.today < x.to ? 'disabled' : ''}>${icon('check')}${esc(deptName(ATT.dept))}の${payYmJa(x.ym)}を確定する</button></div>`
    : x.can_open ? `<div class="form attopen"><label class="f wide"><span class="fl">確定を外す理由（全体の管理者だけ。所属長に知らせます）</span><textarea id="attReason" rows="2" maxlength="500"></textarea></label>
      <div class="actbar inpanel"><span class="sp"></span><button class="btn danger" type="button" data-a="attOpen">${icon('undo')}確定を外す</button></div></div>` : '';
  const log = (x.log || []).length ? `<section class="panel"><h2>確定の記録</h2><ul class="plainlist">${x.log.map(l => `<li><span class="num">${fmtAt(l.at)}</span> ${esc(l.by || '')}さんが${l.action === 'close' ? '確定' : '確定を外した'}${l.reason ? `：「${esc(l.reason)}」` : ''}</li>`).join('')}</ul></section>` : '';
  return `${head}<section class="panel">${nav}</section>${st}<section class="panel flush"><div class="panel-h"><h2>${esc(deptName(ATT.dept))}の数字</h2><span class="sub">時間は 時:分。時間外は決裁された時間外の申請の分（1日15分未満は数えない）</span></div>${warn}${tbl}${act}</section>${log}`;
};

async function payLoad() {
  PAYX.busy = true;
  const { data, error } = await sb.rpc('payroll_status', { p_ym: PAYX.ym });
  PAYX.busy = false;
  if (error) { PAYX.err = error.message; PAYX.data = null; } else { PAYX.err = null; PAYX.data = data; PAYX.ym = data.ym; PAYX.cols = null; }
  PAYX.key = String(PAYX.ym);
  if (S.view === 'payroll') render();
}
const PAY_TIME = new Set(['work_min', 'ot_min', 'night_min', 'hol_min', 'late_min']);
VIEWS.payroll = function () {
  if (!S.workReady || !can('payroll')) return VIEWS.home();
  const head = pageHead(`給与の書き出し（給与大臣）${mgrTag()}`, '給与の月ごとに、全員の勤怠の数字を給与大臣に取り込む CSV にします。確定した部署は確定したときの数字、まだの部署はいまの数字です。');
  if (!PAYX.busy && PAYX.key !== String(PAYX.ym)) payLoad();
  const x = PAYX.data;
  if (!x) return `${head}<section class="panel">${PAYX.err ? `<p class="sub">${esc(PAYX.err)}</p>` : '<p class="sub">読んでいます…</p>'}</section>`;
  if (!PAYX.cols) PAYX.cols = (x.cols || []).map(c => ({ ...c }));
  const open = x.depts.filter(d => !d.closed_at);
  const nav = `<div class="row attnav"><button class="btn sm" type="button" data-a="payYm" data-n="-1">${icon('back')}前の月</button>
    <b class="attym">${payYmJa(x.ym)}（${md(x.from)}〜${md(x.to)}）・${x.people}人</b><button class="btn sm" type="button" data-a="payYm" data-n="1">次の月${icon('chevr')}</button></div>`;
  const deptTbl = `<div class="dtable"><table class="plain"><thead><tr><th>部署</th><th class="r">人数</th><th>所属長</th><th>確定</th></tr></thead><tbody>
    ${x.depts.map(d => `<tr><td>${esc(d.name)}</td><td class="r num">${d.n}</td><td>${esc((d.heads || []).join('・') || '（いない：全体の管理者）')}</td>
      <td>${d.closed_at ? `<span class="lbl ok">確定</span> <span class="sub">${fmtAt(d.closed_at)} ${esc(d.closed_by || '')}</span>` : '<span class="lbl wait">まだ</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  const csv = `<section class="panel"><h2>CSV を書き出す</h2>
    ${open.length ? `<p class="hint warn">${icon('warn')}まだ確定していない部署が ${open.length}つあります（${esc(open.map(d => d.name).join('・'))}）。その部署の人は、いまの数字で書き出し、「確定」の列が「未」になります。</p>` : '<p class="hint">すべての部署が確定しています。</p>'}
    <div class="row"><label class="chk"><input type="radio" name="payEnc" value="sjis" ${PAYX.enc === 'sjis' ? 'checked' : ''}><span>Shift_JIS（給与大臣・Excel 向け）</span></label>
      <label class="chk"><input type="radio" name="payEnc" value="utf8" ${PAYX.enc === 'utf8' ? 'checked' : ''}><span>UTF-8</span></label><span class="sp"></span>
      <button class="btn primary" type="button" data-a="payCsv">${icon('down')}${payYmJa(x.ym)}の CSV を書き出す（${x.people}人）</button></div>
    <p class="small muted">給与大臣の取り込みの見本がまだないため、列は仮の並びです。見本が来たら、下の「列の名前と並び」で合わせます。書き出したことは監査の記録に残ります。</p></section>`;
  const cols = PAYX.cols;
  const colTbl = `<section class="panel flush"><div class="panel-h"><h2>列の名前と並び</h2><span class="sub">使う列だけが、上からの順に左から並びます</span></div>
    <div class="dtable"><table class="plain paycols"><thead><tr><th>順</th><th>使う</th><th>列の名前（CSV の1行目）</th><th>時間の書き方</th><th>中身</th></tr></thead><tbody>
    ${cols.map((c, i) => `<tr data-pc="${i}"><td class="nowrap"><button class="btn text sm" type="button" data-a="payColUp" data-i="${i}" ${i ? '' : 'disabled'} aria-label="上へ">↑</button><button class="btn text sm" type="button" data-a="payColDown" data-i="${i}" ${i < cols.length - 1 ? '' : 'disabled'} aria-label="下へ">↓</button></td>
      <td><input type="checkbox" data-f="on" ${c.on_ ? 'checked' : ''} aria-label="${esc(c.label)}を使う"></td>
      <td><input data-f="label" value="${esc(c.label)}" maxlength="40" aria-label="列の名前"></td>
      <td>${PAY_TIME.has(c.key) ? `<select data-f="fmt" aria-label="時間の書き方">${[['hm', '160:30（時:分）'], ['h', '160.50（時間）'], ['m', '9630（分）']].map(([k, l]) => `<option value="${k}" ${c.fmt === k ? 'selected' : ''}>${l}</option>`).join('')}</select>` : '<span class="muted">—</span>'}</td>
      <td class="small muted">${esc(PAY_KEYS[c.key] || (c.key.startsWith('shift:') ? `勤務の種類「${c.key.slice(6)}」で出勤した回数` : c.key))}</td></tr>`).join('')}</tbody></table></div>
    <div class="actbar inpanel"><span class="sp"></span><button class="btn primary" type="button" data-a="payColSave">保存する</button></div></section>`;
  const rules = x.is_admin ? `<section class="panel"><h2>締め日</h2>
    <ul class="plainlist">${(x.rules || []).map(r => `<li>${r.from_ym === '2000-01' ? 'はじめから' : `${payYmJa(r.from_ym)}から`}：${r.close_day ? `毎月${r.close_day}日締め（前の月の${r.close_day + 1}日から）` : '月末締め（その月の1日から）'}</li>`).join('')}</ul>
    <div class="row"><label class="f"><span class="fl">この給与の月から</span><input type="month" id="payRuleYm"></label>
      <label class="f"><span class="fl">締め日</span><select id="payRuleDay">${Array.from({ length: 28 }, (_, i) => `<option value="${i + 1}" ${i + 1 === 20 ? 'selected' : ''}>${i + 1}日</option>`).join('')}<option value="0">月末</option></select></label>
      <button class="btn" type="button" data-a="payRule">締め日を変える</button></div>
    <p class="small muted">変えた月は、前の月の締め日の次の日から、新しい締め日までになります（例：20日締めから月末締めに変えた月は、前の月の21日からその月の末日まで）。確定した部署がある月は変えられません。全体の管理者だけが変えられます。</p></section>` : '';
  return `${head}<section class="panel">${nav}</section>${csv}<section class="panel flush"><div class="panel-h"><h2>部署ごとの確定</h2></div>${deptTbl}</section>${colTbl}${rules}`;
};
const PAY_KEYS = { staff_no: '職員番号（4けた）', name: '名前', dept: 'いまの部署', work_days: '出勤した日（打刻の修正で入れた日もふくむ）', work_min: '出勤から退勤まで－休憩',
  ot_min: '決裁された時間外の申請の時間（1日15分未満は数えない）', night_min: '22時〜翌5時に働いた時間（打刻の時刻で）', hol_days: '予定（勤務表）が休みの日に出勤した日', hol_min: '休日出勤の日の実働',
  leave_days: '有給（半日は0.5、時間単位は時間÷8）', special_days: '特別休暇の日', furikae_days: '振替休日の日', absent_days: '欠勤届の日',
  late_n: '遅刻・早退の日（予定とのずれが決まりの分より大きい日）', late_min: '遅刻・早退の時間', miss_days: '退勤の打刻もれの日', closed: '確定した部署なら「済」、まだなら「未」' };
function payColsRead() {
  document.querySelectorAll('.paycols tr[data-pc]').forEach(tr => { const c = PAYX.cols[+tr.dataset.pc]; c.on_ = tr.querySelector('[data-f=on]').checked; c.label = tr.querySelector('[data-f=label]').value; const f = tr.querySelector('[data-f=fmt]'); if (f) c.fmt = f.value; });
}
async function payCsv() {
  const { data, error } = await sb.rpc('payroll_csv', { p_ym: PAYX.ym, p_enc: PAYX.enc });
  if (error) { toast(error.message); return; }
  const bin = atob(data.b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([u8], { type: 'text/csv' }));
  a.download = data.file; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${data.rows}人分を書き出しました${(data.open_depts || []).length ? `（まだ確定していない部署：${data.open_depts.length}つ）` : ''}`);
}

VIEWS.export = function () {
  if (!can('export')) return VIEWS.home();
  const types = S.types.slice().sort((a, b) => (a.sort || 0) - (b.sort || 0));
  const list = exList();
  const nRows = list.reduce((a, r) => a + (T(r.type_id)?.fields || []).filter(fd => fd.kind === 'rows').reduce((b, fd) => { const d = (r.details || []).find(x => x.k === fd.k); return b + (d ? rowsFilled(fd, rowsParse(fd, d.value)).length : 0); }, 0), 0);
  const ids = new Set(list.map(r => r.id));
  const btn = (k, ic, name, about, n) => `<li class="exrow"><div><b>${name}</b><span class="sub">${about}</span></div><button class="btn ${k === 'main' ? 'primary' : ''}" type="button" data-a="exCsv" data-k="${k}" ${n ? '' : 'disabled'}>${icon(ic)}書き出す（${n}行）</button></li>`;
  return `${pageHead('書き出し（CSV）', '決裁された申請などを、種類ごとに Excel で開ける形（CSV）で書き出します。ほかのシステムへ移すときは、ここで書き出したものから変換できます。')}
  <form class="sbar" id="exf"><div class="row">
    <label class="f"><span class="fl">種類</span><select id="exType"><option value="">すべての種類</option>${types.map(t => `<option value="${t.id}" ${+EX.type === t.id ? 'selected' : ''}>${esc(t.name)}${t.in_use ? '' : '（使っていない）'}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">状況</span><select id="exSt">${EX_ST.map(([k, n]) => `<option value="${k}" ${EX.st === k ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">申請日（いつから）</span><input type="date" id="exFrom" value="${esc(EX.from)}"></label>
    <label class="f"><span class="fl">申請日（いつまで）</span><input type="date" id="exTo" value="${esc(EX.to)}"></label>
  </div></form>
  <section class="panel"><h2>この条件の申請：<span class="num">${list.length}</span>件</h2>
    <ul class="exlist">
      ${btn('main', 'down', '1. 申請（1件1行）', '番号・件名・状況・申請者・金額・申請日時・決裁日時・内容・訂正元と、種類ごとの項目（区分・支払い方法など）', list.length)}
      ${btn('rows', 'down', '2. 明細（1行1品）', '物品購入などの明細を、1品1行で（品名・購入先・数量・単価・税率・金額）', nRows)}
      ${btn('route', 'down', '3. 回った人と日時', '段ごとに、回る人・印を押した人・押した日時・代わり。最後の段に「決裁」の印', list.reduce((a, r) => a + routeOf(r.id).length, 0))}
      ${btn('log', 'down', '4. やり取りの記録', '申請・承認・差し戻し・コメント・訂正・添付など、だれが・いつ・何をしたか', S.log.filter(l => ids.has(l.ringi_id)).length)}
      ${btn('files', 'down', '5. 添付書類の一覧', '欄の名前・ファイルの名前・大きさ・付けた人と日時（書類そのものは、申請の画面から開けます）', S.files.filter(f => ids.has(f.ringi_id)).length)}
    </ul>
    <p class="hint">5つの表は、どれも1列目の「内部番号」でつながっています。文字は UTF-8（BOM付き）で、Excel でそのまま開けます（文字化けしません）。「=」「+」「-」「@」で始まる文字は、Excel が式として動かさないよう頭に「'」を付けています（数はそのまま）。書き出せるのは、あなたが見られる申請だけです。</p>
  </section>`;
};
document.addEventListener('change', e => {
  const m = { exType: 'type', exSt: 'st', exFrom: 'from', exTo: 'to' }[e.target.id];
  if (m && S.view === 'export') { EX[m] = e.target.value; render(); }
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'exCsv') exCsv(t.dataset.k);
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a]'); if (!t) return; const a = t.dataset.a;
  if (a === 'wlCsv') wlCsv();
  if (a === 'vbPayCsv') vbPayCsv(t.dataset.ym);
  else if (a === 'wlMore') { WL.more++; render(); }
  else if (a === 'wlAct') { WL.act = t.dataset.k || ''; WL.more = 0; render(); }
});

// ---------------------------------------------------------------- 監査の記録（「監査の記録」を使える人だけ）
const TBL = { logins: 'ログイン', depts: '部署', downloads: 'ファイルの保存', ringi: '申請', ringi_route: '回る順番・印', ringi_signs: '合議の確認', ringi_circ: '回覧', ringi_files: '添付書類', perm_dept: '使える機能（部署ごと）',
  ringi_types: '申請の種類', route_steps: '回る段', posts: '組織図の席', staff: '職員', work: '打刻', leave_grant: '有給の日数',
  bulletins: 'お知らせ', resources: '予約できる物', bookings: '予約', docs: '文書', doc_versions: '文書の版', demo: 'お試し',
  review: '記録の確かめ', work_plan: '勤務の予定', month_confirm: '月末の本人確認', shifts: '勤務の種類', shift_wishes: '休みの希望', ot_hist: '紙の時間外', app_settings: '決まりの数値',
  org_plans: '異動の予約', nikkei_items: '日計表の項目', nikkei_lines: '日計表の明細', nm_hist: '年末調整の控え', stress_results: 'ストレスチェックの結果', perm_overrides: '使える機能（人ごと）', app_features: '機能のスイッチ', type_depts: '届く部署', mails: '院内メール' };
const OPL = { insert: '足した', update: '変えた', delete: '消した', reset: '最初に戻した', pw_reset: 'パスワードを作り直した', pw_change: '本人がパスワードを変えた', pin_set: '4けたの番号を決めた', pin_clear: '4けたの番号を消した', export: '保存した（持ち出した）', review: '確かめた', send: '送った' };
function auditText(a) {
  const d = a.data || {};
  if (a.op === 'update') return Object.entries(d).filter(([k]) => !['updated_at'].includes(k)).slice(0, 4).map(([k, v]) => `${k}：${short(v?.[0])} → ${short(v?.[1])}`).join('　');
  return ['title', 'name', 'purpose', 'label', 'text'].map(k => d[k]).find(Boolean) || (a.op === 'reset' ? `${d.by || ''}が最初の状態に戻しました` : '');
}
const short = v => { const t = v == null ? '（なし）' : typeof v === 'object' ? JSON.stringify(v) : String(v); return t.length > 40 ? t.slice(0, 40) + '…' : t; };
// 止まっている申請の一覧（12/7 あがさん：管理者が見るだけ。代わりに承認はできない）
const STUCK_DAYS = [[3, '3日以上'], [7, '7日以上'], [14, '14日以上'], [0, '申請中すべて']];
async function loadStuck() {
  const { data, error } = await sb.rpc('stuck_list', { p_days: S.stuckDays ?? 3 });
  S.stuck = error ? { error: error.message } : { list: data || [] };
  if (S.view === 'stuck') render();
}
VIEWS.stuck = function () {
  if (!can('stuck') || !S.flowReady) return VIEWS.home();
  if (!S.stuck) { S.stuck = { loading: true }; loadStuck(); }
  const d = S.stuckDays ?? 3, st = S.stuck;
  return `${pageHead('止まっている申請', '申請中のまま進んでいない申請と、いまだれの番で何日待っているかです。')}
  ${guide('見るだけの画面です。ここから代わりに承認することはできません。長く止まっているときは、その人に声をかけるか、不在なら組織図で席の扱いを変えてください。「（席が空）」の申請は、組織図でその席に人を座らせると進みます。')}
  <section class="panel"><div class="row wrap" role="group" aria-label="待っている日数">${STUCK_DAYS.map(([k, n]) => `<button type="button" class="btn sm ${d === k ? 'primary' : ''}" data-a="stuckDays" data-d="${k}" aria-pressed="${d === k}">${n}</button>`).join('')}</div></section>
  <section class="panel flush">${st.loading ? '<p class="pad muted">読み込んでいます…</p>' : st.error ? `<p class="pad">${esc(st.error)}</p>` : st.list.length ? `<div class="dtable"><table class="plain"><thead><tr><th>待っている日数</th><th>番号・種類</th><th>件名</th><th>申請した人</th><th>いまの段</th><th>だれの番</th></tr></thead><tbody>
    ${st.list.map(x => `<tr><td class="num"><b class="${x.days >= 7 ? 'neg' : ''}">${x.days}日</b><span class="sub">${fmtDay(x.since)}から</span></td><td>${esc(x.doc_no || '')}<span class="sub">${esc(x.type)}</span></td><td>${x.title != null ? esc(x.title) : '<span class="muted">（見られない申請）</span>'}</td><td>${esc(x.owner)}<span class="sub">${esc(x.dept || '')}</span></td><td>${esc(x.step)}</td><td>${x.empty ? `<b class="neg">${esc((x.who || '席が空').replace(/[（）]/g, ''))}</b>` : esc(x.who || '')}</td></tr>`).join('')}
  </tbody></table></div><p class="small muted pfoot">${st.list.length}件。古い順に並んでいます。</p>` : emptyArt('止まっている申請はありません', d ? `${d}日以上待っている申請はありません。` : '')}</section>`;
};
// ---------------------------------------------------------------- 職員を追加する（12/7 監査の大6）
// 職員のログインを作る・止める・戻す、パスワードの作り直し、部署と席を足す。機能のスイッチでは切れない。
// だれができるかは「使える機能」（はじめは全体の管理者だけ）。承認する人・管理の機能を持つ人は全体の管理者だけ
const stCan = () => (can('staff_add') || can('staff_pw') || can('dept_add'));
async function loadStaffAdm() {
  if (!(can('staff_add') || can('staff_pw'))) { S.stAdm = { list: [] }; return; }
  const { data, error } = await sb.rpc('staff_admin_list');
  S.stAdm = error ? { error: error.message } : { map: Object.fromEntries((data || []).map(x => [x.id, x])) };
  if (S.view === 'staffadm') render();
}
// パスワードは何文字以上か（データの側の決まりの数値 pw_min。12/13 あがさん：国のチェックリストに合わせて13文字以上）
const pwMin = () => Math.min(32, Math.max(8, SETV('pw_min', 13)));
const pwHint = () => `空のままにすると、まぎらわしい字を使わない${Math.max(pwMin(), 10)}文字のパスワードを作ります。自分で決めるときは${pwMin()}文字以上で、英字と数字を両方まぜます（ログイン名入りは不可）。`;
function stShownBox() {
  const x = S.stShown; if (!x) return '';
  return `<section class="panel pwshow" role="status"><h2>${x.kind === 'new' ? `${esc(x.name)}さんのログインを作りました` : `${esc(x.name)}さんのパスワードを作り直しました`}</h2>
    <table class="plain kv"><tr><th>ログイン名</th><td class="num"><b>${esc(x.login)}</b></td></tr><tr><th>パスワード</th><td class="num"><b class="pwtext">${esc(x.password)}</b></td></tr></table>
    <p class="small">このパスワードは、この画面を閉じると二度と出ません（どこにも残していません）。紙に書くなどして本人に直接渡してください。本人はログインしたあと「パスワードを変える」で自分のものに変えられます。</p>
    <div class="row"><button class="btn" type="button" data-a="stShownOff">渡したので閉じる</button></div></section>`;
}
// ---- 職員をまとめて登録する（12/13 改善案4）：院内の職員一覧（Excel・CSV）を読み、確かめてから一度に登録する。
//   列は見出しの名前で見分ける（並びは自由）：職員番号・名前（氏名）・部署・職種・入職日（なくてよい）・ログイン名（なくてよい＝職員番号）
//   作ったログイン名と最初のパスワードは、部署ごとに配る紙として印刷できる（この画面を閉じると、もう出ない）
const SB_COLS = { staff_no: ['職員番号', '職員no', '番号'], name: ['名前', '氏名', '職員名'], dept: ['部署', '所属', '部署名'], title: ['職種', '職名'],
  hired: ['入職日', '入社日', '採用日'], login: ['ログイン名', 'ログイン', 'id'], password: ['パスワード', '最初のパスワード', '初期パスワード'] };
function csvParse(text) {   // ダブルクォートの中の , と改行も扱う
  const rows = []; let row = [], cell = '', q = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; continue; }
    if (c === '"') q = true; else if (c === ',' || c === '\t') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(x => String(x).trim() !== ''));
}
async function readTable(f) {   // Excel（.xlsx）か CSV（UTF-8 か Shift_JIS）を、行の並びにする
  if (f.size > 3e6) throw new Error('ファイルが大きすぎます（3MBまで）');
  const buf = await f.arrayBuffer();
  if (/\.xlsx$/i.test(f.name)) return (await readXlsxRows(buf)).map(r => r.map(x => x == null ? '' : String(x)));
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('�')) { try { text = new TextDecoder('shift_jis').decode(buf); } catch (_) {} }
  return csvParse(text);
}
function sbRowsFrom(table) {
  const norm = s => String(s || '').replace(/[\s　（）()]/g, '').toLowerCase();
  const hi = table.findIndex(r => r.some(c => SB_COLS.staff_no.includes(norm(c))) && r.some(c => SB_COLS.name.includes(norm(c))));
  if (hi < 0) throw new Error('見出しの行（「職員番号」「名前」「部署」「職種」）が見つかりません');
  const head = table[hi].map(norm), col = {};
  Object.entries(SB_COLS).forEach(([k, names]) => { const j = head.findIndex(h => names.includes(h)); if (j >= 0) col[k] = j; });
  const miss = ['dept', 'title'].filter(k => col[k] == null);
  if (miss.length) throw new Error(`見出しに「${miss.map(k => SB_COLS[k][0]).join('」「')}」がありません`);
  const cellDate = v => { const s = String(v || '').trim(); if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + +s * 864e5); return d.toISOString().slice(0, 10); } return s; };   // Excel の日付（通し番号）
  return table.slice(hi + 1).map(r => ({ staff_no: String(r[col.staff_no] ?? '').trim(), name: String(r[col.name] ?? '').trim(), dept: String(r[col.dept] ?? '').trim(),
    title: String(r[col.title] ?? '').trim(), hired: col.hired != null ? cellDate(r[col.hired]) : '', login: col.login != null ? String(r[col.login] ?? '').trim() : '',
    password: col.password != null ? String(r[col.password] ?? '') : '' })).map(x => (/^\d{1,3}$/.test(x.staff_no) ? { ...x, staff_no: x.staff_no.padStart(4, '0') } : x));   // Excel で頭の0が落ちた番号は4けたに
}
function staffBulkPanel() {
  const B = S.sbulk || {};
  const res = B.res;
  const list = res ? res.rows : [];
  return `<section class="panel" id="sbulk"><h2>一覧からまとめて登録する</h2>
    <p class="small muted" style="margin-top:0">院内の職員一覧（Excel か CSV）を選ぶと、登録する前に1行ずつ確かめます。見出しの行に「職員番号」（4けた）「名前」「部署」「職種」が要ります（「入職日」「パスワード」「ログイン名」はなくてもかまいません。ログイン名がないときは職員番号をログイン名にします）。
      部署の名前は組織図と同じにしてください。1行でもまちがいがあると、1人も登録しません。「パスワード」の列があれば、そのパスワードで登録します（${pwMin()}文字以上・英字と数字を両方まぜる・ログイン名を入れない）。列がない人のパスワードは自動で作り、登録したあとに部署ごとに配る紙で印刷できます（この画面を離れると、もう出ません）。</p>
    ${res && res.done ? '' : `<div class="row"><label class="btn" for="sbFile">${icon('file')}一覧のファイルを選ぶ</label><input type="file" id="sbFile" accept=".csv,.txt,.xlsx" hidden>
      ${B.name ? `<span class="small">${esc(B.name)}（${list.length || (B.rows || []).length}人）</span>` : ''}</div>`}
    ${B.error ? `<div class="errnote" style="margin-top:8px">${esc(B.error)}</div>` : ''}
    ${res ? `${res.done ? `<div class="note okn" style="margin-top:8px"><b>${list.length}人を登録しました。</b>ログイン名と最初のパスワードを、部署ごとの紙で配ってください。最初に入ったら、本人が「パスワードを変える」で変えます。</div>
        <div class="row" style="margin-top:8px"><button class="btn primary" type="button" data-a="sbPrint">${icon('print')}部署ごとに配る紙を印刷する</button><button class="btn" type="button" data-a="sbDone">終わる（パスワードを画面から消す）</button></div>`
      : res.bad ? `<div class="errnote" style="margin-top:8px">${res.bad}行にまちがいがあります。一覧を直して、もう一度選んでください（まだ1人も登録していません）。</div>`
      : `<div class="note okn" style="margin-top:8px">${list.length}人とも登録できます。</div><div class="row" style="margin-top:8px"><button class="btn primary" type="button" data-a="sbGo">${icon('new')}${list.length}人を登録する</button><button class="btn" type="button" data-a="sbDone">やめる</button></div>`}
      <div class="dtable" style="margin-top:8px"><table class="plain sbt"><thead><tr><th>行</th><th>職員番号</th><th>名前</th><th>部署</th><th>職種</th><th>入職日</th><th>ログイン名</th><th>${res.done ? '最初のパスワード' : '確かめ'}</th></tr></thead><tbody>
      ${(res.bad ? list.filter(x => !x.ok).concat(list.filter(x => x.ok)) : list).map(x => `<tr class="${x.ok ? '' : 'ng'}"><td class="num">${x.n}</td><td class="num">${esc(x.staff_no)}</td><td>${esc(x.name)}</td><td>${esc(x.dept)}</td><td>${esc(x.title)}</td><td class="num">${x.hired ? esc(x.hired) : ''}</td><td class="num">${esc(x.login)}</td>
        <td>${res.done ? (x.password ? `<span class="num">${esc(x.password)}</span>` : '<span class="muted small">一覧のとおり</span>') : x.ok ? '<span class="lbl ok">OK</span>' : `<span class="lbl back">直す</span> <span class="small">${esc(x.msg)}</span>`}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
  </section>`;
}
function sbPrintDocs() {
  const rows = (S.sbulk?.res?.rows || []);
  const by = {}; rows.forEach(x => (by[x.dept] = by[x.dept] || []).push(x));
  const url = location.origin + location.pathname;
  const at = new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, dateStyle: 'medium' }).format(new Date());
  const docs = [];
  Object.entries(by).forEach(([dept, xs]) => { for (let i = 0; i < xs.length; i += 25) {
    const part = xs.slice(i, i + 25), pg = xs.length > 25 ? `（${i / 25 + 1}／${Math.ceil(xs.length / 25)}）` : '';
    docs.push(`<section class="printdoc pmain" aria-hidden="true"><div class="pdtitle long">${esc(dept)}　ログインのお知らせ${pg}</div>
      <p>稟議・勤怠の画面（${esc(url)}）に、下のログイン名と最初のパスワードで入ってください。<b>入ったら、すぐに「パスワードを変える」で自分だけのパスワードに変えてください。</b>このお知らせは、本人に切り分けて渡し、ほかの人に見せないでください。</p>
      <table class="pkv"><tr><th>名前</th><th>職員番号</th><th>ログイン名</th><th>最初のパスワード</th></tr>${part.map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.staff_no)}</td><td>${esc(x.login)}</td><td>${x.password ? esc(x.password) : '（一覧のとおり）'}</td></tr>`).join('')}</table>
      <p class="pfoot">${at} 作成${tri('　※架空のデータです')}</p></section>`); } });
  return docs;
}
async function sbFile(f) {
  S.sbulk = { name: f.name };
  try {
    const rows = sbRowsFrom(await readTable(f));
    if (!rows.length) throw new Error('一覧に職員が入っていません');
    if (rows.length > 1000) throw new Error('一度に登録できるのは1,000人までです。一覧を分けてください');
    S.sbulk.rows = rows;
    const { data, error } = await sb.rpc('staff_bulk', { p_rows: rows, p_go: false });
    if (error) throw new Error(error.message);
    S.sbulk.res = data;
  } catch (err) { S.sbulk.error = err.message || '読めませんでした'; }
  render();
}

// ---- 退職する人をまとめて止める（12/16 あがさん）：一覧（職員番号・退職日）を読み、退職日の次の日の朝にログインを止める
async function loadRetirePlans() {
  const { data, error } = await sb.from('retire_plans').select('*').order('left_on').order('id');
  S.rplans = error ? { error: error.message } : { list: data || [] };
  if (S.view === 'staffadm') render();
}
function retirePanel() {
  if (!S.rplans) { S.rplans = { loading: true }; loadRetirePlans(); }
  const R = S.rbulk || {}, res = R.res, list = res ? res.rows : [];
  const L = S.rplans, wait = (L.list || []).filter(p => !p.done_at && !p.cancel_at), done = (L.list || []).filter(p => p.done_at).slice(-5).reverse();
  const nm = id => { const x = S.staffAll.find(s => s.id === id); return x ? `${x.name}（${x.staff_no}・${deptName(x.dept_id)}）` : ''; };
  return `<section class="panel" id="rbulk"><h2>退職する人をまとめて止める</h2>
    <p class="small muted" style="margin-top:0">一覧（Excel か CSV）を選ぶと、止める前に1行ずつ確かめます。見出しの行に「職員番号」と「退職日」が要ります。
      退職日の当日までは使え、<b>退職日の次の日の朝</b>に自動でログインを止めます（人は消さず、出した申請や記録は残ります）。退職日をもう過ぎている人は、予約したときにすぐ止めます。
      師長などの席に座っている人は止められないので、先に組織図で席から外してください。1行でもまちがいがあると、1人も予約しません。</p>
    ${res && res.done ? '' : `<div class="row"><label class="btn" for="rbFile">${icon('file')}退職する人の一覧を選ぶ</label><input type="file" id="rbFile" accept=".csv,.txt,.xlsx" hidden>
      ${R.name ? `<span class="small">${esc(R.name)}（${list.length || (R.rows || []).length}人）</span>` : ''}</div>`}
    ${R.error ? `<div class="errnote" style="margin-top:8px">${esc(R.error)}</div>` : ''}
    ${res ? `${res.done ? `<div class="note okn" style="margin-top:8px"><b>${list.length}人の退職を予約しました。</b>${res.stopped_now ? `退職日を過ぎていた ${res.stopped_now}人は、いま止めました。` : ''}</div>
        <div class="row" style="margin-top:8px"><button class="btn" type="button" data-a="rbDone">閉じる</button></div>`
      : res.bad ? `<div class="errnote" style="margin-top:8px">${res.bad}行にまちがいがあります。一覧を直して、もう一度選んでください（まだ1人も予約していません）。</div>`
      : `<div class="note okn" style="margin-top:8px">${list.length}人とも予約できます。</div><div class="row" style="margin-top:8px"><button class="btn primary danger" type="button" data-a="rbGo">${list.length}人の退職を予約する</button><button class="btn" type="button" data-a="rbDone">やめる</button></div>`}
      <div class="dtable" style="margin-top:8px"><table class="plain sbt"><thead><tr><th>行</th><th>職員番号</th><th>名前</th><th>部署</th><th>退職日</th><th>${res.done ? '' : '確かめ'}</th></tr></thead><tbody>
      ${(res.bad ? list.filter(x => !x.ok).concat(list.filter(x => x.ok)) : list).map(x => `<tr class="${x.ok ? '' : 'ng'}"><td class="num">${x.n}</td><td class="num">${esc(x.staff_no)}</td><td>${esc(x.name || '')}</td><td>${esc(x.dept || '')}</td>
        <td class="num">${x.left_on ? esc(String(x.left_on).replace(/-/g, '/')) : ''}${x.now && x.ok ? ' <span class="lbl back">すぐ止める</span>' : ''}</td>
        <td>${res.done ? '' : x.ok ? '<span class="lbl ok">OK</span>' : `<span class="lbl back">直す</span> <span class="small">${esc(x.msg)}</span>`}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
    <h3 class="sect">予約している退職${wait.length ? `（${wait.length}人）` : ''}</h3>
    ${L.loading ? '<p class="small muted">読んでいます…</p>' : L.error ? `<div class="errnote">${esc(L.error)}</div>`
      : wait.length ? `<ul class="plainlist">${wait.map(p => `<li class="oplan"><div><b>${esc(p.left_on.replace(/-/g, '/'))} 退職</b>　${esc(nm(p.staff_id))}　<span class="small muted">次の日の朝に止めます</span></div>
          <div class="row"><button class="btn sm danger" type="button" data-a="rbCancel" data-id="${p.id}">予約を取り消す</button></div></li>`).join('')}</ul>`
      : '<p class="small muted">予約している退職はありません。</p>'}
    ${done.length ? `<h3 class="sect">最近止めた人</h3><ul class="plainlist">${done.map(p => `<li class="oplan"><div><b>${esc(p.left_on.replace(/-/g, '/'))} 退職</b>　${esc(nm(p.staff_id))}
      ${p.failed ? `<span class="lbl back">止められませんでした</span><span class="sub">${esc(p.failed)}</span>` : `<span class="lbl ok">止めました</span><span class="sub">${fmtAt(p.done_at)}</span>`}</div></li>`).join('')}</ul>` : ''}
  </section>`;
}
function rbRowsFrom(table) {
  const norm = s => String(s || '').replace(/[\s　（）()]/g, '').toLowerCase();
  const hi = table.findIndex(r => r.some(c => SB_COLS.staff_no.includes(norm(c))) && r.some(c => ['退職日', '退職する日', '退社日'].includes(norm(c))));
  if (hi < 0) throw new Error('見出しの行（「職員番号」「退職日」）が見つかりません');
  const head = table[hi].map(norm), cn = head.findIndex(h => SB_COLS.staff_no.includes(h)), cd = head.findIndex(h => ['退職日', '退職する日', '退社日'].includes(h));
  const cellDate = v => { const s = String(v || '').trim(); if (/^\d{5}$/.test(s)) { const d = new Date(Date.UTC(1899, 11, 30) + +s * 864e5); return d.toISOString().slice(0, 10); } return s; };   // Excel の日付（通し番号）
  return table.slice(hi + 1).map(r => ({ staff_no: String(r[cn] ?? '').trim().replace(/^\d{1,3}$/, v => v.padStart(4, '0')), left_on: cellDate(r[cd]) }))
    .filter(x => x.staff_no || x.left_on);
}
async function rbFile(f) {
  S.rbulk = { name: f.name };
  try {
    const rows = rbRowsFrom(await readTable(f));
    if (!rows.length) throw new Error('一覧に職員が入っていません');
    if (rows.length > 1000) throw new Error('一度に入れられるのは1,000人までです。一覧を分けてください');
    S.rbulk.rows = rows;
    const { data, error } = await sb.rpc('retire_bulk', { p_rows: rows, p_go: false });
    if (error) throw new Error(error.message);
    S.rbulk.res = data;
  } catch (err) { S.rbulk.error = err.message || '読めませんでした'; }
  render();
}

// ---- 異動の予約（12/13 改善案4）：組織図の下書きに「この日から」を付けて残す。その日に自動で組織図に入る
async function loadOrgPlans() {
  const { data, error } = await sb.from('org_plans').select('*').is('cancel_at', null).order('on_date').order('id');
  S.orgPlans = error ? { error: error.message } : { list: (data || []).filter(p => !p.cancel_at) };
  if (S.view === 'org') render();
}
function orgPlanPanel() {
  if (!can('org')) return '';
  if (!S.orgPlans) { S.orgPlans = { loading: true }; loadOrgPlans(); }
  const L = S.orgPlans; 
  const wait = (L.list || []).filter(p => !p.done_at), done = (L.list || []).filter(p => p.done_at).slice(-5).reverse();
  const pv = S.orgPlanPv || {};
  const item = p => `<li class="oplan"><div><b>${esc(p.on_date.replace(/-/g, '/'))}から</b>　<span class="small muted">${p.ringi_id ? `「部署の異動」の申請の決裁で ${fmtAt(p.at)} に予約` : `${esc(P(p.by_id).name || '')}さんが ${fmtAt(p.at)} に予約`}</span>
      ${p.done_at ? (p.failed ? `<span class="lbl back">入れられませんでした</span><span class="sub">${esc(p.failed)}</span>` : `<span class="lbl ok">入れました</span><span class="sub">${fmtAt(p.done_at)}・担当が変わった申請 ${(p.result || []).length}件</span>`) : ''}</div>
      <ol class="draftlist small">${(p.texts || []).map(t => `<li>${esc(t)}</li>`).join('') || `<li>${(p.ops || []).length}件の変更</li>`}</ol>
      ${p.done_at ? '' : `<div class="row"><button class="btn sm" type="button" data-a="opPreview" data-id="${p.id}">今の時点で入れたら変わること</button><button class="btn sm danger" type="button" data-a="opCancel" data-id="${p.id}">予約を取り消す</button></div>
      ${pv.id === p.id ? (pv.loading ? '<p class="small muted">調べています…</p>' : pv.error ? `<div class="errnote">${esc(pv.error)}</div>` : pv.items.length
        ? `<p class="small">今入れると、回っている途中の申請 <b>${pv.items.length}件</b>の担当が変わります（当日の状態で、もう一度決まります）。</p><ul class="affect">${pv.items.map(i => `<li><b>${esc(i.title)}</b>　${esc(i.label)}：${esc(i.from)} → <b>${esc(i.to)}</b></li>`).join('')}</ul>`
        : '<p class="small muted">今入れても、回っている途中の申請への影響はありません。</p>') : ''}`}</li>`;
  return `<section class="panel" id="orgPlans"><h2>予約した異動</h2>
    <p class="small muted" style="margin-top:0">上の「動かした内容」に日付を付けて「この日から変える（予約）」を押すと、ここに残ります。その日の朝の最初の見張り（だれかが入ったとき）で組織図に入り、予約した人にお知らせが届きます。入る前なら取り消せます。</p>
    ${L.loading ? '<p class="small muted">読んでいます…</p>' : L.error ? `<div class="errnote">${esc(L.error)}</div>`
      : wait.length ? `<ul class="plainlist">${wait.map(item).join('')}</ul>` : '<p class="small muted">予約している異動はありません。</p>'}
    ${done.length ? `<h3 class="sect">最近入った予約</h3><ul class="plainlist">${done.map(item).join('')}</ul>` : ''}
    <h3 class="sect">一覧（Excel・CSV）から異動を入れる</h3>
    <p class="small muted" style="margin-top:0">見出しの行に「職員番号」と「移る部署」（または「部署」）がある一覧を選ぶと、所属を移す内容が上の「動かした内容」に入ります。席に座らせるのは、組織図でカードを動かしてください。</p>
    <div class="row"><label class="btn" for="omFile">${icon('file')}異動の一覧を選ぶ</label><input type="file" id="omFile" accept=".csv,.txt,.xlsx" hidden></div>
    ${S.omErr ? `<div class="errnote" style="margin-top:8px">${S.omErr.map(esc).join('<br>')}</div>` : ''}
  </section>`;
}
async function omFile(f) {
  S.omErr = null;
  let table; try { table = await readTable(f); } catch (err) { S.omErr = [err.message]; render(); return; }
  const norm = s => String(s || '').replace(/[\s　（）()]/g, '');
  const hi = table.findIndex(r => r.some(c => norm(c) === '職員番号'));
  const head = hi >= 0 ? table[hi].map(norm) : [];
  const cn = head.indexOf('職員番号'), cd = ['移る部署', '新しい部署', '異動先', '部署'].map(h => head.indexOf(h)).find(j => j >= 0);
  if (hi < 0 || cd == null) { S.omErr = ['見出しの行に「職員番号」と「移る部署」がありません']; render(); return; }
  const errs = [], items = [];
  const han = s => String(s || '').trim().replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  table.slice(hi + 1).forEach((r, i) => {
    const no = han(r[cn]).replace(/^\d{1,3}$/, v => v.padStart(4, '0')), dn = String(r[cd] || '').trim(); if (!no && !dn) return;   // Excel で頭の0が落ちた番号は4けたに
    const st = S.staffAll.find(x => x.staff_no === no), d = S.depts.find(x => x.name === dn);
    if (!st) errs.push(`${hi + i + 2}行目：職員番号 ${no} の職員がいません`);
    else if (!d) errs.push(`${hi + i + 2}行目：部署「${dn}」が組織図にありません`);
    else if (st.id === S.me.id) errs.push(`${hi + i + 2}行目：自分の所属は自分では変えられません`);
    else if (st.dept_id !== d.id) items.push({ st, d });
  });
  if (errs.length) { S.omErr = errs.slice(0, 20).concat(errs.length > 20 ? [`ほか${errs.length - 20}件`] : []); render(); return; }
  if (!items.length) { S.omErr = ['移る人がいません（全員もうその部署です）']; render(); return; }
  items.forEach(({ st, d }) => S.orgDraft.push({ ops: [{ op: 'move', staff: st.id, dept: d.id }], text: `${st.name}さんを${deptName(st.dept_id)}から${d.name}へ移す` }));
  toast(`${items.length}人の異動を「動かした内容」に入れました。日付を付けて予約してください`);
  orgChanged();
}
VIEWS.staffadm = function () {
  if (!stCan()) return VIEWS.home();
  const canAdd = can('staff_add'), canPw = can('staff_pw') || can('perm'), canDept = can('dept_add'), adm = can('perm');
  if ((canAdd || canPw) && !S.stAdm) { S.stAdm = { loading: true }; loadStaffAdm(); }
  const info = id => S.stAdm?.map?.[id] || {};
  const q = (S.stQ || '').trim();
  const all = S.staffAll.filter(x => !q || [x.name, x.login, x.staff_no, deptName(x.dept_id), x.title].some(v => String(v || '').includes(q)))
    .filter(x => S.stStopped || !x.stopped_at);
  const deptOpts = sel => S.depts.map(d => `<option value="${d.id}" ${sel === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
  const row = x => {
    const g = info(x.id).guarded, lock = g && !adm, ed = S.stEdit === x.id, self = x.id === S.me.id;
    const state = x.stopped_at ? `<span class="lbl back">止めている</span><span class="sub">${fmtDay(x.stopped_at)}から</span>` : '<span class="lbl ok">使える</span>';
    if (ed) return `<tr><td colspan="7"><div class="form stedit">
      <label class="f"><span class="fl">名前</span><input id="seName" value="${esc(x.name)}"></label>
      <label class="f"><span class="fl">職種</span><input id="seTitle" value="${esc(x.title)}"></label>
      <label class="f"><span class="fl">職員番号（4けた）</span><input id="seNo" inputmode="numeric" value="${esc(x.staff_no)}"></label>
      <div class="row wide"><button class="btn" type="button" data-a="stEditOff">やめる</button><button class="btn primary" type="button" data-a="stSave" data-id="${x.id}">${icon('check')}直す</button></div>
      <p class="small muted wide">部署を替えるときは、組織図で席や所属を移してください。</p></div></td></tr>`;
    const btns = [
      canAdd && !self && !lock ? `<button class="btn sm" type="button" data-a="stEdit" data-id="${x.id}">直す</button>` : '',
      canPw && !self && !lock && !x.stopped_at ? `<button class="btn sm" type="button" data-a="stPw" data-id="${x.id}">${icon('key')}パスワードを作り直す</button>` : '',
      canPw && !self && !lock && !x.stopped_at && info(x.id).guarded ? `<button class="btn sm" type="button" data-a="stPin" data-id="${x.id}">4けたの番号を消す</button>` : '',
      canAdd && !self && !lock ? `<button class="btn sm ${x.stopped_at ? '' : 'danger'}" type="button" data-a="stStop" data-id="${x.id}" data-stop="${x.stopped_at ? '0' : '1'}">${x.stopped_at ? 'ログインを戻す' : 'ログインを止める'}</button>` : ''].join('');
    return `<tr class="${x.stopped_at ? 'muted' : ''}"><td><b>${esc(x.name)}</b><span class="sub">${esc(x.title || '')}${x.post_title ? '・' + esc(x.post_title) : ''}</span></td>
      <td class="num">${esc(x.login)}</td><td class="num">${esc(x.staff_no || '')}</td><td>${esc(deptName(x.dept_id))}</td><td>${state}</td>
      <td class="num small">${info(x.id).last_in ? fmtAt(info(x.id).last_in) : '<span class="muted">まだ</span>'}</td>
      <td><div class="row wrap">${btns || (lock ? '<span class="small muted">全体の管理者だけが扱えます</span>' : self ? '<span class="small muted">自分</span>' : '')}</div></td></tr>`;
  };
  return `${pageHead('職員を追加する', '職員のログインを作る・止める、パスワードの作り直し、部署と席を足す画面です。')}
  ${guide('職員は消さずに<b>止めます</b>（退職など）。止めると、その人はログインできなくなり、いまのログインも切れます。出した申請や記録はそのまま残ります。席に座っている人を止めるときは、先に組織図で席を替えてください。<br>承認する人（席に座っている人）・管理の機能を持つ人のパスワードの作り直しと、止める・戻すのは、全体の管理者だけです。')}
  ${stShownBox()}
  ${canAdd ? `<section class="panel"><h2>職員を足す</h2><form id="saddf" class="form" autocomplete="off">
    <label class="f"><span class="fl">名前<span class="req">※必須</span></span><input id="saName" placeholder="例：山田 花子" required></label>
    <label class="f"><span class="fl">ログイン名</span><input id="saLogin" autocapitalize="none" spellcheck="false" placeholder="空なら職員番号"><span class="hint">ふだんは空のままにします（職員番号がログイン名になります）。変えるときは半角の英小文字・数字（と _ . -）で2〜30文字。あとから変えられません。</span></label>
    <label class="f"><span class="fl">職員番号（4けた）<span class="req">※必須</span></span><input id="saNo" inputmode="numeric" placeholder="例：1234"><span class="hint">ログインのIDにもなります。</span></label>
    <label class="f"><span class="fl">部署<span class="req">※必須</span></span><select id="saDept"><option value="">選んでください</option>${deptOpts(null)}</select><span class="hint">その部署に付いている機能・届く申請が、そのまま効きます。</span></label>
    <label class="f"><span class="fl">職種<span class="req">※必須</span></span><input id="saTitle" placeholder="例：看護師"></label>
    <label class="f"><span class="fl">入職日</span><input id="saHired" type="date"><span class="hint">入れると有給の日数の計算に使います。</span></label>
    <label class="f wide"><span class="fl">パスワード</span><input id="saPw" autocomplete="new-password" placeholder="空のままで自動で作る"><span class="hint">${pwHint()}</span></label>
    <div class="row wide"><button class="btn primary" type="submit">${icon('new')}職員を足す</button></div></form></section>` : ''}
  ${canAdd ? staffBulkPanel() : ''}
  ${canAdd ? retirePanel() : ''}
  ${canAdd || canPw ? `<section class="panel flush"><div class="pad"><h2>職員の一覧</h2>
    <form class="sbar" id="stqf" role="search"><label class="f sq"><span class="fl">探す</span><span class="sin">${icon('search')}<input id="stQ" value="${esc(S.stQ || '')}" placeholder="名前・ログイン名・職員番号・部署"></span></label>
    <div class="sbtn"><button class="btn" type="submit">${icon('search')}探す</button></div></form>
    <div class="checks"><label><input type="checkbox" data-a="stStopped" ${S.stStopped ? 'checked' : ''}> 止めている人も出す</label></div></div>
    ${S.stAdm?.error ? `<p class="pad">${esc(S.stAdm.error)}</p>` : `<div class="dtable"><table class="plain sttable"><thead><tr><th>名前</th><th>ログイン名</th><th>職員番号</th><th>部署</th><th>状態</th><th>最後にログイン</th><th></th></tr></thead><tbody>${all.map(row).join('')}</tbody></table></div><p class="small muted pfoot">${all.length}人</p>`}</section>` : ''}
  ${canDept ? `<section class="panel"><h2>部署を足す</h2><form id="sdeptf" class="form">
      <label class="f"><span class="fl">部署の名前</span><input id="sdName" placeholder="例：8階病棟"></label>
      <label class="f"><span class="fl">上の部署</span><select id="sdParent"><option value="">選んでください</option>${deptOpts(null)}</select></label>
      <div class="row wide"><button class="btn" type="submit">${icon('new')}部署を足す</button></div></form></section>
    <section class="panel"><h2>席を足す</h2><form id="spostf" class="form">
      <label class="f"><span class="fl">部署</span><select id="spDept"><option value="">選んでください</option>${deptOpts(null)}</select></label>
      <label class="f"><span class="fl">席の名前</span><input id="spName" placeholder="例：師長・副師長・主任"></label>
      <label class="f wide"><span class="fl">席の種類</span><select id="spKind"><option value="boss">所属長の席（部署のいちばん上。印を押す）</option><option value="second">2番手の席（副師長など）</option><option value="other">印を押さない席</option></select></label>
      <div class="row wide"><button class="btn" type="submit">${icon('new')}席を足す</button></div></form>
    <p class="small muted">人を席に座らせるのは、組織図の画面です。</p></section>` : ''}`;
};
// 自分のパスワードを変える（12/7 監査：個人のアカウントは管理者が配り、あとは本人が変える）
VIEWS.mypw = function () {
  return `${pageHead('パスワードを変える', '自分のログインのパスワードを変えます。')}
  ${guide('ほかの人に知られないパスワードにしてください。' + pwMin() + '文字以上で、英字と数字を両方まぜてください。ログイン名入りは使えません。共用のパソコンでは、ブラウザに「パスワードを保存」させないでください。')}
  <section class="panel"><form id="mypwf" class="form" autocomplete="off">
    <label class="f wide"><span class="fl">今のパスワード</span><input id="mpOld" type="password" autocomplete="current-password" required></label>
    <label class="f"><span class="fl">新しいパスワード</span><input id="mpNew" type="password" autocomplete="new-password" required></label>
    <label class="f"><span class="fl">新しいパスワード（もう一度）</span><input id="mpNew2" type="password" autocomplete="new-password" required></label>
    <div class="row wide"><button class="btn primary" type="submit">${icon('key')}パスワードを変える</button></div></form></section>
  ${S.me.is_boss || (S.posts || []).some(p => p.holder_id === S.me.id) || isAdmin() ? `<section class="panel"><h2>ログインのときの4けたの番号を変える</h2><form id="mypinf" class="form" autocomplete="off">
    <label class="f"><span class="fl">今の番号</span><input id="mnOld" class="masked" inputmode="numeric" maxlength="4" autocomplete="off"></label>
    <label class="f"><span class="fl">新しい番号</span><input id="mnNew" class="masked" inputmode="numeric" maxlength="4" autocomplete="off"></label>
    <div class="row wide"><button class="btn" type="submit">${icon('key')}番号を変える</button></div></form></section>` : ''}
  ${ntPanel()}
  ${myLoginsPanel()}`;
};
// 自分の最近のログイン（12/13 大手と同じ。本人だけが見られる）。覚えのないログインがあれば、パスワードを変えて管理者に知らせる
async function loadMyLogins() {
  const { data, error } = await sb.rpc('my_logins');
  S.myLogins = error ? { error: error.message } : { list: data || [] };
  if (S.view === 'mypw') render();
}
function myLoginsPanel() {
  if (!S.myLogins) { S.myLogins = { loading: true }; loadMyLogins(); }
  const L = S.myLogins;
  return `<section class="panel flush"><div class="pad"><h2>自分の最近のログイン</h2><p class="small muted">あなたの名前で入った・入れなかった・ログアウトした記録です（新しい順に30件）。覚えのないものがあれば、すぐにパスワードを変えて、全体の管理者に知らせてください。</p></div>
    ${L.loading ? '<p class="pad muted">読み込んでいます…</p>' : L.error ? `<p class="pad">${esc(L.error)}</p>` : L.list.length ? `<div class="dtable"><table class="plain mylog"><thead><tr><th>日時</th><th>できごと</th><th>つないだ元</th><th>ブラウザ</th></tr></thead><tbody>
    ${L.list.map(x => `<tr><td class="num">${fmtAt(x.at)}</td><td>${x.event === 'fail' ? `<span class="lbl back">${esc(LOGEV.fail)}</span>` : esc(LOGEV[x.event] || x.event)}</td><td class="num small">${esc(x.ip || '')}</td><td class="small">${esc(uaShort(x.ua))}</td></tr>`).join('')}</tbody></table></div>` : '<p class="pad muted">まだ記録はありません。</p>'}</section>`;
}
// ---------------------------------------------------------------- 監査の記録の画面（12/13 記録を大手並みに）
// 4つの記録：変えた・保存した（監査の記録）／ログイン・ログアウト／見た（開いた）／断られた操作。
// どれも、人・期間で しぼれる。書き出し（CSV、1万件まで）は、書き出したこと自体も記録に残る。
const AUF = () => S.auF || (S.auF = { who: '', from: '', to: '', tbl: '', ev: '', kind: '' });
const LOGEV = { login: '入れた', fail: '入れなかった', logout: 'ログアウト（自分で）', auto: 'ログアウト（使っていないので自動で）', closed: 'ログアウト（ブラウザを閉じた）', timeout: 'ログアウト（時間切れ）', forced: 'ログアウト（止めた・パスワードが変わった）',
  lock: '画面に鍵をかけた', unlock: '画面の鍵を開けた', unlock_fail: '画面の鍵の番号がちがった', switch: 'ログアウト（画面の鍵で「別の人が使う」）', expired: 'ログアウト（長く使わなかった・ログインから長くたった）', pin_out: 'ログアウト（画面の鍵の番号を5回まちがえた）' };
const VKIND = { ringi: '申請を開いた', file: '添付を開いた', page: '画面を開いた' };
const RKIND = { rpc: '手続き', table: '表を読む', storage: '添付書類', session: 'ログインが切れていた', night: '夜の見張り', function: 'AIの窓口' };
const PAGE_NAMES = { admin: '種類と回る順番', agents: '出張の旅行代理店', all: '全体の一覧', archive: '書類の保管', attclose: '勤怠の月の締め', buy: '購入', site: '病院の場所',
  contracts: '雇用契約', done: '決裁済み', dorm: '職員寮', car: '車両管理', price: '値段の確かめ（AI）', export: '書き出し（CSV）', feat: '機能のスイッチ', hr: '入職・退職の手続き', lics: '資格・免許', list: 'わたしの申請',
  mail: '院内メール', mailAdmin: '院内メールの確かめ', nenmatsu: '年末調整', nikkei: '受付の日計表', nmAdmin: '年末調整（担当）', org: '組織図', ot: '時間外の見張り', otbulk: '時間外のまとめ申請',
  payroll: '給与の書き出し', perm: '使える機能', shime: '締め', staffadm: '職員を追加する', stress: 'ストレスチェック', stuck: '止まっている申請', sub: '回覧', team: '部署の勤務',
  vbox: '課の受け箱', wait: '承認待ち', work: '勤怠', worklog: '作業ログ', audit: '監査の記録' };
const PAGE_NAME = v => PAGE_NAMES[v] || v;
const fmtFull = t => { try { return new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, dateStyle: 'short', timeStyle: 'medium' }).format(new Date(t)); } catch (_) { return String(t || ''); } };
function auArgs(limit) {
  const f = AUF(), tab = S.auditTab || 'change', base = { p_limit: limit, p_who: f.who || null, p_from: f.from || null, p_to: f.to || null };
  if (tab === 'change') return ['audit_list', { ...base, p_q: S.auditQ || null, p_tbl: f.tbl || null }];
  if (tab === 'login') return ['login_list', { ...base, p_fail_only: !!S.loginFail, p_event: f.ev || null }];
  if (tab === 'view') return ['view_list', { ...base, p_kind: f.kind || null }];
  return ['refused_list', base];
}
async function loadAuTab() {
  const tab = S.auditTab || 'change', [fn, args] = auArgs(300);
  const { data, error } = await sb.rpc(fn, args);
  S.auList = { tab, ...(error ? { error: error.message } : { list: data || [] }) };
  if (S.view === 'audit' && !S.open) render();
}
async function loadAudit() { await loadAuTab(); }
async function loadLogins() { await loadAuTab(); }
async function loadAuReview() {
  const { data, error } = await sb.rpc('audit_last_review');
  S.auReview = error ? { error: true } : { at: data };
  if (S.view === 'audit') render();
}
const uaShort = u => !u ? '' : /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : /Firefox\//.test(u) ? 'Firefox' : 'その他';
const auditTabs = () => `<div class="row wrap" role="tablist" aria-label="記録の種類">${[['change', '変えた・保存した'], ['login', 'ログイン・ログアウト'], ['view', '見た（開いた）'], ['refused', '断られた操作']].map(([k, l]) => `<button type="button" role="tab" class="btn sm ${(S.auditTab || 'change') === k ? 'primary' : ''}" aria-selected="${(S.auditTab || 'change') === k}" data-a="auditTab" data-k="${k}">${l}</button>`).join('')}</div>`;
// 行の形（画面の表と書き出しで同じものを使う）
const AU_COLS = {
  change: [['日時', a => a.at], ['だれが', a => a.actor], ['何を', a => (TBL[a.tbl] || a.tbl) + (a.row_key ? ' ' + a.row_key : '')], ['どうした', a => OPL[a.op] || a.op], ['中身', a => auditText(a)]],
  login: [['日時', x => x.at], ['だれが', x => x.name || '（職員にない名前）'], ['ログイン名', x => x.login], ['できごと', x => LOGEV[x.event] || x.event], ['入り方', x => ['login', 'fail'].includes(x.event) ? 'パスワード' : ''], ['つないだ元', x => x.ip || ''], ['ブラウザ', x => uaShort(x.ua)]],
  view: [['日時', v => v.at], ['だれが', v => v.who || '?'], ['何を', v => VKIND[v.kind] || v.kind], ['開いたもの', v => v.kind === 'ringi' ? (v.title || '申請 ' + v.key) : v.kind === 'page' ? PAGE_NAME(v.key) + (v.sub ? '（' + (v.owner || v.sub) + '）' : '') : v.key],
    ['だれのもの', v => v.owner || ''], ['つないだ元', v => v.ip || ''], ['ブラウザ', v => uaShort(v.ua)]],
  refused: [['日時', x => x.at], ['だれが', x => x.who || '（ログインしていない）'], ['どこで', x => (RKIND[x.kind] || x.kind) + (x.name ? '：' + x.name : '')], ['結果', x => String(x.status || '')], ['理由', x => x.why || ''], ['つないだ元', x => x.ip || ''], ['ブラウザ', x => uaShort(x.ua)]],
};
const AU_TITLE = { change: '変えた・保存した', login: 'ログイン・ログアウト', view: '見た（開いた）', refused: '断られた操作' };
async function auCsv() {
  const tab = S.auditTab || 'change', [fn, args] = auArgs(10000);
  const { data, error } = await sb.rpc(fn, args);
  if (error) { toast(error.message); return; }
  const cols = AU_COLS[tab], rows = data || [];
  const lines = [cols.map(c => csvCell(c[0])).join(','), ...rows.map(x => cols.map(([h, f], i) => csvCell(i === 0 ? fmtFull(f(x)) : f(x))).join(','))];
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `kiroku_${tab}_${todayYmd().replace(/-/g, '')}.csv`; document.body.appendChild(a); a.click();   // 書き出したことは、監査の記録に「保存した」として残る
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${rows.length}件を書き出しました${rows.length >= 10000 ? '（1万件まで。期間をしぼると続きを出せます）' : ''}`);
}
function auFilters(tab) {
  const f = AUF(), ppl = (S.staffAll || S.staff || []).slice().sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const sel = (id, cur, opts) => `<select id="${id}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(cur) === String(v) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  return `<form class="form aufil" id="auff" role="search">
    <label class="f"><span class="fl">だれが</span>${sel('aufWho', f.who, [['', 'すべての人'], ...ppl.map(p => [p.id, `${p.name}（${p.dept || ''}）`])])}</label>
    <label class="f"><span class="fl">いつから</span><input id="aufFrom" type="date" value="${esc(f.from)}"></label>
    <label class="f"><span class="fl">いつまで</span><input id="aufTo" type="date" value="${esc(f.to)}"></label>
    ${tab === 'change' ? `<label class="f"><span class="fl">何を</span>${sel('aufTbl', f.tbl, [['', 'すべて'], ...Object.entries(TBL).filter(([k]) => k !== 'demo')])}</label>
      <label class="f"><span class="fl">言葉で探す</span><input id="auQ" value="${esc(S.auditQ || '')}" placeholder="名前・申請の件名・表の名前など"></label>` : ''}
    ${tab === 'login' ? `<label class="f"><span class="fl">できごと</span>${sel('aufEv', S.loginFail ? 'fail' : f.ev, [['', 'すべて'], ['in', '入れた'], ['fail', '入れなかった'], ['out', 'ログアウト（自分で・自動・時間切れなど）']])}</label>` : ''}
    ${tab === 'view' ? `<label class="f"><span class="fl">何を</span>${sel('aufKind', f.kind, [['', 'すべて'], ...Object.entries(VKIND)])}</label>` : ''}
    <div class="row wide"><button class="btn" type="submit">${icon('search')}しぼる</button><button class="btn" type="button" data-a="auClear">しぼりを外す</button>
      <button class="btn" type="button" data-a="auCsv">${icon('down')}書き出す（CSV）</button></div></form>`;
}
function auTable(tab, L) {
  if (!L || L.tab !== tab) return '<p class="pad muted">読み込んでいます…</p>';
  if (L.error) return `<p class="pad">${esc(L.error)}</p>`;
  if (!L.list.length) return emptyArt('この条件の記録はありません', 'しぼりを外すか、期間を広げてみてください。');
  const cols = AU_COLS[tab];
  const cell = (x, h, f, i) => i === 0 ? `<td class="num">${fmtAt(f(x))}</td>`
    : tab === 'login' && h === 'できごと' ? `<td>${x.event === 'fail' ? `<span class="lbl back">${esc(LOGEV.fail)}</span>` : x.event === 'login' ? `<span class="lbl ok">${esc(LOGEV.login)}</span>` : esc(LOGEV[x.event] || x.event)}</td>`
    : `<td class="${/つないだ元|ログイン名/.test(h) ? 'num small' : h === '中身' || h === '理由' || h === 'ブラウザ' ? 'small' : ''}">${esc(f(x))}</td>`;
  return `<div class="dtable"><table class="plain ${tab === 'change' ? 'audt' : 'autbl'}"><thead><tr>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>
    ${L.list.map(x => `<tr>${cols.map(([h, f], i) => cell(x, h, f, i)).join('')}</tr>`).join('')}
  </tbody></table></div><p class="small muted pfoot">新しい順に300件まで出しています。もっと前の分は期間でしぼるか、書き出し（1万件まで）を使ってください。</p>`;
}
const AU_LEAD = {
  change: 'だれが・いつ・何を変えたかの記録です。申請・印・組織図・打刻・勤務表・月の確定・お知らせ・予約・文書・使える機能などの変更と、ファイルを保存した（持ち出した）こと、パスワードの作り直しなどが自動で残ります。',
  login: 'だれが・いつ・どこから（つないだ元・ブラウザ）ログインしたか、入れなかったか、ログアウトしたか（自分で・自動で・時間切れ）の記録です。',
  view: 'だれが・いつ・どの申請や人の情報の画面・添付を開いたかの記録です。中身は残しません（番号と画面の名前だけ）。同じものを10分のうちに何度も開いたときは1回にまとめます。',
  refused: '権限がなくて断られた操作の記録です。本番の仕組みでは受付がすべて残します（お試し版では、この一覧には残りません）。',
};
VIEWS.audit = function () {
  if (!can('audit') || !S.flowReady) return VIEWS.home();
  const tab = S.auditTab || 'change';
  if (!S.auList || S.auList.tab !== tab) { if (!S.auLoading || S.auLoading !== tab) { S.auLoading = tab; loadAuTab().finally(() => { S.auLoading = null; }); } }
  if (!S.auReview) { S.auReview = { loading: true }; loadAuReview(); }
  const v = S.auditVerify, rv = S.auReview;
  const late = rv && !rv.loading && !rv.error && (!rv.at || Date.now() - Date.parse(rv.at) > 30 * 864e5);
  return `${pageHead('監査の記録', AU_LEAD[tab])}
  <section class="panel">${auditTabs()}</section>
  ${tab === 'change' ? guide('記録の1件1件は、前の記録とつながった「しるし（ハッシュ）」を持っています。途中のだれかが記録を書きかえると、つながりが切れるので分かります。記録は画面からも管理者からも、直したり消したりできません。') : guide('この記録も、直したり消したりできません。残す年数は5年です。')}
  <section class="panel"><div class="row wrap">
    ${tab === 'change' ? `<button class="btn" type="button" data-a="auVerify">${icon('shield')}書きかえられていないか確かめる</button>
    ${v ? (v.ok ? `<span class="lbl ok">${icon('check')}${v.count}件、すべてつながっています（書きかえはありません）</span>` : v.error ? `<span class="lbl back">${esc(v.error)}</span>` : `<span class="lbl back">${icon('warn')}${v.bad_id}番の記録（${fmtAt(v.bad_at)}）から先のつながりが切れています</span>`) : ''}` : ''}
    <button class="btn" type="button" data-a="auReviewed">${icon('check')}ここまで確かめた</button>
    <span class="small ${late ? 'neg' : 'muted'}">${rv?.loading ? '' : rv?.at ? `最後に確かめた日：${fmtAt(rv.at)}${late ? '（30日以上たっています）' : ''}` : 'まだ一度も「確かめた」が押されていません'}</span>
  </div></section>
  <section class="panel">${auFilters(tab)}</section>
  <section class="panel flush">${auTable(tab, S.auList)}</section>`;
};

// ---------------------------------------------------------------- 院内のお知らせ（読んだ確認つき）
const bulTargets = b => S.staff.filter(x => b.dept_id == null || deptChain(x.dept_id).includes(b.dept_id) || S.posts.some(p => p.holder_id === x.id && deptChain(p.dept_id).includes(b.dept_id)));
const isBulTarget = b => bulTargets(b).some(x => x.id === S.me.id);
const bulRead = (b, sid = S.me.id) => S.bulReads.find(x => x.bulletin_id === b.id && x.staff_id === sid);
const bulLive = b => !b.closed && (!b.until_d || b.until_d >= todayYmd());
const bulOwner = b => b.author_id === S.me.id || isAdmin();
const bulToRead = () => S.boardReady ? S.bul.filter(b => bulLive(b) && b.need_read && b.author_id !== S.me.id && isBulTarget(b) && !bulRead(b)) : [];
const canPost = () => isAdmin() || S.me.is_boss;
const postDepts = () => isAdmin() ? S.depts.filter(d => d.parent_id != null) : S.depts.filter(d => deptChain(d.id).some(x => myBossDepts().includes(x)));
function bulCard(b) {
  const tg = bulTargets(b).filter(x => x.id !== b.author_id);
  const reads = tg.filter(x => bulRead(b, x.id));
  const mine = isBulTarget(b) && b.author_id !== S.me.id;
  const rd = bulRead(b);
  return `<article class="panel bul ${b.pinned ? 'pinned' : ''} ${mine && b.need_read && !rd && bulLive(b) ? 'toread' : ''}" id="bul${b.id}">
    <div class="bh"><h2>${b.pinned ? icon('pin') : ''}${esc(b.title)}</h2>${b.need_read ? '<span class="lbl line sm">読んだ確認あり</span>' : ''}</div>
    <div class="bm sub">${avatar(b.author_id, 'sm')}${esc(P(b.author_id).name)}（${esc(P(b.author_id).dept)}）・${fmtAt(b.created_at)}・あて：${b.dept_id ? esc(deptById(b.dept_id)?.name || '') : '全員'}${b.until_d ? `・${md(b.until_d)}まで` : ''}</div>
    <p class="pre bb">${esc(b.body)}</p>
    <div class="bf">
      ${mine && b.need_read ? (rd ? `<span class="lbl ok">${icon('check')}読みました（${fmtAt(rd.at)}）</span>` : `<button class="btn tq" type="button" data-a="bulRead" data-b="${b.id}">${icon('check')}読みました</button>`) : ''}
      ${bulOwner(b) && b.need_read ? `<span class="bcount"><b class="num">${reads.length}/${tg.length}人</b>が読みました ${bar(reads.length, 0, tg.length || 1)}</span>` : ''}
      <span class="sp"></span>
      ${bulOwner(b) && b.need_read && bulLive(b) ? `<button class="btn sm" type="button" data-a="bulWho" data-b="${b.id}">${S.bulOpen === b.id ? 'たたむ' : 'まだの人を見る'}</button>` : ''}
      ${bulOwner(b) && bulLive(b) ? `<button class="btn text sm" type="button" data-a="bulClose" data-b="${b.id}">終わりにする</button>` : ''}
    </div>
    ${S.bulOpen === b.id && bulOwner(b) ? `<div class="bwho"><b>まだ読んでいない人（${tg.length - reads.length}人）</b>
      <div class="chips">${tg.filter(x => !bulRead(b, x.id)).map(x => `<span class="pchip">${avatar(x.id, 'sm')}${esc(x.name)}<span class="sub">${esc(x.dept)}</span></span>`).join('') || '<span class="muted">全員が読みました</span>'}</div>
      ${tg.length > reads.length ? `<button class="btn sm" type="button" data-a="bulRemind" data-b="${b.id}" ${b.reminded_at && Date.now() - Date.parse(b.reminded_at) < 20 * 36e5 ? 'disabled' : ''}>${icon('bell')}まだの人にもう一度知らせる</button>${b.reminded_at ? `<span class="sub">　${fmtAt(b.reminded_at)} に知らせました（1日1回まで）</span>` : ''}` : ''}</div>` : ''}
  </article>`;
}
VIEWS.board = function () {
  if (!S.boardReady) return VIEWS.home();
  const live = S.bul.filter(bulLive).sort((a, b) => (b.pinned - a.pinned) || b.id - a.id);
  const old = S.bul.filter(b => !bulLive(b));
  const toRead = bulToRead().length;
  // 読んだ確認のないお知らせは、開いたら「読んだ」にする
  const auto = live.filter(b => !b.need_read && isBulTarget(b) && b.author_id !== S.me.id && !bulRead(b));
  if (auto.length) setTimeout(() => auto.forEach(b => { S.bulReads.push({ bulletin_id: b.id, staff_id: S.me.id, at: new Date().toISOString() }); sb.rpc('bulletin_read', { p_id: b.id }).then(() => {}); }), 0);
  S.notices.forEach(n => { if (n.link && auto.some(b => n.link === 'bulletin:' + b.id)) n.is_read = true; });
  return `${pageHead('院内のお知らせ', '病院からのお知らせです。「読んだ確認あり」のものは、読んだら「読みました」を押してください。出した人は、だれが読んだかが分かります。',
    canPost() ? `<button class="btn primary" type="button" data-a="bulNew">${icon('mega')}お知らせを出す</button>` : '')}
  ${toRead ? guide(`<b>読んでほしいお知らせが ${toRead}件あります。</b>`) : ''}
  ${S.bulNew && canPost() ? `<section class="panel"><h2>お知らせを出す</h2><form id="bnf" class="form" novalidate>
    <label class="f wide"><span class="fl">件名<span class="req">※必須</span></span><input id="bnTitle" placeholder="例：防災訓練のお知らせ"></label>
    <label class="f wide"><span class="fl">本文</span><textarea id="bnBody" rows="5"></textarea></label>
    <label class="f"><span class="fl">あて先</span><select id="bnDept">${isAdmin() ? '<option value="">全員</option>' : ''}${postDepts().map(d => `<option value="${d.id}">${esc(d.name)}${S.depts.some(x => x.parent_id === d.id) ? '（下の部署も）' : ''}</option>`).join('')}</select>${isAdmin() ? '' : '<span class="hint">所属長は自分の部署にだけ出せます。全員へは管理者が出します。</span>'}</label>
    <label class="f"><span class="fl">出しておく期間<span class="opt">なくても大丈夫</span></span><input id="bnUntil" type="date" min="${todayYmd()}"><span class="hint">この日を過ぎると「終わったお知らせ」に移ります。</span></label>
    <div class="checks wide"><label><input type="checkbox" id="bnNeed" checked> 読んだ確認をとる（「読みました」を押してもらう）</label>${isAdmin() ? '<label><input type="checkbox" id="bnPin"> 上のほうに固定する</label>' : ''}</div>
    <div class="wide row"><button class="btn primary" type="submit">${icon('send')}出す</button><button class="btn" type="button" data-a="bulNewOff">やめる</button></div>
  </form></section>` : ''}
  ${live.length ? live.map(bulCard).join('') : `<section class="panel">${emptyArt('いま出ているお知らせはありません')}</section>`}
  ${old.length ? `<details class="panel oldbul"><summary><b>終わったお知らせ（${old.length}件）</b></summary>${old.map(b => `<div class="li"><div class="main"><b>${esc(b.title)}</b><div class="sub">${esc(P(b.author_id).name)}・${fmtDay(b.created_at)}</div></div></div>`).join('')}</details>` : ''}`;
};

// ---------------------------------------------------------------- 会議室・車・機材の予約
const BK_KINDS = [['会議室', 'key'], ['車', 'plane'], ['機材', 'star']];
const BK_H0 = 7, BK_H1 = 21;   // 表に出す時間（7時〜21時）
const bkDay = () => S.bookDay || todayYmd();
function bookGrid(kind, day) {
  const rs = S.res.filter(x => x.kind === kind && x.in_use);
  const t0 = atOf(day, `${String(BK_H0).padStart(2, '0')}:00`), t1 = atOf(day, `${BK_H1}:00`), span = t1 - t0;
  const hours = Array.from({ length: BK_H1 - BK_H0 }, (_, i) => BK_H0 + i);
  const now = Date.now();
  return `<div class="bkgrid" style="--hn:${hours.length}">
    <div class="bkhead"><span></span><div class="bkh">${hours.map(h => `<span>${h}</span>`).join('')}</div></div>
    ${rs.map(x => { const bs = S.book.filter(b => b.resource_id === x.id && Date.parse(b.end_at) > t0 && Date.parse(b.start_at) < t1);
      return `<div class="bkrow"><div class="bkname"><b>${esc(x.name)}</b><span class="sub">${esc(x.note)}</span></div>
      <div class="bktrack">${hours.map(h => `<button type="button" class="bkslot" data-a="bookAt" data-res="${x.id}" data-h="${h}" aria-label="${esc(x.name)} ${h}時から予約"></button>`).join('')}
      ${now > t0 && now < t1 && day === todayYmd() ? `<i class="bknow" style="left:${(now - t0) / span * 100}%"></i>` : ''}
      ${bs.map(b => { const a = Math.max(Date.parse(b.start_at), t0), e = Math.min(Date.parse(b.end_at), t1);
        return `<button type="button" class="bkblock ${b.staff_id === S.me.id ? 'mine' : ''} ${S.bookSel === b.id ? 'sel' : ''}" data-a="bookSel" data-bk="${b.id}" style="left:${(a - t0) / span * 100}%;width:${Math.max(2, (e - a) / span * 100)}%">
          <b>${esc(b.purpose)}</b><span>${hmOf(Date.parse(b.start_at))}〜${hmOf(Date.parse(b.end_at))}・${esc(P(b.staff_id).name)}</span></button>`; }).join('')}</div></div>`; }).join('')}
  </div>`;
}
const bkSpan = b => { const s = Date.parse(b.start_at), e = Date.parse(b.end_at); const sd = ymdOf(s), ed = ymdOf(e - 1);
  return `${md(sd)} ${hmOf(s)}〜${ed !== sd ? md(ed) + ' ' : ''}${hmOf(e)}`; };
VIEWS.book = function () {
  if (!S.boardReady) return VIEWS.home();
  const kind = S.bookKind, day = bkDay();
  const wd = WEEK[new Date(`${day}T12:00:00+09:00`).getDay()];
  const sel = S.bookSel ? S.book.find(b => b.id === S.bookSel) : null;
  const mine = S.book.filter(b => b.staff_id === S.me.id && Date.parse(b.end_at) > Date.now()).sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
  const pf = S.bookForm || {};
  const rs = S.res.filter(x => x.kind === kind && x.in_use);
  const canCancel = b => (b.staff_id === S.me.id || b.created_by === S.me.id || isAdmin()) && Date.parse(b.end_at) > Date.now();
  return `${pageHead('部屋・物の予約', '会議室・公用車・貸し出し用の機材の空きを見て、予約します。表の空いている所を押すと、その時間で予約の欄が入ります。')}
  <section class="panel flush">${tabs(BK_KINDS.map(([k]) => [k, k === '機材' ? '機材' : k === '車' ? '公用車' : '会議室', null]), kind, 'data-bkk')}
    <div class="bkbar"><button class="btn sm" type="button" data-a="bkPrev" aria-label="前の日">${icon('back')}</button><b class="num">${md(day)}（${wd}）</b><button class="btn sm" type="button" data-a="bkNext" aria-label="次の日">${icon('chevr')}</button>
      <input type="date" id="bkDay" value="${day}" aria-label="日にち"><button class="btn text sm" type="button" data-a="bkToday">今日</button></div>
    ${bookGrid(kind, day)}
    ${sel ? `<div class="bksel"><div><b>${esc(sel.purpose)}</b><span class="sub">${esc(S.res.find(x => x.id === sel.resource_id)?.name || '')}・${bkSpan(sel)}・${esc(P(sel.staff_id).name)}（${esc(P(sel.staff_id).dept)}）</span></div>
      <span class="sp"></span>${canCancel(sel) ? `<button class="btn sm danger" type="button" data-a="bookCancel" data-bk="${sel.id}">この予約を取り消す</button>` : ''}<button class="btn text sm" type="button" data-a="bookSel" data-bk="">閉じる</button></div>` : ''}
  </section>
  <div class="two">
  <section class="panel"><h2>予約する</h2><form id="bkf" class="form" novalidate>
    <label class="f wide"><span class="fl">${kind === '車' ? '公用車' : kind}</span><select id="bkRes">${rs.map(x => `<option value="${x.id}" ${pf.res === x.id ? 'selected' : ''}>${esc(x.name)}（${esc(x.note)}）</option>`).join('')}</select></label>
    <label class="f"><span class="fl">使う日</span><input id="bkDate" type="date" min="${todayYmd()}" value="${pf.date || day}"></label>
    <div class="f"><span class="fl">時間</span><span class="rng"><input id="bkFrom" type="time" step="900" value="${pf.from || '10:00'}" aria-label="始まり">〜<input id="bkTo" type="time" step="900" value="${pf.to || '11:00'}" aria-label="終わり"></span></div>
    ${kind !== '会議室' ? `<label class="f"><span class="fl">返す日<span class="opt">同じ日なら空のまま</span></span><input id="bkToDate" type="date" min="${todayYmd()}" value="${pf.toDate || ''}"></label>` : ''}
    <label class="f wide"><span class="fl">${kind === '車' ? '行き先・用件' : '使い道（会議の名前など）'}<span class="req">※必須</span></span><input id="bkPurpose" value="${esc(pf.purpose || '')}" placeholder="${kind === '車' ? '例：市役所へ書類を届ける' : '例：委員会'}"></label>
    ${isAdmin() ? `<label class="f wide"><span class="fl">予約する人</span><select id="bkFor"><option value="">自分（${esc(S.me.name)}）</option>${S.staff.filter(x => x.id !== S.me.id).map(x => `<option value="${x.id}">${esc(x.name)}（${esc(x.dept)}）</option>`).join('')}</select></label>` : ''}
    <div class="wide"><button class="btn primary" type="submit">${icon('check')}予約する</button></div>
    ${kind === '車' ? '<p class="hint wide">公用車は、出る前にアルコールチェックを受け、戻ったら運転日誌を書きます（「文書」の「会議室・公用車の使い方」）。</p>' : ''}
  </form></section>
  <section class="panel flush"><div class="panel-h"><h2>わたしの予約</h2></div>
    ${mine.length ? `<ul class="mini">${mine.map(b => `<li><div class="x"><b>${esc(b.purpose)}</b><span class="num">${esc(S.res.find(x => x.id === b.resource_id)?.name || '')}・${bkSpan(b)}</span></div><button class="btn sm" type="button" data-a="bookCancel" data-bk="${b.id}">取り消す</button></li>`).join('')}</ul>` : emptyArt('これからの予約はありません')}
  </section></div>`;
};

// ---------------------------------------------------------------- 文書の管理（規程・マニュアル）
const docVers = id => S.docv.filter(v => v.doc_id === id).sort((a, b) => b.ver - a.ver);
const docLive = id => docVers(id).find(v => v.effective_d <= todayYmd());
const docNext = id => docVers(id).filter(v => v.effective_d > todayYmd()).pop();
const canEditDoc = d => isAdmin() || (d.dept_id && (S.me.dept_id === d.dept_id || S.posts.some(p => p.holder_id === S.me.id && p.dept_id === d.dept_id)));
const isHead = ln => /^\s*(第[0-9０-９一二三四五六七八九十百]+条|■)/.test(ln);
function docBody(body, prevBody, mark) {
  const prev = new Set((prevBody || '').split('\n').map(x => x.trim()));
  return body.trim().split('\n').map(ln => {
    const chg = mark && prevBody != null && ln.trim() && !prev.has(ln.trim());
    if (isHead(ln)) { const h = ln.replace(/^\s*■\s*/, '').trim(); return `<h3 class="dsec ${chg ? 'chg' : ''}" id="sec-${encodeURIComponent(h)}">${esc(h)}</h3>`; }
    return ln.trim() ? `<p class="${chg ? 'chg' : ''}">${esc(ln.trim())}</p>` : '';
  }).join('');
}
const verLabel = (v, id) => `第${v.ver}版（${v.effective_d.replace(/-/g, '/')}から${v === docLive(id) ? '・いま使う版' : v.effective_d > todayYmd() ? '・これからの版' : '・古い版'}）`;
VIEWS.docs = function () {
  if (!S.boardReady) return VIEWS.home();
  if (S.docEdit) return docEditView();
  if (S.docOpen) return docView(S.docs.find(d => d.id === S.docOpen));
  const cats = [...new Set(S.docs.map(d => d.category))];
  return `${pageHead('文書', '規程・マニュアル・手引きの、いま使う版です。直すと新しい版として残り、古い版もあとから見られます。', isAdmin() ? `<button class="btn" type="button" data-a="docNew">${icon('new')}文書を足す</button>` : '')}
  ${guide(`分からないことは<button class="btn text sm inl" type="button" data-nav="ask">${icon('chat')}規程の質問</button>で聞けます。ここの文書をもとに答えて、くわしい担当の部署を案内します。`)}
  ${cats.map(c => `<section class="panel flush"><div class="panel-h"><h2>${esc(c)}</h2></div><ul class="doclist">
    ${S.docs.filter(d => d.category === c).map(d => { const v = docLive(d.id), nx = docNext(d.id);
      return `<li class="click" data-a="docOpen" data-doc="${d.id}">${icon('book')}<div class="x"><b>${esc(d.title)}</b><span class="sub">担当：${esc(deptById(d.dept_id)?.name || '—')}・${v ? `第${v.ver}版（${v.effective_d.replace(/-/g, '/')}から）` : 'まだ使い始めていません'}${docVers(d.id).length > 1 ? `・古い版も ${docVers(d.id).filter(x => x !== v && x !== nx).length}つ` : ''}</span>
        ${nx ? `<span class="lbl wait sm">${md(nx.effective_d)}から第${nx.ver}版</span>` : ''}</div>${icon('chevr')}</li>`; }).join('')}</ul></section>`).join('') || `<section class="panel">${emptyArt('文書はまだありません')}</section>`}`;
};
function docView(d) {
  if (!d) { S.docOpen = null; return VIEWS.docs(); }
  const vs = docVers(d.id), live = docLive(d.id);
  const v = vs.find(x => x.id === S.docVer) || live || vs[0];
  const prev = vs.find(x => x.ver === v.ver - 1);
  const mark = S.docMark !== false;
  return `<div class="crumb"><button class="btn text sm" type="button" data-a="docBack">${icon('back')}文書の一覧へ戻る</button></div>
  ${pageHead(esc(d.title), `${esc(d.category)}・担当：${esc(deptById(d.dept_id)?.name || '—')}`, canEditDoc(d) ? `<button class="btn" type="button" data-a="docEdit" data-doc="${d.id}">${icon('doc')}直す（新しい版を作る）</button>` : '')}
  <section class="panel"><div class="row wrap"><label class="f"><span class="fl">版</span><select id="docVer">${vs.map(x => `<option value="${x.id}" ${x.id === v.id ? 'selected' : ''}>${esc(verLabel(x, d.id))}</option>`).join('')}</select></label>
    ${prev ? `<label class="ck"><input type="checkbox" id="docMark" ${mark ? 'checked' : ''}> 第${prev.ver}版から変わった所に色をつける</label>` : ''}</div>
    ${v !== live ? `<div class="infobox ${v.effective_d > todayYmd() ? '' : 'bad'}">${icon('info')}<div><b>${v.effective_d > todayYmd() ? `これからの版です（${md(v.effective_d)}から使います）` : 'この版は古い版です'}</b><span class="sub">${live ? `いま使うのは第${live.ver}版です。` : ''}</span></div>${live ? `<button class="btn sm" type="button" data-a="docVerLive">いまの版を見る</button>` : ''}</div>` : ''}
    ${v.note ? `<p class="sub">この版で変えたこと：${esc(v.note)}（${fmtDay(v.created_at)}）</p>` : ''}
  </section>
  <section class="panel docbody">${docBody(v.body, prev ? prev.body : null, mark && !!prev)}</section>`;
}
function docEditView() {
  const d = S.docEdit === 'new' ? null : S.docs.find(x => x.id === S.docEdit);
  const v = d ? (docVers(d.id)[0]) : null;
  return `<div class="crumb"><button class="btn text sm" type="button" data-a="docEditOff">${icon('back')}やめる</button></div>
  ${pageHead(d ? `「${esc(d.title)}」を直す` : '文書を足す', d ? `直して保存すると、第${(v?.ver || 0) + 1}版として足されます。今の版は古い版として残ります。` : '新しい文書を足します。')}
  <section class="panel"><form id="dcf" class="form" novalidate>
    ${d ? '' : `<label class="f wide"><span class="fl">文書の名前<span class="req">※必須</span></span><input id="dcTitle" placeholder="例：育児・介護休業規程"></label>
    <label class="f"><span class="fl">種類</span><select id="dcCat"><option>規程</option><option>マニュアル</option><option>手引き・様式</option></select></label>
    <label class="f"><span class="fl">担当の部署</span><select id="dcDept">${S.depts.filter(x => x.parent_id != null).map(x => `<option value="${x.id}" ${x.id === S.me.dept_id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>`}
    <label class="f wide"><span class="fl">本文<span class="req">※必須</span></span><textarea id="dcBody" rows="18" class="mono">${esc(v ? v.body.trim() : '第1条（目的）\n')}</textarea><span class="hint">「第1条（目的）」や「■ 見出し」で始まる行が見出しになります。規程の質問は、この見出しごとに答えの箇所を示します。</span></label>
    <label class="f wide"><span class="fl">何を変えたか${d ? '<span class="req">※必須</span>' : ''}</span><input id="dcNote" placeholder="例：宿泊費の上限を見直しました"></label>
    <label class="f"><span class="fl">使い始める日</span><input id="dcEff" type="date" value="${todayYmd()}"><span class="hint">先の日にすると、その日までは今の版のままです。</span></label>
    ${isAdmin() ? '<div class="checks"><label><input type="checkbox" id="dcAnn"> 全員にお知らせを出す（読んだ確認つき）</label></div>' : ''}
    <div class="wide row"><button class="btn primary" type="submit">${icon('check')}保存する</button><button class="btn" type="button" data-a="docEditOff">やめる</button></div>
  </form></section>`;
}

// ---------------------------------------------------------------- AIの窓口（領収書の読み取り・規程の問い合わせ）
// AI（Claude）は Supabase の Edge Function「ai」を通して呼ぶ。キーは Supabase の中だけにある。
// まだ置いていない・キーがないときは、見本の答えで動く。
async function aiCall(body) {
  if (S.aiMode === 'sample') return { sample: true };
  try {
    const { data, error } = await sb.functions.invoke('ai', { body });
    if (error) {
      let msg = null;
      try { const j = await error.context?.json?.(); msg = j?.error || null; } catch (_) { /* 読めない */ }
      if (msg && error.context?.status !== 404) return { error: msg };
      S.aiMode = 'sample'; return { sample: true };
    }
    if (!data || data.sample) { S.aiMode = 'sample'; return { sample: true }; }
    S.aiMode = 'ai'; return data;
  } catch (_) { S.aiMode = 'sample'; return { sample: true }; }
}
const aiBadge = () => S.aiMode === 'ai' ? `<span class="lbl info sm">${icon('spark')}AI（Claude）</span>` : `<span class="lbl line sm">${icon('spark')}見本で動いています</span>`;

// 写真を小さくして送る（長い辺 1568px・JPEG）
async function shrinkImage(file) {
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, 1568 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.85);
    return { b64: url.split(',')[1], type: 'image/jpeg', url };
  } catch (_) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > 4.5 * 1024 * 1024) return null;
    const url = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(file); });
    return { b64: String(url).split(',')[1], type: file.type, url };
  }
}
const SAMPLE_RECEIPT = () => ({ is_receipt: true, date: todayYmd(-1), amount: 1980, payee: '〇〇文具店（見本）', category: '消耗品の立て替え', items: 'ボールペン・付箋（見本）', note: '' });
function receiptBox() {
  const rc = S.receipt;
  if (!rc) return `<div class="rcbox">${icon('camera')}<div><b>領収書を撮って読み取る</b><span class="sub">写真から、使った日・金額・支払った先をAIが読み取って、下の欄に入れます。読み取った内容は、必ず領収書と見比べて確かめてください。写真はそのまま添付書類になります。</span></div>
    <label class="btn primary filebtn">${icon('camera')}<span>領収書を撮る・選ぶ</span><input type="file" id="rcFile" accept="image/*" capture="environment"></label></div>`;
  if (rc.busy) return `<div class="rcbox busy"><span class="spin" aria-hidden="true"></span><div><b>読み取っています…</b><span class="sub">数秒かかります。</span></div></div>`;
  const v = rc.v || {};
  return `<div class="rcbox done ${rc.sample ? 'sample' : ''}">${rc.url ? `<img src="${rc.url}" alt="撮った領収書">` : icon('img')}
    <div class="rcx"><div class="row wrap"><b>${rc.sample ? '見本の値を入れました' : '読み取った内容を入れました'}</b>${aiBadge()}</div>
      ${rc.sample ? '<span class="sub">いまはAIがつながっていないため、写真の中身とは関係のない見本の値です。AIのキーを入れると、写真から本当に読み取ります。</span>' : ''}
      ${v.is_receipt === false ? '<span class="sub neg">領収書・レシートに見えませんでした。写真を確かめてください。</span>' : ''}
      ${v.note ? `<span class="sub">AIから：${esc(v.note)}</span>` : ''}
      <dl class="rcvals"><div><dt>使った日</dt><dd class="num">${esc(md(v.date) || '読めませんでした')}</dd></div><div><dt>金額</dt><dd class="num">${v.amount ? yen(v.amount) : '読めませんでした'}</dd></div>
        <div><dt>支払った先</dt><dd>${esc(v.payee || '読めませんでした')}</dd></div><div><dt>区分</dt><dd>${esc(v.category || '')}</dd></div></dl>
      <label class="ck strong"><input type="checkbox" id="rcOk" ${rc.ok ? 'checked' : ''}> 領収書と見比べて、内容を確かめました（ちがう所は下の欄で直しました）</label>
      <div class="row"><label class="btn sm filebtn">${icon('camera')}<span>撮り直す</span><input type="file" id="rcFile" accept="image/*" capture="environment"></label></div></div></div>`;
}
const renderReceipt = () => { const b = $('#nfReceipt'); if (b) b.innerHTML = receiptBox(); };
async function readReceipt(file) {
  if (!/^image\//.test(file.type || '') && !/\.(jpe?g|png|webp|heic)$/i.test(file.name || '')) { toast('写真（JPEG・PNG など）を選んでください'); return; }
  S.receipt = { busy: true }; renderReceipt();
  const img = await shrinkImage(file);
  if (!img) { S.receipt = null; renderReceipt(); toast('この写真の形は読み取れません。JPEG か PNG で撮ってください'); return; }
  const res = await aiCall({ kind: 'receipt', image: img.b64, media_type: img.type });
  if (res.error) { S.receipt = null; renderReceipt(); toast(res.error); return; }
  const v = res.sample ? SAMPLE_RECEIPT() : res;
  const set = (id, val) => { const el = $(id); if (el && val != null && val !== '') el.value = val; };
  set('#fd_date', /^\d{4}-\d{2}-\d{2}$/.test(v.date || '') ? v.date : '');
  if ($('#fd_cat') && [...$('#fd_cat').options].some(o => o.value === v.category)) $('#fd_cat').value = v.category;
  set('#fd_payee', v.payee);
  if (v.amount) set('#nfAmount', v.amount);
  if (!S.titleTouched && (v.items || v.payee)) { $('#nfTitle').value = `経費の精算 ${v.items || v.payee}`.slice(0, 60); S.titleTouched = true; }
  // 写真は添付書類に（前に読み取った写真は外す）
  if (S.receipt?.file) S.pick = S.pick.filter(f => f !== S.receipt.file);
  const photo = file.size <= MAX_FILE ? file : null;
  if (photo && fileKind(photo)) S.pick.push(photo);
  S.receipt = { read: true, sample: !!res.sample, v, url: img.url, file: photo, ok: false };
  renderReceipt(); renderPick(); updateForm(false);
}

// 規程の窓口
const ASK_EX = ['年末調整の書類はいつまでに出す？', '時間単位の有給は何時間まで取れる？', '出張のホテル代の上限は？', 'エアコンが壊れたらどこに連絡する？', '結婚したらお祝い金はある？'];
const ASK_MAX = 200;   // 答えは200字まで（12/11 あがさん）
async function askNow(q) {
  q = String(q || '').trim(); if (!q || S.askBusy) return;
  S.askBusy = true; S.ask = { q, busy: true }; render();
  // よくある質問に当てはまれば、AIを使わずに決まった回答（回数にも数えない）
  let res = null;
  if (S.faqReady) { const r = await sb.rpc('faq_match', { p_q: q }); if (r.error) res = { error: r.error.message }; else if (r.data) res = r.data; }
  if (!res) res = await aiCall({ kind: 'ask', q });
  if (res.sample) { const r = await sb.rpc('ask_sample', { p_q: q }); res = r.error ? { error: r.error.message } : r.data; }
  S.askBusy = false;
  S.ask = res.error ? { q, error: res.error } : { q, ...res };
  try { await loadAll(); } catch (_) {}
  render();
}
const docByTitle = t => S.docs.find(d => d.title === t);
async function faqShow(id) {
  if (S.askBusy) return;
  const f = S.faqs.find(x => x.id === id); if (!f) return;
  S.askBusy = true; S.ask = { q: f.q, busy: true }; render();
  const r = await sb.rpc('faq_answer', { p_id: id });
  S.askBusy = false;
  S.ask = r.error ? { q: f.q, error: r.error.message } : { q: f.q, ...r.data };
  try { await loadAll(); } catch (_) {}
  render(); $('.askans')?.scrollIntoView({ block: 'nearest' });
}
// 「規程の質問」を開いたら、規程をAIに先に読み込ませておく（答えが早くなる。55分以内にだれかが読み込ませていれば何もしない）
function askWarm() {
  if (S.aiMode === 'sample' || Date.now() - S.askWarmAt < 10 * 60 * 1000) return;
  S.askWarmAt = Date.now();
  setTimeout(() => { aiCall({ kind: 'warm' }).then(r => { if (r.sample && S.view === 'ask' && !S.faqEdit) render(); }); }, 0);
}
function askAnswer(a) {
  if (a.busy) return `<section class="panel askans busy"><span class="spin" aria-hidden="true"></span><div><b>「${esc(a.q)}」</b><span class="sub">文書から探しています…</span></div></section>`;
  if (a.error) return `<section class="panel askans"><b>「${esc(a.q)}」</b><p class="neg">${esc(a.error)}</p></section>`;
  return `<section class="panel askans ${a.found ? '' : 'nf'}"><div class="aq">${avatar(S.me.id, 'sm')}<b>${esc(a.q)}</b></div>
    <div class="aa"><span class="avt sm sys">${icon('chat')}</span><div><div class="row wrap">${a.faq ? `<span class="lbl ok sm">${icon('check')}よくある質問の決まった回答</span>` : a.sample ? '<span class="lbl line sm">見本の答え（AIはまだつないでいません）</span>' : aiBadge()}${a.found ? '' : '<span class="lbl wait sm">文書には見つかりませんでした</span>'}</div>
      <p class="pre">${esc(a.answer)}</p>
      ${(a.refs || []).length ? `<div class="arefs"><span class="sub">もとにした箇所</span>${a.refs.map(r => { const d = docByTitle(r.doc); return `<div class="aref">${icon('book')}<div><b>${esc(r.doc)}　${esc(r.section)}</b>${r.quote ? `<span class="sub">「${esc(r.quote)}」</span>` : ''}</div>${d ? `<button class="btn sm" type="button" data-a="docAt" data-doc="${d.id}" data-sec="${esc(r.section)}">文書で見る</button>` : ''}</div>`; }).join('')}</div>` : ''}
      <div class="adept">${icon('info')}<div><b>くわしくは：${esc(a.dept || '事務局')}</b>${a.dept_reason && !a.faq ? `<span class="sub">${esc(a.dept_reason)}。</span>` : ''}<span class="sub">自分の場合はどうなるか、など人によって変わることは、担当の部署に聞いてください。</span></div></div>
    </div></div></section>`;
}
// よくある質問の登録（全体の管理者だけ）
const docHeads = title => { const d = docByTitle(title); const v = d && docLive(d.id); return v ? v.body.split('\n').filter(isHead).map(ln => ln.replace(/^\s*■\s*/, '').trim()) : []; };
const faqSecOpts = (title, cur) => { const hs = docHeads(title); if (cur && !hs.includes(cur)) hs.unshift(cur); return `<option value="">（見出しを選ぶ）</option>${hs.map(h => `<option ${h === cur ? 'selected' : ''}>${esc(h)}</option>`).join('')}`; };
function faqEditView() {
  const f = S.faqEdit === 'new' ? null : S.faqs.find(x => x.id === S.faqEdit);
  const refs = [...(f?.refs || []), {}, {}].slice(0, Math.max(2, (f?.refs || []).length));
  return `<section class="panel"><h2>${f ? 'よくある質問を直す' : 'よくある質問を足す'}</h2><form id="faqf" class="form" novalidate>
    <label class="f wide"><span class="fl">質問<span class="req">※必須</span></span><input id="fqQ" maxlength="200" value="${esc(f?.q || '')}" placeholder="例：出張のホテル代の上限は？"></label>
    <label class="f wide"><span class="fl">似た質問を見分ける言葉<span class="opt">なくてもよい</span></span><input id="fqKw" maxlength="300" value="${esc((f?.keywords || []).join(' '))}" placeholder="例：ホテル/宿泊 上限/いくら">
      <span class="hint">空白で区切った言葉が<b>全部</b>入っている質問に、この答えをAIを使わずに返します。言いかえは / で区切ります（例：「ホテル/宿泊」はどちらかが入っていればよい）。空なら、質問と同じ文のときだけ返します。</span></label>
    <label class="f wide"><span class="fl">決まった回答<span class="req">※必須</span><span class="opt" id="fqCnt">${[...(f?.answer || '')].length}／${ASK_MAX}字</span></span><textarea id="fqA" rows="3" maxlength="${ASK_MAX}" placeholder="結論から、200字まで">${esc(f?.answer || '')}</textarea></label>
    ${refs.map((r, i) => `<div class="f wide faqref"><span class="fl">根拠 ${i + 1}<span class="opt">なくてもよい</span></span><span class="rng"><select class="fqDoc" data-i="${i}" aria-label="文書"><option value="">（文書を選ぶ）</option>${S.docs.map(d => `<option ${d.title === r.doc ? 'selected' : ''}>${esc(d.title)}</option>`).join('')}</select>
      <select class="fqSec" data-i="${i}" aria-label="見出し">${faqSecOpts(r.doc, r.section)}</select></span></div>`).join('')}
    <label class="f"><span class="fl">くわしく聞く先の部署</span><input id="fqDept" maxlength="40" value="${esc(f?.dept || '')}" placeholder="例：総務課"></label>
    <label class="ck"><input type="checkbox" id="fqUse" ${f && !f.in_use ? '' : 'checked'}> 職員に出す（外すと、全体の管理者にだけ見えます）</label>
    <p class="hint wide">規程を直したときは、ここの答えも見直してください。根拠の文は、いま使う版の文書から出します。</p>
    <div class="wide row"><button class="btn primary" type="submit">${icon('check')}保存する</button><button class="btn" type="button" data-a="faqOff">やめる</button>
      ${f ? `<span class="sp"></span><button class="btn danger" type="button" data-a="faqDel" data-faq="${f.id}">消す</button>` : ''}</div>
  </form></section>`;
}
function faqPanel() {
  if (!S.faqReady) return '';
  const list = S.faqs.filter(f => f.in_use || isAdmin());
  if (!list.length && !isAdmin()) return '';
  return `<section class="panel flush faqlist"><div class="panel-h"><h2>よくある質問</h2>${isAdmin() ? `<span class="sp"></span><button class="btn sm" type="button" data-a="faqNew">${icon('new')}足す</button>` : ''}</div>
    ${list.length ? `<ul class="mini">${list.map(f => `<li class="click" data-a="faqShow" data-faq="${f.id}"><span class="lbl ok sm">決まった回答</span><div class="x"><b>${esc(f.q)}</b>${isAdmin() ? `<span class="num">${f.in_use ? '' : '職員には出していない・'}見分ける言葉：${esc((f.keywords || []).join(' ') || 'なし')}</span>` : ''}</div>${isAdmin() ? `<button class="btn sm" type="button" data-a="faqEdit" data-faq="${f.id}">直す</button>` : icon('chevr')}</li>`).join('')}</ul>` : emptyArt('まだありません')}
    <p class="small muted pfoot">ここから選ぶと、すぐに答えが出ます（AIは使わず、回数にも数えません）。${isAdmin() ? '答えは全体の管理者が登録します。' : ''}</p></section>`;
}
VIEWS.ask = function () {
  if (!S.boardReady) return VIEWS.home();
  if (S.faqEdit && isAdmin()) return `${pageHead('規程の質問', 'よくある質問の登録')}${faqEditView()}`;
  askWarm();
  const mineQ = S.asks.filter(x => x.staff_id === S.me.id);
  const tab = isAdmin() ? S.askTab : 'mine';
  const list = tab === 'mine' ? mineQ : tab === 'nf' ? S.asks.filter(x => !x.found) : S.asks;
  const showEx = !S.faqReady || !S.faqs.some(f => f.in_use);
  return `${pageHead('規程の質問', '就業規則・旅費規程・マニュアルなど「文書」に入っているものをもとに、200字までで結論から答えます。どこに書いてあるかと、くわしく聞く先の部署も出します。')}
  ${S.aiMode !== 'ai' ? guide('<b>いまは見本で動いています。</b>AIがまだつながっていないため、聞いた言葉と合う箇所を探して出しています。AIのキーを入れると、文章で答えるようになります（文書の中身だけをもとに答え、書いていないことは担当の部署を案内します）。') : ''}
  <section class="panel"><form id="askf" class="askform"><label class="f wide"><span class="fl">聞きたいこと</span><textarea id="askQ" rows="2" maxlength="500" placeholder="例：年末調整の書類はいつまでに出せばいい？"></textarea></label>
    <button class="btn primary" type="submit" ${S.askBusy ? 'disabled' : ''}>${icon('send')}聞く</button></form>
    ${showEx ? `<div class="chips ex">${ASK_EX.map(q => `<button type="button" class="pchip" data-a="askEx" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
    <p class="small muted" style="margin:8px 0 0">答えるのは規程・マニュアルに書かれていることだけです（調べもの・個人的な相談、ほかの人の給与や病気など個人の情報には答えません）。AIで答えるのは1人1日10回までです。最後は担当の部署の判断になります。</p></section>
  ${S.ask ? askAnswer(S.ask) : ''}
  ${faqPanel()}
  <section class="panel flush"><div class="panel-h"><h2>${isAdmin() ? '問い合わせの記録' : 'これまでに聞いたこと'}</h2></div>
    ${isAdmin() ? tabs([['mine', '自分', mineQ.length], ['all', 'みんな', S.asks.length], ['nf', '答えられなかったもの', S.asks.filter(x => !x.found).length]], tab, 'data-askt') : ''}
    ${list.length ? `<ul class="mini">${list.slice(0, 30).map(x => `<li class="click" data-a="askShow" data-ask="${x.id}"><span class="lbl ${x.found ? 'ok' : 'wait'} sm">${x.found ? '答えあり' : '担当へ'}</span><div class="x"><b>${esc(x.q)}</b><span class="num">${isAdmin() && x.staff_id !== S.me.id ? esc(P(x.staff_id).name) + '・' : ''}${fmtAt(x.at)}・${esc(x.answer?.dept || '')}${x.by_faq ? '・よくある質問' : x.sample ? '・見本' : ''}</span></div>${icon('chevr')}</li>`).join('')}</ul>` : emptyArt('まだありません')}
    ${tab === 'nf' ? '<p class="small muted pfoot">答えられなかった問い合わせは、規程やマニュアルに書き足すと、次から答えられるようになります。</p>' : ''}
  </section>`;
};

// ---------------------------------------------------------------- 新しい画面の操作
document.addEventListener('click', async e => {
  const t = e.target.closest('button,[data-a],[data-bkk],[data-ots],[data-buyf],[data-vbt],[data-askt],[data-otwho]'); if (!t || t.disabled) return;
  const d = t.dataset;
  if (d.vbt) { S.vbTab = d.vbt; VB.page = 0; render(); return; }
  if (d.vbpg) { VB.page = Math.max(0, +d.vbpg); render(); window.scrollTo({ top: 0 }); return; }
  if (d.a === 'vbClear') { Object.assign(VB, { q: '', from: '', to: '', type: '', mark: '', page: 0 }); render(); return; }
  if (d.a === 'vbSeenAll') { await rpc('inbox_seen', { p_ids: null }, '全部見たことにしました'); return; }
  if (d.vbunseen) { await rpc('inbox_unseen', { p_id: +d.vbunseen }, '「新しく届いたもの」に戻しました'); return; }
  if (d.mk) { const on = !marksOf(+d.rid).includes(d.mk); const l = MARKS.find(m => m[0] === d.mk)[1];
    await rpc('mark_set', { p_ringi: +d.rid, p_mark: d.mk, p_on: on }, on ? `「${l}」の印を付けました` : `「${l}」の印を外しました`); return; }
  if (d.bkk) { S.bookKind = d.bkk; S.bookSel = null; S.bookForm = null; render(); return; }
  if (d.ots) { S.otScope = d.ots; render(); return; }
  if (d.buyf) { S.buyFilter = d.buyf; render(); return; }
  if (d.askt) { S.askTab = d.askt; render(); return; }
  if (d.otwho) { const x = P(d.otwho); S.teamDept = x.dept_id; S.teamWho = x.id; S.view = 'team'; S.open = null; render(); setTimeout(() => $('#teamWho')?.scrollIntoView({ block: 'start' }), 0); return; }
  const a = d.a; if (!a) return;
  if (a === 'printFax') { doPrint('fax'); return; }
  if (a === 'printSum') { doPrint('sum'); return; }
  if (a && a.startsWith('mail') && await mailAction(a, d)) return;
  if (a && (a.startsWith('dn') || a === 'goDn') && await dnAction(a, d)) return;   // 部署のお知らせ（12/17）
  if (a === 'goMail') { ML.tab = 'in'; ML.open = null; ML.nw = null; S.moreOpen = false; S.open = null; go('mail'); return; }
  if (a === 'goMailTodo') { ML.tab = 'todo'; ML.open = null; ML.nw = null; ML.q = ''; S.moreOpen = false; go('mail'); return; }
  if (a === 'goShime') { S.shimeTab = d.t || 'now'; S.moreOpen = false; go('shime'); return; }
  if (a === 'shimeTab') { S.shimeTab = d.t; render(); return; }
  if (a === 'goChecks' && (S.view !== 'home' || S.open)) { S.open = null; go('home'); }
  if (a === 'goChecks') { const h = [...document.querySelectorAll('.hcard h3')].find(x => x.textContent.startsWith('確認事項')); if (h) { const c = h.closest('.hcard'); c.scrollIntoView({ block: 'center', behavior: 'smooth' }); c.classList.add('flash'); setTimeout(() => c.classList.remove('flash'), 1200); } return; }
  if (a === 'goBul') { S.view = 'board'; S.open = null; S.notesOpen = false; S.moreOpen = false; render(); setTimeout(() => { const el = $('#bul' + d.b); if (el) el.scrollIntoView({ block: 'start' }); }, 0); return; }
  if (a === 'circSeen') { const cm = $('#circCm')?.value || null; await rpc('circ_seen', cm ? { p_id: +d.id, p_comment: cm } : { p_id: +d.id }, '「見た」の印を押しました'); return; }
  if (a === 'circAdd') { const who = $('#circWho')?.value; if (!who) { toast('回覧する人を選んでください'); return; } await rpc('circ_add', { p_id: +d.id, p_staff: who }, `${P(who).name}さんに回覧しました`); return; }
  if (a === 'wdOpen') { S.wdOpen = !S.wdOpen; render(); if (S.wdOpen) setTimeout(() => $('#wdReason')?.focus(), 0); return; }
  if (a === 'withdraw') { const r = R(+d.id), wasOk = r && r.status === 'ok'; const ok = await rpc('withdraw_ringi', { p_id: +d.id, p_reason: ($('#wdReason')?.value || '').trim() || null }, wasOk ? '取り消しました。勤務の記録と有給の残りは元に戻りました' : '取り下げました。回っていた先の人にも知らせます'); if (ok) S.wdOpen = false; return; }
  if (a === 'auVerify') { const { data, error } = await sb.rpc('audit_verify'); S.auditVerify = error ? { error: error.message } : data; render(); return; }
  if (a === 'bulNew') { S.bulNew = true; render(); setTimeout(() => $('#bnTitle')?.focus(), 0); return; }
  if (a === 'bulNewOff') { S.bulNew = false; render(); return; }
  if (a === 'bulRead') { await rpc('bulletin_read', { p_id: +d.b }, '「読みました」にしました'); return; }
  if (a === 'bulWho') { S.bulOpen = S.bulOpen === +d.b ? null : +d.b; render(); return; }
  if (a === 'bulRemind') { await rpc('bulletin_remind', { p_id: +d.b }, n => `まだ読んでいない ${n}人に、もう一度知らせました`); return; }
  if (a === 'bulClose') { await rpc('bulletin_close', { p_id: +d.b }, '終わったお知らせに移しました'); return; }
  if (a === 'bkPrev' || a === 'bkNext') { S.bookDay = addDays(bkDay(), a === 'bkPrev' ? -1 : 1); S.bookSel = null; render(); return; }
  if (a === 'bkToday') { S.bookDay = null; S.bookSel = null; render(); return; }
  if (a === 'bookSel') { S.bookSel = d.bk ? +d.bk : null; render(); return; }
  if (a === 'bookAt') { const h = +d.h; S.bookForm = { res: +d.res, date: bkDay(), from: `${String(h).padStart(2, '0')}:00`, to: `${String(Math.min(h + 1, 23)).padStart(2, '0')}:00`, purpose: $('#bkPurpose')?.value || '' }; S.bookSel = null; render(); setTimeout(() => { $('#bkPurpose')?.focus(); $('#bkf')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 0); return; }
  if (a === 'bookCancel') { const ok = await rpc('cancel_booking', { p_id: +d.bk }, '予約を取り消しました'); if (ok) S.bookSel = null; return; }
  if (a === 'docOpen') { S.docOpen = +d.doc; S.docVer = null; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'docBack') { S.docOpen = null; S.docVer = null; render(); return; }
  if (a === 'docVerLive') { S.docVer = null; render(); return; }
  if (a === 'docNew') { S.docEdit = 'new'; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'docEdit') { S.docEdit = +d.doc; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'docEditOff') { S.docEdit = null; render(); return; }
  if (a === 'docAt') { S.view = 'docs'; S.open = null; S.docOpen = +d.doc; S.docVer = null; S.docEdit = null; render();
    setTimeout(() => { const el = document.getElementById('sec-' + encodeURIComponent(d.sec || '')); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('hit'); } else window.scrollTo({ top: 0 }); }, 0); return; }
  if (a === 'askEx') { $('#askQ').value = d.q; askNow(d.q); return; }
  if (a === 'faqShow') { faqShow(+d.faq); return; }
  if (a === 'faqNew') { S.faqEdit = 'new'; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'faqEdit') { S.faqEdit = +d.faq; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'faqOff') { S.faqEdit = null; render(); return; }
  if (a === 'faqDel') { if (!(await askOk('このよくある質問を消しますか？', '<p>これまでの問い合わせの記録は残ります。</p>', '消す', true))) return; const ok = await rpc('faq_delete', { p_id: +d.faq }, 'よくある質問を消しました'); if (ok) { S.faqEdit = null; render(); } return; }
  if (a === 'askShow') { const x = S.asks.find(y => y.id === +d.ask); if (x) { S.ask = { q: x.q, ...x.answer }; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); } return; }
});
document.addEventListener('submit', async e => {
  const id = e.target.id;
  if (id === 'auff') {   // 監査の記録をしぼる（12/13）
    const f = AUF(); f.who = $('#aufWho')?.value || ''; f.from = $('#aufFrom')?.value || ''; f.to = $('#aufTo')?.value || '';
    if ($('#aufTbl')) f.tbl = $('#aufTbl').value; if ($('#aufKind')) f.kind = $('#aufKind').value;
    if ($('#aufEv')) { f.ev = $('#aufEv').value; S.loginFail = false; }
    if ($('#auQ')) S.auditQ = $('#auQ').value.trim();
    S.auList = null; render(); return; }
  if (id === 'stqf') { S.stQ = $('#stQ').value.trim(); render(); return; }
  if (id === 'saddf') {
    const nm = $('#saName').value.trim();
    const r = await rpc('add_staff', { p_login: $('#saLogin').value.trim() || null, p_name: nm, p_dept: +$('#saDept').value || null, p_title: $('#saTitle').value, p_staff_no: toHalf($('#saNo').value),
      p_password: $('#saPw').value || null, p_hired: $('#saHired').value || null }, '職員を足しました');
    if (r) { S.stShown = { kind: 'new', name: nm, login: r.data.login, password: r.data.password }; S.stAdm = null; render(); window.scrollTo({ top: 0 }); }
    return;
  }
  if (id === 'sdeptf') { const r = await rpc('add_dept', { p_name: $('#sdName').value, p_parent: +$('#sdParent').value || null }, '部署を足しました'); if (r) render(); return; }
  if (id === 'spostf') { const r = await rpc('add_post', { p_dept: +$('#spDept').value || null, p_name: $('#spName').value, p_kind: $('#spKind').value }, '席を足しました。組織図で人を座らせてください'); if (r) render(); return; }
  if (id === 'mypinf') {
    const r = await rpc('pin_change', { p_old: toHalf($('#mnOld').value), p_new: toHalf($('#mnNew').value) });
    if (r && r.data && r.data.ok === false) { toast(r.data.msg || 'うまくいきませんでした'); return; }
    if (r) { toast('4けたの番号を変えました'); $('#mnOld').value = ''; $('#mnNew').value = ''; }
    return;
  }
  if (id === 'mypwf') {
    const nw = $('#mpNew').value;
    if (nw !== $('#mpNew2').value) { toast('新しいパスワードが2つで同じになっていません'); $('#mpNew2').focus(); return; }
    if ([...nw].length < pwMin()) { toast(`新しいパスワードは${pwMin()}文字以上にしてください`); $('#mpNew').focus(); return; }
    const r = await rpc('change_my_password', { p_old: $('#mpOld').value, p_new: nw });
    if (r && r.data && r.data.ok === false) { toast(r.data.msg || 'うまくいきませんでした'); $('#mpOld').value = ''; $('#mpOld').focus(); return; }
    if (r) { toast('パスワードを変えました。次からは新しいパスワードで入ってください'); go('home'); }
    return;
  }
  if (id === 'vbf') { VB.q = $('#vbQ').value.trim(); VB.type = $('#vbType').value; VB.mark = $('#vbMark').value; VB.from = $('#vbFrom').value; VB.to = $('#vbTo').value; VB.page = 0; render(); return; }
  if (id === 'wlf') { WL.from = $('#wlFrom').value; WL.to = $('#wlTo').value; WL.who = $('#wlWho').value; WL.act = $('#wlAct').value; WL.grp = $('#wlGrp').value; WL.q = $('#wlQ').value.trim(); WL.more = 0; render(); return; }
  if (id === 'bnf') {
    const title = $('#bnTitle').value.trim(); if (!title) { toast('件名を入れてください'); $('#bnTitle').focus(); return; }
    const ok = await rpc('bulletin_post', { p_title: title, p_body: $('#bnBody').value.trim(), p_dept: +$('#bnDept').value || null, p_need_read: $('#bnNeed').checked, p_until: $('#bnUntil').value || null, p_pinned: !!$('#bnPin')?.checked },
      n => `お知らせを出しました。あての人に知らせます`);
    if (ok) { S.bulNew = false; render(); }
    return;
  }
  if (id === 'bkf') {
    const res = +$('#bkRes').value, date = $('#bkDate').value, from = $('#bkFrom').value, to = $('#bkTo').value, toDate = $('#bkToDate')?.value || date;
    const purpose = $('#bkPurpose').value.trim();
    if (!date || !from || !to) { toast('日にちと時間を入れてください'); return; }
    if (!purpose) { toast(S.bookKind === '車' ? '行き先・用件を入れてください' : '使い道を入れてください'); $('#bkPurpose').focus(); return; }
    const st = new Date(atOf(date, from)).toISOString(), en = new Date(atOf(toDate, to)).toISOString();
    const args = { p_res: res, p_start: st, p_end: en, p_purpose: purpose }; const who = $('#bkFor')?.value; if (who) args.p_for = who;
    const ok = await rpc('book', args, `${S.res.find(x => x.id === res)?.name || ''}を予約しました（${md(date)} ${from}〜${to}）`);
    if (ok) { S.bookForm = null; S.bookDay = date; S.bookSel = ok.data; render(); }
    return;
  }
  if (id === 'dcf') {
    const dd = S.docEdit === 'new' ? null : S.docs.find(x => x.id === S.docEdit);
    const body = $('#dcBody').value; const note = $('#dcNote').value.trim();
    if (!body.trim()) { toast('本文を入れてください'); return; }
    if (!dd && !$('#dcTitle').value.trim()) { toast('文書の名前を入れてください'); $('#dcTitle').focus(); return; }
    if (dd && !note) { toast('何を変えたかを入れてください（古い版と見分けるため）'); $('#dcNote').focus(); return; }
    const ok = await rpc('doc_save', { p_doc: dd ? dd.id : null, p_title: dd ? null : $('#dcTitle').value.trim(), p_category: dd ? null : $('#dcCat').value, p_dept: dd ? null : +$('#dcDept').value,
      p_body: body, p_note: note || null, p_effective: $('#dcEff').value || null, p_announce: !!$('#dcAnn')?.checked }, dd ? '新しい版として保存しました。今の版は古い版として残ります' : '文書を足しました');
    if (ok) { S.docEdit = null; S.docOpen = ok.data; S.docVer = null; render(); window.scrollTo({ top: 0 }); }
    return;
  }
  if (id === 'askf') { askNow($('#askQ').value); return; }
  if (id === 'otbf') {
    otbRead();
    const rows = otbRows();
    if (!rows.length) { toast('時間外を出す人を選んでください'); return; }
    if (rows.length > 100) { toast(`一度に出せるのは100件までです（いま ${rows.length}件）`); return; }
    if (!OTB.body.trim()) { toast('理由（どんな仕事か）を入れてください'); $('#otbBody').focus(); return; }
    if (rows.some(r => !r.date)) { toast('選んだ人の行の日にちを入れてください'); return; }
    if (rows.some(r => !r.from || !r.to)) { toast('選んだ人の始まりと終わりの時刻を入れてください'); return; }
    { const seen = new Set(); const dup = rows.find(r => { const k = r.staff_id + r.date + r.from; if (seen.has(k)) return true; seen.add(k); return false; });
      if (dup) { toast(`${P(dup.staff_id).name}さんの ${md(dup.date)} ${dup.from} の行が2つあります。1つにしてください`); return; } }
    const nP = new Set(rows.map(r => r.staff_id)).size;
    const list = `<table class="asktbl"><thead><tr><th>職員</th><th>日にち</th><th>区分</th><th>時間</th></tr></thead><tbody>${rows.map(r => `<tr><td>${esc(P(r.staff_id).name)}</td><td class="num">${esc(md(r.date))}</td><td>${esc(r.kind)}</td><td class="num">${esc(r.from)}〜${esc(r.to)}</td></tr>`).join('')}</tbody></table>`;
    if (!(await askOk(`${nP}人・${rows.length}件の時間外を出して承認しますか？`, list + '<p>1人1日1件ずつの申請として残り、あなたの承認が付いて事務局長へ回ります（理事長が決裁）。本人にはお知らせは届きません。</p>', '出して承認する'))) return;
    const ok = await rpc('ot_bulk', { p_type: OTB.type, p_rows: rows, p_body: OTB.body.trim() }, d => `${nP}人・${(d || []).length}件の時間外を出して、承認しました（事務局長へ回ります）`);
    if (ok) { OTB.on = {}; OTB.lines = {}; OTB.body = ''; render(); }
    return;
  }
  if (id === 'faqf') {
    const q = $('#fqQ').value.trim(), ans = $('#fqA').value.trim();
    if (!q) { toast('質問を入れてください'); $('#fqQ').focus(); return; }
    if (!ans) { toast('答えを入れてください'); $('#fqA').focus(); return; }
    if ([...ans].length > ASK_MAX) { toast(`答えは${ASK_MAX}字までです`); $('#fqA').focus(); return; }
    const refs = [...document.querySelectorAll('.fqDoc')].map(el => ({ doc: el.value, section: document.querySelector(`.fqSec[data-i="${el.dataset.i}"]`)?.value || '' })).filter(r => r.doc);
    const cur = S.faqEdit === 'new' ? null : S.faqEdit;
    const ok = await rpc('faq_save', { p_id: cur, p_q: q, p_keywords: $('#fqKw').value, p_answer: ans, p_refs: refs, p_dept: $('#fqDept').value.trim(), p_in_use: $('#fqUse').checked },
      cur ? 'よくある質問を直しました' : 'よくある質問を足しました');
    if (ok) { S.faqEdit = null; render(); }
    return;
  }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'rcFile' && el.files && el.files[0]) { readReceipt(el.files[0]); el.value = ''; return; }
  if (el.id === 'rcOk' && S.receipt) { S.receipt.ok = el.checked; return; }
  if (el.id === 'bkDay' && el.value) { S.bookDay = el.value; S.bookSel = null; render(); return; }
  if (el.id === 'docVer') { S.docVer = +el.value; render(); return; }
  if (el.id === 'docMark') { S.docMark = el.checked; render(); return; }
  if (el.id === 'otbAll') { document.querySelectorAll('.otbOn').forEach(c => { c.checked = el.checked; }); otbCount(); return; }
  if (el.classList.contains('otbOn')) { otbCount(); return; }
  if (el.classList.contains('fqDoc')) { const sec = document.querySelector(`.fqSec[data-i="${el.dataset.i}"]`); if (sec) sec.innerHTML = faqSecOpts(el.value, ''); return; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'fqA') { const c = $('#fqCnt'); if (c) c.textContent = `${[...e.target.value].length}／${ASK_MAX}字`; }
});

// ---------------------------------------------------------------- 操作
// 12/13 あがさん：前の申請を写して新しい申請を作るボタン（「写して新しく申請」）はなくした。新しい申請は、いつも空の紙から書く
function openNew(t) {
  autoReset(); S.draftId = null; S.prefill = null; S.view = 'new'; S.open = null; S.edit = null; S.step = 2; S.newType = t.id; S.pick = []; S.titleTouched = false; S.notesOpen = false;
  render(); window.scrollTo({ top: 0 });
}
function go(v) { if (v !== S.view) WIN.older = null; if (v === 'new') S.draftId = null; S.prefill = null; S.teamWho = null; S.docOpen = null; S.docEdit = null; S.docVer = null; S.bulNew = false; S.bookSel = null; S.receipt = null; if (v === 'audit') { S.auList = null; S.auReview = null; } if (v === 'stuck') S.stuck = null; if (v !== 'new' || S.view !== 'new') S.pick = []; if (v === 'new') S.step = 1; S.view = v; S.open = null; S.edit = null; S.notesOpen = false; S.titleTouched = false; S.moreOpen = false; S.dd = null; render(); window.scrollTo({ top: 0 }); }
const NO_SEE = 'この申請は、見られる人に入っていないため開けません（申請した人・上長・回る先の人などだけが見られます）';   // 12/5 見られる人をしぼった
function openR(id) {
  id = +id;
  // 要る分だけ読んでいるとき（12/12）：古い申請は、まだ読んでいないだけのことがある（古い通知から開いたときなど）。
  // その1件を名指しで読み足してから開く（描くときに winEnsure が読む）。見られない申請は渡らないので、そのときに「開けません」と出す
  const far = !R(id) && S.win && !WIN.miss.has(id);
  if (!R(id) && !far) { toast(NO_SEE); return; }
  if (S.open !== id) S.wdOpen = false;
  S.open = id; S.edit = null; S.notesOpen = false; S.moreOpen = false;
  if (!far) openSeen(id);
  render(); window.scrollTo({ top: 0 });
}
// 開いた申請の「受け箱の新しい印」「通知の未読」を消す
function openSeen(id) {
  const vb = (S.vbox || []).filter(x => x.ringi_id === id && !x.seen_at);
  if (vb.length) { vb.forEach(x => x.seen_at = new Date().toISOString()); sb.rpc('inbox_seen', { p_ids: vb.map(x => x.id) }).then(() => {}); }
  if (S.notices.some(n => n.ringi_id === id && !n.is_read)) {
    S.notices.forEach(n => { if (n.ringi_id === id) n.is_read = true; });
    sb.rpc('read_notices', { p_ringi: id }).then(() => {});
  }
}

document.addEventListener('click', async e => {
  if (e.target.closest('td.c-ck')) return;   // まとめて承認のチェック（行を開かない）
  if (S.dd && !e.target.closest('.tddp,[data-a=ddT]')) { S.dd = null; const p = $('.tddp'); if (p) p.remove(); document.querySelectorAll('.tdd').forEach(b => b.setAttribute('aria-expanded', 'false')); document.body.classList.toggle('more-open', S.moreOpen); }
  if (S.moreOpen && !e.target.closest('.nsub,.tpanel,[data-a=more]')) { S.moreOpen = false; document.body.classList.remove('more-open'); $('.nsub')?.classList.remove('open'); const tp = $('.tpanel'); if (tp) { tp.classList.remove('open'); tp.hidden = true; } $('.tmore')?.setAttribute('aria-expanded', 'false'); }
  if (S.orgPick && !e.target.closest('.pcard')) {
    const spot = e.target.closest('[data-drop]');
    if (spot) { orgDrop(S.orgPick.person, parseSpot(S.orgPick.from), parseSpot(spot.dataset.drop)); return; }
  }
  const jl = e.target.closest('[data-jump]');
  if (jl) { e.preventDefault(); document.getElementById(jl.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  const t = e.target.closest('button,[data-open],[data-a],[data-nav],[data-who]'); if (!t || t.disabled) return;
  const d = t.dataset;
  if (t.id === 'logout') { await signOutHere(); return; }
  if (t.id === 'bell') { S.notesOpen = !S.notesOpen; renderNotes(); return; }
  if (d.nav) { if (d.lf) S.listFilter = d.lf; S.moreOpen = false; go(d.nav); if (d.to) setTimeout(() => document.getElementById(d.to)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); return; }
  if (d.lf) { S.listFilter = d.lf; render(); return; }
  if (d.type) { autoReset(); S.draftId = null; S.newType = +d.type; S.step = 2; S.titleTouched = false; S.pick = []; render(); window.scrollTo({ top: 0 }); return; }
  if (d.ibt) { S.inboxTab = d.ibt; S.sel.clear(); render(); return; }
  if (d.filter) { S.filter = d.filter; render(); return; }
  if (d.who) { S.teamWho = S.teamWho === d.who ? null : d.who; render(); if (S.teamWho) setTimeout(() => $('#teamWho')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); return; }
  if (d.open) { openR(d.open); return; }
  const a = d.a; const r = d.id && !['selType'].includes(a) ? R(+d.id) : null;
  if (a === 'how') { S.showHow = !S.showHow; render(); return; }
  if (a === 'noop') return;
  if (a === 'otbOpen') { otbOpen(); return; }
  if (a === 'otbBack') { OTB.on = {}; OTB.lines = {}; S.view = OTB.from_new ? 'new' : 'ot'; OTB.from_new = false; render(); return; }
  // 「はじめに入れる値」を、チェックした人の行すべてに入れる
  if (a === 'otbFill') { otbRead(); Object.entries(OTB.on).filter(([, on]) => on).forEach(([sid]) => { OTB.lines[sid] = otbLines(sid).map(() => otbNew()); }); render(); return; }
  if (a === 'otbAdd') { otbRead(); const ls = otbLines(d.sid); const last = ls[ls.length - 1];
    const nx = last && last.date ? new Date(Date.parse(last.date + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10) : OTB.date;   // 次の日を入れておく
    ls.push({ ...(last || otbNew()), date: nx }); OTB.on[d.sid] = true; render(); return; }
  if (a === 'otbDel') { otbRead(); const ls = otbLines(d.sid); ls.splice(+d.i, 1); render(); return; }
  if (a === 'otbOpenNew') { OTB.from_new = true; otbOpen(); return; }
  if (a === 'print') { doPrint('main'); return; }
  if (a === 'setSave') { const v = parseInt(toHalf($(`#set_${d.k}`)?.value || ''), 10); const u = (S.settings.find(x => x.key === d.k) || {}).unit || '分'; await rpc('set_setting', { p_key: d.k, p_value: Number.isFinite(v) ? v : null }, `${v}${u}に変えました`); return; }
  if (a === 'openDraft') { openDraft(+d.id); return; }
  if (a === 'delDraft') { if (await rpc('delete_draft', { p_id: +d.id }, '下書きを消しました')) { S.drafts = S.drafts.filter(x => x.id !== +d.id); render(); } return; }
  if (a === 'subDept') { S.subDept = d.k; S.filter = 'all'; render(); return; }
  if (a === 'saveDraft') {
    const x = draftData();
    // 残したあと画面が描き直されても、入れた内容がそのまま残るようにしておく
    S.prefill = { type: x.t.id, vals: x.data.vals, body: x.data.body, title: x.data.title, amount: x.data.amount, due: x.data.due }; S.titleTouched = !!x.data.title;
    const ok = await rpc('save_draft', { p_id: S.draftId || null, p_type: x.t.id, p_title: x.title, p_data: x.data }, '下書きに残しました。「申請する」の画面から続きを書けます');
    if (ok && ok.data) { S.draftId = ok.data; AUTO.dirty = false; AUTO.last = JSON.stringify([x.t.id, x.data]); }
    return;
  }
  if (a === 'cmPhrase') { const el = $('#cm'); if (el) { el.value = (el.value.trim() ? el.value.trim() + '\n' : '') + d.t; el.focus(); } return; }
  if (a === 'newLeave') { const lt = typeByCode('leave'); if (lt) openNew(lt); else toast('有給休暇の種類が見つかりません'); return; }
  if (a === 'featSet') { const f = (S.feats || []).find(x => x.key === d.k); await rpc('feature_set', { p_key: d.k, p_on: d.on === '1' }, `「${f ? f.name : d.k}」を${d.on === '1' ? 'ON' : 'OFF'}にしました`); return; }
  if (a === 'fixReqSend') {
    const note = ($('#fixReqNote')?.value || '').trim();
    if (!note) { toast('何を直してほしいかを書いてください'); return; }
    if (await rpc('fix_request', { p_id: r.id, p_note: note }, `${P(r.owner_id).name}さんに訂正のお願いを送りました`)) { S.fixReqOpen = null; render(); }
    return;
  }
  if (a === 'remind') { await rpc('remind_ringi', { p_id: r.id }, () => { const c = cur(R(r.id)); return `${c ? turnNames(c.approver_ids) : ''}に催促のお知らせを送りました`; }); return; }
  if (a === 'qClear') { S.qs[S.view] = null; render(); return; }
  if (a === 'csv') { downloadCsv(shownList); return; }
  if (a === 'older') { WIN.older = +d.k || 0; WIN.failKey = ''; render(); return; }   // もっと前の分も読む（12/12）
  if (a === 'allCat') { S.allCat = d.k; S.filter = 'all'; render(); return; }
  if (a === 'punch') {
    const sh = +($('#pcShift')?.value || 0) || null;
    const bv = $('#pcBreak')?.value; const args = { p_shift: sh }; if (bv) args.p_break = +bv;
    if (S.hrReady && $('#pcGeo')?.checked) { const g = await getPlace(); if (g) Object.assign(args, g); }
    // 打刻ごとの印。送れなかった（混んでいた）ときは、次に押したときも同じ印で送る（じつは記録できていても、二重にならない・退勤にならない）
    S.punchTap = S.punchTap || newTapId(); args.p_tap = S.punchTap;
    const tap = args.p_tap;
    const r = await rpc('punch', args, x => x && x.kind === 'out' ? `退勤しました（${hmOf(Date.parse(x.at))}）。おつかれさまでした`
      : `出勤しました（${hmOf(Date.parse(x.at))}）${x && x.miss_day ? `。${md(x.miss_day)} の退勤が押されていません。「打刻の修正」を申請してください` : ''}`,
      { retry: 2, failMsg: '混み合っていて、まだ記録できていません。少し待ってから、もう一度押してください（二重には付きません）', after: e => { if (!e || !e.transient) S.punchTap = null; } });
    // 見分けがつきにくいときは、3分のあいだ「〇〇にする」を出す（12/13 改善案8）。描き直して消すのはデータ側の3分より少し前
    if (r && r.data && punchFlipTo(r.data)) { S.lastPunch = { tap, x: r.data, until: Date.now() + 170000 }; render(); setTimeout(() => { if (S.lastPunch && Date.now() >= S.lastPunch.until) { S.lastPunch = null; render(); } }, 171000); }
    return;
  }
  if (a === 'punchFlip') {
    const lp = S.lastPunch; if (!lp) return;
    S.lastPunch = null;   // 直せても直せなくても、ボタンは1回で消す（直せなかったときは「打刻の修正」へ）
    const r = await rpc('punch_flip', { p_tap: lp.tap }, x => x && x.kind === 'out' ? `退勤に直しました（${hmOf(Date.parse(x.at))}）。今日の出勤は消しました` : `出勤に直しました（${hmOf(Date.parse(x.at))}）。${x && x.miss_day ? md(x.miss_day) + ' の退勤は「打刻の修正」で申請してください' : ''}`);
    if (!r) render();
    return;
  }
  if (a === 'mprev' || a === 'mnext') { const ym = curMonth(); S.workMonth = addDays(`${ym}-01`, a === 'mprev' ? -1 : 32).slice(0, 7); render(); return; }
  if (a === 'wreq') { openWorkReq(d.kind, d.day); return; }
  if (a === 'howtoOff') { try { localStorage.setItem('ringi_howto_n', '99'); } catch (_) {} render(); return; }
  if (a === 'showFut') { S.showFut = !S.showFut; render(); return; }
  if (a === 'planOnly') { S.planOnly = d.v === '1'; render(); return; }
  if (a === 'planCell') { S.planEdit = { sid: d.sid, day: d.day }; render(); setTimeout(() => $('#planSel')?.focus(), 0); return; }
  if (a === 'hgDay') {
    if (d.sid !== S.me.id || S.view === 'team') { S.teamWho = d.sid; render(); }
    setTimeout(() => { const el = $(`#wd-${d.sid.slice(0, 8)}-${d.day}`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); } }, 30);
    return;
  }
  if (a === 'hubT') {
    if (window.innerWidth <= 760 && d.k && ['home', 'req', 'work', 'info'].includes(d.k) && !e.target.closest('.nsub')) { S.moreOpen = false; go(d.first); return; }   // スマホの下のタブは、その画面へ
    const o = S.hubOpen || (S.hubOpen = {}); const cur = hubOf(S.view)?.k; o[d.k] = !(o[d.k] ?? cur === d.k); render(); return; }
  if (a === 'dueNavT') { S.dueNavOpen = !S.dueNavOpen; render(); return; }
  if (a === 'stuckDays') { S.stuckDays = +d.d; S.stuck = null; render(); return; }
  if (a === 'auditTab') { S.auditTab = d.k; S.auList = null; render(); return; }
  if (a === 'loginFail') { S.loginFail = e.target.checked; S.auList = null; render(); return; }
  if (a === 'auClear') { S.auF = null; S.auditQ = ''; S.loginFail = false; S.auList = null; render(); return; }
  if (a === 'auCsv') { auCsv(); return; }
  if (a === 'auReviewed') {
    if (!(await askOk('記録を確かめた印を残しますか？', '<p>「いつ・だれが確かめたか」が監査の記録に残ります。30日のあいだ印がないと、監査の担当にお願いのお知らせが届きます。</p>', '確かめた'))) return;
    const ok = await rpc('audit_reviewed', { p_note: null }, '確かめた印を残しました'); if (ok) { S.auReview = null; S.auList = null; render(); } return; }
  if (a === 'stShownOff') { S.stShown = null; render(); return; }
  if (a === 'stStopped') { S.stStopped = e.target.checked; render(); return; }
  if (a === 'stEdit') { S.stEdit = d.id; render(); return; }
  if (a === 'stEditOff') { S.stEdit = null; render(); return; }
  if (a === 'stSave') { const r = await rpc('edit_staff', { p_staff: d.id, p_name: $('#seName').value, p_title: $('#seTitle').value, p_staff_no: toHalf($('#seNo')?.value || '') }, '直しました'); if (r) { S.stEdit = null; render(); } return; }
  if (a === 'stPw') {
    const x = S.staffAll.find(y => y.id === d.id); if (!x) return;
    if (!(await askOk('パスワードを作り直しますか', `<p><b>${esc(x.name)}</b>さん（${esc(x.login)}）の新しいパスワードを作ります。いまのパスワードは使えなくなり、その人のいまのログインも切れます。</p>`, '作り直す'))) return;
    const r = await rpc('reset_password', { p_staff: x.id, p_password: null });
    if (r) { S.stShown = { kind: 'reset', name: x.name, login: x.login, password: r.data }; render(); window.scrollTo({ top: 0 }); }
    return;
  }
  if (a === 'stPin') {
    const x = S.staffAll.find(y => y.id === d.id); if (!x) return;
    if (!(await askOk('4けたの番号を消しますか', `<p><b>${esc(x.name)}</b>さんのログインのときの4けたの番号を消します。その人のいまのログインは切れ、次にログインしたときに新しい番号を決めます。</p>`, '消す'))) return;
    await rpc('pin_clear', { p_staff: x.id }, '番号を消しました。次のログインで決め直します');
    return;
  }
  if (a === 'stStop') {
    const x = S.staffAll.find(y => y.id === d.id), stop = d.stop === '1'; if (!x) return;
    if (!(await askOk(stop ? 'ログインを止めますか' : 'ログインを戻しますか', stop ? `<p><b>${esc(x.name)}</b>さんはログインできなくなり、いまのログインも切れます。出した申請や記録は消えません。あとで戻せます。</p>` : `<p><b>${esc(x.name)}</b>さんが、前のパスワードでまたログインできるようになります。</p>`, stop ? '止める' : '戻す', stop))) return;
    const r = await rpc('set_staff_stop', { p_staff: x.id, p_stop: stop }, stop ? 'ログインを止めました' : 'ログインを戻しました');
    if (r) { S.stAdm = null; render(); }
    return;
  }
  if (a === 'quickOk') {
    const qr = R(+d.id); if (!qr || !(await askDecide(qr, 'approve'))) return;
    const fin = finalsHere(qr), chair = isChairStep(cur(qr));
    await rpc('decide_ringi', { p_id: +d.id, p_action: 'approve', p_comment: null }, fin ? `${chair ? '決裁' : '承認'}しました。申請した人にお知らせが届きます` : '承認しました'); return; }
  if (a === 'goDue') {
    go(d.view);
    const sel = d.link === 'confirm' ? '#confirmPanel' : d.link === 'wish' ? '#wishPanel' : null;
    if (sel) setTimeout(() => $(sel)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    return;
  }
  if (a === 'planImportOff') { S.planImport = null; render(); return; }
  if (a === 'planImportGo') { const im = S.planImport; if (!im) return; const ok = await rpc('set_plans', { p_rows: im.rows }, n => `${n}日分の予定を取り込みました`); if (ok) S.planImport = null; render(); return; }
  if (a === 'confirmMonth') { const sm = monthSum(S.me.id, d.ym); await rpc('confirm_month', { p_ym: d.ym, p_sums: { workDays: sm.workDays, leave: sm.leave, absent: sm.absent, late: sm.late, ot: sm.ot } }, `${+d.ym.slice(5)}月の勤務を確かめました`); return; }
  if (a === 'unconfirm') { await rpc('unconfirm_month', { p_staff: d.sid, p_ym: d.ym, p_note: ($('#ucNote')?.value || '').trim() || null }, '確認を差し戻しました。本人に知らせます'); return; }
  if (a === 'closeWho') { S.teamWho = null; render(); return; }
  if (a === 'a4Zoom') { S.a4Whole = !S.a4Whole; t.setAttribute('aria-pressed', S.a4Whole ? 'true' : 'false'); t.querySelector('span').textContent = S.a4Whole ? '大きくして書く' : '紙全体を見る'; a4Whole(); const pp = $('.a4paper'); if (pp) pp.scrollIntoView({ block: 'start' }); return; }
  if (a === 'chgType') { S.step = 1; S.pick = []; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'toConfirm') { await routeSettle(); if (validateForm()) showConfirm(true); return; }
  if (a === 'backToEdit') { showConfirm(false); return; }
  if (a === 'openNotes') { S.notesOpen = true; renderNotes(); window.scrollTo({ top: 0 }); return; }
  if (a === 'clearSel') { S.sel.clear(); render(); return; }
  if (a === 'bulkAll') {   // まとめて承認：いま出ている（タブで絞った）分をすべて選ぶ
    waitingForMe().filter(canBulk).filter(x => S.inboxTab === 'all' || !S.inboxTab || (T(x.type_id)?.grp || 'その他') === S.inboxTab).forEach(x => S.sel.add(x.id)); render(); return;
  }
  if (a === 'bulkApprove') {
    if (!amBulk()) return;
    if (S.busy) return;
    const ids = [...S.sel];
    let vb = '承認';
    { const rs = ids.map(R).filter(Boolean), nFin = rs.filter(x => finalsHere(x) && isChairStep(cur(x))).length;   // 決裁は理事長の段だけ（12/13）
      vb = nFin === rs.length ? '決裁' : nFin ? '承認・決裁' : '承認';   // 理事長は「決裁」（12/10 あがさん）
      // 確かめの画面：申請者の名前で見分けられるように、1件ずつ名前・件名・金額を出す（12/10 あがさん）。省かずに全部出す
      const list = `<table class="asktbl"><thead><tr><th>申請者</th><th>件名</th><th class="r">金額（税込）</th></tr></thead><tbody>${rs.map(x => `<tr><td>${esc(P(x.owner_id).name || '')}</td><td>${esc(x.title)}<br><span class="small muted">${esc(no(x))}・${esc(x.type_name || '')}</span></td><td class="r num">${x.amount != null ? esc(yen(x.amount)) : '—'}</td></tr>`).join('')}</tbody></table>`;
      if (!(await askOk(`この${rs.length}件をまとめて${vb}しますか`, list + (nFin && nFin < rs.length ? `<p><b>このうち${nFin}件は、あなたが最後の人なので決裁されます。</b></p>` : ''), `はい、${rs.length}件${vb}する`, false))) return; }
    S.busy = true; document.body.classList.add('busy');
    let okN = 0; const errs = [];
    try {
      for (const id of ids) { const { error } = await sb.rpc('decide_ringi', { p_id: id, p_action: 'approve', p_comment: null }); if (error) errs.push(error.message); else okN++; }
      await loadAll();
    } finally { S.busy = false; document.body.classList.remove('busy'); S.sel.clear(); render(); }
    toast(errs.length ? `${okN}件を${vb}しました。${errs.length}件はできませんでした（${errs[0]}）` : `${okN}件をまとめて${vb}しました。${vb === '決裁' ? '申請した人' : '次の段の人・申請した人'}にお知らせが届きます`);
    return;
  }
  if (a === 'more') { S.moreOpen = !S.moreOpen; S.dd = null; render(); return; }
  if (a === 'ddT') { S.dd = S.dd === d.k ? null : d.k; S.moreOpen = false; render(); return; }
  if (a === 'ddType') { const t = S.types.find(x => x.id === +d.id); S.dd = null; S.moreOpen = false; if (t) openNew(t); else go('new'); return; }
  if (a === 'unpick') { S.pick.splice(+d.i, 1); renderPick(); return; }
  if (a === 'viewFile') { const f = S.files.find(x => x.id === +d.f); if (f) openFile(f); return; }
  if (a === 'closeNotes') { S.notesOpen = false; renderNotes(); return; }
  if (a === 'readAll') {
    // 入力の途中でも消えないよう、お知らせの部分だけ描き直す
    const { error } = await sb.rpc('read_notices', { p_ringi: null });
    if (error) { toast(error.message); return; }
    S.notices.forEach(n => n.is_read = true); renderNotes(); renderBell(); return;
  }
  if (a === 'back2list') { go(S.view === 'new' ? 'home' : S.view); return; }
  if (a === 'ichinin') {   // 12/10 あがさん：事務局長だけ。印を押さずに、あいだの段を飛ばして理事長の決裁へ
    const tg = r && canIchinin(r); if (!tg) return;
    const c = ($('#cm')?.value || '').trim();
    const skip = routeOf(r.id).filter(x => x.step_no > r.stage && x.step_no < tg.step_no);
    if (!(await askOk('理事長に一任しますか', askWhat(r) + `<p>印を押さずに、そのまま${esc(tg.label)}（${esc(names(tg.approver_ids))}）の決裁へ回します。${skip.length ? `<b>${esc(skip.map(x => x.label).join('・'))}の段は飛ばします。</b>` : ''}</p><p>印の欄のあなたの所には「一任」と出ます。</p>`, 'はい、一任する', false))) return;
    await rpc('decide_ringi', { p_id: r.id, p_action: 'ichinin', p_comment: c || null }, `理事長に一任しました。${tg.label}（${names(tg.approver_ids)}）へ回りました`);
    return;
  }
  if (a === 'approve' || a === 'back' || a === 'reject') {
    const c = ($('#cm')?.value || '').trim();
    if (a !== 'approve' && !c) { toast('理由をコメント欄に書いてください'); $('#cm').focus(); return; }
    const label = cur(r)?.label, chair = isChairStep(cur(r));
    if (!(await askDecide(r, a, c))) return;
    await rpc('decide_ringi', { p_id: r.id, p_action: a, p_comment: c || null }, () => {
      const nr = R(r.id);
      if (a === 'approve') {
        if (nr.status === 'ok') return `${chair ? '決裁' : '承認'}しました。申請した人にお知らせが届きます`;
        const nc = cur(nr); return `印を押しました。${nc.label}（${names(nc.approver_ids)}）へ回りました`;
      }
      return a === 'back' ? `${label}として差し戻しました。申請した人に理由つきで知らせます` : '却下しました。申請した人に知らせます';
    });
    return;
  }
  if (a === 'edit') { S.pick = []; S.step = 2; S.edit = r.id; S.fixMode = false; S.open = null; S.view = 'new'; S.titleTouched = true; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'fix') { if (!canFix(r)) { toast('この申請は、いま訂正できません'); return; } S.pick = []; S.step = 2; S.edit = r.id; S.fixMode = true; S.fixReason = ''; S.open = null; S.view = 'new'; S.titleTouched = true; render(); window.scrollTo({ top: 0 }); return; }
  // 管理画面
  if (a === 'selType') { S.adminSel = +d.id; S.draft = draftFrom(T(+d.id)); render(); setTimeout(() => $('#adm')?.scrollIntoView({ behavior: 'smooth' }), 0); return; }
  if (a === 'addType') { S.adminSel = null; S.draft = { id: null, name: '新しい種類', description: '', allow_proxy: false, in_use: true, grp: 'その他', tags: [], steps: [{ label: '所属長', use_boss: true, use_soumu: false, posts: [], min_amount: null }, { label: '事務局長', use_boss: false, use_soumu: false, posts: S.posts.filter(p => p.name === '事務局長').map(p => p.id), min_amount: null }] }; render(); setTimeout(() => $('#adm')?.scrollIntoView({ behavior: 'smooth' }), 0); return; }
  if (['stUp', 'stDown', 'stDel', 'stAdd'].includes(a)) {
    readDraft(); const st = S.draft.steps, i = +d.i;
    if (a === 'stUp') [st[i - 1], st[i]] = [st[i], st[i - 1]];
    if (a === 'stDown') [st[i + 1], st[i]] = [st[i], st[i + 1]];
    if (a === 'stDel') { if (st.length <= 1) { toast('段は1つ以上必要です'); return; } st.splice(i, 1); }
    if (a === 'stAdd') st.push({ label: '新しい段', use_boss: false, use_soumu: false, posts: [], min_amount: null });
    render(); return;
  }
  if (a === 'saveType') {
    readDraft(); const dr = S.draft;
    const ok = await rpc('save_type', { p_id: dr.id, p_name: dr.name, p_description: dr.description, p_allow_proxy: dr.allow_proxy, p_in_use: dr.in_use, p_steps: dr.steps, p_grp: dr.grp || null, ...(S.vbReady && !dr.report ? { p_tags: dr.tags } : {}) }, '保存しました。これから出すものから新しい順番で回ります');
    if (ok) { S.adminSel = null; S.draft = null; render(); }
    return;
  }
  if (a === 'attYm') { if (ATT.data) { ATT.ym = ymAdd(ATT.data.ym, +d.n); ATT.data = null; ATT.key = ''; render(); } return; }
  if (a === 'attClose') {
    const x = ATT.data; if (!x) return;
    if (!confirm(`${deptName(ATT.dept)}の${payYmJa(x.ym)}（${md(x.to)}締め）を確定します。確定したときの数字が給与の書き出しに使われます。よろしいですか？`)) return;
    const ok = await rpc('att_close_set', { p_ym: x.ym, p_dept: ATT.dept }, '確定しました'); if (ok) { ATT.key = ''; render(); } return;
  }
  if (a === 'attOpen') {
    const x = ATT.data; if (!x) return; const why = ($('#attReason')?.value || '').trim();
    if (!why) { toast('確定を外す理由を書いてください'); return; }
    const ok = await rpc('att_close_open', { p_ym: x.ym, p_dept: ATT.dept, p_reason: why }, '確定を外しました。所属長に知らせました'); if (ok) { ATT.key = ''; render(); } return;
  }
  if (a === 'payYm') { if (PAYX.data) { PAYX.ym = ymAdd(PAYX.data.ym, +d.n); PAYX.data = null; PAYX.key = ''; render(); } return; }
  if (a === 'payCsv') { await payCsv(); return; }
  if (a === 'payColUp' || a === 'payColDown') { payColsRead(); const i = +d.i, j = a === 'payColUp' ? i - 1 : i + 1; const c = PAYX.cols; if (j < 0 || j >= c.length) return; [c[i], c[j]] = [c[j], c[i]]; render(); return; }
  if (a === 'payColSave') { payColsRead(); const ok = await rpc('payroll_cols_save', { p_cols: PAYX.cols.map(c => ({ key: c.key, label: c.label, on_: c.on_, fmt: c.fmt })) }, '列を保存しました'); if (ok) { PAYX.key = ''; render(); } return; }
  if (a === 'payRule') {
    const ym = $('#payRuleYm')?.value || '', dd = +($('#payRuleDay')?.value ?? 20);
    if (!/^\d{4}-\d{2}$/.test(ym)) { toast('「この給与の月から」を選んでください'); return; }
    if (!confirm(`${payYmJa(ym)}から、${dd ? `毎月${dd}日締め` : '月末締め'}にします。よろしいですか？`)) return;
    const ok = await rpc('pay_rule_set', { p_from_ym: ym, p_close_day: dd }, '締め日を変えました'); if (ok) { PAYX.key = ''; render(); } return;
  }
  if (a === 'procTagAdd' || a === 'procTagDel') {
    const k = d.k, cur = S.procDepts.filter(x => x.kind === k).map(x => x.dept_id);
    const v = a === 'procTagAdd' ? +(document.querySelector(`.procTagSel[data-k="${k}"]`)?.value || 0) : +d.d;
    if (!v) { toast('足す部署を選んでください'); return; }
    const next = a === 'procTagAdd' ? [...new Set([...cur, v])] : cur.filter(x => x !== v);
    await rpc('proc_tags_set', { p_kind: k, p_depts: next }, a === 'procTagAdd' ? `${k}の手続きに${deptName(v)}を足しました` : `${k}の手続きから${deptName(v)}を外しました`); return;
  }
  if (a === 'tagAdd') { readDraft(); const v = +($('#tagAddSel')?.value || 0); if (!v) { toast('足す部署を選んでください'); return; } S.draft.tags.push({ dept_id: v, notify: true, see_wait: false, early: false }); render(); return; }
  if (a === 'tagDel') { readDraft(); S.draft.tags.splice(+d.i, 1); render(); return; }
  if (a === 'fldUp' || a === 'fldDown') { readDraft(); const f = S.draft.fields, i = +d.i, j = a === 'fldUp' ? i - 1 : i + 1; if (j >= 0 && j < f.length) [f[i], f[j]] = [f[j], f[i]]; render(); return; }
  if (a === 'fldAdd') {
    readDraft(); const kind = $('#fldKind').value, label = $('#fldLabel').value.trim(), opts = $('#fldOpts').value.split(/[、,，\n]/).map(x => x.trim()).filter(Boolean);
    if (!label) { toast('足す欄の名前を入れてください'); return; }
    if (kind === 'select' && !opts.length) { toast('選ぶ欄は、答えの候補を入れてください'); return; }
    S.draft.fields.push({ k: 'new' + Date.now(), label, kind, required: false, ...(kind === 'select' ? { options: opts } : {}) }); render(); return;
  }
  if (a === 'fieldsSave') {
    readDraft(); const dr = S.draft;
    const ok = await rpc('fields_save', { p_type: dr.id, p_fields: dr.fields.map(f => ({ k: f.k, label: f.label, hint: f.hint || '', required: !!f.required, off: !!f.off, kind: f.kind, ...(f.options ? { options: f.options } : {}) })) }, '欄を保存しました');
    if (ok) { const t = T(dr.id); if (t) S.draft.fields = (t.fields || []).map(f => ({ ...f })); render(); } return;
  }
  if (a === 'cancelType') { S.adminSel = null; S.draft = null; render(); return; }
  if (a === 'orgUnpick') { S.orgPick = null; render(); return; }
  if (a === 'orgUndo') { S.orgDraft.pop(); S.orgPick = null; orgChanged(); return; }
  // 長く不在の席（12/7 あがさん）：「不在として飛ばす」を付け外す。下書きに入り、確定すると待っている申請も移る
  if (a === 'orgAway') { const ps = S.posts.find(p => p.id === +t.dataset.post); if (!ps) return; const on = !!t.dataset.on; const sim = orgSim();
    S.orgDraft.push({ ops: [{ op: 'away', post: ps.id, on }], text: on ? `${postLabel(ps)}（${P(sim.holder[ps.id]).name}さん）を不在にする（この席の段は飛ばして一つ上の人へ回します。最後に決裁する段は飛ばしません）` : `${postLabel(ps)}の不在を戻す` });
    orgChanged(); return; }
  if (a === 'orgClear') { S.orgDraft = []; S.orgPick = null; orgChanged(); return; }
  if (a === 'orgPlan') {
    const on = $('#orgOn')?.value; S.orgOn = on;
    if (!on) { toast('異動の日を入れてください'); return; }
    const ops = S.orgDraft.flatMap(g => g.ops);
    const ok = await rpc('org_plan_add', { p_ops: ops, p_on: on, p_texts: S.orgDraft.map(g => g.text) }, `予約しました（${md(on)}から変わります）`);
    if (ok) { S.orgDraft = []; S.orgPreview = null; S.orgPick = null; S.orgOn = ''; S.orgPlans = null; render(); }
    return;
  }
  if (a === 'opPreview') {
    const id = +t.dataset.id; S.orgPlanPv = { id, loading: true }; render();
    const { data, error } = await sb.rpc('org_plan_preview', { p_id: id });
    S.orgPlanPv = error ? { id, error: error.message } : { id, items: data || [] }; render(); return;
  }
  if (a === 'opCancel') {
    if (!(await askOk('この異動の予約を取り消しますか', '<p>取り消すと、その日になっても組織図は変わりません。</p>', 'はい、取り消す', true))) return;
    const ok = await rpc('org_plan_cancel', { p_id: +t.dataset.id }, '予約を取り消しました');
    if (ok) { S.orgPlans = null; S.orgPlanPv = null; render(); }
    return;
  }
  if (a === 'sbGo') {
    const B = S.sbulk; if (!B || !B.rows) return;
    if (!(await askOk(`${B.rows.length}人を登録しますか`, '<p>ログインを作り、最初のパスワードを自動で作ります。パスワードはこのあと1回だけ画面に出ます。</p>', `はい、${B.rows.length}人を登録する`, false))) return;
    if (S.busy) return; S.busy = true; document.body.classList.add('busy');
    try { const { data, error } = await sb.rpc('staff_bulk', { p_rows: B.rows, p_go: true });
      if (error) toast(error.message); else { B.res = data; if (data.done) { await loadAll(); toast(`${data.rows.length}人を登録しました`); } } }
    finally { S.busy = false; document.body.classList.remove('busy'); S.stAdm = null; render(); }
    return;
  }
  if (a === 'sbPrint') { printA4(sbPrintDocs()); return; }
  if (a === 'rbGo') {   // 退職する人をまとめて予約する（12/16）
    const R = S.rbulk; if (!R || !R.rows) return;
    if (!(await askOk(`${R.rows.length}人の退職を予約しますか`, '<p>退職日の次の日の朝に、ログインを止めます。退職日をもう過ぎている人は、いますぐ止めます。予約はあとで取り消せます。</p>', `はい、${R.rows.length}人を予約する`, true))) return;
    if (S.busy) return; S.busy = true; document.body.classList.add('busy');
    try { const { data, error } = await sb.rpc('retire_bulk', { p_rows: R.rows, p_go: true });
      if (error) toast(error.message); else { R.res = data; if (data.done) { await loadAll(); toast(`${data.rows.length}人の退職を予約しました`); } } }
    finally { S.busy = false; document.body.classList.remove('busy'); S.rplans = null; S.stAdm = null; render(); }
    return;
  }
  if (a === 'rbDone') { S.rbulk = null; render(); return; }
  if (a === 'rbCancel') {
    if (!(await askOk('この退職の予約を取り消しますか', '<p>取り消すと、退職日を過ぎてもログインは止まりません。</p>', 'はい、取り消す', true))) return;
    const ok = await rpc('retire_plan_cancel', { p_id: +t.dataset.id }, '予約を取り消しました');
    if (ok) { S.rplans = null; render(); }
    return;
  }
  if (a === 'sbDone') { S.sbulk = null; render(); return; }
  if (a === 'orgApply') {
    const ops = S.orgDraft.flatMap(g => g.ops);
    const ok = await rpc('org_apply', { p_ops: ops }, items => `組織図を変えました。${items.some(i => i.wd) ? `異動のため${items.filter(i => i.wd).length}件の申請を取り下げました。` : ''}${items.some(i => !i.wd) ? `回っている途中の${items.filter(i => !i.wd).length}件の担当が変わりました` : '回っている途中の稟議への影響はありません'}`);
    if (ok) { S.orgDraft = []; S.orgPreview = null; S.orgPick = null; render(); }
    return;
  }
});

document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'lf') { doLogin($('#lfUser').value, $('#lfPw').value); return; }
  if (e.target.id === 'nf') submitForm();
  if (e.target.id === 'sf') {
    const q = Q();
    Object.assign(q, { q: $('#sfQ').value.trim(), type: $('#sfType').value, kubun: $('#sfKubun')?.value || '', min: $('#sfMin').value.trim(), max: $('#sfMax').value.trim(), from: $('#sfFrom').value, to: $('#sfTo').value });
    render(); return;
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'nfTitle') S.titleTouched = true;
  if ($('#nf') && (e.target.id === 'nfAmount' || e.target.id === 'nfTitle' || (e.target.id === 'nfBody' && S.fixMode) || e.target.dataset.fd)) updateForm(false);
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.classList.contains('bkall')) { const ids = el.dataset.ids.split(',').map(Number); ids.forEach(id => el.checked ? S.sel.add(id) : S.sel.delete(id)); render(); return; }
  if (el.classList.contains('bk')) { const id = +el.dataset.id; if (el.checked) S.sel.add(id); else S.sel.delete(id); render(); return; }
  if (el.classList?.contains('slotfile') && el.files && el.files[0]) {
    const nm = el.dataset.slot, other = S.pick.filter(f => f.slot !== nm);
    const got = await acceptFiles([el.files[0]], other.length + (S.edit ? filesOf(S.edit).length : 0)); el.value = '';
    if (got[0]) { got[0].slot = nm; S.pick = other.concat(got); }
    renderPick(); return;
  }
  if (el.id === 'nfFiles') { S.pick.push(...await acceptFiles([...el.files], S.pick.length + (S.edit ? filesOf(S.edit).length : 0))); el.value = ''; renderPick(); return; }
  if (el.id === 'dfFiles') {
    const rid = +el.dataset.id; const files = await acceptFiles([...el.files], filesOf(rid).length); el.value = '';
    if (!files.length || S.busy) return;
    S.busy = true; toast('書類を付けています…');
    try {
      const { done, fails } = await uploadFiles(rid, files);
      await loadAll();
      toast(fails.length ? fails[0] : `添付書類を${done}つ付けました`);
    } finally { S.busy = false; render(); }
    return;
  }
  if ($('#nf') && (e.target.id === 'nfProxy' || e.target.dataset.fd)) updateForm(false);
  if (el.id === 'tmDept') { S.teamDept = +el.value; S.teamWho = null; S.planEdit = null; S.planImport = null; render(); }
  if (el.id === 'planSel') { const { sid, day } = el.dataset; S.planEdit = null; await rpc('set_plans', { p_rows: [{ staff: sid, day, code: el.value }] }, `${P(sid).name}さんの${md(day)}の予定を${el.value || '「なし」'}にしました`); render(); return; }
  if (el.id === 'orgOn') { S.orgOn = el.value; return; }
  if (el.id === 'sbFile' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; await sbFile(f); return; }
  if (el.id === 'rbFile' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; await rbFile(f); return; }
  if (el.id === 'omFile' && el.files && el.files[0]) { const f = el.files[0]; el.value = ''; await omFile(f); return; }
  if (el.id === 'planCsv' && el.files && el.files[0]) {
    const f = el.files[0]; el.value = '';
    if (f.size > 2e6) { toast('ファイルが大きすぎます（2MBまで）'); return; }
    const buf = await f.arrayBuffer();
    const people = S.staff.filter(x => teamDepts().some(dd => dd.id === x.dept_id));
    let r;
    if (/\.xlsx$/i.test(f.name)) { try { r = parsePlanRows(await readXlsxRows(buf), curMonth(), people); } catch (err) { toast(err.message || 'Excel を読めませんでした'); return; } }
    else {
      let text = new TextDecoder('utf-8').decode(buf);
      if (text.includes('\ufffd')) { try { text = new TextDecoder('shift_jis').decode(buf); } catch (_) {} }   // Excel の CSV は Shift_JIS のことが多い
      r = parsePlanCsv(text, curMonth(), people);
    }
    S.planImport = { name: f.name, ...r }; render(); return;
  }
});

// ほかの人が印を押したときなどに備えて、ときどき読み直す（入力の途中は画面を描き直さない）
// 「訂正のお願い」の欄の開け閉めを、描き直しても保つ
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('fixreq')) S.fixReqOpen = e.target.open ? +e.target.dataset.id : null; }, true);
setInterval(async () => {
  if (!S.me || S.busy || document.hidden || drag) return;
  try {
    await loadAll();
    const typing = $('#nf') || $('#adm') || (document.activeElement && ['TEXTAREA', 'INPUT', 'SELECT'].includes(document.activeElement.tagName));
    if (typing) renderBell(); else render();
  } catch (_) { /* つながらないときは次の回に */ }
}, 30000);

// ---------------------------------------------------------------- 人事・手続き
//  有給の年5日と自動付与・休みの希望・打刻の場所（病院の場所）・
//  入職と退職の手続き・雇用契約の電子サイン・資格と免許・職員アンケート・ストレスチェック・
//  理事への報告の数字のまとめ・添付書類の中身の確かめと「のぞく」
// どれも仮の値。中身はすべて架空。

Object.assign(ICON, {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  badge: '<circle cx="12" cy="9" r="5"/><path d="M8.5 13 7 21l5-3 5 3-1.5-8"/>',
  heart: '<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',
  form: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  wifi: '<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r=".8"/>',
});

const HR = { wishKind: '休み' };
const isStressDoc = () => can('stress');
const myHr = id => S.hr.find(x => x.staff_id === id);
const futureHire = id => { const h = myHr(id); return h && h.hired_on > todayYmd(); };
const surveyFor = v => v.dept_id == null || deptChain(P(S.me.id).dept_id).includes(v.dept_id) || S.posts.some(p => p.holder_id === S.me.id && deptChain(p.dept_id).includes(v.dept_id));
const surveyOpen = v => !v.closed && (!v.until_d || v.until_d >= todayYmd());
const svAnswered = v => S.svDone.some(x => x.survey_id === v.id && x.staff_id === S.me.id);
const stressRun = () => S.stressRuns.find(r => r.open_from <= todayYmd() && r.open_until >= todayYmd());
const myStress = run => run && S.stress.find(x => x.run_id === run.id && x.staff_id === S.me.id);
const daysTo = ymd => Math.round((atOf(ymd, '12:00') - atOf(todayYmd(), '12:00')) / DAY);

// ---------------------------------------------------------------- メニュー
function hrNav(b) {
  const pend = can('hr') ? S.procs.filter(p => p.status !== 'done').length : 0;   // 本人には見せない（12/16）。やることは総務の入力と確かめ
  const sign = S.contracts.filter(c => c.staff_id === S.me.id && c.status === 'sent').length;
  const lic = S.lics.filter(l => l.staff_id === S.me.id && l.expires_on && daysTo(l.expires_on) <= 30).length;
  const sv = S.surveys.filter(v => surveyOpen(v) && surveyFor(v) && !svAnswered(v)).length;
  const run = stressRun();
  const st = run && !myStress(run) && !futureHire(S.me.id) ? 1 : 0;
  const bd = (n, t) => n ? `<span class="badge warn" title="${t}">${n}</span>` : '';
  return `<div class="ngroup">人事・手続き</div>
    ${hrNavOn() ? b('hr', '入職・退職の手続き', 'user', bd(pend, 'やること')) : ''}
    ${S.contracts.some(c => c.staff_id === S.me.id) || can('hr') ? b('contracts', '雇用契約', 'pen', bd(sign, '同意を待っている契約')) : ''}
    ${nmNav(b, false)}
    ${b('lics', '資格・免許', 'badge', bd(lic, '期限が近い'))}
    ${b('survey', '職員アンケート', 'form', bd(sv, 'まだ答えていない'))}
    ${S.stressRuns.length ? b('stress', 'ストレスチェック', 'heart', bd(st, 'まだ受けていない')) : ''}`;
}

// 上の帯の「読んでほしい」「期限が近い」に足すもの
window.EXTRA_READ = [() => {
  if (!S.hrReady) return [];
  const out = [];
  S.contracts.filter(c => c.staff_id === S.me.id && c.status === 'sent').forEach(c => out.push({ inDue: 1, ic: 'pen', kind: '契約', title: c.title, attr: `data-a="goLink" data-link="contract:${c.id}"`, sub: '読んで、同意するときは名前を入れる' }));
  if (can('hr')) S.procs.filter(p => p.status === 'input').forEach(p => out.push({ inDue: 1, ic: 'user', kind: p.kind + 'の手続き', title: `${P(p.staff_id).name}さんの${p.kind}の手続き（${md(p.due_d)}）`, attr: `data-a="goLink" data-link="hr:${p.id}"`, sub: p.back_note ? '直すことがあります。入力して出す' : '情報を入力して出す' }));
  if (can('hr')) S.procs.filter(p => p.status === 'check').forEach(p => out.push({ ic: 'user', kind: p.kind + 'の手続き', title: `${P(p.staff_id).name}さんの${p.kind}の手続き`, attr: `data-a="goLink" data-link="hr:${p.id}"`, sub: '入力が出されました。確かめる' }));
  S.surveys.filter(v => surveyOpen(v) && surveyFor(v) && !svAnswered(v)).forEach(v => out.push({ inDue: 1, ic: 'form', kind: 'アンケート', title: v.title, attr: `data-a="goLink" data-link="survey:${v.id}"`, sub: v.until_d ? `${md(v.until_d)}まで・名前は残りません` : '名前は残りません' }));
  const run = stressRun();
  if (run && !myStress(run) && !futureHire(S.me.id)) out.push({ inDue: 1, ic: 'heart', kind: 'ストレスチェック', title: run.title, attr: `data-a="goLink" data-link="stress:${run.id}"`, sub: `${md(run.open_until)}まで・結果は本人と実施者だけ` });
  if (S.dormReady && can('dorm')) S.dIns.filter(i => i.status === 'active' && dormState(i) === 'cancel').forEach(i => out.push({ ic: 'home', kind: '寮の火災保険', title: `${P(i.staff_id).name}さんの火災保険の解約`, attr: `data-a="goLink" data-link="dorm:${i.id}"`, sub: `${esc(dRoomName(i.room_id))}・${dCancelWhy(i)}。解約したら「解約した」を押す` }));
  return out;
}];
window.EXTRA_DUE = [() => {
  if (!S.hrReady) return [];
  const out = [];
  S.lics.filter(l => l.staff_id === S.me.id && l.expires_on && daysTo(l.expires_on) <= 30).forEach(l => out.push({ ic: 'badge', kind: '資格・免許', title: l.name, attr: `data-a="goLink" data-link="license:${l.id}"`, left: daysTo(l.expires_on), sub: `期限 ${md(l.expires_on)}` }));
  const wm = openWishMonth();
  if (wm && daysTo(wm.deadline) <= 3 && P(S.me.id).dept && /病棟/.test(P(S.me.id).dept) && !S.wishes.some(w => w.staff_id === S.me.id && w.day.startsWith(wm.ym)))
    out.push({ ic: 'cal', kind: '休みの希望', title: `${monthLabel(wm.ym)}の休みの希望`, attr: 'data-a="goLink" data-link="leave"', left: daysTo(wm.deadline), sub: `締め切り ${md(wm.deadline)}` });
  S.surveys.filter(v => surveyOpen(v) && surveyFor(v) && !svAnswered(v) && v.until_d && daysTo(v.until_d) <= 3).forEach(v => out.push({ ic: 'form', kind: 'アンケート', title: v.title, attr: `data-a="goLink" data-link="survey:${v.id}"`, left: daysTo(v.until_d), sub: `締め切り ${md(v.until_d)}` }));
  if (S.dormReady && can('dorm')) S.dIns.filter(i => i.status === 'active' && ['soon', 'expired'].includes(dormState(i)) && daysTo(i.to_d) >= -60).forEach(i => out.push({ ic: 'home', kind: '寮の火災保険', title: `${P(i.staff_id).name}さん（${dRoomName(i.room_id)}）`, attr: `data-a="goLink" data-link="dorm:${i.id}"`, left: daysTo(i.to_d), sub: `${esc(i.company)}・${md(i.to_d)}まで` }));
  return out;
}];

// ---------------------------------------------------------------- 打刻の場所
const geoPref = () => { try { return localStorage.getItem('ringi_geo') === '1'; } catch (_) { return false; } };
function getPlace() {
  return new Promise(res => {
    if (!navigator.geolocation) { toast('この端末では場所が分かりません。場所なしで打刻します'); res(null); return; }
    navigator.geolocation.getCurrentPosition(p => res({ p_lat: +p.coords.latitude.toFixed(6), p_lng: +p.coords.longitude.toFixed(6), p_acc: Math.round(p.coords.accuracy || 0) }),
      () => { toast('場所を使えませんでした（場所の使用を許可していない など）。場所なしで打刻します'); res(null); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 });
  });
}
function placeTags(w) {
  const t = [];
  const one = (pl, io) => pl ? `<span class="lbl ${/^院外/.test(pl) ? 'wait' : 'line'} sm" title="${io}の場所">${icon('pin')}${io} ${esc(pl.replace(/（.*$/, '').replace(/^院外/, '院外'))}${/^院外/.test(pl) ? esc(pl.replace(/^院外/, '')) : ''}</span>` : '';
  if (w.in_place) t.push(one(w.in_place, '出勤'));
  if (w.out_place && w.out_place !== w.in_place) t.push(one(w.out_place, '退勤'));
  return t;
}

// ---------------------------------------------------------------- 休みの希望
const WISH_KINDS = [['休み', '休'], ['午前休み', '前'], ['午後休み', '後'], ['日勤だけ', '日'], ['夜勤できない', '夜×']];
const wishShort = k => (WISH_KINDS.find(x => x[0] === k) || [k, k])[1];
const openWishMonth = () => S.wishMonths.filter(w => !w.closed && w.deadline >= todayYmd()).sort((a, b) => a.ym.localeCompare(b.ym))[0];
function wishPanel() {
  const wm = HR.wishYm ? S.wishMonths.find(w => w.ym === HR.wishYm) : openWishMonth();
  const all = S.wishMonths.slice().sort((a, b) => a.ym.localeCompare(b.ym));
  if (!wm) return all.length ? '' : '';
  const open = !wm.closed && wm.deadline >= todayYmd();
  const mine = S.wishes.filter(w => w.staff_id === S.me.id && w.day.startsWith(wm.ym));
  const offN = mine.filter(w => w.kind === '休み').length;
  const days = monthDays(wm.ym);
  const first = new Date(`${days[0]}T12:00:00+09:00`).getDay();
  const cells = [...Array(first).fill('<div class="wc pad"></div>'), ...days.map(d => {
    const w = mine.find(x => x.day === d); const wd = new Date(`${d}T12:00:00+09:00`).getDay();
    return `<button type="button" class="wc ${w ? 'on k' + WISH_KINDS.findIndex(x => x[0] === w.kind) : ''} ${wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''}" data-a="hWish" data-day="${d}" ${open ? '' : 'disabled'} aria-label="${md(d)} ${w ? w.kind : '希望なし'}"><span class="wd num">${+d.slice(8)}</span>${w ? `<span class="wk">${esc(wishShort(w.kind))}</span>` : ''}</button>`; })];
  return `<section class="panel wish" id="wishPanel"><div class="ph2"><h2>休みの希望（${monthLabel(wm.ym)}）</h2>
    ${all.length > 1 ? `<div class="row">${all.map(x => `<button type="button" class="btn sm ${x.ym === wm.ym ? 'tq' : 'text'}" data-a="hWishYm" ${x.ym === wm.ym ? 'aria-pressed="true"' : ''} data-ym="${esc(x.ym)}">${monthLabel(x.ym)}</button>`).join('')}</div>` : ''}</div>
    <p class="sub" style="margin:4px 0 10px">${open ? `<b>${md(wm.deadline)}まで</b>に出してください（あと${daysTo(wm.deadline)}日）。種類を選んでから、日にちを押します。もう一度押すと消えます。「休み」は月に${wm.max_off}日まで（仮）。` : `締め切りました（${md(wm.deadline)}）。変えたいときは所属長に相談してください。`}</p>
    ${open ? `<div class="wkinds" role="radiogroup" aria-label="希望の種類">${WISH_KINDS.map(([k, s], i) => `<button type="button" class="wkb k${i} ${HR.wishKind === k ? 'sel' : ''}" role="radio" aria-checked="${HR.wishKind === k}" data-a="hWishKind" data-k="${k}"><span>${s}</span>${k}</button>`).join('')}</div>` : ''}
    <div class="wcal">${WEEK.map((w, i) => `<div class="wh ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}">${w}</div>`).join('')}${cells.join('')}</div>
    <p class="small muted" style="margin:10px 0 0">いま：「休み」${offN}日／${wm.max_off}日・ほかの希望 ${mine.length - offN}日。希望は勤務表を作る人（所属長）が見ます。必ず通るものではありません。</p>
  </section>`;
}
function teamWishPanel() {
  const wm = HR.wishYm ? S.wishMonths.find(w => w.ym === HR.wishYm) : (openWishMonth() || S.wishMonths.slice().sort((a, b) => b.ym.localeCompare(a.ym))[0]);
  if (!wm) return '';
  const people = S.staff.filter(s => s.dept_id === S.teamDept);
  const days = monthDays(wm.ym);
  const ws = S.wishes.filter(w => w.day.startsWith(wm.ym));
  const cnt = d => ws.filter(w => w.day === d && w.kind === '休み' && people.some(p => p.id === w.staff_id)).length;
  return `<section class="panel flush wishteam"><div class="panel-h"><h2>休みの希望（${monthLabel(wm.ym)}・締め切り ${md(wm.deadline)}）</h2>
    <div class="row"><button class="btn sm" type="button" data-a="hWishCsv">${icon('down')}勤務表のソフト用に書き出す（CSV）</button>${isAdmin() || S.me.is_boss ? `<button class="btn sm" type="button" data-a="hWishClose" data-ym="${esc(wm.ym)}" ${wm.closed ? 'disabled' : ''}>${wm.closed ? '締め切りました' : '締め切る'}</button>` : ''}</div></div>
    <div class="wgrid"><table><thead><tr><th>職員</th>${days.map(d => { const wd = new Date(`${d}T12:00:00+09:00`).getDay(); return `<th class="${wd === 0 ? 'sun' : wd === 6 ? 'sat' : ''}">${+d.slice(8)}<small>${WEEK[wd]}</small></th>`; }).join('')}<th>休</th></tr></thead>
    <tbody>${people.map(p => `<tr><th>${esc(p.name)}</th>${days.map(d => { const w = ws.find(x => x.staff_id === p.id && x.day === d); return `<td class="${w ? 'k' + WISH_KINDS.findIndex(x => x[0] === w.kind) : ''}" title="${w ? esc(w.kind + (w.note ? '：' + w.note : '')) : ''}">${w ? esc(wishShort(w.kind)) : ''}</td>`; }).join('')}<td class="num">${ws.filter(w => w.staff_id === p.id && w.kind === '休み').length}</td></tr>`).join('')}
      <tr class="sum"><th>「休み」の人数</th>${days.map(d => `<td class="num ${cnt(d) >= 3 ? 'many' : ''}">${cnt(d) || ''}</td>`).join('')}<td></td></tr></tbody></table></div>
    <p class="small muted pfoot">同じ日に「休み」の希望が3人以上の日に色を付けています（仮）。CSV は、外部の勤務表のソフトに取り込める形（氏名・職員番号・日・希望）です。</p></section>`;
}
function wishCsv() {
  const wm = HR.wishYm ? S.wishMonths.find(w => w.ym === HR.wishYm) : (openWishMonth() || S.wishMonths[0]);
  if (!wm) return;
  const people = S.staff.filter(s => s.dept_id === S.teamDept);
  const lines = S.wishes.filter(w => w.day.startsWith(wm.ym) && people.some(p => p.id === w.staff_id)).sort((a, b) => a.day.localeCompare(b.day))
    .map(w => [P(w.staff_id).name, P(w.staff_id).staff_no || '', w.day, w.kind, (w.note || '').replace(/[\r\n,]/g, ' ')].map(csvCell).join(','));
  const blob = new Blob(['﻿' + ['氏名,職員番号,日,希望,ひとこと', ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `kibou_${wm.ym}.csv`; document.body.appendChild(a); a.click(); a.remove();
}

// ---------------------------------------------------------------- 有給：年5日の見張りと自動付与（勤怠の見張りの下に足す）
function leave5Panel() {
  if (!S.hrReady || !S.extraReady) return '';
  const ppl = watchPeople().map(p => [p, leaveStat(p.id)]).filter(([, ls]) => ls && ls.granted >= 10);
  const lim = ls => { const a = addDays(ls.g.from_d, 365); return a < ls.g.to_d ? addDays(a, -1) : ls.g.to_d; };
  const short = ppl.filter(([, ls]) => ls.taken < 5).sort((a, b) => lim(a[1]).localeCompare(lim(b[1])) || a[1].taken - b[1].taken);
  const logs = S.leaveLog.slice().sort((a, b) => b.id - a.id).slice(0, 8);
  return `<section class="panel flush"><div class="panel-h"><h2>有給の年5日（まだ5日に届いていない人）</h2><span class="sub">10日以上付いた人は、付いた日から1年のうちに5日取ることが決まっています</span></div>
    ${short.length ? `<table class="dtable"><thead><tr><th>職員</th><th>部署</th><th>取った日数</th><th>期限</th><th>あと</th></tr></thead><tbody>
      ${short.map(([p, ls]) => `<tr><td>${esc(p.name)}</td><td>${esc(p.dept)}</td><td class="num">${bar(Math.min(5, ls.taken), 0, 5)} ${dtxt(ls.taken)}/5日</td><td class="num">${md(lim(ls))}（あと${daysTo(lim(ls))}日）</td><td><span class="lbl ${daysTo(lim(ls)) <= 60 ? 'back' : 'wait'}">${dtxt(5 - ls.taken)}日</span></td></tr>`).join('')}</tbody></table>`
      : `<p class="sub pfoot">みんな5日に届いています。</p>`}
    <p class="small muted pfoot">期限まで5か月を切ると本人と所属長に知らせ、2か月を切るともう一度知らせます（仮の値）。</p></section>
  <section class="panel flush"><div class="panel-h"><h2>有給の自動付与の記録</h2><span class="sub">入職から6か月で10日、そのあとは毎年4月1日に勤続の長さに合わせて付けます（仮）</span></div>
    ${logs.length ? `<ul class="mini">${logs.map(l => `<li>${avatar(l.staff_id, 'sm')}<div class="x"><b>${esc(P(l.staff_id).name)}さんに ${dtxt(+l.granted)}日（${esc(l.note)}）</b><span class="num">${fmtAt(l.at)}・${md(l.from_d)}〜${md(l.to_d)}に使える${+l.carried ? `・繰り越し ${dtxt(+l.carried)}日` : ''}${+l.dropped ? `・消えた分 ${dtxt(+l.dropped)}日` : ''}</span></div></li>`).join('')}</ul>` : `<p class="sub pfoot">まだ自動で付けた記録はありません。</p>`}</section>`;
}
{
  const ot0 = VIEWS.ot;
  VIEWS.ot = function () { const h = ot0(); return S.flowReady && (isAdmin() || S.me.is_boss) ? h + leave5Panel() : h; };
  const team0 = VIEWS.team;
  VIEWS.team = function () { const h = team0(); return S.hrReady && S.workReady && canTeam() ? h + teamWishPanel() : h; };
}

// ---------------------------------------------------------------- 病院の場所（スマホの打刻で「院内」「院外」を出すため。全体の管理者）
// （12/16 職員カードをやめたので、前の「カードと打刻の端末」の画面から、病院の場所だけをここへ移した）
VIEWS.site = function () {
  if (!S.hrReady || !isAdmin()) return VIEWS.home();
  const site = S.sites[0];
  return `${pageHead('病院の場所', 'スマホで打刻した場所が、病院の中か外かを分けるための場所です。')}
  <section class="panel"><h2>病院の場所（スマホの打刻で「院内」「院外」を出すため）</h2>
    <p class="sub" style="margin:4px 0 10px">${site ? `いま：<b>${esc(site.name)}</b>（半径 ${site.radius_m}m）。` : ''}病院の中で「いまいる場所にする」を押すと、そこを病院の場所にします。本人が「場所も残す」にしたときだけ、打刻した場所が記録の画面に出ます（地図の位置は出しません）。</p>
    <div class="row"><label class="f"><span class="fl">半径</span><select id="siteR">${[100, 200, 300, 500, 1000].map(m => `<option value="${m}" ${site?.radius_m === m ? 'selected' : ''}>${m}m</option>`).join('')}</select></label><button class="btn" type="button" data-a="hSiteHere">${icon('pin')}いまいる場所を病院の場所にする</button></div></section>`;
};

// ---------------------------------------------------------------- 入職・退職の手続き
const HR_FIELDS = {
  '入職': [['kana', 'ふりがな'], ['addr', '住所' + tri('（架空で）')], ['tel', '電話'], ['emergency', '緊急の連絡先' + tri('（架空で）')], ['commute', '通勤のしかた']],
  '退職': [['addr_after', '退職のあとの住所' + tri('（架空で）')], ['tel_after', '退職のあとの電話'], ['last_day', '最後に出勤する日'], ['returns', '返す物の予定（社員証・鍵・制服など）']],
};
const HR_KEYS = {
  '入職': [],   // 入職は総務が入力して出したら終わり（確かめの段はない。12/16 あがさん）
  '退職': ['社員証・鍵・制服を返してもらった', '健康保険証を返してもらった', '最後の給与・有給の残りを計算した', '離職票・源泉徴収票を送った', '電子カルテなどのアカウントを止めた'],
};
const hrStepsOf = p => p.kind === '入職' ? ['input', 'done'] : ['input', 'check', 'done'];   // 入職は「総務が入力 → 終わり」（12/16）
const HRST = { input: '総務が入力', check: '総務が確かめる', done: '終わり' };   // 12/16 あがさん：入力・確かめは総務（＝「入職・退職と雇用契約」を使える人）、本人には見せない（12/16）
VIEWS.hr = function () {
  if (!S.hrReady) return VIEWS.home();
  const list = S.procs.slice().sort((a, b) => ({ input: 1, check: 0, done: 2 }[a.status] - { input: 1, check: 0, done: 2 }[b.status]) || b.id - a.id);
  const open = HR.hrOpen && list.find(p => p.id === HR.hrOpen);
  if (open) return hrDetail(open);
  const tk = procTagKinds();
  return `${pageHead('入職・退職の手続き', can('hr') ? '入職する人・退職する人の手続きを、紙を回さずに進めます。総務が情報を入力して出すと、届く部署にお知らせが届きます。入職は出したら終わりです。退職は、そのあと総務が項目ごとに確かめます。退職は「退職の届け出」が決裁されると自動で始まります。'
    : tk.length ? `${esc(P(S.me.id).dept || 'あなたの部署')}は${esc(tk.join('・'))}の手続きの届く部署です。総務が情報を入力して出した時点でお知らせが届き、中身を見られます（見るだけで、入力・確かめの印・終えるは総務がします）。` : '入職・退職の手続きは総務が進めます。')}
  ${can('hr') ? `<section class="panel"><h2>入職の手続きを始める</h2><form id="hrStart" class="row"><label class="f"><span class="fl">入職する人</span><select id="hsWho" required><option value="">選ぶ</option>${S.staff.filter(x => !S.procs.some(p => p.staff_id === x.id && p.kind === '入職' && p.status !== 'done')).map(x => `<option value="${x.id}">${esc(x.name)}（${esc(x.dept)}）</option>`).join('')}</select></label>
    <label class="f"><span class="fl">入職日</span><input id="hsDay" type="date" required></label><button class="btn primary" type="submit">${icon('send')}始める</button></form>
    ${tri('<p class="hint">お試し版では、ログインできる架空の職員から選びます。本番では、採用が決まった人のログインを作ってから始めます。</p>')}</section>` : ''}
  <section class="panel flush"><div class="panel-h"><h2>手続きの一覧</h2></div>
    ${list.length ? `<ul class="cards">${list.map(p => { const keys = HR_KEYS[p.kind]; const n = keys.filter(k => p.checks && p.checks[k]).length;
      return `<li class="click" data-a="hHrOpen" data-id="${p.id}"><div class="ct"><span class="lbl ${p.status === 'done' ? 'ok' : p.status === 'check' ? 'turn' : 'wait'}">${HRST[p.status]}</span><span class="sub">${esc(p.kind)}・${md(p.due_d)}</span></div>
        <b>${esc(P(p.staff_id).name)}さんの${esc(p.kind)}の手続き</b><span class="sub">${esc(P(p.staff_id).dept)}${keys.length ? `・総務の確かめ ${n}/${keys.length}` : ''}${p.back_note ? '・直すことあり' : ''}</span></li>`; }).join('')}</ul>` : emptyArt('手続きはありません')}</section>`;
};
function hrDetail(p) {
  const so = can('hr');
  const canEdit = so && p.status === 'input';   // 入力・直すのは総務（「入職・退職と雇用契約」を使える人）だけ。本人には見せない（12/16 あがさん）
  const keys = HR_KEYS[p.kind];
  const f = p.form || {};
  const ringi = p.ringi_id ? R(p.ringi_id) : null;
  return `<div class="crumb"><button class="btn text sm" type="button" data-a="hHrBack">${icon('back')}一覧へ戻る</button></div>
  ${pageHead(`${esc(P(p.staff_id).name)}さんの${esc(p.kind)}の手続き`, `${esc(p.kind)}日 ${md(p.due_d)}・${esc(P(p.staff_id).dept)}${ringi ? `・<button class="btn text sm" type="button" data-open="${ringi.id}">もとの退職の届け出を見る</button>` : ''}`)}
  <ol class="hrsteps">${hrStepsOf(p).map((s, i, all) => `<li class="${p.status === s ? 'on' : all.indexOf(p.status) > i ? 'done' : ''}"><i>${i + 1}</i>${HRST[s]}</li>`).join('')}</ol>
  ${p.back_note && p.status === 'input' ? `<section class="alert back"><span class="ai">${icon('undo')}</span><div class="ax"><b>直すこと</b><p>「${esc(p.back_note)}」</p></div></section>` : ''}
  <div class="${keys.length ? 'formcols' : ''}"><section class="panel"><h2>${canEdit ? '総務が入力すること' : '総務が入力したこと'}</h2>
    <form id="hrForm" data-id="${p.id}" class="form">${HR_FIELDS[p.kind].map(([k, l]) => `<label class="f wide"><span class="fl">${l}</span><input id="hf_${k}" ${k === 'last_day' ? 'type="date"' : ''} value="${esc(f[k] || '')}" ${canEdit ? '' : 'readonly'}></label>`).join('')}
      ${canEdit ? `<div class="actbar inpanel wide"><button class="btn" type="button" data-a="hHrSave" data-id="${p.id}">下書きに残す</button><span class="sp"></span><button class="btn primary" type="submit">${icon('send')}${p.kind === '入職' ? '出して終える（届く部署に知らせる）' : '出す（届く部署に知らせる）'}</button></div>` : ''}
      ${!keys.length && p.status === 'done' ? `<p class="sub wide">${fmtAt(p.done_at)} に総務が出して、終わりました。</p>` : !keys.length && !so ? '<p class="sub wide">総務が入力しているところです。</p>' : ''}
      ${tri('<p class="hint wide">※お試し版です。本物の住所などは入れないでください。</p>')}</form></section>
    ${keys.length ? `<aside class="panel"><h2>総務の確かめ（${keys.filter(k => p.checks && p.checks[k]).length}/${keys.length}）</h2>
      <ul class="hrchk">${keys.map(k => { const c = p.checks && p.checks[k]; return `<li>${so && p.status === 'check' ? `<label class="chk"><input type="checkbox" data-a="hHrChk" data-id="${p.id}" data-k="${esc(k)}" ${c ? 'checked' : ''}><span>${esc(k)}</span></label>` : `<span class="${c ? 'okm' : 'muted'}">${c ? icon('check') : '○'} ${esc(k)}</span>`}${c ? `<span class="sub">${fmtAt(c.at)} ${esc(c.by)}</span>` : ''}</li>`; }).join('')}</ul>
      ${so && p.status === 'check' ? `<label class="f"><span class="fl">直すこと</span><textarea id="hrBackNote" rows="2"></textarea></label><div class="actbar inpanel"><button class="btn" type="button" data-a="hHrReturn" data-id="${p.id}">${icon('undo')}入力に戻す</button><span class="sp"></span><button class="btn primary" type="button" data-a="hHrDone" data-id="${p.id}" ${keys.every(k => p.checks && p.checks[k]) ? '' : 'disabled'}>${icon('check')}手続きを終える</button></div>` : ''}
      ${p.status === 'done' ? `<p class="sub">${fmtAt(p.done_at)} に終わりました。</p>` : p.status === 'input' ? `<p class="sub">${so ? '情報を入力して「出す」を押すと、確かめられるようになります。' : '総務が入力しているところです。'}</p>` : ''}</aside>` : ''}</div>`;
}

// ---------------------------------------------------------------- 雇用契約（読んで、名前を打って同意）
VIEWS.contracts = function () {
  if (!S.hrReady) return VIEWS.home();
  const list = S.contracts.slice().sort((a, b) => b.id - a.id);
  const open = HR.ctOpen && list.find(c => c.id === HR.ctOpen);
  if (open) return ctDetail(open);
  const CTS = { sent: '同意を待っている', signed: '同意済み', void: '取り消し' };
  return `${pageHead('雇用契約', can('hr') ? '契約書を画面で送り、本人が読んで名前を入れて同意します。同意したときの全文・名前・日時から「しるし」を作って残すので、あとから書きかえると分かります。' : 'あなたあての契約書です。読んで、同意するときは名前を入れてください。')}
  ${can('hr') ? `<section class="panel"><h2>契約書を送る</h2><form id="ctNew" class="form">
    <label class="f"><span class="fl">送る相手</span><select id="ctWho" required><option value="">選ぶ</option>${S.staff.map(x => `<option value="${x.id}">${esc(x.name)}（${esc(x.dept)}）</option>`).join('')}</select></label>
    <label class="f"><span class="fl">契約書の名前</span><input id="ctTitle" value="雇用契約書（正職員）" required></label>
    ${[['雇用の期間', '期間の定めなし'], ['働く場所・仕事', ''], ['勤務の時間', '日勤 8:30〜17:15（勤務表による）'], ['給与', '給与規程による' + tri('（架空）')], ['休み', '4週8休・年次有給休暇']].map(([k, v], i) => `<label class="f"><span class="fl">${k}</span><input id="ctT${i}" data-k="${k}" value="${esc(v)}"></label>`).join('')}
    <div class="actbar inpanel wide"><span class="sp"></span><button class="btn primary" type="submit">${icon('send')}送る</button></div></form></section>` : ''}
  <section class="panel flush"><div class="panel-h"><h2>契約書</h2></div>
    ${list.length ? `<ul class="cards">${list.map(c => `<li class="click" data-a="hCtOpen" data-id="${c.id}"><div class="ct"><span class="lbl ${c.status === 'signed' ? 'ok' : c.status === 'sent' ? 'wait' : 'no'}">${CTS[c.status]}</span><span class="sub">送った日 ${fmtDay(c.sent_at)}</span></div><b>${esc(c.title)}</b><span class="sub">${esc(P(c.staff_id).name)}さん${c.signed_at ? `・${fmtAt(c.signed_at)} 同意` : ''}</span></li>`).join('')}</ul>` : emptyArt('契約書はありません')}</section>`;
};
function ctDetail(c) {
  const me = c.staff_id === S.me.id;
  return `<div class="crumb"><button class="btn text sm" type="button" data-a="hCtBack">${icon('back')}一覧へ戻る</button></div>
  ${pageHead(esc(c.title), `${esc(P(c.staff_id).name)}さんあて・${fmtAt(c.sent_at)} 送付`, `<button class="btn sm" type="button" data-a="hCtPrint">${icon('print')}印刷（A4）</button>`)}
  <section class="panel ctbody"><pre class="ctpre">${esc(c.body)}</pre></section>
  ${c.status === 'sent' && me ? `<section class="panel actcard"><h2>同意する</h2><form id="ctSign" data-id="${c.id}">
    <label class="chk"><input type="checkbox" id="ctAgree"><span>内容を読み、同意します</span></label>
    <label class="f"><span class="fl">名前（「${esc(S.me.name)}」と入れてください）</span><input id="ctName" autocomplete="off"></label>
    <div class="actbar inpanel"><span class="sp"></span><button class="btn primary" type="submit">${icon('pen')}名前を入れて同意する</button></div></form>
    <p class="hint">同意すると、この全文とあなたの名前・日時から「しるし」を作って残します。あとで内容を書きかえると、しるしが合わなくなるので分かります。</p></section>` : ''}
  ${c.status === 'sent' && !me && can('hr') ? `<section class="panel"><p class="sub" style="margin:0 0 10px">${esc(P(c.staff_id).name)}さんの同意を待っています。</p><div class="row"><input id="ctVoidNote" placeholder="取り消す理由"><button class="btn text danger" type="button" data-a="hCtVoid" data-id="${c.id}">取り消す</button></div></section>` : ''}
  ${c.status === 'signed' ? `<section class="panel"><h2>同意の記録</h2><table class="kvt slim"><tr><th>同意した人</th><td>${esc(c.sign_name)}</td></tr><tr><th>日時</th><td class="num">${fmtAt(c.signed_at)}</td></tr><tr><th>しるし</th><td class="num small">${esc((c.sign_hash || '').slice(0, 32))}…</td></tr></table>
    <div class="row" style="margin-top:10px"><button class="btn sm" type="button" data-a="hCtVerify" data-id="${c.id}">${icon('shield')}書きかえられていないか確かめる</button><span id="ctVer" class="sub"></span></div></section>` : ''}
  ${c.status === 'void' ? `<section class="alert no"><span class="ai">${icon('ban')}</span><div class="ax"><b>取り消されました</b>${c.void_note ? `<p>${esc(c.void_note)}</p>` : ''}</div></section>` : ''}
  <section class="printdoc pmain ctdoc" aria-hidden="true"><div class="pdtitle">${esc(c.title)}</div><pre class="ctpre">${esc(c.body)}</pre>
    ${c.status === 'signed' ? `<p>上記の内容に同意しました。<br>${fmtAt(c.signed_at)}　${esc(c.sign_name)}（画面で名前を入れて同意）<br><small>しるし：${esc(c.sign_hash)}</small></p>` : '<p>（まだ同意していません）</p>'}
    <p class="pfoot">稟議・申請${tri('（お試し版）')}から印刷${tri(' ※架空のデータです')}</p></section>`;
}

// ---------------------------------------------------------------- 資格・免許
VIEWS.lics = function () {
  if (!S.hrReady) return VIEWS.home();
  const mine = S.lics.filter(l => l.staff_id === S.me.id);
  const others = S.lics.filter(l => l.staff_id !== S.me.id);
  const st = l => !l.expires_on ? '<span class="lbl line sm">期限なし</span>' : daysTo(l.expires_on) < 0 ? `<span class="lbl back sm">${md(l.expires_on)} 切れ</span>` : daysTo(l.expires_on) <= 30 ? `<span class="lbl back sm">${md(l.expires_on)}（あと${daysTo(l.expires_on)}日）</span>` : daysTo(l.expires_on) <= 90 ? `<span class="lbl wait sm">${md(l.expires_on)}（あと${daysTo(l.expires_on)}日）</span>` : `<span class="lbl ok sm">${l.expires_on.replace(/-/g, '/')}まで</span>`;
  const ed = HR.licEdit ? S.lics.find(l => l.id === HR.licEdit) : null;
  const row = (l, who) => `<tr><td>${who ? `<b>${esc(P(l.staff_id).name)}</b>　${esc(l.name)}<span class="sub">${esc(P(l.staff_id).dept)}</span>` : `<b>${esc(l.name)}</b>`}</td><td class="num">${esc(l.number)}</td><td>${st(l)}</td>
    <td>${l.checked_at ? `<span class="okm">${icon('check')}原本確認</span>` : can('hr') ? `<button class="btn sm" type="button" data-a="hLicCheck" data-id="${l.id}">原本を確かめた</button>` : '<span class="muted">まだ</span>'}</td>
    <td>${l.staff_id === S.me.id ? `<button class="btn sm text" type="button" data-a="hLicEdit" data-id="${l.id}">直す</button>` : ''}</td></tr>`;
  return `${pageHead('資格・免許', '資格・免許と、その期限です。期限の90日前・30日前・切れたときに、本人と担当へ知らせます（仮）。所属長は部署の人の分も見られます。')}
  <section class="panel" id="licForm"><h2>${ed ? '資格・免許を直す' : '資格・免許を足す'}</h2><form id="lf2" class="form" data-id="${ed ? ed.id : ''}">
    ${can('hr') && !ed ? `<label class="f"><span class="fl">だれの</span><select id="lcWho"><option value="">自分</option>${S.staff.filter(x => x.id !== S.me.id).map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select></label>` : ''}
    <label class="f"><span class="fl">名前</span><input id="lcName" required value="${esc(ed?.name || '')}" placeholder="例：看護師免許・BLS"></label>
    <label class="f"><span class="fl">番号</span><input id="lcNo" value="${esc(ed?.number || '')}" placeholder="${tri('架空で')}"></label>
    <label class="f"><span class="fl">取った日</span><input id="lcGot" type="date" value="${ed?.got_on || ''}"></label>
    <label class="f"><span class="fl">期限<span class="opt">ないときは空</span></span><input id="lcExp" type="date" value="${ed?.expires_on || ''}"></label>
    <div class="actbar inpanel wide">${ed ? `<button class="btn" type="button" data-a="hLicCancel">やめる</button><button class="btn text danger" type="button" data-a="hLicDel" data-id="${ed.id}">消す</button>` : ''}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}${ed ? '直す' : '足す'}</button></div></form>
    <p class="hint">本人が直すと、担当の「原本を確かめた」はやり直しになります。</p></section>
  <section class="panel flush"><div class="panel-h"><h2>わたしの資格・免許</h2></div>${mine.length ? `<table class="dtable"><thead><tr><th>名前</th><th>番号</th><th>期限</th><th>原本</th><th></th></tr></thead><tbody>${mine.map(l => row(l, false)).join('')}</tbody></table>` : `<p class="sub pfoot">まだありません。</p>`}</section>
  ${others.length ? `<section class="panel flush"><div class="panel-h"><h2>${isAdmin() ? '全員' : '部署の人'}の資格・免許（期限が近い順）</h2></div><table class="dtable"><thead><tr><th>職員・名前</th><th>番号</th><th>期限</th><th>原本</th><th></th></tr></thead><tbody>${others.slice().sort((a, b) => (a.expires_on || '9999').localeCompare(b.expires_on || '9999')).map(l => row(l, true)).join('')}</tbody></table></section>` : ''}`;
};

// ---------------------------------------------------------------- 職員アンケート
VIEWS.survey = function () {
  if (!S.hrReady) return VIEWS.home();
  const list = S.surveys.slice().sort((a, b) => b.id - a.id);
  const open = HR.svOpen && list.find(v => v.id === HR.svOpen);
  if (open) return svDetail(open);
  const canMake = isAdmin() || S.me.is_boss;
  return `${pageHead('職員アンケート', '名前は残りません。だれが答えたか（答えたかどうか）と、答えの中身は結びつかない形で残します。答えた人が3人より少ないうちは、集計も見せません。', canMake ? `<button class="btn" type="button" data-a="hSvNew">${icon('new')}アンケートを作る</button>` : '')}
  ${HR.svNew ? svMakeForm() : ''}
  <section class="panel flush"><div class="panel-h"><h2>アンケート</h2></div>
    ${list.length ? `<ul class="cards">${list.map(v => `<li class="click" data-a="hSvOpen" data-id="${v.id}"><div class="ct">${surveyOpen(v) ? (svAnswered(v) ? '<span class="lbl ok">答えた</span>' : surveyFor(v) ? '<span class="lbl wait">受付中・まだ</span>' : '<span class="lbl line">受付中</span>') : '<span class="lbl no">締め切り</span>'}<span class="sub">${v.until_d ? md(v.until_d) + 'まで' : ''}</span></div><b>${esc(v.title)}</b><span class="sub">${esc(P(v.created_by).name)}さん・${v.dept_id ? esc(deptById(v.dept_id)?.name || '') + 'の人' : '全員'}あて</span></li>`).join('')}</ul>` : emptyArt('アンケートはありません')}</section>`;
};
function svMakeForm() {
  const qs = HR.svQs || (HR.svQs = [{ kind: 'scale', label: '' }]);
  const ds = isAdmin() ? [null, ...S.depts.filter(d => d.parent_id != null)] : S.depts.filter(d => myBossDepts().includes(d.id));
  return `<section class="panel"><h2>アンケートを作る</h2><form id="svMake" class="form">
    <label class="f wide"><span class="fl">アンケートの名前</span><input id="smTitle" required></label>
    <label class="f wide"><span class="fl">説明</span><input id="smBody" placeholder="例：所要時間は3分ほどです"></label>
    <label class="f"><span class="fl">あて</span><select id="smDept">${ds.map(d => `<option value="${d ? d.id : ''}">${d ? esc(d.name) + 'の人' : '全員'}</option>`).join('')}</select></label>
    <label class="f"><span class="fl">締め切り</span><input id="smUntil" type="date" min="${todayYmd()}"></label>
    <div class="f wide"><span class="fl">質問</span>${qs.map((q, i) => `<div class="smq row"><select data-a="hSmKind" data-i="${i}">${[['scale', '5段階'], ['choice', '選ぶ'], ['text', '自由に書く']].map(([k, l]) => `<option value="${k}" ${q.kind === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <input class="smL" data-i="${i}" value="${esc(q.label)}" placeholder="質問"> ${q.kind === 'choice' ? `<input class="smO" data-i="${i}" value="${esc(q.options || '')}" placeholder="選ぶもの（、で区切る）">` : ''}</div>`).join('')}
      <button class="btn sm" type="button" data-a="hSmAdd">${icon('new')}質問を足す</button></div>
    <div class="actbar inpanel wide"><button class="btn" type="button" data-a="hSvNew">やめる</button><span class="sp"></span><button class="btn primary" type="submit">${icon('send')}出す（あての人に知らせる）</button></div></form></section>`;
}
function svDetail(v) {
  const qs = v.questions || [];
  const canAns = surveyOpen(v) && surveyFor(v) && !svAnswered(v);
  const canRes = isAdmin() || v.created_by === S.me.id;
  const scale = ['そう思わない', 'あまり思わない', 'どちらでもない', 'ややそう思う', 'そう思う'];
  return `<div class="crumb"><button class="btn text sm" type="button" data-a="hSvBack">${icon('back')}一覧へ戻る</button></div>
  ${pageHead(esc(v.title), `${esc(v.body || '')}${v.until_d ? `（${md(v.until_d)}まで）` : ''}`, canRes && surveyOpen(v) ? `<button class="btn sm" type="button" data-a="hSvClose" data-id="${v.id}">締め切る</button>` : '')}
  ${canAns ? `<section class="panel"><form id="svAns" data-id="${v.id}">${qs.map((q, i) => `<fieldset class="svq"><legend>${i + 1}. ${esc(q.label)}</legend>
    ${q.kind === 'scale' ? `<div class="scale">${(q.options || scale).map((o, j) => `<label class="sopt"><input type="radio" name="q_${esc(q.k)}" value="${j + 1}"><span>${esc(o)}</span></label>`).join('')}</div>`
      : q.kind === 'choice' ? `<div class="scale">${(q.options || []).map(o => `<label class="sopt"><input type="radio" name="q_${esc(q.k)}" value="${esc(o)}"><span>${esc(o)}</span></label>`).join('')}</div>`
      : `<textarea name="q_${esc(q.k)}" rows="2"></textarea>`}</fieldset>`).join('')}
    <div class="actbar inpanel"><span class="sp"></span><button class="btn primary" type="submit">${icon('send')}答える（名前は残りません）</button></div></form></section>`
    : svAnswered(v) ? `<section class="alert info"><span class="ai">${icon('check')}</span><div class="ax"><b>このアンケートには答えました</b><p>ありがとうございました。答えの中身は、だれのものか分からない形で残っています。</p></div></section>` : ''}
  ${canRes ? `<section class="panel" id="svRes"><h2>集計</h2><div id="svResBox"><button class="btn" type="button" data-a="hSvRes" data-id="${v.id}">${icon('all')}集計を見る</button></div></section>` : ''}`;
}
function svResHtml(x, v) {
  if (x.hidden) return `<p class="sub">いま ${x.n}人が答えています（あての人 ${x.targets}人）。答えた人が3人より少ないうちは、だれの答えか分かりやすいので集計を見せません。</p>`;
  return `<p class="sub">${x.n}人が答えました（あての人 ${x.targets}人・${Math.round(x.n / Math.max(1, x.targets) * 100)}%）</p>${x.questions.map((q, i) => `<div class="svr"><b>${i + 1}. ${esc(q.label)}</b>
    ${q.kind === 'scale' ? `<p>平均 <b class="num">${q.avg ?? '—'}</b>（5がいちばん良い）</p><div class="hbars">${[1, 2, 3, 4, 5].map(k => `<div><span>${k}</span><i style="width:${(q.dist?.[k] || 0) / Math.max(1, x.n) * 100}%"></i><b class="num">${q.dist?.[k] || 0}</b></div>`).join('')}</div>`
      : q.kind === 'choice' ? `<div class="hbars">${Object.entries(q.counts || {}).map(([k, n]) => `<div><span>${esc(k)}</span><i style="width:${n / Math.max(1, x.n) * 100}%"></i><b class="num">${n}</b></div>`).join('')}</div>`
      : `<ul class="svtexts">${(q.texts || []).map(t => `<li>${esc(t)}</li>`).join('') || '<li class="muted">なし</li>'}</ul>`}</div>`).join('')}`;
}

// ---------------------------------------------------------------- ストレスチェック
const STRESS_Q = [
  '非常にたくさんの仕事をしなければならない', '時間内に仕事が処理しきれない', '一生懸命働かなければならない', '仕事の量や速さを自分で決められない',
  'ひどく疲れた', 'へとへとだ', '気がはりつめている', '不安だ', 'よく眠れない',
  '上司と気軽に話ができる', '職場の同僚と気軽に話ができる', '困ったとき、家族や友人が頼りになる'];
const STRESS_A = ['ちがう', 'ややちがう', 'まあそうだ', 'そうだ'];
const STRESS_A2 = ['まったくない', 'あまりない', 'かなりある', '非常にある'];
VIEWS.stress = function () {
  if (!S.hrReady) return VIEWS.home();
  const run = stressRun() || S.stressRuns.slice().sort((a, b) => b.id - a.id)[0];
  if (!run) return `${pageHead('ストレスチェック', '')}${emptyArt('いまは行っていません')}`;
  const me = myStress(run);
  const open = run.open_from <= todayYmd() && run.open_until >= todayYmd();
  const doc = isStressDoc();
  const all = S.stress.filter(x => x.run_id === run.id && x.staff_id !== S.me.id);
  return `${pageHead('ストレスチェック', `${esc(run.title)}（${md(run.open_from)}〜${md(run.open_until)}）。<b>結果を見られるのは、本人と実施者（${esc(sanNames(S.hrRoles.filter(r => r.role === 'stress').map(r => r.staff_id)))}）だけ</b>です。上司や人事の担当には、本人が同意しないかぎり伝わりません（仮の質問12問。本番は国の標準の調査票）。`)}
  ${me ? stressResult(me) : open && !futureHire(S.me.id) ? `<section class="panel"><form id="stForm" data-run="${run.id}">${STRESS_Q.map((q, i) => `<fieldset class="svq"><legend>${i + 1}. ${q}</legend><div class="scale four">${(i >= 4 && i <= 8 ? STRESS_A2 : i >= 9 ? ['非常にそうだ', 'かなりそうだ', '多少そうだ', 'まったくちがう'] : STRESS_A).map((o, j) => `<label class="sopt"><input type="radio" name="st_${i + 1}" value="${i >= 9 ? 4 - j : j + 1}"><span>${o}</span></label>`).join('')}</div></fieldset>`).join('')}
    <div class="actbar inpanel"><span class="sp"></span><button class="btn primary" type="submit">${icon('send')}答えて結果を見る</button></div></form></section>` : `<section class="panel"><p class="sub" style="margin:0">いまは受けられる期間ではありません。</p></section>`}
  ${doc ? `<section class="panel flush"><div class="panel-h"><h2>実施者の画面：受けた人の結果（${all.length + (me ? 1 : 0)}人）</h2><span class="sub">この一覧は実施者だけに見えています</span></div>
    <table class="dtable"><thead><tr><th>名前</th><th>仕事の負担</th><th>心と体</th><th>周りの支え</th><th>判定</th><th>面接</th></tr></thead><tbody>${all.sort((a, b) => b.high - a.high || b.score_b - a.score_b).map(x => `<tr><td>${esc(P(x.staff_id).name)}<span class="sub">${esc(P(x.staff_id).dept)}</span></td><td class="num">${x.score_a}/16</td><td class="num">${x.score_b}/20</td><td class="num">${x.score_c}/12</td><td>${x.high ? '<span class="lbl back">高ストレス</span>' : '<span class="muted">ふつう</span>'}</td><td>${x.interview_at ? `<span class="lbl turn">申し出 ${fmtDay(x.interview_at)}</span>` : ''}</td></tr>`).join('')}</tbody></table></section>` : ''}
  ${(isAdmin() || doc) ? `<section class="panel" id="stSum"><h2>受けた人数と全体のようす</h2><div id="stSumBox"><button class="btn" type="button" data-a="hStSum" data-run="${run.id}">${icon('all')}見る</button></div><p class="hint">10人より少ないまとまりの平均は出しません（だれのことか分かりやすいため）。人事の担当には一人ひとりの結果は見えません。</p></section>` : ''}`;
};
function stressResult(x) {
  return `<section class="panel stres"><h2>あなたの結果（${fmtAt(x.at)}）</h2>
    <div class="otrow">${[['仕事の負担', x.score_a, 16], ['心と体の反応', x.score_b, 20], ['周りの支えの少なさ', x.score_c, 12]].map(([l, v, m]) => `<div class="otc"><span class="sub">${l}</span><b class="num">${v}<small>/${m}</small></b>${bar(v, 0, m)}</div>`).join('')}</div>
    ${x.high ? `<div class="alert back slim"><span class="ai">${icon('heart')}</span><div class="ax"><b>「高ストレス」で、医師の面接指導を受けられます</b><p>申し出ると、実施者（医師）と人事の担当に名前だけが伝わり、面接の日を調整します。結果の中身は人事の担当には伝わりません。</p></div>${x.interview_at ? `<span class="lbl turn">申し出ました（${fmtDay(x.interview_at)}）</span>` : `<button class="btn primary" type="button" data-a="hStInt" data-run="${x.run_id}">面接指導を申し出る</button>`}</div>`
      : `<p class="sub">いまは大きなストレスの状態ではないようです。気になることがあれば、いつでも実施者に相談できます。</p>`}</section>`;
}

// ---------------------------------------------------------------- 理事への報告：数字のまとめ
const repSummary = r => { const d = (r.details || []).find(x => x.k === 'summary'); if (!d) return null; try { return JSON.parse(d.value); } catch (_) { return null; } };
function repSumHtml(x) {
  if (!x) return '';
  return `<div class="repsum"><div class="rsrow"><div><span class="sub">今月の購入（決裁済み）</span><b class="num">${yen(x.buy?.total || 0)}</b><span class="sub">${x.buy?.n || 0}件</span></div></div>
    <h3>時間外の多い部署（${esc(String(x.ym).replace('-', '年'))}月）</h3>
    <table class="dtable slim"><thead><tr><th>部署</th><th>人数</th><th>合計</th><th>いちばん多い人</th><th>45時間を超えた人</th></tr></thead><tbody>${(x.ot || []).map(o => `<tr><td>${esc(o.dept)}</td><td class="num">${o.people}人</td><td class="num">${o.total_h}時間</td><td class="num">${o.max_h}時間</td><td class="num">${o.over45 ? `<b class="neg">${o.over45}人</b>` : '0人'}</td></tr>`).join('') || '<tr><td colspan="5" class="muted">なし</td></tr>'}</tbody></table>
    <p class="small muted">${fmtAt(x.made_at)} の数字${tri('（お試し版の架空の数字です）')}</p></div>`;
}
function sumDoc(r) {
  const x = repSummary(r); if (!x) return '';
  return `<section class="printdoc psum" aria-hidden="true"><div class="pdtop"><div class="pdno">${no(r)}「${esc(r.title)}」に付けた資料</div></div><div class="pdtitle" style="letter-spacing:.2em">数字のまとめ</div>${repSumHtml(x)}
    <p class="pfoot">稟議・申請${tri('（お試し版）')}から印刷${tri(' ※架空のデータです')}</p></section>`;
}

// ---------------------------------------------------------------- 添付書類：中身の確かめと「のぞく」
// 名前の終わり（拡張子）だけでなく、中身の頭の形も見る。マクロ入りの Excel・Word と、実行できるファイルは断る。
const BAD_EXT = /\.(xlsm|xltm|xlam|xlsb|docm|dotm|pptm|ppsm|exe|bat|cmd|com|scr|msi|js|jse|vbs|vbe|wsf|ps1|jar|lnk|hta|html?|svg|zip|7z|rar)$/i;
const u8 = async (f, n) => new Uint8Array(await f.slice(0, n).arrayBuffer());
const startsWith = (b, arr) => arr.every((x, i) => b[i] === x);
const hasBytes = (b, s) => { const t = typeof s === 'string' ? [...s].map(c => c.charCodeAt(0)) : s; outer: for (let i = 0; i <= b.length - t.length; i++) { for (let j = 0; j < t.length; j++) if (b[i + j] !== t[j]) continue outer; return true; } return false; };
async function inspectFile(f, k) {
  if (BAD_EXT.test(f.name || '')) return 'マクロ入りの書類や、実行できるファイルは付けられません';
  const head = await u8(f, 16);
  if (startsWith(head, [0x4d, 0x5a])) return '実行できるファイルの中身です（名前を変えても付けられません）';
  const ext = k.ext;
  if (ext === 'pdf') {
    if (!startsWith(head, [0x25, 0x50, 0x44, 0x46])) return '名前は PDF ですが、中身が PDF ではありません';
    const all = new Uint8Array(await f.arrayBuffer());
    if (hasBytes(all, '/JavaScript') || hasBytes(all, '/Launch') || hasBytes(all, '/EmbeddedFile')) return 'プログラムやファイルが埋め込まれた PDF は付けられません';
    return null;
  }
  if (ext === 'jpg') return startsWith(head, [0xff, 0xd8, 0xff]) ? null : '名前は写真（JPEG）ですが、中身がちがいます';
  if (ext === 'png') return startsWith(head, [0x89, 0x50, 0x4e, 0x47]) ? null : '名前は写真（PNG）ですが、中身がちがいます';
  if (ext === 'webp') return startsWith(head, [0x52, 0x49, 0x46, 0x46]) && hasBytes(head, 'WEBP') ? null : '名前は写真（WebP）ですが、中身がちがいます';
  if (ext === 'heic') return hasBytes(head, 'ftyp') ? null : '名前は写真（HEIC）ですが、中身がちがいます';
  if (ext === 'xlsx' || ext === 'docx') {
    if (!startsWith(head, [0x50, 0x4b, 0x03, 0x04])) return `名前は ${ext === 'xlsx' ? 'Excel' : 'Word'} ですが、中身がちがいます`;
    let names;
    try { names = (await zipEntries(f)).map(e => e.name); } catch (_) { return '書類が壊れているようです'; }
    if (!names.includes('[Content_Types].xml')) return '書類の形が正しくありません';
    if (names.some(n => /vbaProject\.bin$/i.test(n))) return 'マクロ入りの書類は付けられません（マクロなしで保存し直してください）';
    if (ext === 'xlsx' && !names.some(n => n.startsWith('xl/'))) return '名前は Excel ですが、中身がちがいます';
    if (ext === 'docx' && !names.some(n => n.startsWith('word/'))) return '名前は Word ですが、中身がちがいます';
    return null;
  }
  if (ext === 'xls' || ext === 'doc') {
    if (!startsWith(head, [0xd0, 0xcf, 0x11, 0xe0])) return `名前は ${ext === 'xls' ? 'Excel' : 'Word'} ですが、中身がちがいます`;
    const all = new Uint8Array(await f.arrayBuffer());
    const u16 = s => [...s].flatMap(c => [c.charCodeAt(0), 0]);
    if (hasBytes(all, u16('_VBA_PROJECT')) || hasBytes(all, u16('Macros'))) return 'マクロ入りの書類は付けられません（マクロなしで保存し直してください）';
    return null;
  }
  return null;
}
// zip（xlsx・docx）の中の一覧と、1つ取り出す（ライブラリを使わずに読む）
async function zipEntries(f) {
  const buf = new Uint8Array(await f.arrayBuffer()); const dv = new DataView(buf.buffer);
  let e = buf.length - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = [];
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('zip');
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    out.push({ name: new TextDecoder().decode(buf.slice(p + 46, p + 46 + nl)), method, csize, off, buf });
    p += 46 + nl + xl + cl;
  }
  return out;
}
async function zipRead(ent) {
  const dv = new DataView(ent.buf.buffer); const p = ent.off;
  const start = p + 30 + dv.getUint16(p + 26, true) + dv.getUint16(p + 28, true);
  const data = ent.buf.slice(start, start + ent.csize);
  if (ent.method === 0) return new TextDecoder().decode(data);
  if (ent.csize > 20 * 1024 * 1024) throw new Error('big');
  const ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(ds).text();
}
async function previewHtml(blob, name) {
  const ext = (name.split('.').pop() || '').toLowerCase();
  if (/^(jpe?g|png|webp)$/.test(ext)) return `<img class="pvimg" src="${URL.createObjectURL(blob)}" alt="${esc(name)}">`;
  if (ext === 'pdf') return `<iframe class="pvpdf" src="${URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }))}" title="${esc(name)}"></iframe>`;
  if (ext === 'xlsx') {
    const ents = await zipEntries(blob); const get = n => ents.find(e => e.name === n);
    const xp = s => new DOMParser().parseFromString(s, 'application/xml');
    const ss = get('xl/sharedStrings.xml') ? [...xp(await zipRead(get('xl/sharedStrings.xml'))).getElementsByTagName('si')].map(si => [...si.getElementsByTagName('t')].map(t => t.textContent).join('')) : [];
    const sh = get('xl/worksheets/sheet1.xml'); if (!sh) return '<p class="sub">中身を読めませんでした</p>';
    const doc = xp(await zipRead(sh)); const rows = [...doc.getElementsByTagName('row')].slice(0, 60);
    const col = ref => { const m = /^([A-Z]+)/.exec(ref || ''); return m ? [...m[1]].reduce((a, c) => a * 26 + c.charCodeAt(0) - 64, 0) - 1 : 0; };
    let maxc = 0; const grid = rows.map(r => { const a = []; [...r.getElementsByTagName('c')].forEach(c => { const i = col(c.getAttribute('r')); if (i > 25) return; const v = c.getElementsByTagName('v')[0]?.textContent ?? [...c.getElementsByTagName('t')].map(t => t.textContent).join(''); a[i] = c.getAttribute('t') === 's' ? ss[+v] ?? '' : v; maxc = Math.max(maxc, i + 1); }); return a; });
    return `<div class="pvxl"><table>${grid.map(r => `<tr>${Array.from({ length: maxc }, (_, i) => `<td>${esc(r[i] ?? '')}</td>`).join('')}</tr>`).join('')}</table></div><p class="hint">1枚目のシートの、はじめの60行までを出しています（式や色は出ません）。</p>`;
  }
  if (ext === 'docx') {
    const ents = await zipEntries(blob); const d = ents.find(e => e.name === 'word/document.xml'); if (!d) return '<p class="sub">中身を読めませんでした</p>';
    const doc = new DOMParser().parseFromString(await zipRead(d), 'application/xml');
    const ps = [...doc.getElementsByTagName('w:p')].map(p => [...p.getElementsByTagName('w:t')].map(t => t.textContent).join('')).slice(0, 300);
    return `<div class="pvdoc">${ps.map(t => `<p>${esc(t) || '&nbsp;'}</p>`).join('')}</div><p class="hint">文字だけを出しています（表や図、文字の大きさは出ません）。</p>`;
  }
  return `<p class="sub">この形（${esc(ext)}）は画面の中ではのぞけません。開いて見てください。</p>`;
}
async function showPeek(blob, name, where) {
  const box = where || $('#peek'); if (!box) return;
  box.hidden = false;
  box.innerHTML = `<div class="ph2"><h3>${icon('eye')}${esc(name)}</h3><button class="btn sm" type="button" data-a="hPeekClose">閉じる</button></div><div class="pvbody">読んでいます…</div>`;
  try { box.querySelector('.pvbody').innerHTML = await previewHtml(blob, name); }
  catch (_) { box.querySelector('.pvbody').innerHTML = '<p class="sub">中身を読めませんでした。開いて見てください。</p>'; }
  box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ---------------------------------------------------------------- 押したとき
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a, d = t.dataset;
  if (!/^h[A-Z]|^goLink$/.test(a)) return;
  if (a === 'goLink') {
    const [k, id] = (d.link || '').split(':');
    const nmOther = k === 'nenmatsu' && +id && can('nenmatsu') && (S.nmD || []).some(x => x.id === +id && x.staff_id !== S.me.id);
    const v = k === 'nenmatsu' ? (nmOther ? 'nmAdmin' : 'nenmatsu') : { hr: 'hr', contract: 'contracts', license: 'lics', survey: 'survey', stress: 'stress', mail: 'mail', leave: 'work', dorm: 'dorm', wish: 'team', nikkei: 'nikkei', attclose: 'attclose', access: 'access', audit: 'audit' }[k];
    if (!v) return;
    S.notesOpen = false;
    go(v);
    if (k === 'mail') { ML.open = +id; ML.nw = null; }
    if (k === 'hr') HR.hrOpen = +id; if (k === 'contract') HR.ctOpen = +id; if (k === 'survey') HR.svOpen = +id;
    if (k === 'nenmatsu' && +id) { const nd = (S.nmD || []).find(x => x.id === +id); if (nd) NM.year = nd.year; }
    if (nmOther) { NM.open = +id; NM.filter = 'all'; }
    if (k === 'dorm') { DM.form = null; DM.hi = +id; } if (k === 'wish') S.teamDept = +id; if (k === 'attclose' && +id) { ATT.dept = +id; ATT.key = ''; }
    if (k === 'nikkei') { const x = S.nkDays.find(y => y.id === +id); if (x) { NK.tab = 'day'; NK.win = x.window_id; NK.ym = x.day.slice(0, 7); NK.sel = { win: x.window_id, day: x.day }; NK.draft = null; } }
    render();
    if (k === 'dorm') setTimeout(() => $(`#dmi${+id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
    if (k === 'wish') setTimeout(() => $('.wishteam')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    if (k === 'leave') setTimeout(() => $('#wishPanel')?.scrollIntoView({ behavior: 'smooth' }), 50);
    if (k === 'access') { AC.revOpen = true; AC.rev = null; render(); setTimeout(() => $('#acRev')?.scrollIntoView({ behavior: 'smooth' }), 50); }
    return;
  }
  if (a === 'hWishKind') { HR.wishKind = d.k; render(); return; }
  if (a === 'hWishYm') { HR.wishYm = d.ym; render(); return; }
  if (a === 'hWish') {
    if (HR.wBusy) return; HR.wBusy = true;
    const cur = S.wishes.find(w => w.staff_id === S.me.id && w.day === d.day);
    const kind = cur && cur.kind === HR.wishKind ? '' : HR.wishKind;
    try {
      const { error } = await sb.rpc('wish_set', { p_day: d.day, p_kind: kind || null });
      if (error) { toast(error.message); return; }
      S.wishes = S.wishes.filter(w => !(w.staff_id === S.me.id && w.day === d.day));
      if (kind) S.wishes.push({ id: 0, staff_id: S.me.id, day: d.day, kind, note: '' });
      const y = window.scrollY; render(); window.scrollTo(0, y);
    } finally { HR.wBusy = false; }
    return;
  }
  if (a === 'hWishCsv') { wishCsv(); return; }
  if (a === 'hWishClose') { const wm = S.wishMonths.find(w => w.ym === d.ym); await rpc('wish_month_set', { p_ym: d.ym, p_deadline: wm.deadline, p_closed: true }, '締め切りました'); return; }
  if (a === 'hSiteHere') {
    const g = await getPlace(); if (!g) return;
    await rpc('site_set', { p_lat: g.p_lat, p_lng: g.p_lng, p_radius: +($('#siteR')?.value || 300) }, '病院の場所を、いまいる場所にしました');
    return;
  }
  if (a === 'hHrOpen') { HR.hrOpen = +d.id; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'hHrBack') { HR.hrOpen = null; render(); return; }
  if (a === 'hHrSave') { await rpc('hr_save', { p_id: +d.id, p_form: hrFormVal(+d.id), p_submit: false }, '残しました'); return; }
  if (a === 'hHrChk') { await rpc('hr_check', { p_id: +d.id, p_key: d.k, p_on: t.checked }); return; }
  if (a === 'hHrReturn') { await rpc('hr_back', { p_id: +d.id, p_note: $('#hrBackNote')?.value || '' }, '入力に戻しました'); return; }
  if (a === 'hHrDone') { await rpc('hr_done', { p_id: +d.id }, '手続きを終えました'); return; }
  if (a === 'hCtOpen') { HR.ctOpen = +d.id; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'hCtBack') { HR.ctOpen = null; render(); return; }
  if (a === 'hCtPrint') { doPrint(); return; }
  if (a === 'hCtVoid') { await rpc('contract_void', { p_id: +d.id, p_note: $('#ctVoidNote')?.value || '' }, '取り消しました'); return; }
  if (a === 'hCtVerify') { const { data, error } = await sb.rpc('contract_verify', { p_id: +d.id }); const el = $('#ctVer'); if (el) el.innerHTML = error ? esc(error.message) : data ? `<span class="okm">${icon('check')}書きかえられていません（しるしが合っています）</span>` : '<b class="neg">しるしが合いません。書きかえられた可能性があります</b>'; return; }
  if (a === 'hLicEdit') { HR.licEdit = +d.id; render(); setTimeout(() => $('#licForm')?.scrollIntoView({ behavior: 'smooth' }), 30); return; }
  if (a === 'hLicCancel') { HR.licEdit = null; render(); return; }
  if (a === 'hLicDel') { const ok = await rpc('license_delete', { p_id: +d.id }, '消しました'); if (ok) { HR.licEdit = null; render(); } return; }
  if (a === 'hLicCheck') { await rpc('license_check', { p_id: +d.id }, '原本を確かめた印を付けました'); return; }
  if (a === 'hSvNew') { HR.svNew = !HR.svNew; HR.svQs = null; render(); return; }
  if (a === 'hSmAdd') { svQsRead(); HR.svQs.push({ kind: 'scale', label: '' }); render(); return; }
  if (a === 'hSvOpen') { HR.svOpen = +d.id; render(); window.scrollTo({ top: 0 }); return; }
  if (a === 'hSvBack') { HR.svOpen = null; render(); return; }
  if (a === 'hSvClose') { await rpc('survey_close', { p_id: +d.id }, '締め切りました'); return; }
  if (a === 'hSvRes') { const { data, error } = await sb.rpc('survey_result', { p_id: +d.id }); const box = $('#svResBox'); if (box) box.innerHTML = error ? `<p class="sub">${esc(error.message)}</p>` : svResHtml(data); return; }
  if (a === 'hStInt') { await rpc('stress_interview', { p_run: +d.run }, '申し出ました。面接の日は実施者から連絡があります'); return; }
  if (a === 'hStSum') { const { data, error } = await sb.rpc('stress_summary', { p_run: +d.run }); const box = $('#stSumBox'); if (box) box.innerHTML = error ? `<p class="sub">${esc(error.message)}</p>` : `<p><b class="num">${data.n}</b>人／${data.total}人が受けました（${Math.round(data.n / Math.max(1, data.total) * 100)}%）</p>${data.group ? `<p class="sub">全体の平均：仕事の負担 ${data.group.a}・心と体 ${data.group.b}・周りの支えの少なさ ${data.group.c}</p>` : '<p class="sub">10人より少ないので、平均は出しません。</p>'}${(data.depts || []).length ? `<ul>${data.depts.map(x => `<li>${esc(x.dept)}（${x.n}人）：${x.a}・${x.b}・${x.c}</li>`).join('')}</ul>` : ''}`; return; }
  if (a === 'hPeek') {
    const f = S.files.find(x => x.id === +d.f); if (!f) return;
    const { data, error } = await sb.storage.from(BUCKET).download(f.path);
    if (error || !data) { toast('書類を読めませんでした。見られるのは申請した人・回る先の人・見られる部署の人だけです'); return; }
    showPeek(data, f.name); return;
  }
  if (a === 'hPeekPick') { const f = S.pick[+d.i]; if (f) showPeek(f, f.name, $('#peekPick')); return; }
  if (a === 'hPeekClose') { const b = t.closest('.peek'); if (b) { b.hidden = true; b.innerHTML = ''; } return; }
});
function hrFormVal(id) {
  const p = S.procs.find(x => x.id === id); const f = { ...(p?.form || {}) };
  HR_FIELDS[p.kind].forEach(([k]) => { const v = $(`#hf_${k}`)?.value; if (v != null) f[k] = v.trim(); });
  return f;
}
function svQsRead() {
  (HR.svQs || []).forEach((q, i) => { const l = document.querySelector(`.smL[data-i="${i}"]`); const o = document.querySelector(`.smO[data-i="${i}"]`); if (l) q.label = l.value; if (o) q.options = o.value; });
}
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'pcGeo') { try { localStorage.setItem('ringi_geo', el.checked ? '1' : '0'); } catch (_) {} return; }
  if (el.id === 'attDept') { ATT.dept = +el.value; ATT.data = null; ATT.key = ''; render(); return; }
  if (el.name === 'payEnc') { PAYX.enc = el.value; return; }
  if (el.dataset?.a === 'hSmKind') { svQsRead(); HR.svQs[+el.dataset.i].kind = el.value; render(); return; }
  if (el.id === 'nfSum') {
    if (!el.checked) { S.repNums = null; $('#nfSumBox').innerHTML = ''; return; }
    $('#nfSumBox').innerHTML = '<p class="sub">数字を集めています…</p>';
    const { data, error } = await sb.rpc('report_numbers');
    if (error) { el.checked = false; $('#nfSumBox').innerHTML = `<p class="sub">${esc(error.message)}</p>`; return; }
    S.repNums = data; $('#nfSumBox').innerHTML = repSumHtml(data);
  }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  const stop = () => e.preventDefault();
  if (f.id === 'hrStart') { stop(); await rpc('hr_start', { p_staff: $('#hsWho').value, p_kind: '入職', p_due: $('#hsDay').value }, '手続きを始めました。情報を入力してください'); return; }
  if (f.id === 'hrForm') { stop(); await rpc('hr_save', { p_id: +f.dataset.id, p_form: hrFormVal(+f.dataset.id), p_submit: true }, (S.procs.find(p => p.id === +f.dataset.id) || {}).kind === '入職' ? '出しました。入職の手続きは終わりです（届く部署に知らせました）' : '出しました。届く部署に知らせました'); return; }
  if (f.id === 'ctNew') { stop(); const terms = [...f.querySelectorAll('input[data-k]')].filter(i => i.value.trim()).map(i => ({ k: i.dataset.k, v: i.value.trim() }));
    await rpc('contract_send', { p_staff: $('#ctWho').value, p_title: $('#ctTitle').value, p_terms: terms }, '契約書を送りました'); return; }
  if (f.id === 'ctSign') { stop(); await rpc('contract_sign', { p_id: +f.dataset.id, p_name: $('#ctName').value, p_agree: $('#ctAgree').checked }, '同意しました。担当に知らせました'); return; }
  if (f.id === 'lf2') { stop(); const id = f.dataset.id ? +f.dataset.id : null;
    const ok = await rpc('license_save', { p_id: id, p_staff: $('#lcWho')?.value || null, p_name: $('#lcName').value, p_number: $('#lcNo').value, p_got: $('#lcGot').value || null, p_expires: $('#lcExp').value || null, p_note: '' }, id ? '直しました' : '足しました');
    if (ok) { HR.licEdit = null; render(); } return; }
  if (f.id === 'svMake') { stop(); svQsRead();
    const qs = HR.svQs.filter(q => q.label.trim()).map((q, i) => ({ k: 'q' + (i + 1), kind: q.kind, label: q.label.trim(), ...(q.kind === 'choice' ? { options: String(q.options || '').split(/[、,]/).map(s => s.trim()).filter(Boolean) } : {}) }));
    const ok = await rpc('survey_create', { p_title: $('#smTitle').value, p_body: $('#smBody').value, p_questions: qs, p_dept: $('#smDept').value ? +$('#smDept').value : null, p_until: $('#smUntil').value || null }, 'アンケートを出しました');
    if (ok) { HR.svNew = false; HR.svQs = null; render(); } return; }
  if (f.id === 'svAns') { stop(); const v = S.surveys.find(x => x.id === +f.dataset.id); const ans = {};
    (v.questions || []).forEach(q => { const el = q.kind === 'text' ? f.querySelector(`[name="q_${q.k}"]`) : f.querySelector(`[name="q_${q.k}"]:checked`); if (el && el.value.trim()) ans[q.k] = el.value.trim(); });
    if (!Object.keys(ans).length) { toast('1つ以上答えてください'); return; }
    await rpc('survey_answer', { p_id: v.id, p_answers: ans }, '答えました。ありがとうございました'); return; }
  if (f.id === 'stForm') { stop(); const ans = {};
    for (let i = 1; i <= 12; i++) { const el = f.querySelector(`[name="st_${i}"]:checked`); if (!el) { toast(`${i}番目の質問に答えてください`); f.querySelector(`[name="st_${i}"]`)?.focus(); return; } ans['q' + i] = +el.value; }
    await rpc('stress_answer', { p_run: +f.dataset.run, p_answers: ans }, '答えました。結果を見てください'); return; }
});

// ---------------------------------------------------------------- 職員寮の火災保険（見る・直すのは「寮の火災保険」を使える人だけ）
const DORM_BUCKET = 'dorm-files';
const DM = {};
const DST = { ok: ['ok', '有効'], soon: ['wait', 'まもなく切れる'], expired: ['back', '切れている'], cancel: ['back', '解約が要る'], cancelled: ['line', '解約済み'] };
const dRoom = id => S.dRooms.find(r => r.id === id);
const dDorm = id => S.dorms.find(d => d.id === id);
const dRoomName = id => { const r = dRoom(id); return r ? `${dDorm(r.dorm_id)?.name || ''} ${r.name}` : '部屋なし'; };
// いま住んでいる（退寮の日が決まっていても、その日までは住んでいる）・これから入る
const dStayOf = roomId => S.dStays.filter(s => s.room_id === roomId && (!s.to_d || s.to_d >= todayYmd())).sort((a, b) => a.from_d.localeCompare(b.from_d))[0];
const dLeft = id => myHr(id)?.left_on;
function dormState(i) {
  if (i.status === 'cancelled') return 'cancelled';
  if (i.to_d < todayYmd()) return 'expired';
  if (!S.dStays.some(s => s.room_id === i.room_id && s.staff_id === i.staff_id && !s.to_d) || dLeft(i.staff_id)) return 'cancel';
  if (daysTo(i.to_d) <= 30) return 'soon';
  return 'ok';
}
function dCancelWhy(i) {
  const l = dLeft(i.staff_id); if (l) return `退職 ${md(l)}`;
  const s = S.dStays.filter(x => x.room_id === i.room_id && x.staff_id === i.staff_id && x.to_d).sort((a, b) => b.to_d.localeCompare(a.to_d))[0];
  return s ? `退寮 ${md(s.to_d)}` : '住んでいない';
}
// 証券の写しを出していない人（住んでいる人で、保険の登録がない・写しがない）
function dormMiss() {
  if (!S.dormReady || !can('dorm')) return [];
  // 退職が決まった人は、解約のほうを知らせるので入れない
  return S.dStays.filter(s => !s.to_d && !dLeft(s.staff_id)).map(s => {
    const ins = S.dIns.find(i => i.status === 'active' && i.staff_id === s.staff_id && i.room_id === s.room_id);
    if (ins && ins.file_path) return null;
    return { stay: s, ins, why: ins ? '証券の写しがまだ' : '火災保険の登録がまだ' };
  }).filter(Boolean);
}
const dormAlertN = () => S.dIns.filter(i => i.status === 'active' && ['cancel', 'soon', 'expired'].includes(dormState(i))).length;

VIEWS.dorm = function () {
  if (!S.dormReady || !can('dorm')) return VIEWS.home();
  const act = S.dIns.filter(i => i.status === 'active');
  const n = k => act.filter(i => dormState(i) === k).length;
  const miss = dormMiss();
  const lbl = i => { const s = dormState(i); const [c, l] = DST[s];
    const x = s === 'soon' ? `${l}（あと${daysTo(i.to_d)}日）` : s === 'cancel' ? `${l}（${dCancelWhy(i)}）` : s === 'cancelled' && i.cancelled_on ? `${l}（${md(i.cancelled_on)}）` : l;
    return `<span class="lbl ${c} sm">${x}</span>`; };
  const fileCell = i => i.file_path ? `<button class="btn sm text" type="button" data-a="hDmOpen" data-id="${i.id}">${icon('file')}開く</button><button class="btn sm text" type="button" data-a="hDmPeek" data-id="${i.id}">${icon('eye')}のぞく</button>`
    : i.status === 'active' ? '<span class="lbl back sm">未提出</span>' : '<span class="muted">なし</span>';
  const acts = i => i.status !== 'active' ? '' : `<button class="btn sm" type="button" data-a="hDmEdit" data-id="${i.id}">直す</button>
    ${['soon', 'expired'].includes(dormState(i)) ? `<button class="btn sm" type="button" data-a="hDmRenew" data-id="${i.id}">更新した</button>` : ''}
    <button class="btn sm ${dormState(i) === 'cancel' ? 'danger' : 'text'}" type="button" data-a="hDmCancel" data-id="${i.id}">解約した</button>`;
  const insCells = i => `<td class="c-ins"><b>${esc(i.company)}</b><span class="sub num">${esc(i.policy_no)}</span></td>
    <td class="c-per num">${i.from_d.replace(/-/g, '/')}〜<br>${i.to_d.replace(/-/g, '/')}${i.premium != null ? `<span class="sub">保険料 ${yen(i.premium)}</span>` : ''}</td>
    <td class="c-st">${lbl(i)}</td><td class="c-file">${fileCell(i)}</td><td class="c-act">${acts(i)}</td>`;
  const personCell = (s, i) => {
    if (s) return `<b>${esc(P(s.staff_id).name)}</b><span class="sub">${esc(P(s.staff_id).dept)}${s.from_d > todayYmd() ? `・${md(s.from_d)} 入寮予定` : ''}${s.to_d ? `・${md(s.to_d)} 退寮` : ''}${dLeft(s.staff_id) ? `・${md(dLeft(s.staff_id))} 退職` : ''}</span>
      ${!s.to_d ? `<button class="btn sm text" type="button" data-a="hDmOut" data-id="${s.id}">退寮を入れる</button>` : ''}`;
    if (i) return `<span class="muted">${esc(P(i.staff_id).name)}さん（住んでいない）</span>`;
    return '<span class="muted">空き部屋</span>';
  };
  const roomRows = r => {
    const s = dStayOf(r.id);
    const ins = act.filter(i => i.room_id === r.id).sort((a, b) => (a.staff_id === s?.staff_id ? 0 : 1) - (b.staff_id === s?.staff_id ? 0 : 1));
    const hi = id => DM.hi === id ? 'hi' : '';
    if (!ins.length) return `<tr><td class="c-room"><b>${esc(r.name)}</b></td><td class="c-who">${personCell(s)}</td>
      <td class="c-none" colspan="5">${s ? `<span class="lbl back sm">火災保険の登録がまだ</span><button class="btn sm" type="button" data-a="hDmNew" data-room="${r.id}" data-staff="${s.staff_id}">${icon('new')}登録する</button>` : `<button class="btn sm text" type="button" data-a="hDmIn" data-room="${r.id}">入寮を入れる</button>`}</td></tr>`;
    return ins.map((i, k) => `<tr class="${hi(i.id)}" id="dmi${i.id}"><td class="c-room">${k ? '' : `<b>${esc(r.name)}</b>`}</td><td class="c-who">${k || i.staff_id !== s?.staff_id ? personCell(null, i) : personCell(s)}</td>${insCells(i)}</tr>`).join('')
      + (!s && ins.length ? `<tr class="sub2"><td></td><td colspan="6"><button class="btn sm text" type="button" data-a="hDmIn" data-room="${r.id}">入寮を入れる</button></td></tr>` : '');
  };
  const dormPanel = d => { const rooms = S.dRooms.filter(r => r.dorm_id === d.id).sort((a, b) => a.sort - b.sort || a.id - b.id);
    return `<section class="panel flush"><div class="panel-h"><h2>${esc(d.name)}</h2><span class="sub">${esc(d.address || '')}・${rooms.length}部屋</span><span class="sp"></span><button class="btn sm text" type="button" data-a="hDmRoom" data-dorm="${d.id}">${icon('new')}部屋を足す</button></div>
      <div class="dmtab"><table><thead><tr><th>部屋</th><th>住んでいる職員</th><th>保険会社・証券番号</th><th>期間・保険料</th><th>状況</th><th>証券の写し</th><th></th></tr></thead><tbody>${rooms.map(roomRows).join('')}</tbody></table></div></section>`; };
  const past = S.dIns.filter(i => i.status === 'cancelled').sort((a, b) => (b.cancelled_on || '').localeCompare(a.cancelled_on || ''));
  return `${pageHead('寮の火災保険', '職員寮の部屋ごとに、住んでいる職員と火災保険を残します。見る・直すのは「寮の火災保険」を使える人だけです（ほかの職員・上長には見えません）。切れる30日前と、退寮・退職が決まったとき（解約が要る）に、「寮の火災保険」を使える人へ知らせます（仮）。', `<button class="btn primary" type="button" data-a="hDmNew">${icon('new')}火災保険を登録する</button>`)}
  ${summary([['ban', 'back', '解約が要る', n('cancel'), 'data-a="noop"'], ['clock', 'wait', '30日以内に切れる', n('soon'), 'data-a="noop"'], ['info', 'back', '切れている', n('expired'), 'data-a="noop"'], ['file', 'turn', '証券の写しが未提出', miss.length, 'data-a="hDmMiss"', '人']])}
  ${dmForm()}
  <div class="peek" id="dmPeek" hidden></div>
  ${miss.length ? `<section class="panel flush" id="dmMiss"><div class="panel-h"><h2>証券の写しを出していない人（${miss.length}人）</h2><span class="sub">寮に住んでいて、火災保険の登録か写し（PDF）がまだの人</span></div>
    <ul class="mini">${miss.map(m => `<li class="click" data-a="hDmNew" ${m.ins ? `data-id="${m.ins.id}"` : `data-room="${m.stay.room_id}" data-staff="${m.stay.staff_id}"`}><span class="tdi">${icon('file')}</span><div class="x"><b>${esc(P(m.stay.staff_id).name)}さん</b><span>${esc(dRoomName(m.stay.room_id))}・${m.why}${m.stay.from_d > todayYmd() ? `（${md(m.stay.from_d)} 入寮予定）` : ''}</span></div><span class="lbl back sm">未提出</span>${icon('chevr')}</li>`).join('')}</ul></section>` : ''}
  ${S.dorms.slice().sort((a, b) => a.sort - b.sort || a.id - b.id).map(dormPanel).join('')}
  <section class="panel"><h2>寮を足す</h2><form id="dmDorm" class="form"><label class="f"><span class="fl">寮の名前</span><input id="ddName" required placeholder="例：あおば寮"></label><label class="f"><span class="fl">住所<span class="opt">なくてもよい</span></span><input id="ddAddr"></label>
    <div class="actbar inpanel wide"><span class="sp"></span><button class="btn" type="submit">${icon('new')}足す</button></div></form></section>
  ${past.length ? `<section class="panel flush"><div class="panel-h"><h2>解約済みの火災保険（${past.length}件）</h2></div><div class="dmtab"><table><thead><tr><th>部屋</th><th>職員</th><th>保険会社・証券番号</th><th>期間・保険料</th><th>状況</th><th>証券の写し</th><th></th></tr></thead>
    <tbody>${past.map(i => `<tr><td class="c-room">${esc(dRoomName(i.room_id))}</td><td class="c-who">${esc(P(i.staff_id).name)}</td>${insCells(i)}</tr>`).join('')}</tbody></table></div></section>` : ''}`;
};
// 登録・直す・更新・入寮・退寮・解約・部屋を足す の入れもの（1つだけ開く）
function dmForm() {
  const f = DM.form; if (!f) return '';
  const close = `<button class="btn" type="button" data-a="hDmClose">やめる</button>`;
  const staffOpts = (sel, pred = () => true) => S.staff.filter(pred).map(s => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}（${esc(s.dept)}）</option>`).join('');
  if (f.mode === 'ins') {
    const i = f.id ? S.dIns.find(x => x.id === f.id) : null;
    const v = { room: i?.room_id || f.room, staff: i?.staff_id || f.staff || (f.room && dStayOf(f.room)?.staff_id), company: i?.company || '', no: i?.policy_no || '', from: f.from || i?.from_d || '', to: f.to || i?.to_d || '', yen: i?.premium ?? '', note: i?.note || '' };
    const rooms = S.dorms.slice().sort((a, b) => a.sort - b.sort).map(d => `<optgroup label="${esc(d.name)}">${S.dRooms.filter(r => r.dorm_id === d.id).sort((a, b) => a.sort - b.sort).map(r => `<option value="${r.id}" ${r.id === v.room ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>`).join('');
    return `<section class="panel" id="dmFormP"><h2>${f.renew ? '火災保険の更新を入れる' : i ? '火災保険を直す' : '火災保険を登録する'}</h2>
    ${f.renew ? '<p class="hint">新しい期間を入れました（前の終わりの次の日から1年・仮）。証券番号が変わったら直して、新しい証券の写しを付けてください。</p>' : ''}
    <form id="dmIns" class="form" data-id="${i ? i.id : ''}">
      <label class="f"><span class="fl">部屋</span><select id="diRoom" required><option value="">選ぶ</option>${rooms}</select></label>
      <label class="f"><span class="fl">保険に入っている職員</span><select id="diWho" required><option value="">選ぶ</option>${staffOpts(v.staff)}</select></label>
      <label class="f"><span class="fl">保険会社</span><input id="diCo" required value="${esc(v.company)}" placeholder="${tri('架空で')}"></label>
      <label class="f"><span class="fl">証券番号</span><input id="diNo" required value="${esc(v.no)}" placeholder="${tri('架空で')}"></label>
      <label class="f"><span class="fl">始まり</span><input id="diFrom" type="date" required value="${esc(v.from)}"></label>
      <label class="f"><span class="fl">終わり</span><input id="diTo" type="date" required value="${esc(v.to)}"></label>
      <label class="f"><span class="fl">保険料（円）<span class="opt">なくてもよい</span></span><input id="diYen" inputmode="numeric" value="${esc(v.yen)}"></label>
      <label class="f"><span class="fl">証券の写し（PDF）<span class="opt">${i?.file_path ? '変えるときだけ選ぶ' : '10MBまで'}</span></span><input id="diFile" type="file" accept=".pdf,application/pdf">${i?.file_path ? `<span class="sub">いま：${esc(i.file_name || '証券.pdf')}</span>` : ''}</label>
      <label class="f wide"><span class="fl">メモ<span class="opt">なくてもよい</span></span><input id="diNote" value="${esc(v.note)}"></label>
      <div class="actbar inpanel wide">${close}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}${i ? '残す' : '登録する'}</button></div></form></section>`;
  }
  if (f.mode === 'in') {
    const busy = new Set(S.dStays.filter(s => !s.to_d).map(s => s.staff_id));
    return `<section class="panel" id="dmFormP"><h2>入寮を入れる（${esc(dRoomName(f.room))}）</h2><form id="dmIn" class="form" data-room="${f.room}">
      <label class="f"><span class="fl">入る職員</span><select id="dnWho" required><option value="">選ぶ</option>${staffOpts(null, s => !busy.has(s.id))}</select></label>
      <label class="f"><span class="fl">入寮の日</span><input id="dnDay" type="date" required value="${todayYmd()}"></label>
      <div class="actbar inpanel wide">${close}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}入れる</button></div></form>
      <p class="hint">入ったら、火災保険の登録と証券の写しをお願いします（まだの間は「未提出」に出ます）。</p></section>`;
  }
  if (f.mode === 'out') {
    const s = S.dStays.find(x => x.id === f.id);
    return `<section class="panel" id="dmFormP"><h2>退寮を入れる（${esc(P(s?.staff_id).name)}さん・${esc(dRoomName(s?.room_id))}）</h2><form id="dmOut" class="form" data-id="${f.id}">
      <label class="f"><span class="fl">退寮の日</span><input id="doDay" type="date" required value="${todayYmd()}"></label>
      <div class="actbar inpanel wide">${close}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}入れる</button></div></form>
      <p class="hint">火災保険が残っていれば「解約が要る」になり、担当にお知らせが届きます。</p></section>`;
  }
  if (f.mode === 'cancel') {
    const i = S.dIns.find(x => x.id === f.id);
    return `<section class="panel" id="dmFormP"><h2>解約した（${esc(P(i?.staff_id).name)}さん・${esc(i?.company || '')}）</h2><form id="dmCan" class="form" data-id="${f.id}">
      <label class="f"><span class="fl">解約した日</span><input id="dcDay" type="date" required value="${todayYmd()}"></label>
      <div class="actbar inpanel wide">${close}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}解約したことにする</button></div></form></section>`;
  }
  if (f.mode === 'room') {
    return `<section class="panel" id="dmFormP"><h2>部屋を足す（${esc(dDorm(f.dorm)?.name || '')}）</h2><form id="dmRoom" class="form" data-dorm="${f.dorm}">
      <label class="f"><span class="fl">部屋の名前</span><input id="drName" required placeholder="例：204"></label>
      <div class="actbar inpanel wide">${close}<span class="sp"></span><button class="btn primary" type="submit">${icon('new')}足す</button></div></form></section>`;
  }
  return '';
}
const dmOpen = form => { DM.form = form; DM.hi = null; render(); setTimeout(() => $('#dmFormP')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); };
const dmFileUrl = async i => {
  if (/^sample\//.test(i.file_path)) return new URL(i.file_path, location.href).href;   // 見本の証券（架空）
  const { data, error } = await sb.storage.from(DORM_BUCKET).createSignedUrl(i.file_path, 300, { download: dlName(i.file_name) });
  return error || !data ? null : data.signedUrl;
};
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a, d = t.dataset;
  if (!/^hDm/.test(a)) return;
  if (a === 'hDmNew') { dmOpen(d.id ? { mode: 'ins', id: +d.id } : { mode: 'ins', room: d.room ? +d.room : null, staff: d.staff || null }); return; }
  if (a === 'hDmEdit') { dmOpen({ mode: 'ins', id: +d.id }); return; }
  if (a === 'hDmRenew') { const i = S.dIns.find(x => x.id === +d.id); const from = new Date(`${i.to_d}T12:00:00+09:00`); from.setDate(from.getDate() + 1);
    const f1 = ymdOf(from.getTime()); const to = new Date(from); to.setFullYear(to.getFullYear() + 1); to.setDate(to.getDate() - 1);
    dmOpen({ mode: 'ins', id: i.id, renew: true, from: f1, to: ymdOf(to.getTime()) }); return; }
  if (a === 'hDmIn') { dmOpen({ mode: 'in', room: +d.room }); return; }
  if (a === 'hDmOut') { dmOpen({ mode: 'out', id: +d.id }); return; }
  if (a === 'hDmCancel') { dmOpen({ mode: 'cancel', id: +d.id }); return; }
  if (a === 'hDmRoom') { dmOpen({ mode: 'room', dorm: +d.dorm }); return; }
  if (a === 'hDmClose') { DM.form = null; render(); return; }
  if (a === 'hDmMiss') { $('#dmMiss')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (a === 'hDmOpen') { const i = S.dIns.find(x => x.id === +d.id); if (!i) return;
    const w = blankWin(); const url = await dmFileUrl(i);
    if (!url) { w?.close(); toast('証券の写しを開けませんでした'); return; }
    if (w) w.location.href = url; else location.href = url; return; }
  if (a === 'hDmPeek') { const i = S.dIns.find(x => x.id === +d.id); if (!i) return;
    let blob = null;
    if (/^sample\//.test(i.file_path)) { const r = await fetch(i.file_path).catch(() => null); blob = r && r.ok ? await r.blob() : null; }
    else { const { data } = await sb.storage.from(DORM_BUCKET).download(i.file_path); blob = data; }
    if (!blob) { toast('証券の写しを読めませんでした'); return; }
    showPeek(blob, i.file_name || '証券.pdf', $('#dmPeek')); return; }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (!/^dm/.test(f.id)) return;
  e.preventDefault();
  const done = ok => { if (ok) { DM.form = null; render(); } };
  if (f.id === 'dmDorm') { const ok = await rpc('dorm_save', { p_id: null, p_name: $('#ddName').value, p_address: $('#ddAddr').value }, '寮を足しました'); if (ok) render(); return; }
  if (f.id === 'dmRoom') { done(await rpc('dorm_room_add', { p_dorm: +f.dataset.dorm, p_name: $('#drName').value }, '部屋を足しました')); return; }
  if (f.id === 'dmIn') { done(await rpc('dorm_move_in', { p_room: +f.dataset.room, p_staff: $('#dnWho').value, p_from: $('#dnDay').value }, '入寮を入れました')); return; }
  if (f.id === 'dmOut') { done(await rpc('dorm_move_out', { p_stay: +f.dataset.id, p_to: $('#doDay').value }, '退寮を入れました')); return; }
  if (f.id === 'dmCan') { done(await rpc('dorm_ins_cancel', { p_id: +f.dataset.id, p_on: $('#dcDay').value }, '解約したことにしました')); return; }
  if (f.id === 'dmIns') {
    const id = f.dataset.id ? +f.dataset.id : null;
    const old = id ? S.dIns.find(x => x.id === id) : null;
    const file = $('#diFile').files[0];
    let path = null;
    if (file) {
      if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') { toast('証券の写しは PDF にしてください'); return; }
      if (file.size > MAX_FILE) { toast('大きすぎます（1つ10MBまで）'); return; }
      const why = await inspectFile(file, { ext: 'pdf', mime: 'application/pdf' }).catch(() => null);
      if (why) { toast(`「${file.name}」は付けられません：${why}`); return; }
      path = `ins/${crypto.randomUUID()}.pdf`;
      const up = await sb.storage.from(DORM_BUCKET).upload(path, await file.arrayBuffer(), { contentType: 'application/pdf', upsert: false });
      if (up.error) { toast(`証券の写しを置けませんでした（${up.error.message || 'つながりませんでした'}）`); return; }
    }
    const yenv = parseInt(toHalf($('#diYen').value || '').replace(/[^0-9]/g, ''), 10);
    const ok = await rpc('dorm_ins_save', { p_id: id, p_room: +$('#diRoom').value || null, p_staff: $('#diWho').value || null, p_company: $('#diCo').value, p_policy_no: $('#diNo').value,
      p_from: $('#diFrom').value || null, p_to: $('#diTo').value || null, p_premium: Number.isFinite(yenv) ? yenv : null, p_file_path: path, p_file_name: file ? file.name : null, p_note: $('#diNote').value }, id ? '残しました' : '登録しました');
    if (!ok) { if (path) sb.storage.from(DORM_BUCKET).remove([path]).then(() => {}); return; }
    // 写しを差しかえたら、前の写しは消す（見本は消さない）
    if (path && old?.file_path && /^ins\//.test(old.file_path)) sb.storage.from(DORM_BUCKET).remove([old.file_path]).then(() => {});
    DM.form = null; DM.hi = ok.data; render();
    return;
  }
});

// ---------------------------------------------------------------- 出していない人（上のカード「未提出」）
// 係の人：寮の証券の写し・雇用契約の同意・入職の手続き。所属長：休みの希望。
// アンケートとストレスチェックは、だれが出したかを見せない決まりなので入れない。
function missItems() {
  if (!S.hrReady) return [];
  const out = [];
  dormMiss().forEach(m => out.push({ ic: 'home', kind: '寮の火災保険', title: `${P(m.stay.staff_id).name}さん`, attr: 'data-nav="dorm" data-to="dmMiss"', sub: `${esc(dRoomName(m.stay.room_id))}・${m.why}` }));
  if (can('hr')) {
    S.contracts.filter(c => c.status === 'sent').forEach(c => out.push({ ic: 'pen', kind: '雇用契約', title: `${P(c.staff_id).name}さん`, attr: `data-a="goLink" data-link="contract:${c.id}"`, sub: `${esc(c.title)}・同意がまだ` }));
    S.procs.filter(p => p.status === 'input').forEach(p => out.push({ ic: 'user', kind: p.kind + 'の手続き', title: `${P(p.staff_id).name}さん`, attr: `data-a="goLink" data-link="hr:${p.id}"`, sub: `本人の入力がまだ（${md(p.due_d)}まで）` }));
  }
  const wm = openWishMonth();
  if (wm && S.workReady) {
    const mine = isAdmin() ? null : myBossDepts();
    S.staff.filter(s => /病棟/.test(s.dept || '') && !dLeft(s.id) && (mine == null || mine.some(d => deptChain(s.dept_id).includes(d)))
      && !S.wishes.some(w => w.staff_id === s.id && w.day.startsWith(wm.ym)))
      .forEach(s => out.push({ ic: 'cal', kind: '休みの希望', title: `${s.name}さん`, attr: `data-a="goLink" data-link="wish:${s.dept_id}"`, sub: `${esc(s.dept)}・${monthLabel(wm.ym)}分がまだ（${md(wm.deadline)}締め切り）` }));
  }
  return out;
}
const missApplies = () => S.hrReady && (isAdmin() || S.depts.some(d => /病棟/.test(d.name) && myBossDepts().some(b => deptChain(d.id).includes(b))));
function missPanel(li) {
  const ms = missItems();
  return `<section class="panel flush" id="tdMiss"><div class="panel-h"><h2>出していない人（${ms.length}件）</h2><span class="sub">${isAdmin() ? '寮の証券の写し・雇用契約の同意・入職の手続き・休みの希望' : '部署の人の休みの希望'}。アンケートとストレスチェックは、だれが出したかを見せない決まりなので入れていません</span></div>${ms.length ? `<ul class="mini">${ms.map(li).join('')}</ul>` : emptyArt('いま出していない人はいません')}</section>`;
}

// ---------------------------------------------------------------- 使える機能（全体の管理者）
// 縦に職員、横に機能の一覧。○を押すと下書きになり、「確定する」でまとめて変わる（データの側で perm_set が確かめる）。
// ふだんは部署・席で決まり、ここで変えた分だけを「個別」として残す。席で決まるもの（決裁の番など）は組織図で変える。
ICON.perm = '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><path d="m14.5 17.5 2 2 4-4.5"/>';
const PM = { draft: [], who: null, dept: '', feat: '', only: false, note: '' };
const permDraftN = () => PM.draft.length;
// 部署ごとの決まり（12/3）：ストレスチェックの実施者（人ごと）と日計表を確かめる（席ごと）は部署では決めない
const PM_NODEPT = ['stress', 'nikkei_ok'];
const pmDRow = id => (S.permData?.depts || []).find(x => x.id === id);
const pmDHas = (id, f) => { const r = pmDRow(id); return !!r && (r.set[f] ? r.set[f].allow : r.base.includes(f)); };
const pmDDraft = (id, f) => PM.draft.find(x => x.dept === id && x.feature === f);
const pmDNow = (id, f) => { const d = pmDDraft(id, f); return d ? d.on : pmDHas(id, f); };
const deptName = id => (S.depts.find(x => x.id === id) || {}).name || '';
const pmRow = sid => (S.permData?.people || []).find(x => x.id === sid);
const pmHas = (sid, f) => { const r = pmRow(sid); return !!r && r.on.includes(f); };
const pmDraftOf = (sid, f) => PM.draft.find(x => x.staff && x.staff === sid && x.feature === f);
const pmNow = (sid, f) => { const d = pmDraftOf(sid, f); return d ? d.on : pmHas(sid, f); };
const pmFeat = k => S.permF.find(f => f.key === k)
  // 12/13 見える範囲：届く部署の付け外しも同じ記録に残る（tag:種類の番号／proc:入職・退職）
  || (/^tag:\d+$/.test(k) ? { key: k, name: `届く部署：${(S.types.find(t => t.id === +k.slice(4)) || {}).name || '（消した種類）'}`, grp: '', about: '' } : null)
  || (/^proc:/.test(k) ? { key: k, name: `届く部署：${k.slice(5)}の手続き`, grp: '', about: '' } : null)
  || ({ review: { key: k, name: '見える範囲の定期の見直し', grp: '', about: '' }, review_months: { key: k, name: '見直しの間隔', grp: '', about: '' } }[k])
  || { key: k, name: k, grp: '', about: '' };
const pmWhy = (row, f) => {
  const c = row.changed[f];
  if (f === 'stress') return row.on.includes(f) ? '実施者として決めた人' : '実施者ではない';
  if (c) return `個別に${c.allow ? '付けた' : '外した'}（${c.by ? esc(P(c.by).name) + 'さん・' : ''}${fmtDay(c.at)}${c.note ? '・' + esc(c.note) : ''}）`;
  return row.base.includes(f) ? `部署の決まり（${esc(P(row.id).dept)}の人）` : '部署の決まりでは使わない';
};
// 席・部署で決まるもの（一覧では1つの列に短く並べる）
const fixedChips = r => [...r.fixed.seats.map(x => `<span class="chip seat">${esc(x)}</span>`), r.fixed.boss ? '<span class="chip">決裁の番・部署の勤怠</span>' : '',
  '',
  r.fixed.report ? '<span class="chip">理事への報告</span>' : ''].join('') || '<span class="muted">—</span>';
// 管理の機能を1つでも使える人・個別に変えた人を上に（同じなら職員の並び）
const pmRank = s => { const r = pmRow(s.id); return r.on.length || Object.keys(r.changed).length || PM.draft.some(d => d.staff === s.id) ? 0 : 1; };
function pmPeople() {
  const q = (PM.q || '').trim();
  return S.staff.filter(s => pmRow(s.id)
    && (!PM.dept || s.dept_id === +PM.dept)
    && (!PM.feat || pmNow(s.id, PM.feat))
    && (!PM.only || Object.keys(pmRow(s.id).changed).length || PM.draft.some(d => d.staff === s.id))
    && (!q || s.name.replace(/\s/g, '').includes(q.replace(/\s/g, '')) || s.login.includes(q)))
    .map((s, i) => [s, i]).sort((a, b) => pmRank(a[0]) - pmRank(b[0]) || a[1] - b[1]).map(x => x[0]);
}
VIEWS.perm = function () {
  if (!S.permReady || !can('perm') || !S.permData) return VIEWS.home();
  const F = S.permF;
  const grps = [...new Set(F.map(f => f.grp))];
  const people = pmPeople();
  const nCh = S.permData.people.reduce((a, r) => a + Object.keys(r.changed).length, 0);
  const cell = (s, f) => {
    const row = pmRow(s.id), now = pmNow(s.id, f.key), dr = pmDraftOf(s.id, f.key), ch = row.changed[f.key];
    const self = s.id === S.me.id && f.key === 'perm' && now;
    const tip = `${s.name}さん・${f.name}：${now ? '使える' : '使えない'}${dr ? '（まだ確定していません）' : ''}。${pmWhy(row, f.key).replace(/<[^>]+>/g, '')}`;
    return `<td class="pmc"><button type="button" class="pmb ${now ? 'on' : ''} ${ch ? 'ch' : ''} ${dr ? 'dr' : ''}" ${self ? 'disabled' : `data-a="pmT" data-s="${s.id}" data-f="${esc(f.key)}"`}
      aria-pressed="${now}" title="${esc(self ? '自分の「使える機能を変える」は外せません' : tip)}" aria-label="${esc(tip)}">${now ? '○' : '—'}${ch && !dr ? '<i>個別</i>' : ''}${dr ? '<i>変更</i>' : ''}</button></td>`;
  };
  const head1 = `<tr><th rowspan="2" class="pmn">職員</th>${grps.map(g => `<th colspan="${F.filter(f => f.grp === g).length}" class="pmg">${esc(g)}</th>`).join('')}<th rowspan="2" class="pmg fx pmfx">席・部署で決まるもの<span>組織図で席や所属を動かすと変わる</span></th></tr>`;
  const head2 = `<tr>${F.map(f => `<th class="pmh" title="${esc(f.about)}"><span>${esc(f.name)}</span></th>`).join('')}</tr>`;
  const body = people.map(s => { const r = pmRow(s.id); return `<tr class="${PM.who === s.id ? 'sel' : ''}">
    <th class="pmn" scope="row"><button type="button" class="pmw" data-a="pmWho" data-s="${s.id}">${avatar(s.id, 'sm')}<span><b>${esc(s.name)}</b><span class="sub">${esc(s.dept)}・${esc(titleOf(s))}</span></span></button></th>
    ${F.map(f => cell(s, f)).join('')}<td class="pmx">${fixedChips(r)}</td></tr>`; }).join('');
  const log = S.permData.log.slice(0, 30);
  const DF = F.filter(f => !PM_NODEPT.includes(f.key)), dgrps = [...new Set(DF.map(f => f.grp))];
  const dcell = (dp, f) => {
    const now = pmDNow(dp.id, f.key), dr = pmDDraft(dp.id, f.key), ch = dp.set[f.key];
    const tip = `${deptName(dp.id)}の人・${f.name}：${now ? '使える' : '使えない'}${dr ? '（まだ確定していません）' : ''}。${ch ? `決めた（${ch.by ? P(ch.by).name + 'さん・' : ''}${fmtDay(ch.at)}${ch.note ? '・' + ch.note : ''}）` : 'はじめの決まり（全体の管理者だけ）'}`;
    return `<td class="pmc"><button type="button" class="pmb ${now ? 'on' : ''} ${ch ? 'ch' : ''} ${dr ? 'dr' : ''}" data-a="pmD" data-d="${dp.id}" data-f="${esc(f.key)}" aria-pressed="${now}" title="${esc(tip)}" aria-label="${esc(tip)}">${now ? '○' : '—'}${ch && !dr ? '<i>決めた</i>' : ''}${dr ? '<i>変更</i>' : ''}</button></td>`;
  };
  const deptSec = `<section class="panel flush" id="pmDepts"><div class="panel-h"><h2>部署ごとの決まり</h2><span class="sub">○を付けると、その部署の人みんなが使えます。人ごとに変えた分（個別）はそのまま残ります</span></div>
    <div class="pmwrap"><table class="pmt pmdt"><thead><tr><th rowspan="2" class="pmn">部署</th>${dgrps.map(g => `<th colspan="${DF.filter(f => f.grp === g).length}" class="pmg">${esc(g)}</th>`).join('')}</tr>
      <tr>${DF.map(f => `<th class="pmh" title="${esc(f.about)}"><span>${esc(f.name)}</span></th>`).join('')}</tr></thead>
      <tbody>${(S.permData.depts || []).map(dp => `<tr><th class="pmn" scope="row"><span class="pmw"><span><b>${esc(deptName(dp.id))}</b><span class="sub">${dp.n}人</span></span></span></th>${DF.map(f => dcell(dp, f)).join('')}</tr>`).join('')}</tbody></table></div>
    <p class="small muted pfoot">はじめは、どの部署にも何も付いていません（全体の管理者だけが全部使えます）。人事にはこれ、財務部経理にはこれ、と部署ごとに○で付けていきます。「ストレスチェックの実施者」は人ごと、「日計表を確かめる」は席で決まるので、ここにはありません。</p></section>`;
  return `${pageHead('使える機能', '職員ごとに、どの機能を使えるかの一覧です。○を押して、使える機能を付けたり外したりできます。')}
  ${guide('<b>○が付いている機能を使えます。</b>はじめは、<b>全体の管理者だけ</b>が全部使えます。ほかの部署には、下の<b>「部署ごとの決まり」</b>で部署ごとに付けていきます（例：人事に「入職・退職と雇用契約」、財務部経理に「日計表を受け取る」）。人ごとの表で○を押すと、その人だけ付けたり外したりできます。押しただけではまだ変わりません。上に出る下書きを見て「確定する」を押してください。人ごとに変えたところには<b>「個別」</b>と出ます。いちばん右の灰色の列（決裁の番など）は組織図の席で決まるので、組織図で変えます。管理の機能を使える人が上に並びます。')}
  ${PM.draft.length ? `<section class="panel draft" id="pmDraft"><h3>変える内容（まだ決まっていません）</h3>
    <ol class="draftlist">${PM.draft.map(d => `<li>${d.dept ? `${esc(deptName(d.dept))}の人みんな（部署の決まり）` : `${esc(P(d.staff).name)}さん`}：「${esc(pmFeat(d.feature).name)}」を<b>${d.on ? '使えるように' : '使えないように'}</b>する</li>`).join('')}</ol>
    ${PM.draft.some(d => d.feature === 'perm' && !d.on) ? '<div class="backnote small" style="margin-top:8px">「使える機能を変える」を外すと、その人はこの画面を開けなくなります。</div>' : ''}
    <label class="f wide" style="margin-top:12px"><span class="fl">理由（記録に残り、本人へのお知らせにも出ます）</span><input id="pmNote" value="${esc(PM.note)}" maxlength="200" placeholder="例：4月から予算の担当になったため"></label>
    <p class="small muted" style="margin:6px 0 0">確定すると、変わった人にお知らせが届きます。</p>
    <div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-a="pmApply">確定する（${PM.draft.length}か所）</button><button class="btn" type="button" data-a="pmUndo">1つ戻す</button><button class="btn danger" type="button" data-a="pmClear">全部やめる</button></div>
  </section>` : ''}
  ${PM.who && pmRow(PM.who) ? pmPerson(PM.who) : ''}
  ${deptSec}
  <section class="panel flush"><div class="panel-h"><h2>人ごと：だれが、どの機能を使えるか</h2><span class="sub">${S.staff.length}人・個別に変えたところ ${nCh}か所</span></div>
    <div class="row pmf"><label class="f"><span class="fl">部署</span><select id="pmDept"><option value="">全部の部署</option>${S.depts.filter(d => S.staff.some(s => s.dept_id === d.id)).map(d => `<option value="${d.id}" ${+PM.dept === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>
      <label class="f"><span class="fl">この機能を使える人だけ</span><select id="pmFeat"><option value="">しぼらない</option>${F.map(f => `<option value="${esc(f.key)}" ${PM.feat === f.key ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></label>
      <label class="f"><span class="fl">名前で探す</span><input id="pmQ" value="${esc(PM.q || '')}" placeholder="例：青木"></label>
      <label class="ck"><input type="checkbox" id="pmOnly" ${PM.only ? 'checked' : ''}> 個別に変えた人だけ</label></div>
    <div class="pmwrap"><table class="pmt"><thead>${head1}${head2}</thead><tbody>${body || `<tr><td colspan="${F.length + 2}">${emptyArt('当てはまる人がいません')}</td></tr>`}</tbody></table></div>
    <p class="small muted pfoot">名前を押すと、その人が使える機能と、変えた記録が見られます。○の上に指やマウスを置くと、なぜ使えるか（部署の決まり・個別）が出ます。</p>
  </section>
  <section class="panel flush"><div class="panel-h"><h2>付け外しの記録</h2><span class="sub">新しい順。監査の記録にも残ります</span></div>
    ${log.length ? pmLogTable(log) : emptyArt('まだ変えたことはありません')}</section>`;
};
const pmLogTable = log => `<div class="dtable"><table class="plain"><thead><tr><th>日時</th><th>変えた人</th><th>だれの</th><th>機能</th><th>どう変えたか</th><th>理由</th></tr></thead><tbody>
  ${log.map(l => `<tr><td class="num">${fmtAt(l.at)}</td><td>${l.by_id ? esc(P(l.by_id).name) : '—'}</td><td>${l.staff_id ? esc(P(l.staff_id).name) : l.dept_id ? `${esc(deptName(l.dept_id))}の人みんな` : '病院全体'}</td><td>${esc(pmFeat(l.feature).name)}</td>
    <td>${/^review/.test(l.feature) ? '<span class="lbl ok sm">記録した</span>' : l.allow == null ? '<span class="lbl no sm">部署の決まりに戻した</span>' : l.allow ? '<span class="lbl ok sm">使えるようにした</span>' : '<span class="lbl back sm">使えないようにした</span>'}</td><td>${esc(l.note || '')}</td></tr>`).join('')}</tbody></table></div>`;
function pmPerson(sid) {
  const s = P(sid), r = pmRow(sid);
  const yes = S.permF.filter(f => r.on.includes(f.key)), no = S.permF.filter(f => !r.on.includes(f.key));
  const li = f => `<li><b>${esc(f.name)}</b><span class="sub">${pmWhy(r, f.key)}</span></li>`;
  const fixed = [r.fixed.seats.length ? `組織図の席：${r.fixed.seats.map(esc).join('・')}` : '', r.fixed.boss ? '部署の申請の決裁・部署の勤怠を見る（所属長の席）' : '',
    '', r.fixed.report ? '理事への報告を受け取る（席で決まる）' : ''].filter(Boolean);
  const nOv = Object.keys(r.changed).length;
  const log = S.permData.log.filter(l => l.staff_id === sid).slice(0, 10);
  return `<section class="panel" id="pmPerson"><div class="row between"><div class="whowrap">${avatar(sid)}<div><h2>${esc(s.name)}さんが使える機能</h2><span class="sub">${esc(s.dept)}・${esc(titleOf(s))}</span></div></div>
    <div class="row">${nOv ? `<button class="btn sm" type="button" data-a="pmReset" data-s="${sid}">部署の決まりに戻す（個別 ${nOv}か所）</button>` : ''}<button class="btn text sm" type="button" data-a="pmWho" data-s="">${icon('x')}閉じる</button></div></div>
    <div class="pmp"><div><h3>使える（${yes.length}）</h3>${yes.length ? `<ul class="pml">${yes.map(li).join('')}</ul>` : '<p class="sub">管理の機能はありません（ふつうの申請・決裁・勤怠は使えます）</p>'}</div>
    <div><h3>使えない（${no.length}）</h3><ul class="pml off">${no.map(li).join('')}</ul></div>
    <div><h3>席・部署で決まるもの</h3>${fixed.length ? `<ul class="pml fx">${fixed.map(x => `<li>${x}</li>`).join('')}</ul>` : '<p class="sub">ありません</p>'}<p class="small muted">変えるときは組織図で席や所属を動かします。</p></div></div>
    ${log.length ? `<h3 class="sect">この人の付け外しの記録</h3>${pmLogTable(log)}` : ''}</section>`;
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t || t.disabled) return;
  const a = t.dataset.a, d = t.dataset;
  if (!/^pm/.test(a)) return;
  const keepNote = () => { const n = $('#pmNote'); if (n) PM.note = n.value; };
  if (a === 'pmT') {
    keepNote();
    const i = PM.draft.findIndex(x => x.staff === d.s && x.feature === d.f);
    if (i >= 0) PM.draft.splice(i, 1); else PM.draft.push({ staff: d.s, feature: d.f, on: !pmHas(d.s, d.f) });
    const y = window.scrollY; render(); window.scrollTo({ top: y }); return;
  }
  if (a === 'pmD') {
    keepNote();
    const dp = +d.d, i = PM.draft.findIndex(x => x.dept === dp && x.feature === d.f);
    if (i >= 0) PM.draft.splice(i, 1); else PM.draft.push({ dept: dp, feature: d.f, on: !pmDHas(dp, d.f) });
    const y = window.scrollY; render(); window.scrollTo({ top: y }); return;
  }
  if (a === 'pmWho') { keepNote(); PM.who = d.s || null; render(); if (PM.who) setTimeout(() => $('#pmPerson')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0); return; }
  if (a === 'pmUndo') { keepNote(); PM.draft.pop(); render(); return; }
  if (a === 'pmClear') { PM.draft = []; PM.note = ''; render(); return; }
  if (a === 'pmApply') {
    keepNote();
    const n = PM.draft.length;
    const ok = await rpc('perm_set', { p_changes: PM.draft, p_note: PM.note.trim() || null }, x => `${x}か所を変えました。変わった人にお知らせが届きます`);
    if (ok) { PM.draft = []; PM.note = ''; render(); } else if (!n) render();
    return;
  }
  if (a === 'pmReset') {
    keepNote();
    const ok = await rpc('perm_reset_person', { p_staff: d.s, p_note: PM.note.trim() || null }, x => `${x}か所を部署の決まりに戻しました`);
    if (ok) { PM.draft = PM.draft.filter(x => x.staff !== d.s); render(); }
    return;
  }
});
document.addEventListener('change', e => {
  const id = e.target.id; if (!/^pm/.test(id)) return;
  if (id === 'pmDept') PM.dept = e.target.value;
  else if (id === 'pmFeat') PM.feat = e.target.value;
  else if (id === 'pmOnly') PM.only = e.target.checked;
  else if (id === 'pmNote') { PM.note = e.target.value; return; }
  else return;
  render();
});
document.addEventListener('input', e => {
  if (e.target.id !== 'pmQ') return;
  PM.q = e.target.value; const pos = e.target.selectionStart;
  render(); const q = $('#pmQ'); if (q) { q.focus(); q.setSelectionRange(pos, pos); }
});
// ---------------------------------------------------------------- 見える範囲（矢印）（12/13 あがさん）
// 「アクセス制御はしっかり。基本全部ダメでいい。その後変更できるように。矢印が光って、こっちは行ける・こっちは行けない、が目で分かるように」
// 左に1人、右に「見られるもの・使えるもの」を並べ、行ける所へは光る矢印、行けない所へは灰色の点線と×を引く。
//   青い光＝見る／だいだいの光＝操作する（承認・直す・設定。12/5「見る権限と直す権限は別」）／鎖の印＝いつも（外せない）
// 右の箱を押すと下書きになり、理由を入れて「確定する」で変わる（データの側の perm_set・access_tag_set が確かめて記録する）。
// 矢印のもと（access_map）は、本物の決まり（見られる申請・使える機能）と同じ関数で作る＝画面だけの決まりはない。
ICON.lock = ICON.lock || '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>';
ICON.access = '<circle cx="5" cy="12" r="2.5"/><circle cx="19" cy="6" r="2.5"/><circle cx="19" cy="18" r="2.5"/><path d="M7.5 11 16.5 7M7.5 13l9 4"/>';
const AC = { who: null, dept: '', map: null, loading: false, draft: [], note: '', scope: 'dept', clearAsk: false, err: '', rev: null, revBusy: false, revOpen: false };
// 定期の見直し（30b）：いま付いている見え方の一覧と、見直しの様子・これまでの見直し
async function acRevLoad() {
  if (AC.revBusy) return; AC.revBusy = true;
  const { data, error } = await sb.rpc('access_review_info');
  AC.revBusy = false;
  AC.rev = error ? { err: error.message || '読み込めませんでした' } : data;
  if (S.view === 'access') { const y = window.scrollY; render(); window.scrollTo({ top: y }); }
}
const fmtYmd = fmtSafe({ year: 'numeric', month: 'numeric', day: 'numeric' });
function acRevHtml() {
  const r = AC.rev;
  if (!r) { setTimeout(acRevLoad, 0); return `<section class="panel acrev" id="acRev"><p class="small muted">定期の見直しを読み込んでいます…</p></section>`; }
  if (r.err) return `<section class="panel acrev" id="acRev"><p class="backnote">${esc(r.err)}</p></section>`;
  const st = r.state, g = r.grants || [];
  const sum = `<div class="acrevh"><div><h3>定期の見直し</h3>
      <p class="small">前の見直し：<b>${st.last_at ? `${esc(fmtYmd(st.last_at))}（${esc(st.last_by || '')}）` : 'まだ1回もしていません'}</b>　次の目安：<b>${esc(fmtYmd(st.due_at))}</b>（${st.months}か月ごと）
      ${st.due ? '<span class="lbl wait sm">見直しの時期です</span>' : ''}</p></div>
      <button type="button" class="btn ${st.due ? 'primary' : ''}" data-a="acRevOpen" aria-expanded="${AC.revOpen}">${AC.revOpen ? '一覧を閉じる' : `いま付いている見え方の一覧（${g.length}か所）`}</button></div>`;
  if (!AC.revOpen) return `<section class="panel acrev ${st.due ? 'due' : ''}" id="acRev">${sum}</section>`;
  const rows = g.map(x => `<tr class="${x.kind === 'admin' ? 'muted' : ''}"><td>${esc(x.who)}</td><td>${esc(x.what)}</td><td>${esc(x.how)}</td><td class="num">${x.at ? esc(fmtYmd(x.at)) : ''}</td></tr>`).join('');
  const hist = (r.history || []).map(h => `<li>${esc(fmtYmd(h.at))}　${esc(h.by || '')}　${h.given}か所${h.note ? `　「${esc(h.note)}」` : ''}</li>`).join('');
  return `<section class="panel acrev ${st.due ? 'due' : ''}" id="acRev">${sum}
    <p class="small muted" style="margin-top:8px">要らなくなった見え方は、下の矢印の画面で外してから「見直した」を押してください。押すと、その時の一覧がまるごと記録に残ります（消せません）。</p>
    <div class="dtable"><table class="plain acrevt"><thead><tr><th>だれに</th><th>何を</th><th>どこまで</th><th>付けた日</th></tr></thead><tbody>${rows || '<tr><td colspan="4">何も付いていません（初めの形・全部だめ）</td></tr>'}</tbody></table></div>
    <div class="row" style="margin-top:12px;align-items:flex-end">
      <label class="f grow"><span class="fl">ひとこと（任意。記録に残ります）</span><input id="acRevNote" maxlength="500" placeholder="例：異動した2人の分を外した。ほかは今のままでよい"></label>
      <button type="button" class="btn primary" data-a="acRevDone">見直した（記録する）</button>
      <label class="f"><span class="fl">見直しの間隔</span><select id="acRevMonths">${Array.from({ length: 24 }, (_, k) => k + 1).map(k => `<option value="${k}" ${k === st.months ? 'selected' : ''}>${k}か月ごと</option>`).join('')}</select></label></div>
    ${hist ? `<h4 style="margin-top:14px">これまでの見直し</h4><ul class="acrevl small">${hist}</ul>` : ''}</section>`;
}
const acDraftN = () => AC.draft.length;
const acItem = k => (AC.map?.items || []).find(i => i.key === k);
const acDraftOf = k => AC.draft.find(d => d.key === k);
const AC_MODE = { off: '見られない', after: '決裁のあとだけ', wait: '申請中から' };
// 下書きを入れたあとの見え方（画面に出す分）
function acNow(i) {
  const d = acDraftOf(i.key);
  if (!d) return { on: i.on, mode: i.mode };
  if (d.mode) return { on: d.mode !== 'off' || (i.locked && i.on), mode: d.mode };
  // 部署みんなへの変更でも、この人に「この人だけ」の設定があれば、この人の見え方は変わらない（perm_set と同じ決まり）
  if (d.dept && d.feature && i.person) return { on: i.on, mode: i.mode };
  return { on: d.on, mode: i.mode };
}
async function acLoad(sid) {
  AC.who = sid || null; AC.map = null; AC.err = '';
  if (!AC.who) { render(); return; }
  AC.loading = true; render();
  const { data, error } = await sb.rpc('access_map', { p_staff: AC.who });
  AC.loading = false;
  if (error) { AC.err = error.message || '読み込めませんでした'; render(); return; }
  if (AC.who === sid) { AC.map = data; render(); }
}
const acNodeHtml = i => {
  const n = acNow(i), d = acDraftOf(i.key);
  const cls = ['acn', n.on ? 'on' : 'off', i.kind, i.fixed ? 'fixed' : '', i.locked && !i.fixed ? 'locked' : '', d ? 'dr' : ''].join(' ');
  const mode = i.key.startsWith('tag:') ? `<span class="acm ${n.mode}">${AC_MODE[n.mode] || ''}${i.early && n.mode === 'wait' ? '・出た時点で知らせる' : ''}</span>` : '';
  const tip = `${i.name}：${n.on ? (i.kind === 'do' ? '使える' : '見られる') : (i.kind === 'do' ? '使えない' : '見られない')}。${i.why}${d ? '（まだ確定していません）' : ''}`;
  const can_ = !i.fixed && !i.sqlonly && !(i.feature && i.locked);   // 全体の管理者に付いている分は、ここでは外さない
  return `<button type="button" class="${cls}" data-ack="${esc(i.key)}" ${can_ ? 'data-a="acT"' : 'aria-disabled="true"'} title="${esc(tip)}" aria-label="${esc(tip)}">
    <span class="acx" aria-hidden="true">${i.fixed ? icon('lock') : n.on ? '' : '×'}</span>
    <span class="acb"><b>${esc(i.name)}</b>${mode}<span class="acw">${esc(i.why)}</span>${d ? '<i class="acd">変更</i>' : ''}${i.sqlonly ? '<i class="acs">SQL Editor だけ</i>' : ''}</span></button>`;
};
VIEWS.access = function () {
  if (!S.permReady || !can('perm')) return VIEWS.home();
  const ppl = S.staff.filter(s => !AC.dept || s.dept_id === +AC.dept);
  const m = AC.map, me = AC.who ? P(AC.who) : null;
  const items = m ? m.items : [];
  const grps = [...new Set(items.map(i => i.grp))];
  const nOn = items.filter(i => !i.fixed && acNow(i).on).length;
  const head = `${pageHead(`見える範囲${mgrTag()}`, '1人を選ぶと、その人が<b>行ける所（見られる・使える）</b>へ光る矢印が、<b>行けない所</b>へ灰色の点線と×が出ます。')}
  ${guide(`<b>初めは全部だめです。</b>決め打ちで見えるのは、<b>本人の分・回る順番で自分の番が来た申請・回覧された申請</b>だけ（鎖の印。外せません）。ほかは全体の管理者がここで1つずつ付けます。右の箱を押すと下書きになり、理由を入れて「確定する」で変わります。付け外しはすべて記録に残り、その部署・その人にお知らせが届きます。<br>
    <span class="aclg"><span class="aclk see"></span>青く光る＝見られる　<span class="aclk do"></span>だいだいに光る＝使える（承認・直す・設定）　<span class="aclk off"></span>灰色の点線と×＝行けない</span>`)}`;
  const given = m ? m.given : null;
  const top = `<section class="panel acbar"><div class="row">
      <label class="f"><span class="fl">部署でしぼる</span><select id="acDept"><option value="">全部の部署</option>${S.depts.filter(d => S.staff.some(s => s.dept_id === d.id)).map(d => `<option value="${d.id}" ${+AC.dept === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}</select></label>
      <label class="f grow"><span class="fl">見る人</span><select id="acWho"><option value="">選んでください</option>${ppl.map(s => `<option value="${s.id}" ${AC.who === s.id ? 'selected' : ''}>${esc(s.name)}（${esc(s.dept)}・${esc(titleOf(s))}）</option>`).join('')}</select></label>
      <fieldset class="f acsc"><legend class="fl">使える機能を変えるとき</legend>
        <label class="ck"><input type="radio" name="acScope" value="dept" ${AC.scope === 'dept' ? 'checked' : ''}> 部署の人みんな</label>
        <label class="ck"><input type="radio" name="acScope" value="person" ${AC.scope === 'person' ? 'checked' : ''}> この人だけ</label></fieldset>
    </div>
    ${given != null ? `<p class="small ${given ? 'muted' : 'okline'}" style="margin-top:8px">${given ? `病院全体で、付けた見え方は <b>${given}か所</b>あります。` : '<b>いまは初めの形です（全部だめ）。</b>だれにも何も付いていません。'}
      ${given ? `<button type="button" class="btn sm danger" data-a="acClearAsk" style="margin-left:8px">全部外して、初めの形（全部だめ）に戻す</button>` : ''}</p>` : ''}
    ${AC.clearAsk ? `<div class="backnote" style="margin-top:10px"><b>付けた見え方を全部外します。</b>届く部署・入職退職の届く部署・部署ごとの決まり・人ごとに付けた機能が、全部なくなります（本人の分・回る順番・回覧と、SQL Editor で決める3つはそのまま）。記録には残ります。
      <label class="f wide" style="margin-top:8px"><span class="fl">理由</span><input id="acClearNote" maxlength="200" placeholder="例：本番を始める前に、初めの形に戻す"></label>
      <div class="row" style="margin-top:8px"><button type="button" class="btn danger" data-a="acClear">全部外す</button><button type="button" class="btn" data-a="acClearNo">やめる</button></div></div>` : ''}
  </section>`;
  const draft = AC.draft.length ? `<section class="panel draft" id="acDraft"><h3>変える内容（まだ決まっていません）</h3>
    <ol class="draftlist">${AC.draft.map(d => `<li>${esc(d.label)}</li>`).join('')}</ol>
    <label class="f wide" style="margin-top:12px"><span class="fl">理由（記録に残り、変わる人へのお知らせにも出ます）</span><input id="acNote" value="${esc(AC.note)}" maxlength="200" placeholder="例：4月から物品購入の支払いを担当するため"></label>
    <div class="row" style="margin-top:12px"><button class="btn primary" type="button" data-a="acApply">確定する（${AC.draft.length}か所）</button><button class="btn" type="button" data-a="acUndo">1つ戻す</button><button class="btn danger" type="button" data-a="acDrop">全部やめる</button></div></section>` : '';
  const rev = acRevHtml();
  if (!AC.who) return head + rev + top + draft + `<section class="panel">${emptyArt('上で「見る人」を選んでください')}</section>`;
  if (AC.err) return head + rev + top + draft + `<section class="panel"><p class="backnote">${esc(AC.err)}</p></section>`;
  if (!m || AC.loading) return head + rev + top + draft + winLoading();
  const seats = S.posts.filter(p => p.holder_id === AC.who).map(p => `${(S.depts.find(d => d.id === p.dept_id) || {}).name || ''} ${p.name}`);
  const card = `<div class="acp" id="acP">${avatar(AC.who)}<div><b>${esc(me.name)}</b><span class="sub">${esc(me.dept)}・${esc(titleOf(me))}</span>
      ${m.admin ? '<span class="lbl ok sm">全体の管理者（全部見られる）</span>' : ''}${seats.length ? `<span class="sub">席：${seats.map(esc).join('・')}</span>` : ''}
      <span class="acsum">付けて行ける所 <b>${nOn}</b> か所</span></div></div>`;
  const right = grps.map(g => `<div class="acg"><h3>${esc(g)}</h3>${items.filter(i => i.grp === g).map(acNodeHtml).join('')}</div>`).join('');
  const log = (m.log || []).slice(0, 15);
  return head + rev + top + draft + `<section class="panel acwrap"><div class="acmap" id="acMap"><svg class="acsvg" id="acSvg" aria-hidden="true"></svg>
      <div class="acl">${card}<p class="small muted">右の箱を押すと、付ける・外すの下書きになります。申請の種類は「見られない → 決裁のあとだけ → 申請中から」の順に変わり、部署ごと（${esc(me.dept)}の人みんな）にかかります。</p></div>
      <div class="acr">${right}</div></div></section>
    <section class="panel flush"><div class="panel-h"><h2>この人と${esc(me.dept)}の付け外しの記録</h2><span class="sub">新しい順。監査の記録にも残ります</span></div>
      ${log.length ? pmLogTable(log) : emptyArt('まだ付け外しはありません')}</section>`;
};
// 矢印を引く（描き直すたび・画面の大きさが変わるたび）
function acDraw() {
  const box = $('#acMap'), svg = $('#acSvg'), p = $('#acP');
  if (!box || !svg || !p) return;
  const b = box.getBoundingClientRect(), pr = p.getBoundingClientRect();
  svg.setAttribute('width', b.width); svg.setAttribute('height', b.height); svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
  const x0 = pr.right - b.left, y0 = pr.top - b.top + pr.height / 2;
  const narrow = b.width < 760;
  svg.innerHTML = narrow ? '' : `<defs><filter id="acGlow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.4" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>` +
    [...box.querySelectorAll('.acn')].map(n => {
      const r = n.getBoundingClientRect(), x1 = r.left - b.left - 4, y1 = r.top - b.top + r.height / 2, cx = (x0 + x1) / 2;
      const c = n.classList, st = c.contains('fixed') ? 'fixed' : c.contains('on') ? 'on ' + (c.contains('do') ? 'do' : 'see') : 'off';
      return `<path class="aca ${st}" d="M${x0},${y0} C${cx},${y0} ${cx},${y1} ${x1},${y1}"/>`;
    }).join('');
}
window.addEventListener('resize', () => { if (S.view === 'access') acDraw(); });
new MutationObserver(() => { if (S.view === 'access' && $('#acMap')) requestAnimationFrame(acDraw); }).observe(document.getElementById('view') || document.body, { childList: true });
// 下書きの1行（何をどう変えるか）
function acDraftFor(i) {
  const me = P(AC.who), dn = me.dept;
  if (i.key.startsWith('tag:')) {
    const cur = acNow(i).mode, next = { off: 'after', after: 'wait', wait: 'off' }[cur] || 'after';
    return next === i.mode ? null : { key: i.key, type: i.type_id, dept: AC.map.dept, mode: next, label: `${dn}の人みんな：「${i.name}」のほかの人の申請を【${AC_MODE[next]}】にする` };
  }
  if (i.key.startsWith('proc:')) {
    const on = !acNow(i).on;
    return { key: i.key, proc: i.proc, dept: AC.map.dept, on, label: `${dn}の人みんな：「${i.name}」の届く部署${on ? 'にする（中身まで見られる）' : 'から外す'}` };
  }
  if (AC.scope === 'person') {
    const on = !acNow(i).on;
    return { key: i.key, staff: AC.who, feature: i.feature, on, label: `${me.name}さんだけ：「${i.name}」を${on ? '使えるようにする' : '使えないようにする'}` };
  }
  // 部署みんなへの変更は、部署の決まり（その人の見え方ではなく）を切り替える。
  // この人に「この人だけ」の設定があるときは、部署を変えてもこの人は変わらないので、そう書く（Codex の指摘 12/13）
  const on = !i.deptallow;
  return { key: i.key, dept: AC.map.dept, feature: i.feature, on,
    label: `${dn}の人みんな：「${i.name}」を${on ? '使えるようにする' : '使えないようにする'}${i.person ? `（${me.name}さんには「この人だけ」の設定があるので、${me.name}さんは変わりません。${me.name}さんを変えるときは「この人だけ」を選んでください）` : ''}` };
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t || t.disabled) return;
  const a = t.dataset.a; if (!/^ac[A-Z]/.test(a)) return;
  const keep = () => { const n = $('#acNote'); if (n) AC.note = n.value; };
  if (a === 'acT') {
    keep();
    const i = acItem(t.dataset.ack); if (!i) return;
    const k = AC.draft.findIndex(d => d.key === i.key);
    const nd = acDraftFor(i);
    if (k >= 0) { if (nd && i.key.startsWith('tag:') && nd.mode !== i.mode) AC.draft[k] = nd; else AC.draft.splice(k, 1); }
    else if (nd) AC.draft.push(nd);
    const y = window.scrollY; render(); window.scrollTo({ top: y }); return;
  }
  if (a === 'acRevOpen') { AC.revOpen = !AC.revOpen; const y = window.scrollY; render(); window.scrollTo({ top: y }); return; }
  if (a === 'acRevDone') {
    const note = ($('#acRevNote')?.value || '').trim();
    const ok = await rpc('access_review_done', { p_note: note || null }, '見直したことを記録しました（その時の一覧も残りました）');
    if (ok) acRevLoad();
    return;
  }
  if (a === 'acUndo') { keep(); AC.draft.pop(); render(); return; }
  if (a === 'acDrop') { AC.draft = []; AC.note = ''; render(); return; }
  if (a === 'acClearAsk') { AC.clearAsk = true; render(); return; }
  if (a === 'acClearNo') { AC.clearAsk = false; render(); return; }
  if (a === 'acClear') {
    const note = ($('#acClearNote')?.value || '').trim();
    const ok = await rpc('access_clear_all', { p_note: note || null }, x => `付けた見え方を ${x}か所 外しました。初めの形（全部だめ）です`);
    if (ok) { AC.clearAsk = false; AC.draft = []; AC.rev = null; acLoad(AC.who); }
    return;
  }
  if (a === 'acApply') {
    keep();
    const note = AC.note.trim() || null;
    const perm = AC.draft.filter(d => d.feature).map(d => d.staff ? { staff: d.staff, feature: d.feature, on: d.on } : { dept: d.dept, feature: d.feature, on: d.on });
    const tags = AC.draft.filter(d => !d.feature).map(d => d.proc ? { proc: d.proc, dept: d.dept, on: d.on } : { type: d.type, dept: d.dept, mode: d.mode });
    let ok = true;
    if (tags.length) ok = !!(await rpc('access_tag_set', { p_changes: tags, p_note: note }, null));
    if (ok && perm.length) ok = !!(await rpc('perm_set', { p_changes: perm, p_note: note }, null));
    if (ok) { toast(`${AC.draft.length}か所を変えました。変わった人にお知らせが届きます`); AC.draft = []; AC.note = ''; AC.rev = null; acLoad(AC.who); }
    return;
  }
});
document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'acDept') { AC.dept = e.target.value; render(); return; }
  if (id === 'acWho') { if (AC.draft.length && !confirmLeave()) { e.target.value = AC.who || ''; return; } AC.draft = []; acLoad(e.target.value); return; }
  if (id === 'acRevMonths') { rpc('access_review_months', { p_months: +e.target.value }, `見直しの間隔を ${e.target.value}か月ごとにしました（記録に残りました）`).then(ok => { if (ok) acRevLoad(); }); return; }
  if (e.target.name === 'acScope') { AC.scope = e.target.value; return; }
  if (id === 'acNote') AC.note = e.target.value;
});
// 選んだ人を変えると、まだ確定していない下書きは消える（部署・人ごとの下書きなので）
const confirmLeave = () => { toast('まだ確定していない変更をやめて、ほかの人を選びました'); return true; };
// ---------------------------------------------------------------- 車両管理（12/17 あがさん）
// 台帳・車検証・期限を見る・直すのは「車両管理」（car）を付けた人だけ（はじめは全体の管理者だけ）。置き場所は「その他」の管理（担当の画面）。
// 車検（2か月前・1か月前・切れた）と自賠責・任意保険（1か月前・切れた）の知らせは、車ごとに選んだ「知らせる部署」（所属する人全員）と「知らせる人」に、
// 画面を開いたときのポップアップとベルで届く。受けた人に見えるのは、自分あての知らせの 呼び名・ナンバー・期限 だけ。各自「確認しました」を押すまで出る。
// 予約は今回なし（12/17 あがさん）。アルコールチェックの記録も入れない（12/17 あがさん「たさなくていいよ」）。
ICON.car = '<path d="M3 13l2.2-5.6A2 2 0 0 1 7.1 6h9.8a2 2 0 0 1 1.9 1.4L21 13v4a1 1 0 0 1-1 1h-1.5M3 13v4a1 1 0 0 0 1 1h1.5M3 13h18M8.5 18h7"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/>';
const CAR_BUCKET = 'car-files';
const CAR = { form: null, open: null, q: '', show: 'use', imp: null, popDone: false, watch: null, peek: null };
const CW = { shaken: '車検', jibai: '自賠責', nini: '任意保険' };
const CW_KEYS = ['shaken', 'jibai', 'nini'];
const CF_KIND = { cert: '車検証', jibai: '自賠責の証明書', nini: '任意保険の証券', other: 'そのほか' };
const carDue = (c, w) => w === 'shaken' ? c.shaken_to : w === 'jibai' ? c.jibai_to : c.nini_to;
const slashDay = ymd => ymd ? ymd.replace(/^(\d{4})-0?(\d+)-0?(\d+)$/, '$1/$2/$3') : '';
// データの側（date - interval 'n months'）と同じ数え方：月を戻して、その月にない日は月末にする
function ymdMinusMonths(ymd, n) {
  const [y, m, d] = ymd.split('-').map(Number); let mm = m - 1 - n, yy = y + Math.floor(mm / 12); mm = ((mm % 12) + 12) % 12;
  const last = new Date(Date.UTC(yy, mm + 1, 0)).getUTCDate();
  return `${yy}-${String(mm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}
// いまの段（データの側の car_stage と同じ）：over・1m・2m・null
function carStage(w, due) {
  if (!due) return null; const t = todayYmd();
  if (due < t) return 'over';
  if (t >= ymdMinusMonths(due, 1)) return '1m';
  if (w === 'shaken' && t >= ymdMinusMonths(due, 2)) return '2m';
  return null;
}
const CST = { over: ['back', '切れている'], '1m': ['back', '1か月を切った'], '2m': ['wait', '2か月を切った'] };
const carWorst = c => { const r = { over: 3, '1m': 2, '2m': 1 }; return CW_KEYS.map(w => carStage(w, carDue(c, w))).filter(Boolean).sort((a, b) => r[b] - r[a])[0] || null; };
const carDept = id => (S.depts.find(d => d.id === id) || {}).name || '';
const carOn = () => !!S.carReady && can('car');
const carAlertN = () => carOn() ? S.cars.filter(c => c.status === 'use' && carWorst(c)).length : 0;
const carMyPops = () => (S.carAlerts || []).filter(a => a.staff_id === S.me?.id && !a.seen_at && !a.closed_at);
const carPopText = a => `${esc(a.label)}${a.plate ? `（${esc(a.plate)}）` : ''}の<b>${CW[a.what]}</b>${a.stage === 'over' ? `の期限が<b class="neg">切れています</b>（${slashDay(a.due)}）`
  : `の期限は <b>${slashDay(a.due)}</b> です（あと${daysTo(a.due)}日）${a.what === 'shaken' && a.stage === '2m' ? '。車検を受けられる時期に入りました' : ''}`}`;

// ---- 期限の表示（一覧・詳しく見る）
function carDueCell(c, w) {
  const due = carDue(c, w); if (!due) return '<span class="muted">—</span>';
  const st = c.status === 'use' ? carStage(w, due) : null;
  return `<span class="num">${slashDay(due)}</span>${st ? `<span class="lbl ${CST[st][0]} sm">${st === 'over' ? CST[st][1] : `あと${daysTo(due)}日`}</span>` : ''}`;
}
const carWatchTxt = c => {
  const ws = S.carWatch.filter(w => w.car_id === c.id);
  const ds = ws.filter(w => w.dept_id).map(w => carDept(w.dept_id)), ps = ws.filter(w => w.staff_id).map(w => P(w.staff_id).name);
  return [...ds.map(x => `${esc(x)}（部署）`), ...ps.map(esc)].join('・') || '<span class="lbl back sm">選ばれていない</span>';
};

VIEWS.car = function () {
  if (!carOn()) return VIEWS.home();
  const use = S.cars.filter(c => c.status === 'use'), old = S.cars.filter(c => c.status !== 'use');
  const nS = st => use.filter(c => carStage('shaken', c.shaken_to) === st).length;
  const nIns = use.filter(c => ['jibai', 'nini'].some(w => carStage(w, carDue(c, w)))).length;
  const q = toHalf(CAR.q || '').trim().toLowerCase();
  const hit = c => !q || [c.label, c.plate, c.car_name, c.model_code, c.chassis_no, carDept(c.dept_id), c.place].some(x => toHalf(x || '').toLowerCase().includes(q));
  const rows = (CAR.show === 'old' ? old : use).filter(hit).sort((a, b) => (a.shaken_to || '9').localeCompare(b.shaken_to || '9') || a.id - b.id);
  return `${pageHead('車両管理', `車ごとに、車検証の中身・年式・期限・写しを残します。見る・直すのは「車両管理」を使える人だけです。車検（期限の2か月前・1か月前・切れたとき）と自賠責・任意保険（1か月前・切れたとき）は、車ごとに選んだ「知らせる部署・人」に、画面を開いたときのお知らせ（ポップアップ）とベルで届きます${tri('（時期と相手は仮）')}。`,
    `<button class="btn primary" type="button" data-a="cCarNew">${icon('new')}車を登録する</button>`)}
  ${summary([['car', 'turn', '使っている車', use.length, 'data-a="cCarShow" data-s="use"', '台'], ['warn', 'back', '車検が切れている', nS('over'), 'data-a="cCarShow" data-s="use"', '台'], ['clock', 'back', '車検まで1か月を切った', nS('1m'), 'data-a="cCarShow" data-s="use"', '台'],
    ['clock', 'wait', '車検まで2か月を切った', nS('2m'), 'data-a="cCarShow" data-s="use"', '台'], ['shield', 'wait', '自賠責・任意保険が近い・切れた', nIns, 'data-a="cCarShow" data-s="use"', '台']])}
  ${carForm()}
  ${CAR.open ? carDetail(S.cars.find(c => c.id === CAR.open)) : ''}
  <section class="panel flush"><div class="panel-h"><h2>${CAR.show === 'old' ? `使っていない車（${old.length}台）` : `使っている車（${use.length}台）`}</h2><span class="sp"></span>
    <input type="search" id="carQ" class="carq" placeholder="呼び名・ナンバー・車名・部署で探す" value="${esc(CAR.q)}" aria-label="車を探す">
    <button class="btn sm ${CAR.show === 'old' ? '' : 'text'}" type="button" data-a="cCarShow" data-s="${CAR.show === 'old' ? 'use' : 'old'}">${CAR.show === 'old' ? '使っている車を見る' : `使っていない車（${old.length}）`}</button></div>
    <div class="dmtab"><table class="cartab"><thead><tr><th>呼び名・ナンバー</th><th>車名・型式</th><th>年式</th><th>使う部署</th><th>車検</th><th>自賠責</th><th>任意保険</th><th>知らせる部署・人</th><th></th></tr></thead>
    <tbody>${rows.map(c => `<tr class="${CAR.open === c.id ? 'hi' : ''}" id="car${c.id}"><td><b>${esc(c.label)}</b><span class="sub num">${esc(c.plate || '')}</span></td>
      <td>${esc(c.car_name || '')}<span class="sub">${esc(c.model_code || '')}</span></td><td class="num">${c.first_reg ? esc(c.first_reg.replace('-', '/')) : '<span class="muted">—</span>'}</td>
      <td>${esc(carDept(c.dept_id))}</td><td>${carDueCell(c, 'shaken')}</td><td>${carDueCell(c, 'jibai')}</td><td>${carDueCell(c, 'nini')}</td>
      <td class="small">${carWatchTxt(c)}</td><td><button class="btn sm" type="button" data-a="cCarOpen" data-id="${c.id}">開く</button></td></tr>`).join('')
      || `<tr><td colspan="9" class="muted">${q ? '見つかりません' : 'まだ登録されていません'}</td></tr>`}</tbody></table></div></section>`;
};

// ---- 詳しく見る（車検証の中身・写し・知らせる部署と人・知らせの様子）
function carDetail(c) {
  if (!c) return '';
  const fs = S.carFiles.filter(f => f.car_id === c.id);
  const als = S.carAlerts.filter(a => a.car_id === c.id).sort((a, b) => b.id - a.id);
  const cert = c.cert && typeof c.cert === 'object' ? Object.entries(c.cert).filter(([, v]) => v !== '' && v != null) : [];
  const row = (l, v) => `<tr><th>${l}</th><td>${v || '<span class="muted">—</span>'}</td></tr>`;
  const W = CAR.watch && CAR.watch.car === c.id ? CAR.watch : null;
  const grp = {}; als.forEach(a => { const k = `${a.what}|${a.due}|${a.stage}`; (grp[k] = grp[k] || []).push(a); });
  return `<section class="panel" id="carDet"><div class="panel-h"><h2>${icon('car')}${esc(c.label)}${c.plate ? `<span class="sub num">${esc(c.plate)}</span>` : ''}</h2>${c.status !== 'use' ? `<span class="lbl line">使っていない（${md(c.retired_on)}${c.retired_why ? `・${esc(c.retired_why)}` : ''}）</span>` : ''}<span class="sp"></span>
    ${c.status === 'use' ? `<button class="btn sm" type="button" data-a="cCarEdit" data-id="${c.id}">直す・期限を入れる</button><button class="btn sm text" type="button" data-a="cCarRetire" data-id="${c.id}">使わなくなった</button>`
      : `<button class="btn sm" type="button" data-a="cCarReuse" data-id="${c.id}">使う車に戻す</button>`}
    <button class="btn sm text" type="button" data-a="cCarClose">閉じる</button></div>
    <div class="cardet">
      <table class="kvt carkv">${row('車名', esc(c.car_name))}${row('型式', esc(c.model_code))}${row('車台番号', `<span class="num">${esc(c.chassis_no)}</span>`)}${row('年式（初度登録年月）', esc((c.first_reg || '').replace('-', '年') + (c.first_reg ? '月' : '')))}
        ${row('用途・自家用／事業用', esc(c.use_kind))}${row('乗車定員', c.seats ? `${c.seats}人` : '')}${row('置き場所', esc(c.place))}${row('使う部署', esc(carDept(c.dept_id)))}</table>
      <table class="kvt carkv">${row('車検（有効期間の満了する日）', carDueCell(c, 'shaken'))}${row('自賠責', carDueCell(c, 'jibai'))}${row('任意保険', `${carDueCell(c, 'nini')}${c.nini_co || c.nini_no ? `<span class="sub">${esc(c.nini_co)} ${esc(c.nini_no)}</span>` : ''}`)}
        ${row('メモ', esc(c.note).replace(/\n/g, '<br>'))}${row('最後に直した', `${fmtAt(c.updated_at)}・${esc(P(c.updated_by).name)}`)}</table>
    </div>
    <h3>車検証の中身${c.cert_src ? `<span class="sub">（${esc(c.cert_src)} から読み込んだ）</span>` : ''}</h3>
    ${cert.length ? `<details class="carcert"><summary>${cert.length}項目を見る</summary><table class="kvt carkv">${cert.map(([k, v]) => row(esc(k), esc(typeof v === 'object' ? JSON.stringify(v) : String(v)))).join('')}</table></details>`
      : '<p class="small muted">まだ読み込んでいません（「直す・期限を入れる」から、車検証閲覧アプリが書き出したファイルを読み込めます）。</p>'}
    <h3>写し（車検証・保険の証券など）</h3>
    <ul class="mini">${fs.map(f => `<li><span class="tdi">${icon('file')}</span><div class="x"><b>${esc(f.name)}</b><span>${CF_KIND[f.kind] || ''}・${fmtAt(f.at)}・${esc(P(f.by_id).name)}</span></div>
      <button class="btn sm text" type="button" data-a="cCarFOpen" data-id="${f.id}">${icon('file')}開く</button><button class="btn sm text" type="button" data-a="cCarFPeek" data-id="${f.id}">${icon('eye')}のぞく</button></li>`).join('') || '<li class="muted">まだありません</li>'}</ul>
    <div class="peek" id="carPeek" hidden></div>
    <form id="carFile" class="form row" data-id="${c.id}"><label class="f"><span class="fl">写しの種類</span><select id="cfKind">${Object.entries(CF_KIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
      <label class="f"><span class="fl">ファイル（PDF・写真、10MBまで）</span><input id="cfFile" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required></label>
      <div class="actbar inpanel"><span class="sp"></span><button class="btn" type="submit">${icon('new')}写しを足す</button></div></form>
    <p class="hint">付けた写しは外せません・差し替えられません（記録を消さない決まり）。新しい車検証は、新しい写しとして足してください。</p>
    <h3>知らせる部署・人</h3>
    ${W ? `<div class="carwatch">
        <div class="chips">${W.depts.map(id => `<span class="lbl turn">${esc(carDept(id))}（部署）<button type="button" class="x" data-a="cCarWDel" data-k="d" data-v="${id}" aria-label="外す">×</button></span>`).join('')}${W.staff.map(id => `<span class="lbl turn">${esc(P(id).name)}<button type="button" class="x" data-a="cCarWDel" data-k="s" data-v="${id}" aria-label="外す">×</button></span>`).join('') || ''}</div>
        <div class="row"><select id="cwDept"><option value="">部署を足す</option>${S.depts.filter(d => !W.depts.includes(d.id)).map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select>
          <select id="cwStaff"><option value="">人を足す</option>${(S.staffAll || S.staff).filter(s => !W.staff.includes(s.id)).map(s => `<option value="${s.id}">${esc(s.name)}（${esc(s.dept)}）</option>`).join('')}</select></div>
        <p class="hint">部署を選ぶと、その部署に所属する人全員に届きます（下の部署には届きません）。知らせを受ける人に見えるのは、呼び名・ナンバー・期限だけです。</p>
        <div class="actbar inpanel"><button class="btn" type="button" data-a="cCarWCancel">やめる</button><span class="sp"></span><button class="btn primary" type="button" data-a="cCarWSave">${icon('check')}残す</button></div></div>`
      : `<p>${carWatchTxt(c)} <button class="btn sm text" type="button" data-a="cCarWEdit" data-id="${c.id}">選び直す</button></p>`}
    <h3>知らせた記録と「確認しました」</h3>
    ${Object.keys(grp).length ? `<ul class="mini">${Object.entries(grp).map(([k, xs]) => { const [w, due, st] = k.split('|'); const seen = xs.filter(a => a.seen_at);
      return `<li><span class="tdi">${icon('bell')}</span><div class="x"><b>${CW[w]}（${slashDay(due)}）${st === 'over' ? '切れた' : st === '1m' ? '1か月前' : '2か月前'}の知らせ</b><span>${fmtAt(xs[0].at)}・確認 ${seen.length}／${xs.length}人${xs.some(a => a.closed_at && !a.seen_at) ? '（次の知らせ・新しい期限で閉じた分あり）' : ''}</span>
        <span class="small">${xs.map(a => `${esc(P(a.staff_id).name)}${a.seen_at ? `<span class="ok">✓</span>` : '<span class="muted">…</span>'}`).join('　')}</span></div></li>`; }).join('')}</ul>`
      : '<p class="small muted">まだ知らせていません（期限が近づくと届きます）。</p>'}
  </section>`;
}

// ---- 車検証閲覧アプリ（国土交通省）が書き出したファイルを読む：JSON・CSV（UTF-8）。項目の名前で探して、欄に入れる。
// 書き出しの項目の名前は国の仕様（別紙）どおりのはずだが、本物のファイルではまだ確かめていない（12/17）。見つからない欄は空のまま。
function carCsvRow(text) {
  const rows = []; let cur = [], v = '', q = false;
  for (let i = 0; i < text.length; i++) { const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { v += '"'; i++; } else q = false; } else v += ch; continue; }
    if (ch === '"') q = true; else if (ch === ',') { cur.push(v); v = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; cur.push(v); v = ''; rows.push(cur); cur = []; } else v += ch; }
  if (v !== '' || cur.length) { cur.push(v); rows.push(cur); }
  return rows.filter(r => r.some(x => x !== ''));
}
function carFlat(o, out = {}) {
  if (Array.isArray(o)) { o.forEach(x => carFlat(x, out)); return out; }
  if (o && typeof o === 'object') Object.entries(o).forEach(([k, v]) => { if (v && typeof v === 'object') carFlat(v, out); else if (!(k in out) || out[k] === '') out[k] = v == null ? '' : String(v); });
  return out;
}
const carNk = k => toHalf(k).replace(/[\s・_（）()「」]/g, '');
const ERA = { '令和': 2018, R: 2018, '5': 2018, '平成': 1988, H: 1988, '4': 1988, '昭和': 1925, S: 1925, '3': 1925 };
function carDateOf(flat, base, ym = false) {
  const ks = Object.keys(flat).filter(k => carNk(k).startsWith(carNk(base)));
  const pad = n => String(n).padStart(2, '0');
  const one = s => { s = toHalf(s || '').trim(); let m;
    if ((m = /^(\d{4})[\/.\-年]?(\d{1,2})[\/.\-月]?(\d{1,2})?日?$/.exec(s)) && +m[1] > 1900) return [+m[1], +m[2], m[3] ? +m[3] : 1];
    if ((m = /^(令和|平成|昭和|[RHS])\s*(\d{1,2}|元)[\/.\-年]\s*(\d{1,2})[\/.\-月]?\s*(\d{1,2})?日?$/.exec(s))) return [ERA[m[1]] + (m[2] === '元' ? 1 : +m[2]), +m[3], m[4] ? +m[4] : 1];
    return null; };
  for (const k of ks) { const r = one(flat[k]); if (r) return ym ? `${r[0]}-${pad(r[1])}` : `${r[0]}-${pad(r[1])}-${pad(r[2])}`; }
  // 元号・年・月・日が別の項目になっている形
  const part = suf => { const k = ks.find(x => carNk(x).endsWith(suf)); return k ? toHalf(flat[k]).trim() : ''; };
  const era = part('元号'), y = part('年'), mo = part('月'), d = part('日');
  if (!y || !mo) return '';
  let yy = +y.replace('元', '1'); if (!(yy > 1900)) { const e = ERA[era.replace(/\s/g, '')] ?? ERA[era.slice(0, 2)] ?? (yy < 100 && yy > 30 ? 1900 : 2000); yy = e + yy; }
  if (!(yy > 1900 && +mo >= 1 && +mo <= 12)) return '';
  return ym ? `${yy}-${pad(+mo)}` : (+d ? `${yy}-${pad(+mo)}-${pad(+d)}` : '');
}
function carFromCert(flat) {
  const nk = Object.fromEntries(Object.keys(flat).map(k => [carNk(k), k]));
  const get = (...names) => { for (const n of names) { const k = nk[carNk(n)]; if (k && String(flat[k]).trim()) return String(flat[k]).trim(); } return ''; };
  const find = (f, not) => { const k = Object.keys(flat).find(x => carNk(x).includes(carNk(f)) && !(not && not.test(carNk(x))) && String(flat[x]).trim()); return k ? String(flat[k]).trim() : ''; };
  return {
    plate: get('自動車登録番号又は車両番号', '自動車登録番号', '車両番号') || find('登録番号', /軽自動車識別/),
    car_name: get('車名'), model_code: get('型式'), chassis_no: get('車台番号') || find('車台番号'),
    seats: get('乗車定員') || find('乗車定員', /備考/),
    use_kind: [get('用途'), get('自家用・事業用の別', '自家用事業用の別')].filter(Boolean).join('・'),
    place: get('使用の本拠の位置'),
    shaken_to: carDateOf(flat, '有効期間の満了する日'),
    first_reg: carDateOf(flat, '初度登録年月', true) || carDateOf(flat, '初度検査年月', true),
  };
}
async function carReadCert(file) {
  if (file.size > 2 * 1024 * 1024) throw new Error('ファイルが大きすぎます（車検証のファイルは2MBまで）');
  let text = await file.text(); text = text.replace(/^\uFEFF/, '');
  let flat;
  if (/\.json$/i.test(file.name) || /^\s*[{[]/.test(text)) flat = carFlat(JSON.parse(text));
  else if (/\.csv$/i.test(file.name)) { const r = carCsvRow(text); if (r.length < 2) throw new Error('CSV に中身がありません'); flat = Object.fromEntries(r[0].map((h, i) => [h, r[1][i] ?? ''])); }
  else throw new Error('車検証閲覧アプリが書き出した JSON か CSV のファイルを選んでください');
  const keys = Object.keys(flat); if (!keys.length || keys.length > 400) throw new Error('車検証のファイルの形ではないようです');
  if (JSON.stringify(flat).length > 20000) throw new Error('中身が大きすぎます');
  return flat;
}

// ---- 登録・直す・使わなくなった の入れもの（1つだけ開く）
function carForm() {
  const f = CAR.form; if (!f) return '';
  const close = `<button class="btn" type="button" data-a="cCarFClose">やめる</button>`;
  if (f.mode === 'retire') {
    const c = S.cars.find(x => x.id === f.id);
    return `<section class="panel" id="carFormP"><h2>使わなくなった（${esc(c?.label || '')}）</h2><form id="carRet" class="form" data-id="${f.id}">
      <label class="f"><span class="fl">使わなくなった日</span><input id="crDay" type="date" required value="${todayYmd()}"></label>
      <label class="f wide"><span class="fl">わけ<span class="opt">なくてもよい</span></span><input id="crWhy" maxlength="200" placeholder="例：買い替えたので手放した"></label>
      <div class="actbar inpanel wide">${close}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}使っていない車にする</button></div></form>
      <p class="hint">消しません。「使っていない車」の一覧に残り、期限の知らせは止まります。</p></section>`;
  }
  const c = f.id ? S.cars.find(x => x.id === f.id) : null;
  const v = { ...(c || {}), ...(f.vals || {}) };
  const deptOpts = S.depts.map(d => `<option value="${d.id}" ${+v.dept_id === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
  const inp = (id, k, label, opt = '', attrs = '') => `<label class="f"><span class="fl">${label}${opt ? `<span class="opt">${opt}</span>` : ''}</span><input id="${id}" value="${esc(v[k] ?? '')}" ${attrs}></label>`;
  const imp = CAR.imp && CAR.imp.forId === (f.id || 0) ? CAR.imp : null;
  return `<section class="panel" id="carFormP"><h2>${c ? `車を直す・期限を入れる（${esc(c.label)}）` : '車を登録する'}</h2>
    <div class="carimp"><label class="f"><span class="fl">${icon('down')}車検証のファイルを読み込む<span class="opt">なくてもよい</span></span><input id="cfCert" type="file" accept=".json,.csv,application/json,text/csv"></label>
      <p class="hint">国土交通省の「車検証閲覧アプリ」で電子車検証を読み取り、書き出した JSON か CSV のファイルを選ぶと、下の欄に入ります（手で打たなくて済みます）。入った中身を確かめてから「残す」を押してください。${tri('（本物のファイルでは、まだ確かめていません）')}</p>
      ${imp ? `<p class="small"><span class="lbl ok sm">読み込みました</span> ${esc(imp.name)}：${imp.filled.length ? `${imp.filled.map(esc).join('・')} を入れました` : '<b>入れられる欄が見つかりませんでした</b>'}（中身は全部で${imp.n}項目、車検証の中身として残します）</p>` : ''}</div>
    <form id="carSave" class="form" data-id="${c ? c.id : ''}" data-t="${esc(c ? c.updated_at : '')}">
      ${inp('ccLabel', 'label', '呼び名', '', 'required maxlength="60" placeholder="例：送迎車1号"')}
      ${inp('ccPlate', 'plate', 'ナンバー（自動車登録番号）', '', 'maxlength="100" placeholder="例：鹿児島 300 あ 12-34"')}
      ${inp('ccName', 'car_name', '車名', '', 'maxlength="100"')}
      ${inp('ccModel', 'model_code', '型式', '', 'maxlength="100"')}
      ${inp('ccChassis', 'chassis_no', '車台番号', '', 'maxlength="100"')}
      ${inp('ccFirst', 'first_reg', '年式（初度登録年月）', '', 'type="month"')}
      ${inp('ccUse', 'use_kind', '用途・自家用／事業用', 'なくてもよい', 'maxlength="100" placeholder="例：乗用・自家用"')}
      ${inp('ccSeats', 'seats', '乗車定員（人）', 'なくてもよい', 'inputmode="numeric" maxlength="3"')}
      ${inp('ccPlace', 'place', '置き場所', 'なくてもよい', 'maxlength="100"')}
      <label class="f"><span class="fl">使う部署</span><select id="ccDept"><option value="">選ぶ</option>${deptOpts}</select></label>
      ${inp('ccShaken', 'shaken_to', '車検の期限（有効期間の満了する日）', '', 'type="date"')}
      ${inp('ccJibai', 'jibai_to', '自賠責の期限', '', 'type="date"')}
      ${inp('ccNiniCo', 'nini_co', '任意保険の会社', 'なくてもよい', 'maxlength="100"')}
      ${inp('ccNiniNo', 'nini_no', '任意保険の証券番号', 'なくてもよい', 'maxlength="100"')}
      ${inp('ccNini', 'nini_to', '任意保険の期限', '', 'type="date"')}
      <label class="f wide"><span class="fl">メモ<span class="opt">なくてもよい</span></span><textarea id="ccNote" rows="2" maxlength="2000">${esc(v.note || '')}</textarea></label>
      ${!c ? `<label class="f wide"><span class="fl">知らせる部署</span><select id="ccWDept"><option value="">あとで選ぶ</option>${S.depts.map(d => `<option value="${d.id}">${esc(d.name)}</option>`).join('')}</select><span class="sub">ほかの部署・人は、登録したあとの「知らせる部署・人」で足せます</span></label>` : ''}
      <div class="actbar inpanel wide">${close}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}${c ? '残す' : '登録する'}</button></div></form>
      ${c ? '<p class="hint">期限を新しくすると、その期限について出ている知らせは閉じます（次の期限が近づくとまた届きます）。</p>' : ''}</section>`;
}
const carFormVals = () => ({ label: $('#ccLabel').value, plate: $('#ccPlate').value, car_name: $('#ccName').value, model_code: $('#ccModel').value, chassis_no: $('#ccChassis').value,
  first_reg: $('#ccFirst').value, use_kind: $('#ccUse').value, seats: toHalf($('#ccSeats').value), place: $('#ccPlace').value, dept_id: $('#ccDept').value,
  shaken_to: $('#ccShaken').value, jibai_to: $('#ccJibai').value, nini_co: $('#ccNiniCo').value, nini_no: $('#ccNiniNo').value, nini_to: $('#ccNini').value, note: $('#ccNote').value });
const carOpenForm = form => { CAR.form = form; if (!form || form.mode !== 'imp') CAR.imp = null; render(); setTimeout(() => $('#carFormP')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); };
const carFileUrl = async f => {
  if (/^sample\//.test(f.path)) return new URL(f.path, location.href).href;   // 見本（架空）
  const { data, error } = await sb.storage.from(CAR_BUCKET).createSignedUrl(f.path, 300, { download: dlName(f.name) });
  return error || !data ? null : data.signedUrl;
};

// ---- ポップアップ（自分あての知らせ）。画面を開いたときに1回出す。「あとで」で閉じても、次に開いたときにまた出る
function carPopHtml(list) {
  return `<div class="carpop" role="dialog" aria-modal="true" aria-labelledby="carPopH"><div class="cpbox">
    <h2 id="carPopH">${icon('car')}車検・保険の期限のお知らせ</h2>
    <p class="small muted">担当の車の期限が近づいています（または切れています）。確かめたら「確認しました」を押してください。押すまで、画面を開くたびに出ます。</p>
    <ul class="cplist">${list.map(a => `<li class="${a.stage === 'over' || a.stage === '1m' ? 'hot' : ''}"><span class="lbl ${CST[a.stage][0]} sm">${CST[a.stage][1]}</span><div>${carPopText(a)}</div>
      ${a.seen_at ? `<span class="lbl ok sm">確認済み</span>` : `<button class="btn sm primary" type="button" data-a="cPopSeen" data-id="${a.id}">確認しました</button>`}</li>`).join('')}</ul>
    <div class="actbar inpanel">${list.some(a => !a.seen_at) && list.length > 1 ? `<button class="btn" type="button" data-a="cPopSeenAll">全部 確認しました</button>` : ''}<span class="sp"></span>
      ${carOn() ? '<button class="btn text" type="button" data-a="cPopGo">車両管理を開く</button>' : ''}<button class="btn" type="button" data-a="cPopClose">${list.some(a => !a.seen_at) ? 'あとで' : '閉じる'}</button></div>
    </div></div>`;
}
function carPopShow(list) {
  carPopHide();
  if (!list.length) return;
  const el = document.createElement('div'); el.id = 'carPopWrap'; el.innerHTML = carPopHtml(list); document.body.appendChild(el);
  setTimeout(() => el.querySelector('button.primary, button')?.focus(), 30);
}
function carPopHide() { document.getElementById('carPopWrap')?.remove(); }
// 画面を開いた（ログインした・読み直した）ときに出す
function carPopAuto() {
  if (CAR.popDone || !S.carReady || !S.me) return; CAR.popDone = true;
  const l = carMyPops(); if (l.length) carPopShow(l);
}
// ホームの上：まだ「確認しました」を押していない知らせ
function carHomeAlert() {
  if (!S.carReady || !S.me) return '';
  const l = carMyPops(); if (!l.length) return '';
  return `<section class="alert back"><span class="ai">${icon('car')}</span><div class="ax"><b>車検・保険の期限のお知らせが ${l.length}件 あります</b><p>${l.slice(0, 2).map(a => `${esc(a.label)}の${CW[a.what]}（${slashDay(a.due)}）`).join('・')}${l.length > 2 ? ' ほか' : ''}</p></div><button class="btn" type="button" data-a="cPopOpen">見る</button></section>`;
}

document.addEventListener('input', e => { if (e.target.id === 'carQ') { CAR.q = e.target.value; const p = e.target.selectionStart; render(); const q = $('#carQ'); if (q) { q.focus(); try { q.setSelectionRange(p, p); } catch (_) {} } } });
document.addEventListener('change', async e => {
  if (e.target.id === 'cfCert') {
    const file = e.target.files[0]; if (!file) return;
    let flat; try { flat = await carReadCert(file); } catch (er) { toast(`読み込めませんでした：${er.message || er}`); e.target.value = ''; return; }
    const got = carFromCert(flat), cur = carFormVals(), lab = { plate: 'ナンバー', car_name: '車名', model_code: '型式', chassis_no: '車台番号', seats: '乗車定員', use_kind: '用途', place: '置き場所', shaken_to: '車検の期限', first_reg: '年式' };
    const filled = Object.keys(lab).filter(k => got[k]);
    const vals = { ...cur, ...Object.fromEntries(filled.map(k => [k, got[k]])) };
    if (!vals.label && got.plate) vals.label = got.plate;
    CAR.imp = { forId: CAR.form?.id || 0, name: file.name, n: Object.keys(flat).length, filled: filled.map(k => lab[k]), cert: flat };
    CAR.form = { ...(CAR.form || { mode: 'edit' }), vals }; render();
    setTimeout(() => $('#carFormP')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    return;
  }
  if (e.target.id === 'cwDept' || e.target.id === 'cwStaff') {
    const W = CAR.watch; if (!W || !e.target.value) return;
    if (e.target.id === 'cwDept') W.depts.push(+e.target.value); else W.staff.push(e.target.value);
    render();
  }
});
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a, d = t.dataset;
  if (a === 'goLink' && /^car:\d+$/.test(d.link || '')) {   // ベルのお知らせから
    const id = +d.link.split(':')[1]; S.notesOpen = false;
    if (carOn()) { go('car'); CAR.open = id; CAR.form = null; render(); setTimeout(() => $('#carDet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); return; }
    renderNotes?.();
    const mine = (S.carAlerts || []).filter(x => x.staff_id === S.me.id && x.car_id === id && !x.closed_at);
    if (mine.length) carPopShow(mine); else toast('この知らせは、新しい期限が入ったので閉じました');
    return;
  }
  if (!/^c(Car|Pop)/.test(a)) return;
  if (a === 'cPopOpen') { carPopShow(carMyPops()); return; }
  if (a === 'cPopClose') { carPopHide(); return; }
  if (a === 'cPopGo') { carPopHide(); go('car'); return; }
  if (a === 'cPopSeen' || a === 'cPopSeenAll') {
    const ok = await rpc('car_alert_seen', { p_id: a === 'cPopSeen' ? +d.id : null }, '確認しました');
    if (!ok) return;
    const left = carMyPops(); if (left.length) carPopShow(left); else carPopHide();
    return;
  }
  if (!carOn()) return;
  if (a === 'cCarNew') { CAR.open = null; carOpenForm({ mode: 'edit', id: null }); return; }
  if (a === 'cCarEdit') { carOpenForm({ mode: 'edit', id: +d.id }); return; }
  if (a === 'cCarRetire') { carOpenForm({ mode: 'retire', id: +d.id }); return; }
  if (a === 'cCarFClose') { CAR.form = null; CAR.imp = null; render(); return; }
  if (a === 'cCarReuse') { await rpc('car_reuse', { p_car: +d.id }, '使う車に戻しました'); return; }
  if (a === 'cCarShow') { CAR.show = d.s; render(); return; }
  if (a === 'cCarOpen') { CAR.open = +d.id; CAR.watch = null; render(); setTimeout(() => $('#carDet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); return; }
  if (a === 'cCarClose') { CAR.open = null; CAR.watch = null; render(); return; }
  if (a === 'cCarWEdit') { const ws = S.carWatch.filter(w => w.car_id === +d.id); CAR.watch = { car: +d.id, depts: ws.filter(w => w.dept_id).map(w => w.dept_id), staff: ws.filter(w => w.staff_id).map(w => w.staff_id) }; render(); return; }
  if (a === 'cCarWDel') { const W = CAR.watch; if (!W) return; if (d.k === 'd') W.depts = W.depts.filter(x => x !== +d.v); else W.staff = W.staff.filter(x => x !== d.v); render(); return; }
  if (a === 'cCarWCancel') { CAR.watch = null; render(); return; }
  if (a === 'cCarWSave') { const W = CAR.watch; if (!W) return;
    const ok = await rpc('car_watch_set', { p_car: W.car, p_depts: W.depts, p_staff: W.staff }, '知らせる部署・人を残しました'); if (ok) { CAR.watch = null; render(); } return; }
  if (a === 'cCarFOpen') { const f = S.carFiles.find(x => x.id === +d.id); if (!f) return;
    const w = blankWin(); const url = await carFileUrl(f);
    if (!url) { w?.close(); toast('写しを開けませんでした'); return; }
    if (w) w.location.href = url; else location.href = url; return; }
  if (a === 'cCarFPeek') { const f = S.carFiles.find(x => x.id === +d.id); if (!f) return;
    let blob = null;
    if (/^sample\//.test(f.path)) { const r = await fetch(f.path).catch(() => null); blob = r && r.ok ? await r.blob() : null; }
    else { const { data } = await sb.storage.from(CAR_BUCKET).download(f.path); blob = data; }
    if (!blob) { toast('写しを読めませんでした'); return; }
    showPeek(blob, f.name, $('#carPeek')); return; }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (!/^car(Save|Ret|File)$/.test(f.id)) return;
  e.preventDefault();
  if (f.id === 'carRet') { const ok = await rpc('car_retire', { p_car: +f.dataset.id, p_on: $('#crDay').value || null, p_why: $('#crWhy').value }, '使っていない車にしました'); if (ok) { CAR.form = null; render(); } return; }
  if (f.id === 'carSave') {
    const id = f.dataset.id ? +f.dataset.id : null, v = carFormVals();
    const p = { ...v, _t: f.dataset.t || '' };
    const imp = CAR.imp && CAR.imp.forId === (id || 0) ? CAR.imp : null;
    if (imp) { p.cert = imp.cert; p.cert_src = imp.name; }
    const wd = !id && $('#ccWDept') ? +$('#ccWDept').value || null : null;
    const ok = await rpc('car_save', { p_id: id, p }, id ? '残しました' : '登録しました');
    if (!ok) return;
    const nid = ok.data;
    if (wd) await rpc('car_watch_set', { p_car: nid, p_depts: [wd], p_staff: [] }, null);
    CAR.form = null; CAR.imp = null; CAR.open = nid; render();
    setTimeout(() => $('#carDet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
    return;
  }
  if (f.id === 'carFile') {
    const car = +f.dataset.id, file = $('#cfFile').files[0]; if (!file) return;
    const ext = /\.pdf$/i.test(file.name) ? 'pdf' : /\.jpe?g$/i.test(file.name) ? 'jpg' : /\.png$/i.test(file.name) ? 'png' : null;
    if (!ext) { toast('PDF か写真（JPEG・PNG）を選んでください'); return; }
    if (file.size > MAX_FILE) { toast('大きすぎます（1つ10MBまで）'); return; }
    const mime = ext === 'pdf' ? 'application/pdf' : ext === 'jpg' ? 'image/jpeg' : 'image/png';
    const why = await inspectFile(file, { ext, mime }).catch(() => null);
    if (why) { toast(`「${file.name}」は付けられません：${why}`); return; }
    const path = `car/${car}/${crypto.randomUUID()}.${ext}`;
    const up = await sb.storage.from(CAR_BUCKET).upload(path, await file.arrayBuffer(), { contentType: mime, upsert: false });
    if (up.error) { toast(`写しを置けませんでした（${up.error.message || 'つながりませんでした'}）`); return; }
    const ok = await rpc('car_file_add', { p_car: car, p_kind: $('#cfKind').value, p_path: path, p_name: file.name }, '写しを足しました');
    if (!ok) sb.storage.from(CAR_BUCKET).remove([path]).then(() => {});
    return;
  }
});

// 「期限が近い」（上の帯・ホーム）：車両管理の人に、車検・保険の期限（知らせの段に入ったもの。切れて60日まで）
window.EXTRA_DUE = window.EXTRA_DUE || [];
window.EXTRA_DUE.push(() => !carOn() ? [] : S.cars.filter(c => c.status === 'use').flatMap(c => CW_KEYS.map(w => [w, carDue(c, w)])
  .filter(([w, due]) => carStage(w, due) && daysTo(due) >= -60)
  .map(([w, due]) => ({ ic: 'car', kind: '車両管理', title: `${c.label}の${CW[w]}`, attr: `data-a="goLink" data-link="car:${c.id}"`, left: daysTo(due), sub: `${esc(c.plate || '')}・${md(due)}まで` }))));
// ---------------------------------------------------------------- 値段の確かめ（AI）（12/18 あがさん）
// 購入伝票（物品購入）の品を、AI（Claude）がネット通販で探し、いくつかの店の値段と比べた参考を出す。承認とは別の画面で、承認の画面は何も変えない。
// 使えるのは「値段の確かめ（AI）」（price）を付けた人だけ（はじめは全体の管理者だけ。財務部長などに全体の管理者が付ける）、見られる購入伝票だけ。
// 置き場所は「その他」の担当の画面。AI のキーがまだないお試し版では、見本の結果で動く（調べた記録は残さない）。
const PRC = { list: null, loading: false, err: '', open: null, res: {}, running: 0, sample: {} };
const priceOn = () => can('price') && !featOff('price');
const PST = { wait: ['wait', '申請中'], ok: ['ok', '決裁済み'], back: ['back', '差し戻し中'] };
const PV = { '安い': 'info', 'ふつう': 'ok', 'やや高め': 'wait', '高め': 'back', '見つからない': 'line' };
const USD_JPY = 160;   // 費用の見込みを円で出すときの目安（仮。1ドル160円）
const prItems = v => { let o = {}; try { o = JSON.parse(v || '{}'); } catch (_) { /* 読めない */ } if (Array.isArray(o)) o = { rows: o }; return { mode: o.mode === 'ex' ? 'ex' : 'in', rows: (o.rows || []).filter(r => String(r.name || '').trim()) }; };
const prUnitIn = (r, mode) => { const p = Number(String(r.price ?? '').replace(/[^0-9.]/g, '')) || 0; return mode === 'ex' ? p + Math.floor(p * (Number(r.rate || 10) / 100)) : p; };
const prVerdict = v => `<span class="lbl ${PV[v] || 'line'} sm">${esc(v || '—')}</span>`;
const prSafeUrl = u => /^https?:\/\//.test(u || '') ? u : '';
// 結果の中の数は、数として読めるものだけを使う（AI の窓口を通らずに残された結果でも、画面に字や仕掛けが入らないように）
const prNum = v => { const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; return Number.isFinite(n) ? n : null; };
const prSafeItem = it => { it = it && typeof it === 'object' ? it : {};
  return { no: prNum(it.no), name: String(it.name ?? ''), verdict: String(it.verdict ?? ''), same: !!it.same, note: String(it.note ?? ''),
    unit_in: prNum(it.unit_in), qty: prNum(it.qty), mid: prNum(it.mid), diff_pct: prNum(it.diff_pct),
    offers: (Array.isArray(it.offers) ? it.offers : []).map(o => (o = o && typeof o === 'object' ? o : {}, { shop: String(o.shop ?? ''), title: String(o.title ?? ''),
      price: prNum(o.price), tax: String(o.tax ?? ''), ship: String(o.ship ?? ''), url: typeof o.url === 'string' ? o.url : '', same: !!o.same })) }; };

async function priceLoad() {
  if (PRC.loading) return; PRC.loading = true; PRC.err = '';
  const { data, error } = await sb.rpc('price_list');
  PRC.loading = false;
  if (error) { PRC.err = error.message || '読めませんでした'; PRC.list = { rows: [] }; } else PRC.list = data || { rows: [] };
  if (S.view === 'price') render();
}
async function priceLoadOne(id) {
  const { data, error } = await sb.rpc('price_results', { p_ringi: id });
  PRC.res[id] = error ? { err: error.message } : data || [];
  if (S.view === 'price') render();
}

// 見本の結果（AI のキーがないとき）：伝票の明細から、それらしい3店の値段を作る（架空。記録には残さない）
function priceSample(row) {
  const { mode, rows } = prItems(row.items);
  return { sample: true, result: { summary: '見本です（AI のキーが入ると、本物の検索の結果が出ます）', quote_note: '', files_read: 0, files_skipped: [], dropped: 0,
    items: rows.map((r, i) => { const u = prUnitIn(r, mode), k = [0.86, 0.95, 1.08][i % 3], mid = Math.round(u * k / 10) * 10, diff = mid ? Math.round((u - mid) / mid * 1000) / 10 : null;
      return { no: i + 1, name: r.name, qty: Number(r.qty) || 0, unit_in: u, mid, diff_pct: diff, same: true, note: '見本（架空）',
        verdict: diff === null ? '見つからない' : diff <= -10 ? '安い' : diff <= 10 ? 'ふつう' : diff <= 30 ? 'やや高め' : '高め',
        offers: [['見本の店A', 0.92], ['見本の店B', 1.0], ['見本の店C', 1.07]].map(([shop, f]) => ({ shop, title: r.name, price: Math.round(mid * f / 10) * 10, tax: '込', ship: '不明', url: '', same: true })) }; }) },
    searches: 0, usd: 0 };
}

function priceResultHtml(c, sample) {
  const R = c.result || {};
  if (c.state === 'run') return `<p class="muted">${icon('clock')}調べている最中です（1〜2分かかります）。少し待ってから「開き直す」を押してください。</p>`;
  if (c.state === 'err') return `<div class="alert warn"><div class="ax"><b>うまく調べられませんでした</b><p>${esc(c.err || '')}</p></div></div>`;
  return `${R.summary ? `<p><b>${esc(R.summary)}</b></p>` : ''}
    ${R.quote_note ? `<div class="alert warn"><div class="ax"><b>見積書と明細の違い（AI の読み取り）</b><p>${esc(R.quote_note)}</p></div></div>` : ''}
    ${(Array.isArray(R.items) ? R.items : []).map(prSafeItem).map(it => `<div class="prit">
      <div class="row prhd"><b>${it.no ? `${it.no}. ` : ''}${esc(it.name)}</b>${prVerdict(it.verdict)}${it.mid && !it.same ? '<span class="lbl line sm">似た品で比べた</span>' : ''}</div>
      <table class="kvt"><tbody>
        <tr><th>伝票の単価（税込）</th><td class="num">${yen(it.unit_in)}${it.qty ? `<span class="sub">× ${esc(String(it.qty))}</span>` : ''}</td></tr>
        <tr><th>ネットの値段（まん中）</th><td class="num">${it.mid ? yen(it.mid) : '<span class="muted">見つからない</span>'}</td></tr>
        <tr><th>差</th><td class="num">${it.diff_pct == null ? '—' : `${it.diff_pct > 0 ? '+' : ''}${it.diff_pct}%（伝票のほうが${it.diff_pct > 0 ? '高い' : it.diff_pct < 0 ? '安い' : '同じ'}）`}</td></tr>
      </tbody></table>
      ${it.offers.length ? `<div class="dtable"><table><thead><tr><th>店</th><th>ページの品名</th><th class="r">値段</th><th>送料</th><th></th></tr></thead><tbody>
        ${it.offers.map(o => `<tr><td>${esc(o.shop)}${o.same ? '' : '<span class="sub">似た品</span>'}</td><td>${esc(o.title)}</td><td class="r num">${yen(o.price)}<span class="sub">税${esc(o.tax)}</span></td><td>${esc(o.ship || '')}</td>
          <td>${prSafeUrl(o.url) ? `<a href="${esc(prSafeUrl(o.url))}" target="_blank" rel="noopener noreferrer nofollow">ページを開く</a>` : '<span class="muted">—</span>'}</td></tr>`).join('')}
      </tbody></table></div>` : ''}
      ${it.note ? `<p class="small muted">${esc(it.note)}</p>` : ''}</div>`).join('')}
    <p class="small muted">${sample ? '見本（架空）です。' : `検索 ${prNum(c.searches) || 0}回・費用の見込み 約${Math.max(1, Math.round((Number(c.usd) || 0) * USD_JPY))}円（1ドル${USD_JPY}円で計算）・${fmtDay(c.at)} ${esc(P(c.by).name || '')}が調べた。`}
      ${prNum(R.files_read) ? `添付 ${prNum(R.files_read)}つを読みました。` : ''}${Array.isArray(R.files_skipped) && R.files_skipped.length ? `読めなかった添付：${esc(R.files_skipped.map(String).join('・'))}（PDF と写真だけ読みます）。` : ''}
      ${prNum(R.dropped) ? `検索に出てこなかった値段 ${prNum(R.dropped)}件は外しました。` : ''}</p>`;
}

VIEWS.price = function () {
  if (!priceOn()) return VIEWS.home();
  if (!PRC.list) { priceLoad(); return pageHead('値段の確かめ（AI）', '読み込んでいます…'); }
  const L = PRC.list, rows = L.rows || [];
  const open = rows.find(r => r.id === PRC.open);
  if (open && !PRC.res[open.id] && !PRC.sample[open.id]) priceLoadOne(open.id);
  const lst = open ? (PRC.sample[open.id] ? [PRC.sample[open.id]] : (Array.isArray(PRC.res[open.id]) ? PRC.res[open.id] : [])) : [];
  return `${pageHead('値段の確かめ（AI）', `購入伝票の品を、AI（Claude）がネット通販で探して、いくつかの店の値段と比べます。<b>AI の参考です。決めるのは承認する人です。</b>ネットの値段は、送料・数量・保守の有無・医療機器の届け出などで変わります。目安（安い・ふつう・やや高め・高め）は、ネットのまん中の値段との差で決めています${tri('（目安の線は仮）')}。承認の画面と回る順番は何も変わりません。`,
    `${aiBadge()}<button class="btn" type="button" data-a="prReload">開き直す</button>`)}
  ${PRC.err ? `<div class="alert warn"><div class="ax"><p>${esc(PRC.err)}</p></div></div>` : ''}
  <p class="small muted">今月調べた回数：病院全体で <b class="num">${L.month_n ?? 0}</b> 回（上限 ${L.month_max ?? '—'} 回。上限は全体の管理者が変えられます）。AI に送るのは件名・明細・区分・商品区分・添付（PDF と写真）だけで、申請した人の名前は送りません。</p>
  ${open ? `<section class="panel" id="prDet"><div class="row"><h2>${esc(open.doc_no || '')} ${esc(open.title)}</h2><button class="btn text" type="button" data-a="prClose">一覧に戻る</button></div>
    <p class="small"><span class="lbl ${PST[open.status]?.[0] || 'line'} sm">${PST[open.status]?.[1] || esc(open.status)}</span> 金額 ${yen(open.amount)}${open.files ? `・添付 ${open.files}` : ''}
      <button class="btn text" type="button" data-open="${open.id}">申請を開く</button></p>
    <div class="row"><button class="btn primary" type="button" data-a="prRun" data-id="${open.id}" ${PRC.running ? 'disabled' : ''}>${icon('spark')}${PRC.running === open.id ? 'AI が調べています…（1〜2分）' : lst.length ? 'もう一度調べる' : 'AI で調べる'}</button>
      <span class="small muted">1回で検索は6回まで・費用は1件 約10〜40円の見込み（品の数しだい）</span></div>
    ${lst.length ? lst.map((c, i) => `<div class="prres ${i ? 'old' : ''}">${i ? `<h3 class="small muted">前に調べた結果（${fmtDay(c.at)}）</h3>` : ''}${priceResultHtml(c, !!c.sample)}</div>`).join('') : PRC.res[open.id]?.err ? `<p class="neg">${esc(PRC.res[open.id].err)}</p>` : '<p class="muted">まだ調べていません。</p>'}
  </section>` : ''}
  <section class="panel"><h2>見られる購入伝票（新しい順）</h2>
  ${rows.length ? `<div class="dtable"><table><thead><tr><th>番号</th><th>件名</th><th class="r">金額</th><th>状況</th><th>最後に調べた結果</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr class="${r.id === PRC.open ? 'sel' : ''}"><td class="num">${esc(r.doc_no || '')}</td><td>${esc(r.title)}${r.my_turn ? '<span class="lbl info sm">あなたの番</span>' : ''}<span class="sub">${esc(r.kubun || '')}${r.files ? `・添付 ${r.files}` : ''}</span></td>
      <td class="r num">${yen(r.amount)}</td><td><span class="lbl ${PST[r.status]?.[0] || 'line'} sm">${PST[r.status]?.[1] || esc(r.status)}</span></td>
      <td>${r.last ? (r.last.state === 'ok' ? (r.last.marks || []).map(prVerdict).join('') : r.last.state === 'run' ? '調べている最中' : 'うまくいかなかった') + `<span class="sub">${fmtDay(r.last.at)}</span>` : '<span class="muted">まだ</span>'}</td>
      <td><button class="btn" type="button" data-a="prOpen" data-id="${r.id}">開く</button></td></tr>`).join('')}
  </tbody></table></div>` : emptyArt('見られる購入伝票はありません')}</section>`;
};

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a; if (!/^pr(Open|Close|Run|Reload)$/.test(a)) return;
  if (!priceOn()) return;
  if (a === 'prReload') { PRC.list = null; PRC.res = {}; render(); return; }
  if (a === 'prClose') { PRC.open = null; render(); return; }
  if (a === 'prOpen') { PRC.open = +t.dataset.id; render(); setTimeout(() => $('#prDet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); return; }
  if (a === 'prRun') {
    const id = +t.dataset.id, row = (PRC.list?.rows || []).find(r => r.id === id); if (!row || PRC.running) return;
    PRC.running = id; render();
    const res = await aiCall({ kind: 'price', ringi: id });
    PRC.running = 0;
    if (res.sample) { PRC.sample[id] = { ...priceSample(row), state: 'ok', at: new Date().toISOString() }; toast('見本の結果を出しました（AI のキーが入ると本物で調べます）'); }
    else if (res.error) { toast(res.error); delete PRC.sample[id]; }
    else { delete PRC.sample[id]; toast(`調べました（検索 ${res.searches}回・約${Math.max(1, Math.round((res.usd || 0) * USD_JPY))}円）`); }
    PRC.list = null; delete PRC.res[id]; render();
  }
});
// ---------------------------------------------------------------- 院内メール（12/2 あがさん）
// 職員どうしだけのかんたんなメール。返信はひとつながりで見える。見られるのは、送った人と受け取った人だけ。
// 例外は「メールの管理者」＝全体の管理者（ほかの人は SQL Editor でしか付けられない）。見るだけで、見たことは記録に残る。
const MAIL_BUCKET = 'mail-files';
const ML = { tab: 'in', q: '', open: null, nw: null, rp: { body: '', all: false }, pick: [], rpPick: [], adm: null, admWho: '', admOpen: null };
const mRoot = m => m.root_id || m.id;
const mAt = m => m.send_at || m.at;
const mWaiting = m => m.send_at && Date.parse(m.send_at) > Date.now();
const mFlag = (r, k) => (S.mailFlags || []).some(x => x.root_id === r && x.staff_id === S.me.id && x[k]);
const REACTS = [['確認しました', 'check'], ['了解', 'check'], ['ありがとう', 'star'], ['確認します', 'eye']];
// 12/16 伝言メモ・簡易連絡（見本）。12/17 あがさん：呼び名は「部署簡易連絡」で、同じ部署の中だけに送れる。伝言メモは部署簡易連絡に合体
//   （書く画面の「電話の伝言として書く」で用件・だれから・電話番号・受けた時刻の欄が付く）。前に送った伝言メモはそのまま読める。伝言の用件は選ぶだけ
const MEMO_WHAT = ['電話がありました', '折り返し電話をお願いします', 'また電話するそうです', '来られました（来客）', '伝言があります'];
const KIND_LBL = { memo: '伝言', chat: '部署簡易連絡' };
const kindTag = k => KIND_LBL[k] ? `<span class="mkind ${k}">${icon(k === 'memo' ? 'chat' : 'mega')}${KIND_LBL[k]}</span>` : '';
// 一覧・見出しに出す題名（部署簡易連絡は題名がないので、いちばん新しい文の1行目。電話の伝言なら用件）
const thTitle = th => th.list[0].kind === 'chat' ? (th.last.body || '').split('\n')[0].slice(0, 40) || (th.last.memo?.what ? `電話の伝言：${th.last.memo.what}` : '') || '（ファイル）' : th.subject;
// 部署簡易連絡を送れる相手：同じ部署（職員の所属が同じ）の人だけ（12/17 あがさん）
const sameDept = id => { const p = S.staff.find(s => s.id === id); return !!p && p.dept_id === S.me.dept_id; };
const deptNames = ids => (ids || []).map(id => deptById(id)?.name || '').filter(Boolean);
// たのまれたこと（自分あてで、まだ済んでいない「やること」）
const mailTodoMine = () => (S.mails || []).filter(m => m.todo && (S.mailTo || []).some(t => t.mail_id === m.id && t.staff_id === S.me.id && !t.done_at));
const mTo = id => (S.mailTo || []).filter(t => t.mail_id === id);
const mUnreadTo = m => (S.mailTo || []).some(t => t.mail_id === m.id && t.staff_id === S.me.id && !t.read_at);
// ひとつながりごとにまとめる（新しい順）
function mailThreads(src) {
  const ms = src ? src.mails : (S.mails || []), by = {};
  ms.forEach(m => (by[mRoot(m)] = by[mRoot(m)] || []).push(m));
  return Object.entries(by).map(([r, list]) => { list.sort((a, b) => a.id - b.id); const last = list[list.length - 1];
    return { root: +r, list, last, subject: (list.find(x => x.id === +r) || list[0]).subject, at: mAt(last) }; }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
}
const mailUnreadN = () => S.mailReady ? new Set((S.mails || []).filter(mUnreadTo).map(mRoot)).size : 0;
const mWho = id => { const p = P(id); return p.dept ? `${p.name}（${p.dept}）` : p.name; };
const mNames = ids => { const n = ids.map(mWho); return n.length > 3 ? `${n.slice(0, 3).join('・')} ほか${n.length - 3}人` : n.join('・'); };
function mailParties(th) {   // このつながりに出てくる人（自分を除く）
  const s = new Set(); th.list.forEach(m => { s.add(m.from_id); mTo(m.id).forEach(t => s.add(t.staff_id)); }); s.delete(S.me.id); return [...s];
}
function mailFilesHtml(id, admin) {
  const fs = (admin ? ML.adm?.mail_files || [] : S.mailFiles || []).filter(f => f.mail_id === id);
  return fs.length ? `<ul class="mfiles">${fs.map(f => `<li><button type="button" class="fn link" data-a="mailFile" data-p="${esc(f.path)}" data-n="${esc(f.name)}">${icon(/^image/.test(f.mime) ? 'img' : 'file')}${esc(f.name)}</button><span class="fs num">${kb(f.size)}</span>${canPeek(f.name) ? `<button type="button" class="btn sm text" data-a="mailPeek" data-p="${esc(f.path)}" data-n="${esc(f.name)}">${icon('eye')}のぞく</button>` : ''}</li>`).join('')}</ul>` : '';
}
function memoCard(m) {
  const x = m.memo || {};
  return `<div class="mmemo"><div class="mmemoh">${icon('chat')}<b>伝言メモ</b></div><dl>
    <dt>用件</dt><dd><b>${esc(x.what || '')}</b></dd>
    ${x.who ? `<dt>だれから</dt><dd>${esc(x.who)}</dd>` : ''}${x.tel ? `<dt>電話番号</dt><dd class="num">${esc(x.tel)}</dd>` : ''}
    ${x.at ? `<dt>受けた時刻</dt><dd class="num">${esc(x.at.replace('T', ' '))}</dd>` : ''}
    <dt>受けた人</dt><dd>${esc(P(m.from_id).name)}</dd></dl></div>`;
}
function mailMsgHtml(m, to, admin) {
  const mine = m.from_id === S.me.id && !admin, rd = to.filter(t => t.read_at).length;
  if (m.kind === 'chat') return `<article class="mmsg chat ${mine ? 'mine' : ''}" id="mm${m.id}"><div class="mchath"><b>${esc(P(m.from_id).name)}</b>${deptNames(m.depts).length ? `<span class="sub">→ ${esc(deptNames(m.depts).map(x => x + 'あて').join('・'))}（${to.length}人）</span>` : ''}<span class="sub num">${fmtAt(mAt(m))}</span></div>
    ${m.memo ? memoCard(m) : ''}${m.body ? `<div class="mbub">${esc(m.body)}</div>` : ''}${mailFilesHtml(m.id, admin)}${mailReactHtml(m, to, admin)}
    ${mine ? chatSeenHtml(m, to) : ''}</article>`;
  return `<article class="mmsg ${mine ? 'mine' : ''}" id="mm${m.id}"><div class="mmh"><span class="av sm">${esc(P(m.from_id).name.slice(0, 1))}</span><div class="mmw"><b>${esc(P(m.from_id).name)}<small class="mdept">${esc([P(m.from_id).dept, P(m.from_id).title].filter(Boolean).join('・'))}</small></b><span class="sub">あて：${esc(deptNames(m.depts).length ? deptNames(m.depts).map(x => x + 'あて').join('・') + `（${to.length}人）` : mNames(to.map(t => t.staff_id)))}</span></div><span class="sub num">${fmtAt(mAt(m))}</span></div>
    ${mWaiting(m) && !admin ? `<div class="mwait">${icon('clock')}<span>${fmtAt(m.send_at)}に送ります（それまで相手には見えません）</span><button type="button" class="btn sm text danger" data-a="mailUnsend" data-id="${m.id}">送るのをやめる</button></div>` : ''}
    ${m.ringi_id ? `<button type="button" class="mringi" data-open="${m.ringi_id}">${icon('doc')}申請：${esc(S.ringi.find(r => r.id === m.ringi_id)?.title || `No.${m.ringi_id}`)}${icon('chevr')}</button>` : ''}
    ${m.todo ? mailTodoHtml(m, to, admin) : ''}
    ${m.kind === 'memo' ? memoCard(m) : ''}${m.body ? `<div class="mmb">${esc(m.body)}</div>` : ''}${mailFilesHtml(m.id, admin)}
    ${mailReactHtml(m, to, admin)}
    ${mine ? `<div class="mrd sub" title="${esc(to.map(t => `${mWho(t.staff_id)}：${t.read_at ? fmtAt(t.read_at) + 'に読みました' : 'まだ'}`).join('\n'))}">${icon('eye')}${to.length === 1 ? (rd ? `${fmtAt(to[0].read_at)}に読まれました` : 'まだ読まれていません') : `読んだ人 ${rd}／${to.length}人`}</div>` : ''}</article>`;
}
// 12/17 部署簡易連絡を送った人に：見た人（開いた人）・「確認しました」を押した人・まだの人を名前で並べる
function chatSeenHtml(m, to) {
  const ck = new Set((S.mailReact || []).filter(x => x.mail_id === m.id && x.kind === '確認しました').map(x => x.staff_id));
  const nm = t => esc(P(t.staff_id).name), seen = to.filter(t => t.read_at || ck.has(t.staff_id)), yet = to.filter(t => !t.read_at && !ck.has(t.staff_id));
  return `<div class="mseen sub"><span class="msh">${icon('eye')}見た ${seen.length}／${to.length}人</span>
    ${seen.length ? `<span class="msok">${seen.map(t => `<span class="msn ${ck.has(t.staff_id) ? 'ck' : ''}" title="${t.read_at ? esc(fmtAt(t.read_at)) + 'に見ました' : ''}${ck.has(t.staff_id) ? '・確認しました' : ''}">${ck.has(t.staff_id) ? icon('check') : ''}${nm(t)}</span>`).join('')}</span>` : ''}
    ${yet.length ? `<span class="msyet">まだ：${yet.map(nm).join('・')}</span>` : ''}</div>`;
}
function mailTodoHtml(m, to, admin) {
  const me = !admin && to.find(t => t.staff_id === S.me.id), dn = to.filter(t => t.done_at).length, late = m.due_d && daysTo(m.due_d) < 0;
  return `<div class="mtodo ${me && !me.done_at ? (late ? 'late' : 'now') : 'ok'}">${icon('flag')}<span class="mtt"><b>やること</b>${m.due_d ? `　${md(m.due_d)}まで${me && !me.done_at ? `（${late ? `${-daysTo(m.due_d)}日過ぎ` : daysTo(m.due_d) === 0 ? '今日まで' : `あと${daysTo(m.due_d)}日`}）` : ''}` : ''}</span>
    ${me ? `<button type="button" class="btn sm ${me.done_at ? '' : 'primary'}" data-a="mailDone" data-id="${m.id}">${me.done_at ? '済みを取り消す' : `${icon('check')}済み`}</button>` : `<span class="sub" title="${esc(to.map(t => `${mWho(t.staff_id)}：${t.done_at ? '済み' : 'まだ'}`).join('\n'))}">済み ${dn}／${to.length}人</span>`}</div>`;
}
function mailReactHtml(m, to, admin) {
  const rs = (admin ? ML.adm?.mail_react || [] : S.mailReact || []).filter(x => x.mail_id === m.id), canR = !admin && to.some(t => t.staff_id === S.me.id);
  const got = REACTS.map(([k, ic]) => { const who = rs.filter(x => x.kind === k); return who.length || canR ? `<button type="button" class="mre ${who.some(x => x.staff_id === S.me.id) ? 'on' : ''}" ${canR ? `data-a="mailReact" data-id="${m.id}" data-k="${k}"` : 'disabled'} title="${esc(who.map(x => P(x.staff_id).name).join('・'))}">${icon(ic)}${k}${who.length ? `<b class="num">${who.length}</b>` : ''}</button>` : ''; }).join('');
  return got ? `<div class="mres">${got}</div>` : '';
}
function mailPickHtml(arr, id) {
  return `<div class="mpick"><label class="btn sm">${icon('clip')}ファイルを付ける<input type="file" id="${id}" multiple hidden accept=".pdf,.jpg,.jpeg,.png,.heic,.webp,.xlsx,.xls,.docx,.doc"></label><span class="sub">PDF・写真・Excel・Word（1つ10MB・10個まで）</span>
    ${arr.length ? `<ul class="mfiles">${arr.map((f, i) => `<li>${icon('file')}<span class="fn">${esc(f.name)}</span><span class="fs num">${kb(f.size)}</span><button type="button" class="btn sm text" data-a="mailUnpick" data-w="${id}" data-i="${i}">外す</button></li>`).join('')}</ul>` : ''}</div>`;
}
function mailCompose() {
  const n = ML.nw, ql = (n.q || '').trim();
  const k = n.kind || 'mail', ch = k === 'chat';   // 部署簡易連絡は、同じ部署の人・自分の部署だけが候補に出る
  const hitS = ql ? S.staff.filter(s => s.id !== S.me.id && !n.to.includes(s.id) && (!ch || s.dept_id === S.me.dept_id) && (s.name.replace(/\s/g, '').includes(ql.replace(/\s/g, '')) || s.dept.includes(ql) || (s.title || '').includes(ql))).slice(0, 8) : [];
  const hitD = ql ? S.depts.filter(d => d.name.includes(ql) && !n.depts.includes(d.id) && (!ch || d.id === S.me.dept_id) && S.staff.some(s => s.dept_id === d.id && s.id !== S.me.id)).slice(0, 4) : [];
  const myDept = deptById(S.me.dept_id)?.name || '';
  return `<section class="panel mcomp ${k}"><div class="ph2"><h2>${icon(ch ? 'mega' : 'mail')}${ch ? '部署簡易連絡を送る' : '新しいメール'}</h2><button type="button" class="btn text sm" data-a="mailCancel">やめる</button></div>
    ${ch ? `<p class="mchnote sub">${icon('info')}同じ部署（${esc(myDept)}）の人にだけ送れます。ほかの部署の人へは「新しく書く」（院内メール）で送ってください。
      ${n.depts.includes(S.me.dept_id) ? '' : `<button type="button" class="btn sm" data-a="mailAddDept" data-id="${S.me.dept_id}">${icon('user')}${esc(myDept)}のみんなへ</button>`}</p>` : ''}
    <div class="f"><span class="fl">あて先</span><div class="mtos">${n.to.map(id => `<span class="chip">${esc(P(id).name)}<small>${esc(P(id).dept)}</small><button type="button" data-a="mailRmTo" data-id="${id}" aria-label="外す">${icon('x')}</button></span>`).join('')}${n.depts.map(id => `<span class="chip dept">${esc(deptById(id)?.name || '')}（部署の全員）<button type="button" data-a="mailRmDept" data-id="${id}" aria-label="外す">${icon('x')}</button></span>`).join('')}
      <input id="mTo" class="mtoin" placeholder="名前か部署を入れて選ぶ" value="${esc(n.q || '')}" autocomplete="off"></div>
      ${hitS.length || hitD.length ? `<div class="mhits">${hitS.map(s => `<button type="button" class="mhit" data-a="mailAddTo" data-id="${s.id}"><b>${esc(s.name)}</b><span class="sub">${esc(s.dept)}・${esc(s.title)}</span></button>`).join('')}${hitD.map(d => `<button type="button" class="mhit" data-a="mailAddDept" data-id="${d.id}"><b>${esc(d.name)}</b><span class="sub">${k === 'mail' ? '部署の全員に送る' : 'この課あて（課の全員に届く）'}</span></button>`).join('')}</div>` : ''}</div>
      ${(S.mailGroups || []).length || n.to.length > 1 ? `<div class="mgrps"><span class="sub">よく送る相手：</span>${(S.mailGroups || []).map(g => `<span class="mgrp"><button type="button" class="chipbtn" data-a="mailUseGroup" data-id="${g.id}" title="${esc(g.members.map(mWho).join('・'))}">${icon('user')}${esc(g.name)}（${g.members.length}人）</button><button type="button" class="mgx" data-a="mailDelGroup" data-id="${g.id}" aria-label="消す">${icon('x')}</button></span>`).join('')}
        ${n.to.length > 1 ? (ML.grpName != null ? `<span class="mgsave"><input id="mGrpName" placeholder="名前（例：病棟会のメンバー）" value="${esc(ML.grpName)}" maxlength="40"><button type="button" class="btn sm primary" data-a="mailSaveGroup">残す</button><button type="button" class="btn sm text" data-a="mailGrpCancel">やめる</button></span>` : `<button type="button" class="btn sm text" data-a="mailGrpNew">${icon('new')}今のあて先を残す</button>`) : ''}</div>` : ''}
    ${n.ringi ? `<div class="mringi static">${icon('doc')}申請：${esc(S.ringi.find(r => r.id === n.ringi)?.title || '')}（メールにリンクが付きます）</div>` : ''}
    ${ch ? `<label class="chk mmemoon"><input type="checkbox" id="mMemoOn" ${n.memoOn ? 'checked' : ''}> 電話の伝言として書く（用件・だれから・電話番号・受けた時刻）</label>` : ''}
    ${ch && n.memoOn ? memoFields(n) : ''}
    ${k === 'mail' ? `<label class="f"><span class="fl">件名</span><input id="mSub" maxlength="200" value="${esc(n.subject)}"></label>` : ''}
    ${mailNoPtSmall()}
    <label class="f"><span class="fl">${ch && n.memoOn ? 'ひとこと（なくてもよい）' : ch ? '連絡（何行でも書けます）' : '本文'}</span><textarea id="mBody" rows="${k === 'mail' ? 8 : 4}" ${ch && !n.memoOn ? 'placeholder="例：○○さんが本日から1週間お休みです（12/16〜12/22）。理由：…"' : ''}>${esc(n.body)}</textarea></label>
    ${k === 'mail' ? '' : phraseChips()}
    ${mailPickHtml(ML.pick, 'mFile')}
    ${k !== 'mail' ? `<div class="row"><button type="button" class="btn primary" data-a="mailSend">${icon('send')}送る</button></div></section>` : `<div class="mtodoset"><label class="chk"><input type="checkbox" id="mTodo" ${n.todo ? 'checked' : ''}> やることにする（相手の「確認事項」に出て、済んだら「済み」を押してもらいます）</label>
      ${n.todo ? `<label class="f inl"><span class="fl">期限</span><input type="date" id="mDue" value="${esc(n.due || '')}" min="${todayYmd()}"></label>` : ''}</div>
    <div class="mtodoset"><label class="chk"><input type="checkbox" id="mLater" ${n.sendAt != null ? 'checked' : ''}> 時間を決めて送る（その時間まで相手には見えません）</label>
      ${n.sendAt != null ? `<label class="f inl"><span class="fl">送る時間</span><input type="datetime-local" id="mSendAt" value="${esc(n.sendAt)}" step="300"></label>` : ''}</div>
    <div class="row"><button type="button" class="btn primary" data-a="mailSend">${icon(n.sendAt != null ? 'clock' : 'send')}${n.sendAt != null ? 'この時間に送る' : '送る'}</button><button type="button" class="btn" data-a="mailDraftSave">${icon('doc')}下書きに残す</button>${ML.draftId ? `<button type="button" class="btn text danger sm" data-a="mailDraftDel">下書きを消す</button>` : ''}</div>
    ${ML.pick.length ? '<p class="sub">ファイルは下書きには残りません。送るときに付け直してください。</p>' : ''}</section>`}`;
}
// 伝言の欄：用件（選ぶ）・だれから・電話番号・受けた時刻
function memoFields(n) {
  const x = n.memo || (n.memo = { what: '', who: '', tel: '', at: nowLocal() });
  return `<div class="f"><span class="fl">用件（選ぶ）</span><div class="mwhat">${MEMO_WHAT.map(w => `<button type="button" class="chipbtn ${x.what === w ? 'on' : ''}" data-a="mailMemoWhat" data-w="${esc(w)}" aria-pressed="${x.what === w}">${esc(w)}</button>`).join('')}</div></div>
    <div class="mmemoin"><label class="f"><span class="fl">だれから</span><input id="mmWho" maxlength="60" placeholder="例：○○商事の田中様" value="${esc(x.who || '')}"></label>
    <label class="f"><span class="fl">電話番号</span><input id="mmTel" maxlength="20" inputmode="tel" placeholder="例：099-123-4567" value="${esc(x.tel || '')}"></label>
    <label class="f"><span class="fl">受けた時刻</span><input id="mmAt" type="datetime-local" value="${esc(x.at || '')}"></label></div>`;
}
const nowLocal = () => { const d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 16); };
// よく使う文（自分だけ）：押すと書く欄に入る。今の文を残せる
function phraseChips() {
  const ps = S.mailPhrases || [];
  return `<div class="mphr"><span class="sub">よく使う文：</span>${ps.map(p => `<span class="mgrp"><button type="button" class="chipbtn" data-a="mailPhraseUse" data-id="${p.id}">${esc(p.text.length > 24 ? p.text.slice(0, 24) + '…' : p.text)}</button><button type="button" class="mgx" data-a="mailPhraseDel" data-id="${p.id}" aria-label="消す">${icon('x')}</button></span>`).join('')}
    <button type="button" class="btn sm text" data-a="mailPhraseSave">${icon('new')}今の文を残す</button></div>`;
}
function mailThreadHtml(th, admin) {
  const parties = admin ? [] : mailParties(th);
  return `<section class="panel mthread"><div class="ph2"><button type="button" class="btn text sm mback" data-a="${admin ? 'mailAdmBack' : 'mailBack'}">${icon('back')}一覧へ戻る</button>${kindTag(th.list[0].kind)}<h2>${esc(th.list[0].kind === 'chat' ? `${mNames(admin ? [] : mailParties(th))}とのやり取り` : th.subject)}</h2><span class="sub">${th.list.length}通</span>
      ${admin ? '' : `<button type="button" class="mflag star ${mFlag(th.root, 'star') ? 'on' : ''}" data-a="mailFlag" data-r="${th.root}" data-k="star" aria-pressed="${mFlag(th.root, 'star')}">${icon('star')}大事</button><button type="button" class="mflag later ${mFlag(th.root, 'later') ? 'on' : ''}" data-a="mailFlag" data-r="${th.root}" data-k="later" aria-pressed="${mFlag(th.root, 'later')}">${icon('clock')}${mFlag(th.root, 'later') ? 'あとで確認（済んだら外す）' : 'あとで確認'}</button>`}</div>
    <div class="peek" id="mailPeek" hidden></div>
    ${th.list.map(m => mailMsgHtml(m, admin ? (ML.adm.mail_to || []).filter(t => t.mail_id === m.id) : mTo(m.id), admin)).join('')}
    ${admin ? '' : th.list[0].kind === 'chat' && parties.some(id => !sameDept(id)) ? `<p class="mchnote sub">${icon('info')}ほかの部署の人が入っているので、部署簡易連絡では返事できません。院内メール（「新しく書く」）で送ってください。</p>`
    : th.list[0].kind === 'chat' ? `<div class="mreply">${mailNoPtSmall()}<textarea id="mrBody" rows="3" placeholder="連絡を書く（何行でも）">${esc(ML.rp.body)}</textarea>${phraseChips()}${mailPickHtml(ML.rpPick, 'mrFile')}
      <div class="row"><button type="button" class="btn primary" data-a="mailReply" data-all="1">${icon('send')}送る${parties.length > 1 ? `（${parties.length}人）` : ''}</button></div></div>`
    : `<div class="mreply">${mailNoPtSmall()}<textarea id="mrBody" rows="3" placeholder="返信を書く">${esc(ML.rp.body)}</textarea>${mailPickHtml(ML.rpPick, 'mrFile')}
      <div class="row"><button type="button" class="btn primary" data-a="mailReply" data-all="0">${icon('send')}返信</button>${parties.length > 1 ? `<button type="button" class="btn" data-a="mailReply" data-all="1">全員に返信（${parties.length}人）</button>` : ''}</div></div>`}</section>`;
}
function mailListHtml(ths, open, admin) {
  return ths.length ? `<ul class="mlist">${ths.map(th => { const un = !admin && th.list.some(mUnreadTo), who = th.last.from_id === (admin ? '' : S.me.id) ? `あて：${mNames(mTo(th.last.id).map(t => t.staff_id))}` : mWho(th.last.from_id);
    const fl = admin ? '' : `${mFlag(th.root, 'star') ? `<span class="mlstar" title="大事">${icon('star')}</span>` : ''}${mFlag(th.root, 'later') ? `<span class="mllater" title="あとで確認">${icon('clock')}</span>` : ''}${th.list.some(mWaiting) ? `<span class="mltodo">${icon('clock')}${fmtAt(th.list.find(mWaiting).send_at)}に送る</span>` : ''}`;
    return `<li><button type="button" class="mli ${un ? 'un' : ''} ${open === th.root ? 'on' : ''}" data-a="${admin ? 'mailAdmOpen' : 'mailOpen'}" data-r="${th.root}">${un ? '<i class="dot"></i>' : ''}<span class="mlw"><span class="mlt"><b>${esc(who)}</b><span class="sub num">${fmtAt(th.at)}</span></span><span class="mls">${fl}${th.list.some(m => m.todo && mTo(m.id).some(t => t.staff_id === S.me.id && !t.done_at)) && !admin ? `<span class="mltodo">${icon('flag')}やること</span>` : ''}${kindTag(th.list[0].kind)}${esc(thTitle(th))}${th.list.length > 1 ? `<span class="mlc num">${th.list.length}</span>` : ''}</span><span class="mlb sub">${esc((th.last.kind === 'memo' && !th.last.body ? [th.last.memo?.who, th.last.memo?.tel].filter(Boolean).join('　') : th.last.body).replace(/\s+/g, ' ').slice(0, 60))}</span></span></button></li>`; }).join('')}</ul>` : emptyArt(ML.q ? '見つかりませんでした' : 'メールはまだありません');
}
const mNorm = t => String(t || '').replace(/[\s\u3000]/g, '').toLowerCase();
// 12/16 くわしく探す：種類（メール・部署簡易連絡・電話の伝言）・だれから・だれへ・いつからいつまで
function mailSearch(all, q, span) {
  const words = q.split(/[\s\u3000]+/).map(mNorm).filter(Boolean), since = span ? Date.now() - (+span) * 864e5 : 0;
  const X = ML.x || {}, fw = mNorm(X.from), tw = mNorm(X.to), d1 = X.d1 ? Date.parse(X.d1 + 'T00:00:00+09:00') : 0, d2 = X.d2 ? Date.parse(X.d2 + 'T23:59:59+09:00') : 0;
  const hit = m => (!X.kind || (X.kind === 'memo' ? m.kind === 'memo' || !!m.memo : m.kind === X.kind)) && (!fw || mNorm(P(m.from_id).name).includes(fw) || mNorm(P(m.from_id).dept).includes(fw))
    && (!tw || mTo(m.id).some(t => mNorm(P(t.staff_id).name).includes(tw)) || deptNames(m.depts).some(n => mNorm(n).includes(tw)))
    && (!d1 || Date.parse(mAt(m)) >= d1) && (!d2 || Date.parse(mAt(m)) <= d2);
  return all.filter(th => th.list.some(hit) && (!since || th.list.some(m => Date.parse(mAt(m)) >= since)) && words.every(w => mNorm(th.subject).includes(w) || th.list.some(m =>
    mNorm(m.body).includes(w) || mNorm(m.subject).includes(w) || mNorm(JSON.stringify(m.memo || '')).includes(w) || mNorm(P(m.from_id).name).includes(w) || mNorm(P(m.from_id).dept).includes(w)
    || mTo(m.id).some(t => mNorm(P(t.staff_id).name).includes(w)) || (S.mailFiles || []).some(f => f.mail_id === m.id && mNorm(f.name).includes(w)))));
}
function mailDraftList(ds) {
  return ds.length ? `<ul class="mlist">${ds.map(d => { const x = d.data || {}; return `<li><button type="button" class="mli ${ML.draftId === d.id ? 'on' : ''}" data-a="mailDraftOpen" data-id="${d.id}"><span class="mlw"><span class="mlt"><b>${esc((x.to || []).length || (x.depts || []).length ? `あて：${mNames(x.to || [])}${(x.depts || []).length ? `・${(x.depts || []).map(id => deptById(id)?.name || '').join('・')}` : ''}` : 'あて先なし')}</b><span class="sub num">${fmtAt(d.updated_at)}</span></span><span class="mls">${esc(x.subject || '（件名なし）')}</span><span class="mlb sub">${esc((x.body || '').replace(/\s+/g, ' ').slice(0, 60))}</span></span></button></li>`; }).join('')}</ul>` : emptyArt('下書きはありません');
}
// 院内メールに患者の情報を書かせない注意（12/7 あが「大きめに」）。メールの画面のいちばん上と、書く欄・返信の欄のすぐ上に出す
const MAIL_NOPT = '患者情報を入れないで下さい';
const mailNoPtBig = () => `<div class="mnopt big" role="note">${icon('warn')}<b>${MAIL_NOPT}</b></div>`;
const mailNoPtSmall = () => `<div class="mnopt" role="note">${icon('warn')}<b>${MAIL_NOPT}</b></div>`;
VIEWS.mail = function () {
  if (!S.mailReady) return `${pageHead('院内メール', '')}${guide('院内メールは、表の貼り直しのあとから使えます。')}`;
  const all = mailThreads(), q = ML.q.trim();
  const inT = all.filter(th => th.list.some(m => mTo(m.id).some(t => t.staff_id === S.me.id))), outT = all.filter(th => th.list.some(m => m.from_id === S.me.id));
  const todoRoots = new Set(mailTodoMine().map(mRoot)), todoT = all.filter(th => todoRoots.has(th.root));
  const starT = all.filter(th => mFlag(th.root, 'star')), laterT = all.filter(th => mFlag(th.root, 'later')), drafts = S.mailDrafts || [];
  let ths = ML.tab === 'out' ? outT : ML.tab === 'todo' ? todoT : ML.tab === 'star' ? starT : ML.tab === 'later' ? laterT : inT;
  const span = ML.span || '', X = ML.x || {}, searching = !!(q || span || X.kind || X.from || X.to || X.d1 || X.d2);
  if (searching) ths = mailSearch(all, q, span);
  const th = ML.open && all.find(x => x.root === ML.open);
  if (th && th.list.some(mUnreadTo)) { const r = th.root; setTimeout(() => sb.rpc('mail_read', { p_root: r }).then(() => {}), 0);
    (S.mailTo || []).forEach(t => { if (t.staff_id === S.me.id && !t.read_at && th.list.some(m => m.id === t.mail_id)) t.read_at = new Date().toISOString(); });
    S.notices.forEach(n => { if (n.link === 'mail:' + r) n.is_read = true; }); setTimeout(() => { renderBell(); }, 0); }
  const right = ML.nw ? mailCompose() : th ? mailThreadHtml(th) : `<section class="panel mempty">${emptyArt('左の一覧からメールを選んでください')}</section>`;
  return `${pageHead('院内メール', '', `<button class="btn primary" type="button" data-a="mailNew">${icon('mail')}新しく書く</button><button class="btn" type="button" data-a="mailNew" data-k="chat">${icon('mega')}部署簡易連絡</button>`)}
  ${mailNoPtBig()}
  <div class="mailw ${ML.nw || th ? 'has-open' : ''}"><section class="panel flush mleft">
    <div class="msearch">${icon('search')}<input id="mQ" placeholder="件名・本文・相手・ファイル名で探す" value="${esc(ML.q)}"><select id="mSpan" aria-label="期間">${[['', 'いつでも'], ['7', '1週間'], ['30', '1か月'], ['90', '3か月'], ['365', '1年']].map(([v, l]) => `<option value="${v}" ${span === v ? 'selected' : ''}>${l}</option>`).join('')}</select><button type="button" class="btn sm text" data-a="mailX" aria-expanded="${!!ML.xOpen}">くわしく</button></div>
    ${ML.xOpen ? `<div class="mxs"><label class="f"><span class="fl">種類</span><select id="mxKind">${[['', 'すべて'], ['mail', 'メール'], ['chat', '部署簡易連絡'], ['memo', '電話の伝言']].map(([v, l]) => `<option value="${v}" ${(X.kind || '') === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
      <label class="f"><span class="fl">だれから</span><input id="mxFrom" value="${esc(X.from || '')}" placeholder="名前・部署"></label><label class="f"><span class="fl">だれへ</span><input id="mxTo" value="${esc(X.to || '')}" placeholder="名前・課"></label>
      <label class="f"><span class="fl">いつから</span><input id="mxD1" type="date" value="${esc(X.d1 || '')}"></label><label class="f"><span class="fl">いつまで</span><input id="mxD2" type="date" value="${esc(X.d2 || '')}"></label></div>` : ''}
    ${searching ? `<p class="sub mqh">${q ? `「${esc(q)}」` : ''}${span ? `${q ? '・' : ''}${{ 7: '1週間', 30: '1か月', 90: '3か月', 365: '1年' }[span]}以内` : ''}${[X.kind ? ({ mail: 'メール', memo: '電話の伝言', chat: '部署簡易連絡' })[X.kind] : '', X.from ? `${X.from}から` : '', X.to ? `${X.to}へ` : '', X.d1 || X.d2 ? `${X.d1 || ''}〜${X.d2 || ''}` : ''].filter(Boolean).map(x => '・' + esc(x)).join('')}で ${ths.length}件（受け取った・送った すべてから）${searching ? `<button type="button" class="btn text sm" data-a="mailSearchClear">やめる</button>` : ''}</p>` : tabs([['in', '受け取った', inT.filter(t => t.list.some(mUnreadTo)).length || null], ['todo', 'たのまれた', todoT.length || null], ['later', 'あとで', laterT.length || null], ['star', '大事', null], ['out', '送った', null], ['draft', '下書き', drafts.length || null]], ML.tab, 'data-a="mailTab" data-t')}
    ${ML.tab === 'draft' && !searching ? mailDraftList(drafts) : mailListHtml(ths, ML.open)}</section>
    <div class="mright">${right}</div></div>`;
};
// メールの管理者だけ：ある人のメールを見る（見たことは残る）
VIEWS.mailAdmin = function () {
  if (!S.mailAdmin) return VIEWS.home();
  const ths = ML.adm ? mailThreads(ML.adm) : [], th = ML.admOpen && ths.find(x => x.root === ML.admOpen);
  return `${pageHead(`院内メールの確かめ${mgrTag()}`, 'メールの管理者（全体の管理者）だけが使えます。見るだけで、送る・消す・直すことはできません。<b>見たことは、だれが・いつ・だれのメールを見たか、記録に残ります。</b>')}
  <section class="panel"><div class="row"><label class="f grow"><span class="fl">見る人</span><select id="mAdmWho"><option value="">選んでください</option>${S.staff.map(s => `<option value="${s.id}" ${ML.admWho === s.id ? 'selected' : ''}>${esc(s.name)}（${esc(s.dept)}）</option>`).join('')}</select></label>
    <button type="button" class="btn primary" data-a="mailAdmLoad" ${ML.admWho ? '' : 'disabled'}>${icon('eye')}見る（記録に残ります）</button></div></section>
  ${ML.adm ? `<div class="mailw ${th ? 'has-open' : ''}"><section class="panel flush mleft">${mailListHtml(ths, ML.admOpen, true)}</section><div class="mright">${th ? mailThreadHtml(th, true) : `<section class="panel mempty">${emptyArt(`${esc(P(ML.adm.who).name)} さんのメール ${ths.length}件`)}</section>`}</div></div>` : ''}`;
};
const mailDraftData = () => { const n = ML.nw || {}; return { to: n.to || [], depts: n.depts || [], subject: n.subject || '', body: n.body || '', todo: !!n.todo, due: n.due || null, ringi: n.ringi || null, sendAt: n.sendAt ?? null }; };
// 送ったあと10秒は「取り消す」を出す
let mailUndoT = null;
function mailUndoBar(id) {
  let bar = $('#mundo'); if (!bar) { bar = document.createElement('div'); bar.id = 'mundo'; bar.className = 'mundo'; document.body.appendChild(bar); }
  clearInterval(mailUndoT); let left = 10;
  const draw = () => { bar.innerHTML = `${icon('send')}<span>送りました</span><button type="button" class="btn sm" data-a="mailUnsend" data-id="${id}">取り消す（${left}）</button>`; };
  draw(); bar.hidden = false;
  mailUndoT = setInterval(() => { left--; if (left <= 0) { clearInterval(mailUndoT); bar.hidden = true; } else draw(); }, 1000);
}
async function mailUpload(files) {
  const out = [];
  for (const f of files) { const k = fileKind(f), path = `${S.me.id}/${crypto.randomUUID()}.${k.ext}`;
    const up = await sb.storage.from(MAIL_BUCKET).upload(path, await f.arrayBuffer(), { contentType: k.mime, upsert: false });
    if (up.error) { if (out.length) sb.storage.from(MAIL_BUCKET).remove(out.map(x => x.path)).then(() => {}); throw new Error(`「${f.name}」を付けられませんでした（${up.error.message || 'つながりませんでした'}）`); }
    out.push({ path, name: f.name }); }
  return out;
}
async function mailSendNow(args, pick, later) {
  let files = [];
  try { files = await mailUpload(pick); } catch (e) { toast(e.message); return null; }
  const r = await rpc('mail_send', { ...args, p_files: files }, later ? '決めた時間に送ります。それまでは「送った」から取り消せます' : null);
  if (!r && files.length) sb.storage.from(MAIL_BUCKET).remove(files.map(x => x.path)).then(() => {});
  if (r && !later) mailUndoBar(r.data);
  return r;
}
document.addEventListener('input', e => {
  const id = e.target.id;
  if (id === 'mSub' && ML.nw) ML.nw.subject = e.target.value;
  else if (id === 'mBody' && ML.nw) ML.nw.body = e.target.value;
  else if (id === 'mrBody') ML.rp.body = e.target.value;
  else if (id === 'mGrpName') ML.grpName = e.target.value;
  else if (id === 'mmWho' && ML.nw?.memo) ML.nw.memo.who = e.target.value;
  else if (id === 'mmTel' && ML.nw?.memo) ML.nw.memo.tel = e.target.value;
  else if ((id === 'mTo' || id === 'mQ') && e.isComposing) return;   // 日本語を変換している間は描き直さない
  else if (id === 'mTo' && ML.nw) { ML.nw.q = e.target.value; const pos = e.target.selectionStart; render(); const el = $('#mTo'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
  else if (id === 'mQ') { ML.q = e.target.value; const pos = e.target.selectionStart; render(); const el = $('#mQ'); if (el) { el.focus(); el.setSelectionRange(pos, pos); } }
});
document.addEventListener('compositionend', e => { if (e.target.id === 'mTo' || e.target.id === 'mQ') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
document.addEventListener('change', async e => {
  const id = e.target.id;
  if (id === 'mFile' || id === 'mrFile') { const arr = id === 'mFile' ? ML.pick : ML.rpPick; arr.push(...await acceptFiles([...e.target.files], arr.length)); render(); }
  if (id === 'mMemoOn' && ML.nw) { ML.nw.memoOn = e.target.checked; render(); }   // 12/17 電話の伝言として書く（部署簡易連絡に合体）
  if (id === 'mTodo' && ML.nw) { ML.nw.todo = e.target.checked; if (ML.nw.todo && !ML.nw.due) ML.nw.due = addDays(todayYmd(), 3); render(); }
  if (id === 'mDue' && ML.nw) ML.nw.due = e.target.value;
  if (id === 'mSpan') { ML.span = e.target.value; ML.open = null; render(); }
  if (id === 'mLater' && ML.nw) { if (e.target.checked) ML.nw.sendAt = `${todayYmd(1)}T08:00`; else ML.nw.sendAt = null; render(); }
  if (id === 'mSendAt' && ML.nw) ML.nw.sendAt = e.target.value;
  if (id === 'mmAt' && ML.nw?.memo) ML.nw.memo.at = e.target.value;
  if (['mxKind', 'mxFrom', 'mxTo', 'mxD1', 'mxD2'].includes(id)) { ML.x = ML.x || {}; ML.x[{ mxKind: 'kind', mxFrom: 'from', mxTo: 'to', mxD1: 'd1', mxD2: 'd2' }[id]] = e.target.value; ML.open = null; render(); }
  if (id === 'mAdmWho') { ML.admWho = e.target.value; ML.adm = null; ML.admOpen = null; render(); }
});
async function mailAction(a, d) {
  if (a === 'mailX') { ML.xOpen = !ML.xOpen; if (!ML.xOpen) ML.x = {}; render(); return true; }
  if (a === 'mailMemoWhat') { ML.nw.memo.what = d.w; render(); return true; }
  if (a === 'mailPhraseUse') { const p0 = (S.mailPhrases || []).find(x => x.id === +d.id); if (!p0) return true; const id = ML.nw ? 'mBody' : 'mrBody', el = $('#' + id);
    const v = (el?.value ? el.value.replace(/\s*$/, '\n') : '') + p0.text; if (ML.nw) ML.nw.body = v; else ML.rp.body = v; render(); $('#' + id)?.focus(); return true; }
  if (a === 'mailPhraseSave') { const v = (ML.nw ? ML.nw.body : ML.rp.body || '').trim(); if (!v) { toast('残す文を書く欄に入れてから押してください'); return true; }
    await rpc('mail_phrase_save', { p_text: v }, '「よく使う文」に残しました'); return true; }
  if (a === 'mailPhraseDel') { await rpc('mail_phrase_delete', { p_id: +d.id }, '消しました'); return true; }
  if (a === 'mailNew') { ML.nw = { kind: d.k || 'mail', to: [], depts: [], subject: '', body: '', q: '', sendAt: null }; ML.pick = []; ML.open = null; ML.grpName = null; ML.draftId = null; render(); return true; }
  if (a === 'mailAsk') { const r = S.ringi.find(x => x.id === +d.id); if (!r) return true; const c = cur(r);
    const to = !isMine(r) ? [r.owner_id] : c ? pendingOf(r, c).filter(x => x !== S.me.id) : [];
    S.open = null; go('mail'); ML.nw = { to, depts: [], subject: `「${r.title}」について`, body: '', q: '', ringi: r.id, sendAt: null }; ML.draftId = null; ML.pick = []; ML.open = null; ML.grpName = null; render(); setTimeout(() => $('#mBody')?.focus(), 50); return true; }
  if (a === 'mailReact') { const r = await rpc('mail_react', { p_mail: +d.id, p_kind: d.k }); return true; }
  if (a === 'mailDone') { await rpc('mail_done', { p_mail: +d.id }); return true; }
  if (a === 'mailUnsend') { const bar = $('#mundo'); clearInterval(mailUndoT); if (bar) bar.hidden = true;
    const r = await rpc('mail_unsend', { p_mail: +d.id }, '取り消しました。相手には届いていません');
    if (r && r.data?.length) sb.storage.from(MAIL_BUCKET).remove(r.data).then(() => {});
    if (r && ML.open === +d.id) ML.open = null; if (r) render(); return true; }
  if (a === 'mailGrpNew') { ML.grpName = ''; render(); $('#mGrpName')?.focus(); return true; }
  if (a === 'mailGrpCancel') { ML.grpName = null; render(); return true; }
  if (a === 'mailSaveGroup') { const r = await rpc('mail_group_save', { p_id: null, p_name: ML.grpName || '', p_members: ML.nw.to }, '「よく送る相手」に残しました'); if (r) { ML.grpName = null; render(); } return true; }
  if (a === 'mailUseGroup') { const g = (S.mailGroups || []).find(x => x.id === +d.id); if (g) { const ch = ML.nw.kind === 'chat'; let out = 0;
    g.members.forEach(id => { if (id !== S.me.id && !ML.nw.to.includes(id) && S.staff.some(s => s.id === id)) { if (ch && !sameDept(id)) out++; else ML.nw.to.push(id); } });
    if (out) toast(`ほかの部署の${out}人は、部署簡易連絡のあて先に入れませんでした`); render(); } return true; }
  if (a === 'mailDelGroup') { await rpc('mail_group_delete', { p_id: +d.id }, '消しました'); return true; }
  if (a === 'mailCancel') { const n = ML.nw;   // 書きかけがあれば、だまって下書きに残す
    if (n && (n.kind || 'mail') === 'mail' && (n.subject.trim() || n.body.trim()) && !ML.draftId) { const r = await rpc('mail_draft_save', { p_id: null, p_data: mailDraftData() }, '書きかけを下書きに残しました'); if (!r) return true; }
    else if (n && ML.draftId) await rpc('mail_draft_save', { p_id: ML.draftId, p_data: mailDraftData() }, '下書きを残しました');
    ML.nw = null; ML.pick = []; ML.draftId = null; render(); return true; }
  if (a === 'mailDraftSave') { const r = await rpc('mail_draft_save', { p_id: ML.draftId || null, p_data: mailDraftData() }, '下書きに残しました'); if (r) { ML.draftId = r.data; render(); } return true; }
  if (a === 'mailDraftOpen') { const d0 = (S.mailDrafts || []).find(x => x.id === +d.id); if (!d0) return true; const x = d0.data || {};
    ML.nw = { to: (x.to || []).filter(id => S.staff.some(s => s.id === id)), depts: x.depts || [], subject: x.subject || '', body: x.body || '', q: '', todo: !!x.todo, due: x.due || null, ringi: x.ringi || null, sendAt: x.sendAt ?? null };
    ML.draftId = d0.id; ML.pick = []; ML.open = null; ML.grpName = null; render(); return true; }
  if (a === 'mailDraftDel') { await rpc('mail_draft_delete', { p_id: ML.draftId }, '下書きを消しました'); ML.nw = null; ML.draftId = null; render(); return true; }
  if (a === 'mailFlag') { const on = !mFlag(+d.r, d.k); await rpc('mail_flag', { p_root: +d.r, p_kind: d.k, p_on: on }, on ? (d.k === 'star' ? '大事の印を付けました' : '「あとで確認」に入れました') : (d.k === 'star' ? '大事の印を外しました' : '「あとで確認」から外しました')); return true; }
  if (a === 'mailPeek') { const box = $('#mailPeek'); const { data, error } = await sb.storage.from(MAIL_BUCKET).download(d.p);
    if (error || !data) { toast('ファイルを読めませんでした'); return true; } showPeek(data, d.n, box); box?.scrollIntoView({ block: 'nearest' }); return true; }
  if (a === 'mailSearchClear') { ML.q = ''; ML.span = ''; render(); return true; }
  if (a === 'mailTab') { ML.tab = d.t; ML.open = null; if (!ML.draftId) ML.nw = null; render(); return true; }
  if (a === 'mailOpen') { ML.open = +d.r; ML.nw = null; ML.rp = { body: '' }; ML.rpPick = []; render(); setTimeout(() => { const ms = document.querySelectorAll('.mthread .mmsg'); ms[ms.length - 1]?.scrollIntoView({ block: 'nearest' }); }, 0); return true; }
  if (a === 'mailBack') { ML.open = null; render(); return true; }
  if (a === 'mailAddTo') { ML.nw.to.push(d.id); ML.nw.q = ''; render(); $('#mTo')?.focus(); return true; }
  if (a === 'mailAddDept') { ML.nw.depts.push(+d.id); ML.nw.q = ''; render(); return true; }
  if (a === 'mailRmTo') { ML.nw.to = ML.nw.to.filter(x => x !== d.id); render(); return true; }
  if (a === 'mailRmDept') { ML.nw.depts = ML.nw.depts.filter(x => x !== +d.id); render(); return true; }
  if (a === 'mailUnpick') { (d.w === 'mFile' ? ML.pick : ML.rpPick).splice(+d.i, 1); render(); return true; }
  if (a === 'mailSend') { const n = ML.nw;
    if (!n.to.length && !n.depts.length) { toast('あて先を選んでください'); return true; }
    if (n.kind === 'chat' && n.memoOn && !n.memo?.what) { toast('用件を選んでください'); return true; }
    if (n.kind === 'chat' && !n.memoOn && !n.body.trim() && !ML.pick.length) { toast('連絡を書いてください'); return true; }
    if (n.kind === 'chat' && n.to.some(id => !sameDept(id))) { toast('部署簡易連絡は、同じ部署の人にだけ送れます'); return true; }
    if ((n.kind || 'mail') === 'mail' && !n.subject.trim()) { toast('件名を入れてください'); return true; }
    if (n.todo && !n.due) { toast('やることの期限を入れてください'); return true; }
    if (n.sendAt != null && !n.sendAt) { toast('送る時間を入れてください'); return true; }
    const sendAt = n.sendAt ? new Date(`${n.sendAt}:00+09:00`).toISOString() : null;   // 入れた時刻は日本時間
    const r = await mailSendNow({ p_to: n.to, p_depts: n.depts, p_subject: n.subject, p_body: n.body, p_reply_to: null, p_todo: !!n.todo, p_due: n.todo ? n.due : null, p_ringi: n.ringi || null, p_send_at: sendAt, p_draft: ML.draftId || null, p_kind: n.kind || 'mail', p_memo: n.kind === 'chat' && n.memoOn ? n.memo : null }, ML.pick, !!sendAt);
    if (r) ML.draftId = null;
    if (r) { const th0 = mailThreads().find(x => x.list.some(m => m.id === r.data)); ML.nw = null; ML.pick = []; ML.tab = 'out'; ML.open = th0 ? th0.root : r.data; render(); } return true; }
  if (a === 'mailReply') { const th = mailThreads().find(x => x.root === ML.open); if (!th) return true;
    if (!ML.rp.body.trim() && !ML.rpPick.length) { toast('返信を書いてください'); return true; }
    const lastOther = [...th.list].reverse().find(m => m.from_id !== S.me.id);
    const to = d.all === '1' ? mailParties(th) : lastOther ? [lastOther.from_id] : mTo(th.last.id).map(t => t.staff_id);
    const r = await mailSendNow({ p_to: to, p_depts: [], p_subject: '', p_body: ML.rp.body, p_reply_to: th.last.id, p_todo: false, p_due: null, p_ringi: null, p_send_at: null, p_draft: null }, ML.rpPick);
    if (r) { ML.rp = { body: '' }; ML.rpPick = []; render(); } return true; }
  if (a === 'mailFile') { const w = blankWin();
    const { data, error } = await sb.storage.from(MAIL_BUCKET).createSignedUrl(d.p, 300, { download: dlName(d.n) });
    if (error || !data) { w?.close(); toast('ファイルを開けませんでした。見られるのは、送った人と受け取った人だけです'); return true; }
    if (w) w.location.href = data.signedUrl; else location.href = data.signedUrl; return true; }
  if (a === 'mailAdmLoad') { const { data, error } = await sb.rpc('mail_admin_view', { p_staff: ML.admWho });
    if (error) { toast(error.message); return true; } ML.adm = { ...data, who: ML.admWho }; ML.admOpen = null; render(); return true; }
  if (a === 'mailAdmOpen') { ML.admOpen = +d.r; render(); return true; }
  if (a === 'mailAdmBack') { ML.admOpen = null; render(); return true; }
  return false;
}

// ---------------------------------------------------------------- 部署のお知らせ（12/17 あがさん）
// 同じ部署の人だけに出す・見るお知らせ。出せるのは部署のだれでも。直す・消すのは出した本人だけ。
// 見る人は「読みました」を押す。だれが読んだかの名前は出した本人だけに出し、ほかの人には人数だけ（データの側で絞っている）。
// ホームのいちばん上に、まだ読んでいない分を出す。
const DN = { nw: null, edit: null, hist: null, who: null };
const dnMine = n => n.author_id === S.me.id;
const dnRead = (n, sid = S.me.id) => (S.dnReads || []).find(x => x.note_id === n.id && x.staff_id === sid);
const dnCount = n => (S.dnCounts || []).find(x => x.id === n.id) || { n: 0, of: 0 };
// いまの自分の部署のお知らせ（自分が出して、そのあと部署が変わった分は「前の部署」に出す）
const dnHere = () => S.dnReady ? (S.dn || []).filter(n => n.dept_id === S.me.dept_id) : [];
const dnToRead = () => dnHere().filter(n => !dnMine(n) && !dnRead(n));
const dnMembers = n => S.staff.filter(s => s.dept_id === n.dept_id && s.id !== n.author_id && !s.stopped_at);

function dnCard(n, small) {
  const mine = dnMine(n), rd = dnRead(n), c = dnCount(n), hist = (S.dnHist || []).filter(h => h.note_id === n.id);
  if (DN.edit === n.id && mine) return `<article class="panel bul dn edit" id="dn${n.id}"><h2>${icon('edit')}部署のお知らせを直す</h2>${dnForm(n)}</article>`;
  const yet = mine ? dnMembers(n).filter(s => !dnRead(n, s.id)) : [];
  return `<article class="panel bul dn ${!mine && !rd ? 'toread' : ''} ${small ? 'small' : ''}" id="dn${n.id}">
    <div class="bh"><h2>${esc(n.title)}</h2>${n.edited_at ? `<span class="lbl line sm" title="${esc(fmtAt(n.edited_at))}に直しました">直しました</span>` : ''}</div>
    <div class="bm sub">${avatar(n.author_id, 'sm')}${esc(P(n.author_id).name)}・${fmtAt(n.created_at)}${n.edited_at ? `（${fmtAt(n.edited_at)}に直しました）` : ''}</div>
    ${n.body ? `<p class="pre bb">${esc(n.body)}</p>` : ''}
    <div class="bf">
      ${!mine ? (rd ? `<span class="lbl ok">${icon('check')}読みました（${fmtAt(rd.at)}）</span>` : `<button class="btn tq ${small ? 'sm' : ''}" type="button" data-a="dnRead" data-id="${n.id}">${icon('check')}読みました</button>`) : ''}
      <span class="bcount"><b class="num">${c.n}/${c.of}人</b>が読みました ${small ? '' : bar(c.n, 0, c.of || 1)}</span>
      <span class="sp"></span>
      ${mine && !small ? `<button class="btn sm" type="button" data-a="dnWho" data-id="${n.id}">${DN.who === n.id ? 'たたむ' : '読んだ人・まだの人'}</button>
        <button class="btn sm" type="button" data-a="dnEdit" data-id="${n.id}">${icon('edit')}直す</button>
        <button class="btn text sm danger" type="button" data-a="dnDel" data-id="${n.id}">消す</button>` : ''}
      ${hist.length && !small ? `<button class="btn text sm" type="button" data-a="dnHist" data-id="${n.id}">${DN.hist === n.id ? '前の文をたたむ' : `前の文を見る（${hist.length}）`}</button>` : ''}
    </div>
    ${DN.who === n.id && mine ? `<div class="bwho"><b>読んだ人（${c.n}人）</b>
      <div class="chips">${dnMembers(n).filter(s => dnRead(n, s.id)).map(s => `<span class="pchip">${avatar(s.id, 'sm')}${esc(s.name)}<span class="sub">${fmtAt(dnRead(n, s.id).at)}</span></span>`).join('') || '<span class="muted">まだだれも読んでいません</span>'}</div>
      <b>まだの人（${yet.length}人）</b>
      <div class="chips">${yet.map(s => `<span class="pchip">${avatar(s.id, 'sm')}${esc(s.name)}</span>`).join('') || '<span class="muted">全員が読みました</span>'}</div></div>` : ''}
    ${DN.hist === n.id ? `<div class="dnhist">${hist.slice().reverse().map(h => `<div class="dnh"><div class="sub">${fmtAt(h.at)}に直す前の文</div><b>${esc(h.title)}</b>${h.body ? `<p class="pre">${esc(h.body)}</p>` : ''}</div>`).join('')}</div>` : ''}
  </article>`;
}
function dnForm(n) {
  const x = n ? { title: n.title, body: n.body } : DN.nw;
  // 院内メールと同じ「患者情報を入れないで下さい」（12/7 あがさんの言葉のまま）
  return `<div class="form dnf">
    <div class="wide">${mailNoPtSmall()}</div>
    <label class="f wide"><span class="fl">題名<span class="req">※必須</span></span><input id="dnTitle" maxlength="100" value="${esc(x.title || '')}" placeholder="例：今月の病棟会は第3水曜 17:30 から"></label>
    <label class="f wide"><span class="fl">中身</span><textarea id="dnBody" rows="5" maxlength="5000">${esc(x.body || '')}</textarea></label>
    <p class="sub wide">${icon('info')}${n ? '直すと、前の文も残り、部署の人に「直しました」と知らせます。' : `届くのは ${esc(deptById(S.me.dept_id)?.name || '')} の人だけです（ほかの部署の人・全体の管理者には見えません）。`}</p>
    <div class="wide row"><button class="btn primary" type="button" data-a="${n ? 'dnSave' : 'dnPost'}" ${n ? `data-id="${n.id}"` : ''}>${icon(n ? 'check' : 'send')}${n ? '直す' : '出す'}</button><button class="btn" type="button" data-a="dnCancel">やめる</button></div></div>`;
}
// ホームのいちばん上：まだ読んでいない部署のお知らせ（3件まで。読んだらすぐ消える）
function dnHome() {
  if (!S.dnReady) return '';
  const un = dnToRead();
  if (!un.length) return '';
  return `<section class="dnhome" aria-label="部署のお知らせ"><div class="dnhh">${icon('mega')}<b>部署のお知らせ</b><span class="sub">${esc(deptById(S.me.dept_id)?.name || '')}・まだ読んでいないもの ${un.length}件</span><span class="sp"></span><button class="btn text sm" type="button" data-nav="dnote">すべて見る</button></div>
    ${un.slice(0, 3).map(n => dnCard(n, true)).join('')}</section>`;
}
VIEWS.dnote = function () {
  if (!S.dnReady) return VIEWS.home();
  const here = dnHere(), other = (S.dn || []).filter(n => n.dept_id !== S.me.dept_id);   // other＝自分が前の部署で出した分
  const toRead = dnToRead().length;
  return `${pageHead('部署のお知らせ', `${esc(deptById(S.me.dept_id)?.name || '')} の人だけが見られます。だれでも出せて、直す・消すのは出した本人だけです。読んだら「読みました」を押してください。`,
    `<button class="btn primary" type="button" data-a="dnNew">${icon('mega')}部署にお知らせを出す</button>`)}
  ${toRead ? guide(`<b>まだ読んでいないお知らせが ${toRead}件あります。</b>`) : ''}
  ${DN.nw ? `<section class="panel"><h2>部署にお知らせを出す</h2>${dnForm(null)}</section>` : ''}
  ${here.length ? here.map(n => dnCard(n)).join('') : `<section class="panel">${emptyArt('部署のお知らせはまだありません')}</section>`}
  ${other.length ? `<details class="panel oldbul"><summary><b>前の部署で自分が出したお知らせ（${other.length}件）</b></summary>${other.map(n => dnCard(n)).join('')}</details>` : ''}`;
};
async function dnAction(a, d) {
  if (a === 'dnNew') { DN.nw = { title: '', body: '' }; DN.edit = null; render(); setTimeout(() => $('#dnTitle')?.focus(), 0); return true; }
  if (a === 'dnCancel') { DN.nw = null; DN.edit = null; render(); return true; }
  if (a === 'dnPost') { const t = ($('#dnTitle')?.value || '').trim(), b = $('#dnBody')?.value || '';
    if (!t) { toast('題名を入れてください'); return true; }
    const r = await rpc('dnote_post', { p_title: t, p_body: b }, '部署にお知らせを出しました'); if (r) { DN.nw = null; render(); } return true; }
  if (a === 'dnEdit') { DN.edit = +d.id; DN.nw = null; render(); setTimeout(() => $('#dnTitle')?.focus(), 0); return true; }
  if (a === 'dnSave') { const t = ($('#dnTitle')?.value || '').trim(), b = $('#dnBody')?.value || '';
    if (!t) { toast('題名を入れてください'); return true; }
    const r = await rpc('dnote_edit', { p_id: +d.id, p_title: t, p_body: b }, '直しました。部署の人に知らせました'); if (r) { DN.edit = null; render(); } return true; }
  if (a === 'dnDel') { if (!confirm('このお知らせを消しますか？\n部署の人の画面から消えます（記録は残ります）。')) return true;
    await rpc('dnote_delete', { p_id: +d.id }, '消しました'); return true; }
  if (a === 'dnRead') { await rpc('dnote_read', { p_id: +d.id }, '「読みました」を付けました'); return true; }
  if (a === 'dnWho') { DN.who = DN.who === +d.id ? null : +d.id; render(); return true; }
  if (a === 'dnHist') { DN.hist = DN.hist === +d.id ? null : +d.id; render(); return true; }
  if (a === 'goDn') { S.notesOpen = false; S.moreOpen = false; go('dnote'); setTimeout(() => $('#dn' + d.id)?.scrollIntoView({ block: 'start' }), 0); return true; }
  return false;
}
// 書きかけの題名・中身を、描き直しても消えないように覚えておく
document.addEventListener('input', e => {
  if (!DN.nw) return;
  if (e.target.id === 'dnTitle') DN.nw.title = e.target.value;
  if (e.target.id === 'dnBody') DN.nw.body = e.target.value;
});
// ---------------------------------------------------------------- 受付の日計表（12/3 あがさん）
// 受付の窓口のその日のお金（入金・出金・支払）を付けて、現金を金種で数えて締める。紙のときと同じく2人で確かめる：
// Aさん（付けた人）が数えて「1人目の確認」をして、だれかにお願いする → Bさん（受付のほかの人）が自分の名前で入って「2人目の確認（決裁）」→ 経理に届いて、その日は終わり。
// 決裁の前は差し戻して直す。決裁の後は「訂正」（元の形は「訂正前」として残し、表・合計・経理には最新の1つだけを出す）。
// 前の日に残した現金が始まりの現金に自動で入り、あるべき現金・過不足・月と年の合計はいつでも自動で出る。
// その日の分は申請書と同じ形の A4 1枚にして、印刷の前に必ず見本を出す（印刷の画面で「PDFに保存」を選べば、その日の分として残せる）。
// 決裁済みの日はそのままでは直せない（データの側でも止める）。確かめは古い日から（前の日の残す現金が次の日の始まりになるため）。
const NK = { tab: 'day', win: null, ym: null, fy: null, cy: null, ymode: 'fy', sel: null, draft: null, backOpen: false, fixOpen: false, winForm: null };
const COINS = [10000, 5000, 2000, 1000, 500, 100, 50, 10, 5, 1];
const coinName = c => c >= 1000 ? `${c / 1000 === 10 ? '1万' : (c / 1000) + '千'}円札` : `${c}円玉`;
const NKST = { draft: ['line', '書きかけ'], sent: ['wait', '2人目の確認待ち'], back: ['back', '差し戻し'], ok: ['ok', '決裁済み'], fix: ['fixing', '訂正中'] };
const nkCan = () => S.nkReady && (can('nikkei') || can('nikkei_view'));
const nkKeiri = () => !can('nikkei') && can('nikkei_view');   // 経理（決裁済みだけを受け取って見る）
const nkWins = () => S.nkWins.filter(w => w.active).sort((a, b) => a.sort - b.sort || a.id - b.id);
const nkWin = id => S.nkWins.find(w => w.id === id);
const nkDay = (win, day) => S.nkDays.find(d => d.window_id === win && d.day === day);
const nkLines = id => S.nkLines.filter(l => l.day_id === id);
const nkPays = id => S.nkPays.filter(p => p.day_id === id).sort((a, b) => a.id - b.id);
const nkItems = k => S.nkItems.filter(i => i.kind === k).sort((a, b) => a.sort - b.sort || a.id - b.id);
const yen0 = n => Number(n || 0).toLocaleString('ja-JP');
const sgn = n => n > 0 ? `＋${yen0(n)}` : n < 0 ? `−${yen0(-n)}` : '0';
const dayLabel = ymd => `${+ymd.slice(5, 7)}月${+ymd.slice(8)}日（${WDJ[wdOf(ymd)]}）`;
const isoDow = ymd => wdOf(ymd) || 7;
const nkMine = d => d && d.sent_by === S.me.id;   // 1人目の確認をした人（2人目にはなれない）
const nkCanEdit = d => can('nikkei') && (!d || ['draft', 'back', 'fix'].includes(d.status));
const nkCanCheck = d => can('nikkei') && d && d.status === 'sent' && !nkMine(d);
const nkRevs = id => (S.nkRevs || []).filter(r => r.day_id === id).sort((a, b) => a.id - b.id);
const nkPeople = () => (S.nkPeople || []).filter(id => id !== S.me.id && P(id)?.name);
const nkPrevRec = (win, day) => S.nkDays.filter(x => x.window_id === win && x.day < day).sort((a, b) => b.day.localeCompare(a.day))[0];
// 2人目の確認をする番の日計表（古い日から。自分にお願いされたものも、受付のだれでもよいものも）
const nkToCheck = () => !can('nikkei') ? [] : S.nkDays.filter(d => nkCanCheck(d)).sort((a, b) => a.day.localeCompare(b.day) || a.window_id - b.window_id);
const nkFixing = () => can('nikkei') ? S.nkDays.filter(d => d.status === 'back' || d.status === 'fix') : [];
const nkBadge = () => !nkCan() || !can('nikkei') ? 0 : nkToCheck().length + nkFixing().length + nkWins().reduce((a, w) => a + nkMissing(w.id).filter(m => !m.rec || m.rec.status === 'draft').length, 0);
// 開いている日のうち、昨日までで、まだ出していない日（直近40日）
function nkMissing(win) {
  const w = nkWin(win); if (!w) return [];
  const out = [], since = S.nkDays.filter(x => x.window_id === win).reduce((m, x) => x.day < m ? x.day : m, todayYmd());   // 使い始めた日より前は数えない
  for (let i = 1; i <= 40; i++) {
    const d = todayYmd(-i);
    if (d < since) break;
    if (!w.open_days.includes(isoDow(d))) continue;
    const r = nkDay(win, d);
    if (!r || ['draft', 'back'].includes(r.status)) out.push({ day: d, rec: r });
  }
  return out;
}
// 合計。確認待ち・差し戻しの日も、いまの数字で入れる（いつでも今の数字を見るため）。書きかけは、入金が入っていれば入れる
function nkSum(days) {
  const t = { n: days.length, cash: 0, card: 0, out: 0, pay: 0, diff: 0, dep: 0, items: {}, unok: 0, rev: 0 };
  days.forEach(d => { t.cash += d.cash_in; t.card += d.card_in; t.out += d.cash_out - d.pay_out; t.pay += d.pay_out; t.diff += d.counted ? d.diff : 0; t.dep += d.deposit; if (d.status !== 'ok') t.unok++; if (d.rev) t.rev++;
    nkLines(d.id).forEach(l => { const x = t.items[l.item_id] || (t.items[l.item_id] = { cnt: 0, cash: 0, card: 0 }); x.cnt += l.cnt; x.cash += l.cash; x.card += l.card; }); });
  t.inAll = t.cash + t.card;
  return t;
}
const nkDaysIn = (win, from, to) => S.nkDays.filter(d => (win === 'all' || d.window_id === win) && d.day >= from && d.day <= to && (d.status !== 'draft' || d.cash_in + d.card_in + d.cash_out > 0));
const fyRange = fy => [`${fy}-04-01`, `${fy + 1}-03-31`];
const ymEnd = ym => addDays(`${ymAdd(ym, 1)}-01`, -1);
const nkWinName = win => win === 'all' ? 'すべての窓口' : nkWin(win)?.name || '';

// 書きかけを画面に持つ（入れている途中で行を足しても消えないように）
function nkDraftFrom(win, day) {
  const d = nkDay(win, day);
  const lines = {}; if (d) nkLines(d.id).forEach(l => lines[l.item_id] = { cnt: l.cnt, cash: l.cash, card: l.card });
  return { win, day, id: d?.id || null, lines, coins: { ...(d?.coins || {}) }, pays: d ? nkPays(d.id).map(p => ({ ringi: p.ringi_id, title: p.title, payee: p.payee, amount: p.amount })) : [],
    deposit: d && d.counted ? d.deposit : null, rece: d?.rece_total ?? null, note: d?.note || '', reason: d?.diff_reason || '', ask: d?.asked_to || null };
}
const nkNum = v => { const n = parseInt(toHalf(String(v ?? '')).replace(/[^0-9]/g, ''), 10); return Number.isFinite(n) ? n : 0; };
const nkNumOrNull = v => String(v ?? '').trim() === '' ? null : nkNum(v);
// 画面の入力を書きかけに読む
function nkRead() {
  const f = $('#nkForm'), D = NK.draft; if (!f || !D) return D;
  f.querySelectorAll('[data-li]').forEach(el => { const x = D.lines[el.dataset.li] || (D.lines[el.dataset.li] = { cnt: 0, cash: 0, card: 0 }); x[el.dataset.f] = nkNum(el.value); });
  f.querySelectorAll('[data-coin]').forEach(el => { D.coins[el.dataset.coin] = nkNum(el.value); });
  f.querySelectorAll('[data-pi]').forEach(el => { const p = D.pays[+el.dataset.pi]; if (p) p[el.dataset.f] = el.dataset.f === 'amount' ? nkNum(el.value) : el.value; });
  const dep = $('#nkDep'); if (dep) D.deposit = dep.dataset.touched === '1' ? nkNumOrNull(dep.value) : null;
  const rc = $('#nkRece'); if (rc) D.rece = nkNumOrNull(rc.value);
  const nt = $('#nkNote'); if (nt) D.note = nt.value;
  const rs = $('#nkReason'); if (rs) D.reason = rs.value;
  const ak = $('#nkAsk'); if (ak) D.ask = ak.value || null;
  return D;
}
// 計算（データの側と同じ）
function nkCalc(D) {
  const w = nkWin(D.win), inIds = new Set(nkItems('in').map(i => i.id));
  let ci = 0, cd = 0, co = 0, cnt = 0;
  Object.entries(D.lines).forEach(([id, x]) => { if (inIds.has(+id)) { ci += x.cash; cd += x.card; } else co += x.cash; });
  const po = D.pays.reduce((a, p) => a + nkNum(p.amount), 0);
  Object.entries(D.coins).forEach(([c, n]) => cnt += +c * nkNum(n));
  const prev = nkPrevRec(D.win, D.day);
  const st = prev && prev.counted ? prev.carry : (w?.fund || 0);
  const ex = st + ci - co - po;
  const dep = D.deposit != null ? D.deposit : Math.max(cnt - (w?.fund || 0), 0);
  return { st, ci, cd, co, po, ex, cnt, diff: cnt - ex, dep, carry: cnt - dep, prev, fund: w?.fund || 0 };
}
function nkPaint() {
  const D = nkRead(); if (!D) return;
  const c = nkCalc(D);
  const set = (k, v) => document.querySelectorAll(`[data-nk="${k}"]`).forEach(el => el.textContent = v);
  set('ci', yen(c.ci)); set('cd', yen(c.cd)); set('in', yen(c.ci + c.cd)); set('co', yen(c.co)); set('po', yen(c.po)); set('st', yen(c.st)); set('ex', yen(c.ex)); set('cnt', yen(c.cnt));
  set('carry', yen(c.carry)); set('coAll', yen(c.co + c.po));
  nkItems('in').forEach(i => { const x = D.lines[i.id] || { cash: 0, card: 0 }; set('r' + i.id, yen(x.cash + x.card)); });
  COINS.forEach(k => set('c' + k, yen(k * nkNum(D.coins[k]))));
  document.querySelectorAll('.nkdiffv').forEach(el => { el.textContent = c.cnt ? `${sgn(c.diff)}円` : 'まだ数えていません'; el.classList.toggle('muted', !c.cnt); el.classList.toggle('bad', !!(c.cnt && c.diff)); el.classList.toggle('good', !!(c.cnt && !c.diff)); });
  const rw = $('#nkReasonRow'); if (rw) rw.hidden = !(c.cnt && c.diff);
  const dep = $('#nkDep'); if (dep && dep.dataset.touched !== '1' && document.activeElement !== dep) dep.value = c.cnt ? yen0(c.dep) : '';
  const rc = $('#nkReceRes'); if (rc) { const r = D.rece; rc.innerHTML = r == null ? '<span class="muted">入れると、この表の入金の合計と照らし合わせます</span>' : r === c.ci + c.cd ? `<span class="lbl ok sm">${icon('check')}合っています</span>` : `<span class="lbl back sm">この表のほうが ${sgn(c.ci + c.cd - r)}円</span>`; }
}

VIEWS.nikkei = function () {
  if (!nkCan()) return VIEWS.home();
  const wins = nkWins();
  if (NK.win == null || (NK.win !== 'all' && !nkWin(NK.win))) NK.win = wins[0]?.id ?? null;
  if (NK.tab === 'day' && NK.win === 'all') NK.win = wins[0]?.id ?? null;
  if (!NK.ym) NK.ym = todayYmd().slice(0, 7);
  if (NK.fy == null) NK.fy = curFy();
  if (NK.cy == null) NK.cy = +todayYmd().slice(0, 4);
  const wsel = [...(NK.tab !== 'day' ? [['all', 'すべての窓口']] : []), ...wins.map(w => [w.id, w.name])];
  const chk = nkToCheck(), back = nkFixing();
  const miss = can('nikkei') ? wins.flatMap(w => nkMissing(w.id).filter(m => !m.rec || m.rec.status === 'draft').map(m => ({ ...m, win: w.id }))) : [];
  const ym = todayYmd().slice(0, 7), mt = nkSum(nkDaysIn('all', `${ym}-01`, ymEnd(ym))), [f0, f1] = fyRange(curFy()), yt = nkSum(nkDaysIn('all', f0, f1));
  const head = pageHead('受付の日計表', nkKeiri() ? '受付で2人が確かめて決裁した日計表が、ここに届きます。月と年の合計はいつでも自動で出ます。'
    : '受付の窓口のお金を、毎日締める表です。付けた人が1人目、ほかの人が2人目に確かめて決裁すると、経理に届きます。残高・過不足・月と年の合計は自動で出ます。',
    can('nikkei') && wins.length ? `<button class="btn primary" type="button" data-a="nkToday">${icon('new')}今日の日計表を付ける</button>` : '');
  const tiles = nkKeiri() ? summary([['stamp', 'ok', `${+ym.slice(5)}月に届いた日計表`, S.nkDays.filter(d => d.status === 'ok' && d.day.startsWith(ym)).length, 'data-a="nkTab" data-t="month"', '日'],
      ['undo', 'turn', '訂正あり（今月）', S.nkDays.filter(d => d.rev && d.day.startsWith(ym)).length, 'data-a="nkTab" data-t="month"', '日'], ['warn', 'wait', '訂正中', S.nkDays.filter(d => d.status === 'fix').length, 'data-a="nkTab" data-t="month"', '日']])
    : summary([['stamp', 'turn', '2人目の確認（あなたの番）', chk.length, 'data-a="nkGoList"'],
      ['undo', 'back', '差し戻し・訂正中', back.length, 'data-a="nkGoList"'], ['warn', 'wait', 'まだ出していない日', miss.length, 'data-a="nkGoList"', '日']]);
  const money = `<div class="nkmoney"><button type="button" data-a="nkTab" data-t="month"><span>${+ym.slice(5)}月の入金（すべての窓口）</span><b class="num">${yen(mt.inAll)}</b></button>
    <button type="button" data-a="nkTab" data-t="year"><span>${curFy()}年度の入金（4月から）</span><b class="num">${yen(yt.inAll)}</b></button>
    <button type="button" data-a="nkTab" data-t="month"><span>${+ym.slice(5)}月の過不足</span><b class="num ${mt.diff ? 'neg' : ''}">${sgn(mt.diff)}円</b></button></div>`;
  const todoList = [...chk.map((d, i) => ({ d, t: `${P(d.sent_by)?.name || ''}さんから、2人目の確認のお願い${d.asked_to === S.me.id ? '（あなたに）' : ''}${i === 0 || chk[i - 1].window_id !== d.window_id ? '' : '（前の日のあとで）'}`, c: 'wait' })),
    ...back.map(d => ({ d, t: d.status === 'fix' ? `訂正中：${d.fix_reason}` : `差し戻し：${d.back_note}`, c: d.status === 'fix' ? 'fixing' : 'back' })),
    ...miss.slice(0, 8).map(m => ({ m, t: m.rec ? '書きかけのままです' : 'まだ付けていません', c: 'line' }))];
  const todo = todoList.length ? `<section class="panel flush" id="nkTodo"><div class="panel-h"><h2>やること（${todoList.length}件）</h2></div><ul class="mini">${todoList.map(x => { const win = x.d ? x.d.window_id : x.m.win, day = x.d ? x.d.day : x.m.day;
    return `<li class="click" data-a="nkOpen" data-win="${win}" data-day="${day}"><span class="tdi">${icon('yen')}</span><div class="x"><b>${esc(nkWin(win)?.name || '')}　${dayLabel(day)}</b><span>${esc(x.t)}</span></div><span class="lbl ${x.c} sm">${x.d ? NKST[x.d.status][1] : x.m.rec ? '書きかけ' : 'まだ'}</span>${icon('chevr')}</li>`; }).join('')}</ul></section>` : '';
  const body = NK.tab === 'month' ? nkMonthView() : NK.tab === 'year' ? nkYearView() : nkDayView();
  return `${head}<div class="nksums">${tiles}</div>${money}${todo}
    <div class="nkbar">${tabs([['day', '日ごと'], ['month', '月の合計'], ['year', '年の合計']], NK.tab, 'data-nkt')}
      <label class="nkwin"><span>窓口</span><select id="nkWinSel">${wsel.map(([v, l]) => `<option value="${v}" ${String(v) === String(NK.win) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
      ${can('nikkei') ? `<button class="btn sm text" type="button" data-a="nkWinNew">${icon('admin')}窓口と準備金</button>` : ''}</div>
    ${nkWinForm()}
    ${body}`;
};

// ---- 日ごと：月の日の帯（上）と、選んだ日の日計表
// 開いたときに出す日：自分の番のもの（確かめる・差し戻し・まだの日）の古いもの、なければ今日
function nkDefaultDay(win) {
  const w = nkWin(win), today = todayYmd();
  const c = nkToCheck().find(d => d.window_id === win); if (c) return c.day;
  if (nkKeiri()) return S.nkDays.filter(d => d.window_id === win && d.status === 'ok').map(d => d.day).sort().pop() || today;
  if (can('nikkei')) {
    const b = S.nkDays.filter(d => d.window_id === win && (d.status === 'back' || d.status === 'fix')).sort((a, b) => a.day.localeCompare(b.day))[0]; if (b) return b.day;
    const m = nkMissing(win).filter(x => !x.rec || x.rec.status === 'draft').map(x => x.day).sort()[0]; if (m) return m;
  }
  if (w && (w.open_days.includes(isoDow(today)) || nkDay(win, today))) return today;
  return S.nkDays.filter(d => d.window_id === win).map(d => d.day).sort().pop() || today;
}
function nkDayView() {
  const win = NK.win; if (win == null) return `<section class="panel">${emptyArt('窓口がまだありません', can('nikkei') ? '「窓口と準備金」から足してください' : '')}</section>`;
  if (!NK.sel || NK.sel.win !== win) { const d = nkDefaultDay(win); NK.sel = { win, day: d }; NK.ym = d.slice(0, 7); }
  const w = nkWin(win), ym = NK.ym, first = `${ym}-01`, last = ymEnd(ym), today = todayYmd(), sel = NK.sel.day;
  const cells = [];
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const r = nkDay(win, d), open = w.open_days.includes(isoDow(d)), fut = d > today;
    const st = r ? r.status : fut || !open ? '' : 'none';
    cells.push(`<button type="button" class="nkd ${sel === d ? 'cur' : ''} ${!open && !r ? 'closed' : ''} ${d === today ? 'today' : ''} w${wdOf(d)}" ${fut ? 'disabled' : `data-a="nkOpen" data-win="${win}" data-day="${d}"`}
      aria-label="${dayLabel(d)}${r ? ' ' + NKST[r.status][1] : open && !fut ? ' まだ' : ''}"${sel === d ? ' aria-current="date"' : ''}><span class="n">${+d.slice(8)}</span><span class="w">${WDJ[wdOf(d)]}</span><i class="st ${st}"></i></button>`);
  }
  const strip = `<section class="panel nkstrip"><div class="nkstriph"><button class="btn sm text" type="button" data-a="nkYm" data-n="-1" aria-label="前の月">${icon('back')}</button><b>${monthLabel(ym)}</b>${ym < today.slice(0, 7) ? `<button class="btn sm text" type="button" data-a="nkYm" data-n="1" aria-label="次の月">${icon('chevr')}</button>` : '<span class="nkspc"></span>'}
    <span class="nklegend"><span><i class="st ok"></i>決裁済み</span>${nkKeiri() ? '<span><i class="st fix"></i>訂正中</span><span><i class="st none"></i>まだ届いていない</span>' : '<span><i class="st sent"></i>2人目の確認待ち</span><span><i class="st back"></i>差し戻し</span><span><i class="st fix"></i>訂正中</span><span><i class="st draft"></i>書きかけ</span><span><i class="st none"></i>まだ</span>'}</span></div>
    <div class="nkdays" id="nkDays">${cells.join('')}</div></section>`;
  return `${strip}${sel.slice(0, 7) === ym ? nkDayPanel(win, sel) : `<section class="panel">${emptyArt('上の帯から日を選んでください')}</section>`}`;
}

function nkDayPanel(win, day) {
  const d = nkDay(win, day), w = nkWin(win), edit = nkCanEdit(d);
  if (!d && nkKeiri()) return `<section class="panel nkday" id="nkDayP">${emptyArt(`${esc(w.name)}　${dayLabel(day)}の日計表は、まだ届いていません`, '受付で2人が確かめて決裁すると、ここに届きます')}</section>`;
  const stamp = d ? d.status + d.sent_at + d.back_at + d.start_cash + d.rev : 'new';
  if (!NK.draft || NK.draft.win !== win || NK.draft.day !== day || NK.draft.id !== (d?.id || null) || NK.draft.stamp !== stamp) { NK.draft = nkDraftFrom(win, day); NK.draft.stamp = stamp; }
  const D = NK.draft, c = nkCalc(D);
  const st = d ? `<span class="lbl ${NKST[d.status][0]}">${NKST[d.status][1]}</span>` : '<span class="lbl line">まだ付けていません</span>';
  const prevD = addDays(day, -1), nextD = addDays(day, 1);
  // 流れ：付けて1人目の確認 → 2人目の確認（決裁）→ 経理へ
  const flow = d && d.status !== 'draft' ? `<ol class="nkflow">
      <li class="${d.sent_by && d.status !== 'fix' ? 'done' : 'cur'}"><span class="k">1人目（付けて確認）</span><b>${d.sent_by && d.status !== 'fix' ? `${esc(P(d.sent_by).name)}` : d.status === 'fix' ? '訂正して出し直す' : ''}</b>${d.sent_by && d.status !== 'fix' ? `<small>${fmtAt(d.sent_at)}</small>` : ''}</li>
      <li class="${d.status === 'ok' ? 'done' : d.status === 'sent' ? 'cur' : ''}"><span class="k">2人目（確認して決裁）</span><b>${d.status === 'ok' ? esc(P(d.ok_by).name) : d.status === 'sent' ? (d.asked_to ? `${esc(P(d.asked_to).name)}さんにお願い中` : '受付のだれかにお願い中') : d.status === 'back' ? `差し戻し（${d.back_by ? esc(P(d.back_by).name) : '自動'}）` : ''}</b>${d.status === 'ok' ? `<small>${fmtAt(d.ok_at)}</small>` : ''}</li>
      <li class="${d.status === 'ok' ? 'done' : ''}"><span class="k">経理へ</span><b>${d.status === 'ok' ? (d.rev ? '届きました（訂正あり）' : '届きました') : ''}</b></li></ol>`
    : d && d.made_by ? `<p class="sub">付けている人：${esc(P(d.made_by).name)}</p>` : '';
  const revs = d ? nkRevs(d.id) : [];
  const fmt = v => v ? yen0(v) : '';
  const inp = (attrs, v, ro, cls = '') => ro ? `<span class="num ${cls}">${v ? yen0(v) : '<span class="muted">0</span>'}</span>` : `<input class="num ${cls}" inputmode="numeric" autocomplete="off" enterkeyhint="next" ${attrs} value="${fmt(v)}" placeholder="0">`;
  const inRows = nkItems('in').map(i => { const x = D.lines[i.id] || { cnt: 0, cash: 0, card: 0 };
    return `<tr><th><b>${esc(i.name)}</b>${i.hint ? `<span class="sub">${esc(i.hint)}</span>` : ''}</th><td class="n" data-l="件数">${inp(`data-li="${i.id}" data-f="cnt" aria-label="${esc(i.name)}の件数"`, x.cnt, !edit, 'cnt')}</td>
      <td data-l="現金">${inp(`data-li="${i.id}" data-f="cash" aria-label="${esc(i.name)}の現金"`, x.cash, !edit)}</td><td data-l="カード等">${inp(`data-li="${i.id}" data-f="card" aria-label="${esc(i.name)}のカード・電子マネー"`, x.card, !edit)}</td><td class="t num" data-l="計" data-nk="r${i.id}">${yen(x.cash + x.card)}</td></tr>`; }).join('');
  const outRows = nkItems('out').map(i => { const x = D.lines[i.id] || { cnt: 0, cash: 0 };
    return `<tr><th><b>${esc(i.name)}</b>${i.hint ? `<span class="sub">${esc(i.hint)}</span>` : ''}</th><td class="n" data-l="件数">${inp(`data-li="${i.id}" data-f="cnt" aria-label="${esc(i.name)}の件数"`, x.cnt, !edit, 'cnt')}</td><td data-l="現金">${inp(`data-li="${i.id}" data-f="cash" aria-label="${esc(i.name)}の現金"`, x.cash, !edit)}</td></tr>`; }).join('');
  // 支払：決裁済みのお金・購入の申請から選ぶ（まだどこでも払っていないもの）
  const paidR = new Set(S.nkPays.filter(p => p.ringi_id && p.day_id !== D.id).map(p => p.ringi_id));
  D.pays.forEach(p => p.ringi && paidR.add(p.ringi));
  const cand = S.ringi.filter(r => r.status === 'ok' && T(r.type_id)?.grp === 'お金・購入' && r.amount != null && !paidR.has(r.id)).sort((a, b) => b.id - a.id);
  const payRows = D.pays.map((p, i) => `<tr><td>${p.ringi ? `<button type="button" class="btn sm text nkrlink" data-open="${p.ringi}" title="申請を開く">${no(R(p.ringi) || { id: p.ringi })}</button> ` : ''}${edit && !p.ringi ? `<input data-pi="${i}" data-f="title" value="${esc(p.title)}" placeholder="何を買ったか（例：郵便切手）" aria-label="支払の中身" enterkeyhint="next">` : `<b>${esc(p.title)}</b>`}</td>
    <td>${edit ? `<input data-pi="${i}" data-f="payee" value="${esc(p.payee || '')}" placeholder="払った先" aria-label="払った先" enterkeyhint="next">` : esc(p.payee || '')}</td>
    <td>${edit ? `<input class="num" inputmode="numeric" data-pi="${i}" data-f="amount" value="${fmt(p.amount)}" placeholder="0" aria-label="支払の金額" enterkeyhint="next">` : `<span class="num">${yen0(p.amount)}</span>`}${p.ringi && R(p.ringi) && num(R(p.ringi).amount) !== nkNum(p.amount) ? `<span class="sub nkwarn">申請は${yen(R(p.ringi).amount)}</span>` : ''}</td>
    <td class="x">${edit ? `<button class="btn sm text" type="button" data-a="nkPayDel" data-i="${i}" aria-label="この支払を外す">${icon('x')}</button>` : ''}</td></tr>`).join('');
  const coinRows = COINS.map(k => `<tr><th>${coinName(k)}</th><td>${inp(`data-coin="${k}" aria-label="${coinName(k)}の枚数"`, nkNum(D.coins[k]), !edit, 'cnt')}<span class="u">枚</span></td><td class="t num" data-nk="c${k}">${yen(k * nkNum(D.coins[k]))}</td></tr>`).join('');
  // 気をつけること：前の日がまだ締まっていない・前の開いている日の日計表がない
  const warns = [];
  if (edit) {
    const pv = c.prev;
    if (pv && ['draft', 'back'].includes(pv.status)) warns.push(`前の日（${dayLabel(pv.day)}）の日計表が、まだ${pv.status === 'draft' ? '書きかけ' : '差し戻しのまま'}です。${pv.counted ? '' : '始まりの現金は、仮に準備金で計算しています。'}出すのは、前の日を出してからです。<button type="button" class="btn sm text" data-a="nkOpen" data-win="${win}" data-day="${pv.day}">前の日を開く</button>`);
    let g = addDays(day, -1), k = 0; while (k < 14 && !w.open_days.includes(isoDow(g))) { g = addDays(g, -1); k++; }
    if (k < 14 && (!pv || pv.day < g) && S.nkDays.some(x => x.window_id === win && x.day < g)) warns.push(`前の開いている日（${dayLabel(g)}）の日計表がありません。休みの日でなければ、先に付けてください。<button type="button" class="btn sm text" data-a="nkOpen" data-win="${win}" data-day="${g}">その日を開く</button>`);
  }
  if (nkCanCheck(d)) { const pv = S.nkDays.filter(x => x.window_id === win && x.day < day && x.status !== 'ok').sort((a, b) => b.day.localeCompare(a.day))[0];
    if (pv) warns.push(`前の日（${dayLabel(pv.day)}）がまだ決裁済みではありません。確かめは古い日からです。<button type="button" class="btn sm text" data-a="nkOpen" data-win="${win}" data-day="${pv.day}">前の日を開く</button>`); }
  if (edit && d && d.status === 'fix') { const nx = S.nkDays.filter(x => x.window_id === win && x.day > day).sort((a, b) => a.day.localeCompare(b.day))[0];
    if (nx && nx.status === 'ok') warns.push(`次の日（${dayLabel(nx.day)}）がもう決裁済みなので、「次の日に残す現金」（${yen(d.carry)}）は変えられません。数えた現金・預ける額はそのままで、項目や件数を直してください。`); }
  const lockNote = !d ? '' : d.status === 'sent' ? (nkMine(d) ? '2人目の確認待ちです。自分では決裁できません。直すときは、2人目の人に差し戻してもらってください。' : !can('nikkei') ? '2人目の確認待ちです。' : '')
    : d.status === 'ok' ? (can('nikkei') ? '決裁済みです。直すときは「訂正する」を押してください（元の形は「訂正前」として残ります）。' : '') : '';
  const dayTotals = (() => { const m = nkSum(nkDaysIn(win, `${day.slice(0, 7)}-01`, day)), [f0] = fyRange(fyOf(day)), y = nkSum(nkDaysIn(win, f0, day));
    return `<p class="nkcum">この日までの入金（${esc(w.name)}）：<b>${+day.slice(5, 7)}月 ${yen(m.inAll)}</b>（${m.n}日）　<b>${fyOf(day)}年度 ${yen(y.inAll)}</b>（${y.n}日）</p>`; })();
  const diffTxt = c.cnt ? `${sgn(c.diff)}円` : 'まだ数えていません', diffCls = !c.cnt ? 'muted' : c.diff ? 'bad' : 'good';
  const chkBar = nkCanCheck(d) ? (NK.backOpen ? `<label class="f grow"><span class="fl">差し戻す理由</span><input id="nkBackNote" placeholder="例：文書料の件数を確かめてください"></label><button class="btn" type="button" data-a="nkBackCancel">やめる</button><button class="btn danger" type="button" data-a="nkBack">${icon('undo')}差し戻す</button>`
    : `<button class="btn" type="button" data-a="nkBackOpen">${icon('undo')}差し戻す</button><button class="btn primary" type="button" data-a="nkOk">${icon('stamp')}<span class="nkl">2人目の確認をして</span>決裁する</button>`) : '';
  // 決裁のあとの訂正：理由を書いて始める
  const fixBar = d && d.status === 'ok' && can('nikkei') ? (NK.fixOpen ? `<label class="f grow"><span class="fl">訂正の理由</span><input id="nkFixNote" placeholder="例：文書料と自費の入れまちがい"></label><button class="btn" type="button" data-a="nkFixClose">やめる</button><button class="btn primary" type="button" data-a="nkFix">${icon('swap')}訂正を始める</button>`
    : `<span class="small muted">決裁済み${d.rev ? `・訂正あり（${d.rev}回）` : ''}</span><button class="btn" type="button" data-a="nkFixOpen">${icon('swap')}訂正する</button>`) : '';
  // 2人目をお願いする人（空＝受付のだれでも）
  const ask = nkPeople(), askSel = edit ? `<label class="nkask"><span>2人目をお願いする人</span><select id="nkAsk"><option value="">受付のだれでも</option>${ask.map(id => `<option value="${id}" ${D.ask === id ? 'selected' : ''}>${esc(P(id).name)}</option>`).join('')}</select></label>` : '';
  return `<section class="panel nkday" id="nkDayP">
    <div class="nkdh"><button class="btn sm text" type="button" data-a="nkOpen" data-win="${win}" data-day="${prevD}" aria-label="前の日">${icon('back')}</button>
      <h2>${esc(w.name)}　${dayLabel(day)}の日計表</h2>${day < todayYmd() ? `<button class="btn sm text" type="button" data-a="nkOpen" data-win="${win}" data-day="${nextD}" aria-label="次の日">${icon('chevr')}</button>` : ''}${st}<span class="sp"></span>
      ${d && d.status !== 'draft' ? `<button class="btn sm" type="button" data-a="nkPrint">${icon('print')}A4で見る・印刷・PDF</button>` : ''}</div>
    ${flow}
    ${dayTotals}
    ${d && d.status === 'back' ? `<div class="nkbacknote">${icon('undo')}<div><b>差し戻されました（${d.back_by ? esc(P(d.back_by).name) + '・' : ''}${fmtAt(d.back_at)}）</b><br>${esc(d.back_note)}</div></div>` : ''}
    ${d && d.status === 'fix' ? `<div class="nkbacknote nkfixnote">${icon('swap')}<div><b>訂正中（${d.fix_by ? esc(P(d.fix_by).name) + '・' : ''}${fmtAt(d.fix_at)}）</b><br>理由：${esc(d.fix_reason)}<br><small>直して「1人目の確認をして、2人目にお願いする」を押すと、もう一度2人で確かめます。決裁されると、経理に「訂正あり」と届きます。</small></div>${can('nikkei') ? `<button class="btn sm" type="button" data-a="nkFixUndo">訂正をやめる</button>` : ''}</div>` : ''}
    ${d && d.rev && d.status !== 'fix' ? `<p class="nkrevnote">${icon('swap')}訂正あり（${d.rev}回）　最新の理由：${esc(d.fix_reason)}（${d.fix_by ? esc(P(d.fix_by).name) + '・' : ''}${fmtAt(d.fix_at)}）</p>` : ''}
    ${warns.map(x => `<div class="nkwarnbox">${icon('warn')}<div>${x}</div></div>`).join('')}
    ${lockNote ? `<p class="hint">${lockNote}</p>` : ''}
    ${revs.length ? nkRevList(d, revs) : ''}
    <form id="nkForm" class="nkform" autocomplete="off" novalidate>
      <div class="nkcols">
        <div class="nkcol">
          <h3>入金</h3>
          <div class="nktab"><table class="nkio nkin"><thead><tr><th>項目</th><th>件数</th><th>現金</th><th>カード・電子マネー</th><th>計</th></tr></thead><tbody>${inRows}</tbody>
            <tfoot><tr><th>入金の合計</th><td class="e"></td><td class="num" data-l="現金" data-nk="ci">${yen(c.ci)}</td><td class="num" data-l="カード等" data-nk="cd">${yen(c.cd)}</td><td class="t num" data-l="計" data-nk="in">${yen(c.ci + c.cd)}</td></tr></tfoot></table></div>
          <h3>出金（窓口の現金から）</h3>
          <div class="nktab"><table class="nkio nkout"><thead><tr><th>項目</th><th>件数</th><th>現金</th></tr></thead><tbody>${outRows}</tbody>
            <tfoot><tr><th>出金の合計</th><td class="e"></td><td class="num" data-nk="co">${yen(c.co)}</td></tr></tfoot></table></div>
          <h3>支払（物品購入など）</h3>
          ${D.pays.length ? `<div class="nktab"><table class="nkpay"><thead><tr><th>中身</th><th>払った先</th><th>金額</th><th></th></tr></thead><tbody>${payRows}</tbody>
            <tfoot><tr><th colspan="2">支払の合計</th><td class="num" data-nk="po">${yen(c.po)}</td><td></td></tr></tfoot></table></div>` : `<p class="sub">この日の支払はありません。</p>`}
          ${edit ? `<div class="nkpayadd"><label class="f"><span class="fl">決裁済みの申請から選ぶ（${cand.length}件）</span><select id="nkPayPick"><option value="">選ぶ</option>${cand.map(r => `<option value="${r.id}">${esc(no(r))} ${esc(r.title)}（${yen(r.amount)}・${esc(P(r.owner_id).name)}）</option>`).join('')}</select></label>
            <button class="btn sm" type="button" data-a="nkPayAdd">${icon('new')}申請なしで足す</button></div>
            <p class="small muted">申請から選ぶと、中身・金額・購入先が入ります。2人目の確認で決裁されると、その申請の「購入の進み」も支払済みになります（二重に付けなくてよい）。</p>` : ''}
        </div>
        <div class="nkcol">
          <h3>現金を数える（金種）</h3>
          <div class="nktab"><table class="nkcoin"><tbody>${coinRows}</tbody><tfoot><tr><th>数えた現金</th><td></td><td class="t num" data-nk="cnt">${yen(c.cnt)}</td></tr></tfoot></table></div>
          <h3>締め</h3>
          <table class="nkcalc">
            <tr><th>始まりの現金<span class="sub">${c.prev && c.prev.counted ? `${md(c.prev.day)}に残した現金` : `つり銭準備金`}</span></th><td class="num" data-nk="st">${yen(c.st)}</td></tr>
            <tr><th>＋ 現金の入金</th><td class="num" data-nk="ci">${yen(c.ci)}</td></tr>
            <tr><th>− 出金と支払</th><td class="num" data-nk="coAll">${yen(c.co + c.po)}</td></tr>
            <tr class="sum"><th>＝ あるべき現金</th><td class="num" data-nk="ex">${yen(c.ex)}</td></tr>
            <tr><th>数えた現金</th><td class="num" data-nk="cnt">${yen(c.cnt)}</td></tr>
            <tr class="sum"><th>過不足<span class="sub">数えた − あるべき</span></th><td><span class="num nkdiff nkdiffv ${diffCls}">${diffTxt}</span></td></tr>
            <tr id="nkReasonRow" ${c.cnt && c.diff ? '' : 'hidden'}><th>過不足の理由<span class="sub">ないと出せません</span></th><td>${edit ? `<textarea id="nkReason" rows="2" placeholder="例：おつりの渡しまちがいと思われます">${esc(D.reason)}</textarea>` : esc(D.reason)}</td></tr>
            <tr><th>銀行へ預ける額<span class="sub">ふつうは 数えた − 準備金（${yen(c.fund)}）</span></th><td>${edit ? `<input id="nkDep" class="num" inputmode="numeric" enterkeyhint="next" value="${c.cnt ? yen0(c.dep) : ''}" ${D.deposit != null ? 'data-touched="1"' : ''}>` : `<span class="num">${yen(d?.deposit)}</span>`}</td></tr>
            <tr><th>次の日に残す現金</th><td class="num" data-nk="carry">${yen(c.carry)}</td></tr>
            <tr><th>会計のシステムの入金の合計<span class="sub">照らし合わせ（なくてもよい）</span></th><td>${edit ? `<input id="nkRece" class="num" inputmode="numeric" enterkeyhint="next" value="${D.rece != null ? yen0(D.rece) : ''}" placeholder="レセコンの日計の数字">` : D.rece != null ? `<span class="num">${yen(D.rece)}</span>` : '<span class="muted">なし</span>'}<div id="nkReceRes"></div></td></tr>
          </table>
          <label class="f"><span class="fl">メモ<span class="opt">なくてもよい</span></span>${edit ? `<input id="nkNote" value="${esc(D.note)}" enterkeyhint="done">` : `<span>${esc(D.note) || '<span class="muted">なし</span>'}</span>`}</label>
        </div>
      </div>
      ${edit || chkBar || fixBar ? `<div class="nkfoot"><div class="nkfs"><span><small>あるべき現金</small><b class="num" data-nk="ex">${yen(c.ex)}</b></span><span><small>数えた現金</small><b class="num" data-nk="cnt">${yen(c.cnt)}</b></span><span><small>過不足</small><b class="num nkdiffv ${diffCls}">${diffTxt}</b></span></div>
        <div class="nkfb">${edit ? `${askSel}<button class="btn" type="button" data-a="nkSave">書きかけで残す</button><button class="btn primary" type="submit">${icon('send')}<span class="nkl">1人目の確認をして、</span>2人目にお願いする</button>` : chkBar || fixBar}</div></div>` : ''}
    </form>
  </section>`;
}

// ---- 前の形（差し戻す前・訂正する前）。開いたときだけ見る。それぞれ、そのあとで変わった所を出す
function nkSnapDay(v) { return { ...v.snap, lines: v.snap.lines || [], pays: (v.snap.pays || []).map(p => ({ ...p })), _rev: v }; }
function nkCurDay(d) { return { ...d, lines: nkLines(d.id), pays: nkPays(d.id) }; }
function nkDiffs(a, b) {   // a：前の形、b：あとの形 → 変わった所の短い言葉
  const out = [], nm = id => S.nkItems.find(i => i.id === id)?.name || '項目';
  const L = (x, id) => x.lines.find(l => l.item_id === id) || { cnt: 0, cash: 0, card: 0 };
  const ids = [...new Set([...a.lines, ...b.lines].map(l => l.item_id))];
  ids.forEach(id => { const x = L(a, id), y = L(b, id);
    if (x.cnt !== y.cnt) out.push(`${nm(id)}の件数 ${x.cnt}→${y.cnt}`);
    if (x.cash !== y.cash) out.push(`${nm(id)}の現金 ${yen(x.cash)}→${yen(y.cash)}`);
    if (x.card !== y.card) out.push(`${nm(id)}のカード等 ${yen(x.card)}→${yen(y.card)}`); });
  const pk = x => x.pays.map(p => `${p.title}/${p.payee}/${p.amount}`).join('|');
  if (pk(a) !== pk(b)) out.push(`支払 ${a.pays.length}件 ${yen(a.pay_out)}→${b.pays.length}件 ${yen(b.pay_out)}`);
  [['counted', '数えた現金'], ['deposit', '預ける額'], ['carry', '次の日に残す現金'], ['diff', '過不足'], ['rece_total', '会計のシステムの入金']].forEach(([k, l]) => { if ((a[k] ?? null) !== (b[k] ?? null)) out.push(`${l} ${a[k] == null ? 'なし' : yen(a[k])}→${b[k] == null ? 'なし' : yen(b[k])}`); });
  if ((a.diff_reason || '') !== (b.diff_reason || '')) out.push('過不足の理由');
  if ((a.note || '') !== (b.note || '')) out.push('メモ');
  return out;
}
function nkRevList(d, revs) {
  const cur = nkCurDay(d);
  const rows = revs.map((v, i) => { const a = nkSnapDay(v), b = i + 1 < revs.length ? nkSnapDay(revs[i + 1]) : cur, ch = nkDiffs(a, b);
    return `<li><span class="lbl ${v.kind === 'fix' ? 'turn' : 'back'} sm">${v.kind === 'fix' ? '訂正前' : '差し戻す前'}</span><div class="x"><b>${v.kind === 'fix' ? `決裁済みだった形（${a.ok_by ? esc(P(a.ok_by).name) + 'が決裁・' : ''}${fmtAt(a.ok_at)}）` : `出したときの形（${a.sent_by ? esc(P(a.sent_by).name) + '・' : ''}${fmtAt(a.sent_at)}）`}</b>
      <span>${v.kind === 'fix' ? '訂正の理由' : '差し戻しの理由'}：${esc(v.reason)}（${v.by_id ? esc(P(v.by_id).name) + '・' : ''}${fmtAt(v.at)}）</span>
      <span class="nkch">${i + 1 < revs.length ? 'そのあと' : 'いまの形までに'}変わった所：${ch.length ? ch.map(esc).join('、') : '<span class="muted">まだありません</span>'}</span></div>
      <button class="btn sm" type="button" data-a="nkRevPrint" data-rid="${v.id}">${icon('print')}A4で見る</button></li>`; }).join('');
  return `<details class="nkrevs"><summary>${icon('hist')}これまでの形（${revs.length}）<span class="small muted">表・合計・経理に出るのは、いまの形だけです</span></summary><ul class="mini">${rows}</ul></details>`;
}

// ---- 紙の形（その日の日計表を A4 1枚。申請書と同じ作り：右上に番号と日付、題、印の欄、表）
function nkPrintDoc(d) {   // d：その日の行。前の形（nkSnapDay）を渡すと、その形で（「訂正前」などと大きく出す）
  const old = d._rev, w = nkWin(d.window_id), lines = old ? d.lines : nkLines(d.id), pays = old ? d.pays : nkPays(d.id);
  const L = id => lines.find(l => l.item_id === id) || { cnt: 0, cash: 0, card: 0 };
  const hk = (id, at) => id ? `<div class="hanko"><span class="n">${esc(P(id).name.split(' ')[0])}</span><span class="d">${fmtDay(at)}</span></div>` : '';
  const cell = (label, stamp, who) => `<td><div class="ph">${label}</div><div class="pb">${stamp}</div><div class="pw">${who}</div></td>`;
  const m = nkSum(nkDaysIn(d.window_id, `${d.day.slice(0, 7)}-01`, d.day)), [f0] = fyRange(fyOf(d.day)), y = nkSum(nkDaysIn(d.window_id, f0, d.day));
  const ins = nkItems('in'), outs = nkItems('out');
  const coins = COINS.filter(k => nkNum(d.coins[k]));
  return `<div class="printdoc pmain nkprint">
    <div class="pdtop"><div class="pdno">${esc(w.name)}<br>${d.day.replace(/-/g, '/')}（${WDJ[wdOf(d.day)]}）</div></div>
    <div class="pdtitle">日 計 表${old ? `<span class="nkold">${old.kind === 'fix' ? '訂正前の形' : '差し戻す前の形'}（最新ではありません）</span>` : ''}</div>
    <table class="pstamp" style="--cw:26mm"><tr>${cell('2人目（決裁）', d.status === 'ok' ? hk(d.ok_by, d.ok_at) : '', d.status === 'ok' && d.ok_by ? esc(P(d.ok_by).name) : '')}${cell('1人目（付けて確認）', d.status !== 'draft' && d.status !== 'fix' ? hk(d.sent_by, d.sent_at) : '', d.sent_by && d.status !== 'draft' && d.status !== 'fix' ? esc(P(d.sent_by).name) : '')}</tr></table>
    ${d.rev && !old ? `<p class="nkprev">訂正あり（${d.rev}回）　理由：${esc(d.fix_reason)}（${d.fix_by ? esc(P(d.fix_by).name) + '・' : ''}${fmtAt(d.fix_at)}）</p>` : ''}
    <table class="nkp"><thead><tr><th>入金</th><th>件数</th><th>現金</th><th>カード等</th><th>計</th></tr></thead><tbody>
      ${ins.map(i => { const x = L(i.id); return `<tr><td>${esc(i.name)}</td><td>${x.cnt || ''}</td><td>${x.cash ? yen0(x.cash) : ''}</td><td>${x.card ? yen0(x.card) : ''}</td><td>${x.cash + x.card ? yen0(x.cash + x.card) : ''}</td></tr>`; }).join('')}
      <tr class="sum"><td>入金の合計</td><td></td><td>${yen0(d.cash_in)}</td><td>${yen0(d.card_in)}</td><td>${yen0(d.cash_in + d.card_in)}</td></tr></tbody></table>
    <div class="nkp2">
      <table class="nkp"><thead><tr><th>出金・支払</th><th>件数</th><th>金額</th></tr></thead><tbody>
        ${outs.map(i => { const x = L(i.id); return `<tr><td>${esc(i.name)}</td><td>${x.cnt || ''}</td><td>${x.cash ? yen0(x.cash) : ''}</td></tr>`; }).join('')}
        ${pays.map(p => `<tr><td>支払：${esc(p.title)}${p.ringi_id ? `（${esc(no(R(p.ringi_id) || { id: p.ringi_id }))}）` : ''}${p.payee ? `<br><small>${esc(p.payee)}</small>` : ''}</td><td>1</td><td>${yen0(p.amount)}</td></tr>`).join('')}
        <tr class="sum"><td>出金・支払の合計</td><td></td><td>${yen0(d.cash_out)}</td></tr></tbody></table>
      <table class="nkp"><thead><tr><th>金種</th><th>枚数</th><th>金額</th></tr></thead><tbody>
        ${coins.map(k => `<tr><td>${coinName(k)}</td><td>${nkNum(d.coins[k])}</td><td>${yen0(k * nkNum(d.coins[k]))}</td></tr>`).join('')}
        <tr class="sum"><td>数えた現金</td><td></td><td>${yen0(d.counted)}</td></tr></tbody></table>
    </div>
    <table class="pkv nkpk">
      <tr><th>前の日からの現金</th><td>${yen(d.start_cash)}</td><th>あるべき現金</th><td>${yen(d.expected)}</td></tr>
      <tr><th>数えた現金</th><td>${yen(d.counted)}</td><th>過不足</th><td><b>${sgn(d.diff)}円</b>${d.diff_reason ? `<br><small>${esc(d.diff_reason)}</small>` : ''}</td></tr>
      <tr><th>銀行へ預ける額</th><td>${yen(d.deposit)}</td><th>次の日に残す現金</th><td>${yen(d.carry)}</td></tr>
      <tr><th>会計のシステムとの照合</th><td colspan="3">${d.rece_total == null ? 'なし' : d.rece_total === d.cash_in + d.card_in ? `合っている（${yen(d.rece_total)}）` : `${sgn(d.cash_in + d.card_in - d.rece_total)}円ちがう（システム ${yen(d.rece_total)}）`}</td></tr>
      <tr><th>この日までの入金</th><td colspan="3">${+d.day.slice(5, 7)}月 ${yen(m.inAll)}（${m.n}日）　${fyOf(d.day)}年度 ${yen(y.inAll)}（${y.n}日）</td></tr>
      ${d.note ? `<tr><th>メモ</th><td colspan="3">${esc(d.note)}</td></tr>` : ''}
    </table>
    <p class="pfoot">受付の日計表${tri('（お試し版）')}から印刷　${new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}　${old ? '※前の形です（最新ではありません）' : d.status === 'ok' ? '2人で確認・決裁済み' : '※まだ決裁されていません'}${tri('　※架空のデータです')}</p>
  </div>`;
}
// 月のまとめの紙（A4 1枚）
function nkMonthDoc(win, ym) {
  const days = nkDaysIn(win, `${ym}-01`, ymEnd(ym)).sort((a, b) => a.day.localeCompare(b.day) || a.window_id - b.window_id), t = nkSum(days), all = win === 'all';
  return `<div class="printdoc pmain nkprint nkmprint">
    <div class="pdtop"><div class="pdno">${esc(nkWinName(win))}<br>${ym.replace('-', '/')}</div></div>
    <div class="pdtitle">日計表（月のまとめ）</div><p class="nkmsub">${monthLabel(ym)}　${esc(nkWinName(win))}</p>
    <table class="nkp"><thead><tr><th>日</th><th>入金（現金）</th><th>入金（カード等）</th><th>入金の計</th><th>出金</th><th>支払</th><th>過不足</th><th>預けた額</th><th>確認（1人目・2人目）</th></tr></thead>
    <tbody>${days.map(d => `<tr><td>${md(d.day)}（${WDJ[wdOf(d.day)]}）${all ? ` ${esc(nkWin(d.window_id)?.name || '')}` : ''}${d.rev ? ' 訂正あり' : ''}</td><td>${yen0(d.cash_in)}</td><td>${yen0(d.card_in)}</td><td>${yen0(d.cash_in + d.card_in)}</td><td>${yen0(d.cash_out - d.pay_out)}</td><td>${yen0(d.pay_out)}</td><td>${d.counted ? sgn(d.diff) : ''}</td><td>${yen0(d.deposit)}</td><td>${d.status === 'ok' ? `${esc(P(d.sent_by)?.name.split(' ')[0] || '')}・${esc(P(d.ok_by)?.name.split(' ')[0] || '')}` : NKST[d.status][1]}</td></tr>`).join('')}
    <tr class="sum"><td>合計（${t.n}日）</td><td>${yen0(t.cash)}</td><td>${yen0(t.card)}</td><td>${yen0(t.inAll)}</td><td>${yen0(t.out)}</td><td>${yen0(t.pay)}</td><td>${sgn(t.diff)}</td><td>${yen0(t.dep)}</td><td>${t.unok ? `未決裁${t.unok}` : ''}</td></tr></tbody></table>
    <p class="pfoot">受付の日計表${tri('（お試し版）')}から印刷　${new Intl.DateTimeFormat('ja-JP', { timeZone: TZ, dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}${tri('　※架空のデータです')}</p></div>`;
}

// ---- 月の合計
function nkMonthView() {
  const win = NK.win, ym = NK.ym, today = todayYmd();
  const days = nkDaysIn(win, `${ym}-01`, ymEnd(ym)).sort((a, b) => a.day.localeCompare(b.day) || a.window_id - b.window_id);
  const t = nkSum(days), all = win === 'all', okN = days.filter(d => d.status === 'ok').length;
  const row = d => `<tr class="click" data-a="nkOpen" data-win="${d.window_id}" data-day="${d.day}"><td class="nowrap">${dayLabel(d.day)}${all ? `<span class="sub">${esc(nkWin(d.window_id)?.name || '')}</span>` : ''}</td><td><span class="lbl ${NKST[d.status][0]} sm">${NKST[d.status][1]}</span>${d.rev && d.status !== 'fix' ? '<span class="lbl fixdone sm">訂正あり</span>' : ''}</td>
    <td class="num">${yen0(d.cash_in)}</td><td class="num">${yen0(d.card_in)}</td><td class="num"><b>${yen0(d.cash_in + d.card_in)}</b></td><td class="num">${yen0(d.cash_out - d.pay_out)}</td><td class="num">${yen0(d.pay_out)}</td>
    <td class="num ${d.counted && d.diff ? 'neg' : ''}">${d.counted ? sgn(d.diff) : ''}</td><td class="num">${yen0(d.deposit)}</td><td>${d.sent_by && d.status !== 'draft' ? esc(P(d.sent_by).name) : ''}</td><td>${d.status === 'ok' && d.ok_by ? esc(P(d.ok_by).name) : ''}</td></tr>`;
  return `<section class="panel flush"><div class="panel-h nkph"><button class="btn sm text" type="button" data-a="nkYm" data-n="-1" aria-label="前の月">${icon('back')}</button><h2>${monthLabel(ym)}の合計（${esc(nkWinName(win))}）</h2>${ym < today.slice(0, 7) ? `<button class="btn sm text" type="button" data-a="nkYm" data-n="1" aria-label="次の月">${icon('chevr')}</button>` : ''}<span class="sp"></span>
      <div class="nkph-b"><button class="btn sm" type="button" data-a="nkXlsx">${icon('down')}Excelに書き出す</button><button class="btn sm" type="button" data-a="nkPrintM">${icon('print')}まとめをA4で</button>${okN ? `<button class="btn sm" type="button" data-a="nkPrintAll">${icon('print')}決裁済みの日を全部A4で（${okN}枚）</button>` : ''}</div></div>
    ${nkTotals(t)}
    <div class="nktab wide"><table class="nkmon"><thead><tr><th>日</th><th>様子</th><th>入金（現金）</th><th>入金（カード等）</th><th>入金の計</th><th>出金</th><th>支払</th><th>過不足</th><th>預けた額</th><th>1人目（付けた人）</th><th>2人目（決裁）</th></tr></thead>
      <tbody>${days.map(row).join('') || `<tr><td colspan="11" class="nkempty">${emptyArt('この月は、まだありません')}</td></tr>`}</tbody>
      ${days.length ? `<tfoot><tr><th>月の合計（${t.n}日）</th><td></td><td class="num">${yen0(t.cash)}</td><td class="num">${yen0(t.card)}</td><td class="num"><b>${yen0(t.inAll)}</b></td><td class="num">${yen0(t.out)}</td><td class="num">${yen0(t.pay)}</td><td class="num">${sgn(t.diff)}</td><td class="num">${yen0(t.dep)}</td><td colspan="2"></td></tr></tfoot>` : ''}</table></div>
    ${days.length ? nkItemTable(t) : ''}
    <p class="small muted pfoot">${nkKeiri() ? '決裁済みの日（訂正中の日は、いまの数字）で合計しています' : '2人目の確認待ち・差し戻し・訂正中の日も、いまの数字で合計に入れています'}${t.unok ? `（まだ決裁済みでない日が${t.unok}日あります）` : ''}。訂正した日も、表と合計には最新の形だけが入ります。行を押すと、その日の日計表が開きます。</p></section>`;
}
const nkTotals = t => `<div class="nktot"><div><span>入金の合計</span><b class="num">${yen(t.inAll)}</b><small>現金 ${yen(t.cash)}・カード等 ${yen(t.card)}</small></div><div><span>出金（返金など）</span><b class="num">${yen(t.out)}</b></div><div><span>支払（物品購入など）</span><b class="num">${yen(t.pay)}</b></div><div><span>過不足の合計</span><b class="num ${t.diff ? 'neg' : ''}">${sgn(t.diff)}円</b></div><div><span>銀行へ預けた額</span><b class="num">${yen(t.dep)}</b></div></div>`;
const nkItemTable = t => `<div class="nktab wide"><table class="nkitems"><thead><tr><th>項目ごと</th><th>件数</th><th>現金</th><th>カード等</th><th>計</th></tr></thead><tbody>${[...nkItems('in'), ...nkItems('out')].map(i => { const x = t.items[i.id] || { cnt: 0, cash: 0, card: 0 };
  return `<tr><td>${i.kind === 'out' ? '出金：' : ''}${esc(i.name)}</td><td class="num">${yen0(x.cnt)}</td><td class="num">${yen0(x.cash)}</td><td class="num">${i.kind === 'out' ? '' : yen0(x.card)}</td><td class="num">${yen0(x.cash + x.card)}</td></tr>`; }).join('')}</tbody></table></div>`;

// ---- 年の合計（年度：4月〜3月／年：1月〜12月）
const nkYearMonths = () => NK.ymode === 'cy' ? Array.from({ length: 12 }, (_, i) => `${NK.cy}-${String(i + 1).padStart(2, '0')}`) : Array.from({ length: 12 }, (_, i) => ymAdd(`${NK.fy}-04`, i));
const nkYearLabel = () => NK.ymode === 'cy' ? `${NK.cy}年（1月〜12月）` : `${NK.fy}年度（4月〜3月）`;
function nkYearView() {
  const win = NK.win, months = nkYearMonths(), cur = todayYmd().slice(0, 7);
  const rows = months.map(ym => ({ ym, t: nkSum(nkDaysIn(win, `${ym}-01`, ymEnd(ym))) }));
  const t = nkSum(nkDaysIn(win, `${months[0]}-01`, ymEnd(months[11])));
  const canNext = NK.ymode === 'cy' ? NK.cy < +cur.slice(0, 4) : NK.fy < curFy();
  return `<section class="panel flush"><div class="panel-h nkph"><button class="btn sm text" type="button" data-a="nkFy" data-n="-1" aria-label="前の年">${icon('back')}</button><h2>${nkYearLabel()}の合計（${esc(nkWinName(win))}）</h2>${canNext ? `<button class="btn sm text" type="button" data-a="nkFy" data-n="1" aria-label="次の年">${icon('chevr')}</button>` : ''}<span class="sp"></span>
      <div class="nkph-b"><div class="seg" role="group" aria-label="年の数え方"><button type="button" data-a="nkYmode" data-m="fy" class="${NK.ymode === 'fy' ? 'on' : ''}" aria-pressed="${NK.ymode === 'fy'}">年度（4月〜）</button><button type="button" data-a="nkYmode" data-m="cy" class="${NK.ymode === 'cy' ? 'on' : ''}" aria-pressed="${NK.ymode === 'cy'}">年（1月〜）</button></div>
      <button class="btn sm" type="button" data-a="nkXlsxY">${icon('down')}Excelに書き出す</button></div></div>
    ${nkTotals(t)}
    <div class="nktab wide"><table class="nkmon"><thead><tr><th>月</th><th>日数</th><th>入金（現金）</th><th>入金（カード等）</th><th>入金の計</th><th>出金</th><th>支払</th><th>過不足</th><th>預けた額</th></tr></thead>
      <tbody>${rows.map(({ ym, t }) => `<tr class="${t.n ? 'click' : 'muted'}" ${t.n ? `data-a="nkGoMonth" data-ym="${ym}"` : ''}><td>${NK.ymode === 'fy' && +ym.slice(5) <= 3 ? `${+ym.slice(0, 4)}年` : ''}${+ym.slice(5)}月</td><td class="num">${t.n || ''}</td><td class="num">${t.n ? yen0(t.cash) : ''}</td><td class="num">${t.n ? yen0(t.card) : ''}</td><td class="num"><b>${t.n ? yen0(t.inAll) : ''}</b></td><td class="num">${t.n ? yen0(t.out) : ''}</td><td class="num">${t.n ? yen0(t.pay) : ''}</td><td class="num ${t.diff ? 'neg' : ''}">${t.n ? sgn(t.diff) : ''}</td><td class="num">${t.n ? yen0(t.dep) : ''}</td></tr>`).join('')}</tbody>
      <tfoot><tr><th>合計</th><td class="num">${t.n}</td><td class="num">${yen0(t.cash)}</td><td class="num">${yen0(t.card)}</td><td class="num"><b>${yen0(t.inAll)}</b></td><td class="num">${yen0(t.out)}</td><td class="num">${yen0(t.pay)}</td><td class="num">${sgn(t.diff)}</td><td class="num">${yen0(t.dep)}</td></tr></tfoot></table></div>
    ${nkItemTable(t)}
    <p class="small muted pfoot">${tri('お試し版の見本は、今年度の4月からです。')}月を押すと、その月の合計が開きます。</p></section>`;
}

// ---- 窓口と準備金（確かめる人だけ）
function nkWinForm() {
  const f = NK.winForm; if (!f) return '';
  const w = f.id ? nkWin(f.id) : null, od = w ? w.open_days : [1, 2, 3, 4, 5, 6];
  return `<section class="panel" id="nkWinP"><h2>窓口と準備金</h2>
    <ul class="mini">${nkWins().map(x => `<li class="click" data-a="nkWinEdit" data-id="${x.id}"><span class="tdi">${icon('yen')}</span><div class="x"><b>${esc(x.name)}</b><span>準備金 ${yen(x.fund)}・開いている日 ${x.open_days.map(n => WDJ[n % 7]).join('')}</span></div>${icon('chevr')}</li>`).join('')}</ul>
    <form id="nkWinF" class="form" data-id="${w ? w.id : ''}"><h3 class="wide">${w ? `「${esc(w.name)}」を直す` : '窓口を足す'}</h3>
      <label class="f"><span class="fl">窓口の名前</span><input id="nkwName" required value="${esc(w?.name || '')}" placeholder="例：救急の受付"></label>
      <label class="f"><span class="fl">つり銭準備金（円）</span><input id="nkwFund" inputmode="numeric" required value="${w ? w.fund : ''}"></label>
      <fieldset class="f wide"><legend class="fl">開いている曜日（付けていない日を知らせるのに使います）</legend><div class="nkdow">${[1, 2, 3, 4, 5, 6, 7].map(n => `<label><input type="checkbox" name="nkwDow" value="${n}" ${od.includes(n) ? 'checked' : ''}>${WDJ[n % 7]}</label>`).join('')}</div></fieldset>
      <div class="actbar inpanel wide"><button class="btn" type="button" data-a="nkWinClose">閉じる</button>${w ? `<button class="btn text" type="button" data-a="nkWinNew">${icon('new')}新しく足すほうへ</button>` : ''}<span class="sp"></span><button class="btn primary" type="submit">${icon('check')}${w ? '残す' : '足す'}</button></div></form></section>`;
}

// ---- 印刷：印刷の前に、かならず紙の形を見本として出す（12/3 あがさん）。ほかの書類と同じ見本の画面（printA4）を使う
function nkPrintDocs(docs, fileName) {
  if (!docs.length) { toast('印刷するものがありません'); return; }
  printPreview(docs, () => {   // 「印刷する」を押したときだけ、PDFの名前になる題を付ける（やめたときは変えない）
    const old = document.title; document.title = fileName;
    const back = () => { document.title = old; window.removeEventListener('afterprint', back); }; window.addEventListener('afterprint', back);
    arcPrintNow(docs);
  });
}

// ---- Excel（.xlsx）に書き出す。表計算の部品は、使うときだけ読み込む（勤務表の取り込みと同じもの）
function nkSave(X, wb, name) {   // 名前を付けて保存させる（端末の「ダウンロード」に入る）
  const blob = new Blob([X.write(wb, { bookType: 'xlsx', type: 'array' })], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function nkXlsxLib() {
  if (!_xlsx) _xlsx = new Promise((ok, ng) => { const sc = document.createElement('script'); sc.src = 'vendor/xlsx.full.min.js?v=0.18.5'; sc.onload = () => ok(window.XLSX); sc.onerror = () => { _xlsx = null; ng(new Error('Excel を書く部品を読み込めませんでした')); }; document.head.appendChild(sc); });
  return _xlsx;
}
// rows：見出しの下の行（数は数のまま）。sumFrom：合計の式を入れる列（0から）。合計の行は Excel の式（SUM）にする
function nkSheet(X, title, head, rows, sumFrom, sumLabel, skip = new Set()) {
  const aoa = [[title], [], head, ...rows];
  const ws = X.utils.aoa_to_sheet(aoa);
  const r0 = 4, r1 = 3 + rows.length, tr = r1 + 1;   // Excel の行番号（1から）
  if (rows.length) {
    X.utils.sheet_add_aoa(ws, [[sumLabel]], { origin: { r: tr - 1, c: 0 } });
    for (let c = sumFrom; c < head.length; c++) {
      if (skip.has(c) || rows.every(r => typeof r[c] !== 'number')) continue;
      const col = X.utils.encode_col(c);
      ws[`${col}${tr}`] = { t: 'n', v: rows.reduce((x, r) => x + (typeof r[c] === 'number' ? r[c] : 0), 0), f: `SUM(${col}${r0}:${col}${r1})`, z: '#,##0' };   // v は開いたときにすぐ見える値
    }
    ws['!ref'] = X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: tr - 1, c: head.length - 1 } });
  }
  Object.keys(ws).forEach(k => { if (k[0] !== '!' && ws[k].t === 'n' && !ws[k].z) ws[k].z = '#,##0'; });
  ws['!cols'] = head.map((h, i) => ({ wch: i === 0 ? 14 : Math.max(8, Math.min(22, String(h).length * 2 + 2)) }));
  ws['!freeze'] = { xSplit: 1, ySplit: 3 };
  return ws;
}
async function nkXlsxMonth() {
  let X; try { X = await nkXlsxLib(); } catch (e) { toast(e.message); return; }
  const win = NK.win, ym = NK.ym;
  const days = nkDaysIn(win, `${ym}-01`, ymEnd(ym)).sort((x, y) => x.day.localeCompare(y.day) || x.window_id - y.window_id);
  const items = [...nkItems('in'), ...nkItems('out')];
  const head = ['日', '曜日', '窓口', '様子', ...items.flatMap(i => i.kind === 'in' ? [`${i.name}（件数）`, `${i.name}（現金）`, `${i.name}（カード等）`] : [`出金：${i.name}（件数）`, `出金：${i.name}（現金）`]),
    '入金（現金）', '入金（カード等）', '入金の計', '出金', '支払', '前の日からの現金', 'あるべき現金', '数えた現金', '過不足', '過不足の理由', '預けた額', '次の日に残す', '会計のシステムの入金', '1人目（付けた人）', '2人目（決裁）', '訂正', '訂正の理由'];
  const rows = days.map(x => [x.day, WDJ[wdOf(x.day)], nkWin(x.window_id)?.name || '', NKST[x.status][1], ...items.flatMap(i => { const l = nkLines(x.id).find(y => y.item_id === i.id) || { cnt: 0, cash: 0, card: 0 }; return i.kind === 'in' ? [l.cnt, l.cash, l.card] : [l.cnt, l.cash]; }),
    x.cash_in, x.card_in, x.cash_in + x.card_in, x.cash_out - x.pay_out, x.pay_out, x.start_cash, x.expected, x.counted, x.counted ? x.diff : 0, x.diff_reason, x.deposit, x.carry, x.rece_total ?? '', x.sent_by && x.status !== 'draft' ? P(x.sent_by).name : '', x.status === 'ok' && x.ok_by ? P(x.ok_by).name : '', x.rev ? `${x.rev}回` : '', x.rev ? x.fix_reason : '']);
  // 足しても意味のない列（前の日からの現金・あるべき・数えた・次の日に残す・会計のシステム）には、合計の式を付けない
  const noSum = new Set(['前の日からの現金', 'あるべき現金', '数えた現金', '次の日に残す', '会計のシステムの入金'].map(h => head.indexOf(h)));
  const ws = nkSheet(X, `日計表　${monthLabel(ym)}（${nkWinName(win)}）${tri('　※お試し版・架空のデータ')}`, head, rows, 4, `月の合計（${days.length}日）`, noSum);
  const t = nkSum(days);
  const ws2 = nkSheet(X, `日計表　${monthLabel(ym)}の項目ごと（${nkWinName(win)}）`, ['項目', '件数', '現金', 'カード等', '計'],
    items.map(i => { const x = t.items[i.id] || { cnt: 0, cash: 0, card: 0 }; return [(i.kind === 'out' ? '出金：' : '') + i.name, x.cnt, x.cash, i.kind === 'out' ? '' : x.card, x.cash + x.card]; }), 1, '合計');
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, '日ごと'); X.utils.book_append_sheet(wb, ws2, '項目ごと');
  nkSave(X, wb, `nikkei_${ym.replace('-', '')}${win === 'all' ? '' : '_w' + win}.xlsx`);   // ファイル名は英数字だけ（ほかの書き出しと同じ。端末によって日本語の名前が崩れるため）
  toast(`${monthLabel(ym)}の日計表（${days.length}日分）を Excel に書き出しました`);
}
async function nkXlsxYear() {
  let X; try { X = await nkXlsxLib(); } catch (e) { toast(e.message); return; }
  const win = NK.win, months = nkYearMonths();
  const rows = months.map(ym => { const t = nkSum(nkDaysIn(win, `${ym}-01`, ymEnd(ym))); return [monthLabel(ym), t.n, t.cash, t.card, t.inAll, t.out, t.pay, t.diff, t.dep]; });
  const ws = nkSheet(X, `日計表　${nkYearLabel()}の合計（${nkWinName(win)}）${tri('　※お試し版・架空のデータ')}`, ['月', '日数', '入金（現金）', '入金（カード等）', '入金の計', '出金', '支払', '過不足', '預けた額'], rows, 1, '合計');
  const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, '月ごと');
  nkSave(X, wb, `nikkei_${NK.ymode === 'cy' ? NK.cy : 'FY' + NK.fy}${win === 'all' ? '' : '_w' + win}.xlsx`);
  toast(`${nkYearLabel()}の合計を Excel に書き出しました`);
}

function nkPayload(send) {
  const D = nkRead(), inIds = new Set(nkItems('in').map(i => i.id));
  return { p_window: D.win, p_day: D.day,
    p_lines: Object.entries(D.lines).map(([id, x]) => ({ item: +id, cnt: x.cnt || 0, cash: x.cash || 0, card: inIds.has(+id) ? x.card || 0 : 0 })).filter(x => x.cnt + x.cash + x.card > 0),
    p_coins: Object.fromEntries(Object.entries(D.coins).filter(([, n]) => nkNum(n) > 0).map(([k, n]) => [k, nkNum(n)])),
    p_deposit: D.deposit, p_rece: D.rece, p_note: D.note, p_diff_reason: D.reason, p_send: send,
    p_pays: D.pays.map(p => ({ ringi: p.ringi || null, title: p.title || '', payee: p.payee || '', amount: nkNum(p.amount) })), p_ask: send ? D.ask || null : null };
}
function nkOpen(win, day) {
  if (day > todayYmd()) return;
  NK.tab = 'day'; NK.win = win; NK.ym = day.slice(0, 7); NK.sel = { win, day }; NK.draft = null; NK.backOpen = false; NK.fixOpen = false;
  if (S.view !== 'nikkei') go('nikkei'); else render();
  setTimeout(() => { $('#nkDayP')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); const c = $('#nkDays .cur'); if (c) c.parentElement.scrollLeft = c.offsetLeft - c.parentElement.clientWidth / 2; }, 40);
}
document.addEventListener('input', e => { if (e.target.closest('#nkForm')) { if (e.target.id === 'nkDep') e.target.dataset.touched = '1'; nkPaint(); } });
// 数の欄：入れ終わったら3けたごとに区切る。入るときは全部選ぶ（上書きしやすく）
document.addEventListener('focusout', e => { const el = e.target; if (!el.matches?.('#nkForm input.num')) return;
  const s = String(el.value).trim(), n = nkNum(s); el.value = s === '' ? '' : n || el.id ? yen0(n) : ''; });   // 預ける額・会計のシステムは 0 も残す
document.addEventListener('focusin', e => { const el = e.target; if (!el.matches?.('#nkForm input.num')) return;
  const v0 = el.value; try { el.select(); } catch (_) {}
  setTimeout(() => { if (el.value === v0 && document.activeElement === el) try { el.select(); } catch (_) {} }, 0); });   // 押して入ったときも全部選ぶ（打ち始めていたら何もしない）
// Enter で次の欄へ（出してしまわないように）。メモの欄だけは Enter で何もしない
document.addEventListener('keydown', e => {
  if (e.key !== 'Enter' || e.isComposing || e.shiftKey) return;
  const el = e.target; if (!el.matches?.('#nkForm input')) return;
  e.preventDefault();
  const all = [...document.querySelectorAll('#nkForm input:not([type=checkbox]):not([disabled]), #nkForm textarea:not([disabled])')].filter(x => x.offsetParent);
  const nx = all[all.indexOf(el) + 1]; if (nx) nx.focus();
});
document.addEventListener('change', e => {
  if (e.target.id === 'nkWinSel') { const v = e.target.value; NK.win = v === 'all' ? 'all' : +v; NK.draft = null; NK.sel = null; render(); }
  if (e.target.id === 'nkPayPick' && e.target.value) { nkRead(); const r = R(+e.target.value); if (r) NK.draft.pays.push({ ringi: r.id, title: r.title, payee: dval(r, 'vendor') || '', amount: num(r.amount) }); render(); }
});
document.addEventListener('click', async e => {
  const tb = e.target.closest('[data-nkt]'); if (tb) { NK.tab = tb.dataset.nkt; render(); return; }
  const t = e.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a, d = t.dataset;
  if (!/^nk/.test(a)) return;
  if (a === 'nkToday') { const w = NK.win !== 'all' && NK.win != null ? NK.win : nkWins()[0]?.id; if (w != null) nkOpen(w, todayYmd()); return; }
  if (a === 'nkOpen') { nkOpen(+d.win, d.day); return; }
  if (a === 'nkTab') { NK.tab = d.t; NK.ym = todayYmd().slice(0, 7); NK.fy = curFy(); NK.cy = +todayYmd().slice(0, 4); if (NK.tab === 'day') NK.sel = null; render(); return; }
  if (a === 'nkGoList') { NK.tab = 'day'; render(); setTimeout(() => $('#nkTodo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 40); return; }
  if (a === 'nkYm') { NK.ym = ymAdd(NK.ym, +d.n); if (NK.tab === 'day') { const w = nkWin(NK.win); let x = `${NK.ym}-01`; const last = ymEnd(NK.ym) < todayYmd() ? ymEnd(NK.ym) : todayYmd(); let pick = null; for (; x <= last; x = addDays(x, 1)) if (nkDay(NK.win, x) || w?.open_days.includes(isoDow(x))) pick = pick || x; NK.sel = { win: NK.win, day: pick || `${NK.ym}-01` }; NK.draft = null; } render(); return; }
  if (a === 'nkFy') { if (NK.ymode === 'cy') NK.cy += +d.n; else NK.fy += +d.n; render(); return; }
  if (a === 'nkYmode') { NK.ymode = d.m; render(); return; }
  if (a === 'nkGoMonth') { NK.tab = 'month'; NK.ym = d.ym; render(); return; }
  if (a === 'nkPayAdd') { nkRead(); NK.draft.pays.push({ ringi: null, title: '', payee: '', amount: 0 }); render(); setTimeout(() => $(`[data-pi="${NK.draft.pays.length - 1}"][data-f="title"]`)?.focus(), 30); return; }
  if (a === 'nkPayDel') { nkRead(); NK.draft.pays.splice(+d.i, 1); render(); return; }
  if (a === 'nkSave') { const ok = await rpc('nk_save', nkPayload(false), '書きかけで残しました'); if (ok) { NK.draft = null; render(); } return; }
  if (a === 'nkBackOpen') { NK.backOpen = true; render(); setTimeout(() => $('#nkBackNote')?.focus(), 30); return; }
  if (a === 'nkBackCancel') { NK.backOpen = false; render(); return; }
  const cur = NK.sel ? nkDay(NK.sel.win, NK.sel.day) : null;
  if (a === 'nkOk' && cur) {
    const ok = await rpc('nk_check', { p_id: cur.id, p_ok: true, p_note: null }, '決裁しました。経理に届きました');
    if (ok) { NK.draft = null; const nx = nkToCheck()[0];   // 続けて、次の確認待ちを開く（時短）
      if (nx) { nkOpen(nx.window_id, nx.day); toast(`決裁しました（経理に届きました）。次の2人目の確認待ち（${nkWin(nx.window_id)?.name} ${md(nx.day)}）を開きました`); } else render(); }
    return; }
  if (a === 'nkFixOpen') { NK.fixOpen = true; render(); setTimeout(() => $('#nkFixNote')?.focus(), 30); return; }
  if (a === 'nkFixClose') { NK.fixOpen = false; render(); return; }
  if (a === 'nkFix' && cur) { const ok = await rpc('nk_fix', { p_id: cur.id, p_reason: $('#nkFixNote')?.value || '' }, '訂正を始めました。直して、もう一度2人で確かめてください'); if (ok) { NK.fixOpen = false; NK.draft = null; render(); } return; }
  if (a === 'nkFixUndo' && cur) { const ok = await rpc('nk_fix_cancel', { p_id: cur.id }, '訂正をやめて、決裁済みの形に戻しました'); if (ok) { NK.draft = null; render(); } return; }
  if (a === 'nkRevPrint') { const v = (S.nkRevs || []).find(x => x.id === +d.rid); if (v) nkPrintDocs([nkPrintDoc(nkSnapDay(v))], `日計表_${nkWin(v.snap.window_id)?.name || ''}_${v.snap.day}_${v.kind === 'fix' ? '訂正前' : '差し戻す前'}`); return; }
  if (a === 'nkBack' && cur) { const ok = await rpc('nk_check', { p_id: cur.id, p_ok: false, p_note: $('#nkBackNote')?.value || '' }, '差し戻しました'); if (ok) { NK.backOpen = false; NK.draft = null; render(); } return; }
  if (a === 'nkPrint' && cur) { nkPrintDocs([nkPrintDoc(cur)], `日計表_${nkWin(cur.window_id)?.name || ''}_${cur.day}`); return; }
  if (a === 'nkPrintM') { nkPrintDocs([nkMonthDoc(NK.win, NK.ym)], `日計表_${NK.ym}のまとめ_${nkWinName(NK.win)}`); return; }
  if (a === 'nkPrintAll') { const days = nkDaysIn(NK.win, `${NK.ym}-01`, ymEnd(NK.ym)).filter(x => x.status === 'ok').sort((x, y) => x.day.localeCompare(y.day) || x.window_id - y.window_id);
    nkPrintDocs(days.map(nkPrintDoc), `日計表_${NK.ym}_${nkWinName(NK.win)}_${days.length}日分`); return; }
  if (a === 'nkXlsx') { nkXlsxMonth(); return; }
  if (a === 'nkXlsxY') { nkXlsxYear(); return; }
  if (a === 'nkWinNew') { NK.winForm = { id: null }; render(); setTimeout(() => $('#nkWinP')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); return; }
  if (a === 'nkWinEdit') { NK.winForm = { id: +d.id }; render(); return; }
  if (a === 'nkWinClose') { NK.winForm = null; render(); return; }
});
document.addEventListener('submit', async e => {
  const f = e.target;
  if (f.id === 'nkForm') { e.preventDefault(); const pl = nkPayload(true); const ok = await rpc('nk_save', pl, pl.p_ask ? `1人目の確認をしました。${P(pl.p_ask)?.name || ''}さんに2人目をお願いしました` : '1人目の確認をしました。受付のほかの人に2人目をお願いしました'); if (ok) { NK.draft = null; render(); } return; }
  if (f.id === 'nkWinF') { e.preventDefault();
    const ok = await rpc('nk_window_save', { p_id: f.dataset.id ? +f.dataset.id : null, p_name: $('#nkwName').value, p_fund: nkNum($('#nkwFund').value), p_open: [...document.querySelectorAll('[name="nkwDow"]:checked')].map(x => +x.value) }, '窓口を残しました');
    if (ok) { NK.winForm = null; render(); } }
});
// 書類の保管（A4）にも並べる：付ける・確かめる人と経理だけ。1日1行（訂正しても最新の形だけ）。決裁済み＝「決裁済み」、2人目の確認待ち・訂正中＝「申請中」、差し戻し＝「差し戻し」
ARC_MORE.push({ key: 'nk', name: '受付の日計表', can: () => nkCan(), items: () => !nkCan() ? [] : S.nkDays.filter(d => d.status !== 'draft').map(d => ({
  id: 'nk:' + d.id, title: `日計表　${nkWin(d.window_id)?.name || ''}　${dayLabel(d.day)}`, at: d.day, st: { ok: 'ok', sent: 'wait', fix: 'wait', back: 'back' }[d.status],
  pill: `<span class="lbl ${NKST[d.status][0]} sm">${NKST[d.status][1]}</span>${d.rev && d.status !== 'fix' ? '<span class="lbl fixdone sm">訂正あり</span>' : ''}`,
  sub: `受付の日計表・入金 ${yen(d.cash_in + d.card_in)}・${d.sent_by && d.status !== 'draft' ? esc(P(d.sent_by).name) : ''}${d.status === 'ok' && d.ok_by ? '／決裁 ' + esc(P(d.ok_by).name) : ''}`, doc: () => nkPrintDoc(d) })) });

// ホームの「読んでほしい」に：確かめる日計表・差し戻された日計表・まだ出していない日（昨日まで）
window.EXTRA_READ.push(() => {
  if (!nkCan()) return [];
  const out = [];
  nkToCheck().forEach(x => out.push({ ic: 'yen', kind: '日計表', title: `${nkWin(x.window_id)?.name || ''} ${md(x.day)}の日計表`, attr: `data-a="nkOpen" data-win="${x.window_id}" data-day="${x.day}"`, sub: `${esc(P(x.sent_by).name)}さんから2人目の確認のお願い${x.asked_to === S.me.id ? '（あなたに）' : ''}。数え直して決裁する` }));
  if (can('nikkei')) {
    nkFixing().forEach(x => out.push({ ic: 'undo', kind: '日計表', title: `${nkWin(x.window_id)?.name || ''} ${md(x.day)}の日計表（${x.status === 'fix' ? '訂正中' : '差し戻し'}）`, attr: `data-a="nkOpen" data-win="${x.window_id}" data-day="${x.day}"`, sub: esc(x.status === 'fix' ? x.fix_reason : x.back_note) }));
    nkWins().forEach(w => nkMissing(w.id).filter(m => !m.rec || m.rec.status === 'draft').slice(0, 3).forEach(m => out.push({ ic: 'yen', kind: '日計表', title: `${w.name} ${md(m.day)}の日計表`, attr: `data-a="nkOpen" data-win="${w.id}" data-day="${m.day}"`, sub: m.rec ? '書きかけのままです' : 'まだ付けていません' })));
  }
  return out;
});

// 打刻の時計を進める
setInterval(() => { const c = $('#pcClock'); if (c) c.textContent = hmOf(Date.now()); }, 15000);

// ログアウトしたら（ほかのタブでログアウトしたときも）、画面を読み直して、読み込んでいた中身を残さない
sb.auth.onAuthStateChange((ev) => { if (ev !== 'SIGNED_OUT' || OUT.going) return; if (S.me || LOCK.st) { OUT.going = true; quietReload(); } else loginView(); });

// ---------------------------------------------------------------- 使っていないときの自動ログアウト（共用のパソコンで、前の人のまま残らないように）
// 10分のあいだ（12/5 あがさん）何もさわらなければログアウトする。1分前に知らせを出し、さわれば延びる。打刻用の端末の画面（ログインしていない）は対象外。
// 画面の鍵が ON のときは、鍵の時間（決まりの数値 lock_min。はじめ10分）で鍵をかける（12/16）
const idleLimit = () => (TEST_HOST && +window.__idleMs) || (LOCK.on ? LOCK.min * 60000 : IDLE_MS);
const idleWarn = () => Math.min((TEST_HOST && +window.__idleWarnMs) || IDLE_WARN_MS, idleLimit() / 2);
const idleLast = () => { let o = 0; try { o = +localStorage.getItem('ringi_act') || 0; } catch (_) {} return Math.max(OUT.at, o); };   // ほかのタブで使っているときも数に入れる
function idleTouch() {
  const now = Date.now(); OUT.at = now;
  if (now - OUT.saved > 5000) { OUT.saved = now; try { localStorage.setItem('ringi_act', String(now)); } catch (_) {} }
  if (OUT.warn) idleWarnHide();
}
function idleWarnHide() { OUT.warn = false; document.getElementById('idleWarn')?.remove(); }
function idleWarnShow(left) {
  let el = document.getElementById('idleWarn');
  if (!el) {
    el = document.createElement('div'); el.id = 'idleWarn'; el.className = 'idlewarn'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-live', 'assertive');
    el.innerHTML = `<div class="idlebox"><b>しばらく使われていません</b><p>あと <span class="num" id="idleLeft"></span> 秒で、${LOCK.on ? '画面に鍵がかかります（書きかけは下書きに残します）' : '自動でログアウトします'}。続けるときは、下のボタンを押すか、画面をさわってください。</p><button class="btn primary" type="button" id="idleStay">このまま使う</button></div>`;
    document.body.appendChild(el);
  }
  OUT.warn = true; const s = document.getElementById('idleLeft'); if (s) s.textContent = String(Math.max(1, Math.ceil(left / 1000)));
}
function idleCheck() {
  if (!S.me || OUT.going || LOCK.going) { if (OUT.warn) idleWarnHide(); return; }
  const idle = Date.now() - idleLast(), lim = idleLimit();
  // 書きかけの申請があれば、下書きに残してから切る（12/13 改善案6。待つのは4秒まで）
  if (idle >= lim) { if (OUT.saving) return; OUT.saving = true; Promise.race([autoSave(), new Promise(ok => setTimeout(ok, 4000))])
    .finally(() => { if (autoForm() && S.draftId && !AUTO.dirty && !AUTO.busy) { try { sessionStorage.setItem('ringi_autosaved', '1'); } catch (_) {} } if (LOCK.on) lockGo('idle'); else signOutHere('idle'); }); return; }
  if (idle >= lim - idleWarn()) idleWarnShow(lim - idle); else if (OUT.warn) idleWarnHide();
}
['pointerdown', 'mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel', 'scroll'].forEach(ev => window.addEventListener(ev, idleTouch, { capture: true, passive: true }));
setInterval(idleCheck, 1000);
// 画面を閉じていた・パソコンが眠っていたあとに戻ったときも、すぐ確かめる
document.addEventListener('visibilitychange', () => { if (!document.hidden) idleCheck(); });
window.addEventListener('pageshow', idleCheck);

// ---------------------------------------------------------------- 新しい版が出たら知らせる（12/13 改善案11）
// 開いたままの画面は、開いたときの版のまま動き続ける。10分おき（と、画面に戻ってきたとき）に index.html の版の番号を確かめ、
// 変わっていたら上に帯「新しい版が出ました」と「更新する」を出す。押すと、書きかけの申請を下書きに残してから読み直す（続きの画面が開く）。
const VER = { mine: ((document.querySelector('script[src*="app.js?v="]')?.getAttribute('src') || '').match(/[?&]v=([^&]+)/) || [])[1] || '', at: 0, shown: false };
const verEvery = () => (TEST_HOST && +window.__verMs) || 10 * 60000;
async function verCheck() {
  if (!VER.mine || VER.shown || document.hidden) return;
  VER.at = Date.now();
  try {
    // 同じ住所に「変わっていれば送って」と聞く（変わっていなければ中身なしの返事。12/13 受付の通信を小さくする）
    const r = await fetch('index.html', { cache: 'no-cache' });
    if (!r.ok) return;
    const m = /app\.js\?v=([^"'&\s>]+)/.exec(await r.text());
    if (m && m[1] !== VER.mine) verBar();
  } catch (_) { /* つながらないときは、次の回に */ }
}
function verBar() {
  if (VER.shown) return; VER.shown = true;
  const el = document.createElement('div'); el.id = 'verBar'; el.className = 'verbar'; el.setAttribute('role', 'status');
  el.innerHTML = `${icon('info')}<span>新しい版が出ました。「更新する」を押すと、新しい版で開き直します${S.me ? '（書きかけの申請は下書きに残してから）' : ''}。</span><button class="btn sm primary" type="button" id="verGo">更新する</button>`;
  document.body.prepend(el);
  el.querySelector('#verGo').addEventListener('click', async e => {
    e.currentTarget.disabled = true;
    if (autoForm()) { AUTO.dirty = true; if (await Promise.race([autoSave(), new Promise(ok => setTimeout(() => ok(false), 4000))]) && S.draftId) { try { sessionStorage.setItem('ringi_reopen_draft', String(S.draftId)); } catch (_) {} } }
    quietReload();
  });
}
function verLoop() { verCheck(); setTimeout(verLoop, verEvery()); }
setTimeout(verLoop, verEvery());
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - VER.at > 60000) verCheck(); });

// ---------------------------------------------------------------- 画面の鍵（12/16 あがさん「やってみたい」）
// 10分さわらないと、ログアウトの代わりに画面に鍵をかける。開けるのは鍵をかけた本人だけ（自分の4けたの番号）。
// 鍵の画面の「別の人が使う」を押すと、前の人はログアウトして、次の人が自分のIDとパスワードで入る（共用のパソコンでも今と同じ使い方）。
// 鍵をかけるときは、書きかけを下書きに残してから画面を読み直す＝読み込んでいた申請や名簿は、パソコンの中（画面・メモリ）に残さない。
// データの側（lock_state・me()・表を読む決まり）でも鍵がかかるので、ブラウザの道具でのぞいても中身は返ってこない。
// 機能のスイッチ「画面の鍵」が OFF のときは、今までどおり10分でログアウト。
const LOCK = { on: false, st: null, buf: '', msg: '', busy: false, touchAt: 0, min: 10, going: false };
const LEAVE = { ok: false };
// 読み直す（自分で読み直すときは、×で閉じるときの確かめを出さない）
function quietReload() { LEAVE.ok = true; location.reload(); }
async function lockState() {
  try { const r = await sb.rpc('lock_state'); if (r.error) return null; return r.data; } catch (_) { return null; }
}
// 鍵をかける前にいた画面（番号だけ。中身は残さない）。開けたあとに同じ画面へ戻す
function lockBackSave() { try { if (S.me) sessionStorage.setItem('ringi_back', JSON.stringify({ view: S.view, open: S.open || null })); } catch (_) {} }
function lockBackTake() { try { const v = JSON.parse(sessionStorage.getItem('ringi_back') || 'null'); sessionStorage.removeItem('ringi_back'); return v; } catch (_) { return null; } }
function lockBackApply() {
  const b = lockBackTake(); if (!b || !S.me) return false;
  if (b.view && VIEWS[b.view]) S.view = b.view;
  if (b.open && (S.ringi || []).some(r => r.id === b.open)) { openR(b.open); return true; }
  render(); return true;
}
// 鍵をかける（why：idle＝さわらなかった／hand＝自分で押した）
async function lockGo(why) {
  if (LOCK.going) return; LOCK.going = true;
  // 書きかけの申請は、鍵をかける前に下書きに残す。自分で「鍵をかける」を押したときも同じ（鍵がかかると下書きを残す呼び出しは断られるため。
  // 12/19 ほかの AI の点検の指摘：さわらなかったときだけ残していて、押したときは次の30秒の自動の下書きの前の分が消えた）。待つのは4秒まで
  if (autoForm()) {
    try { await Promise.race([autoSave(), new Promise(ok => setTimeout(ok, 4000))]); } catch (_) {}
    if (S.draftId && !AUTO.dirty && !AUTO.busy) { try { sessionStorage.setItem('ringi_autosaved', '1'); } catch (_) {} }
  }
  lockBackSave();
  try { await Promise.race([sb.rpc('lock_now', { p_why: why }), new Promise(ok => setTimeout(ok, 3000))]); } catch (_) {}
  try { localStorage.setItem('ringi_lock', String(Date.now())); } catch (_) {}   // ほかのタブも鍵の画面にする
  await ntCloseAll();
  quietReload();
}
const hm = t => { const d = new Date(t); return isNaN(d) ? '' : `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
function lockView(ls) {
  if (ls) LOCK.st = ls;
  const st = LOCK.st, who = esc(st.name || '');
  NT.uid = st.id || NT.uid;
  $('#bar').hidden = true; $('#navbar').hidden = true; $('#topnav').hidden = true; $('#notes').hidden = true;
  document.body.classList.add('at-login', 'locked'); document.body.classList.remove('booting');
  const pad = st.has_pin ? `<div class="pindots" aria-label="入れた数 ${LOCK.buf.length}／4">${[0, 1, 2, 3].map(i => `<span class="${i < LOCK.buf.length ? 'on' : ''}"></span>`).join('')}</div>
    <div class="pinpad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map(k => k === 'del' ? `<button type="button" class="btn" data-lk="del">消す</button>`
      : k === '' ? '<span></span>' : `<button type="button" class="btn pinkey" data-lk="${k}" ${st.wait ? 'disabled' : ''}>${k}</button>`).join('')}</div>` : '';
  $('#view').innerHTML = `<section class="login pinbox lockbox"><div class="lform">
    <div class="lockic" aria-hidden="true">${icon('lock')}</div>
    <h1>画面に鍵がかかっています</h1>
    <p class="sub"><b>${who}さん</b>が使っています。開けられるのは${who}さんだけです（自分の4けたの番号）。</p>
    ${LOCK.msg ? `<div class="alert back slim" role="alert"><span class="ai">${icon('info')}</span><div class="ax"><b>${esc(LOCK.msg)}</b></div></div>` : ''}
    ${st.has_pin ? '' : `<div class="alert back slim" role="alert"><span class="ai">${icon('info')}</span><div class="ax"><b>4けたの番号を決めていないので、この鍵は開けられません。「別の人が使う」でログアウトして、入り直してください。</b></div></div>`}
    <p class="lknote" id="lkNote" ${NT.lockNote ? '' : 'hidden'}>${icon('bell')}知らせが来ています（中身は鍵を開けてから）</p>
    ${pad}
    <div class="lockalt"><button type="button" class="btn full" data-lk="switch">${icon('staff')}別の人が使う</button>
      <p class="small muted">押すと、${who}さんはログアウトします（書きかけの申請は下書きに残っています）。次の人は自分のIDとパスワードで入ります。</p></div>
    <p class="small muted lkwhen">鍵がかかった時刻 ${hm(st.locked_at)}／このまま使わないと ${hm(st.out_at)} に自動でログアウトします。</p>
  </div></section>`;
  ntStart();
}
async function lockPress(k) {
  if (LOCK.busy || !LOCK.st) return;
  if (k === 'switch') { await signOutHere('switch'); return; }
  if (k === 'del') { LOCK.buf = LOCK.buf.slice(0, -1); lockView(); return; }
  if (LOCK.st.wait || !LOCK.st.has_pin || LOCK.buf.length >= 4) return;
  LOCK.buf += k; LOCK.msg = ''; lockView();
  if (LOCK.buf.length < 4) return;
  const v = LOCK.buf; LOCK.busy = true;
  try {
    const { data, error } = await sb.rpc('lock_open', { p_pin: v });
    if (error || !data?.ok) {
      LOCK.buf = '';
      if (data?.ended) { await signOutHere('pinout'); return; }
      LOCK.msg = error?.message || data?.msg || '番号がちがいます'; if (data?.wait) LOCK.st.wait = true; lockView(); return;
    }
    LOCK.st = null; LOCK.buf = ''; LOCK.msg = ''; LOCK.going = false;
    document.body.classList.remove('locked');
    markActive(); LOCK.touchAt = Date.now();
    try { localStorage.setItem('ringi_unlock', String(Date.now())); } catch (_) {}   // ほかのタブも開ける
    await start();
  } finally { LOCK.busy = false; }
}
document.addEventListener('click', e => { const b = e.target.closest('[data-lk]'); if (b && !b.disabled) lockPress(b.dataset.lk); });
document.addEventListener('keydown', e => {
  if (!LOCK.st || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^[0-9]$/.test(e.key)) { e.preventDefault(); lockPress(e.key); } else if (e.key === 'Backspace') { e.preventDefault(); lockPress('del'); }
});
// ほかのタブで鍵をかけた・開けた
window.addEventListener('storage', e => {
  if (e.key === 'ringi_lock' && S.me && !LOCK.st && LOCK.on) { lockBackSave(); quietReload(); }
  if (e.key === 'ringi_unlock' && LOCK.st && !LOCK.busy) { LOCK.st = null; LOCK.buf = ''; document.body.classList.remove('locked'); start(); }
  if (e.key === 'ringi_cnt' && e.newValue) { try { ntTitle(JSON.parse(e.newValue).badge); } catch (_) {} }
});
// 人がさわっていることを、データの側にも1分に1回まで知らせる（データの側は「最後にさわった時刻＋鍵の時間＋2分」で鍵をかける）
function lockTouch() {
  if (!LOCK.on || !S.me || LOCK.st || LOCK.going) return;
  const now = Date.now(); if (now - LOCK.touchAt < 60000) return; LOCK.touchAt = now;
  sb.rpc('lock_touch').then(({ data }) => { if (data === 'locked') { lockBackSave(); quietReload(); } else if (data === 'ended') signOutHere('ended'); }, () => {});
}
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => window.addEventListener(ev, lockTouch, { capture: true, passive: true }));

// ---------------------------------------------------------------- 件数（タスクバーのマーク・タブの名前）とパソコンへの知らせ（ピロリン）
// 1分おきに「承認待ち・読んでいない院内メール・読んでいないお知らせ」の数を聞く（数と番号だけ。中身は聞かない）。
//  ・アプリとして入れた人（Edge・Chrome）：タスクバーのマークに数（App Badging）。入れていない人：タブの名前の頭に「(3)」
//  ・「知らせを受け取る」を ON にした人：新しく来たら、右下にパソコンの知らせ（音つき＝Windows の知らせの音）
//      知らせの文に、題名・申請した人の名前などの中身は出さない（Windows の知らせの一覧に、あとまで残るため）
//      鍵の間は「知らせが来ました」だけ
//  ・スリープから戻った・ネットがつながり直した・画面に戻ってきたときは、すぐに聞く。その間に来た分は1回の知らせにまとめる
//  ・外のサービス（Web プッシュの配達の仕組み）は使わない＝ブラウザ（またはアプリの窓）が開いている間だけ届く。最小化していても届く
//  ・タブがいくつ開いていても、聞くのと知らせるのは1つのタブだけ（Web Locks）
const NT = { uid: null, started: false, lastPoll: 0, tick: Date.now(), lockNote: false, title: null, reg: null, every: (TEST_HOST && +window.__ntMs) || 60000 };
const ntPrefKey = () => NT.uid ? 'ringi_ntf_' + NT.uid : '';
const ntWanted = () => { try { return !!NT.uid && localStorage.getItem(ntPrefKey()) === '1' && 'Notification' in window && Notification.permission === 'granted'; } catch (_) { return false; } };
const ntBaseKey = () => 'ringi_ntb_' + NT.uid;
function ntBase() { try { return JSON.parse(localStorage.getItem(ntBaseKey()) || 'null'); } catch (_) { return null; } }
function ntTitle(n) {
  if (NT.title == null) NT.title = document.title.replace(/^\(\d+\+?\)\s*/, '');
  document.title = (n > 0 ? `(${n > 99 ? '99+' : n}) ` : '') + NT.title;
}
function ntBadge(n) {
  ntTitle(n);
  try { if ('setAppBadge' in navigator) (n > 0 ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {}); } catch (_) {}
  try { localStorage.setItem('ringi_cnt', JSON.stringify({ badge: n, t: Date.now() })); } catch (_) {}
}
async function ntRegGet() {
  if (NT.reg) return NT.reg;
  try { if ('serviceWorker' in navigator) NT.reg = await navigator.serviceWorker.getRegistration(); } catch (_) {}
  return NT.reg || null;
}
async function ntShow(title, body, goTo) {
  const opt = { body, tag: 'ringi', renotify: true, silent: false, icon: 'icon-192.png', data: { go: goTo || '' } };
  const reg = await ntRegGet();
  if (reg) { await reg.showNotification(title, opt); return; }
  const n = new Notification(title, opt); n.onclick = () => { window.focus(); ntGo(goTo); n.close(); };
}
async function ntCloseAll() { try { const reg = await ntRegGet(); if (reg) (await reg.getNotifications({ tag: 'ringi' })).forEach(n => n.close()); } catch (_) {} }
function ntGo(goTo) {
  window.focus();
  if (!S.me || LOCK.st) return;   // 鍵の間は、開けてから
  if (goTo === 'turn') go('wait'); else if (goTo === 'mail' && S.mailReady) go('mail'); else if (goTo === 'notice') { S.notesOpen = true; renderNotes(); }
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.ringi === 'go') ntGo(e.data.go); });
async function ntPoll(why) {
  if (!NT.uid || NT.busy) return; NT.busy = true; NT.lastPoll = Date.now();
  try {
    const b = ntBase();
    const { data, error } = await sb.rpc('my_counts', { p_notice: b?.n || 0, p_mail: b?.m || 0 });
    if (error || !data) return;
    if (data.state === 'ended') { signOutHere('ended'); return; }
    if (data.state === 'locked' && S.me && !LOCK.st) { lockBackSave(); quietReload(); return; }
    ntBadge(data.badge || 0);
    const nTurn = b ? data.new_turn : 0, nMail = b ? data.new_mail : 0, nNote = b ? data.new_notice : 0, all = nTurn + nMail + nNote;
    try { localStorage.setItem(ntBaseKey(), JSON.stringify({ n: data.max_notice || 0, m: data.max_mail || 0 })); } catch (_) {}
    if (LOCK.st) { if (all > 0) NT.lockNote = true; const el = document.getElementById('lkNote'); if (el) el.hidden = !NT.lockNote; }
    if (all > 0 && ntWanted()) {
      if (LOCK.st) await ntShow('稟議・申請', '知らせが来ました（中身は、画面の鍵を開けてから見られます）', '');
      else {
        const parts = [nTurn ? `承認待ち${nTurn}` : '', nMail ? `院内メール${nMail}` : '', nNote ? `お知らせ${nNote}` : ''].filter(Boolean);
        const one = parts.length === 1 && all === 1;
        const title = one ? (nTurn ? '承認待ちが1件届きました' : nMail ? '院内メールが1通届きました' : 'お知らせが1件届きました') : `${all}件の知らせが来ました`;
        await ntShow(title, one ? 'ここを押すと、その画面を開きます' : `（${parts.join('・')}）ここを押すと開きます`, nTurn ? 'turn' : nMail ? 'mail' : 'notice');
      }
    }
  } catch (_) { /* つながらないときは次の回に */ } finally { NT.busy = false; }
}
// 1つのタブだけが聞く（そのタブを閉じたら、ほかのタブが引きつぐ）
function ntStart() {
  if (NT.started || !NT.uid) return; NT.started = true;
  const run = () => {
    ntPoll('start');
    setInterval(() => {
      const now = Date.now(), gap = now - NT.tick; NT.tick = now;
      // スリープから戻った（時計が大きく飛んだ）・決まった間がたった、ならすぐ聞く
      if (gap > 45000 || now - NT.lastPoll >= NT.every) ntPoll(gap > 45000 ? 'wake' : 'tick');
    }, Math.min(15000, NT.every));
    window.addEventListener('online', () => ntPoll('online'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - NT.lastPoll > 10000) ntPoll('back'); });
  };
  if (navigator.locks && navigator.locks.request) navigator.locks.request('ringi-notify', () => { run(); return new Promise(() => {}); }).catch(run);
  else run();
}
// ログインした直後：前の人・前のログインの数を土台にしない（入ったときに古い分をまとめて鳴らさない）
function ntResetBase(uid) { try { localStorage.removeItem('ringi_ntb_' + uid); } catch (_) {} }
// ログアウトしたら、マークと知らせを消す（次に使う人に前の人の数を見せない）
async function ntClear() { ntBadge(0); await ntCloseAll(); try { localStorage.removeItem('ringi_cnt'); } catch (_) {} }

// ×で閉じようとしたら確かめる（知らせを受け取る人だけ。閉じるとログアウトになり、知らせが届かなくなるため）
// 確かめの文はブラウザが決めた文（「このサイトを離れますか？」など）で、こちらでは変えられない
window.addEventListener('beforeunload', e => {
  if (LEAVE.ok || OUT.going || !(S.me || LOCK.st) || !ntWanted()) return;
  e.preventDefault(); e.returnValue = '';
});

// アプリとして入れる（Edge・Chrome）。入れると、タスクバーのマークに件数が出て、窓を閉じるまで知らせが届く
const APP = { evt: null };
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); APP.evt = e; if (S.view === 'mypw') render(); });
window.addEventListener('appinstalled', () => { APP.evt = null; toast('アプリとして入れました。タスクバーにピン留めしておくと便利です'); if (S.view === 'mypw') render(); });
const appInstalled = () => { try { return matchMedia('(display-mode: standalone)').matches; } catch (_) { return false; } };
if ('serviceWorker' in navigator && (location.protocol === 'https:' || TEST_HOST)) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').then(r => { NT.reg = r; }, () => {}); });
}
// 自分の設定（パスワードを変える の画面の下）：パソコンへの知らせ・アプリとして入れる・鍵をかける
function ntPanel() {
  const sup = 'Notification' in window, perm = sup ? Notification.permission : 'denied', on = ntWanted();
  const pref = (() => { try { return localStorage.getItem(ntPrefKey()) === '1'; } catch (_) { return false; } })();
  return `<section class="panel" id="ntPanel"><h2>${icon('bell')}パソコンへの知らせ（ピロリン）</h2>
    <p class="small muted">承認待ちが来た・院内メールが届いた・お知らせが来たときに、画面の右下に知らせを出して音で知らせます。このパソコンのこのブラウザだけの設定です（共用のパソコンでは、使う人ごとに ON にします）。
    知らせの文には、題名や名前などの中身は出しません。画面に鍵がかかっている間は「知らせが来ました」だけです。</p>
    ${!sup ? '<p>このブラウザは知らせに対応していません（Edge か Chrome を使ってください）。</p>'
      : perm === 'denied' ? '<p><b>このブラウザで知らせが止められています。</b>アドレスの左の鍵の印 →「通知」を「許可」にしてから、もう一度押してください。</p>'
      : ''}
    <div class="row"><button type="button" class="btn ${on ? '' : 'primary'}" data-a="ntToggle" ${!sup ? 'disabled' : ''}>${on ? '知らせを止める' : '知らせを受け取る（ON にする）'}</button>
      ${on ? '<button type="button" class="btn" data-a="ntTest">試しに鳴らす</button>' : ''}
      <span class="lbl ${on ? 'ok' : ''}">${on ? 'ON' : pref ? 'ON（ブラウザの許可待ち）' : 'OFF'}</span></div>
    <ul class="small muted tight"><li>音は Windows の知らせの音です（Windows の「設定」→「システム」→「通知」で変えられます。「応答不可」の間は鳴りません）。</li>
      <li>ブラウザ（またはアプリの窓）を開いている間だけ届きます。最小化していても届きます。パソコンがスリープの間は届かず、戻ったときに、その間に来た分を1回にまとめて知らせます。</li>
      <li>知らせを受け取る人が×で閉じようとすると、閉じてよいか確かめます（閉じるとログアウトになり、知らせが届かなくなるため）。</li></ul></section>
  <section class="panel"><h2>${icon('pc')}アプリとして入れる（Edge・Chrome）</h2>
    <p class="small muted">入れると、タスクバーのマークに件数（承認待ち＋読んでいないメール＋お知らせ）が出ます。入れていないときは、タブの名前の頭に「(3)」のように出ます。お金はかかりません。</p>
    ${appInstalled() ? '<p><b>今、アプリとして開いています。</b></p>' : APP.evt ? '<div class="row"><button type="button" class="btn primary" data-a="appInstall">アプリとして入れる</button></div>'
      : '<p class="small">Edge：右上の「…」→「その他のツール」→「アプリ」→「このサイトをアプリとしてインストール」</p>'}
    <p class="small muted">朝から自動で開くには（Edge）：アドレスに <code>edge://apps</code> と入れて開く → このアプリの「詳細」→「デバイスのログイン時に自動起動」を ON。入れるときの確かめの画面でも選べます。</p></section>
  ${LOCK.on ? `<section class="panel"><h2>${icon('lock')}画面の鍵</h2><p class="small muted">${LOCK.min}分さわらないと、画面に自動で鍵がかかります。席を離れるときは、上の「鍵をかける」で今すぐかけられます。開けるのは自分の4けたの番号です。</p></section>` : ''}`;
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a=ntToggle],[data-a=ntTest],[data-a=appInstall],#lockNow'); if (!b) return;
  if (b.id === 'lockNow') { await lockGo('hand'); return; }
  const a = b.dataset.a;
  if (a === 'ntToggle') {
    if (ntWanted()) { try { localStorage.removeItem(ntPrefKey()); } catch (_) {} toast('知らせを止めました'); render(); return; }
    let p = Notification.permission; if (p === 'default') { try { p = await Notification.requestPermission(); } catch (_) {} }
    if (p === 'granted') { try { localStorage.setItem(ntPrefKey(), '1'); } catch (_) {} toast('知らせを受け取るようにしました'); ntStart(); }
    else toast('ブラウザで知らせが止められています。アドレスの左の印から「通知」を許可してください');
    render(); return;
  }
  if (a === 'ntTest') { await ntShow('稟議・申請（試し）', '知らせはこのように出ます。', ''); return; }
  if (a === 'appInstall' && APP.evt) { const ev = APP.evt; APP.evt = null; try { await ev.prompt(); } catch (_) {} render(); }
});
// ---------------------------------------------------------------- 年末調整（試し。採用は未定なので、この区切りを消せば外れる）
// 職員：入力（去年を写して始められる）→ 提出 → 原本（署名した申告書・保険の証明書）を郵送か手渡し。
// 「年末調整の受付」を使える人：一覧 → 原本を受け取った → 確定（まとめてできる）・差し戻し → 給与ソフト用の CSV。
// マイナンバーは入れない（紙の申告書で出す）。税額の計算はしない（給与ソフトで行う）。
const NM = { year: null, who: null, draft: null, key: null, started: false, editing: false, open: null, filter: 'todo', sel: new Set(), retFor: null };
const NMST = { none: ['line', 'まだ'], draft: ['line', '下書き'], sub: ['wait', '提出・原本待ち'], recv: ['info', '原本受取済み'], returned: ['back', '差し戻し'], confirmed: ['ok', '確定'] };
const NM_DIS = { none: 'なし', general: '一般の障害者', special: '特別障害者' };
const NM_WID = { none: 'なし', widow: '寡婦', single_parent: 'ひとり親' };
const NM_LIV = { together: '同居', apart: '別居' };
const NM_LIFE = { general: '一般', care: '介護医療', pension: '個人年金' };
const NM_SOC = { national_pension: '国民年金', pension_fund: '国民年金基金', national_health: '国民健康保険', other: 'その他' };
// 見ている年：選んだ年があればその年。なければ受付が始まっている年のうちいちばん新しい年（まだ始まっていない来年分に切り替わらない）
const nmPeriods = () => (S.nmP || []).slice().sort((a, b) => b.year - a.year);
const nmDefault = () => nmPeriods().find(p => p.accept_from <= todayYmd()) || nmPeriods()[nmPeriods().length - 1] || null;
const nmPeriod = () => nmPeriods().find(p => p.year === NM.year) || nmDefault();
const nmYearTabs = () => nmPeriods().length > 1 ? `<div class="nmyears">${tabs(nmPeriods().map(p => [p.year, `${p.year}年分`]), nmPeriod().year, 'data-nmy')}</div>` : '';
const nmOpenNow = p => !!p && p.is_open && p.accept_from <= todayYmd() && todayYmd() <= p.deadline;
const nmOf = (sid, y) => (S.nmD || []).find(d => d.staff_id === sid && d.year === y);
const nmLast = (sid, y) => (S.nmD || []).filter(d => d.staff_id === sid && d.year < y && d.status === 'confirmed').sort((a, b) => b.year - a.year)[0];
// その年の12月31日に在職している人（年の途中で辞める人は、退職のときに精算する）
const nmTarget = (sid, y) => { const h = (S.hr || []).find(x => x.staff_id === sid); const end = `${y}-12-31`;
  return !h ? true : (h.hired_on || '2000-01-01') <= end && (!h.left_on || h.left_on >= end); };
const nmState = d => !d ? 'none' : d.status === 'submitted' ? (d.received_on ? 'recv' : 'sub') : d.status;
// 職員がいま直せないときの理由（直せるなら空）
function nmBlock(p, d) {
  if (!p) return 'この年の年末調整の受付はありません';
  if (d?.status === 'submitted') return '提出済みです';
  if (d?.status === 'confirmed') return '担当が確定したので、もう直せません';
  if (d?.status === 'returned') return '';
  if (!p.is_open) return 'この年の受付は止まっています';
  if (todayYmd() < p.accept_from) return `受付は ${md(p.accept_from)} からです`;
  if (todayYmd() > p.deadline) return `締め切り（${md(p.deadline)}）を過ぎました。担当に連絡してください`;
  return '';
}
// 職員がやること（メニューの上に出す・数に入れる）：受付中でまだ出していない、差し戻された
function nmTodo() {
  if (!S.nmReady) return null;
  // 差し戻されたものは、どの年の分でも
  const back = (S.nmD || []).find(x => x.staff_id === S.me.id && x.status === 'returned');
  if (back) return { p: (S.nmP || []).find(x => x.year === back.year) || nmDefault(), d: back, kind: 'returned' };
  const p = nmDefault(); if (!p || !nmTarget(S.me.id, p.year)) return null;
  const d = nmOf(S.me.id, p.year);
  if (d?.status === 'returned') return { p, d, kind: 'returned' };
  if (nmOpenNow(p) && (!d || d.status === 'draft')) return { p, d, kind: 'input' };
  return null;
}
const nmAdminN = () => { const p = nmDefault(); return p && can('nenmatsu') ? (S.nmD || []).filter(d => d.year === p.year && d.status === 'submitted').length : 0; };
const nmBlank = () => ({ kana: '', birth: '', zip: '', address: '', hh_name: '', hh_rel: '', self_dis: 'none', self_widow: 'none', student: false, inc: {}, spouse: { has: false, living: 'together', dis: 'none' },
  deps: [], life: [], social: [], quake: {}, small: {}, housing: false, prev_job: false, prev_employer: '', note: '' });
const nmClone = o => JSON.parse(JSON.stringify(o));
const nmGet = (o, path) => path.split('.').reduce((x, k) => x == null ? undefined : x[k], o);
const nmSet = (o, path, v) => { const ks = path.split('.'); let x = o; ks.slice(0, -1).forEach((k, i) => { if (x[k] == null) x[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; x = x[k]; }); x[ks[ks.length - 1]] = v; };
const isNum = v => typeof v === 'number' && Number.isFinite(v);
// ---- その年の決まり（税額は計算しない。だれがどの区分かを見せ、書く書類を選ぶためだけに使う）
// 国税庁「令和8年分 年末調整のしかた」より：扶養親族・同一生計配偶者は所得62万円以下（給与だけなら年収136万円以下）、
// 19〜22歳で62万円超123万円以下は「特定親族」（特定親族特別控除・別の申告書）、配偶者特別控除は62万円超133万円以下。
// 23歳未満の扶養親族がいると、一般の生命保険料控除の上限が6万円（令和8年分の特例。来年以降は国税庁の様式で確かめて直す）。
const nmRule = y => y >= 2026 ? { dep: 620000, tokutei: 1230000, spouseMax: 1330000, u23Life: y === 2026 }
  : y === 2025 ? { dep: 580000, tokutei: 1230000, spouseMax: 1330000, u23Life: false } : { dep: 480000, tokutei: 0, spouseMax: 1330000, u23Life: false };
// その年の12月31日の年（1月1日生まれは、前の日に年をとる）
const nmAge = (birth, y) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth || ''); return m ? y - +m[1] + (m[2] === '01' && m[3] === '01' ? 1 : 0) : null; };
function nmDepKind(x, y) {
  const r = nmRule(y), a = nmAge(x.birth, y), inc = isNum(x.income) ? x.income : null;
  if (a == null || inc == null) return null;
  if (inc <= r.dep) return a < 16 ? ['line', '16歳未満（住民税だけ）', 'u16'] : a >= 19 && a <= 22 ? ['ok', '特定扶養親族', 'tokutei_fuyo'] : a >= 70 ? ['ok', '老人扶養親族', 'rojin'] : ['ok', '一般の扶養親族', 'ippan'];
  if (r.tokutei && a >= 19 && a <= 22 && inc <= r.tokutei) return ['info', '特定親族（特定親族特別控除）', 'tokutei_shinzoku'];
  return ['back', '所得が多いので対象外', 'over'];
}
const nmSpouseKind = (s, y) => !s?.has || !isNum(s.income) ? null : s.income <= nmRule(y).dep ? ['ok', '配偶者控除の対象', 'koujo'] : s.income <= nmRule(y).spouseMax ? ['info', '配偶者特別控除の対象', 'tokubetsu'] : ['line', '控除の対象外（所得が多い）', 'over'];
// 23歳未満の扶養親族（生命保険料控除の特例に書く人。いれば1人目）
const nmU23 = (d, y) => nmRule(y).u23Life ? (d.deps || []).find(x => { const a = nmAge(x.birth, y); return a != null && a < 23 && isNum(x.income) && x.income <= nmRule(y).dep; }) || null : null;
// 提出の前に足りないところ（データの側でも同じことを確かめる）
function nmProblems(d, y = nmPeriod()?.year) {
  const p = [], s = d.spouse || {};
  if (!(d.address || '').trim()) p.push('本人の住所を入れてください');
  if (!(d.hh_name || '').trim() || !(d.hh_rel || '').trim()) p.push('世帯主の氏名と続柄を入れてください（あなたが世帯主なら、続柄は「本人」）');
  if (s.has) {
    if (!s.name || !s.kana || !s.birth) p.push('配偶者の氏名・ふりがな・生年月日を入れてください');
    if (!isNum(s.income)) p.push('配偶者の所得の見積額を入れてください（ないときは 0）');
  }
  (d.deps || []).forEach((x, i) => {
    if (!x.name || !x.kana || !x.rel || !x.birth) p.push(`扶養する親族 ${i + 1}人目：氏名・ふりがな・続柄・生年月日を入れてください`);
    if (!isNum(x.income)) p.push(`扶養する親族 ${i + 1}人目：所得の見積額を入れてください（ないときは 0）`);
    else if (nmDepKind(x, y)?.[2] === 'over') p.push(`扶養する親族 ${i + 1}人目：所得の見積額が${(nmRule(y).dep / 10000)}万円を超えるので、扶養親族になりません（19〜22歳なら${nmRule(y).tokutei / 10000}万円までは特定親族）。入れまちがいでなければ、この人を消してください`);
  });
  (d.life || []).forEach((x, i) => { if (!x.company || !isNum(x.premium)) p.push(`生命保険 ${i + 1}件目：会社名と年間の保険料を入れてください`); });
  (d.social || []).forEach((x, i) => { if (!isNum(x.amount)) p.push(`社会保険料 ${i + 1}件目：今年払った金額を入れてください`); });
  if (((d.quake || {}).premium > 0 || (d.quake || {}).old > 0) && !(d.quake || {}).company) p.push('地震保険の会社名を入れてください');
  if (d.prev_job && !(d.prev_employer || '').trim()) p.push('前の勤め先の名前を入れてください');
  return p;
}
// 入力の中身から、原本で出してもらう書類（受付の係の照合にも使う）
function nmDocs(d, y = nmPeriod()?.year) {
  // 12/15 用紙は、この画面で書いて印刷したもの（個人番号の欄に手で書く）
  const out = [`扶養控除等（異動）申告書（${y ? nmReiwa(y + 1) + '分。' : ''}印刷して、個人番号の欄に手で書いたもの）`];
  const tk = (d.deps || []).filter(x => nmDepKind(x, y)?.[2] === 'tokutei_shinzoku');
  out.push(`基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書（印刷したもの${d.spouse?.has ? '。配偶者の欄あり' : ''}${tk.length ? `。特定親族 ${tk.map(x => x.name || '名前なし').join('・')}さん` : ''}）`);
  if (nmNeedHoken(d)) {
    const u = nmU23(d, y);
    out.push(`保険料控除申告書（印刷したもの${u && (d.life || []).some(x => x.kind === 'general') ? `。「23歳未満の扶養親族」の欄に ${u.name || '名前なし'}さん` : ''}）`);
  }
  if ((d.life || []).length) out.push(`生命保険料控除証明書（${d.life.length}件）`);
  if ((d.quake || {}).premium || (d.quake || {}).old) out.push('地震保険料控除証明書');
  if ((d.social || []).length) out.push(`社会保険料（国民年金など）の控除証明書（${d.social.length}件）`);
  if ((d.small || {}).sb || (d.small || {}).ideco || (d.small || {}).dis) out.push('小規模企業共済等掛金の払込証明書');   // 企業型の確定拠出年金は証明書が要らない
  if (d.housing) out.push('住宅借入金等特別控除申告書（税務署から届いた紙に書いたもの）と、金融機関の年末残高証明書');
  if (d.prev_job) out.push('前の勤め先の源泉徴収票');
  if (d.student) out.push('勤労学生の証明書（学校が出すもの）');
  return out;
}
// 中身を「見出し：値」の並びにする（見せる・去年と比べる）
function nmLines(d, yr = nmPeriod()?.year) {
  const L = [], add = (g, k, v) => L.push([g, k, v == null || v === '' ? '—' : String(v)]);
  const y = v => isNum(v) ? yen(v) : '';
  if (d.kana) add('本人', 'フリガナ', d.kana); if (d.birth) add('本人', '生年月日', d.birth);   // 12/15 用紙の形にしたときに足した欄は、入っているときだけ
  add('本人', '住所', `${d.zip ? '〒' + d.zip + ' ' : ''}${d.address || ''}`); add('本人', '世帯主', d.hh_name ? `${d.hh_name}（${d.hh_rel || '続柄なし'}）` : '');
  if (isNum(d.inc?.rev)) add('本人', '給与の収入の見積額', y(d.inc.rev)); if (isNum(d.inc?.other)) add('本人', '給与以外の所得の見積額', y(d.inc.other));
  if (nmSelfTotal(d) != null) add('本人', '合計所得金額の見積額', `${y(nmSelfTotal(d))}（区分Ⅰ ${nmKubun1(nmSelfTotal(d)) === 'X' ? '1,000万円超' : nmKubun1(nmSelfTotal(d))}・基礎控除 ${y(nmKiso(nmSelfTotal(d)))}）`);
  add('本人', '障害者', NM_DIS[d.self_dis] || 'なし'); add('本人', '寡婦・ひとり親', NM_WID[d.self_widow] || 'なし'); add('本人', '勤労学生', d.student ? 'あてはまる' : 'なし');
  const s = d.spouse || {};
  add('配偶者', '配偶者', s.has ? `${s.name || ''}（${s.kana || ''}）` : 'いない');
  if (s.has) { add('配偶者', '生年月日', s.birth); if (isNum(s.rev) || isNum(s.other)) add('配偶者', '給与の収入・給与以外の所得', `${y(s.rev) || '—'}・${y(s.other) || '—'}`);
    add('配偶者', '所得の見積額', y(s.income)); add('配偶者', '同居・別居', NM_LIV[s.living] + (s.living === 'apart' && s.addr ? `（${s.addr}）` : '')); if (s.nonres) add('配偶者', '非居住者', 'あてはまる');
    if (s.dis && s.dis !== 'none') add('配偶者', '障害者', NM_DIS[s.dis]); const sk = nmSpouseKind(s, yr); if (sk) add('配偶者', '区分', sk[1]);
    const sa = nmSpouseAmt(d, yr); if (sa.koujo != null || sa.toku != null) add('配偶者', sa.koujo != null ? '配偶者控除の額' : '配偶者特別控除の額', y(sa.koujo ?? sa.toku)); }
  add('扶養する親族', '人数', `${(d.deps || []).length}人`);
  (d.deps || []).forEach((x, i) => add('扶養する親族', `${i + 1}人目`, `${x.name || ''}（${x.kana || ''}）・${x.rel || ''}・${x.birth || ''}生・所得 ${y(x.income) || '—'}・${NM_LIV[x.living] || ''}${x.dis && x.dis !== 'none' ? '・' + NM_DIS[x.dis] : ''}${nmDepKind(x, yr) ? '・' + nmDepKind(x, yr)[1] : ''}${x.living === 'apart' && x.addr ? `・${x.addr}` : ''}${x.nonres ? '・非居住者' : ''}${x.move ? `・異動 ${x.move}` : ''}${nmTokuteiAmt(x.income) != null && nmDepKind(x, yr)?.[2] === 'tokutei_shinzoku' ? `・特定親族特別控除 ${y(nmTokuteiAmt(x.income))}` : ''}`));
  if (nmU23(d, yr)) add('生命保険', '23歳未満の扶養親族', `${nmU23(d, yr).name || ''}（一般の生命保険料の上限が6万円・令和8年分の特例）`);
  (d.life || []).forEach((x, i) => add('生命保険', `${i + 1}件目`, `${x.company || ''}・${NM_LIFE[x.kind] || ''}・${x.sys === 'old' ? '旧' : '新'}・${y(x.premium) || '金額なし'}${[x.type, x.term, x.holder && `契約者 ${x.holder}`, x.payee && `受取人 ${x.payee}`, x.start && `支払開始 ${x.start}`].filter(Boolean).map(v => '・' + v).join('')}`));
  if (!(d.life || []).length) add('生命保険', '生命保険', 'なし'); else add('生命保険', '生命保険料控除額（自動）', y(nmLifeCalc(d, yr).total));
  const q = d.quake || {};
  add('地震保険', '地震保険', q.company || q.premium || q.old ? `${q.company || ''}${[q.type, q.term, q.holder && `契約者 ${q.holder}`].filter(Boolean).map(v => '・' + v).join('')}・${y(q.premium) || '0円'}${q.old ? `・旧長期 ${y(q.old)}` : ''}・控除額 ${y(nmQuakeCalc(d).total)}` : 'なし');
  (d.social || []).forEach((x, i) => add('社会保険料', `${i + 1}件目`, `${NM_SOC[x.kind] || ''}・${x.to ? x.to + '・' : ''}${x.payee || ''}の分・${y(x.amount) || '金額なし'}`));
  if (!(d.social || []).length) add('社会保険料', '自分で払った社会保険料', 'なし');
  const m = d.small || {};
  add('共済・iDeCo', '小規模企業共済・iDeCoなど', m.sb || m.dc || m.ideco || m.dis ? [m.sb ? `小規模企業共済 ${y(m.sb)}` : '', m.dc ? `企業型の確定拠出年金 ${y(m.dc)}` : '', m.ideco ? `iDeCo ${y(m.ideco)}` : '', m.dis ? `心身障害者扶養共済 ${y(m.dis)}` : ''].filter(Boolean).join('・') : 'なし');
  add('その他', '住宅ローン控除', d.housing ? '受ける（2年目以降・申告書は紙）' : 'なし');
  add('その他', '前の勤め先', d.prev_job ? d.prev_employer || '（名前なし）' : 'なし');
  if (d.note) add('その他', '担当への連絡', d.note);
  return L;
}
// 去年から変わったところ（受付の係の照合を早くする・本人の見直しにも）
function nmDiff(prev, cur) {
  if (!prev) return null;
  const a = new Map(nmLines(prev).map(([g, k, v]) => [`${g}|${k}`, v]));
  const b = nmLines(cur);
  const out = b.filter(([g, k, v]) => a.get(`${g}|${k}`) !== v).map(([g, k, v]) => ({ g, k, from: a.get(`${g}|${k}`) ?? '—', to: v }));
  const bk = new Set(b.map(([g, k]) => `${g}|${k}`));
  a.forEach((v, key) => { if (!bk.has(key)) { const [g, k] = key.split('|'); out.push({ g, k, from: v, to: '（なくなった）' }); } });
  return out;
}
const nmSummary = (d, y) => { const L = nmLines(d, y); const gs = [...new Set(L.map(x => x[0]))];
  return `<div class="nmsum">${gs.map(g => `<div class="nmsg"><h3>${esc(g)}</h3><dl>${L.filter(x => x[0] === g).map(([, k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`).join('')}</div>`; };
const nmDiffHtml = (diff, lastYear) => !diff ? '<p class="hint">去年の提出がないので、比べられません。</p>'
  : !diff.length ? `<p class="hint">${lastYear}年と同じです（金額も含めて）。</p>`
  : `<table class="dtable nmdiff"><thead><tr><th>ところ</th><th>${lastYear}年</th><th>今年</th></tr></thead><tbody>${diff.map(x => `<tr><td>${esc(x.g)}・${esc(x.k)}</td><td class="muted">${esc(x.from)}</td><td><b>${esc(x.to)}</b></td></tr>`).join('')}</tbody></table>`;
const nmSteps = st => { const n = { none: 1, draft: 1, returned: 1, sub: 3, recv: 4, confirmed: 5 }[st] || 1;
  return `<ol class="stepbar nmsteps">${['入力', '提出', '原本を出す', '担当が確定'].map((l, i) => `<li class="${i + 1 < n ? 'done' : i + 1 === n ? 'on' : ''}"><i></i><span>${l}</span></li>`).join('')}</ol>`; };

// ---- 入力の部品（data-nk に中身の場所を書く。打つたびに NM.draft へ入る）
const nmIn = (k, label, o = {}) => { const v = nmGet(NM.draft, k);
  return `<label class="f ${o.wide ? 'wide' : ''}"><span class="fl">${label}${o.opt ? `<span class="opt">${o.opt}</span>` : ''}</span><input data-nk="${k}" ${o.num ? 'data-num="1" inputmode="numeric"' : ''} ${o.date ? 'type="date"' : ''} value="${esc(o.num ? (isNum(v) ? String(v) : '') : v ?? '')}" placeholder="${o.ph || ''}"></label>`; };
const nmSel = (k, label, opts) => { const v = nmGet(NM.draft, k);
  return `<label class="f"><span class="fl">${label}</span><select data-nk="${k}">${Object.entries(opts).map(([a, b]) => `<option value="${a}" ${v === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`; };
const nmChk = (k, label) => `<label class="chk wide"><input type="checkbox" data-nk="${k}" data-re="1" ${nmGet(NM.draft, k) ? 'checked' : ''}><span>${label}</span></label>`;
// 12/13 あがさん「購入伝票以外もA4・1枚に（年調も入れて）」：パソコンでは、年末調整の申告も購入伝票と同じA4の紙の形（入りきらない分は縦に伸ばす。仮）。スマホは今までの形
function nmPaperHead(y, d) {
  const me = P(S.me.id) || {};
  return `<div class="printdoc onscreen a4top nmtop"><div class="pdtop"><div class="pdno">${d?.submitted_at ? `提出日 ${jaDay(d.submitted_at)}` : '提出日 <span class="pdmute">（出すと付きます）</span>'}<br>職員番号 ${esc(me.staff_no || '')}</div></div>
    <div class="pdtitle">年末調整 申告書<small>（${y}年分）</small></div></div>
    <div class="form nmwhoform"><div class="f"><span class="fl">申告する人</span><div>${esc(me.name || '')}（${esc(me.dept || '')}・${esc(titleOf(me) || '')}）</div></div></div>`;
}
// 短い欄は2つずつ横に（購入伝票の a4Layout と同じ考え）。描いたあとに並べる
function nmA4Pair() {
  if (!a4Desk()) return;
  document.querySelectorAll('.nmpaper .form').forEach(form => {
    let run = [];
    const flush = () => { run.forEach(el => el.classList.add('a4half')); if (run.length % 2) run[run.length - 1].classList.add('a4solo'); run = []; };
    [...form.children].forEach(el => { el.classList.remove('a4half', 'a4solo');
      if (el.matches('label.f:not(.wide)') && !el.querySelector('textarea')) run.push(el); else flush(); });
    flush();
  });
}
window.addEventListener('resize', () => requestAnimationFrame(nmA4Pair));
function nmForm(d, last) {
  const D = NM.draft;
  const rows = (k, title, one, mk) => `<div class="nmrows wide">${(D[k] || []).map((x, i) => `<div class="nmrow"><div class="nmrh"><b>${title} ${i + 1}</b><button class="btn sm text danger" type="button" data-a="hNmDel" data-k="${k}" data-i="${i}">${icon('x')}消す</button></div><div class="form">${mk(i)}</div></div>`).join('')}
    <button class="btn sm" type="button" data-a="hNmAdd" data-k="${k}">${icon('new')}${one}を足す</button></div>`;
  const pr = nmProblems(D), yr = d?.year || nmPeriod()?.year;
  const bar = `<div class="actbar nmbar"><span class="nmleft">${pr.length ? `${icon('warn')}あと ${pr.length}か所` : `${icon('check')}出せます`}</span><span class="sp"></span>
    <button class="btn" type="button" data-a="hNmSave">${icon('doc')}下書きを保存</button>
    <button class="btn primary" type="button" data-a="hNmSubmit">${icon('send')}${d?.status === 'returned' ? '直して出し直す' : '提出する'}</button></div>
  <div id="nmProb">${NM.showProb && pr.length ? `<section class="alert back"><span class="ai">${icon('warn')}</span><div class="ax"><b>まだ足りないところがあります</b><ul>${pr.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div></section>` : ''}</div>`;
  const diffP = last ? `<details class="panel nmdiffp"><summary>去年（${last.year}年）から変わったところを見る</summary>${nmDiffHtml(nmDiff(last.data, D), last.year)}</details>` : '';
  // 12/15 パソコン：国税庁の今年の用紙と同じ形（A4横の3枚）に書く。用紙にない欄（住宅ローン・前の勤め先・担当への連絡）は下に
  if (a4Desk()) return `<form id="nmF" class="nmform nmformpc" novalidate>${nmSheetsHtml(D, yr, P(S.me.id), true)}
    <section class="panel nmextra"><h2>用紙の外のこと</h2><div class="form">
      ${nmChk('housing', '住宅ローン控除を受ける（2年目以降。住宅借入金等特別控除申告書は、税務署から届いた紙に書いて出します）')}${nmChk('prev_job', '今年、前の勤め先から給料をもらった（年の途中で入った）')}
      ${D.prev_job ? nmIn('prev_employer', '前の勤め先の名前', { wide: true }) : ''}
      <label class="f wide"><span class="fl">担当への連絡<span class="opt">なければ空</span></span><textarea data-nk="note" rows="2">${esc(D.note || '')}</textarea></label></div></section>
    ${diffP}${bar}</form>`;
  requestAnimationFrame(nmA4Pair);
  const calcNote = t => `<div class="wide nmkind"><span class="hint">${t}</span></div>`;
  const tot = nmSelfTotal(D), sa = nmSpouseAmt(D, yr), lc = nmLifeCalc(D, yr);
  return `<form id="nmF" class="nmform" novalidate>
  <div class="a4mode nmA4"><section class="nmpaper">${nmPaperHead(d?.year || nmPeriod()?.year, d)}
  <section class="panel"><h2>1. あなたのこと</h2><div class="form">
    ${nmIn('kana', 'あなたのフリガナ')}${nmIn('birth', 'あなたの生年月日', { date: true })}
    ${nmIn('zip', '郵便番号', { ph: '000-0000' })}${nmIn('address', '住所', { wide: true, ph: tri('架空で（例：〇〇市△△町1-2）') })}
    ${nmIn('hh_name', '世帯主の氏名')}${nmIn('hh_rel', '世帯主との続柄', { ph: 'あなたが世帯主なら「本人」' })}
    ${nmSel('self_dis', '障害者', NM_DIS)}${nmSel('self_widow', '寡婦・ひとり親', NM_WID)}
    ${nmChk('student', '勤労学生にあてはまる')}
    ${nmIn('inc.rev', '今年の給与の収入の見積額（年収・円）', { num: true, ph: '例：4500000' })}${nmIn('inc.other', '給与以外の所得の見積額（円）', { num: true, opt: 'なければ空' })}
    ${tot != null ? calcNote(`合計所得金額の見積額 ${yen(tot)}・区分Ⅰ ${nmKubun1(tot) === 'X' ? '1,000万円超' : nmKubun1(tot)}・基礎控除の額 ${yen(nmKiso(tot))}（自動）`) : ''}</div></section>
  <section class="panel"><h2>2. 配偶者</h2><div class="form">${nmChk('spouse.has', '配偶者がいる')}
    ${D.spouse?.has ? `${nmIn('spouse.name', '氏名')}${nmIn('spouse.kana', 'ふりがな')}${nmIn('spouse.birth', '生年月日', { date: true })}
      ${nmIn('spouse.rev', '配偶者の給与の収入の見積額（年収・円）', { num: true, ph: 'ないときは 0' })}${nmIn('spouse.other', '配偶者の給与以外の所得（円）', { num: true, opt: 'なければ空' })}
      ${isNum(D.spouse.income) ? calcNote(`配偶者の所得の見積額 ${yen(D.spouse.income)}${sa.koujo != null ? `・配偶者控除 ${yen(sa.koujo)}` : sa.toku != null ? `・配偶者特別控除 ${yen(sa.toku)}` : ''}（自動）`) : ''}
      ${nmSel('spouse.living', '同居・別居', NM_LIV)}${D.spouse.living === 'apart' ? nmIn('spouse.addr', '配偶者の住所', { wide: true }) : ''}${nmSel('spouse.dis', '配偶者の障害', NM_DIS)}${nmChk('spouse.nonres', '配偶者は非居住者（日本に住所がない）')}${(k => k ? `<div class="wide nmkind"><span class="lbl ${k[0]} sm">${k[1]}</span><span class="hint">所得${nmRule(nmPeriod()?.year).dep / 10000}万円以下は配偶者控除、${nmRule(nmPeriod()?.year).spouseMax / 10000}万円以下は配偶者特別控除</span></div>` : '')(nmSpouseKind(D.spouse, nmPeriod()?.year))}` : ''}</div></section>
  <section class="panel"><h2>3. 扶養する親族</h2><p class="hint">所得の見積額が${nmRule(nmPeriod()?.year).dep / 10000}万円以下（給与だけなら年収${nmRule(nmPeriod()?.year).dep / 10000 + 74}万円以下）の家族を入れます。16歳未満の子も入れてください（住民税で使います）。${nmRule(nmPeriod()?.year).tokutei ? `<b>19〜22歳で${nmRule(nmPeriod()?.year).dep / 10000}万円を超え${nmRule(nmPeriod()?.year).tokutei / 10000}万円以下</b>の家族も入れてください（「特定親族」になり、別の申告書を出します）。` : ''}区分は生年月日と所得から自動で出します。</p>
    ${rows('deps', '親族', '親族', i => `${nmIn(`deps.${i}.name`, '氏名')}${nmIn(`deps.${i}.kana`, 'ふりがな')}${nmIn(`deps.${i}.rel`, '続柄', { ph: '例：子・母' })}${nmIn(`deps.${i}.birth`, '生年月日', { date: true })}
      ${nmIn(`deps.${i}.income`, '所得の見積額（円）', { num: true, ph: 'ないときは 0' })}${nmSel(`deps.${i}.living`, '同居・別居', NM_LIV)}${D.deps[i].living === 'apart' ? nmIn(`deps.${i}.addr`, '住所', { wide: true }) : ''}${nmSel(`deps.${i}.dis`, '障害', NM_DIS)}
      ${nmIn(`deps.${i}.move`, '異動月日及び事由', { opt: 'あれば', ph: '例：3/1 出生' })}${nmChk(`deps.${i}.nonres`, '非居住者（日本に住所がない）')}${(k => k ? `<div class="wide nmkind"><span class="lbl ${k[0]} sm">${k[1]}</span></div>` : '')(nmDepKind(D.deps[i], nmPeriod()?.year))}`)}</section>
  <section class="panel"><h2>4. 生命保険</h2><p class="hint">証明書（はがき）を見て入れてください。「新」「旧」も証明書に書いてあります。</p>
    ${(u => u ? `<section class="alert info"><span class="ai">${icon('info')}</span><div class="ax"><b>今年は、一般の生命保険料の上限が6万円になります</b><p>23歳未満の扶養親族（${esc(u.name || '名前なし')}さん）がいるためです（令和8年分の特例）。保険料控除申告書の「23歳未満の扶養親族」の欄に、この人が自動で入ります。控除の額も用紙の計算式で自動で出します（税額の計算は給与のソフト）。</p></div></section>` : '')(nmU23(D, nmPeriod()?.year))}
    ${rows('life', '生命保険', '生命保険', i => `${nmIn(`life.${i}.company`, '会社名')}${nmSel(`life.${i}.kind`, '種類', NM_LIFE)}${nmSel(`life.${i}.sys`, '新旧', { new: '新制度', old: '旧制度' })}${nmIn(`life.${i}.premium`, '年間の保険料（円）', { num: true })}
      ${nmIn(`life.${i}.type`, '保険等の種類', { ph: '例：終身' })}${nmIn(`life.${i}.term`, '保険期間', { ph: '例：終身・10年' })}${nmIn(`life.${i}.holder`, '契約者の氏名')}${nmIn(`life.${i}.payee`, '受取人の氏名・続柄', { ph: '例：山田 花子・妻' })}
      ${D.life[i].kind === 'pension' ? nmIn(`life.${i}.start`, '年金の支払開始日', { date: true }) : ''}`)}
    ${(D.life || []).length ? calcNote(`生命保険料控除額 ${yen(lc.total)}（一般 ${yen(lc.i)}・介護医療 ${yen(lc.ro)}・個人年金 ${yen(lc.ha)}。用紙の計算式で自動）`) : ''}</section>
  <section class="panel"><h2>5. 地震保険・社会保険料・共済</h2><div class="form">
    ${nmIn('quake.company', '地震保険の会社名', { opt: 'なければ空' })}${nmIn('quake.premium', '地震保険料（年間・円）', { num: true, opt: 'なければ空' })}${nmIn('quake.old', '旧長期損害保険料（年間・円）', { num: true, opt: 'なければ空' })}
    ${D.quake?.company || D.quake?.premium || D.quake?.old ? `${nmIn('quake.type', '保険等の種類（目的）', { ph: '例：火災（家屋）' })}${nmIn('quake.term', '保険期間')}${nmIn('quake.holder', '契約者の氏名')}${calcNote(`地震保険料控除額 ${yen(nmQuakeCalc(D).total)}（自動）`)}` : ''}</div>
    <h3 class="nmh3">自分で払った社会保険料（国民年金など。給料から引かれた分は入れない）</h3>
    ${rows('social', '社会保険料', '社会保険料', i => `${nmSel(`social.${i}.kind`, '種類', NM_SOC)}${nmIn(`social.${i}.to`, '支払先', { ph: '例：日本年金機構' })}${nmIn(`social.${i}.payee`, 'だれの分か', { ph: '例：本人・子' })}${nmIn(`social.${i}.amount`, '今年払った金額（円）', { num: true })}`)}
    <div class="form">${nmIn('small.sb', '小規模企業共済（年間・円）', { num: true, opt: 'なければ空' })}${nmIn('small.dc', '企業型の確定拠出年金（自分で払った分・年間・円）', { num: true, opt: 'なければ空' })}${nmIn('small.ideco', 'iDeCo（年間・円）', { num: true, opt: 'なければ空' })}${nmIn('small.dis', '心身障害者扶養共済（年間・円）', { num: true, opt: 'なければ空' })}</div></section>
  <section class="panel"><h2>6. その他</h2><div class="form">
    ${nmChk('housing', '住宅ローン控除を受ける（2年目以降。申告書は紙で出します）')}${nmChk('prev_job', '今年、前の勤め先から給料をもらった（年の途中で入った）')}
    ${D.prev_job ? nmIn('prev_employer', '前の勤め先の名前', { wide: true }) : ''}
    <label class="f wide"><span class="fl">担当への連絡<span class="opt">なければ空</span></span><textarea data-nk="note" rows="2">${esc(D.note || '')}</textarea></label></div></section>
  </section></div>
  ${diffP}${bar}
  </form>`;
}

VIEWS.nenmatsu = function () {
  if (!S.nmReady) return VIEWS.home();
  const p = nmPeriod();
  if (!p) return `${pageHead('年末調整', '')}<section class="panel">${emptyArt('いま年末調整の受付はありません')}</section>`;
  const y = p.year, d = nmOf(S.me.id, y), last = nmLast(S.me.id, y), why = nmBlock(p, d), st = nmState(d);
  if (NM.who !== S.me.id) { NM.who = S.me.id; NM.started = false; NM.key = null; NM.draft = null; }   // 人が替わったら、入れかけの中身は捨てる
  const key = `${S.me.id}:${y}:${d ? d.id + ':' + d.updated_at : 'new'}`;
  if (NM.key !== key) { NM.key = key; NM.draft = d ? nmClone(d.data) : null; NM.showProb = false; }
  const head = nmYearTabs() + pageHead(`年末調整（${y}年分）`, `受付は ${md(p.accept_from)}〜${md(p.deadline)}（締め切り）。<b>マイナンバーはここには入れません</b>（印刷した申告書の個人番号の欄に、手で書きます）。申告書は国税庁の今年の用紙と同じ形です。控除の額は自動で出し、税金の計算は給与のソフトで行います。`);
  const past = (S.nmD || []).filter(x => x.staff_id === S.me.id && x.year < y).sort((a, b) => b.year - a.year);
  const pastP = past.length ? `<details class="panel"><summary>前の年の提出（${past.map(x => x.year + '年').join('・')}）</summary>${past.map(x => `<h3 class="nmh3">${x.year}年分 <span class="lbl ${NMST[nmState(x)][0]} sm">${NMST[nmState(x)][1]}</span></h3>${nmSummary(x.data, x.year)}`).join('')}</details>` : '';
  const note = p.note ? `<section class="alert info"><span class="ai">${icon('info')}</span><div class="ax"><b>担当から</b><p>${esc(p.note)}</p></div></section>` : '';
  if (!nmTarget(S.me.id, y)) return `${head}<section class="panel"><p>あなたは ${y}年の年末調整の対象ではありません（年の途中で退職する人は、退職のときに精算します）。</p></section>${pastP}`;
  // 出したあと（見るだけ）
  if (d && ['submitted', 'confirmed'].includes(d.status)) {
    const docs = nmDocs(d.data, d.year);
    return `${head}${nmSteps(st)}${note}
    <section class="alert info"><span class="ai">${icon(d.status === 'confirmed' ? 'check' : 'send')}</span><div class="ax">
      <b>${d.status === 'confirmed' ? `担当が確定しました（${fmtDay(d.confirmed_at)}）` : d.received_on ? `担当が原本を受け取りました（${md(d.received_on)}）。確定を待っています` : `提出しました（${fmtDay(d.submitted_at)}）。下の書類の原本を、担当（財務部総務）に出してください`}</b>
      ${d.status === 'submitted' && !d.received_on ? '<p>直したいときは「提出を取り下げる」で下書きに戻せます（担当が原本を受け取る前だけ）。</p>' : ''}</div>
      ${d.status === 'submitted' && !d.received_on ? `<button class="btn" type="button" data-a="hNmUnsubmit" data-y="${y}">${icon('undo')}提出を取り下げる</button>` : ''}</section>
    <section class="panel"><h2>原本で出すもの（${docs.length}つ）</h2><ul class="nmdocs">${docs.map(x => `<li>${icon(d.received_on ? 'check' : 'file')}${esc(x)}</li>`).join('')}</ul>
      <p class="hint">入力の中身から自動で選んでいます。申告書は「用紙を印刷」で印刷し、個人番号の欄に手で書いてから、郵送か担当の窓口へ。</p>
      ${a4Desk() ? '' : `<p class="hint">申告書の印刷は、パソコンで開いて「用紙を印刷」から行えます。</p>`}</section>
    ${a4Desk() ? nmSheetsHtml(d.data, d.year, P(S.me.id), false) : `<section class="panel"><h2>出した中身</h2>${nmSummary(d.data, d.year)}</section>`}${pastP}`;
  }
  const ret = d?.status === 'returned' ? `<section class="alert back"><span class="ai">${icon('back')}</span><div class="ax"><b>担当から差し戻されました（${fmtDay(d.returned_at)}）</b><p>理由：${esc(d.return_reason || '')}</p><p>直して「直して出し直す」を押してください（締め切りのあとでも直せます）。</p></div></section>` : '';
  if (why) return `${head}${nmSteps(st)}${note}<section class="panel"><p>${esc(why)}</p></section>${pastP}`;
  // まだ何もない：去年を写して始める（いちばん早い）・はじめから
  if (!d && !NM.started) {
    return `${head}${nmSteps(st)}${note}
    <section class="panel nmstart"><h2>始め方を選んでください</h2>
      ${last ? `<button class="nmbig primary" type="button" data-a="hNmCopy" data-y="${y}">${icon('copy')}<span><b>去年（${last.year}年）の内容を写して始める</b><small>家族・保険会社などがそのまま入ります。<b>保険料・掛金の金額だけ</b>、今年の証明書を見て入れ直してください。</small></span></button>` : ''}
      <button class="nmbig" type="button" data-a="hNmBlank">${icon('new')}<span><b>はじめから入れる</b><small>${last ? '家族や保険が大きく変わったとき' : '去年の提出がないので、はじめから入れます'}</small></span></button>
    </section>${pastP}`;
  }
  if (!NM.draft) NM.draft = nmBlank();
  return `${head}${nmSteps(st)}${note}${ret}
  ${d?.copied_from ? `<p class="hint nmcopied">${icon('copy')}去年の内容を写してあります。<b>保険料・掛金の金額</b>を今年の証明書で入れてください。</p>` : ''}
  ${nmForm(d, last)}${pastP}`;
};

// ---- 年末調整の受付（係の人）
VIEWS.nmAdmin = function () {
  if (!S.nmReady || !can('nenmatsu')) return VIEWS.home();
  const p = nmPeriod();
  const setP = nmPeriodForm(p);
  if (!p) return `${pageHead('年末調整の受付', '受付の年と期間を決めると、職員のメニューに「年末調整」が出ます。')}${setP}`;
  const y = p.year;
  const people = S.staff.filter(s => nmTarget(s.id, y)).map(s => ({ s, d: nmOf(s.id, y) })).map(x => ({ ...x, st: nmState(x.d) }));
  const n = k => people.filter(x => k.includes(x.st)).length;
  const F = { todo: ['none', 'draft', 'returned'], sub: ['sub'], recv: ['recv'], confirmed: ['confirmed'], all: Object.keys(NMST) };
  const shown = people.filter(x => F[NM.filter].includes(x.st));
  const notYet = n(['none', 'draft', 'returned']);
  const row = x => { const d = x.d, last = nmLast(x.s.id, y), diff = d ? nmDiff(last?.data, d.data) : null;
    return `<tr class="${NM.open === d?.id && d ? 'hi' : ''}">
    <td class="c-ck">${['sub', 'recv'].includes(x.st) ? `<input type="checkbox" class="nmck" data-id="${d.id}" ${NM.sel.has(d.id) ? 'checked' : ''} aria-label="${esc(x.s.name)}さんを選ぶ">` : ''}</td>
    <td><b>${esc(x.s.name)}</b><span class="sub">${esc(x.s.dept)}</span></td>
    <td><span class="lbl ${NMST[x.st][0]} sm">${NMST[x.st][1]}</span></td>
    <td class="num">${d?.submitted_at ? fmtDay(d.submitted_at) : '<span class="muted">—</span>'}</td>
    <td class="num">${d?.received_on ? md(d.received_on) : '<span class="muted">—</span>'}</td>
    <td>${!d || ['none', 'draft'].includes(x.st) ? '<span class="muted">—</span>' : diff == null ? '<span class="muted">去年なし</span>' : diff.length ? `<span class="lbl wait sm">${diff.length}か所</span>` : '<span class="lbl line sm">同じ</span>'}</td>
    <td>${d && !['none', 'draft'].includes(x.st) ? `<button class="btn sm" type="button" data-a="hNmOpen" data-id="${d.id}">開く</button>` : ''}</td></tr>`; };
  const selN = [...NM.sel].filter(id => people.some(x => x.d?.id === id && ['sub', 'recv'].includes(x.st))).length;
  return `${nmYearTabs()}${pageHead(`年末調整の受付（${y}年分）`, `受付 ${md(p.accept_from)}〜${md(p.deadline)}${p.is_open ? '' : '（止めています）'}。原本を受け取ったら印を付けて確定します。税額は給与のソフトで計算します。`,
    `<button class="btn" type="button" data-a="hNmRemind" ${notYet ? '' : 'disabled'}>${icon('bell')}まだの${notYet}人に催促</button><button class="btn" type="button" data-a="hNmCsv" data-scope="confirmed">${icon('down')}給与ソフト用に書き出す（確定分・CSV）</button>`)}
  ${summary([['clock', 'wait', 'まだ出していない', notYet, 'data-a="hNmFilter" data-f="todo"', '人'], ['send', 'turn', '提出・原本待ち', n(['sub']), 'data-a="hNmFilter" data-f="sub"', '人'],
    ['file', 'ok', '原本受取済み（確定できる）', n(['recv']), 'data-a="hNmFilter" data-f="recv"', '人'], ['check', 'ok', '確定', `${n(['confirmed'])}/${people.length}`, 'data-a="hNmFilter" data-f="confirmed"']])}
  ${NM.open ? nmDetail(NM.open) : ''}
  <section class="panel flush" id="nmList"><div class="panel-h"><h2>職員ごと（${shown.length}人）</h2><span class="sp"></span>
    ${tabs([['todo', 'まだ', notYet], ['sub', '原本待ち', n(['sub'])], ['recv', '確定できる', n(['recv'])], ['confirmed', '確定', n(['confirmed'])], ['all', 'すべて', people.length]], NM.filter, 'data-nmf')}</div>
    ${selN ? `<div class="bulk nmbulk"><b>${selN}人を選んでいます</b><span class="sp"></span><button class="btn" type="button" data-a="hNmRecvSel">${icon('file')}原本を受け取った（今日）</button><button class="btn primary" type="button" data-a="hNmConfSel">${icon('check')}確定する</button></div>` : ''}
    ${shown.length ? `<div class="dtable"><table><thead><tr><th class="c-ck">${shown.some(x => ['sub', 'recv'].includes(x.st)) ? `<input type="checkbox" data-a="hNmAll" aria-label="すべて選ぶ">` : ''}</th><th>職員</th><th>状況</th><th>提出</th><th>原本</th><th>去年から</th><th></th></tr></thead><tbody>${shown.map(row).join('')}</tbody></table></div>` : emptyArt('この中にはいません')}
    <p class="small muted pfoot">「去年から」は、去年の確定分と比べて変わったところの数です。同じなら照合はすぐ済みます。対象はその年の12月31日に在職している人です（年の途中で辞める人は、退職のときに精算）。</p></section>
  ${setP}`;
};
function nmPeriodForm(p) {
  const y0 = p ? p.year : +todayYmd().slice(0, 4);
  return `<details class="panel" ${p ? '' : 'open'}><summary>受付の年と期間${p ? `（${p.year}年分・${md(p.accept_from)}〜${md(p.deadline)}）` : ''}</summary>
  <form id="nmPF" class="form"><label class="f"><span class="fl">年（西暦）</span><input id="npY" inputmode="numeric" value="${y0}"></label>
    <label class="f"><span class="fl">受付の始まり</span><input id="npF" type="date" value="${p?.accept_from || todayYmd()}"></label>
    <label class="f"><span class="fl">締め切り</span><input id="npD" type="date" value="${p?.deadline || todayYmd(21)}"></label>
    <label class="f wide"><span class="fl">職員へのお知らせ<span class="opt">原本の出し先など</span></span><input id="npN" value="${esc(p?.note || '')}"></label>
    <label class="chk wide"><input type="checkbox" id="npO" ${!p || p.is_open ? 'checked' : ''}><span>受付する（外すと、職員のメニューから消えます。差し戻された人は直せます）</span></label>
    <div class="actbar inpanel wide"><span class="sp"></span><button class="btn primary" type="submit">${icon('check')}残す</button></div></form>
  <p class="hint">来年の分は、年を変えて残すと新しく始まります。受付が始まると、対象の全員にお知らせが届きます。締め切りの3日前に、まだの人へもう一度届きます。</p></details>`;
}
function nmDetail(id) {
  const d = (S.nmD || []).find(x => x.id === id); if (!d) return '';
  const s = P(d.staff_id), last = nmLast(d.staff_id, d.year), docs = nmDocs(d.data, d.year), st = nmState(d);
  const hist = (S.nmH || []).filter(h => h.decl_id === id).slice(-8).reverse();
  return `<section class="panel nmdetail" id="nmDet"><div class="panel-h"><h2>${esc(s.name)}さん（${esc(s.dept)}）の申告</h2><span class="lbl ${NMST[st][0]} sm">${NMST[st][1]}</span><span class="sp"></span><button class="btn sm text" type="button" data-a="hNmClose">${icon('x')}閉じる</button></div>
    <div class="nmdgrid"><div>
      <h3 class="nmh3">原本で受け取るもの（照合のしるし）</h3><ul class="nmdocs">${docs.map((x, i) => `<li><label class="chk"><input type="checkbox" ${d.received_on ? 'checked disabled' : ''} data-nmdoc="${i}"><span>${esc(x)}</span></label></li>`).join('')}</ul>
      <h3 class="nmh3">去年（${last ? last.year : '—'}年）から変わったところ</h3>${nmDiffHtml(last ? nmDiff(last.data, d.data) : null, last?.year)}
      ${d.return_reason && st !== 'confirmed' ? `<p class="hint">前の差し戻しの理由：${esc(d.return_reason)}</p>` : ''}
      <h3 class="nmh3">記録</h3><ul class="nmhist">${hist.map(h => `<li><span class="num">${fmtDay(h.at)}</span> ${esc(P(h.actor_id).name)}：${esc(h.action)}${h.comment ? `「${esc(h.comment)}」` : ''}</li>`).join('')}</ul>
    </div><div><h3 class="nmh3">中身</h3><div data-nmprint="${d.id}"><button class="btn sm" type="button" data-a="hNmPrint">${icon('print')}用紙の形で見る・印刷（A4横 ${nmKinds(d.data).length}枚）</button></div>${nmSummary(d.data, d.year)}</div></div>
    ${st === 'sub' || st === 'recv' ? `<div class="actbar inpanel">
      ${NM.retFor === id ? `<input id="nmRet" class="grow" placeholder="差し戻しの理由（本人に届きます）"><button class="btn" type="button" data-a="hNmRetCancel">やめる</button><button class="btn danger" type="button" data-a="hNmRetGo" data-id="${id}">${icon('back')}差し戻す</button>`
      : `<button class="btn text danger" type="button" data-a="hNmRet" data-id="${id}">${icon('back')}差し戻す</button><span class="sp"></span>
        ${st === 'sub' ? `<label class="nmday">受け取った日 <input id="nmRecvDay" type="date" value="${todayYmd()}" max="${todayYmd()}"></label><button class="btn primary" type="button" data-a="hNmRecv" data-id="${id}">${icon('file')}原本を受け取った</button>`
        : `<button class="btn primary" type="button" data-a="hNmConf" data-id="${id}">${icon('check')}確定する</button>`}`}</div>` : ''}</section>`;
}
// 給与ソフトへ入れるための CSV（1人1行。扶養する親族は人数分の列を足す。金額は入力のまま）
function nmCsv(list, y) {
  const safe = v => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const sum = (rows, k, f = () => true) => { const xs = rows.filter(f); return xs.length ? xs.reduce((a, x) => a + (x[k] || 0), 0) : ''; };
  const maxDep = Math.max(0, ...list.map(d => (d.data.deps || []).length));
  const head = ['年', '職員番号', '氏名', '部署', '状態', '提出日', '原本受取日', '確定日', '本人の住所', '世帯主の氏名', '世帯主との続柄', '本人の障害者の区分', '寡婦・ひとり親', '勤労学生',
    '配偶者', '配偶者の氏名', '配偶者のふりがな', '配偶者の生年月日', '配偶者の所得の見積額', '配偶者の同居・別居', '扶養する親族の人数',
    '生命保険 一般・新（合計）', '生命保険 一般・旧（合計）', '生命保険 介護医療（合計）', '生命保険 個人年金・新（合計）', '生命保険 個人年金・旧（合計）', '生命保険の件数',
    '地震保険料', '旧長期損害保険料', '自分で払った社会保険料（合計）', '小規模企業共済', 'iDeCo', '心身障害者扶養共済', '住宅ローン控除', '前の勤め先の源泉徴収票', '前の勤め先', '担当への連絡',
    '配偶者の区分', '特定扶養親族の人数', '老人扶養親族の人数', '16歳未満の人数', '特定親族の人数', '23歳未満の扶養親族（生命保険料の特例）',
    // 12/15 用紙の形にしたときに足した列（前の列の並びは変えない）
    '本人のフリガナ', '本人の生年月日', '郵便番号', '本人の給与の収入の見積額', '本人の給与以外の所得', '本人の合計所得金額の見積額', '区分Ⅰ', '基礎控除の額',
    '配偶者の給与の収入', '配偶者の給与以外の所得', '配偶者の障害者の区分', '配偶者の非居住者', '配偶者控除の額', '配偶者特別控除の額', '特定親族特別控除の額（合計）',
    '生命保険料控除額', '地震保険料控除額', '社会保険料控除額', '小規模企業共済等掛金控除額', '企業型の確定拠出年金'];
  for (let i = 1; i <= maxDep; i++) head.push(...['氏名', 'ふりがな', '続柄', '生年月日', '所得の見積額', '同居・別居', '障害', '区分'].map(h => `親族${i} ${h}`));
  const lines = list.map(d => { const x = d.data, s = x.spouse || {}, L = x.life || [], st = P(d.staff_id);
    const row = [d.year, st.staff_no || '', st.name, st.dept, NMST[nmState(d)][1], d.submitted_at ? ymdOf(Date.parse(d.submitted_at)) : '', d.received_on || '', d.confirmed_at ? ymdOf(Date.parse(d.confirmed_at)) : '',
      x.address, x.hh_name, x.hh_rel, NM_DIS[x.self_dis], NM_WID[x.self_widow], x.student ? 'あり' : '',
      s.has ? 'あり' : 'なし', s.has ? s.name : '', s.has ? s.kana : '', s.has ? s.birth : '', s.has ? s.income : '', s.has ? NM_LIV[s.living] : '', (x.deps || []).length,
      sum(L, 'premium', r => r.kind === 'general' && r.sys !== 'old'), sum(L, 'premium', r => r.kind === 'general' && r.sys === 'old'), sum(L, 'premium', r => r.kind === 'care'),
      sum(L, 'premium', r => r.kind === 'pension' && r.sys !== 'old'), sum(L, 'premium', r => r.kind === 'pension' && r.sys === 'old'), L.length,
      x.quake?.premium ?? '', x.quake?.old ?? '', sum(x.social || [], 'amount'), x.small?.sb ?? '', x.small?.ideco ?? '', x.small?.dis ?? '',
      x.housing ? 'あり' : '', x.prev_job ? 'あり' : '', x.prev_employer, (x.note || '').replace(/\r?\n/g, ' '),
      nmSpouseKind(s, d.year)?.[1] || '', ...['tokutei_fuyo', 'rojin', 'u16', 'tokutei_shinzoku'].map(k => (x.deps || []).filter(p => nmDepKind(p, d.year)?.[2] === k).length), nmU23(x, d.year)?.name || '',
      ...(t => { const sa = nmSpouseAmt(x, d.year), k1 = nmKubun1(t);
        return [x.kana || '', x.birth || '', x.zip || '', x.inc?.rev ?? '', x.inc?.other ?? '', t ?? '', k1 === 'X' ? '1,000万円超' : k1 || '', t == null ? '' : nmKiso(t),
          s.has ? s.rev ?? '' : '', s.has ? s.other ?? '' : '', s.has ? NM_DIS[s.dis] || 'なし' : '', s.has && s.nonres ? 'あり' : '', sa.koujo ?? '', sa.toku ?? '',
          (x.deps || []).filter(p => nmDepKind(p, d.year)?.[2] === 'tokutei_shinzoku').reduce((a, p) => a + (nmTokuteiAmt(p.income) || 0), 0) || '',
          (x.life || []).length ? nmLifeCalc(x, d.year).total : '', x.quake?.premium || x.quake?.old ? nmQuakeCalc(x).total : '', nmSocialTotal(x) || '', nmSmallTotal(x) || '', x.small?.dc ?? '']; })(nmSelfTotal(x))];
    (x.deps || []).forEach(p => row.push(p.name, p.kana, p.rel, p.birth, p.income, NM_LIV[p.living], NM_DIS[p.dis], nmDepKind(p, d.year)?.[1] || ''));
    while (row.length < head.length) row.push('');
    return row.map(safe).join(','); });
  const blob = new Blob(['﻿' + [head.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `nenmatsu_${y}_${todayYmd().replace(/-/g, '')}.csv`; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast(`${list.length}人分を書き出しました。給与のソフトの取り込みで使えます（文字コードはソフトに合わせて変えます・仮）`);
}
// 打つたびに NM.draft へ（チェックで欄が出たり消えたりするものは、描き直す）
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset || !t.dataset.nk || !NM.draft) return;
  let v = t.type === 'checkbox' ? t.checked : t.value;
  if (t.dataset.num) { const z = toHalf(String(v)).replace(/[^0-9]/g, ''); v = z === '' ? null : +z; }
  nmSet(NM.draft, t.dataset.nk, v);
  if (t.dataset.re) render();
  else { const pr = nmProblems(NM.draft); const el = $('.nmleft'); if (el) el.innerHTML = pr.length ? `${icon('warn')}あと ${pr.length}か所` : `${icon('check')}出せます`; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.classList?.contains('nmck')) { const id = +t.dataset.id; t.checked ? NM.sel.add(id) : NM.sel.delete(id); render(); return; }
  if (t.dataset?.nk && t.tagName === 'SELECT' && NM.draft) nmSet(NM.draft, t.dataset.nk, t.value);
  // 生年月日・所得を入れ終わったら、区分（特定親族・23歳未満など）を出し直す
  if (t.dataset?.nk && NM.draft && !t.dataset.nre && /^(deps\.\d+\.(birth|income)|spouse\.(income|rev|other|birth)|inc\.(rev|other)|life\.\d+\.premium)$/.test(t.dataset.nk))
    setTimeout(() => { const k = document.activeElement?.dataset?.nk; render(); if (k) document.querySelector(`[data-nk="${k}"]`)?.focus(); }, 0);   // 次に入れる欄に戻す
});
document.addEventListener('click', async e => {
  const ty = e.target.closest('[data-nmy]'); if (ty) { NM.year = +ty.dataset.nmy; NM.open = null; NM.sel.clear(); NM.started = false; render(); return; }
  const tb = e.target.closest('[data-nmf]'); if (tb) { NM.filter = tb.dataset.nmf; NM.sel.clear(); render(); return; }
  const t = e.target.closest('[data-a]'); if (!t) return;
  const a = t.dataset.a, d = t.dataset;
  if (!/^hNm/.test(a)) return;
  const p = nmPeriod();
  if (a === 'hNmBlank') { NM.started = true; NM.draft = nmBlank(); render(); return; }
  if (a === 'hNmCopy') { await rpc('nm_copy_last', { p_year: +d.y }, '去年の内容を写しました。保険料の金額を入れてください'); return; }
  if (a === 'hNmAdd') { const blank = { deps: { living: 'together', dis: 'none' }, life: { kind: d.kind || 'general', sys: 'new' }, social: { kind: 'national_pension' } }[d.k];
    (NM.draft[d.k] = NM.draft[d.k] || []).push({ ...blank }); render(); return; }
  if (a === 'hNmDel') { NM.draft[d.k].splice(+d.i, 1); render(); return; }
  if (a === 'hNmSave') { await rpc('nm_save', { p_year: p.year, p_data: NM.draft }, '下書きを保存しました'); return; }
  if (a === 'hNmSubmit') {
    const pr = nmProblems(NM.draft);
    if (pr.length) { NM.showProb = true; render(); setTimeout(() => $('#nmProb')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30); return; }
    const ok = await rpc('nm_save', { p_year: p.year, p_data: NM.draft }); if (!ok) return;
    if (await rpc('nm_submit', { p_year: p.year }, '提出しました。原本を担当に出してください')) window.scrollTo({ top: 0 });
    return; }
  if (a === 'hNmUnsubmit') { await rpc('nm_unsubmit', { p_year: +d.y }, '提出を取り下げました。直したら、もう一度提出してください'); return; }
  // 受付の係
  if (a === 'hNmFilter') { NM.filter = d.f; NM.sel.clear(); render(); $('#nmList')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (a === 'hNmOpen') { NM.open = +d.id; NM.retFor = null; render(); setTimeout(() => $('#nmDet')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); return; }
  if (a === 'hNmClose') { NM.open = null; render(); return; }
  if (a === 'hNmAll') { const ids = [...document.querySelectorAll('.nmck')].map(x => +x.dataset.id); const all = ids.every(i => NM.sel.has(i)); ids.forEach(i => all ? NM.sel.delete(i) : NM.sel.add(i)); render(); return; }
  if (a === 'hNmRecv') { await rpc('nm_receive', { p_ids: [+d.id], p_on: $('#nmRecvDay')?.value || todayYmd() }, '原本を受け取ったことにしました。中身を照合したら「確定する」'); return; }
  if (a === 'hNmConf') { if (await rpc('nm_confirm', { p_ids: [+d.id] }, '確定しました')) { NM.open = null; render(); } return; }
  if (a === 'hNmRecvSel') { const ids = [...NM.sel].filter(id => nmState((S.nmD || []).find(x => x.id === id)) === 'sub');
    if (!ids.length) { toast('原本待ちの人を選んでください'); return; }
    if (await rpc('nm_receive', { p_ids: ids, p_on: todayYmd() }, n => `${n}人の原本を受け取ったことにしました`)) { NM.sel.clear(); render(); } return; }
  if (a === 'hNmConfSel') { const ids = [...NM.sel].filter(id => nmState((S.nmD || []).find(x => x.id === id)) === 'recv');
    if (!ids.length) { toast('原本を受け取り済みの人を選んでください（原本待ちの人は確定できません）'); return; }
    if (await rpc('nm_confirm', { p_ids: ids }, n => `${n}人を確定しました`)) { NM.sel.clear(); render(); } return; }
  if (a === 'hNmRet') { NM.retFor = +d.id; render(); setTimeout(() => $('#nmRet')?.focus(), 30); return; }
  if (a === 'hNmRetCancel') { NM.retFor = null; render(); return; }
  if (a === 'hNmRetGo') { if (await rpc('nm_return', { p_id: +d.id, p_reason: $('#nmRet').value }, '差し戻しました。本人に理由が届きます')) { NM.retFor = null; NM.open = null; render(); } return; }
  if (a === 'hNmRemind') { await rpc('nm_remind', { p_year: p.year }, n => `${n}人に催促のお知らせを送りました`); return; }
  if (a === 'hNmCsv') { const list = (S.nmD || []).filter(x => x.year === p.year && x.status === 'confirmed').sort((x, y) => (P(x.staff_id).sort || 0) - (P(y.staff_id).sort || 0));
    if (!list.length) { toast('確定した人がまだいません'); return; }
    nmCsv(list, p.year); return; }
});
document.addEventListener('submit', async e => {
  if (e.target.id === 'nmF') { e.preventDefault(); return; }
  if (e.target.id !== 'nmPF') return;
  e.preventDefault();
  await rpc('nm_period_save', { p_year: parseInt(toHalf($('#npY').value), 10) || null, p_from: $('#npF').value || null, p_deadline: $('#npD').value || null, p_note: $('#npN').value, p_open: $('#npO').checked }, '受付の年と期間を残しました');
});

// メニュー：期日が来ているあいだ（受付中でまだ出していない・差し戻された／受付の係は提出がたまっている）はいちばん上の「期日が来ているもの」に、
// 済んだら下（職員は「人事・手続き」、受付の係は「管理」）に戻す
function nmNav(b, top, admin = false) {
  if (!S.nmReady) return '';
  const p = nmDefault(); if (!p) return '';
  const todo = nmTodo(), an = nmAdminN();
  const mine = !admin && nmTarget(S.me.id, p.year) && (nmOpenNow(p) || (S.nmD || []).some(x => x.staff_id === S.me.id));
  const urgentMine = !!todo, urgentAdm = can('nenmatsu') && an > 0 && nmOpenNow(p);
  const bd = (n, t, cls = 'warn') => n ? `<span class="badge ${cls}" title="${t}">${n}</span>` : '';
  const me = b('nenmatsu', '年末調整', 'form', todo ? bd(todo.kind === 'returned' ? '戻' : `${Math.max(0, daysTo(p.deadline))}日`, todo.kind === 'returned' ? '差し戻されています' : '締め切りまで') : '');
  const ad = b('nmAdmin', '年末調整の受付', 'form', bd(an, '提出されて、まだ確定していない', 'info'));
  if (top) { const its = (urgentMine ? me : '') + (urgentAdm ? ad : ''); return its ? `<div class="ngroup due">期日が来ているもの</div>${its}<div class="ngroup">いつものメニュー</div>` : ''; }
  // メニューの「期日が来ているもの」をたたんでいるあいだは、いつもの位置に出す（12/1）
  if (admin) return can('nenmatsu') && (!urgentAdm || !S.dueNavOpen) ? ad : '';
  return mine && (!urgentMine || !S.dueNavOpen) ? me : '';
}
// 期日が来ているあいだは、メニューの上の「期日が近いもの」に出す（共通の仕組み window.DUE_ITEMS に乗せる）
window.DUE_ITEMS.push(() => {
  if (!S.nmReady) return [];
  const p = nmPeriod(); if (!p) return [];
  const out = [], t = nmTodo(), an = nmAdminN();
  if (t) out.push({ view: 'nenmatsu', label: `年末調整の申告（${t.p.year}年分）`, icon: 'form', due: t.p.deadline, mark: t.kind === 'returned' ? '差し戻し' : '未提出' });
  if (can('nenmatsu') && an > 0 && nmOpenNow(p)) out.push({ view: 'nmAdmin', label: '年末調整の受付', icon: 'form', due: p.deadline, mark: `確定待ち ${an}件` });
  return out;
});
window.DONE_ITEMS.push(() => S.nmReady ? (S.nmD || []).filter(x => x.staff_id === S.me.id && x.submitted_at).map(x => ({ label: `年末調整の申告（${x.year}年分）`, kind: '年末調整', ic: 'form', at: x.submitted_at, attr: `data-a="goLink" data-link="nenmatsu:${x.id}"`, mark: NMST[nmState(x)][1] })) : []);
window.EXTRA_READ = window.EXTRA_READ || [];
window.EXTRA_DUE = window.EXTRA_DUE || [];
window.EXTRA_READ.push(() => { const t = nmTodo();
  return t && t.kind === 'returned' ? [{ inDue: 1, ic: 'back', kind: '年末調整', title: `${t.p.year}年分の申告が差し戻されました`, attr: `data-a="goLink" data-link="nenmatsu:${t.d.id}"`, sub: esc(t.d.return_reason || '') }] : []; });
window.EXTRA_DUE.push(() => { const t = nmTodo();
  return t && t.kind === 'input' && daysTo(t.p.deadline) <= 7 ? [{ ic: 'form', kind: '年末調整', title: `${t.p.year}年分の申告`, attr: 'data-a="goLink" data-link="nenmatsu:0"', left: daysTo(t.p.deadline), sub: `締め切り ${md(t.p.deadline)}・去年の内容を写して始められます` }] : []; });

// ---------------------------------------------------------------- 年末調整：国税庁の今年の用紙の形（12/15 あがさん「年調はことしの用紙がネットにあるから」「それで作成して」）
// 用紙は3つに分ける（国税庁の様式と同じ）：
//   扶養控除等（異動）申告書（来年分。12月に来年の分を出す）／基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書（今年分）／保険料控除申告書（今年分）
// パソコンは用紙と同じA4横の形で書く・確かめる・印刷する。スマホは今までの入力の形（欄は同じ）。住宅借入金等特別控除申告書は紙のまま。
// マイナンバーは持たない：個人番号の欄は空けて印刷し、本人が手で書く。用紙の中で計算する所（控除額・区分）は自動。年税額は計算しない（給与のソフト）。
// 決まりの値は令和8年分の用紙と説明（国税庁 2026bun_04・2026bun_06・2027bun_01）から写した。毎年、その年の用紙で見直す。
const NMS = { sheet: 'fuyo' };   // パソコンで開いている用紙
const NM_SHEETS = [['fuyo', '扶養控除等（異動）申告書'], ['kiso', '基礎控除・配偶者控除等・特定親族特別控除・所得金額調整控除 申告書'], ['hoken', '保険料控除申告書']];
// 和暦（用紙の書き方）
const nmWaParts = ymd => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || ''); if (!m) return null; const y = +m[1], md = +m[2] * 100 + +m[3];
  const [g, s, b] = y > 2019 || (y === 2019 && md >= 501) ? ['令和', '令', 2018] : y > 1989 || (y === 1989 && md >= 108) ? ['平成', '平', 1988] : y > 1926 || (y === 1926 && md >= 1225) ? ['昭和', '昭', 1925] : ['大正', '大', 1911];
  return { g, s, n: y - b, m: +m[2], d: +m[3] }; };
const nmWa = ymd => { const w = nmWaParts(ymd); return w ? `${w.g}${w.n === 1 ? '元' : w.n}年${w.m}月${w.d}日` : ''; };
const nmWaS = ymd => { const w = nmWaParts(ymd); return w ? `${w.s}${w.n}.${w.m}.${w.d}` : ''; };
const nmReiwa = y => `令和${y - 2018 === 1 ? '元' : y - 2018}年`;
// その年の12月31日の年で「〇歳以上」「〇歳未満」になる生まれの日（用紙の「（昭33.1.1以前生）」などの書き方）
const nmBornBy = (y, age) => nmWaS(`${y - age + 1}-01-01`);        // age 歳以上 ＝ この日以前に生まれた
const nmBornAfter = (y, age) => nmWaS(`${y - age + 1}-01-02`);     // age 歳未満 ＝ この日以後に生まれた
// ---- 計算（1円未満の端数は切り上げ。用紙の計算式のとおり）
const nmUp = v => Math.ceil(v - 1e-9);
const nmF1 = x => x <= 20000 ? x : x <= 40000 ? nmUp(x / 2 + 10000) : x <= 80000 ? nmUp(x / 4 + 20000) : 40000;   // 計算式Ⅰ（新保険料等）
const nmF2 = x => x <= 30000 ? x : x <= 60000 ? nmUp(x / 2 + 15000) : x <= 120000 ? nmUp(x / 4 + 30000) : 60000;  // 計算式Ⅱ（23歳未満の扶養親族がいるときの新保険料等）
const nmF3 = x => x <= 25000 ? x : x <= 50000 ? nmUp(x / 2 + 12500) : x <= 100000 ? nmUp(x / 4 + 25000) : 50000; // 計算式Ⅲ（旧保険料等）
// 給与所得の金額（令和8年分の用紙の【参考】給与所得金額の計算方法）
function nmKyuyo(a) {
  if (!isNum(a)) return null;
  if (a < 741000) return 0;
  if (a < 2191000) return a - 740000;
  if (a < 2193000) return 1451000;
  if (a < 2196000) return 1453000;
  if (a < 2200000) return 1456000;
  const q = Math.floor(a / 4 / 1000) * 1000;   // ÷4（千円未満切捨て）
  if (a < 3600000) return q * 28 / 10 - 80000;
  if (a < 6600000) return q * 32 / 10 - 440000;
  if (a < 8500000) return Math.floor(a * 9 / 10) - 1100000;
  return a - 1950000;
}
// 収入と給与以外の所得から、合計所得金額の見積額（どちらも空なら null）
const nmTotal = (rev, other) => !isNum(rev) && !isNum(other) ? null : (nmKyuyo(rev) || 0) + (isNum(other) ? other : 0);
const nmSelfTotal = d => nmTotal(d.inc?.rev, d.inc?.other);
// 区分Ⅰ（本人の合計所得）：A 900万円以下・B 950万円以下・C 1,000万円以下（超えると配偶者控除等は受けられない）
const nmKubun1 = t => t == null ? null : t <= 9000000 ? 'A' : t <= 9500000 ? 'B' : t <= 10000000 ? 'C' : 'X';
// 基礎控除の額（令和8年分）
const NM_KISO = [[4890000, 1040000], [6550000, 670000], [23500000, 620000], [24000000, 480000], [24500000, 320000], [25000000, 160000]];
const nmKiso = t => t == null ? null : (NM_KISO.find(([max]) => t <= max) || [0, 0])[1];
const nmKisoRow = t => t == null ? -1 : NM_KISO.findIndex(([max]) => t <= max);
// 配偶者控除・配偶者特別控除の額（区分Ⅰ × 区分Ⅱ）。④は所得の幅ごと
const NM_SP = { A: [480000, 380000, 380000], B: [320000, 260000, 260000], C: [160000, 130000, 130000] };
const NM_SP4 = [[1000000, 360000, 240000, 120000], [1050000, 310000, 210000, 110000], [1100000, 260000, 180000, 90000], [1150000, 210000, 140000, 70000],
  [1200000, 160000, 110000, 60000], [1250000, 110000, 80000, 40000], [1300000, 60000, 40000, 20000], [1330000, 30000, 20000, 10000]];
// 配偶者の区分Ⅱ：①62万円以下で70歳以上 ②62万円以下で70歳未満 ③62万円超95万円以下 ④95万円超133万円以下
function nmSpouse2(s, y) {
  if (!s?.has || !isNum(s.income)) return null;
  const a = nmAge(s.birth, y), inc = s.income;
  if (inc <= 620000) return a != null && a >= 70 ? 1 : 2;
  if (inc <= 950000) return 3;
  if (inc <= 1330000) return 4;
  return 0;   // 対象外
}
function nmSpouseAmt(d, y) {
  const k1 = nmKubun1(nmSelfTotal(d)), k2 = nmSpouse2(d.spouse, y);
  if (!k1 || k1 === 'X' || !k2) return { k1, k2, koujo: null, toku: null };
  const col = { A: 1, B: 2, C: 3 }[k1];
  if (k2 <= 2) return { k1, k2, koujo: NM_SP[k1][k2 - 1], toku: null };
  if (k2 === 3) return { k1, k2, koujo: null, toku: NM_SP[k1][2] };
  const row = NM_SP4.find(r => d.spouse.income <= r[0]);
  return { k1, k2, koujo: null, toku: row ? row[col] : null };
}
// 特定親族特別控除の額（親族の合計所得の見積額ごと）
const NM_TK = [[850000, 630000], [900000, 610000], [950000, 510000], [1000000, 410000], [1050000, 310000], [1100000, 210000], [1150000, 110000], [1200000, 60000], [1230000, 30000]];
const nmTokuteiAmt = inc => !isNum(inc) || inc <= 620000 ? null : (NM_TK.find(([max]) => inc <= max) || [0, null])[1];
// 生命保険料控除（用紙の A〜E・①〜⑧・㋑㋺㋩）
function nmLifeCalc(d, y) {
  const L = d.life || [], sum = f => L.filter(f).reduce((a, x) => a + (isNum(x.premium) ? x.premium : 0), 0);
  const A = sum(x => x.kind === 'general' && x.sys !== 'old'), B = sum(x => x.kind === 'general' && x.sys === 'old'), C = sum(x => x.kind === 'care');
  const D = sum(x => x.kind === 'pension' && x.sys !== 'old'), E = sum(x => x.kind === 'pension' && x.sys === 'old');
  const u23 = !!nmU23(d, y);
  const c1 = nmF1(A), c2 = u23 ? nmF2(A) : null, c3 = nmF3(B), c4 = Math.min(c1 + c3, 40000), c5 = u23 ? Math.min(c2 + c3, 60000) : null;
  const i = u23 ? Math.max(c3, c5) : Math.max(c3, c4);
  const ro = nmF1(C), c6 = nmF1(D), c7 = nmF3(E), c8 = Math.min(c6 + c7, 40000), ha = Math.max(c7, c8);
  return { A, B, C, D, E, u23, c1, c2, c3, c4, c5, i, ro, c6, c7, c8, ha, total: Math.min(i + ro + ha, 120000) };
}
// 地震保険料控除：Ⓑ 地震保険料（最高5万円）＋ Ⓒ 旧長期損害保険料（1万円を超えると Ⓒ×1/2＋5,000円・最高1.5万円）、合わせて最高5万円
function nmQuakeCalc(d) {
  const q = d.quake || {}, b = isNum(q.premium) ? q.premium : 0, c = isNum(q.old) ? q.old : 0;
  const cc = c > 10000 ? Math.min(nmUp(c / 2 + 5000), 15000) : c;
  return { b, c, total: Math.min(Math.min(b, 50000) + cc, 50000) };
}
const nmSocialTotal = d => (d.social || []).reduce((a, x) => a + (isNum(x.amount) ? x.amount : 0), 0);
const nmSmallTotal = d => ['sb', 'dc', 'ideco', 'dis'].reduce((a, k) => a + (isNum(d.small?.[k]) ? d.small[k] : 0), 0);
// 所得金額調整控除が使えるか（給与の収入が850万円を超え、本人・同一生計配偶者・扶養親族が特別障害者、または23歳未満の扶養親族がいる）
function nmAdjust(d, y) {
  const rev = d.inc?.rev, deps = d.deps || [];
  const s = d.spouse || {};
  const why = { self: d.self_dis === 'special', spouse: !!s.has && s.dis === 'special' && isNum(s.income) && s.income <= nmRule(y).dep,
    depDis: deps.find(x => x.dis === 'special' && isNum(x.income) && x.income <= nmRule(y).dep) || null,
    u23: deps.find(x => { const a = nmAge(x.birth, y); return a != null && a < 23 && isNum(x.income) && x.income <= nmRule(y).dep; }) || null };
  return { over: isNum(rev) && rev > 8500000, ...why, any: why.self || why.spouse || !!why.depDis || !!why.u23 };
}
// 同居老親等（70歳以上の父母・祖父母などで、いつも同居している）。続柄の字で見分ける（違うときは担当が直す）
const nmRoshin = (x, y) => nmDepKind(x, y)?.[2] === 'rojin' && x.living !== 'apart' && /父|母|祖/.test(x.rel || '');

// ---- 用紙の中の1つの欄：書く画面は入れる欄、見るだけ・印刷は文字
const NMX = { d: null, edit: false };
function nmV(k, o = {}) {
  const v = nmGet(NMX.d, k);
  if (!NMX.edit) {
    const t = o.sel ? (o.sel[v] ?? '') : o.chk ? (v ? '✓' : '') : o.date ? (o.long ? nmWa(v) : nmWaS(v)) : o.num ? (isNum(v) ? v.toLocaleString('ja-JP') : '') : (v ?? '');
    return `<span class="nmv${o.num ? ' n' : ''}">${esc(String(t))}</span>`;
  }
  const re = o.re ? ' data-nre="1"' : '', ph = o.ph ? ` placeholder="${esc(o.ph)}"` : '', lab = ` aria-label="${esc(o.al || '')}"`;
  if (o.sel) return `<select class="nmc" data-nk="${k}"${re}${lab}>${Object.entries(o.sel).map(([a, b]) => `<option value="${a}" ${v === a ? 'selected' : ''}>${b}</option>`).join('')}</select>`;
  if (o.chk) return `<input type="checkbox" class="nmc" data-nk="${k}" data-re="1" ${v ? 'checked' : ''}${lab}>`;
  if (o.date) return `<input type="date" class="nmc" data-nk="${k}"${re} value="${esc(v || '')}"${lab}>`;
  if (o.num) return `<input class="nmc n" data-nk="${k}" data-num="1" inputmode="numeric"${re} value="${isNum(v) ? v : ''}"${ph}${lab}>`;
  return `<input class="nmc" data-nk="${k}"${re} value="${esc(v ?? '')}"${ph}${lab}>`;
}
// 住所の欄：書くときは同居・別居を選ぶ。紙では同居なら「同上」、別居なら住所
const nmLivSel = () => NMX.edit ? NM_LIV : { together: '同上', apart: '' };
// 自動で出す欄（打つたびに描き直さず、ここだけ入れ替える）
const nmCalc = (name, text) => `<span class="nmauto" data-calc="${name}">${esc(text ?? '')}</span>`;
const nmYen = v => isNum(v) ? v.toLocaleString('ja-JP') : '';
const nmBox12 = () => `<span class="mynum" title="個人番号は、印刷した紙に手で書いてください">${'<i></i>'.repeat(12)}</span>`;
// 用紙の上の帯（題・年・支払者の欄。支払者の欄は勤め先が書くので空けておく）
function nmHead(title, yr, sub) {
  return `<div class="nlhead"><div class="nlyr">${nmReiwa(yr)}分</div><h3>${title}</h3><div class="nlsub">${sub || ''}</div></div>`;
}
function nmPayer(st) {
  const s = st || {};
  return `<table class="nlx nlpay"><colgroup><col style="width:9%"><col style="width:24%"><col style="width:9%"><col style="width:22%"><col style="width:9%"><col style="width:27%"></colgroup>
  <tr><th>給与の支払者の名称</th><td class="blank">（勤め先が書きます）</td><th>あなたの氏名<br><small>（フリガナ）</small></th><td><b>${esc(s.name || '')}</b><br><small>${NMX.edit ? nmV('kana', { ph: 'フリガナ', al: 'あなたのフリガナ' }) : esc(nmGet(NMX.d, 'kana') || '')}</small></td><th>あなたの個人番号</th><td>${nmBox12()}</td></tr>
  <tr><th>給与の支払者の法人番号・所在地</th><td class="blank"></td><th>あなたの生年月日</th><td>${nmV('birth', { date: true, long: true, al: 'あなたの生年月日' })}</td><th>あなたの住所</th><td>〒${nmV('zip', { ph: '000-0000', al: '郵便番号' })} ${nmV('address', { al: 'あなたの住所' })}</td></tr></table>`;
}

// ---- 用紙1：扶養控除等（異動）申告書（来年分）
function nmSheetFuyo(st, y0) {
  const d = NMX.d, y = y0 + 1, s = d.spouse || {}, deps = (d.deps || []).map((x, i) => ({ x, i }));
  const tot = nmSelfTotal(d), spAge = nmAge(s.birth, y);
  const srcSp = s.has && isNum(s.income) && s.income <= 950000 && (tot == null || tot <= 9000000);   // 源泉控除対象配偶者
  const adult = deps.filter(({ x }) => { const a = nmAge(x.birth, y); return a == null || a >= 16; });
  const child = deps.filter(({ x }) => { const a = nmAge(x.birth, y); return a != null && a < 16; });
  const kindB = x => { const a = nmAge(x.birth, y), k = nmDepKind(x, y)?.[2];
    return { rojin: k === 'rojin', roshin: nmRoshin(x, y), tokutei: k === 'tokutei_fuyo', shinzoku: k === 'tokutei_shinzoku', over: k === 'over', a }; };
  const chk = on => `<span class="nlck">${on ? '☑' : '☐'}</span>`;
  const rowB = ({ x, i }, n) => { const k = kindB(x);
    return `<tr><td class="c">${n}</td><td class="nlkind">${chk(k.rojin)}老人（${chk(k.roshin)}同居老親等）<br>${chk(k.tokutei)}特定扶養親族<br>${chk(k.shinzoku)}特定親族</td>
    <td>${nmV(`deps.${i}.kana`, { ph: 'フリガナ', al: `親族${i + 1} フリガナ` })}<br>${nmV(`deps.${i}.name`, { ph: '氏名', al: `親族${i + 1} 氏名` })}</td>
    <td>${nmV(`deps.${i}.rel`, { ph: '例：子', al: `親族${i + 1} 続柄` })}</td><td>${nmBox12()}</td>
    <td>${nmV(`deps.${i}.birth`, { date: true, re: 1, al: `親族${i + 1} 生年月日` })}</td>
    <td class="r">${nmV(`deps.${i}.income`, { num: true, re: 1, ph: '0', al: `親族${i + 1} 所得の見積額` })}${k.over ? '<br><b class="nlwarn">所得が多く対象外</b>' : ''}</td>
    <td>${nmV(`deps.${i}.nonres`, { chk: true, al: `親族${i + 1} 非居住者` })}</td>
    <td>${nmV(`deps.${i}.living`, { sel: nmLivSel(), al: `親族${i + 1} 同居・別居` })}${x.living === 'apart' || !NMX.edit ? ` ${nmV(`deps.${i}.addr`, { ph: '別居なら住所', al: `親族${i + 1} 住所` })}` : ''}</td>
    <td>${nmV(`deps.${i}.move`, { ph: '例：3/1 出生', al: `親族${i + 1} 異動月日及び事由` })}</td>
    ${NMX.edit ? `<td class="nlop"><button class="btn sm text danger" type="button" data-a="hNmDel" data-k="deps" data-i="${i}" aria-label="親族${i + 1}を消す">${icon('x')}</button></td>` : ''}</tr>`; };
  const pad = (rows, n, cols) => rows + Array.from({ length: Math.max(0, n) }, () => `<tr class="nlempty">${'<td>&nbsp;</td>'.repeat(cols)}</tr>`).join('');
  const ed = NMX.edit ? 1 : 0;
  // C：障害者・寡婦・ひとり親・勤労学生（人数は自動）
  const depTog = (d.deps || []).filter(x => x.dis === 'special' && x.living !== 'apart' && nmDepKind(x, y)?.[2] !== 'over').length;
  const spDis = s.has && isNum(s.income) && s.income <= nmRule(y).dep ? s.dis : null;
  return `${nmHead('給与所得者の扶養控除等（異動）申告書', y, `この用紙は来年（${nmReiwa(y)}）の分です。所得の見積額は来年の見込みを書きます（今年と同じ見込みなら、同じ金額で大丈夫です）。`)}
  ${nmPayer(st)}
  <table class="nlx"><colgroup><col style="width:9%"><col style="width:22%"><col style="width:12%"><col style="width:12%"><col style="width:12%"><col style="width:9%"><col style="width:24%"></colgroup>
    <tr><th>世帯主の氏名</th><td>${nmV('hh_name', { al: '世帯主の氏名' })}</td><th>あなたとの続柄</th><td>${nmV('hh_rel', { ph: '本人', al: '世帯主との続柄' })}</td><th>配偶者の有無</th><td class="c">${nmV('spouse.has', { chk: true, al: '配偶者がいる' })} ${s.has ? '有' : '無'}</td>
    <td class="blank small">従たる給与についての扶養控除等申告書の提出：勤め先が書きます</td></tr></table>
  <div class="nlsec"><div class="nlsl">A</div><div class="nlsb"><div class="nlst">源泉控除対象配偶者 <small>（あなたの所得が900万円以下で、配偶者の所得が95万円以下）</small></div>
  <table class="nlx"><colgroup><col style="width:18%"><col style="width:13%"><col style="width:12%"><col style="width:11%"><col style="width:7%"><col style="width:24%"><col style="width:15%"></colgroup>
    <tr><th>氏名（フリガナ）</th><th>個人番号</th><th>生年月日</th><th>${nmReiwa(y)}中の所得の見積額</th><th>非居住者</th><th>住所又は居所</th><th>異動月日及び事由</th></tr>
    ${s.has ? `<tr><td>${nmV('spouse.kana', { ph: 'フリガナ', al: '配偶者 フリガナ' })}<br>${nmV('spouse.name', { ph: '氏名', al: '配偶者 氏名' })}</td><td>${nmBox12()}</td><td>${nmV('spouse.birth', { date: true, re: 1, al: '配偶者 生年月日' })}${spAge != null && spAge >= 70 ? '<br><small>老人（70歳以上）</small>' : ''}</td>
      <td class="r">${nmCalc('fuyoSp', nmYen(s.income))}${!isNum(s.income) ? `<small>${NMX.edit ? '（2枚目の用紙で配偶者の年収を入れると出ます）' : ''}</small>` : !srcSp ? '<br><small class="nlwarn">95万円を超える・またはあなたの所得が900万円を超えるので、源泉控除対象配偶者ではありません</small>' : ''}</td><td>${nmV('spouse.nonres', { chk: true, al: '配偶者 非居住者' })}</td>
      <td>${nmV('spouse.living', { sel: nmLivSel(), al: '配偶者 同居・別居' })}${s.living === 'apart' || !NMX.edit ? ` ${nmV('spouse.addr', { ph: '別居なら住所', al: '配偶者 住所' })}` : ''}</td><td>${nmV('spouse.move', { ph: '例：5/1 婚姻', al: '配偶者 異動' })}</td></tr>`
      : '<tr class="nlempty"><td colspan="7">（配偶者がいないときは空けておきます。いるときは上の「配偶者の有無」に印を付けます）</td></tr>'}
  </table></div></div>
  <div class="nlsec"><div class="nlsl">B</div><div class="nlsb"><div class="nlst">控除対象扶養親族（16歳以上）・特定親族 <small>（${nmBornBy(y, 16)}以前生。老人は${nmBornBy(y, 70)}以前生、特定扶養・特定親族は${nmBornAfter(y, 23)}〜${nmBornBy(y, 19)}生）</small></div>
  <table class="nlx"><colgroup><col style="width:3%"><col style="width:11%"><col style="width:15%"><col style="width:7%"><col style="width:12%"><col style="width:11%"><col style="width:10%"><col style="width:5%"><col style="width:${ed ? 14 : 15}%"><col style="width:${ed ? 9 : 11}%">${ed ? '<col style="width:3%">' : ''}</colgroup>
    <tr><th></th><th>区分</th><th>氏名（フリガナ）</th><th>続柄</th><th>個人番号</th><th>生年月日</th><th>所得の見積額</th><th>非居住者</th><th>住所又は居所</th><th>異動月日及び事由</th>${ed ? '<th></th>' : ''}</tr>
    ${pad(adult.map((r, n) => rowB(r, n + 1)).join(''), ed ? 0 : 4 - adult.length, 10)}
  </table>${ed ? `<button class="btn sm" type="button" data-a="hNmAdd" data-k="deps">${icon('new')}親族を足す</button><span class="hint nlhint">16歳未満の子も、ここで足して生年月日を入れると、下の「住民税に関する事項」へ移ります。</span>` : ''}</div></div>
  <div class="nlsec"><div class="nlsl">C</div><div class="nlsb"><div class="nlst">障害者、寡婦、ひとり親又は勤労学生</div>
  <table class="nlx nlc"><tr><th rowspan="2">障害者</th><th>区分</th><th>本人</th><th>同一生計配偶者</th><th>扶養親族</th><th rowspan="2">寡婦・ひとり親</th><td rowspan="2">${nmV('self_widow', { sel: NM_WID, al: '寡婦・ひとり親' })}</td><th rowspan="2">勤労学生</th><td rowspan="2" class="c">${nmV('student', { chk: true, al: '勤労学生' })}</td></tr>
    <tr><td class="small">一般／特別／同居特別</td><td>${nmV('self_dis', { sel: NM_DIS, al: 'あなたの障害者の区分' })}</td>
      <td>${s.has ? nmV('spouse.dis', { sel: { none: 'なし', general: '一般の障害者', special: '特別障害者' }, al: '配偶者の障害者の区分' }) + (spDis === 'special' && s.living !== 'apart' ? '<br><small>同居特別障害者</small>' : '') : '—'}</td>
      <td class="small">${nmCalc('fuyoDis', `一般 ${(d.deps || []).filter(x => x.dis === 'general').length}人・特別 ${(d.deps || []).filter(x => x.dis === 'special' && x.living === 'apart').length}人・同居特別 ${depTog}人`)}</td></tr>
  </table>
  ${ed && (d.deps || []).length ? `<div class="nldis">${(d.deps || []).map((x, i) => `<label>${esc(x.name || `親族${i + 1}`)}：${nmV(`deps.${i}.dis`, { sel: NM_DIS, al: `親族${i + 1} 障害` })}</label>`).join('')}</div>` : ''}</div></div>
  <div class="nlsec"><div class="nlsl">D</div><div class="nlsb"><div class="nlst">他の所得者が控除を受ける扶養親族等 <small>（あるときだけ、印刷した紙に手で書きます）</small></div>
  <table class="nlx"><tr><th>氏名</th><th>あなたとの続柄</th><th>生年月日</th><th>住所又は居所</th><th>控除を受ける他の所得者の氏名・続柄・住所</th><th>異動月日及び事由</th></tr><tr class="nlempty">${'<td>&nbsp;</td>'.repeat(6)}</tr></table></div></div>
  <div class="nlsec"><div class="nlsl nlsl2">住民税</div><div class="nlsb"><div class="nlst">住民税に関する事項：16歳未満の扶養親族 <small>（${nmBornAfter(y, 16)}以後生）</small></div>
  <table class="nlx"><colgroup><col style="width:3%"><col style="width:18%"><col style="width:8%"><col style="width:13%"><col style="width:12%"><col style="width:22%"><col style="width:10%"><col style="width:${ed ? 11 : 14}%">${ed ? '<col style="width:3%">' : ''}</colgroup>
    <tr><th></th><th>氏名（フリガナ）</th><th>続柄</th><th>個人番号</th><th>生年月日</th><th>住所又は居所</th><th>控除対象外国外扶養親族</th><th>所得の見積額</th>${ed ? '<th></th>' : ''}</tr>
    ${pad(child.map(({ x, i }, n) => `<tr><td class="c">${n + 1}</td><td>${nmV(`deps.${i}.kana`, { ph: 'フリガナ', al: `親族${i + 1} フリガナ` })}<br>${nmV(`deps.${i}.name`, { ph: '氏名', al: `親族${i + 1} 氏名` })}</td>
      <td>${nmV(`deps.${i}.rel`, { ph: '子', al: `親族${i + 1} 続柄` })}</td><td>${nmBox12()}</td><td>${nmV(`deps.${i}.birth`, { date: true, re: 1, al: `親族${i + 1} 生年月日` })}</td>
      <td>${nmV(`deps.${i}.living`, { sel: nmLivSel(), al: `親族${i + 1} 同居・別居` })}${x.living === 'apart' || !NMX.edit ? ` ${nmV(`deps.${i}.addr`, { ph: '別居なら住所', al: `親族${i + 1} 住所` })}` : ''}</td>
      <td class="c">${nmV(`deps.${i}.nonres`, { chk: true, al: `親族${i + 1} 国外` })}</td><td class="r">${nmV(`deps.${i}.income`, { num: true, re: 1, ph: '0', al: `親族${i + 1} 所得の見積額` })}</td>
      ${ed ? `<td class="nlop"><button class="btn sm text danger" type="button" data-a="hNmDel" data-k="deps" data-i="${i}" aria-label="親族${i + 1}を消す">${icon('x')}</button></td>` : ''}</tr>`).join(''), ed ? 0 : 2 - child.length, 8)}
  </table>
  <div class="nlst nlst2">退職手当等を有する配偶者・扶養親族 <small>（あるときだけ、印刷した紙に手で書きます）</small></div>
  <table class="nlx"><tr><th>氏名</th><th>あなたとの続柄</th><th>生年月日</th><th>住所又は居所</th><th>退職所得を除いた所得の見積額</th><th>障害者区分</th><th>寡婦・ひとり親</th></tr><tr class="nlempty">${'<td>&nbsp;</td>'.repeat(7)}</tr></table></div></div>`;
}

// ---- 用紙2：基礎控除・配偶者控除等・特定親族特別控除・所得金額調整控除（今年分）
function nmSheetKiso(st, y) {
  const d = NMX.d, s = d.spouse || {}, tot = nmSelfTotal(d), sp = nmSpouseAmt(d, y), k1 = nmKubun1(tot), kr = nmKisoRow(tot);
  const tk = (d.deps || []).map((x, i) => ({ x, i })).filter(({ x }) => nmDepKind(x, y)?.[2] === 'tokutei_shinzoku');
  const adj = nmAdjust(d, y);
  const mark = on => on ? '<b class="nlon">○</b>' : '';
  const kisoRows = [['489万円以下', '1,040,000円'], ['489万円超 655万円以下', '670,000円'], ['655万円超 2,350万円以下', '620,000円'], ['2,350万円超 2,400万円以下', '480,000円'], ['2,400万円超 2,450万円以下', '320,000円'], ['2,450万円超 2,500万円以下', '160,000円']];
  const sp4 = ['95万円超100万円以下', '100万円超105万円以下', '105万円超110万円以下', '110万円超115万円以下', '115万円超120万円以下', '120万円超125万円以下', '125万円超130万円以下', '130万円超133万円以下'];
  const sp4i = sp.k2 === 4 ? NM_SP4.findIndex(r => s.income <= r[0]) : -1;
  const ed = NMX.edit ? 1 : 0;
  return `${nmHead('給与所得者の基礎控除申告書 兼 配偶者控除等申告書 兼 特定親族特別控除申告書 兼 所得金額調整控除申告書', y, '控除の額と区分は、入れた金額から自動で出します（用紙の計算と同じ）。')}
  ${nmPayer(st)}
  <div class="nlcols"><div>
  <div class="nlsec"><div class="nlsl nlsl2">基礎控除</div><div class="nlsb"><div class="nlst">あなたの本年中の合計所得金額の見積額の計算</div>
  <table class="nlx"><tr><th>所得の種類</th><th>収入金額</th><th>所得金額</th></tr>
    <tr><th>(1) 給与所得</th><td class="r">${nmV('inc.rev', { num: true, re: 1, ph: '年収', al: 'あなたの給与の収入金額' })}</td><td class="r">${nmCalc('selfKyuyo', nmYen(nmKyuyo(d.inc?.rev)))}</td></tr>
    <tr><th>(2) 給与所得以外の所得の合計額</th><td class="blank"></td><td class="r">${nmV('inc.other', { num: true, re: 1, ph: 'ないときは空', al: 'あなたの給与所得以外の所得' })}</td></tr>
    <tr><th>あなたの本年中の合計所得金額の見積額（(1)＋(2)）</th><td class="blank"></td><td class="r"><b>${nmCalc('selfTotal', nmYen(tot))}</b></td></tr></table>
  <table class="nlx nlkiso"><colgroup><col style="width:56%"><col style="width:14%"><col style="width:30%"></colgroup><tr><th>判定（合計所得金額の見積額）</th><th>区分Ⅰ</th><th>基礎控除の額</th></tr>
    ${kisoRows.map(([a, b], i) => `<tr class="${kr === i ? 'on' : ''}"><td>${mark(kr === i)}${a}</td><td></td><td class="r">${b}</td></tr>`).join('')}
    <tr><th>基礎控除の額</th><td class="c"><b>${nmCalc('kubun1', k1 && k1 !== 'X' ? k1 : '')}</b></td><td class="r"><b>${nmCalc('kiso', tot == null ? '' : nmYen(nmKiso(tot)) + '円')}</b></td></tr></table>
  <p class="nlnote">区分Ⅰ：900万円以下＝A・950万円以下＝B・1,000万円以下＝C（配偶者控除等の表で使います）。給与の収入は、今年1年の見込み（源泉徴収票の「支払金額」にあたる額）を入れます。</p></div></div>
  <div class="nlsec"><div class="nlsl nlsl2">所得金額調整控除</div><div class="nlsb"><div class="nlst">給与の収入金額が850万円を超えるときだけ <small>（${adj.over ? '<b>あなたは対象になりえます</b>' : '850万円以下なら書かなくて大丈夫です'}）</small></div>
  <table class="nlx"><tr><th>要件</th><td>${mark(adj.over && adj.self)}あなた自身が特別障害者 ${mark(adj.over && adj.spouse)}同一生計配偶者が特別障害者 ${mark(adj.over && !!adj.depDis)}扶養親族が特別障害者 ${mark(adj.over && !!adj.u23)}扶養親族が年齢23歳未満（${nmBornAfter(y, 23)}以後生）</td></tr>
    <tr><th>扶養親族</th><td>${adj.over && (adj.u23 || adj.depDis) ? esc(`${(adj.u23 || adj.depDis).name || ''}（${(adj.u23 || adj.depDis).rel || ''}・${nmWa((adj.u23 || adj.depDis).birth)}生）`) : ''}</td></tr></table></div></div>
  </div><div>
  <div class="nlsec"><div class="nlsl nlsl2">配偶者控除等</div><div class="nlsb"><div class="nlst">配偶者の氏名など ${ed ? `<label class="nlinl">${nmV('spouse.has', { chk: true, al: '配偶者がいる' })}配偶者がいる</label>` : ''}</div>
  ${s.has ? `<table class="nlx"><tr><th>氏名（フリガナ）</th><td>${nmV('spouse.kana', { ph: 'フリガナ', al: '配偶者 フリガナ' })} ${nmV('spouse.name', { ph: '氏名', al: '配偶者 氏名' })}</td><th>個人番号</th><td>${nmBox12()}</td></tr>
    <tr><th>生年月日</th><td>${nmV('spouse.birth', { date: true, re: 1, long: true, al: '配偶者 生年月日' })}</td><th>非居住者</th><td>${nmV('spouse.nonres', { chk: true, al: '配偶者 非居住者' })}</td></tr>
    <tr><th>住所又は居所</th><td colspan="3">${nmV('spouse.living', { sel: nmLivSel(), al: '配偶者 同居・別居' })} ${s.living === 'apart' || !NMX.edit ? nmV('spouse.addr', { ph: '別居なら住所', al: '配偶者 住所' }) : ''}</td></tr></table>
  <div class="nlst">配偶者の本年中の合計所得金額の見積額の計算</div>
  <table class="nlx"><tr><th>所得の種類</th><th>収入金額</th><th>所得金額</th></tr>
    <tr><th>(1) 給与所得</th><td class="r">${nmV('spouse.rev', { num: true, re: 1, ph: '年収', al: '配偶者の給与の収入金額' })}</td><td class="r">${nmCalc('spKyuyo', nmYen(nmKyuyo(s.rev)))}</td></tr>
    <tr><th>(2) 給与所得以外の所得の合計額</th><td class="blank"></td><td class="r">${nmV('spouse.other', { num: true, re: 1, ph: 'ないときは空', al: '配偶者の給与所得以外の所得' })}</td></tr>
    <tr><th>配偶者の合計所得金額の見積額</th><td class="blank"></td><td class="r"><b>${nmCalc('spTotal', nmYen(s.income))}</b></td></tr></table>
  <table class="nlx nlsp"><colgroup><col style="width:40%"><col style="width:12%"><col style="width:16%"><col style="width:16%"><col style="width:16%"></colgroup><tr><th>判定</th><th>区分Ⅱ</th><th>区分Ⅰ A</th><th>B</th><th>C</th></tr>
    ${[['62万円以下で年齢70歳以上（' + nmBornBy(y, 70) + '以前生）', 1], ['62万円以下で年齢70歳未満', 2], ['62万円超95万円以下', 3]].map(([t, k]) => `<tr class="${sp.k2 === k ? 'on' : ''}"><td>${mark(sp.k2 === k)}${t}</td><td class="c">${'①②③'[k - 1]}</td>${['A', 'B', 'C'].map(c => `<td class="r ${sp.k2 === k && sp.k1 === c ? 'hit' : ''}">${(NM_SP[c][k - 1] / 10000)}万円</td>`).join('')}</tr>`).join('')}
    ${sp4.map((t, j) => `<tr class="${sp4i === j ? 'on' : ''}"><td>${mark(sp4i === j)}${j === 0 ? '④ ' : ''}${t}</td><td class="c">${j === 0 ? '④' : ''}</td>${[1, 2, 3].map(c => `<td class="r ${sp4i === j && 'ABC'[c - 1] === sp.k1 ? 'hit' : ''}">${NM_SP4[j][c] / 10000}万円</td>`).join('')}</tr>`).join('')}
    <tr><th>配偶者控除の額</th><td colspan="4" class="r"><b>${nmCalc('spKoujo', sp.koujo != null ? nmYen(sp.koujo) + '円' : '')}</b></td></tr>
    <tr><th>配偶者特別控除の額</th><td colspan="4" class="r"><b>${nmCalc('spToku', sp.toku != null ? nmYen(sp.toku) + '円' : '')}</b></td></tr></table>
  ${sp.k2 === 0 ? '<p class="nlnote nlwarn">配偶者の所得が133万円を超えるので、配偶者控除・配偶者特別控除は受けられません。</p>' : k1 === 'X' ? '<p class="nlnote nlwarn">あなたの所得が1,000万円を超えるので、配偶者控除・配偶者特別控除は受けられません。</p>' : !k1 ? '<p class="nlnote">あなたの給与の収入を入れると、区分Ⅰと控除の額が出ます。</p>' : ''}`
    : '<p class="nlnote">配偶者がいないときは書きません。</p>'}</div></div>
  <div class="nlsec"><div class="nlsl nlsl2">特定親族特別控除</div><div class="nlsb"><div class="nlst">特定親族（${nmBornAfter(y, 23)}〜${nmBornBy(y, 19)}生で、所得が62万円超123万円以下）</div>
  <table class="nlx"><tr><th></th><th>氏名</th><th>続柄</th><th>個人番号</th><th>生年月日</th><th>住所又は居所</th><th>非居住者</th><th>所得の見積額</th><th>控除額</th></tr>
    ${tk.map(({ x, i }, n) => `<tr><td class="c">${n + 1}</td><td>${esc(x.name || '')}<br><small>${esc(x.kana || '')}</small></td><td>${esc(x.rel || '')}</td><td>${nmBox12()}</td><td>${esc(nmWaS(x.birth))}</td><td>${x.living === 'apart' ? esc(x.addr || '別居') : '同上'}</td><td class="c">${x.nonres ? '✓' : ''}</td><td class="r">${nmYen(x.income)}</td><td class="r"><b>${nmYen(nmTokuteiAmt(x.income))}</b></td></tr>`).join('')}
    ${tk.length ? '' : `<tr class="nlempty"><td colspan="9">${ed ? '（扶養控除等申告書の B に入れた親族のうち、当てはまる人が自動でここに出ます）' : '&nbsp;'}</td></tr>`}</table>
  <p class="nlnote">控除額：85万円以下 63万円・90万円以下 61万円・95万円以下 51万円・100万円以下 41万円・105万円以下 31万円・110万円以下 21万円・115万円以下 11万円・120万円以下 6万円・123万円以下 3万円</p></div></div>
  </div></div>`;
}

// ---- 用紙3：保険料控除申告書（今年分）
function nmSheetHoken(st, y) {
  const d = NMX.d, c = nmLifeCalc(d, y), q = nmQuakeCalc(d), u = nmU23(d, y), ed = NMX.edit ? 1 : 0;
  const lifeRows = kind => (d.life || []).map((x, i) => ({ x, i })).filter(({ x }) => x.kind === kind);
  const lr = ({ x, i }) => `<tr><td>${nmV(`life.${i}.company`, { ph: '会社名', al: `保険${i + 1} 会社名` })}</td><td>${nmV(`life.${i}.type`, { ph: '例：終身', al: `保険${i + 1} 種類` })}</td><td>${nmV(`life.${i}.term`, { ph: '例：終身', al: `保険${i + 1} 期間` })}</td>
    <td>${nmV(`life.${i}.holder`, { ph: '契約者', al: `保険${i + 1} 契約者` })}</td><td>${nmV(`life.${i}.payee`, { ph: '受取人・続柄', al: `保険${i + 1} 受取人` })}</td>
    <td class="c">${x.kind === 'care' ? '新' : nmV(`life.${i}.sys`, { sel: { new: '新', old: '旧' }, re: 1, al: `保険${i + 1} 新旧` })}${x.kind === 'pension' ? `<br><small>支払開始日</small> ${nmV(`life.${i}.start`, { date: true, al: `保険${i + 1} 支払開始日` })}` : ''}</td>
    <td class="r">${nmV(`life.${i}.premium`, { num: true, re: 1, al: `保険${i + 1} 支払った額` })}</td>
    ${ed ? `<td class="nlop"><button class="btn sm text danger" type="button" data-a="hNmDel" data-k="life" data-i="${i}" aria-label="保険${i + 1}を消す">${icon('x')}</button></td>` : ''}</tr>`;
  const lhead = `<tr><th>保険会社等の名称</th><th>保険等の種類</th><th>保険期間又は年金支払期間</th><th>契約者の氏名</th><th>受取人の氏名・続柄</th><th>新・旧の区分</th><th>本年中に支払った額</th>${ed ? '<th></th>' : ''}</tr>`;
  const cols = `<colgroup><col style="width:18%"><col style="width:12%"><col style="width:12%"><col style="width:13%"><col style="width:15%"><col style="width:${ed ? 12 : 14}%"><col style="width:${ed ? 14 : 16}%">${ed ? '<col style="width:4%">' : ''}</colgroup>`;
  const add = kind => ed ? `<button class="btn sm" type="button" data-a="hNmAdd" data-k="life" data-kind="${kind}">${icon('new')}足す</button>` : '';
  const pad = (rows, n, k) => rows.length ? rows.map(lr).join('') : `<tr class="nlempty">${'<td>&nbsp;</td>'.repeat(7 + ed)}</tr>`;
  const f = v => nmYen(v);
  return `${nmHead('給与所得者の保険料控除申告書', y, '証明書（はがき）を見て入れます。控除の額は用紙の計算式どおりに自動で出します。証明書の原本は、印刷した用紙と一緒に出します。')}
  ${nmPayer(st)}
  <div class="nlcols nlcols2"><div>
  <div class="nlsec"><div class="nlsl nlsl2">生命保険料控除</div><div class="nlsb">
  <div class="nlst">一般の生命保険料 ${add('general')}</div><table class="nlx">${cols}${lhead}${pad(lifeRows('general'))}</table>
  <table class="nlx nlcalc"><tr><th>A 新保険料等の合計</th><td class="r">${nmCalc('A', f(c.A))}</td><th>B 旧保険料等の合計</th><td class="r">${nmCalc('B', f(c.B))}</td><th>年齢23歳未満の扶養親族</th><td class="c">${nmCalc('u23', c.u23 ? '有' : '無')}</td></tr>
    <tr><th>① A→計算式Ⅰ（最高4万円）</th><td class="r">${nmCalc('c1', f(c.c1))}</td><th>② A→計算式Ⅱ（最高6万円）</th><td class="r">${nmCalc('c2', c.u23 ? f(c.c2) : '')}</td><th>③ B→計算式Ⅲ（最高5万円）</th><td class="r">${nmCalc('c3', f(c.c3))}</td></tr>
    <tr><th>④ ①＋③（最高4万円）</th><td class="r">${nmCalc('c4', f(c.c4))}</td><th>⑤ ②＋③（最高6万円）</th><td class="r">${nmCalc('c5', c.u23 ? f(c.c5) : '')}</td><th>㋑ ③と④の大きい方（23歳未満がいれば⑤）</th><td class="r"><b>${nmCalc('i', f(c.i))}</b></td></tr></table>
  ${c.u23 || u ? `<table class="nlx"><tr><th>☆ 年齢23歳未満の扶養親族（${nmBornAfter(y, 23)}以後生）</th><td>${u ? esc(`${u.name || ''}（${u.kana || ''}）・${u.rel || ''}・${nmWa(u.birth)}生・${u.living === 'apart' ? (u.addr || '別居') : '同居'}・所得の見積額 ${nmYen(u.income) || 0}円`) : ''}</td><th>個人番号</th><td>${nmBox12()}</td></tr></table>` : ''}
  <div class="nlst">介護医療保険料 ${add('care')}</div><table class="nlx">${cols}${lhead}${pad(lifeRows('care'))}</table>
  <table class="nlx nlcalc"><tr><th>C 合計</th><td class="r">${nmCalc('C', f(c.C))}</td><th>㋺ C→計算式Ⅰ（最高4万円）</th><td class="r"><b>${nmCalc('ro', f(c.ro))}</b></td></tr></table>
  <div class="nlst">個人年金保険料 ${add('pension')}</div><table class="nlx">${cols}${lhead}${pad(lifeRows('pension'))}</table>
  <table class="nlx nlcalc"><tr><th>D 新の合計</th><td class="r">${nmCalc('D', f(c.D))}</td><th>E 旧の合計</th><td class="r">${nmCalc('E', f(c.E))}</td><th>⑥ D→Ⅰ</th><td class="r">${nmCalc('c6', f(c.c6))}</td></tr>
    <tr><th>⑦ E→Ⅲ（最高5万円）</th><td class="r">${nmCalc('c7', f(c.c7))}</td><th>⑧ ⑥＋⑦（最高4万円）</th><td class="r">${nmCalc('c8', f(c.c8))}</td><th>㋩ ⑦と⑧の大きい方</th><td class="r"><b>${nmCalc('ha', f(c.ha))}</b></td></tr>
    <tr class="nltot"><th colspan="4">生命保険料控除額 計（㋑＋㋺＋㋩）（最高12万円）</th><td colspan="2" class="r"><b>${nmCalc('lifeTotal', f(c.total))}円</b></td></tr></table>
  </div></div>
  </div><div>
  <div class="nlsec"><div class="nlsl nlsl2">地震保険料控除</div><div class="nlsb">
  <table class="nlx"><tr><th>保険会社等の名称</th><td>${nmV('quake.company', { al: '地震保険の会社名' })}</td><th>保険等の種類（目的）</th><td>${nmV('quake.type', { ph: '例：火災（家屋）', al: '地震保険の種類' })}</td></tr>
    <tr><th>保険期間</th><td>${nmV('quake.term', { ph: '例：5年', al: '地震保険の期間' })}</td><th>契約者の氏名</th><td>${nmV('quake.holder', { al: '地震保険の契約者' })}</td></tr>
    <tr><th>Ⓑ 地震保険料（本年中に支払った額）</th><td class="r">${nmV('quake.premium', { num: true, re: 1, al: '地震保険料' })}</td><th>Ⓒ 旧長期損害保険料</th><td class="r">${nmV('quake.old', { num: true, re: 1, al: '旧長期損害保険料' })}</td></tr>
    <tr class="nltot"><th colspan="3">地震保険料控除額（Ⓑ 最高5万円 ＋ Ⓒ 1万円を超えると Ⓒ×1/2＋5,000円・最高1.5万円）（合わせて最高5万円）</th><td class="r"><b>${nmCalc('quake', f(q.total))}円</b></td></tr></table></div></div>
  <div class="nlsec"><div class="nlsl nlsl2">社会保険料控除</div><div class="nlsb"><div class="nlst">自分で払った分だけ（給料から引かれた分は書きません） ${ed ? `<button class="btn sm" type="button" data-a="hNmAdd" data-k="social">${icon('new')}足す</button>` : ''}</div>
  <table class="nlx"><tr><th>社会保険の種類</th><th>保険料支払先の名称</th><th>負担することになっている人（氏名・続柄）</th><th>本年中に支払った額</th>${ed ? '<th></th>' : ''}</tr>
    ${(d.social || []).map((x, i) => `<tr><td>${nmV(`social.${i}.kind`, { sel: NM_SOC, al: `社会保険料${i + 1} 種類` })}</td><td>${nmV(`social.${i}.to`, { ph: '例：日本年金機構', al: `社会保険料${i + 1} 支払先` })}</td><td>${nmV(`social.${i}.payee`, { ph: '例：本人・子', al: `社会保険料${i + 1} だれの分か` })}</td><td class="r">${nmV(`social.${i}.amount`, { num: true, re: 1, al: `社会保険料${i + 1} 支払った額` })}</td>${ed ? `<td class="nlop"><button class="btn sm text danger" type="button" data-a="hNmDel" data-k="social" data-i="${i}" aria-label="社会保険料${i + 1}を消す">${icon('x')}</button></td>` : ''}</tr>`).join('') || `<tr class="nlempty">${'<td>&nbsp;</td>'.repeat(4 + ed)}</tr>`}
    <tr class="nltot"><th colspan="3">合計（控除額）</th><td class="r"><b>${nmCalc('social', f(nmSocialTotal(d)))}円</b></td>${ed ? '<td></td>' : ''}</tr></table></div></div>
  <div class="nlsec"><div class="nlsl nlsl2">小規模企業共済等掛金控除</div><div class="nlsb">
  <table class="nlx"><tr><th>独立行政法人中小企業基盤整備機構の共済契約の掛金</th><td class="r">${nmV('small.sb', { num: true, re: 1, al: '小規模企業共済' })}</td></tr>
    <tr><th>確定拠出年金法に規定する企業型年金加入者掛金</th><td class="r">${nmV('small.dc', { num: true, re: 1, al: '企業型の確定拠出年金' })}</td></tr>
    <tr><th>確定拠出年金法に規定する個人型年金加入者掛金（iDeCo）</th><td class="r">${nmV('small.ideco', { num: true, re: 1, al: 'iDeCo' })}</td></tr>
    <tr><th>心身障害者扶養共済制度に関する契約の掛金</th><td class="r">${nmV('small.dis', { num: true, re: 1, al: '心身障害者扶養共済' })}</td></tr>
    <tr class="nltot"><th>合計（控除額）</th><td class="r"><b>${nmCalc('small', f(nmSmallTotal(d)))}円</b></td></tr></table>
  <p class="nlnote">給料から引かれた掛金は書きません。</p></div></div>
  </div></div>`;
}
const NM_SHEET_FN = { fuyo: nmSheetFuyo, kiso: nmSheetKiso, hoken: nmSheetHoken };
// 1枚の用紙（edit：書く画面なら true）。st は申告する職員
function nmSheet(kind, data, y, st, edit) {
  const keep = { ...NMX }; NMX.d = data; NMX.edit = !!edit;
  try { return `<div class="nmland nl-${kind}">${NM_SHEET_FN[kind](st, y)}</div>`; } finally { Object.assign(NMX, keep); }
}
// その人が出す用紙（保険料控除申告書は、保険・社会保険料・共済のどれかがあるときだけ）
const nmNeedHoken = d => (d.life || []).length || (d.social || []).length || isNum(d.quake?.premium) && d.quake.premium > 0 || isNum(d.quake?.old) && d.quake.old > 0 || nmSmallTotal(d) > 0;
const nmKinds = d => ['fuyo', 'kiso', ...(nmNeedHoken(d) ? ['hoken'] : [])];
// 印刷（A4横で1枚ずつ。個人番号の欄は空けてある）
const nmPrintDocs = (data, y, st) => nmKinds(data).map(k => `<div class="printdoc nmland-doc pmain">${nmSheet(k, data, y, st, false)}</div>`);
function nmPrintAll(data, y, st) { printA4(nmPrintDocs(data, y, st)); }
// パソコンの用紙の切り替え（3つ）と、紙の外の欄（住宅ローン・前の勤め先・担当への連絡）
function nmSheetsHtml(data, y, st, edit) {
  const kinds = edit ? NM_SHEETS.map(x => x[0]) : nmKinds(data);
  if (!kinds.includes(NMS.sheet)) NMS.sheet = kinds[0];
  const yr = k => k === 'fuyo' ? y + 1 : y;
  return `<div class="nmtabs" role="tablist">${NM_SHEETS.filter(([k]) => kinds.includes(k)).map(([k, t]) => `<button type="button" role="tab" aria-selected="${NMS.sheet === k}" class="${NMS.sheet === k ? 'on' : ''}" data-a="hNmSheet" data-k="${k}"><small>${nmReiwa(yr(k))}分</small>${t}</button>`).join('')}
    <span class="sp"></span><button class="btn sm" type="button" data-a="hNmPrint">${icon('print')}用紙を印刷（A4横 ${nmKinds(data).length}枚）</button></div>
    <div class="nmA4 nmA4land"><section class="nmlandp">${nmSheet(NMS.sheet, data, y, st, edit)}</section></div>`;
}
// 自動の欄だけ入れ替える（打つたびに全部を描き直すと、入れている欄から外れるため）
function nmRecalc() {
  if (!NM.draft || !document.querySelector('.nmauto')) return;
  const y = nmPeriod()?.year; if (!y) return;
  const box = document.createElement('div'); box.innerHTML = nmSheet(NMS.sheet, NM.draft, y, P(S.me.id), false);
  const want = new Map([...box.querySelectorAll('.nmauto')].map(e => [e.dataset.calc, e.textContent]));
  document.querySelectorAll('.nmlandp .nmauto').forEach(e => { if (want.has(e.dataset.calc) && e.textContent !== want.get(e.dataset.calc)) e.textContent = want.get(e.dataset.calc); });
}
// 配偶者の収入を入れたら、所得の見積額を計算して入れる（配偶者控除の判定・扶養控除等申告書の A に使う）
function nmSyncSpouse(D) { const s = D?.spouse; if (!s) return; if (isNum(s.rev) || isNum(s.other)) s.income = nmTotal(s.rev, s.other); }
document.addEventListener('input', e => {
  const k = e.target.dataset?.nk; if (!k || !NM.draft) return;
  if (/^spouse\.(rev|other)$/.test(k)) nmSyncSpouse(NM.draft);
  requestAnimationFrame(nmRecalc);
});
// 区分が変わる欄（生年月日・所得・新旧など）は、入れ終わったら描き直す。次に入れる欄に戻す
document.addEventListener('change', e => {
  const t = e.target; if (!t.dataset?.nre || !NM.draft) return;
  if (t.tagName === 'SELECT') nmSet(NM.draft, t.dataset.nk, t.value);
  setTimeout(() => { const k = document.activeElement?.dataset?.nk; render(); if (k) document.querySelector(`[data-nk="${k}"]`)?.focus(); }, 0);
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-a=hNmSheet],[data-a=hNmPrint]'); if (!t) return;
  if (t.dataset.a === 'hNmSheet') { NMS.sheet = t.dataset.k; render(); return; }
  const v = t.closest('[data-nmprint]');
  if (v) { const d = (S.nmD || []).find(x => x.id === +v.dataset.nmprint); if (d) nmPrintAll(d.data, d.year, P(d.staff_id)); return; }
  if (NM.draft) nmPrintAll(NM.draft, nmPeriod().year, P(S.me.id));
});
// パソコンとスマホの境目をまたいだら描き直す（パソコンは用紙の形、スマホは今までの形）
matchMedia('(min-width:761px)').addEventListener?.('change', () => { if (S.view === 'nenmatsu' || S.view === 'nmAdmin') render(); });
start();

// ---- 表の形の欄（明細など）の操作（12/6）
function rowsRead(k) {
  const t = formState().t; const fd = fieldOf(t, k); if (!fd) return null;
  const h = $(`#fd_${k}`); const o = rowsParse(fd, h?.value);
  return { fd, o, h };
}
function rowsWrite(x, redraw) {
  const { fd, o, h } = x;
  if (h) h.value = rowsFilled(fd, o).length ? JSON.stringify(o) : '';
  if (fd.total) {
    const a = $('#nfAmount'), tot = rowsTotal({ ...o, rows: rowsFilled(fd, o) });
    if (a) { const on = rowsFilled(fd, o).some(r => numOf(r.price) > 0); a.readOnly = on; if (on) a.value = tot.inc; }
  }
  if (redraw) { const box = $(`#re_${fd.k}`); if (box) box.innerHTML = rowsEditor(fd, o); }
  else if (fd.total) {   // 打っている途中は、金額と合計だけ書きかえる（入れている欄から外れないように）
    const box = $(`#re_${fd.k}`);
    box?.querySelectorAll('.rrow').forEach((tr, i) => { const c = tr.querySelector('.ramt b'); if (c && o.rows[i]) c.textContent = yen(lineAmt(o.rows[i], o.mode).inc); });
    const tot = rowsTotal({ ...o, rows: rowsFilled(fd, o) }); const sm = box?.querySelector('.rowsum');
    if (sm) sm.innerHTML = `合計（税込）<b class="num">${yen(tot.inc)}</b><span class="sub">税抜 ${yen(tot.ex)}・消費税 ${yen(tot.tax)}</span>`;
  }
  updateForm(false);
}
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset || !el.dataset.rf || !$('#nf')) return;
  const x = rowsRead(el.dataset.rf); if (!x) return;
  const r = x.o.rows[+el.dataset.ri]; if (!r) return; r[el.dataset.rc] = el.value; rowsWrite(x, false);
});
document.addEventListener('change', e => {
  const el = e.target; if (!$('#nf') || !el.dataset) return;
  if (el.dataset.rmode) { const x = rowsRead(el.dataset.rmode); if (!x) return; x.o.mode = el.value === 'ex' ? 'ex' : 'in'; rowsWrite(x, true); }
  else if (el.dataset.rnet) { const x = rowsRead(el.dataset.rnet); if (!x) return; if (el.checked) x.o.net = true; else delete x.o.net; rowsWrite(x, true); }
  else if (el.dataset.rf && el.tagName === 'SELECT') { const x = rowsRead(el.dataset.rf); if (!x) return; const r = x.o.rows[+el.dataset.ri]; if (r) { r[el.dataset.rc] = el.value; rowsWrite(x, true); } }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rowadd],[data-rowdel],[data-quick]'); if (!b || !$('#nf')) return;
  if (b.dataset.quick) { const el = $(`#fd_${b.dataset.quick}`); if (el) { el.value = b.dataset.v; updateForm(false); } return; }
  const k = b.dataset.rowadd || b.dataset.rowdel; const x = rowsRead(k); if (!x) return;
  if (b.dataset.rowadd) x.o.rows.push(b.dataset.rowcopy && x.o.rows.length ? { ...ROWS_BLANK(x.fd), ...x.o.rows[x.o.rows.length - 1] } : ROWS_BLANK(x.fd));   // 12/12 あがさん：上の行をコピーして足す
  else if (x.o.rows.length > 1) x.o.rows.splice(+b.dataset.ri, 1);
  rowsWrite(x, true);
  if (b.dataset.rowadd) setTimeout(() => $(`#re_${k} .rrow:last-child input`)?.focus(), 0);
});
})();
