# The judge and the coach

The camera watches you train, and everything it decides is decided in your browser.

- **`/judge`** counts the reps that meet the standard, calls "no rep" on the ones that don't, and keeps a picture of each call so you can check it.
- **`/coach`** tells you if you're doing it right: what to fix, how to practise it, and your worst rep next to your best one. You can also call it and talk.

Two movements for now: the air squat, seen from the side, and the shoulder press, which you can try sitting down.

The camera part has no server, no key and no cost per use. Only the call does, and it is optional.

## How it works

```
camera or video ─► pose model ─► rules ─┬─► judge: does it count? ─┬─► screen, voice
                   (a worker)           └─► coach: what to fix?  ──┘   and pictures
                                 (pure functions)
```

1. **The model only sees.** MediaPipe's Pose Landmarker finds 33 points on the body in every frame. It runs in a worker, so the video stays smooth.
2. **The rules decide.** `rules/` and `coach/` receive those points and nothing else. They are pure functions, so the same recording always gets the same calls and the same advice.
3. **If it can't see, it doesn't say.** Squat depth can't be measured from the front, so it asks you to turn sideways instead of guessing.

## Decisions worth a look

| Decision | Why | Where |
| --- | --- | --- |
| The worker loses its network access once the model loads | MediaPipe sends usage metrics to Google and has no switch for it. The video was never included, but "nothing leaves this browser" should be true without fine print | [`pose-worker.ts`](vision/pose-worker.ts) |
| The middle model, not the smallest one | In a gym there is always someone behind you. The smallest model gave the lifter the leg of a person doing push-ups in the background | [`pose-worker.ts`](vision/pose-worker.ts) |
| One call per descent, made when you are nearly up | Hesitating or bouncing halfway is still the same rep, and one misplaced joint shouldn't cost you a "no rep" | [`judge.ts`](rules/judge.ts) |
| Each frame goes to the worker and comes back | The page draws the exact frame that was judged, so the skeleton never lags behind the body | [`pose-reader.ts`](vision/pose-reader.ts) |
| Depth is measured in torsos, not pixels | It doesn't depend on height or distance to the camera. The coach says it in centimetres, taking a torso as 50 | [`squat.ts`](rules/squat.ts) |
| Another movement is ignored, not called "no rep" | Picking something up or swinging a kettlebell is not a bad squat | [`squat.ts`](rules/squat.ts) |
| The coach says one thing at a time | Nobody fixes three things mid-set. It stays on the most important one until you get it right twice in a row, and changes the words if the first ones didn't work | [`advice.ts`](coach/advice.ts) |
| It only says "getting better" when the change is bigger than the model's error | False praise is worse than none | [`advice.ts`](coach/advice.ts) |
| The voice only uses voices installed on the device | The others send the text to a server | [`voice.ts`](ui/voice.ts) |
| The example on the page goes through the same rules | It isn't an animation: if the rules break, the example breaks | [`demo-player.ts`](ui/demo-player.ts) |

## What the coach checks

| Squat | It speaks up when |
| --- | --- |
| Torso | You lean more than 47° at the bottom |
| Depth | Your hip stays above your knee |
| Way up | Your hips rise first: your chest drops 9° or more as you start up |
| Finish | You start the next one before standing up |
| Way down | You are down in less than 0.45 s |

| Shoulder press | It speaks up when |
| --- | --- |
| Even arms | One hand is about 13 cm higher than the other on the way up |
| Elbows | They stay more than 30° bent at the top |
| Shoulders | You start the next one before your hands come back down |
| Way down | Your arms drop in less than 0.4 s |

