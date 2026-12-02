// Shared state and saving. Every module reads and writes the same S.
import { validate, fresh } from '../engine/index.js';

const KEY = 'dial:v1';

export const S = {
  data: fresh(),
  tab: 'today',   // today | lessons | journal
  sheet: null,    // { kind, … } an open sheet
  player: null,   // a lesson, review or quick skill being played
  updated: false, // a new version took over; offer a reload
};

export function load() {
  let raw = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch (e) {
    return;
  }
  if (!raw) return;
  try {
    S.data = validate(JSON.parse(raw));
  } catch (e) {
    // Never overwrite what we can't read: set it aside first.
    try { localStorage.setItem(`${KEY}:unreadable:${Date.now()}`, raw); } catch (e2) { /* storage full or blocked */ }
  }
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(S.data));
  } catch (e) {
    /* private mode or storage blocked: keep going in memory */
  }
}

let renderFn = () => {};
export const onRender = (fn) => { renderFn = fn; };
export const render = () => renderFn();
