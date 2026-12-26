# Files of the hand preview

`src/features/hand-preview` draws a product in the hand that the customer holds in front of the camera. The library that
finds the hand, `@mediapipe/tasks-vision` (Apache-2.0), comes with the packages; the page serves its program itself
(`engine/tracker.ts`). What else it needs is here.

| File                   | What it is for                                                                                                                                                                    | Source                                                                                                                                                                  | Licence    |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| `hand_landmarker.task` | The model that finds the hand and its 21 points                                                                                                                                   | Google MediaPipe, https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task (7 819 105 bytes, taken on 2026-12-26) | Apache-2.0 |
| `hand.webp`            | A drawn hand, on which the library does its slow first look before the customer's own is there                                                                                    | Drawn from the hand of `@webxr-input-profiles/assets` 1.0.20                                                                                                            | MIT        |
| `programs.json`        | The shaders that the library asks the graphics card for. They are compiled before it asks, so that the page does not stand still at the first picture (see `engine/programs.ts`). | Written down from the library itself                                                                                                                                    | Apache-2.0 |

The camera's pictures never leave the customer's computer: the worker that sees them can reach this site and nothing else.

## A new version of the library

`programs.json` belongs to one version of the library, and a test compares the two. After changing the version:

1. Write `{ "library": "<the new version>", "programs": [] }` into `programs.json`.
2. Start `pnpm dev`, open a design, choose "Cầm thử trên tay" and wait some seconds.
3. In the browser's console choose the context of `tracker.worker`, run `copy(missing)`, and paste what it copied in place of `[]`.

With a list that does not fit, the preview works all the same; only its first picture takes some seconds.
