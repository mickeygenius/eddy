'use strict';

const STORAGE_KEY = 'countdown.data.v1';
const SAVED_KEY = 'countdown.savedAt';
const CLOUD_KEY = 'countdown.cloudUrl';
const AUTO_BAK_KEY = 'countdown.autoBakDay';
const DATA_FILE = '岁月静好数据.json';
const fileState = { dir: null, handle: null, ok: false };
const COLORS = ['#2563eb', '#3b82f6', '#6366f1', '#60a5fa', '#0ea5e9', '#06b6d4', '#14b8a6', '#10b981', '#22c55e', '#84cc16', '#a3e635', '#eab308', '#facc15', '#fbbf24', '#f59e0b', '#f97316', '#ef4444', '#f43f5e', '#ec4899', '#f472b6', '#d946ef', '#a855f7', '#8b5cf6', '#c084fc'];
const CATEGORIES = [
  { name: '工作', icon: '💻' },
  { name: '生活', icon: '🌳' },
  { name: '学习', icon: '📖' },
  { name: '财富', icon: '💰' },
  { name: '其他', icon: '❤️' }
];
const ICON_PRESETS = ['🎉', '❤️', '✈️', '🎂', '⭐', '🏆', '📚', '💼', '🌱', '🏠'];
const PIN_SVG = '<svg class="pin" viewBox="0 0 24 24" fill="#fff"><path d="M16 9V4h1c.55 0 1-.45 1-1s-.45-1-1-1H7c-.55 0-1 .45-1 1s.45 1 1 1h1v5c0 1.66-1.34 3-3 3v2h5.97v7l1 1 1-1v-7H18v-2c-1.66 0-3-1.34-3-3z"/></svg>';

let tab = 'future';
let viewMode = 'list';
try { viewMode = localStorage.getItem('countdown.view') === 'grid' ? 'grid' : 'list'; } catch (err) {}

let data = load();

function uid() {
  return (crypto.randomUUID ? crypto.randomUUID() : 'e' + Date.now() + Math.random().toString(16).slice(2));
}

function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function parseISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function startOfToday() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

function daysBetween(a, b) {
  return Math.round((b - a) / 86400000);
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function normalize(d) {
  const out = { events: [], quotes: [] };
  if (d && Array.isArray(d.events)) {
    out.events = d.events
      .filter((e) => e && e.id && e.title && e.targetDate)
      .map((e) => Object.assign({ category: '其他' }, e));
  }
  if (d && Array.isArray(d.quotes)) {
    out.quotes = d.quotes.filter((q) => typeof q === 'string');
  }
  return out;
}

function seed() {
  const today = toISO(new Date());
  const plus = (n) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return toISO(d);
  };
  return normalize({
    events: [
      {
        id: uid(),
        title: '示例 · 100 天挑战',
        targetDate: plus(100),
        startDate: today,
        note: '这是一个示例事件，可以进入详情编辑或删除',
        private: false,
        pin: false,
        category: '学习',
        color: '#ec4899',
        icon: '',
        createdAt: new Date().toISOString()
      },
      {
        id: uid(),
        title: '示例 · 私密的日子',
        targetDate: plus(30),
        startDate: today,
        note: '只有“隐藏”页能看到我',
        private: true,
        pin: false,
        category: '生活',
        color: '#a855f7',
        icon: '',
        createdAt: new Date().toISOString()
      }
    ],
    quotes: []
  });
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seed();
    return normalize(JSON.parse(raw));
  } catch (err) {
    return { events: [], quotes: [] };
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    localStorage.setItem(SAVED_KEY, new Date().toISOString());
  } catch (err) {}
  if (fileState.dir) {
    persistToFile().then((ok) => {
      if (!ok) {
        updateFileBadge();
        warnFileFail();
      } else {
        fileFailWarned = false;
      }
    });
  }
  maybeAutoDownloadBackup();
}

let fileFailWarned = false;
function warnFileFail() {
  if (fileFailWarned) return;
  fileFailWarned = true;
  toast('自动保存到数据文件失败，请在「数据」页重新连接');
}

function armFileRetry() {
  const retry = () => {
    if (!fileState.dir || fileState.ok || !fileApiOk()) return;
    persistToFile(true).then((ok) => {
      if (ok) {
        fileFailWarned = false;
        updateFileBadge();
        toast('数据文件夹已重新连上，已自动保存');
      } else {
        setTimeout(armFileRetry, 5000);
      }
    });
  };
  window.addEventListener('pointerdown', retry, { capture: true, once: true });
  window.addEventListener('keydown', retry, { capture: true, once: true });
}

function dataPayload() {
  return JSON.stringify({ savedAt: new Date().toISOString(), events: data.events, quotes: data.quotes }, null, 2);
}

