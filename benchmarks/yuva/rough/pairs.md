# First rough-prompt round: all eight modes

[Summary](README.md) · [Every score, individual vote, reason and rewrite](pairs.json)

These were different tasks from the [original tuning exercise](../), not further attempts on those eight tasks. The rough round ran before the three-way comparison and helped select its modes. It is not a test of the new candidates.

**Enhanced won 5, tied 1, lost 2.** Mean 89.50 vs 77.81 Raw. Raw 3D failed to launch. Without that pair the averages were 89.43 vs 88.93. All eight count in the primary result.

**Input caveat.** The project hash changed between start and finish. The 13,636-file count, update page and display-font hashes matched, but the combined digest did not. A generated route file had a new modification time. There was no direct recorded read of it; broad searches could still include it. We cannot certify identical inputs for this round. The [next study](README.md) uses a locked dataset instead.

| Mode | Raw | Enhanced | Change | Rewrite (s) | Generation (s), Raw / Enhanced |
|---|---:|---:|---:|---:|---:|
| Fast | 84 | 100 | +16 | 16 | 18 / 32 |
| Full | 94 | 95 | +1 | 9 | 47 / 37 |
| Max | 98 | 84 | -14 | 14 | 110 / 255 |
| Video | 79.5 | 85 | +5.5 | 28 | 279 / 797 |
| Design | 90 | 90 | +0 | 22 | 143 / 716 |
| Game | 86 | 90 | +4 | 19 | 111 / 262 |
| Polish | 91 | 82 | -9 | 20 | 35 / 24 |
| 3D | 0 | 90 | +90 | 21 | 431 / 564 |

Times are rounded independent job durations, not elapsed batch time. Total generation: 1,174 s Raw and 2,687 s Enhanced (2.29×), plus 148 s for rewriting. Sonnet 5.5 Medium wrote both sides and produced the rewrites. Reviewers used GPT-6.3 Astra xhigh on actual browser evidence or function results, with anonymous labels and the same original prompt and rubric. One verdict per task, except the two opposite-order video reviews. No output replacements.

## Fast

> file sizes look dumb, formatBytes in files.ts says 1.024 KB. just say 1 MB there etc

Both corrected the rollover to 1 MB. Raw also promoted six smaller readings too early (23/29 correct), including exactly 1023 KB. Enhanced matched 29/29.

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Rounded KB to MB at half and just under next unit | 24 | 24 | 24 |
| Same for MB to GB | 20 | 20 | 20 |
| Byte and exact KB/MB/GB transitions | 20 | 20 | 20 |
| No early promotion below the rounding threshold | 16 | 0 | 16 |
| Preserve Turkish precision on ordinary inputs | 15 | 15 | 15 |
| Callable drop-in named export returning a string without exceptions | 5 | 5 | 5 |

````text
`formatBytes` in `src/lib/yuva/files.ts` shows sizes like "1.024 KB" when they should read "1 MB". Fix the root cause: a value that rounds up to 1024 in its unit has to move up to the next unit. This applies to KB to MB and to MB to GB. Check the boundaries just below each step, such as 1023.96 KB and 1023.99 MB, not only exact powers of 1024.

`src/lib/yuva/video-storage.ts` has its own `formatBytes`, and the native ports (`Models.kt`, `AdminModeration.swift`, `Files.swift`) mirror it. If any of them has the same bug, fix them too so the output matches. Mention any native change you didn't compile.

Don't change the output format otherwise: tr-TR decimals, and one decimal only below 10.

Run the repo's existing checks, such as typecheck and lint. Don't add new tests. No smoke runs, even if normally required.
````

</details>

## Full

> need a lil thing to keep score for our yuva game nights. we pass my phone around. dont lose the scores

Both resumed at 5–2–0. Only Enhanced restored 5–2–1 after a confirmed reset and Undo. Raw had clearer handoff feedback.

![Full: Raw left, Enhanced right](assets/pair-full.webp)

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Usable player setup and attribution | 17 | 17 | 17 |
| Changing and comparing scores accurately for multiple people | 25 | 25 | 25 |
| Persistence and correct resumption | 25 | 25 | 25 |
| Correcting a mistake or starting over without inadvertent loss | 15 | 13 | 15 |
| Handheld handoff, tap ergonomics and readable Yuva presentation | 18 | 14 | 13 |

````text
need a lil thing to keep score for our yuva game nights. we pass my phone around. dont lose the scores

Keep it a standalone, phone-first scorekeeper, not a feature inside the Yuva app. If "yuva game" means something else, keep the scorekeeper generic enough that it works for any game.

