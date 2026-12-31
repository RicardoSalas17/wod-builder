# The judge

`/judge` turns the camera into a CrossFit judge. It counts the reps that meet the standard, calls "no rep" on the ones that don't, and keeps a picture of each call so you can check it. Everything runs in the browser: there is no server, no key and no cost per use.

Two movements for now: the air squat, seen from the side, and the shoulder press, which you can try sitting down.

## How it works

```
camera or video ─► pose model ─► rules ─► calls ─► screen, voice and pictures
                   (a worker)    (pure functions)
```

1. **The model only sees.** MediaPipe's Pose Landmarker finds 33 points on the body in every frame. It runs in a worker, so the video stays smooth.
2. **The rules decide.** `rules/` receives those points and nothing else. A rep counts when it reaches the standard and comes back to the start. They are pure functions, so the same recording always gets the same calls.
3. **If it can't see, it doesn't call.** Squat depth can't be measured from the front, so the judge asks you to turn sideways instead of guessing.

## Decisions worth a look

| Decision | Why | Where |
| --- | --- | --- |
| The worker loses its network access once the model loads | MediaPipe sends usage metrics to Google and has no switch for it. The video was never included, but "nothing leaves this browser" should be true without fine print | [`pose-worker.ts`](vision/pose-worker.ts) |
| The middle model, not the smallest one | In a gym there is always someone behind you. The smallest model gave the lifter the leg of a person doing push-ups in the background | [`pose-worker.ts`](vision/pose-worker.ts) |
| One call per descent, made when you are nearly up | Hesitating or bouncing halfway is still the same rep, and one misplaced joint shouldn't cost you a "no rep" | [`judge.ts`](rules/judge.ts) |
| Each frame goes to the worker and comes back | The page draws the exact frame that was judged, so the skeleton never lags behind the body | [`pose-reader.ts`](vision/pose-reader.ts) |
| Depth is measured in torsos, not pixels or centimetres | It doesn't depend on height or distance to the camera | [`squat.ts`](rules/squat.ts) |
| Another movement is ignored, not called "no rep" | Picking something up or swinging a kettlebell is not a bad squat | [`squat.ts`](rules/squat.ts) |
| The voice only uses voices installed on the device | The others send the text to a server | [`voice.ts`](ui/voice.ts) |
| The example on the page goes through the same rules | It isn't an animation: if the rules break, the example breaks | [`demo-player.ts`](ui/demo-player.ts) |

## How well it judges

`recordings/` holds the joints of real people from four public videos, with no images: 16 reps, 12 that count and 4 that don't. The tests in CI judge them at 15 and at 5 frames per second.

Those are the videos the rules were tuned on, so they catch a change that breaks something. They don't say how often it is right with new people; that needs new recordings.

The first set from someone else, six barbell squats in a busy gym, showed why: the first version called three "no reps" before the first squat was over. It now makes six calls for six squats, the same ones at 30, 15, 10 and 5 frames per second.

During development it was also measured against a 3D mannequin, whose real depth is known:

| Camera | Result |
| --- | --- |
| Side on or diagonal, at hip height or lower | 40 of 42 right. Both misses were squats 1 cm below the line, called short |
| Side on or diagonal, 1.4 m high | 16 of 21 right. It is too strict with squats that barely make it |
| From the front, or almost | It declined all 42 |

**Limits**

- One person at a time, with the head visible and within 4 metres. Those limits come from the [model card](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20BlazePose%20GHUM%203D.pdf).
- On the press it can't see a bent elbow that points at the camera. With the elbows out to the sides, it caught 2 of 6 mannequin reps that were 45 degrees short of straight, and 5 of 6 that were 60 degrees short.
- Below 5 frames per second it can miss fast reps, and the page says so.
- It is not a replacement for a judge in a competition.

## Turn a mistake into a test

1. After a set, press **Download the joints**. The file has the joints and the calls, with no video.
2. Fix `expected` so it says what a human judge would call, and fill in where it came from.
3. Save it in `recordings/` and add it to [`recordings/index.ts`](recordings/index.ts). The tests pick it up from there.

## Kept apart from the clock

The judge lives in this folder and in [`src/app/[locale]/judge`](../app/[locale]/judge). It borrows a few pieces from the clock, and nothing in the clock knows the judge exists: deleting both folders and the `@mediapipe/tasks-vision` dependency removes it completely.

## Credits

The model is [Pose Landmarker (full)](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) by Google, under Apache 2.0.

Only the joints were taken from these videos. Each file in `recordings/` keeps the licence of its video.

| Recording | Video | Author | Licence |
| --- | --- | --- | --- |
| `squats.json` | [Squat and Frontal Raise](https://commons.wikimedia.org/wiki/File:Squat_and_Frontal_Raise.webm) | Taco fleur | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| `half-squats.json` | [Half squat](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Half_squat.webm) | CDC | Public domain |
| `seated-press.json` | [Overhead press at home](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_Home_-_Overhead_Press.webm) | CDC | Public domain |
| `machine-press.json` | [Overhead press at the gym](https://commons.wikimedia.org/wiki/File:Muscle_Strengthening_at_the_Gym_-_Overhead_Press.webm) | CDC | Public domain |
