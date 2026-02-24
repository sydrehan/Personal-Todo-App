// Personal Todo List - minimal, readable, and interview-friendly
const STORAGE = 'todos-v1';
const THEME_KEY = 'theme-v1';

const form = document.querySelector('#todo-form');
const input = document.querySelector('#todo-input');
const categorySelect = document.querySelector('#category-select');
const list = document.querySelector('#todo-list');
const searchInput = document.querySelector('#search-input');
const themeToggle = document.querySelector('#theme-toggle');
const counterTotal = document.querySelector('#counter-total');
const counterCompleted = document.querySelector('#counter-completed');
const counterRemaining = document.querySelector('#counter-remaining');

const get = () => { try { return JSON.parse(localStorage.getItem(STORAGE)) || []; } catch { return []; } };
const set = items => localStorage.setItem(STORAGE, JSON.stringify(items));

// helpers
function fmtDate(iso) { return new Date(iso).toLocaleString(); }
function escapeHtml(s) { if (typeof s !== 'string') return ''; return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

// create task node and attach basic drag and event handlers
function createNode(task) {
  const li = document.createElement('li');
  li.className = 'todo-item';
  li.draggable = true;
  li.dataset.id = task.id;

  li.innerHTML = `
    <div class="todo-left">
      <button type="button" class="checkbox${task.completed ? ' checked' : ''}">${task.completed ? '✓' : ''}</button>
      <div style="min-width:0">
        <div class="todo-main">
          <span class="todo-text ${task.completed ? 'completed' : ''}">${escapeHtml(task.text)}</span>
          <span class="todo-cat">${escapeHtml(task.category)}</span>
        </div>
        <div class="todo-meta">${fmtDate(task.created)}</div>
      </div>
    </div>
    <div class="actions">
      <button type="button" class="btn ghost edit">Edit</button>
      <button type="button" class="btn ghost delete">Delete</button>
    </div>
  `;

  // events
  li.querySelector('.checkbox').addEventListener('click', () => toggle(task.id));
  li.querySelector('.delete').addEventListener('click', () => remove(task.id));
  li.querySelector('.edit').addEventListener('click', () => enterEdit(task.id, li));

  // simple drag handlers
  li.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', task.id); li.classList.add('dragging'); });
  li.addEventListener('dragend', () => li.classList.remove('dragging'));

  return li;
}

// render tasks (with optional filter)
function render(filter = '') {
  const items = get();
  const term = filter.trim().toLowerCase();
  list.innerHTML = '';

  const frag = document.createDocumentFragment();
  items.forEach(task => {
    const target = (term === '') || task.text.toLowerCase().includes(term) || task.category.toLowerCase().includes(term);
    if (target) frag.appendChild(createNode(task));
  });

  if (!frag.children.length) {
    const p = document.createElement('p');
    p.style.color = 'var(--muted)';
    p.style.margin = '6px 0 0';
    p.textContent = 'No tasks yet — add one above.';
    list.appendChild(p);
  } else {
    list.appendChild(frag);
  }

  updateCounters();
}

function updateCounters() {
  const items = get();
  const total = items.length;
  const completed = items.filter(x => x.completed).length;
  counterTotal.textContent = total;
  counterCompleted.textContent = completed;
  counterRemaining.textContent = total - completed;
}

// create and save new task
function addTask(text, category) {
  const t = text.trim();
  if (!t) return false;
  const items = get();
  items.unshift({ id: Date.now().toString(), text: t, category: category || 'Other', completed: false, created: new Date().toISOString() });
  set(items);
  render(searchInput.value);
  return true;
}

function toggle(id) {
  const items = get();
  const i = items.findIndex(x => x.id === id);
  if (i === -1) return;
  items[i].completed = !items[i].completed;
  set(items);
  render(searchInput.value);
}

function remove(id) {
  set(get().filter(x => x.id !== id));
  render(searchInput.value);
}

function enterEdit(id, li) {
  const span = li.querySelector('.todo-text');
  const editBtn = li.querySelector('.edit');
  const old = span.textContent;
  const inputEl = document.createElement('input');
  inputEl.type = 'text';
  inputEl.className = 'edit-input';
  inputEl.value = old;

  // also allow editing category
  const catSpan = li.querySelector('.todo-cat');
  const selectEl = document.createElement('select');
  selectEl.className = 'edit-select';
  ['Personal','Work','Study','Other'].forEach(v => {
    const o = document.createElement('option'); o.value = v; o.textContent = v; selectEl.appendChild(o);
  });
  // set current category
  const task = get().find(x => x.id === id) || {};
  selectEl.value = task.category || 'Other';

  // replace nodes
  span.replaceWith(inputEl);
  if (catSpan) catSpan.replaceWith(selectEl);
  inputEl.focus();
  editBtn.textContent = 'Save';

  function finish(save) {
    const items = get();
    const idx = items.findIndex(x => x.id === id);
    if (idx === -1) return;
    if (save) {
      const v = inputEl.value.trim();
      const newCat = selectEl ? selectEl.value : items[idx].category;
      if (v) items[idx].text = v;
      items[idx].category = newCat || 'Other';
    }
    set(items);
    render(searchInput.value);
  }

  editBtn.onclick = () => finish(true);
  inputEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
}

// reorder storage based on DOM order after a drop
function syncOrderFromDOM() {
  const ids = Array.from(list.querySelectorAll('.todo-item')).map(li => li.dataset.id);
  const items = get();
  const ordered = ids.map(id => items.find(x => x.id === id)).filter(Boolean);
  set(ordered.concat(items.filter(i => !ids.includes(i.id))));
}

// simple drop handling on list container
list.addEventListener('dragover', (e) => { e.preventDefault(); const after = getDragAfterElement(e.clientY); const dragging = document.querySelector('.dragging'); if (!dragging) return; if (after == null) list.appendChild(dragging); else list.insertBefore(dragging, after); });
list.addEventListener('drop', () => { syncOrderFromDOM(); updateCounters(); });

function getDragAfterElement(y) {
  const draggableElements = [...list.querySelectorAll('.todo-item:not(.dragging)')];
  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closest.offset) return { offset: offset, element: child };
    return closest;
  }, { offset: Number.NEGATIVE_INFINITY }).element || null;
}

// theme handling
function applyTheme(theme) { document.body.classList.toggle('dark', theme === 'dark'); themeToggle.textContent = theme === 'dark' ? 'Light' : 'Dark'; localStorage.setItem(THEME_KEY, theme); }
themeToggle.addEventListener('click', () => { const current = document.body.classList.contains('dark') ? 'dark' : 'light'; applyTheme(current === 'dark' ? 'light' : 'dark'); });
const savedTheme = localStorage.getItem(THEME_KEY) || 'light'; applyTheme(savedTheme);

// search handling
searchInput.addEventListener('input', (e) => render(e.target.value));

// form submit
form.addEventListener('submit', (e) => { e.preventDefault(); if (addTask(input.value, categorySelect.value)) input.value = ''; input.focus(); });

// init
document.addEventListener('DOMContentLoaded', () => render());