For the squat, the criteria and four of the five drills come from the Back Squat Assessment, published by strength and conditioning specialists: [part 1](https://pmc.ncbi.nlm.nih.gov/articles/PMC4262933) says what to look for and [part 2](https://pmc.ncbi.nlm.nih.gov/articles/PMC4725067) how to correct it. The numbers are ours, because the paper is meant for the human eye. The pause at the top and everything in the press have no published source behind them, so the page doesn't cite one.

## How well it judges

`recordings/` holds the joints of real people from four public videos, with no images: 16 reps, 12 that count and 4 that don't. The tests in CI judge them at 15 and at 5 frames per second.

Those are the videos the rules were tuned on, so they catch a change that breaks something. They don't say how often it is right with new people; that needs new recordings.

The first set from someone else, six barbell squats in a busy gym, showed why: the first version called three "no reps" before the first squat was over. It now makes six calls for six squats, at 30, 15, 10 and 5 frames per second. The last squat is on the line, a couple of centimetres short, and can go either way.

During development it was also measured against a 3D mannequin, whose real depth is known:

| Camera | Result |
| --- | --- |
| Side on or diagonal, at hip height or lower | 40 of 42 right. Both misses were squats 1 cm below the line, called short |
| Side on or diagonal, 1.4 m high | 16 of 21 right. It is too strict with squats that barely make it |
| From the front, or almost | It declined all 42 |

The coach went through the same two tests. On the 16 recorded reps, it finds nothing to fix in the 12 good ones and only depth in the 4 half squats. On the mannequin, where the size of each mistake is known:

| Mistake | Not flagged | On the line | Always flagged |
| --- | --- | --- | --- |
| Leaning forward | 22, 32 and 42° | 52°: 3 of 11 | 62°: 12 of 12 |
| Hips rising first | 0 and 8° | 15°: 5 of 9 | 22°: 9 of 9 |
| One hand lower at the top | 2 cm | 5 cm: 2 of 3 | 9 cm: 3 of 3 |

**Limits**

- One person at a time, with the head visible and within 4 metres. Those limits come from the [model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf).
- It can't see your back rounding, because the model has no points on the spine, or knees caving in, because it looks from the side. Heels do have points, but they are off by more than a heel lifts. The coach says so instead of guessing.
- With the camera at chest height and turned, it can call a good squat short.
- On the press it can't see a bent elbow that points at the camera. With the elbows out to the sides, it caught 2 of 6 mannequin reps that were 45 degrees short of straight, and 5 of 6 that were 60 degrees short.
- Below 5 frames per second it can miss fast reps, and the page says so.
- It is not a replacement for a judge in a competition, or for a coach in person.

## The call

Press **Call the coach**, say "five squats", put the phone down and train. It starts the camera, says each rep out loud, and afterwards you can ask how the third one went.

The voice is [Gemini Live](https://aistudio.google.com/docs/live-api/live-interactions). It doesn't watch you: **the rules choose the words, and Gemini says them.** It can also answer questions with the same measurements you see on the screen, and use two controls: start a set and show a rep.

```
your browser ── wants to call ──► /api/judge/voice ── with the key ──► Google
             ◄─ how to connect ──                  ◄──────────────────

your browser ◄════════ voice and measurements, straight through ═════► Gemini Live
```

| Decision | Why | Where |
| --- | --- | --- |
| The server makes the whole introduction | The key never reaches the browser, and neither does the temporary pass. The page only gets what it needs to open the audio | [`switchboard.ts`](coach/voice/switchboard.ts) |
| The instructions live on the server, and the call connects with a pass | The page can't send its own, and with a pass Google rejects any change to them during the call | [`persona.ts`](coach/voice/persona.ts) |
| Mid-set, Gemini gets the exact words in quotes | When it had room to improvise, it once corrected something the rules hadn't found | [`messages.ts`](coach/voice/messages.ts) |
| Only the newest message waits while it talks | Gemini answers everything it gets, in order. It would be calling the third rep during the fifth | [`mailbox.ts`](coach/voice/mailbox.ts) |
| The microphone rests during the set | It would only hear breathing and the gym's music | [`use-call.ts`](coach/voice/use-call.ts) |
| If the call drops mid-set, the device's own voice takes over | The set matters more than the call | [`coach-app.tsx`](coach/ui/coach-app.tsx) |

Your voice and your measurements go to Google. The video, the pictures and the joints don't.

In five test calls, with synthetic speech and a simulated camera, it picked up in about 2 seconds, started saying each rep in less than one (0.4 s in the middle case) and answered questions 1.1 to 1.7 seconds after they ended. It hasn't been tested in a noisy gym yet.

### Turn it on

| Variable | What it does |
| --- | --- |
| `GEMINI_API_KEY` | Opens the line. Without it the page never mentions the call, and everything else works the same |
| `GEMINI_PAID` | Set it to `true` only if the key belongs to a project with billing on |

Without `GEMINI_PAID`, the page tells people that Google may use what they say to improve its products, and the line stays closed in the European Economic Area, Switzerland and the United Kingdom. Both come from [Google's terms](https://ai.google.dev/gemini-api/terms), and so does the notice that it is for adults only.

### What it costs

- **Free tier:** nothing, with up to [20 calls a day](https://aistudio.google.com/docs/rate-limits).
- **Paid tier:** those five calls, of 60 to 90 seconds, would have cost about US$0.05 each at [list prices](https://aistudio.google.com/docs/pricing). The price climbs faster than the minutes: [every turn is billed with the whole conversation so far](https://aistudio.google.com/docs/live-api/best-practices), so ten minutes without a pause could pass US$1. That estimate leaves out Google's discount for repeated text.

The page hangs up after 10 minutes, or after 2 minutes of silence, and the server takes 6 calls every 10 minutes per address. Those are courtesy brakes: the count lives in memory, and an open connection no longer goes through this server. **The real limit is the monthly spend cap in AI Studio.** Set it before turning billing on.

## Turn a mistake into a test

1. After a set, press **Download the joints**. The file has the joints and the calls, with no video.
2. Fix `expected` so it says what a human judge would call, and fill in where it came from.
3. Save it in `recordings/` and add it to [`recordings/index.ts`](recordings/index.ts). The tests pick it up from there.

## Kept apart from the clock

Everything lives in this folder, in `src/app/[locale]/judge`, in `src/app/[locale]/coach` and in `src/app/api/judge`. It borrows a few pieces from the clock, and nothing in the clock knows it exists: deleting those four folders and the `@mediapipe/tasks-vision` dependency removes it completely.

## Credits

The model is [Pose Landmarker (full)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) by Google, under Apache 2.0.

Only the joints were taken from these videos. Each file in `recordings/` keeps the licence of its video.

| Recording | Video | Author | Licence |
| --- | --- | --- | --- |
| `squats.json` | [Squat and Frontal Raise](https://commons.wikimedia.org/wiki/File:Squat_and_Frontal_Raise.webm) | Taco fleur | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `half-squats.json` | [Half squat](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Half_squat.webm) | CDC | Public domain |
| `seated-press.json` | [Overhead press at home](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Overhead_Press.webm) | CDC | Public domain |
| `machine-press.json` | [Overhead press at the gym](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_the_Gym_-_Overhead_Press.webm) | CDC | Public domain |
