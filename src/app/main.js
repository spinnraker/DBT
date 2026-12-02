// Start-up, rendering and every button.
import { validate, fresh, dueQuestions, dayKey, uid } from '../engine/index.js';
import { S, load, save, onRender, render } from './store.js';
import { view, sheet } from './views.js';
import { startLesson, startReview, startQuick, close, next, back, pick, setDraft, togglePractice } from './player.js';
import { toast } from './ui.js';

const app = document.getElementById('app');
const sheetEl = document.getElementById('sheet');

onRender(() => {
  app.innerHTML = view();
  if (S.sheet) {
    sheetEl.innerHTML = `<div class="sheet-inner">${sheet()}</div>`;
    sheetEl.hidden = false;
  } else {
    sheetEl.hidden = true;
    sheetEl.innerHTML = '';
  }
});

const openSheet = (s) => {
  S.sheet = s;
  render();
  const first = sheetEl.querySelector('textarea, h2');
  if (first) first.focus();
};
const closeSheet = () => { S.sheet = null; render(); };

const actions = {
  tab: (b) => { S.tab = b.dataset.tab; render(); window.scrollTo(0, 0); },
  lesson: (b) => startLesson(b.dataset.id),
  review: () => startReview(dueQuestions(S.data, dayKey(), 5)),
  quick: () => startQuick(),
  close: () => close(),
  next: () => next(),
  back: () => back(),
  pick: (b) => pick(Number(b.dataset.i)),
  practice: () => togglePractice(),
  reload: () => location.reload(),

  settings: () => openSheet({ kind: 'settings' }),
  'close-sheet': () => closeSheet(),
  write: () => openSheet({ kind: 'entry', id: null }),
  entry: (b) => openSheet({ kind: 'entry', id: b.dataset.id }),
  'save-entry': () => {
    const text = document.getElementById('entry-text').value.trim();
    const e = S.data.journal.find((x) => x.id === S.sheet.id);
    if (!text) return toast('Write something first, or close');
    if (e) e.text = text;
    else S.data.journal.push({ id: uid(), lesson: '', q: '', text, at: new Date().toISOString() });
    save();
    closeSheet();
    toast('Saved');
  },
  'delete-entry': () => {
    S.data.journal = S.data.journal.filter((x) => x.id !== S.sheet.id);
    save();
    closeSheet();
    toast('Entry deleted');
  },
  export: () => {
    const blob = new Blob([JSON.stringify(S.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dial-backup-${dayKey()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  import: () => document.getElementById('import-file').click(),
  reset: () => openSheet({ kind: 'reset' }),
  'reset-yes': () => {
    S.data = fresh();
    save();
    closeSheet();
    toast('Everything reset');
  },
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const fn = actions[b.dataset.act];
  if (fn) fn(b);
});

document.addEventListener('input', (e) => {
  if (e.target.id === 'reflect') setDraft(e.target.value);
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (S.sheet) closeSheet();
  else if (S.player) close();
});

// Tap outside a sheet to close it.
sheetEl.addEventListener('click', (e) => { if (e.target === sheetEl) closeSheet(); });

document.getElementById('import-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = validate(JSON.parse(await file.text()));
    S.data = data;
    save();
    closeSheet();
    toast('Backup imported');
  } catch (err) {
    toast('That file isn’t a Dial backup');
  }
});

// Another tab changed the data: pick it up.
window.addEventListener('storage', (e) => {
  if (e.key === 'dial:v1' && !S.player) { load(); render(); }
});

// A new day (the app left open overnight) should show what's due.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !S.player) render(); });

load();
render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const had = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had) { S.updated = true; if (!S.player) render(); }
  });
}
