// Plays a lesson, a review or a quick skill: one card at a time, full screen.
import {
  lessonById, quizById, MODULES, LESSONS, dayKey, finishLesson, markDay, answer, streak, nextLesson, breathSeconds, uid,
} from '../engine/index.js';
import { S, save, render } from './store.js';
import { esc, fmt, paras, icon, toast } from './ui.js';

const el = () => document.getElementById('player');

// ---------- starting ----------

export function startLesson(id) {
  const l = lessonById(id);
  if (!l) return;
  const r = S.data.resume;
  const idx = r && r.id === id ? r.idx : 0;
  open({ kind: 'lesson', id, title: l.title, module: l.module, cards: [...l.cards, { t: 'done' }] }, idx);
}

export function startReview(ids) {
  const cards = ids.map(quizById).filter(Boolean);
  if (!cards.length) return;
  open({ kind: 'review', title: 'Quick review', cards: [...cards, { t: 'done' }] }, 0);
}

const QUICK = [
  { t: 'read', h: 'STOP', p: [
    '• **S**top. Freeze. Don’t act yet.',
    '• **T**ake a step back. Breathe.',
    '• **O**bserve. What’s happening inside you and around you?',
    '• **P**roceed mindfully. What will make this better, not worse?',
    'If you might hurt yourself or someone else, call or text **988** (US) or your local emergency number now.',
  ] },
  { t: 'breathe', h: 'Paced breathing', in: 4, hold: 0, out: 6, rounds: 12, p: [
    'In for 4, out for 6, for two minutes. Or splash cold water on your face, holding your breath, for 30 seconds.',
  ] },
  { t: 'done' },
];

export function startQuick() {
  open({ kind: 'quick', title: 'Need a skill now', cards: QUICK }, 0);
}

function open(play, idx) {
  S.player = { ...play, idx, picked: {}, order: {}, right: 0, asked: 0, draft: '', run: null };
  el().hidden = false;
  document.body.classList.add('locked');
  draw();
}

// ---------- moving ----------

export function close() {
  const P = S.player;
  if (!P) return;
  stopPractice();
  if (P.kind === 'lesson' && P.cards[P.idx].t !== 'done' && P.idx > 0) toast('Saved your place');
  S.player = null;
  el().hidden = true;
  el().innerHTML = '';
  document.body.classList.remove('locked');
  render();
}

export function next() {
  const P = S.player;
  const card = P.cards[P.idx];
  if (card.t === 'quiz' && P.picked[P.idx] === undefined) return;
  if (card.t === 'done') return close();
  if (card.t === 'reflect') {
    const text = P.draft.trim();
    if (text) {
      S.data.journal.push({ id: uid(), lesson: P.id || '', q: card.q, text, at: new Date().toISOString() });
      toast('Saved to your journal');
    }
    P.draft = '';
  }
  stopPractice();
  P.idx++;
  if (P.cards[P.idx].t === 'done') arrive();
  else if (P.kind === 'lesson') S.data.resume = { id: P.id, idx: P.idx };
  save();
  draw();
}

export function back() {
  const P = S.player;
  if (P.idx === 0 || P.cards[P.idx].t === 'done') return;
  stopPractice();
  P.idx--;
  if (P.kind === 'lesson') S.data.resume = P.idx > 0 ? { id: P.id, idx: P.idx } : null;
  save();
  draw();
}

// Reached the last card.
function arrive() {
  const P = S.player;
  const today = dayKey();
  if (P.kind === 'lesson') finishLesson(S.data, P.id, today);
  else if (P.kind === 'review') markDay(S.data, today);
}

export function pick(i) {
  const P = S.player;
  const card = P.cards[P.idx];
  if (card.t !== 'quiz' || P.picked[P.idx] !== undefined) return;
  P.picked[P.idx] = i;
  const right = i === card.a;
  P.asked++;
  if (right) P.right++;
  if (P.kind !== 'quick') answer(S.data, card.id, right, dayKey());
  save();
  draw();
}

export function setDraft(text) {
  const P = S.player;
  P.draft = text;
  const btn = el().querySelector('[data-act="next"]');
  if (btn) btn.textContent = text.trim() ? 'Save and continue' : 'Skip';
}

// ---------- drawing ----------

