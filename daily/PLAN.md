# Plan: daily founder-skills app

Status: Phase 4 built (reviews, notes, follow-ups, progress, backup, track feeds). Day 1 approved; Core is now about 15 minutes with two warm-up practice sets. Waiting for your approval before Phase 5. Updated 2027-01-01.

## Decisions from your answers

| Question | Answer | What it means |
|---|---|---|
| Where | `daily/` folder in this repo | Self-contained, with its own `package.json`. The outreach tool is not touched. The repo is **public**, so everything committed is public. |
| Phone | Android | Install from Chrome. Tests run in Chromium at Pixel size. |
| You sell | AI services to SMEs in the US, UK and India | Drills and branches use these buyers. |
| You build | With AI tools; you have shipped SaaS | Goal: work like a forward deployed engineer (FDE). |

## Please approve or change these

1. **Feed that ends.** You asked for an Instagram-style feed that is addictive. You also wrote "No infinite feed". I plan a feed that scrolls like Instagram and ends with "You're caught up". An endless feed would reward scrolling instead of practice. Say "make it endless" if you want that.
2. **Notes are not committed.** Files in `notes/` are ignored by git, because conversation notes name real people and the repo is public. The catch: my cloud sessions only see a note if you paste it into chat. A private repo removes the catch.
3. **A missed day waits.** The sequence moves when you finish Core, not when the date changes.
4. **Hosting.** Vercel, with `daily/` as the root folder. Anyone with the link can read the lessons. Your progress, notes and recordings stay on the phone.
5. **FDE goal.** The curriculum stays as you wrote it. The AI track's examples, drills and builds aim at FDE work: discovery, scoping, deploying into a client's setup, evals and handover.

## Screens

- **Today.** One card: the day's hook, time left, level, Start or Resume. If you tapped "Use it", it asks "Did you try it? What happened?" first.
- **Lesson.** Full screen. Vertical swipe follows the finger and snaps. Tap right goes forward, tap left goes back. Save, Use it and Next sit under the right thumb.
- **Library.** One page per track (Sales, Communication, Emotional intelligence, Street smarts, AI), each in its own colour, with its feed.
- **Review.** Due cards, scheduled by FSRS.
- **Progress.** Real-life uses and what happened, first. Days finished, second.

## The track feed

- Posts are cut from approved lessons: hooks, story moments, exact scripts, one-tap drills, your saved items and your own "what happened" notes.
- Scroll like Instagram. Double-tap saves. A drill post shows the other person's reaction in place.
- A fixed batch per visit, then "You're caught up", with one button to start or resume the day.
- No likes, follower counts or fake social proof.

## Built for a short attention span

I am not claiming the app helps ADHD. I have not checked any evidence for these choices. They are design bets, and your 7-day trial is the test.

- One tap from opening to the first screen.
- One idea per screen, so there is always a small next step.
- A progress bar split into short parts, each with a visible finish.
- Something to do often: a tap, a choice or a line to say aloud.
- An immediate reaction to every choice.
- Stop anywhere and resume on the same screen.
- A clear "done" after Core. Deep and Master are optional.
- A streak that survives a missed day, with no guilt messages.

## Time

- Core 15 min, Deep adds 30, Master adds 75. Total 2 hours.
- Reading time is words divided by 200. Drills, recording and outside tasks get a stated allowance.
- If a section runs short, it stays short.

## Technical design

- Next.js 16 with static export, TypeScript, Node 24.
- Content: JSON files in `daily/content/`, checked by Zod in tests and at build. A production build includes only `approved` days.
- Storage: IndexedDB on the phone. Export and import as one backup file, recordings included.
- Offline: a service worker caches the app and approved content.
- Reviews: `ts-fsrs` 6 (needs Node 24).
- Recording: the browser's MediaRecorder. Nothing is uploaded.
- Access: keyboard, screen-reader labels, reduced motion, dark mode. Every swipe also has a button or key.
- No AI features, accounts, server, analytics or autoplay.

Content model: as you wrote it (Day, Section, Drill, Branch, Source, Status). I add `screens[].kind` (hook, text, script, drill, branch, record, task), so the lesson and the feed read the same files.

## Phases

| Phase | Output | You check |
|---|---|---|
| 1 Plan | This file, `CLAUDE.md`, `RESOURCES.md`, `notes/` | The five points above |
| 2 Content | Day 1 at Core and Deep, plus Master tasks, shown in full | Read it, then approve |
| 3 App | Swipe lesson with Day 1, tests, phone screenshots, install steps | Use it on your phone |
| 4 Habit | Track feeds, reviews, follow-ups, progress, backup | Use it |
| 5 Scale | All four weeks (28 days), written early at your request | Read and approve each day; use it, then tell me what to change |

The feed is in Phase 4 because with one day of content it would be nearly empty.

## Risks and limits

- Content is the slow part. Every story needs a source I have opened.
- Story sources will need access to more websites. I will ask when I know which.
- I cannot test on a physical phone. I test at phone size in a browser; you confirm on the device.
- Android can clear site storage when space is low. The app will ask for persistent storage, and you should still export backups.
- Book chapter numbers stay UNVERIFIED unless I can open a table of contents.
