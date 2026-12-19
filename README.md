# Cutline

A running order for the moment a show starts slipping. Give Cutline the next cue and its expected start. It calculates how to finish by the venue deadline, tells you when that is impossible and writes a revised sheet for the crew.

## Run locally

Extract the ZIP and open [midnight.html](midnight.html) for the interactive story or [index.html](index.html) for the planner. Use a modern browser with JavaScript enabled. Keep the adjacent JS and CSS files together. There is no build step, account, network request, model or API key.

## Can we still take questions?

1. In the planner, choose **Midnight demo**. The short film slips from 23:52 to 00:02. The venue closes at 00:40, ten minutes before the uncut finish. **+1d** marks the following day.
2. Compare **Balanced** and **Priority first**. Both finish on time. The director gets six minutes in one and ten in the other. Choose **Use plan** on Priority first. Try **Undo plan**, then apply it again. **Preview** leaves the crew's plan untouched.
3. Open **Crew sheet** and choose **Moderator**. Check the single assignment at 00:17–00:27. **Stage clock** saves a standalone HTML file with every cue. Open it on the stage device, press **Start cue**, pause or resume with Space, and advance with **Next cue** or the right arrow. At zero the clock shows overtime until the operator advances.
4. Return to the planner. Lock cues 04 and 06. Only six minutes remain available to cut. The earliest finish is 00:44. Changing the delay, next cue, locks or show clears the choice and its undo history.

The plan code ties the clock to the crew sheet. Download both again after changes. A saved clock never receives live updates.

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

Balanced shares the needed cuts in proportion to those contributions. It rounds down, then assigns leftover minutes by descending fractional remainder, breaking ties in show order. The latest safe start assumes the crew can use all remaining flexibility.

In **Edit show**, set a higher **Priority** for cues you prefer to keep. Priority first trims lower numbers first and shares cuts within each tier. A lock guarantees the full duration. Other options protect the opening or finale, minimize the number of edits or accept a later finish. The planner shows identical results only once.

For a second negotiation, load the midnight demo again and change the game's priority from 1 to 4. Save and use Priority first. The host gets eight minutes and the director gets six. The room still clears at 00:40.

## Privacy and limits

Cutline saves the current show and selected plan in browser storage when available. Loading a demo from a custom show asks for confirmation and keeps a copy accessible through **Restore my show**. File URL persistence varies by browser. Keep your own backup. Use role names on shared devices. Scheduling uses whole minutes on one sequential stage. The clock counts seconds. Confirm changes with the people running the show.

## Test

With Node.js 20 or later, run `node scenario.cjs` to compare the two midnight cases. Use `node scenario.cjs blocked --json` for machine-readable results. For a custom show, pipe JSON into `node scenario.cjs --stdin`. Times use whole minutes from the start day's midnight and the next cue index starts at zero.

Run `node --test tests/timing.test.js tests/crew.test.js tests/alternatives.test.cjs` from this directory. Checks include 5,000 generated schedules, exhaustive comparisons on 270 small cases and agreement between the moderator's sheet and the exported clock.

## Sources and tools

The interface, icons, scheduling code and fictional scenario were created for this project. No third-party runtime libraries, fonts, templates, datasets or media are bundled. Development used [Node.js](https://nodejs.org/) for tests, [Playwright](https://playwright.dev/python/) for local browser automation and recording, and [FFmpeg](https://ffmpeg.org/) via [imageio-ffmpeg](https://github.com/imageio/imageio-ffmpeg) for video encoding. All links here are references only.

## AI Usage

OpenAI Codex (GPT-6) created the original application, scheduling algorithms, crew exports, stage timer, editable priorities, interactive midnight story, tests and written materials. Antigravity (Gemini 4 Neon) contributed an early comparison interface and crew update logic, prototyped a separate backstage view, reported print issues and checked the fix in Edge. The standalone prototype is excluded. Claude (Opus 5.5) completed the interactive comparison, apply and undo controls, connected the demo and stage download, ran offline browser tests and recorded the presentation. Codex integrated the changes and tested the handoff. [PyMuPDF](https://pymupdf.readthedocs.io/) helped check printouts. All shows are fictional. The application uses deterministic JavaScript.
