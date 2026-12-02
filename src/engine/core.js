// Pure logic, no DOM: dates, progress, spaced review, saved data.
import { LESSONS, lessonById, quizById } from './lessons.js';

export const VERSION = '1.0.0';

// ---------- dates (local calendar days as 'YYYY-MM-DD') ----------

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (key, n) => {
  const d = parse(key);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};
export const isDayKey = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dayKey(parse(s)) === s;

// ---------- saved data ----------

export const fresh = () => ({
  v: 1,
  done: {},      // lessonId → ['YYYY-MM-DD', …] each time it was finished
  cards: {},     // quizId → { box, due } for spaced review
  journal: [],   // { id, lesson, q, text, at }
  days: [],      // days with a finished lesson or review, sorted
  resume: null,  // { id, idx } an unfinished lesson
});

// Load anything (old, partial, hand-edited) into a valid state. Unknown bits are dropped.
export function validate(raw) {
  const s = fresh();
  if (!raw || typeof raw !== 'object') return s;
  if (raw.done && typeof raw.done === 'object') {
    for (const [id, list] of Object.entries(raw.done)) {
      if (!lessonById(id) || !Array.isArray(list)) continue;
      const days = list.filter(isDayKey);
      if (days.length) s.done[id] = days;
    }
  }
  if (raw.cards && typeof raw.cards === 'object') {
    for (const [id, c] of Object.entries(raw.cards)) {
      if (!quizById(id) || !c || !isDayKey(c.due)) continue;
      const box = Number.isInteger(c.box) ? Math.min(Math.max(c.box, 0), INTERVALS.length - 1) : 0;
      s.cards[id] = { box, due: c.due };
    }
  }
  if (Array.isArray(raw.journal)) {
    for (const e of raw.journal) {
      if (!e || typeof e.text !== 'string' || !e.text.trim() || typeof e.at !== 'string') continue;
      s.journal.push({
        id: typeof e.id === 'string' && e.id ? e.id : uid(),
        lesson: typeof e.lesson === 'string' ? e.lesson : '',
        q: typeof e.q === 'string' ? e.q : '',
        text: e.text,
        at: e.at,
      });
    }
  }
  if (Array.isArray(raw.days)) s.days = [...new Set(raw.days.filter(isDayKey))].sort();
  const r = raw.resume;
  const l = r && lessonById(r.id);
  if (l && Number.isInteger(r.idx) && r.idx > 0 && r.idx < l.cards.length) s.resume = { id: r.id, idx: r.idx };
  return s;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// ---------- progress ----------

export const isDone = (s, id) => Boolean(s.done[id] && s.done[id].length);
export const doneCount = (s) => LESSONS.filter((l) => isDone(s, l.id)).length;

// The first lesson, in order, not finished yet. null once all are done.
export const nextLesson = (s) => LESSONS.find((l) => !isDone(s, l.id)) || null;

export function finishLesson(s, id, today) {
  s.done[id] = [...(s.done[id] || []), today];
  markDay(s, today);
  if (s.resume && s.resume.id === id) s.resume = null;
}

export function markDay(s, today) {
  if (!s.days.includes(today)) s.days = [...s.days, today].sort();
}

// Days in a row with a lesson or review, ending today, or yesterday if today has none yet.
export function streak(days, today) {
  const set = new Set(days);
  let d = set.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (set.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

// Days with practice in the 7 days ending today.
export const lastSevenDays = (days, today) => {
  const from = addDays(today, -6);
  return days.filter((d) => d >= from && d <= today).length;
};

// ---------- spaced review (Leitner boxes) ----------
// Right moves a question up a box and pushes it further out; wrong sends it back to box 0, due tomorrow.

export const INTERVALS = [1, 3, 7, 14, 30];

export function answer(s, qid, right, today) {
  const prev = s.cards[qid];
  const box = right ? (prev ? Math.min(prev.box + 1, INTERVALS.length - 1) : 0) : 0;
  s.cards[qid] = { box, due: addDays(today, INTERVALS[box]) };
  return s.cards[qid];
}

// Questions due today or earlier, most overdue first, then lowest box.
export function dueQuestions(s, today, limit = 5) {
  return Object.entries(s.cards)
    .filter(([id, c]) => c.due <= today && quizById(id))
    .sort(([, a], [, b]) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.box - b.box))
    .slice(0, limit)
    .map(([id]) => id);
}
