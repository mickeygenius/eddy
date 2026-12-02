'use strict';

const STORAGE_KEY = 'countdown.data.v1';
const COLORS = ['#ec4899', '#f43f5e', '#f97316', '#f59e0b', '#84cc16', '#22c55e', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7'];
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
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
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
  '#ec4899': '#3b82f6', '#f43f5e': '#14b8a6', '#f97316': '#06b6d4', '#f59e0b': '#6366f1',
  '#84cc16': '#8b5cf6', '#22c55e': '#a855f7', '#14b8a6': '#f43f5e', '#06b6d4': '#f97316',
  '#3b82f6': '#ec4899', '#6366f1': '#f59e0b', '#8b5cf6': '#84cc16', '#a855f7': '#22c55e'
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
  return `<a class="card${p.state === 'passed' ? ' passed' : ''}" style="background:linear-gradient(180deg,rgba(255,255,255,.10),rgba(0,0,0,.12)),${color}" href="#/event/${ev.id}">
    ${ev.pin ? PIN_SVG : ''}
    <div class="card-num">${num}${unit}</div>
    <div class="card-info">
      <div class="card-line">
        <span class="card-title">${ev.icon ? esc(ev.icon) + ' ' : ''}${esc(ev.title)}</span>
        <span class="card-date">${fmtDateShort(ev.targetDate)}</span>
        <span class="card-cat">${catIcon(ev.category) ? catIcon(ev.category) + ' ' : ''}${esc(ev.category || '其他')}</span>
      </div>
      <div class="card-bar"><i style="width:${p.percent}%"></i></div>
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
        <h1>岁月静好</h1>
        <div class="sub">三餐四季 · 细水长流</div>
      </div>
      <div class="header-actions">
        <button class="btn-mini" id="btn-add-top" type="button">＋ 添加</button>
        <button class="btn-mini" id="btn-import" type="button">导入</button>
        <button class="btn-mini" id="btn-export" type="button">导出</button>
        <a class="btn-mini" href="#/private">隐藏</a>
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
    <input type="file" id="file-import" accept="application/json,.json" hidden>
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
  root.querySelector('#btn-export').onclick = exportJSON;
  const fileInput = root.querySelector('#file-import');
  root.querySelector('#btn-import').onclick = () => fileInput.click();
  fileInput.onchange = importJSON;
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
        <div class="ring-center" style="background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(0,0,0,.12)),${color}">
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

function exportJSON() {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `countdown-backup-${toISO(new Date()).replace(/-/g, '')}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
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

route();
