// Small helpers for building HTML.

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Escaped text with **bold**.
export const fmt = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

// Paragraphs; consecutive lines starting "• " become one list.
export function paras(list) {
  let out = '';
  let items = [];
  const flush = () => {
    if (items.length) out += `<ul>${items.map((i) => `<li>${fmt(i)}</li>`).join('')}</ul>`;
    items = [];
  };
  for (const p of list) {
    if (p.startsWith('• ')) items.push(p.slice(2));
    else {
      flush();
      out += `<p>${fmt(p)}</p>`;
    }
  }
  flush();
  return out;
}

export const icon = {
  more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  close: '<svg viewBox="0 0 24 24" aria-hidden="true" class="stroke"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true" class="stroke"><path d="M15 5l-7 7 7 7"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true" class="stroke"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
};

export const minutes = (n) => `${n}\u00a0min`;

export function longDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
}
export function shortDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

let toastTimer = 0;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