function draw() {
  const P = S.player;
  const card = P.cards[P.idx];
  const steps = P.cards.length - 1;
  const bar = P.cards.slice(0, -1).map((_, i) => `<i class="${i < P.idx ? 'on' : ''}${i === P.idx ? ' now' : ''}"></i>`).join('');
  const mod = P.module ? MODULES.find((m) => m.id === P.module).title : '';
  el().innerHTML = `
    <div class="player-inner">
      <header class="p-top">
        <button class="icon-btn" data-act="close" aria-label="Close">${icon.close}</button>
        <div class="p-title">${esc(P.title)}</div>
        <span class="icon-btn" aria-hidden="true"></span>
      </header>
      ${card.t === 'done' ? '' : `<div class="bar" role="progressbar" aria-valuemin="1" aria-valuemax="${steps}" aria-valuenow="${P.idx + 1}" aria-label="Card ${P.idx + 1} of ${steps}">${bar}</div>`}
      <section class="card card-${card.t}">
        ${card.t === 'done' ? '' : `<div class="kicker">${kicker(card, mod)}</div>`}
        ${body(card, P)}
      </section>
      <footer class="p-foot">
        ${P.idx > 0 && card.t !== 'done' ? `<button class="ghost" data-act="back" aria-label="Back">${icon.back}</button>` : ''}
        ${primary(card, P)}
      </footer>
    </div>`;
  el().scrollTop = 0;
  const ta = el().querySelector('textarea');
  if (ta) ta.value = P.draft;
  const h = el().querySelector('h2');
  if (h) h.focus({ preventScroll: true });
}

function kicker(card, mod) {
  if (card.t === 'quiz') return 'Question';
  if (card.t === 'reflect') return 'Reflect';
  if (card.t === 'timer' || card.t === 'breathe') return 'Practice';
  return esc(mod || 'Skill');
}

function body(card, P) {
  if (card.t === 'read') return `<h2 tabindex="-1">${esc(card.h)}</h2><div class="prose">${paras(card.p)}</div>`;
  if (card.t === 'timer' || card.t === 'breathe') return practiceBody(card);
  if (card.t === 'quiz') return quizBody(card, P);
  if (card.t === 'reflect') {
    return `<h2 tabindex="-1">${esc(card.q)}</h2>
      <textarea id="reflect" rows="7" placeholder="Write as much or as little as you like" aria-label="${esc(card.q)}"></textarea>
      <p class="hint">Saved to your journal. Only on this device.</p>`;
  }
  return doneBody(P);
}

function primary(card, P) {
  if (card.t === 'quiz' && P.picked[P.idx] === undefined) return '<button class="primary" disabled>Choose an answer</button>';
  if (card.t === 'reflect') return `<button class="primary" data-act="next">${P.draft.trim() ? 'Save and continue' : 'Skip'}</button>`;
  if (card.t === 'done') return '<button class="primary" data-act="next">Done</button>';
  const last = P.cards[P.idx + 1].t === 'done';
  return `<button class="primary" data-act="next">${last ? 'Finish' : 'Continue'}</button>`;
}

// Quiz options are shuffled once per card, so reviews test the idea, not its position.
function quizBody(card, P) {
  if (!P.order[P.idx]) P.order[P.idx] = shuffle(card.opts.map((_, i) => i));
  const picked = P.picked[P.idx];
  const answered = picked !== undefined;
  const opts = P.order[P.idx].map((i) => {
    let cls = 'opt';
    if (answered && i === card.a) cls += ' right';
    else if (answered && i === picked) cls += ' wrong';
    return `<button class="${cls}" data-act="pick" data-i="${i}" ${answered ? 'disabled' : ''}>
      <span>${esc(card.opts[i])}</span>${answered && i === card.a ? icon.check : ''}</button>`;
  }).join('');
  const from = P.kind === 'review' ? lessonById(card.lesson) : null;
  return `<h2 tabindex="-1">${esc(card.q)}</h2>
    ${from ? `<p class="from">From ${esc(from.title)}</p>` : ''}
    <div class="opts" role="group" aria-label="Answers">${opts}</div>
    ${answered ? `<div class="why" role="status"><b>${picked === card.a ? 'Right.' : 'Not quite.'}</b> ${fmt(card.why)}</div>` : ''}`;
}

function doneBody(P) {
  const today = dayKey();
  const days = streak(S.data.days, today);
  if (P.kind === 'quick') {
    return `<div class="finish"><h2 tabindex="-1">You got through that moment.</h2>
      <p>Using a skill when it’s hard is the practice. If things are still too much, reach out to someone you trust, or call or text <b>988</b>.</p></div>`;
  }
  const score = P.asked ? `<div class="stat"><b>${P.right}/${P.asked}</b><span>right</span></div>` : '';
  const streakStat = `<div class="stat"><b>${days}</b><span>day${days === 1 ? '' : 's'} in a row</span></div>`;
  if (P.kind === 'review') {
    return `<div class="finish"><h2 tabindex="-1">Review done</h2>
      <p>Questions you got right come back later; ones you missed come back tomorrow.</p>
      <div class="stats">${score}${streakStat}</div></div>`;
  }
  const nl = nextLesson(S.data);
  return `<div class="finish"><h2 tabindex="-1">Lesson done</h2>
    <p>Another skill in your toolkit. Its questions come back in Quick review tomorrow, to help it stick.</p>
    <div class="stats">${score}${streakStat}<div class="stat"><b>${LESSONS.filter((l) => S.data.done[l.id]).length}/${LESSONS.length}</b><span>lessons</span></div></div>
    ${nl ? `<p class="up">Up next: <b>${esc(nl.title)}</b></p>` : '<p class="up">That’s every lesson. Keep reviewing, and redo any lesson whenever you like.</p>'}
  </div>`;
}

