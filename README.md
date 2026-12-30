# WOD Builder

[![CI](https://github.com/RicardoSalas17/wod-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/RicardoSalas17/wod-builder/actions/workflows/ci.yml)

Type a CrossFit workout the way you'd write it on a whiteboard, pick a clock, and the screen tells you what to do at every moment.

**[Open the app](https://wodbuilder.ricardosalas.com)** · English and Spanish · no account needed

![Fran on the clock: a red bumper plate shows 2:18 in round 2 of 3, next to the current work, 15 thrusters and 15 pull-ups](docs/clock-fran.jpg)

## What it does

- **Reads free text.** "21-15-9", "5 rounds" or a numbered list become sets, turns or a checklist. If something isn't clear it doesn't guess: it shows what you wrote and lets you mark rounds by hand.
- **Four clocks:** For Time, AMRAP, EMOM and Tabata. When the format allows it, the current movement is highlighted.
- **Keeps the right time.** Pause, reload or switch apps and the clock is still correct.
- **Works without a mouse,** with a screen reader, and keeps the phone screen on while it runs, if the phone allows it.

![AMRAP, EMOM and Tabata running on three phones, each with its own color](docs/clock-phones.jpg)

## Inside an AI chat

WOD Builder is also an [MCP App](https://modelcontextprotocol.io/extensions/apps/overview): ask your assistant for a workout and the clock shows up in the conversation, with the movements next to it.

- **`show_workout_clock`** turns the workout you agreed on into a running clock.
- **`read_workout_link`** reads a WOD Builder link, so one assistant can write the workout and another can review it.

There is no model or API key on this side: your assistant does the thinking, and WOD Builder checks the result and explains back how it read the workout. Nothing is stored; the workout travels inside the link. The address is `/api/mcp`, with no sign-in. It has been used in ChatGPT and Claude, and tested with the official MCP Apps test host. The [home page](https://wodbuilder.ricardosalas.com/#chat) has the steps to connect it.

## Decisions worth a look

| Decision | Why | Where |
| --- | --- | --- |
| Time is read from the system clock, not added up second by second | A counter that adds falls behind when the browser puts the tab to sleep | [`workout-run.ts`](src/domain/workout-run.ts), [`clock.ts`](src/domain/clock.ts) |
| The clock and the text reader are pure functions, with no React | They can be tested without a browser | [`src/domain`](src/domain) |
| The reader is conservative | A clock changed for no reason is worse than choosing it yourself | [`detect-clock.ts`](src/domain/detect-clock.ts) |
| Sounds are scheduled ahead with Web Audio | A busy page would delay a beep that is triggered on time | [`clock-sound.ts`](src/lib/clock-sound.ts) |
| The chat reuses the app's own clock screen | One engine and one interface, so a fix lands in both places | [`src/mcp`](src/mcp) |
| A shared workout travels after the `#` of the link | Browsers don't send that part to the server, so there is nothing to store | [`shared-wod.ts`](src/domain/shared-wod.ts) |
| Results stay on the device | A clock doesn't need an account | [`use-clock-store.ts`](src/stores/use-clock-store.ts) |

## Stack

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Zustand, next-intl and Vitest.

## Run it

Needs Node 20.9 or later. The clock works without environment variables.

```bash
npm install
npm run dev
```

The same checks that run on every push to `main`:

```bash
npm run db:generate
npm run lint
npm run typecheck
npm run test:unit
npm run mcp:build
```

## The first version

This started as an app to plan workouts, save routines and keep a training log, with an API, Prisma and Turso. It worked, but it asked for too much before being useful, so I redesigned it around the moment you actually train. That version is still in the repo: `src/app/[locale]/(app)`, `src/app/api` and `prisma`. Those pages need a database; see [`.env.example`](.env.example).

---

Designed and built by [Ricardo Salas](https://github.com/RicardoSalas17).
