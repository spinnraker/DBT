// The three tabs (Today, Lessons, Journal) and the sheets.
import {
  MODULES, LESSONS, lessonById, lessonMinutes, nextLesson, isDone, doneCount, dueQuestions, streak, lastSevenDays,
  dayKey, VERSION,
} from '../engine/index.js';
import { S } from './store.js';
import { esc, icon, minutes, longDate, shortDate } from './ui.js';

export function view() {
  const tabs = [['today', 'Today'], ['lessons', 'Lessons'], ['journal', 'Journal']];
  return `
    <header class="top">
      <nav class="tabs" aria-label="Sections">
        ${tabs.map(([id, name]) => `<button class="tab" data-act="tab" data-tab="${id}" ${S.tab === id ? 'aria-current="page"' : ''}>${name}</button>`).join('')}
      </nav>
      <button class="icon-btn" data-act="settings" aria-label="Settings">${icon.more}</button>
    </header>
    ${S.updated ? '<div class="banner"><span><b>Dial updated.</b> Reload to use the new version.</span><button class="pill" data-act="reload">Reload</button></div>' : ''}
    ${S.tab === 'today' ? today() : S.tab === 'lessons' ? lessons() : journal()}`;
}

// ---------- Today ----------

function today() {
  const d = S.data;
  const key = dayKey();
  const r = d.resume && lessonById(d.resume.id);
  const nl = nextLesson(d);
  const due = dueQuestions(d, key, 5);
  const days = streak(d.days, key);
  const week = lastSevenDays(d.days, key);
  const upcoming = Object.values(d.cards).map((c) => c.due).filter((x) => x > key).sort()[0];

  const mod = (l) => MODULES.find((m) => m.id === l.module).title;
  const pos = (l) => LESSONS.indexOf(l) + 1;

  let main;
  if (r) {
    main = `<article class="hero">
      <div class="kicker">Pick up where you left off</div>
      <h2>${esc(r.title)}</h2>
      <p>${esc(r.blurb)} · card ${d.resume.idx + 1} of ${r.cards.length}</p>
      <button class="primary" data-act="lesson" data-id="${r.id}">Resume</button>
    </article>`;
  } else if (nl) {
    main = `<article class="hero">
      <div class="kicker">${esc(mod(nl))} · Lesson ${pos(nl)} of ${LESSONS.length}</div>
      <h2>${esc(nl.title)}</h2>
      <p>${esc(nl.blurb)} · ${minutes(lessonMinutes(nl))}</p>
      <button class="primary" data-act="lesson" data-id="${nl.id}">${doneCount(d) ? 'Start lesson' : 'Start your first lesson'}</button>
    </article>`;
  } else {
    main = `<article class="hero">
      <div class="kicker">All ${LESSONS.length} lessons done</div>
      <h2>Keep it fresh</h2>
      <p>Skills fade without use. Review what’s due, and redo any lesson from the Lessons tab.</p>
    </article>`;
  }

  let review;
  if (due.length) {
    review = `<button class="row-card" data-act="review">
      <div><b>Quick review</b><span>${due.length} question${due.length === 1 ? '' : 's'} due · about ${Math.max(1, Math.round(due.length * 30 / 60))} min</span></div>
      <span class="go-chip">Start</span></button>`;
  } else if (upcoming) {
    review = `<div class="row-card quiet"><div><b>Quick review</b><span>Nothing due. Next questions come back ${shortDate(upcoming)}.</span></div></div>`;
  } else {
    review = '';
  }

  return `
    <div class="date">${esc(longDate(key))}</div>
    <h1>Today</h1>
    ${main}
    ${review}
    <div class="stats home-stats">
      <div class="stat"><b>${days}</b><span>day${days === 1 ? '' : 's'} in a row</span></div>
      <div class="stat"><b>${week}</b><span>of the last 7</span></div>
      <div class="stat"><b>${doneCount(d)}/${LESSONS.length}</b><span>lessons</span></div>
    </div>
    <button class="sos" data-act="quick"><b>Need a skill now?</b><span>STOP and paced breathing, straight away</span></button>`;
}

// ---------- Lessons ----------