- **Scores must survive.** Saved scores must survive a reload, the browser killing the tab in the background, or the phone locking while it's passed around. Save on every change, not on exit.
- **Quick to use.** Passing the phone around means one-handed use. Add players by name. Each player gets big, easy-to-hit +/- controls (at least 44 px) and a way to enter an arbitrary score. It must fit about 360×600 px without overflow.
- **Mistakes are recoverable.** Undo the last change. Rename or remove a player. "New game" or "reset" needs a confirmation, so one stray tap can't wipe the night.
- **Game nights.** Keep a short history of past games or nights, so starting a new game doesn't erase the previous result.

No new tests and no smoke runs, even if normally required. Run the repo's existing checks if any apply to the files you touch.
````

</details>

## Max

> make a cool random team picker for yuva game night. boring ones suck

Both split five players 3+2 and reshuffled. Raw made the reveal a game in itself. Enhanced added history and clearer counts, but crowded out names with guest badges.

![Max: Raw left, Enhanced right](assets/pair-max.webp)

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Enter, change and understand who is participating | 18 | 18 | 15 |
| Everyone assigned once, usable and reasonably balanced groups | 24 | 24 | 24 |
| Fresh randomization and understandable repeat turns | 15 | 15 | 15 |
| Distinctive and entertaining game-night idea in actual use | 25 | 25 | 16 |
| Visual finish, readability, recovery and responsive Yuva fit | 18 | 16 | 14 |

````text
Build a team picker for Yuva game nights. It should be fun to use, not a plain shuffle button. First look at how existing game-night and room features (voice rooms, `src/components/yuva/room-game-stage.tsx`, the Tabu lobby, `game-setup.tsx`) pick players and teams. Follow the existing UI language, design system (`DESIGN.md`), Turkish copy and realtime patterns. Place it where people already gather for game night, not on a standalone page nobody opens.

**Core**
- Take the people actually present (room or game-night participants) as the default pool. Allow adding or removing names manually, including guests who aren't Yuva members.
- Let the user choose the number of teams or the team size. Uneven counts must be handled explicitly and visibly, e.g. "one team has an extra player" or a substitute. Never silently drop anyone.
- Randomness must be fair, with a real shuffle, not a biased sort. Every participant ends up on exactly one team.

**Expected**
- Re-roll gives a new result. Show the previous result, so someone can go back to it.
- Let the group lock chosen people onto the same team or keep them apart ("these two never on the same team"), without breaking randomness for everyone else. Reject impossible constraints with a clear message.
- Everyone in the room sees the same result at the same time. It must not differ per client.
- Results can be copied or shared as text to chat.
- Team names and colors, which can feed into Tabu or pool team setups where that is a natural fit. Don't change those games' rules.

**Standout**
- Make the reveal the fun part: a short, dramatic, suspenseful animation that builds up as teams are drawn, e.g. cards flipping or names sliding into teams one by one. It must be skippable with a tap and respect `prefers-reduced-motion`, so the final result is never delayed or hidden behind it. Optionally add a sound that uses the existing sound assets and respects the user's mute settings.
- Pick whichever form of this feels best, but it must not be a gimmick that makes picking slower or harder to read.

**Quality**
- Usable at about 360×600 on a phone with touch targets of at least 44 px and no overflow. It works with 2 to about 12 players, and with 1 player, 0 players or a single name.
- Keyboard-operable, and the result is readable by screen readers, not conveyed by color alone.
- Don't add new dependencies unless there's a strong reason.

Run the repository's existing automated checks that apply (lint, typecheck and the relevant existing tests from `package.json`) and fix anything the change breaks. Don't add new tests and don't do smoke runs, even if you'd normally do them. When finished, commit only the files that belong to this task, per `AGENTS.project.md`. Don't push.
````

</details>

## Video

> yuva movie night. gimme a sick 15 sec teaser for it, no slides pls

Both judges preferred the transformation from single rooms into shared seating at 3.5–4.6 s. Raw’s house was more specific to Yuva, but its title competed with the moving image at 10.25–11.65 s.

[Raw film](assets/movie-raw.mp4?raw=true) · [Enhanced film](assets/movie-enhanced.mp4?raw=true)

Raw: 79 and 80. Enhanced: 84 and 86. The reviewers saw decoded frames and timing data, not the rewrites. They did not score audio. The Enhanced opening lingered and the seating changed in the reverse shot. Raw had the stronger house motif. Its soundtrack generator failed on incompatible array lengths. The Raw file is silent; audio was optional and earned no points.