const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// ---------- timed practice ----------

function practiceBody(card) {
  const total = card.t === 'breathe' ? breathSeconds(card) : card.s;
  const visual = card.t === 'breathe'
    ? `<div class="breath" aria-hidden="true"><div class="orb"></div><div class="orb-text"><b class="phase">Ready</b><span class="count"></span></div></div>`
    : `<div class="breath" aria-hidden="true"><div class="orb still"></div><div class="orb-text"><b class="phase clock">${clock(total)}</b><span class="count"></span></div></div>`;
  return `<h2 tabindex="-1">${esc(card.h)}</h2>
    <div class="prose">${paras(card.p)}</div>
    ${visual}
    <p class="status" role="status">${card.t === 'breathe' ? `${clock(total)} · ${card.rounds} breaths` : 'Start when you’re ready'}</p>
    <button class="pill go" data-act="practice">Start</button>`;
}

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function togglePractice() {
  const P = S.player;
  if (P.run) {
    stopPractice();
    setText('.status', 'Stopped. Start again any time, or continue.');
    return;
  }
  const card = P.cards[P.idx];
  const segs = [];
  if (card.t === 'breathe') {
    for (let r = 0; r < card.rounds; r++) {
      segs.push({ k: 'in', d: card.in, r });
      if (card.hold) segs.push({ k: 'hold', d: card.hold, r });
      segs.push({ k: 'out', d: card.out, r });
    }
  } else {
    segs.push({ k: 'time', d: card.s, r: 0 });
  }
  const total = segs.reduce((n, s) => n + s.d, 0);
  unlockAudio();
  P.run = { segs, total, card, t0: performance.now(), seg: -1, timer: setInterval(tick, 100) };
  wake(true);
  const btn = el().querySelector('[data-act="practice"]');
  btn.textContent = 'Stop';
  tick();
}

function tick() {
  const P = S.player;
  const run = P && P.run;
  if (!run) return;
  const t = (performance.now() - run.t0) / 1000;
  if (t >= run.total) {
    stopPractice();
    chime();
    const orb = el().querySelector('.orb');
    if (orb) { orb.style.transition = 'transform 1.2s ease'; orb.style.transform = ''; }
    setText('.phase', 'Done');
    setText('.count', '');
    setText('.status', 'Nicely done. Continue when you’re ready.');
    const btn = el().querySelector('[data-act="practice"]');
    if (btn) btn.textContent = 'Again';
    return;
  }
  let acc = 0;
  let i = 0;
  while (i < run.segs.length - 1 && acc + run.segs[i].d <= t) acc += run.segs[i++].d;
  const seg = run.segs[i];
  const left = Math.ceil(seg.d - (t - acc));
  if (seg.k === 'time') {
    setText('.phase', clock(Math.ceil(run.total - t)));
    if (run.seg === -1) setText('.status', 'Take your time');
  } else {
    if (i !== run.seg) {
      const orb = el().querySelector('.orb');
      if (orb && seg.k !== 'hold') {
        orb.style.transition = `transform ${seg.d}s ease-in-out`;
        orb.style.transform = seg.k === 'in' ? 'scale(1)' : 'scale(.5)';
      }
      const word = seg.k === 'in' ? run.card.inWord : seg.k === 'out' ? run.card.outWord : '';
      setText('.phase', word ? `“${word}”` : { in: 'Breathe in', hold: 'Hold', out: 'Breathe out' }[seg.k]);
      setText('.status', `Breath ${seg.r + 1} of ${run.card.rounds}`);
    }
    setText('.count', String(left));
  }
  run.seg = i;
}

export function stopPractice() {
  const P = S.player;
  if (!P || !P.run) return;
  clearInterval(P.run.timer);
  P.run = null;
  wake(false);
  const btn = el().querySelector('[data-act="practice"]');
  if (btn) btn.textContent = 'Start';
}

function setText(sel, text) {
  const n = el().querySelector(sel);
  if (n) n.textContent = text;
}

// Keep the screen on while a practice runs.
let lock = null;
async function wake(on) {
  try {
    if (on && 'wakeLock' in navigator) lock = await navigator.wakeLock.request('screen');
    else if (!on && lock) { await lock.release(); lock = null; }
  } catch (e) { /* not allowed here; fine */ }
}

// A soft bell when a practice ends.
let ctx = null;
function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx && AC) ctx = new AC();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  } catch (e) { ctx = null; }
}
function chime() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const [f, delay] of [[660, 0], [990, 0.18]]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + delay);
    g.gain.exponentialRampToValueAtTime(0.25, t + delay + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 1.4);
    o.connect(g).connect(ctx.destination);
    o.start(t + delay);
    o.stop(t + delay + 1.5);
  }
}
