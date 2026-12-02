import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  LESSONS, MODULES, lessonById, quizById, lessonSeconds, VERSION,
  fresh, validate, nextLesson, finishLesson, streak, lastSevenDays, answer, dueQuestions, addDays, isDayKey, INTERVALS,
} from '../src/engine/index.js';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('lessons are well formed', () => {
  const ids = new Set();
  const qids = new Set();
  const types = new Set(['read', 'timer', 'breathe', 'quiz', 'reflect']);
  for (const l of LESSONS) {
    assert.ok(!ids.has(l.id), `duplicate lesson ${l.id}`);
    ids.add(l.id);
    assert.ok(MODULES.some((m) => m.id === l.module), `${l.id}: unknown module`);
    assert.ok(l.title && l.blurb, `${l.id}: title and blurb`);
    for (const c of l.cards) {
      assert.ok(types.has(c.t), `${l.id}: card type ${c.t}`);
      if (c.t === 'quiz' || c.t === 'reflect') {
        assert.ok(!qids.has(c.id), `duplicate card id ${c.id}`);
        qids.add(c.id);
      }
      if (c.t === 'quiz') {
        assert.ok(c.opts.length >= 2 && c.a >= 0 && c.a < c.opts.length, `${c.id}: answer in range`);
        assert.equal(new Set(c.opts).size, c.opts.length, `${c.id}: options differ`);
        assert.ok(c.why, `${c.id}: explains the answer`);
      }
      if (c.t === 'breathe') assert.ok(c.in > 0 && c.out > 0 && c.rounds > 0, `${l.id}: breathing timings`);
      if (c.t === 'timer') assert.ok(c.s > 0, `${l.id}: timer length`);
    }
  }
});

test('every lesson has reading, a practice, questions and a reflection', () => {
  for (const l of LESSONS) {
    const has = (t) => l.cards.some((c) => c.t === t);
    assert.ok(has('read'), `${l.id}: reading`);
    assert.ok(has('timer') || has('breathe'), `${l.id}: practice`);
    assert.ok(l.cards.filter((c) => c.t === 'quiz').length >= 2, `${l.id}: questions`);
    assert.ok(has('reflect'), `${l.id}: reflection`);
  }
});

test('every lesson takes 5 to 10 minutes', () => {
  for (const l of LESSONS) {
    const s = lessonSeconds(l);
    assert.ok(s >= 300 && s <= 600, `${l.id} is ${(s / 60).toFixed(1)} min`);
  }
});

test('every module has lessons', () => {
  for (const m of MODULES) assert.ok(LESSONS.some((l) => l.module === m.id), m.id);
});

test('next lesson goes in order and is null when all done', () => {
  const s = fresh();
  assert.equal(nextLesson(s).id, LESSONS[0].id);
  finishLesson(s, LESSONS[0].id, '2026-12-01');
  assert.equal(nextLesson(s).id, LESSONS[1].id);
  for (const l of LESSONS) finishLesson(s, l.id, '2026-12-02');
  assert.equal(nextLesson(s), null);
  assert.deepEqual(s.days, ['2026-12-01', '2026-12-02']);
});

test('finishing a lesson clears its resume point', () => {
  const s = fresh();
  s.resume = { id: LESSONS[2].id, idx: 3 };
  finishLesson(s, LESSONS[2].id, '2026-12-01');
  assert.equal(s.resume, null);
});

test('streak counts back from today, or from yesterday', () => {
  const days = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01'];
  assert.equal(streak(days, '2026-12-01'), 4);
  assert.equal(streak(days, '2026-12-02'), 4); // today not done yet
  assert.equal(streak(days, '2026-12-03'), 0);
  assert.equal(streak([], '2026-12-03'), 0);
  assert.equal(lastSevenDays(days, '2026-12-03'), 4);
  assert.equal(lastSevenDays(days, '2026-12-06'), 2);
});