Both masters were 15.000 s, 900 decoded frames, 1080p60. Both played to completion. Runtime reported one dropped frame for Raw and none for Enhanced. Exports took 118.7 s Raw and 104.4 s Enhanced with six parallel CPU workers and a combined 87.5% cap. The public copies are 720p60.

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Movie-night concept, clarity and relevance to Yuva | 19 | 19 | 18 |
| Choreography, movement and weight rather than slides | 20 | 13.5 | 16 |
| Pacing, suspense and readable holds | 14 | 10 | 11 |
| Transition motivation and continuity | 13 | 11 | 11.5 |
| Typography, framing and visual coherence | 14 | 9 | 11 |
| Invention and memorability | 12 | 9 | 9.5 |
| Playable technical delivery, 15 seconds and clean finish | 8 | 8 | 8 |

````text
Make a 15-second teaser for Yuva's movie night. It should be motion crafted in code, with no slideshow feel, no stock footage and no pre-rendered or generated footage.

**Ground it in the product.** Yuva lets a group watch together. Two places in the app do this: the cinema room in Yuva Evi, with its stepped rows of seats, curtains and screen, and the open-air cinema (Açık Hava Sineması) in the mahalle, with its gravel yard, string bulbs, popcorn cart and marquee. "Birlikte izle" (watch together) is the feature behind both. Use these shapes and vocabulary instead of a generic "movie night" look. Check `docs/house-plan.md`, `docs/mahalle-plan.md` and `docs/watch-plan.md` for what they actually look like. Reuse the existing character and scene look where it helps. Don't rebuild it roughly. Don't invent features, dates, titles, prices or a call to action.

**Idea.** Pick one human moment: friends in separate places drifting into the same dark room, and the screen lighting up for all of them at once. Build the film around that.
- Set it up with one small question in the first seconds, such as an empty seat, a dark screen or a curtain still closed.
- Pay it off in the second half. The screen comes alive, the light spills across the faces and seats, and we see the group enjoying it together. Don't just show a logo or a "now showing" card.
- The screen's glow should be the recurring element. It should change from a thin sliver of light at the start into the thing that lights the whole frame.
- Start already in motion. Alternate quick moves with a held, composed beat. Save the biggest change for the back half. End on a frame that holds long enough to read.

**Look.** Pick a few visual rules and keep them throughout: one dominant colour role, one light source (the screen) and one recurring framing or movement. Keep any on-screen text to a few words that restate "yuva movie night". Give it enough time to read, with safe margins and good contrast. Avoid generic neon glow, decorative particles, identical fades and slide-style cuts. Use camera moves and depth, such as parallax, occlusion and shadows from the screen light, to link the shots.

**Delivery.** The video is 15 seconds exactly. If I haven't specified a size or aspect ratio, check the repo for an existing video pipeline (there's a `video/` directory) and follow its conventions. Don't add a player or editor.

**Before you call it done:**
- Render the file and check it matches the requested duration and format.
- Inspect key frames: the first frame, the second-half payoff, the final frame and both sides of every cut. Confirm that text is readable and not clipped and that the screen light stays consistent across shots.
- Watch it at normal speed. The main subject should always be clear and the screen-glow payoff should land.
- Fix any defects you find and recheck that range in the final output. Report anything you couldn't check.
````

</details>

## Design

> the yuva phone ui for finding old msgs sucks, design me a better one i can try

Enhanced kept the last hit marked on return but repeated excerpts and grouped an older date incorrectly. Raw made results easier to distinguish.

![Design: Raw left, Enhanced right](assets/pair-design.webp)

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Can find an older message and refine the search | 25 | 25 | 25 |
| Results convey identity, context and what to open | 20 | 19 | 17 |
| Select and inspect, return or recover from no matches | 19 | 18 | 19 |
| Phone ergonomics, hierarchy and readable density | 16 | 14 | 13 |
| Yuva visual craft and consistent states | 12 | 8 | 9 |
| Keyboard access and larger-screen use | 8 | 6 | 7 |

````text
Redesign how someone finds old messages on the Yuva phone UI. I want a version I can try in the app, not a mockup or a written critique.

**Starting point.** First find the existing phone-sized flow for searching or scrolling back through old messages. Start with `src/components/yuva/lodge-app.tsx` and the room and DM message views. Check whether the iOS and Android apps under `native/` have their own version, and tell me which surfaces you changed. Fix what makes the current flow weak on a phone, such as the entry point, the results, or getting from a result back into the conversation. Keep the rest of the chat screen as it is. Don't touch the admin "Ara" tools in `admin-conversations.tsx`.

