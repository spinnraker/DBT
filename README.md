# Dial

DBT skills in 5–10 minute lessons. Read a little, practice once, answer three questions, write one line in your journal. Questions come back later in a Quick review so the skills stick. Same look and setup as Work it, Habito and Pomo: black and white, no account, works offline.

> Dial teaches skills. It isn’t therapy and it isn’t a crisis service. If you might hurt yourself, call or text **988** (US) or your local emergency number.

## Use it

```sh
npm start          # http://localhost:8080
npm test           # engine and lesson tests
```

No dependencies and no build step. To put it on your iPhone, host the folder on any static host (GitHub Pages: Settings → Pages → deploy from a branch; Pages on a private repo needs a paid GitHub plan, or make the repo public, or use Netlify/Cloudflare Pages), open it in Safari, then Share → Add to Home Screen. It runs full-screen and offline. Everything stays on the device; use ⋯ → Export backup to keep a copy.

## The lessons

18 lessons, in order. Each one runs about 5–7 minutes.

| Module | Lessons |
|---|---|
| Start here | What DBT is (dialectics, the four skill sets) |
| Mindfulness | Wise mind · Observe, describe, participate · Nonjudgmentally, one-mindfully, effectively |
| Distress tolerance | STOP · TIPP · Distract with ACCEPTS · Self-soothe and IMPROVE · Pros and cons · Radical acceptance |
| Emotion regulation | Name the emotion · Check the facts · Opposite action · ABC PLEASE |
| Interpersonal effectiveness | Three goals · DEAR MAN · GIVE · FAST |

Every lesson is a few cards:

- **Read**: two short cards on the skill.
- **Practice**: a guided breathing circle (in 4, out 6; “wise” in, “mind” out) or a timed exercise (observe sounds for a minute, plan an opposite action, draft a DEAR MAN). A soft bell when it ends; the screen stays on.
- **Questions**: three multiple-choice questions, each with why the answer is right. Options are shuffled.
- **Reflect**: one prompt; what you write goes in your Journal (or skip it).

Close a lesson any time and **Resume** picks up on the same card.

## Today

- **Up next**: the next lesson you haven’t done, with its time.
- **Quick review**: up to 5 questions that are due. Right answers come back after 1, 3, 7, 14, then 30 days; a miss comes back tomorrow.
- Days in a row, days practised out of the last 7, lessons done.
- **Need a skill now?**: STOP and two minutes of paced breathing, straight away, with the 988 line.

**Lessons** lists all 18 by module; tap any to do or redo it. **Journal** shows your reflections, newest first; **Write** adds your own entry and ⋯ edits or deletes one.

## How it works

```
src/
  engine/        pure logic, no DOM; tested in test/engine.test.js
    lessons.js     all lesson content, and the time estimate for each
    core.js        dates, progress, streak, spaced review, loading saved data
    index.js       re-exports both
  app/           the user interface
    main.js        start-up, buttons, sheets, import/export
    views.js       Today, Lessons, Journal and the sheets
    player.js      plays a lesson, review or quick skill; breathing and timers
    store.js       shared state (S) and saving
    ui.js          HTML helpers, icons, toast
```

- **Adding a lesson**: add it to `LESSONS` in `src/engine/lessons.js` with the `read`, `timer`/`breathe`, `quiz` and `reflect` helpers. `npm test` checks every lesson has all four parts, quiz answers are in range, ids are unique, and the time estimate (140 words a minute, plus practice time, 30 s a question, 90 s to reflect) lands between 5 and 10 minutes.
- **Saved data** is one object in `localStorage` (`dial:v1`): finished lessons by date, review boxes, journal, practice days and where you left off. It’s validated on load; anything unreadable is set aside under `dial:v1:unreadable:*` instead of being overwritten.
- **Offline**: `sw.js` caches every file. Each release bumps the version (`VERSION` in `src/engine/core.js`, `package.json`, the `CACHE` name in `sw.js`, `CHANGELOG.md`); `npm test` checks they agree and that every module is in the cache list. When a new version takes over, a banner offers to reload.