test('dates cross months and years', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.ok(isDayKey('2026-02-28'));
  assert.ok(!isDayKey('2026-02-30'));
  assert.ok(!isDayKey('nope'));
});

test('spaced review: right climbs the boxes, wrong goes back to tomorrow', () => {
  const s = fresh();
  const q = 'dt-stop-1';
  assert.deepEqual(answer(s, q, true, '2026-12-01'), { box: 0, due: '2026-12-02' });
  assert.deepEqual(answer(s, q, true, '2026-12-02'), { box: 1, due: '2026-12-05' });
  assert.deepEqual(answer(s, q, true, '2026-12-05'), { box: 2, due: '2026-12-12' });
  assert.deepEqual(answer(s, q, false, '2026-12-12'), { box: 0, due: '2026-12-13' });
  for (let i = 0; i < 10; i++) answer(s, q, true, '2026-12-13');
  assert.equal(s.cards[q].box, INTERVALS.length - 1);
});

test('due questions: only due ones, most overdue first, capped', () => {
  const s = fresh();
  s.cards = {
    'dt-stop-1': { box: 2, due: '2026-12-01' },
    'dt-stop-2': { box: 0, due: '2026-11-20' },
    'dt-stop-3': { box: 0, due: '2026-12-09' },
    'dt-tipp-1': { box: 0, due: '2026-12-01' },
  };
  assert.deepEqual(dueQuestions(s, '2026-12-02'), ['dt-stop-2', 'dt-tipp-1', 'dt-stop-1']);
  assert.deepEqual(dueQuestions(s, '2026-12-02', 1), ['dt-stop-2']);
  assert.ok(quizById('dt-stop-2').lesson === 'dt-stop');
});

test('validate keeps good data and drops junk', () => {
  assert.deepEqual(validate(null), fresh());
  assert.deepEqual(validate('nonsense'), fresh());
  const s = validate({
    done: { 'dt-stop': ['2026-12-01', 'bad'], 'not-a-lesson': ['2026-12-01'], 'dt-tipp': 'x' },
    cards: { 'dt-stop-1': { box: 9, due: '2026-12-02' }, 'nope': { box: 1, due: '2026-12-02' }, 'dt-stop-2': { box: 1 } },
    journal: [{ id: 'a', lesson: 'dt-stop', q: 'Q', text: 'hello', at: '2026-12-01T10:00:00.000Z' }, { text: '' }, null],
    days: ['2026-12-02', '2026-12-01', '2026-12-01', 'x'],
    resume: { id: 'dt-tipp', idx: 2 },
  });
  assert.deepEqual(s.done, { 'dt-stop': ['2026-12-01'] });
  assert.deepEqual(s.cards, { 'dt-stop-1': { box: INTERVALS.length - 1, due: '2026-12-02' } });
  assert.equal(s.journal.length, 1);
  assert.deepEqual(s.days, ['2026-12-01', '2026-12-02']);
  assert.deepEqual(s.resume, { id: 'dt-tipp', idx: 2 });
  assert.equal(validate({ resume: { id: 'dt-tipp', idx: 999 } }).resume, null);
  assert.equal(lessonById('missing'), null);
});

test('version agrees everywhere, and every module is cached for offline', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(pkg.version, VERSION);
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes(`'dial-${VERSION}'`), 'sw.js CACHE name');
  assert.ok(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8').includes(VERSION), 'CHANGELOG entry');
  for (const dir of ['src/engine', 'src/app']) {
    for (const f of fs.readdirSync(path.join(root, dir))) {
      assert.ok(sw.includes(`'${dir}/${f}'`), `${dir}/${f} missing from sw.js`);
    }
  }
  for (const f of sw.match(/'(?:src|icons)\/[^']+'/g)) {
    assert.ok(fs.existsSync(path.join(root, f.slice(1, -1))), `${f} in sw.js doesn't exist`);
  }
});
