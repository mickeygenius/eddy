'use strict';

const STORAGE_KEY = 'sancansi.data.v6';

const CATEGORIES = [
  { id: 'veg', name: '蔬菜', color: '#22c55e', text: '#15803D' },
  { id: 'meat', name: '肉蛋', color: '#ef4444', text: '#EA580C' },
  { id: 'seafood', name: '海鲜', color: '#a855f7', text: '#7E22CE' },
  { id: 'staple', name: '主食', color: '#f59e0b', text: '#92400E' },
  { id: 'soup', name: '汤', color: '#3b82f6', text: '#1D4ED8' },
  { id: 'drink', name: '饮品', color: '#3b82f6', text: '#1D4ED8' }
];

const MEALS = [
  { id: 'breakfast', name: '早餐' },
  { id: 'lunch', name: '午餐' },
  { id: 'dinner', name: '晚餐' }
];

let data = load();
let viewOffset = 0;
let currentMeal = defaultMeal();
let currentCategory = null;
let addContext = null;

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

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function dateKey(offset) {
  const d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  return toISO(d);
}

function fmtDateKey(iso) {
  const d = parseISO(iso);
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日 · 周${WEEKDAYS[d.getDay()]}`;
}

function offsetLabel(offset) {
  return offset === 0 ? '今天' : '明天';
}

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function catById(id) {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

function mealById(id) {
  return MEALS.find((m) => m.id === id) || MEALS[0];
}

function defaultMeal() {
  const h = new Date().getHours();
  if (h < 10) return 'breakfast';
  if (h < 16) return 'lunch';
  return 'dinner';
}

function normalize(d) {
  const out = { items: [], orders: {} };
  if (d && Array.isArray(d.items)) {
    out.items = d.items
      .filter((i) => i && i.id && i.name && CATEGORIES.some((c) => c.id === i.category))
      .map((i) => {
        const isSoup = i.category === 'drink' && /汤/.test(i.name);
        return {
          id: i.id,
          name: i.name,
          category: isSoup ? 'soup' : i.category,
          meals: Array.isArray(i.meals) && i.meals.length
            ? i.meals.filter((m) => MEALS.some((x) => x.id === m))
            : MEALS.map((m) => m.id)
        };
      });
  }
  if (d && d.orders && typeof d.orders === 'object') {
    out.orders = d.orders;
  }
  return out;
}

function seed() {
  const b = ['breakfast'];
  const ld = ['lunch', 'dinner'];
  const raw = {
    items: [
      { name: '生菜', category: 'veg', meals: b },
      { name: '番茄', category: 'veg', meals: b },
      { name: '煮鸡蛋', category: 'meat', meals: b },
      { name: '北非蛋', category: 'meat', meals: b },
      { name: '煎蛋', category: 'meat', meals: b },
      { name: '猪肝', category: 'meat', meals: b },
      { name: '土豆', category: 'staple', meals: b },
      { name: '山药', category: 'staple', meals: b },
      { name: '芋头', category: 'staple', meals: b },
      { name: '面包', category: 'staple', meals: b },
      { name: '牛奶', category: 'drink', meals: b },
      { name: '豆浆', category: 'drink', meals: b },
      { name: '粥', category: 'drink', meals: b },
      { name: '水油焖菜', category: 'veg', meals: ld },
      { name: '蒜蓉西兰花', category: 'veg', meals: ld },
      { name: '醋溜大白菜', category: 'veg', meals: ld },
      { name: '醋溜土豆丝', category: 'veg', meals: ld },
      { name: '清炒小油菜', category: 'veg', meals: ld },
      { name: '白灼生菜', category: 'veg', meals: ld },
      { name: '意大利面', category: 'staple', meals: ld },
      { name: '杂粮饭', category: 'staple', meals: ld },
      { name: '山药', category: 'staple', meals: ld },
      { name: '土豆', category: 'staple', meals: ld },
      { name: '芋头', category: 'staple', meals: ld },
      { name: '辣子鸡丁', category: 'meat', meals: ld },
      { name: '西红柿炒鸡蛋', category: 'meat', meals: ld },
      { name: '烤肠', category: 'meat', meals: ld },
      { name: '牛肉', category: 'meat', meals: ld },
      { name: '羊肉', category: 'meat', meals: ld },
      { name: '鸡肉', category: 'meat', meals: ld },
      { name: '意大利蔬菜汤', category: 'soup', meals: ld },
      { name: '蛋花汤', category: 'soup', meals: ld }
    ],
    orders: {}
  };
  raw.items = raw.items.map((i) => Object.assign({ id: uid() }, i));
  return normalize(raw);
}

function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return seed();
    return normalize(JSON.parse(raw));
  } catch (err) {
    return { items: [], orders: {} };
  }
}

function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function createItem(name, category, meals) {
  const item = {
    id: uid(),
    name: String(name || '').trim(),
    category,
    meals: Array.isArray(meals) ? meals.filter((m) => MEALS.some((x) => x.id === m)) : []
  };
  if (!item.name || !CATEGORIES.some((c) => c.id === item.category) || !item.meals.length) return null;
  data.items.push(item);
  save();
  return item;
}

function updateItem(id, name, category, meals) {
  const item = data.items.find((i) => i.id === id);
  if (!item) return null;
  const cleanName = String(name || '').trim();
  const cleanMeals = Array.isArray(meals) ? meals.filter((m) => MEALS.some((x) => x.id === m)) : [];
  if (!cleanName || !CATEGORIES.some((c) => c.id === category) || !cleanMeals.length) return null;
  item.name = cleanName;
  item.category = category;
  item.meals = cleanMeals;
  save();
  return item;
}

function deleteItem(id) {
  data.items = data.items.filter((i) => i.id !== id);
  Object.keys(data.orders).forEach((dk) => {
    const day = data.orders[dk];
    Object.keys(day).forEach((meal) => {
      day[meal] = (day[meal] || []).filter((x) => x !== id);
    });
  });
  save();
}

function getOrder(dk, meal, create) {
  const day = data.orders[dk] || (create ? (data.orders[dk] = {}) : {});
  if (!day[meal] && create) day[meal] = [];
  return day[meal] || [];
}

function toggleItem(dk, meal, itemId) {
  const arr = getOrder(dk, meal, true);
  const i = arr.indexOf(itemId);
  if (i >= 0) arr.splice(i, 1);
  else arr.push(itemId);
  save();
}

function totalFor(dk) {
  const day = data.orders[dk] || {};
  return MEALS.reduce((sum, m) => sum + (day[m.id] ? day[m.id].length : 0), 0);
}

function dishHTML(item, selected) {
  const cat = catById(item.category);
  return `<button type="button" class="dish${selected ? ' selected' : ''}" data-item="${item.id}" data-cat="${cat.id}" style="--c:${cat.color};--tc:${cat.text}">
    <div class="d-name"><span class="d-dot"></span><span class="d-text">${esc(item.name)}</span></div>
  </button>`;
}

function renderHome(root) {
  const dk = dateKey(viewOffset);
  const order = getOrder(dk, currentMeal);
  const catOrder = CATEGORIES.map((c) => c.id);
  const items = data.items
    .filter((i) => i.meals.includes(currentMeal)
      && (!currentCategory || i.category === currentCategory))
    .sort((a, b) => catOrder.indexOf(a.category) - catOrder.indexOf(b.category));
  const mealCats = CATEGORIES.filter((c) => data.items.some((i) => i.meals.includes(currentMeal) && i.category === c.id));

  root.innerHTML = `
    <header class="header">
      <div class="brand">
        <h1 class="brand-title"><svg class="brand-title-svg" width="140" height="38" viewBox="0 0 140 38" role="img" aria-label="三餐四季"><defs><linearGradient id="titleGrad" x1="0" y1="0" x2="1" y2="0"><stop class="g1" offset="0"/><stop class="g2" offset=".5"/><stop class="g3" offset="1"/></linearGradient></defs><text x="70" y="30" text-anchor="middle" font-size="29" font-weight="800" letter-spacing="1.5" fill="url(#titleGrad)">三餐四季</text></svg></h1>
        <div class="sub">人间有味，岁月留香</div>
      </div>
      <div class="header-actions">
        <a class="btn-mini" href="#/menu">菜单管理</a>
      </div>
    </header>

    <div class="dateseg">
      <button type="button" data-offset="0" class="${viewOffset === 0 ? 'active' : ''}">今天</button>
      <button type="button" data-offset="1" class="${viewOffset === 1 ? 'active' : ''}">明天</button>
    </div>

    <div class="mealtabs">
      ${MEALS.map((m) => `<button type="button" data-meal="${m.id}" class="${currentMeal === m.id ? 'active' : ''}"><span>${m.name}</span></button>`).join('')}
    </div>

    <div class="cats">
      ${mealCats.map((c) => `<button type="button" class="cat${currentCategory === c.id ? ' active' : ''}" data-cat="${c.id}" style="--c:${c.color};--tc:${c.text}">${c.name}</button>`).join('')}
    </div>

    <div class="dishes" id="dishes">
      ${items.length
        ? items.map((i) => dishHTML(i, order.includes(i.id))).join('')
        : '<div class="empty">这一类还没有菜<br>点下面的 + 添加一道</div>'}
      <button type="button" class="dish dish-add${items.length ? '' : ' wide'}" id="dish-add"><span class="plus">+</span><span class="add-lbl">添加</span></button>
    </div>

    <div class="bottombar">
      <div class="bb-text"><b class="grad">${offsetLabel(viewOffset)}</b> 已点 <b class="grad" id="bb-count">${totalFor(dk)}</b> 样</div>
      <a class="btn primary gradbtn" href="#/summary">看清单</a>
    </div>
  `;

  bindHome(root, dk);
}

function bindHome(root, dk) {
  root.querySelectorAll('.dateseg button').forEach((btn) => {
    btn.onclick = () => {
      viewOffset = Number(btn.dataset.offset);
      renderHome(root);
    };
  });

  root.querySelectorAll('.mealtabs button').forEach((btn) => {
    btn.onclick = () => {
      currentMeal = btn.dataset.meal;
      renderHome(root);
    };
  });

  root.querySelectorAll('.cats button').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.cat;
      currentCategory = (currentCategory === id) ? null : id;
      renderHome(root);
    };
  });

  const items = data.items;
  root.querySelectorAll('.dish').forEach((btn) => {
    const item = items.find((i) => i.id === btn.dataset.item);
    if (!item) return;
    bindLongPress(btn, item.id);
    btn.onclick = () => {
      toggleItem(dk, currentMeal, item.id);
      btn.classList.toggle('selected');
      const count = root.querySelector('#bb-count');
      if (count) count.textContent = String(totalFor(dk));
    };
  });

  const addBtn = root.querySelector('#dish-add');
  if (addBtn) {
    addBtn.onclick = () => {
      addContext = { category: currentCategory, meal: currentMeal };
      location.hash = '#/new';
    };
  }
}

function bindLongPress(btn, id) {
  let timer = null;
  let fired = false;
  const start = () => {
    fired = false;
    timer = setTimeout(() => { fired = true; location.hash = '#/edit/' + id; }, 500);
  };
  const cancel = () => { clearTimeout(timer); };
  btn.addEventListener('touchstart', start, { passive: true });
  btn.addEventListener('touchend', cancel);
  btn.addEventListener('touchmove', cancel);
  btn.addEventListener('touchcancel', cancel);
  btn.addEventListener('mousedown', start);
  btn.addEventListener('mouseup', cancel);
  btn.addEventListener('mouseleave', cancel);
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
  btn.addEventListener('click', (e) => { if (fired) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}

function renderSummary(root) {
  const dk = dateKey(viewOffset);
  const day = data.orders[dk] || {};

  root.innerHTML = `
    <a class="back" href="#/">← 返回点单</a>
    <h2 class="page-title">${offsetLabel(viewOffset)}的清单 · ${fmtDateKey(dk)}</h2>
    ${MEALS.map((m) => {
      const ids = day[m.id] || [];
      const tags = ids.map((id) => data.items.find((i) => i.id === id)).filter(Boolean);
      return `<div class="sum-card">
        <div class="sum-head"><h3>${m.name}</h3><span class="cnt">已点 ${tags.length} 样</span></div>
        ${tags.length
          ? `<div class="tags">${tags.map((i) => {
              const c = catById(i.category);
              return `<span class="tag" data-cat="${c.id}" style="--tc:${c.text}"><span class="dot" style="background:${c.color}"></span>${esc(i.name)}</span>`;
            }).join('')}</div>`
          : '<span class="cnt">还没点</span>'}
      </div>`;
    }).join('')}
    <a class="btn primary" href="#/">回去点菜</a>
  `;
}

function renderMenu(root) {
  root.innerHTML = `
    <a class="back" href="#/">← <span class="grad">返回点单</span></a>
    <h2 class="page-title">菜单管理</h2>
    <div class="menu-hint">在点单页长按某道菜，也能直接进入编辑</div>
    ${CATEGORIES.map((c) => {
      const items = data.items.filter((i) => i.category === c.id);
      return `<div class="menu-group">
        <div class="menu-group-head"><span class="dot" style="background:${c.color}"></span>${c.name}<span class="cnt">${items.length}</span></div>
        ${items.length ? items.map((i) => `
          <div class="menu-row">
            <span class="menu-name" data-cat="${c.id}" style="--tc:${c.text}">${esc(i.name)}</span>
            <span class="menu-meals">${i.meals.map((m) => mealById(m).name).join('、')}</span>
            <button type="button" class="menu-btn" data-edit="${i.id}">改</button>
            <button type="button" class="menu-btn danger" data-del="${i.id}">删</button>
          </div>
        `).join('') : '<div class="menu-empty">暂无</div>'}
      </div>`;
    }).join('')}
    <button class="btn primary" id="menu-add" type="button">+ 添加菜品</button>
  `;

  root.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.onclick = () => { location.hash = '#/edit/' + btn.dataset.edit; };
  });
  root.querySelectorAll('[data-del]').forEach((btn) => {
    const id = btn.dataset.del;
    btn.onclick = () => {
      const item = data.items.find((i) => i.id === id);
      if (!item || !confirm(`确定删除「${item.name}」？`)) return;
      deleteItem(id);
      renderMenu(root);
    };
  });
  root.querySelector('#menu-add').onclick = () => {
    addContext = null;
    location.hash = '#/new';
  };
}

function renderDishForm(root, item) {
  const isEdit = !!item;
  const ctxC = addContext || {};
  let selectedCat = item ? item.category : (ctxC.category || null);
  let selectedMeals = item ? item.meals.slice() : (ctxC.meal ? [ctxC.meal] : [currentMeal]);

  root.innerHTML = `
    <a class="back" href="${isEdit ? '#/menu' : '#/'}">← 取消</a>
    <h2 class="page-title">${isEdit ? '<span class="grad">编辑菜品</span>' : '<span class="grad">新增菜品</span>'}</h2>
    <div class="form">
      <div>
        <label for="a-name">菜名 *</label>
        <input id="a-name" type="text" maxlength="20" value="${item ? esc(item.name) : ''}" placeholder="输入菜名">
      </div>
      <div>
        <label>分类 *</label>
        <div class="catpick">
          ${CATEGORIES.map((c) => `<button type="button" class="catpick-btn${selectedCat === c.id ? ' active' : ''}" data-cat="${c.id}" style="--c:${c.color};--tc:${c.text}">${c.name}</button>`).join('')}
        </div>
      </div>
      <div>
        <label>餐次（可多选）*</label>
        <div class="mealpick">
          ${MEALS.map((m) => `<button type="button" class="mealpick-btn${selectedMeals.includes(m.id) ? ' active' : ''}" data-meal="${m.id}">${m.name}</button>`).join('')}
        </div>
      </div>
      <button class="btn primary" id="a-save" type="button">保存</button>
    </div>
  `;

  root.querySelectorAll('.catpick-btn').forEach((btn) => {
    btn.onclick = () => {
      selectedCat = btn.dataset.cat;
      root.querySelectorAll('.catpick-btn').forEach((b) => b.classList.toggle('active', b === btn));
    };
  });

  root.querySelectorAll('.mealpick-btn').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.meal;
      if (selectedMeals.includes(id)) {
        if (selectedMeals.length === 1) return;
        selectedMeals = selectedMeals.filter((x) => x !== id);
      } else {
        selectedMeals.push(id);
      }
      root.querySelectorAll('.mealpick-btn').forEach((b) => b.classList.toggle('active', selectedMeals.includes(b.dataset.meal)));
    };
  });

  root.querySelector('#a-save').onclick = () => {
    const name = root.querySelector('#a-name').value;
    if (isEdit) {
      const updated = updateItem(item.id, name, selectedCat, selectedMeals);
      if (!updated) { alert('保存失败：请检查菜名、分类和餐次'); return; }
      location.hash = '#/menu';
    } else {
      const created = createItem(name, selectedCat, selectedMeals);
      if (!created) { alert('保存失败：请检查菜名、分类和餐次'); return; }
      addContext = null;
      location.hash = '#/';
    }
  };
}

function route() {
  const root = document.getElementById('app');
  const hash = location.hash || '#/';
  window.scrollTo(0, 0);

  if (hash === '#/' || hash === '') return renderHome(root);
  if (hash === '#/summary') return renderSummary(root);
  if (hash === '#/menu') return renderMenu(root);
  if (hash === '#/new') return renderDishForm(root, null);

  let m = hash.match(/^#\/edit\/(.+)$/);
  if (m) {
    const item = data.items.find((i) => i.id === m[1]);
    if (item) return renderDishForm(root, item);
    location.hash = '#/menu';
    return;
  }

  location.hash = '#/';
}

window.addEventListener('hashchange', route);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

route();