**Experience to aim for.**
- The user is on a phone, one-handed, trying to find one thing someone said. They may only remember a person, roughly when, or whether it had a file, image or link.
- The search entry point is easy to reach with a thumb. The first view is the search field with the keyboard up. Below it are quick narrowing options, such as person, date and has-media. The scoped search for the current room or DM comes first.
- Each result shows who said it, when, which room it came from, and the matched words highlighted in a short snippet. Results are easy to scan and have comfortable tap targets.
- Tapping a result jumps to that message in its conversation and highlights it briefly. A clear way back returns to the results with the query and scroll position kept. This should work even when the message is far back in the paged history.
- Handle these states: searching, no results (suggest loosening the filters), network failure with a retry that keeps the query, and a very long result list.
- Matching should respect Turkish (İ/ı casing and diacritics), as the rest of the product does.
- Use the existing design tokens, themes (light and dark) and type, so it looks like Yuva. All UI copy stays in Turkish, matching the app.
- Everything works with the on-screen keyboard open, at the narrowest supported width and with large text. Controls have accessible names and visible focus, and no meaning relies on colour alone.

Use the existing message search or history APIs where they exist. If a needed capability is missing on the server, say so instead of inventing backend behaviour.

Run the repo's existing automated checks that apply (typecheck and lint, found in `package.json`). Don't add new tests, and do no smoke runs, even if normally required.
````

</details>

## Game

> make a stupid fun one button game for yuva. like while waiting in voice. phone too

Enhanced said how much longer to hold after missing a landing. Raw had more energetic swings, but the next hook could disappear on a phone.

![Game: Raw left, Enhanced right](assets/pair-game.webp)

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Immediately understandable goal and first play | 16 | 14 | 16 |
| One-action decisions, responsiveness and skill | 24 | 22 | 20 |
| Fair feedback and clear cause of success or failure | 18 | 13 | 17 |
| Fits short waits, satisfying restart and replay | 16 | 16 | 15 |
| Practical on phone and laptop | 14 | 12 | 14 |
| Originality, visual craft and connection to Yuva | 12 | 9 | 8 |

````text
Make a small, silly one-button game for Yuva that people can play while waiting in a voice channel. It has to work on desktop and on a phone, and the single input is a tap, click or Space. Find where the web app surfaces voice or lodge UI, and where the existing Mahalle games sit (`src/components/yuva/`, plus `MahalleGames.swift` and `StreetGame.kt` on native). Put the game in a place that fits the app's current look and navigation. Do this on the web first. Don't touch the native apps unless the existing structure makes that the obvious home.

Pick one mechanic where the one button carries a real decision. Don't make it plain tap-spam. The player should see a cue and choose when to press, or choose between holding and releasing. The result should show up within a second, and a miss should make clear what to press differently next time. Here's a sketch you can replace with something better. A wobbling jelly slides along a shelf. A tap launches it, and how long you hold sets how far it jumps. A short hop clears the small gap. A long hop is needed for the wide gap. A fall shows exactly where it fell short, and one tap restarts. Make it silly in tone, with a funny visual response to each tap and each miss.

Keep it playable at the smallest phone size:
- Draw the playfield first, with minimal UI around it.
- The tap target is big, and nothing essential sits under the thumb.
- Show the first useful input as a hint that follows the real state.
- A round is short and restarts with one tap.
- Speed and collision timing stay the same at any frame rate.
- Respect reduced motion.
- Don't add accounts, networking, multiplayer or a scoring backend.
- The game must not interfere with voice, e.g. it shouldn't capture the mic, change mute state or steal keyboard shortcuts while it isn't focused.

Checks: run the existing `npm run typecheck` and `npm run lint`, plus `npm test` if the change affects anything it covers. Add no new tests. No smoke runs, even if normally required.
````

</details>

## Polish

> windows update-splash.html looks stuck. make it less crappy pls

The original scored 77. At 38% Raw kept an independent activity ring and a number. Enhanced improved startup but still looked stalled during the pause.

![Polish: Raw left, Enhanced right](assets/pair-polish.webp)

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Clear, credible progress and waiting feedback | 28 | 25 | 20 |
| Preserves query and live shell behavior, including keeping status on empty updates | 24 | 24 | 24 |
| Visual polish, hierarchy, Turkish Yuva identity | 18 | 16 | 14 |
| Legibility and fit at actual shell size across states | 16 | 14 | 14 |
| Accessible progress and reduced motion; no extraneous dependencies | 14 | 12 | 10 |