function startISO(ev) {
  if (ev.startDate) return ev.startDate;
  if (ev.createdAt) return toISO(new Date(ev.createdAt));
  return toISO(new Date());
}

function computeProgress(ev) {
  const target = parseISO(ev.targetDate);
  const start = parseISO(startISO(ev));
  const today = startOfToday();
  const total = daysBetween(start, target);
  const elapsed = daysBetween(start, today);
  const remaining = daysBetween(today, target);
  let ratio = total > 0 ? elapsed / total : (remaining <= 0 ? 1 : 0);
  ratio = Math.max(0, Math.min(1, ratio));
  const state = remaining > 0 ? 'future' : (remaining === 0 ? 'today' : 'passed');
  return {
    total,
    elapsed,
    remaining,
    ratio,
    percent: Math.round(ratio * 100),
    state
  };
}

function fmtDate(iso) {
  const d = parseISO(iso);
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

function fmtDateShort(iso) {
  const d = parseISO(iso);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

function catIcon(name) {
  const c = CATEGORIES.find((x) => x.name === name);
  return c ? c.icon : '';
}

const RING_OF = {
  '#3b82f6': '#f97316', '#60a5fa': '#f43f5e', '#2563eb': '#f59e0b', '#0ea5e9': '#ef4444',
  '#06b6d4': '#f97316', '#14b8a6': '#f43f5e', '#10b981': '#f43f5e', '#22c55e': '#a855f7',
  '#84cc16': '#8b5cf6', '#a3e635': '#c026d3', '#eab308': '#6366f1', '#facc15': '#a855f7',
  '#fbbf24': '#8b5cf6', '#f59e0b': '#6366f1', '#f97316': '#06b6d4', '#f43f5e': '#14b8a6',
  '#ef4444': '#06b6d4', '#ec4899': '#3b82f6', '#f472b6': '#6366f1', '#d946ef': '#22c55e',
  '#a855f7': '#22c55e', '#c084fc': '#14b8a6', '#8b5cf6': '#84cc16', '#6366f1': '#f59e0b'
};

function hexComplement(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
  }
  h = ((h * 60 + 180) % 360 + 360) % 360;
  const l = (mx + mn) / 510;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb;
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  const h2 = (v) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return '#' + h2(rgb[0]) + h2(rgb[1]) + h2(rgb[2]);
}

function ringTone(color) {
  return RING_OF[color] || hexComplement(color);
}

function mixWhite(hex, t) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (v) => Math.round(v + (255 - v) * t);
  return '#' + [mix((n >> 16) & 255), mix((n >> 8) & 255), mix(n & 255)].map((v) => v.toString(16).padStart(2, '0')).join('');
}

