# Cutline

A running order for the moment a show starts slipping. Give Cutline the next cue and its expected start. It calculates how to finish by the venue deadline, tells you when that is impossible and writes a revised sheet for the crew.

## Run locally

Download the repository as a ZIP, extract it and open `index.html` in a modern browser with JavaScript enabled. Keep the adjacent JS and CSS files together. There is no build step, account, network request, model or API key. The same directory can be served as static files.

## Try the fictional Campus Showcase

1. Open the page in a fresh browser context, or use **Reset demo**. Resetting replaces the current local show after confirmation.
2. The films were due at 18:15. Set **Total delay** to **0 min**, then type **18:23** into **Or start cue at** and press Enter. The striped block shows the eight-minute delay.
3. Compare the two timelines. The films keep all 15 minutes. The Q&A, game and closing lose 4, 3 and 1 minutes. The finish moves from 19:08 to 19:00.
4. Protect **Artist Q&A** using its lock button. The best possible finish is now 19:02. Unlock it and check the latest possible film start, 18:27.
5. Open **Crew sheet**. Choose **Moderator**. The Q&A runs from 18:38 to 18:46. Switch back to **All roles** to see all four remaining acts. Copy, download and print use the selected scope. If clipboard access is blocked, copy the selected text manually.

## Check a live change

In the demo, choose **Edit show**, rename it **Night Shift**, change the start to 23:40 and the hard stop to 00:40. Set the owner of Artist Q&A to **ALL** and Closing remarks to **Projection**. Save with cue 03 next and the original eight-minute delay. The films start at 00:03 on the following day.

Protect cue 04. The finish is now 00:42, two minutes late. Enter **00:06** for the next cue and press Enter. Only six of the eleven lost minutes can be recovered. Open **Crew sheet** and choose **Projection**. Its two assignments run from 00:06 to 00:21 and 00:39 to 00:45. The literal role **ALL** gets only the Q&A. **All roles** gets all four remaining cues.

The finish and overrun always refer to the entire show. The all-crew screen can preview an unlock while retaining the other locks. Only changing a lock in the running order updates the plan.

## Print a handoff

Open **Crew sheet**, select a role or **All roles**, then choose **Print**. In the browser preview, choose A4 or Letter and turn off browser headers and footers. Check the first and last pages. Each page starts with the selected scope, plan code, show status and finish time. The code is shared across roles so different owners can compare revisions. It is a short visual reference and does not indicate which revision came first.

## Use your own running order

Choose **Edit show** and then **New show**. Set the start, hard stop, owners, lengths and minimums. Select the upcoming cue with its radio button. Use equal length and minimum for a fixed cue. Save to replace the demo. Up to 40 sequential cues are supported, each between 1 and 720 whole minutes. An earlier stop means the next day. Times use the same local clock throughout.

When another cue comes up, select it and enter its expected clock time. Alternatively enter **total delay** relative to that cue's original start, from 0 to 720 minutes. Do not add previously recovered minutes again. Earlier rows show planned times, not a log of actual performances. Each calculation uses the original lengths. A new selection keeps the current delay until you change it.

## How recovery works

The uncut finish is the start plus all original lengths and the delay. Any gap before the deadline absorbs delay first. Finished cues and protected cues contribute zero flexibility. Each other cue contributes its length minus its minimum.

Cutline takes the smaller of the overrun and the sum of those contributions. Each cue gives up a proportional share of that many minutes. The algorithm rounds down, then assigns leftover minutes by descending fractional remainder, breaking ties in show order. It never cuts below the minimum. If even the shortest legal running order misses the deadline, the remaining overrun stays visible. The latest safe start assumes the crew can use all remaining flexibility.

## Privacy and limits

One show is saved to this browser's local storage when available. File URL persistence varies by browser. Storage can be cleared and is not a backup. Prefer role names over personal details on shared devices. No live synchronization, automatic messaging, parallel stages or second-level timing. Confirm proposed changes with the people running the show.

## Test

With Node.js 20 or later installed, run `node --test tests/timing.test.js tests/crew.test.js` from this directory. The six tests cover the demo, locks, role scopes, live revisions, buffers, midnight, ties and 5,000 deterministic generated schedules. The generated checks compare against the earliest feasible finish and verify each start, duration and minimum.

## Sources and tools

The interface, icons, scheduling code and fictional scenario were created for this project. No third-party runtime libraries, fonts, templates, datasets or media are bundled. Development used [Node.js](https://nodejs.org/) for tests, [Playwright](https://playwright.dev/python/) for local browser automation and recording, and [FFmpeg](https://ffmpeg.org/) via [imageio-ffmpeg](https://github.com/imageio/imageio-ffmpeg) for video encoding. All links here are references only.

## AI Usage

OpenAI Codex (GPT-6) proposed the concept, designed and implemented the application, wrote tests, ran local checks and prepared the submission materials. Antigravity (Gemini 4 Neon) built a separate backstage prototype, identified missing or misplaced page headers and gray page backgrounds, and independently checked the fix in Edge. Codex adapted the repeating header approach for Cutline and checked the output in Chrome. The standalone prototype is not bundled. Playwright drove the recorded demo and [PyMuPDF](https://pymupdf.readthedocs.io/) helped check local browser printouts during development. The application uses deterministic JavaScript. Both rehearsal scenarios are fictional.