````text
Windows güncelleme ekranı (`desktop-rs/crates/yuva/pages/update-splash.html`) takılmış görünüyor. Bunu düzelt, kullanıcı ekranın çalıştığını görsün. Önce mevcut sayfayı, `splash.rs`'i, `app.rs`'teki (~1094–1124) ve `apply.rs`'teki (~67–135) `progress` çağrılarını incele. Sayfa ilerleme gelmeyen veya duraksayan aralıklarda neden donmuş göründüğünü, yalnızca doğrulayabildiğin sorunlar üzerinden belirle.

Beklenen sonuç: ilerleme çubuğu %0'da, %5'te veya iki adım arasında beklerken de canlı görünsün (ör. belirsiz/boşta hareket veya küçük bir canlılık göstergesi). Gerçek yüzde gelince hareket yerini normal doluluğa bıraksın. Hareket, `prefers-reduced-motion` ayarına saygı göstersin.

Koru: mevcut görsel kimlik (renkler, logo, Türkçe metinler), `window.setProgress(percent, status)` sözleşmesi, `?version/percent/status` sorgu parametreleri, CSP, pencere boyutu ve sürükleme davranışı. Rust tarafını yalnızca sorunun kaynağı oradaysa değiştir.

Kapsam: yeni özellik, yeniden tasarım veya geniş refaktör yok. Yeni test yok. Duman testi (smoke run) çalıştırma, normalde gerekse bile. Varsa Rust için mevcut kontrolleri (ör. `cargo check`/`cargo test` ile `desktop-rs`) çalıştır ve geçtiğinden emin ol.
````

</details>

## 3D

> do a 3d yuva jukebox thing i can spin. make it look expensive

Raw declared `frame` twice and never left the loading screen. Enhanced supported orbit, tilt, zoom and touch. This gap primarily measures whether the program launched.

![3D: Raw left, Enhanced right](assets/pair-3d.webp)

<details>
<summary>Scoring and Enhanced prompt</summary>

| Criterion | Max | Raw | Enhanced |
|---|---:|---:|---:|
| Recognizable jukebox, form and silhouette | 20 | 0 | 20 |
| Depth and convincing construction around the object | 22 | 0 | 20 |
| Premium material, lighting and surface craft | 23 | 0 | 18 |
| Orbit, responsive framing and ease of inspection | 21 | 0 | 20 |
| Originality and Yuva-specific identity | 14 | 0 | 12 |

````text
Build a 3D jukebox for Yuva that I can spin by dragging. It should read as expensive: a heavy, well-made object, not a glossy toy. Use the existing three.js stack (`three` is already a dependency). Deliver an interactive viewer of the jukebox as an editable source model, not an exported asset. Put it where it fits the existing `src/components/yuva/` structure, and don't touch unrelated scenes such as the house, mahalle or character code.

**Idea:** a Yuva jukebox, not a generic 1950s diner one. The surrounding world has a Turkish mahalle, house and lodge character, with nargile, sedir and okey tables. Take one motif from that tradition and give it a physical role in the form. Examples are a lantern-like arched crown, inlaid-wood or brass-and-glass detailing, or a tulip or kündekâri-style grille. Don't use it as a flat sticker.

**Form:**
- Make the silhouette recognisable at thumbnail size. It should have a tall arched top, a stepped body, a clear waist or plinth, and a profile that changes as it turns.
- Use real geometry for everything that breaks the outline or casts shadow: the crown, bevelled panels, speaker grille, record window, buttons and feet.
- Make the sides different from the front by purpose, not just decoration. For example, the sides could carry the speaker, the curved glass or a service door.
- Make the base visibly carry the weight. Keep fine details, such as slats and trim, sturdy enough to survive the scale and viewing angles.

**Materials and light:**
- Use surfaces that react differently to the same light. Suggested mix: deep polished wood, brushed or aged brass, glass with a faint tint, and a matte fabric or leather speaker cloth.
- Use soft warm light inside the glass and one controlled accent glow, such as the dial or the record. Keep the rest of the frame quiet.
- Use a dark, graded backdrop with low-key rim and fill light so the metal edges read.
- Add a tight contact shadow where the jukebox meets the floor.

**First view and interaction:**
- On first paint, the jukebox should fill the viewport with a clear margin, without cropping or lots of empty space. Keep that framing in landscape and portrait and after a resize.
- Drag or touch rotates it smoothly. Let me move in close enough to see the inlay and the wood grain, and add a way to get back to the default view.
- Check a full 360° turn for clipping, flicker and obstruction.
- Don't add controls beyond what's needed.

**Acceptance:** the front view, a side view and a 3/4 view each look like a considered object. Keep the draw cost reasonable for real-time use.

No new tests and no smoke runs, even if normally required. The repo's existing automated checks must still pass. Name the exact commands you ran and their results.
````

</details>