function ringSVG(ratio, size, tone) {
  const sw = Math.max(6, size / 16);
  const r = size / 2 - sw / 2 - 2;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(1, Math.max(0, ratio)));
  const cx = size / 2;
  const light = mixWhite(tone, 0.35);
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
    <defs>
      <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${light}"/>
        <stop offset="1" stop-color="${tone}"/>
      </linearGradient>
    </defs>
    <circle class="ring-bg" fill="none" stroke="${tone}26" cx="${cx}" cy="${cx}" r="${r}" stroke-width="${sw}"></circle>
    <circle class="ring-fg" fill="none" cx="${cx}" cy="${cx}" r="${r}" stroke-width="${sw}"
      stroke="url(#ringGrad)" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${off}"
      transform="rotate(-90 ${cx} ${cx})"></circle>
  </svg>`;
}

let lastQuote = '';

function pickQuote(state) {
  const pool = state === 'passed'
    ? PASSED_QUOTES.slice()
    : FUTURE_QUOTES.concat(data.quotes || []);
  if (!pool.length) return '';
  let q = pool[Math.floor(Math.random() * pool.length)];
  if (pool.length > 1 && q === lastQuote) {
    q = pool[(pool.indexOf(q) + 1) % pool.length];
  }
  lastQuote = q;
  return q;
}

function cardHTML(ev) {
  const p = computeProgress(ev);
  const color = ev.color || COLORS[0];
  const num = p.state === 'today' ? '今天' : String(Math.abs(p.remaining));
  const unit = p.state === 'today' ? '' : '<span class="card-unit">天</span>';
  const cMid = mixWhite(color, 0.42);
  const cEnd = mixWhite(color, 0.72);
  return `<a class="card${p.state === 'passed' ? ' passed' : ''}" style="background:linear-gradient(105deg,${color} 0%,${color} 42%,${cMid} 78%,${cEnd} 100%)" href="#/event/${ev.id}">
    <div class="card-num">${num}${unit}</div>
    <div class="card-info">
      <div class="card-line">
        <span class="card-title">${ev.icon ? esc(ev.icon) + ' ' : ''}${esc(ev.title)}</span>
        <span class="card-date">${fmtDateShort(ev.targetDate)}</span>
        <span class="card-cat">${catIcon(ev.category) ? catIcon(ev.category) + ' ' : ''}${esc(ev.category || '其他')}</span>
      </div>
      <div class="card-bar"><i style="width:${p.percent}%;background:#fff"></i></div>
    </div>
  </a>`;
}

function sortEvents(a, b) {
  return (b.pin ? 1 : 0) - (a.pin ? 1 : 0)
    || Math.abs(computeProgress(a).remaining) - Math.abs(computeProgress(b).remaining);
}

const EMPTY_TEXT = {
  future: '还没有倒数中的日子<br>点“＋ 添加”来一个吧',
  past: '还没有历史日子<br>过去了的日子会出现在这里'
};

function renderHome(root) {
  const all = data.events.filter((e) => !e.private);
  const list = all.filter((ev) => tab === 'future'
    ? computeProgress(ev).state !== 'passed'
    : computeProgress(ev).state === 'passed');
  list.sort(sortEvents);
  const grid = viewMode === 'grid';
  root.innerHTML = `
    <header class="header">
      <div class="brand">
        <h1 class="brand-title"><svg class="brand-title-svg" width="138" height="38" viewBox="0 0 138 38" role="img" aria-label="岁月静好"><defs><linearGradient id="titleGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1e3a8a"/><stop offset="0.55" stop-color="#2563eb"/><stop offset="1" stop-color="#60a5fa"/></linearGradient></defs><text x="0" y="29" font-size="30" font-weight="800" letter-spacing="1" fill="url(#titleGrad)" font-family="Microsoft YaHei, PingFang SC, sans-serif">岁月静好</text></svg></h1>
        <div class="sub">三餐四季 · 细水长流</div>
      </div>
      <div class="header-actions">
        <button class="btn-mini" id="btn-add-top" type="button">＋ 添加</button>
        <a class="btn-mini" href="#/private">隐藏</a>
        <a class="btn-mini" href="#/data">数据</a>
      </div>
    </header>
    <div class="listbar">
      <div class="tabs" id="tabs">
        <button type="button" data-t="future" class="${tab === 'future' ? 'on' : ''}">倒数</button>
        <button type="button" data-t="past" class="${tab === 'past' ? 'on' : ''}">历史</button>
      </div>
      <button class="btn-mini viewbtn" id="btn-view" type="button">${grid ? '列表' : '宫格'}</button>
    </div>
    ${list.length
      ? `<div class="cards${grid ? ' grid' : ''}">${list.map(cardHTML).join('')}</div>`
      : `<div class="empty" id="btn-empty-add">${EMPTY_TEXT[tab]}</div>`}
    <button class="fab" id="btn-add" type="button" aria-label="添加">+</button>
  `;
  root.querySelectorAll('#tabs button').forEach((b) => {
    b.onclick = () => { tab = b.dataset.t; renderHome(root); };
  });
  root.querySelector('#btn-view').onclick = () => {
    viewMode = grid ? 'list' : 'grid';
    try { localStorage.setItem('countdown.view', viewMode); } catch (err) {}
    renderHome(root);
  };
  root.querySelector('#btn-add').onclick = () => { location.hash = '#/add'; };
  root.querySelector('#btn-add-top').onclick = () => { location.hash = '#/add'; };
  const emptyAdd = root.querySelector('#btn-empty-add');
  if (emptyAdd) emptyAdd.onclick = () => { location.hash = '#/add'; };
}

function renderPrivate(root) {
  const list = data.events.filter((e) => e.private).sort(sortEvents);
  const grid = viewMode === 'grid';
  root.innerHTML = `
    <header class="header">
      <h1>隐藏</h1>
      <div class="header-actions">
        <button class="btn-mini viewbtn" id="btn-view" type="button">${grid ? '列表' : '宫格'}</button>
        <a class="btn-mini" href="#/">返回</a>
      </div>
    </header>
    ${list.length
      ? `<div class="cards${grid ? ' grid' : ''}">${list.map(cardHTML).join('')}</div>`
      : '<div class="empty">暂无隐藏事件<br>添加事件时勾选“隐藏”即可</div>'}
    <button class="fab" id="btn-add" type="button" aria-label="添加">+</button>
  `;
  root.querySelector('#btn-add').onclick = () => { location.hash = '#/add'; };
  root.querySelector('#btn-view').onclick = () => {
    viewMode = grid ? 'list' : 'grid';
    try { localStorage.setItem('countdown.view', viewMode); } catch (err) {}
    renderPrivate(root);
  };
}

function renderData(root) {
  root.innerHTML = `
    <header class="header">
      <h1>数据</h1>
      <div class="header-actions">
        <a class="btn-mini" href="#/">返回</a>
      </div>
    </header>
    <section class="panel">
      <h3>数据文件（推荐）</h3>
      <div class="data-row">
        <div><b>连接数据文件夹</b><div class="muted" id="fileInfo">正在检查…</div>
          <div class="muted" style="margin-top:6px;">建议选一个网盘同步目录（如 OneDrive、坚果云）里的文件夹，「岁月静好数据.json」会自动存进去、跟着网盘同步到手机。</div>
        </div>
        <button class="btn primary" id="btnFile" type="button">连接数据文件</button>
      </div>
    </section>
    <section class="panel">
      <h3>云端同步（手机）</h3>
      <div class="data-row">
        <div><b>从云端载入</b><div class="muted">把云端最新的「岁月静好数据.json」拉到本机（换设备/清理浏览器后靠它恢复）。电脑更新后把文件上传到 GitHub，手机点这里同步。</div></div>
        <button class="btn primary" id="btnCloud" type="button">从云端载入</button>
      </div>
      <label class="fld" style="margin-top:10px;">自定义数据文件网址（可选，默认同目录 岁月静好数据.json）
        <input id="cloudUrl" placeholder="留空即可">
      </label>
      <button class="q-refresh" id="btnCloudClear" type="button" style="margin-top:8px;">清除记住的网址</button>
      <div class="muted" id="cloudInfo" style="margin-top:8px;"></div>
    </section>
    <section class="panel">
      <h3>备份与导入</h3>
      <div class="data-row">
        <div><b>导出备份</b><div class="muted">生成「岁月静好备份_日期.json」，可存到文件/网盘；换电脑用「导入备份」恢复。</div></div>
        <button class="btn" id="btnExport" type="button">导出备份</button>
      </div>
      <div class="data-row" style="margin-top:14px;">
        <div><b>导入备份</b><div class="muted">选择之前导出的备份文件，将全部替换当前数据。</div></div>
        <button class="btn" id="btnImport" type="button">导入备份</button>
        <input type="file" id="fileImport" accept=".json,application/json" hidden>
      </div>
    </section>
  `;
  root.querySelector('#btnFile').onclick = connectDataFile;
  root.querySelector('#btnCloud').onclick = loadFromCloud;
  root.querySelector('#btnCloudClear').onclick = () => {
    try { localStorage.removeItem(CLOUD_KEY); } catch (err) {}
    const inp = root.querySelector('#cloudUrl');
    if (inp) inp.value = '';
    const ci = root.querySelector('#cloudInfo');
    if (ci) ci.textContent = '已清除记住的网址，下次使用默认同目录。';
  };
  const cu = root.querySelector('#cloudUrl');
  try { cu.value = localStorage.getItem(CLOUD_KEY) || ''; } catch (err) {}
  root.querySelector('#btnExport').onclick = exportJSON;
  const fi = root.querySelector('#fileImport');
  root.querySelector('#btnImport').onclick = () => fi.click();
  fi.onchange = importJSON;
  updateFileBadge();
}

function renderDetail(root, id) {
  const ev = data.events.find((e) => e.id === id);
  if (!ev) { location.hash = '#/'; return; }
  const p = computeProgress(ev);
  const color = ev.color || COLORS[0];
  const back = ev.private ? '#/private' : '#/';

  let big;
  let unit;
  if (p.state === 'today') {
    big = '今天';
    unit = '就是今天';
  } else if (p.state === 'future') {
    big = String(p.remaining);
    unit = '天后到来';
  } else {
    big = String(-p.remaining);
    unit = '天前已过';
  }

  root.innerHTML = `
    <a class="back" href="${back}">← 返回</a>
    <div class="detail">
      <div class="ring-wrap">
        ${ringSVG(p.ratio, 224, ringTone(color))}
        <div class="ring-center" style="background:linear-gradient(180deg,rgba(255,255,255,.16),${ringTone(color)}2e),${color}">
          <div class="big">${big}</div>
          <div class="unit">${unit}</div>
        </div>
      </div>
      <h2 class="page-title" style="margin:14px 0 0">${ev.icon ? esc(ev.icon) + ' ' : ''}${esc(ev.title)}</h2>
      <div class="due-date">${fmtDate(ev.targetDate)}</div>
      <div class="quote">
        <div class="q-text" id="q-text">${esc(pickQuote(p.state))}</div>
        <button class="q-refresh" id="q-refresh" type="button">换一句</button>
      </div>
      <div class="meta">
        起始日期：${fmtDate(startISO(ev))}<br>
        分类：${catIcon(ev.category) ? catIcon(ev.category) + ' ' : ''}${esc(ev.category || '其他')}<br>
        已过 ${p.percent}% · 共 ${Math.max(p.total, 0)} 天
        ${ev.note ? '<br>备注：' + esc(ev.note) : ''}
      </div>
      <div class="color-panel">
        <div class="cp-label">卡片颜色 · 点一下就换</div>
        <div class="color-row" id="detail-colors">
          ${COLORS.map((c) => `<button type="button" class="swatch${c === color ? ' active' : ''}" data-color="${c}" style="background:${c}" aria-label="颜色 ${c}"></button>`).join('')}
        </div>
      </div>
      <div class="actions">
        <button class="btn" id="btn-pin" type="button">${ev.pin ? '取消置顶' : '置顶'}</button>
        <button class="btn" id="btn-edit" type="button">编辑</button>
        <button class="btn danger" id="btn-delete" type="button">删除</button>
      </div>
    </div>
  `;

  root.querySelector('#q-refresh').onclick = () => {
    root.querySelector('#q-text').textContent = pickQuote(p.state);
  };
  root.querySelector('#btn-pin').onclick = () => {
    ev.pin = !ev.pin;
    save();
    route();
  };
  root.querySelectorAll('#detail-colors .swatch').forEach((b) => {
    b.onclick = () => {
      ev.color = b.dataset.color;
      save();
      route();
    };
  });
  root.querySelector('#btn-edit').onclick = () => { location.hash = '#/edit/' + ev.id; };
  root.querySelector('#btn-delete').onclick = () => {
    if (!confirm(`确定删除「${ev.title}」？`)) return;
    data.events = data.events.filter((e) => e.id !== ev.id);
    save();
    location.hash = back;
    route();
  };
}

function renderForm(root, id) {
  const editing = id ? data.events.find((e) => e.id === id) : null;
  if (id && !editing) { location.hash = '#/'; return; }
  const color = (editing && editing.color) || COLORS[0];
  const cat = (editing && editing.category) || '其他';
  const cancelTo = editing ? '#/event/' + editing.id : (location.hash === '#/private' ? '#/private' : '#/');

  root.innerHTML = `
    <a class="back" href="${cancelTo}">← 取消</a>
    <h2 class="page-title">${editing ? '编辑倒数日' : '新增倒数日'}</h2>
    <div class="form">
      <div>
        <label for="f-title">名称 *</label>
        <input id="f-title" type="text" maxlength="30" value="${editing ? esc(editing.title) : ''}">
      </div>
      <div>
        <label for="f-target">目标日期 *</label>
        <input id="f-target" type="date" value="${editing ? editing.targetDate : ''}">
      </div>
      <div>
        <label for="f-start">起始日期（留空则默认为创建当天）</label>
        <input id="f-start" type="date" value="${editing ? startISO(editing) : ''}">
      </div>
      <div>
        <label>分类</label>
        <div class="cat-row" id="f-cats">
          ${CATEGORIES.map((c) => `<button type="button" class="cat-chip${c.name === cat ? ' on' : ''}" data-c="${c.name}">${c.icon ? c.icon + ' ' : ''}${c.name}</button>`).join('')}
        </div>
      </div>
      <div>
        <label>颜色</label>
        <div class="swatches" id="f-colors">
          ${COLORS.map((c) => `<button type="button" class="swatch${c === color ? ' active' : ''}" data-color="${c}" style="background:${c}" aria-label="颜色 ${c}"></button>`).join('')}
        </div>
      </div>
      <div>
        <label for="f-icon">图标（单个字符，可选）</label>
        <input id="f-icon" type="text" maxlength="2" value="${editing ? esc(editing.icon || '') : ''}">
        <div class="emoji-row" id="f-emojis">
          ${ICON_PRESETS.map((e) => `<button type="button" data-e="${e}">${e}</button>`).join('')}
        </div>
      </div>
      <div>
        <label for="f-note">备注</label>
        <textarea id="f-note" rows="2" maxlength="100">${editing ? esc(editing.note || '') : ''}</textarea>
      </div>
      <label class="check">
        <input id="f-private" type="checkbox" ${editing && editing.private ? 'checked' : ''}>
        隐藏（只在隐藏页显示）
      </label>
      <label class="check">
        <input id="f-pin" type="checkbox" ${editing && editing.pin ? 'checked' : ''}>
        置顶显示
      </label>
      <button class="btn primary" id="f-save" type="button">保存</button>
    </div>
  `;

  let selectedColor = color;
  root.querySelectorAll('#f-colors .swatch').forEach((btn) => {
    btn.onclick = () => {
      selectedColor = btn.dataset.color;
      root.querySelectorAll('#f-colors .swatch').forEach((b) => b.classList.toggle('active', b === btn));
    };
  });

  root.querySelectorAll('#f-emojis button').forEach((b) => {
    b.onclick = () => { root.querySelector('#f-icon').value = b.dataset.e; };
  });

  let selectedCategory = cat;
  root.querySelectorAll('#f-cats .cat-chip').forEach((b) => {
    b.onclick = () => {
      selectedCategory = b.dataset.c;
      root.querySelectorAll('#f-cats .cat-chip').forEach((x) => x.classList.toggle('on', x === b));
    };
  });

  root.querySelector('#f-save').onclick = () => {
    const title = root.querySelector('#f-title').value.trim();
    const targetDate = root.querySelector('#f-target').value;
    const startDate = root.querySelector('#f-start').value;
    const icon = root.querySelector('#f-icon').value.trim();
    const note = root.querySelector('#f-note').value.trim();
    const isPrivate = root.querySelector('#f-private').checked;
    const isPinned = root.querySelector('#f-pin').checked;

    if (!title) { alert('请填写名称'); return; }
    if (!targetDate) { alert('请选择目标日期'); return; }
    if (startDate && startDate > targetDate) { alert('起始日期不能晚于目标日期'); return; }

    const record = {
      title,
      targetDate,
      startDate: startDate || toISO(new Date()),
      icon,
      note,
      private: isPrivate,
      pin: isPinned,
      category: selectedCategory,
      color: selectedColor
    };

    let targetId;
    if (editing) {
      Object.assign(editing, record);
      targetId = editing.id;
    } else {
      targetId = uid();
      data.events.push(Object.assign({ id: targetId, createdAt: new Date().toISOString() }, record));
    }
    save();
    location.hash = '#/event/' + targetId;
  };
}

/* ================= 数据文件（File System Access API） ================= */

function fileApiOk() { return !!(window && window.showDirectoryPicker); }

function isMobile() { return /iPhone|iPad|iPod|Android|Mobile/i.test((navigator && navigator.userAgent) || ''); }

function idbOpen() {
  return new Promise((res, rej) => {
    const rq = indexedDB.open('suiyueDB', 1);
    rq.onupgradeneeded = () => { rq.result.createObjectStore('kv'); };
    rq.onsuccess = () => { res(rq.result); };
    rq.onerror = () => { rej(rq.error); };
  });
}

function idbPut(key, val) {
  return idbOpen().then((db) => new Promise((res, rej) => {
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put(val, key);
    tx.oncomplete = () => { res(); };
    tx.onerror = () => { rej(tx.error); };
  }));
}

function idbGet(key) {
  return idbOpen().then((db) => new Promise((res) => {
    const g = db.transaction('kv').objectStore('kv').get(key);
    g.onsuccess = () => { res(g.result); };
    g.onerror = () => { res(undefined); };
  })).catch(() => undefined);
}

function showConnectStatus(msg) {
  const info = document.getElementById('fileInfo');
  if (info) info.innerHTML = msg;
}

function updateFileBadge() {
  const info = document.getElementById('fileInfo');
  const btn = document.getElementById('btnFile');
  if (!info || !btn) return;
  if (!fileApiOk()) {
    if (isMobile()) {
      info.innerHTML = '手机版：数据自动存在本机浏览器里，每天首次保存自动下载备份（按提示存到「文件」App/下载目录）；重要节点请用下方「导出备份」另存。';
    } else {
      info.innerHTML = '当前浏览器不支持本地文件存储，请用 <b>Edge 或 Chrome</b> 打开本页；每天会自动下载一份备份到「下载」文件夹，请留意。';
    }
    btn.classList.add('hidden');
    return;
  }
  btn.classList.remove('hidden');
  if (!fileState.dir) {
    info.innerHTML = '未连接：数据只存在浏览器里，清理缓存/无痕模式会丢失。建议连接数据文件夹（如网盘同步目录）。';
    btn.textContent = '连接数据文件';
  } else if (fileState.ok) {
    info.innerHTML = '已连接：每次改动自动保存到所选文件夹的 <b>岁月静好数据.json</b>（每天另存一份快照）。';
    btn.textContent = '更换文件夹';
  } else {
    info.innerHTML = '已记住上次的数据文件夹，但需要重新授权。点击右侧按钮恢复连接（文件本身不会丢失）。';
    btn.textContent = '重新连接';
  }
}

async function persistToFile(interactive) {
  if (!fileState.dir) return false;
  try {
    let st = await fileState.dir.queryPermission({ mode: 'readwrite' });
    if (st !== 'granted') {
      try { st = await fileState.dir.requestPermission({ mode: 'readwrite' }); } catch (err) {}
      if (st !== 'granted') throw new Error('permission');
    }
    const payload = dataPayload();
    let fh = fileState.handle;
    if (!fh) { fh = await fileState.dir.getFileHandle(DATA_FILE, { create: true }); fileState.handle = fh; }
    const w = await fh.createWritable();
    await w.write(payload);
    await w.close();
    try {
      const snap = await fileState.dir.getFileHandle('岁月静好数据_' + toISO(new Date()) + '.json', { create: true });
      const w2 = await snap.createWritable();
      await w2.write(payload);
      await w2.close();
    } catch (err) {}
    fileState.ok = true;
    return true;
  } catch (err) {
    fileState.ok = false;
    return false;
  }
}

function maybeAutoDownloadBackup() {
  if (fileState.ok) return;
  const day = toISO(new Date());
  let last = null;
  try { last = localStorage.getItem(AUTO_BAK_KEY); } catch (err) {}
  if (last === day) return;
  try { localStorage.setItem(AUTO_BAK_KEY, day); } catch (err) { return; }
  try { saveBlobSmart(new Blob([dataPayload()], { type: 'application/json' }), '岁月静好自动备份_' + day + '.json'); } catch (err) {}
}

async function findBackupFile(dir) {
  try {
    const names = [];
    for await (const e of dir.entries()) {
      const nm = e[0];
      if (typeof nm === 'string' && /^岁月静好(?:数据|备份|自动备份)_\d{4}-\d{2}-\d{2}\.json$/.test(nm)) names.push(nm);
    }
    if (!names.length) return null;
    names.sort();
    const fh = await dir.getFileHandle(names[names.length - 1]);
    const txt = await fh.getFile().then((f) => f.text());
    const d = normalize(JSON.parse(txt));
    if (d && d.events.length) return { name: names[names.length - 1], data: d, count: d.events.length };
  } catch (err) {}
  return null;
}

function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { try { URL.revokeObjectURL(a.href); a.remove(); } catch (err) {} }, 600);
}

function saveBlobSmart(blob, filename) {
  try {
    if (isMobile() && navigator.canShare && typeof File !== 'undefined') {
      const file = new File([blob], filename, { type: 'application/json' });
      if (navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: filename }).catch(() => { try { downloadBlob(blob, filename); } catch (err) {} });
        return;
      }
    }
    downloadBlob(blob, filename);
  } catch (err) {}
}

async function connectDataFile() {
  if (!fileApiOk()) { alert('当前浏览器不支持本地文件存储，请用 Edge 或 Chrome 浏览器打开本页'); return; }
  let dir;
  try { dir = await window.showDirectoryPicker({ mode: 'readwrite' }); }
  catch (err) { if (!err || err.name !== 'AbortError') alert('无法打开文件夹选择器：' + ((err && err.message) || err)); return; }
  try {
    showConnectStatus('已选择文件夹「' + (dir.name || '?') + '」，正在读取数据文件…');
    const fh = await dir.getFileHandle(DATA_FILE, { create: true });
    const text = await fh.getFile().then((f) => f.text());
    let fileHasData = false;
    if (text && text.trim()) {
      try {
        const d = normalize(JSON.parse(text));
        if (d && d.events.length) {
          fileHasData = true;
          if (data.events.length && !confirm('该文件夹里已有 ' + d.events.length + ' 个事件，用文件中的数据替换当前数据吗？（选“取消”将放弃本次连接）')) return;
          data = d;
        }
      } catch (err) {
        if (!confirm('数据文件内容无法解析，仍要连接并覆盖它吗？')) return;
      }
    }
    if (!fileHasData && !data.events.length) {
      showConnectStatus('正在检查文件夹里的备份文件…');
      const bak = await findBackupFile(dir);
      if (bak) {
        if (confirm('文件夹里发现备份「' + bak.name + '」，含 ' + bak.count + ' 个事件，载入它恢复数据吗？（选“取消”则从空数据开始）')) {
          data = bak.data;
          fileHasData = true;
        }
      }
    }
    fileState.dir = dir; fileState.handle = fh; fileState.ok = true;
    await Promise.race([idbPut('suiyueDirHandle', dir).catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
    save();
    const wrote = await persistToFile();
    route();
    if (!wrote) {
      showConnectStatus('连接已建立，但写入数据文件失败（文件夹可能只读、被占用或需要授权）。请重新点击「连接数据文件」再选一次这个文件夹。');
      return;
    }
    updateFileBadge();
    toast(fileHasData ? '已连接，已载入文件中的数据；今后改动自动保存' : '已连接，当前数据已写入所选文件夹；今后改动自动保存');
  } catch (err) {
    showConnectStatus('连接失败：' + ((err && err.message) || err) + '<br>请重试；若反复失败，把这里显示的文字告诉维护者。');
    alert('连接失败：' + ((err && err.message) || err));
  }
}

function restoreFileHandle() {
  if (!fileApiOk()) { updateFileBadge(); return; }
  idbGet('suiyueDirHandle').then((dir) => {
    if (!dir) { updateFileBadge(); return; }
    fileState.dir = dir;
    Promise.all([dir.getFileHandle(DATA_FILE), dir.queryPermission({ mode: 'readwrite' })]).then((arr) => {
      fileState.handle = arr[0];
      if (arr[1] !== 'granted') { fileState.ok = false; updateFileBadge(); return; }
      return arr[0].getFile().then((f) => f.text()).then((text) => {
        const d = normalize(JSON.parse(text || '{}'));
        if (!data.events.length && d.events.length) {
          data = d;
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (err) {}
          route();
          toast('已从数据文件夹恢复');
        }
        fileState.ok = true;
        updateFileBadge();
      }).catch(() => { fileState.ok = true; updateFileBadge(); });
    }).catch(() => { updateFileBadge(); });
  }).catch(() => {});
}

function loadFromCloud() {
  const input = document.getElementById('cloudUrl');
  const custom = ((input && input.value) || '').trim();
  let url = custom || DATA_FILE;
  if (custom) {
    if (!/\.json(\?|$)/i.test(url)) url = url.replace(/\/?$/, '/') + DATA_FILE;
    try { localStorage.setItem(CLOUD_KEY, custom); } catch (err) {}
  }
  const info = document.getElementById('cloudInfo');
  const fetchUrl = url + (url.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now();
  if (info) info.textContent = '正在拉取：' + url;
  return fetch(fetchUrl, { cache: 'no-store' }).then((r) => {
    if (!r.ok) throw new Error('云端返回 ' + r.status + (r.status === 404 ? '（数据文件还没上传到仓库）' : ''));
    return r.text();
  }).then((txt) => {
    const raw = JSON.parse(txt);
    const d = normalize(raw);
    if (!d || !Array.isArray(d.events)) throw new Error('内容不是本系统的数据文件');
    const cloudTs = raw.savedAt || null;
    let localTs = null;
    try { localTs = localStorage.getItem(SAVED_KEY); } catch (err) {}
    if (data.events.length && localTs && cloudTs && new Date(localTs).getTime() >= new Date(cloudTs).getTime()) {
      if (info) info.textContent = '本地已是最新，未做改动。';
      toast('本地已是最新');
      return;
    }
    if (data.events.length && !confirm('云端数据：' + d.events.length + ' 个事件\n\n载入将替换当前 ' + data.events.length + ' 个事件，确定继续吗？')) {
      if (info) info.textContent = '已取消载入。';
      return;
    }
    data = d;
    save();
    route();
    updateFileBadge();
    const ci = document.getElementById('cloudInfo');
    if (ci) ci.textContent = '载入成功：' + d.events.length + ' 个事件';
    toast('云端数据已载入');
  }).catch((err) => {
    const msg = '载入失败：' + (err && err.message ? err.message : err);
    if (info) info.textContent = msg;
    alert(msg + '\n\n请检查：1) 数据文件是否已上传到仓库 2) 网址是否正确 3) 设备是否联网。');
  });
}

function exportJSON() {
  try {
    saveBlobSmart(new Blob([dataPayload()], { type: 'application/json' }), '岁月静好备份_' + toISO(new Date()) + '.json');
  } catch (err) {}
  toast('已导出备份文件');
}

function importJSON(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = normalize(JSON.parse(String(reader.result)));
      if (!confirm('导入将覆盖当前全部数据，确定继续？')) return;
      data = parsed;
      save();
      route();
      toast('导入成功');
    } catch (err) {
      alert('文件格式不正确，导入失败');
    }
  };
  reader.onerror = () => alert('读取文件失败');
  reader.readAsText(file);
  e.target.value = '';
}

function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1800);
}

function route() {
  const root = document.getElementById('app');
  const hash = location.hash || '#/';
  window.scrollTo(0, 0);

  if (hash === '#/' || hash === '') return renderHome(root);
  if (hash === '#/private') return renderPrivate(root);
  if (hash === '#/data') return renderData(root);
  if (hash === '#/add') return renderForm(root, null);

  let m = hash.match(/^#\/event\/(.+)$/);
  if (m) return renderDetail(root, m[1]);

  m = hash.match(/^#\/edit\/(.+)$/);
  if (m) return renderForm(root, m[1]);

  location.hash = '#/';
}

window.addEventListener('hashchange', route);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

restoreFileHandle();
armFileRetry();
route();