function lessons() {
  const d = S.data;
  return `
    <h1 class="page-h">Lessons</h1>
    <p class="sub">${doneCount(d)} of ${LESSONS.length} done · 5–10 minutes each</p>
    ${MODULES.map((m) => {
      const list = LESSONS.filter((l) => l.module === m.id);
      const n = list.filter((l) => isDone(d, l.id)).length;
      return `<section class="sec">
        <div class="sec-head"><h2>${esc(m.title)}</h2><span class="sec-meta">${n}/${list.length}</span></div>
        ${list.map((l) => {
          const done = isDone(d, l.id);
          const here = d.resume && d.resume.id === l.id;
          return `<button class="lesson" data-act="lesson" data-id="${l.id}">
            <span class="mark ${done ? 'done' : ''}">${done ? icon.check : LESSONS.indexOf(l) + 1}</span>
            <span class="lesson-body"><b>${esc(l.title)}</b><span>${esc(l.blurb)}</span></span>
            <span class="lesson-meta">${here ? 'In progress' : minutes(lessonMinutes(l))}</span>
          </button>`;
        }).join('')}
      </section>`;
    }).join('')}`;
}

// ---------- Journal ----------

function journal() {
  const list = [...S.data.journal].sort((a, b) => (a.at < b.at ? 1 : -1));
  return `
    <div class="day-head"><h1 class="page-h">Journal</h1><button class="pill" data-act="write">Write</button></div>
    <p class="sub">Your reflections from each lesson. They stay on this device.</p>
    ${list.length ? list.map((e) => {
      const l = lessonById(e.lesson);
      return `<article class="entry">
        <div class="entry-head">
          <span>${esc(shortDate(dayKey(new Date(e.at))))}${l ? ` · ${esc(l.title)}` : ''}</span>
          <button class="more" data-act="entry" data-id="${esc(e.id)}" aria-label="Edit entry">${icon.more}</button>
        </div>
        ${e.q ? `<p class="entry-q">${esc(e.q)}</p>` : ''}
        <p class="entry-text">${esc(e.text)}</p>
      </article>`;
    }).join('') : '<div class="empty">Nothing here yet. Each lesson ends with a short reflection, and what you write lands here.</div>'}`;
}

// ---------- sheets ----------

export function sheet() {
  const s = S.sheet;
  if (!s) return '';
  if (s.kind === 'settings') {
    return `
      <div class="sheet-head"><h2 id="sheet-title">Dial</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${icon.close}</button></div>
      <div class="prose">
        <p>DBT skills in 5–10 minute lessons: mindfulness, distress tolerance, emotion regulation and interpersonal effectiveness.</p>
        <p><b>Dial teaches skills. It isn’t therapy and it isn’t a crisis service.</b> If you might hurt yourself, call or text <b>988</b> (US), or your local emergency number. DBT works best alongside a trained therapist.</p>
        <p>Everything you do and write stays on this device. Export a backup to keep a copy.</p>
      </div>
      <div class="list">
        <button class="list-row" data-act="export">Export backup</button>
        <button class="list-row" data-act="import">Import backup</button>
        <button class="list-row danger" data-act="reset">Reset all progress…</button>
      </div>
      <p class="version">Version ${VERSION}</p>`;
  }
  if (s.kind === 'entry') {
    const e = S.data.journal.find((x) => x.id === s.id);
    return `
      <div class="sheet-head"><h2 id="sheet-title">${e ? 'Edit entry' : 'New entry'}</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${icon.close}</button></div>
      ${e && e.q ? `<p class="entry-q">${esc(e.q)}</p>` : ''}
      <textarea id="entry-text" rows="9" aria-label="Entry" placeholder="What’s on your mind?">${esc(e ? e.text : '')}</textarea>
      <div class="sheet-actions">
        <button class="primary" data-act="save-entry">Save</button>
        ${e ? '<button class="list-row danger center" data-act="delete-entry">Delete entry</button>' : ''}
      </div>`;
  }
  if (s.kind === 'reset') {
    return `
      <div class="sheet-head"><h2 id="sheet-title">Reset everything?</h2><button class="icon-btn" data-act="close-sheet" aria-label="Close">${icon.close}</button></div>
      <p class="prose">This clears your lessons, reviews, streak and journal on this device. It can’t be undone. Export a backup first if you might want them back.</p>
      <div class="sheet-actions">
        <button class="primary danger-fill" data-act="reset-yes">Reset everything</button>
        <button class="list-row center" data-act="close-sheet">Cancel</button>
      </div>`;
  }
  return '';
}
