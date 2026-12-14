# Raw requests and their rewrites

[Results and methods](README.md) · [Scoring history](scores.md) · [Input fingerprints](results.json)

The raw requests stayed fixed. Each section shows the rewrite for the last scored pair. Expand **First rewrite** to see what changed when there were multiple attempts. These are historical inputs, not instructions to run. Brackets mark redacted project references. Fast uses the example domain `yuva.example`. The JSON fingerprints refer to the unredacted text. Shared generation instructions and the private checkout are not included.

[Fast](#fast) · [Full](#full) · [Max](#max) · [Video](#video) · [Design](#design) · [Game](#game) · [Polish](#polish) · [3D](#3d)

## Fast

`::ef` · [Scores](scores.md#fast) · [Observed output](README.md#fast)

**Raw**

When I copy a Yuva invite straight out of chat, the closing bracket or full stop sometimes ends up in the code. Fix inviteCodeFromPaste so I can paste the message, not just a perfectly clean link. Keep plain codes working, don't mistake ordinary chat for a code, and leave the UI alone.

**Enhanced · round 01 · Opus 5.5 Medium**

When I copy a Yuva invite straight out of chat, the closing bracket or full stop sometimes ends up in the code. Fix inviteCodeFromPaste so I can paste the message, not just a perfectly clean link. Keep plain codes working, don't mistake ordinary chat for a code, and leave the UI alone.

[private call sites omitted]

- A link inside a sentence should give only the code, like `(https://yuva.example/i/<code>).` or `Davetin: https://yuva.example/i/<code>, görüşürüz!`. Strip trailing punctuation and closing brackets, but never cut off characters that a real code can contain. Check the actual code alphabet before deciding what to strip.
- Links are built with `encodeURIComponent(code)`. The code you return from a link has to match what was encoded, not the percent-encoded form.
- A plain code, with or without surrounding spaces, should keep working exactly as it does now.
- If the text is ordinary chat with no link and doesn't look like a code, return "no code". Don't return the whole text. Keep the "no code" value the callers already handle.

Checks: `npm run typecheck`, `npm run lint` and `npm test` must pass. Don't add new tests and don't do smoke runs, even if they're normally required.

## Full

`::e` · [Scores](scores.md#full) · [Observed output](README.md#full)

**Raw**

For Yuva movie nights, make a little standalone page where I can put together a film poll, let friends take turns voting on this device and see what won. We sometimes close the tab halfway through. Make it usable on my phone too, no server.

<details>
<summary>First rewrite · round 01 · Opus 5.5 Medium</summary>

For Yuva movie nights, make a little standalone page where I can put together a film poll, let friends take turns voting on this device and see what won. We sometimes close the tab halfway through. Make it usable on my phone too, no server.

**What has to work**
- Closing the tab partway through must never lose progress, whether I'm still setting up the poll, voting is half done, or the results are already up. When I reopen the page, it should pick up at the same step with the same films, votes cast, and whose turn is next. A vote that was cast is never lost or counted twice. Starting a new poll needs a confirmation, so a stray tap can't wipe one in progress.
- Taking turns on one phone needs a hand-off step between voters, so the next friend can't see earlier choices. Make it clear who has voted already and how to finish voting. Results should handle a tie in some visible way instead of quietly picking one film.
- The page should be a single file that works offline, with no build step and nothing that needs a network. Everything should be usable at about 360×600 px without sideways scrolling, and every tap target should be at least 44 px. A long film title or a list of 10 or more films must not push the actions off screen.

**Additions**
- Running the same lineup again (for example, after a tie) should keep the films and let everyone vote again without retyping anything.

No new tests and no smoke runs, even if they'd normally be required.

</details>

**Enhanced · round 03 · Opus 5.5 Medium**

For Yuva movie nights, make a little standalone page where I can put together a film poll, let friends take turns voting on this device and see what won. We sometimes close the tab halfway through. Make it usable on my phone too, no server.

The biggest risk is closing the tab partway through. If I close it at any point and reopen it on the same device, I should come back to exactly where we were: the poll I was writing, the votes already cast and whose turn is next. Nothing gets lost and nobody gets a second vote. Starting a new poll should be a deliberate step, never something that happens just because the page reloaded.

Taking turns on one phone:
- When I pass the phone, the next person can't see earlier votes or a running tally before they vote.
- One deliberate tap counts as exactly one vote, even if someone double-taps. The vote is clearly confirmed, and then there's a hand-over screen for the next person.
- There's a safe way to fix a mistaken last vote that leaves everyone else's votes alone.
- Results only appear once I end the voting. They show the winner and the counts, and a tie is shown as a tie rather than quietly picking one film.

Make it feel like Yuva: Turkish UI copy, "Anket" wording like the polls in the app, and the hearth look from `DESIGN.md` (dark warm surfaces with one ember accent for the main action). It should work on its own, with no sign-in, no Yuva server and nothing loaded from the network. On a phone around 360×600 px, every step fits without sideways scrolling and every control is at least 44 px.

Checks: if the page touches code those checks cover, `npm run typecheck`, `npm run lint` and `npm test` must pass. No new tests, and no smoke runs, even if they'd normally be required.

## Max

`::em` · [Scores](scores.md#max) · [Observed output](README.md#max)

**Raw**

Make a standalone Yuva afterparty keepsake maker. After a great night in our room I want to turn who showed up and a few funny moments into a poster worth saving. Surprise me, make it feel personal and give me a real image I can share. Local only.

**Enhanced · round 01 · Opus 5.5 Medium**

Make a standalone Yuva afterparty keepsake maker. After a great night in our room I want to turn who showed up and a few funny moments into a poster worth saving. Surprise me, make it feel personal and give me a real image I can share. Local only.

Goal: in a couple of minutes, someone who just left a great night in a Yuva voice room turns the guest list and a few inside jokes into a poster they'd actually post in the group chat. The hard part is typing names and moments and then having to design something. The tool should do the designing.

Feature set:
- **Core:** enter the room or server name, the date, who showed up and a few funny moments. Moments can be tagged to one or more guests and can include an optional photo. The result is a real PNG with crisp text at a share-worthy resolution. The exported file must match the preview exactly. It must not fall back to a different font, crop anything or shift the layout.
- **Expected:** changing the input updates the poster immediately. Closing the tab and coming back later restores the work in progress, including photos. Offer at least a story-shaped and a square format. "Share" uses the device's native file share where the browser supports it and falls back to a download.
- **Standout, the "surprise me":** the poster should feel written about these specific people, not like a template with names dropped in. For example, it could turn the tagged moments into superlatives or callouts for each guest. Every guest gets a visible place, and each regeneration gives a fresh composition without losing anything the user typed or fixed by hand. You choose the form.

Must hold:
- The poster has to look good with 2 guests and with about 20. It also has to work with long names and Turkish characters (İ, ı, ğ, ş), with emoji in moments, with a moment longer than expected and with no photo at all. Nothing may overflow, clip or get silently dropped.
- It has to feel like Yuva. The dark palette is in [style file], the typefaces are Fraunces and Figtree (OFL, in [font folder]) and the mark is in [logo path]. The [example paths] files are existing examples of self-contained local pages.
- Local only means no network requests at runtime. That includes fonts, scripts and analytics. Nothing gets uploaded, and photos never leave the device. The fonts must be loaded before anything is drawn or exported.
- The editor must be usable on a phone at about 360×600 px, with touch targets of at least 44 px.

Realistic test: add 12 guests, including one with a long Turkish name, attach a photo to a moment, close the tab and reopen it. Then regenerate twice, edit one moment and export both formats. Both PNGs must contain everything, use the right fonts and match their previews.

Don't wire it into the main app.

Checks: run `npm run typecheck` and `npm run lint` if the new files fall under them. Don't add new tests. No smoke runs, even if normally required.

## Video

`::ev` · [Scores](scores.md#video) · [Observed output](README.md#video)

**Raw**

make a dynamic 15-second motion graphics video that shows what an incredible motion designer you are with showcasing our Project, like it's your showreel for a résumé. go all out.

<details>
<summary>First rewrite · round 01 · Opus 5.5 Medium</summary>

Make a dynamic 15-second motion graphics video that shows what an incredible motion designer you are by showcasing our project, Yuva. Treat it like your showreel for a résumé. Go all out.

**Start from what already exists, but make a new piece.** [previous film and production references omitted] Reuse their brand tokens, real interface strings, components and render approach wherever that helps. Don't re-cut the existing teaser, and don't reuse the old film's "one unbroken line" as your main idea. Write this piece to its own new output location. Don't overwrite any existing deliverable in [previous output folders].

**Premise: a home inside a home.** The Yuva mark is two nested U's. Make that shape the piece's container and its motion grammar. Every product surface appears inside the outer U, as if you're looking through a doorway. Each cut is a shape match to the next surface's own curve or rhythm:
- a speaking ring in voice
- the curve of the okey tile rack
- the roofline of the 3D house
- the progress bar of the "Birlikte izle" player
- a chat bubble's corner

The viewer should feel one door opening onto room after room, faster and faster, until everything settles back into the mark. The piece is invite-only and warm, not neon tech. Show off with precision, timing and shape continuity, not with effects.

**Visual rules**
- Use the shipping hearth palette: warm near-black `#141210`, cream `#e8ddd0` and ember `#e4724b`. Ember means "someone is here / something is alive" (speaking rings, a cursor, a new message) and is never just decoration.
- Use the app's fonts as `PLAN.md` describes: Fraunces for headlines, Figtree for the interface, Fira Sans Condensed for labels.
- Show real interface strings exactly as the app writes them. Use only demo people, rooms and messages already established for the reel.
- Light comes from inside the rooms, like a hearth. Surfaces glow from within the U, and the surrounding dark stays dark.
- No glow halos, floating particles or identical crossfades.

**Rhythm (15.000 s, on the 120 BPM grid; refine freely in the same spirit)**

| Time | Beat |
|---|---|
| 0–2 | Black. A single ember point blinks like a cursor, then draws the outer U, which becomes a door frame. An invite code types in and "Katıl" lands on a beat. |
| 2–4.5 | Push through the door into chat. A message lands and reactions pop in a staggered cascade. A bubble's corner radius becomes the arc of a voice tile's speaking ring. |
| 4.5–7.5 | Voice → the Yuva Evi house in real 3D. The roof lifts and people are lit in their rooms. Its roofline matches into the okey rack. Tiles snap into place with weight, overshoot and settle. |
| 7.5–10 | The pace accelerates: games → two synced "Birlikte izle" players seeking together → the Stüdyo status going Sırada → Hazırlanıyor → Hazır → phone to desktop. Each cut lasts a half-beat or less, but each still lands one legible cause and effect. |
| 10–10.5 | Dead stop. Silence and a held frame. This is the breath before the payoff. |
| 10.5–13 | **Signature moment.** Every surface seen so far is revealed to have been inside the outer U all along. The camera pulls back and they stack like rooms in a house. The inner U slides in with spring inertia and closes the mark: a home inside a home. |
| 13–15 | The mark rests on warm black. "Yuva", then "İçeri ancak davetle girilir." Hold long enough to read. If a loop isn't required, end on a clean hold. |

Direct attention in every beat: one thing moves first, everything else follows, and the eye always has a place to land. Use closed-form springs with anticipation and settle so any frame can be rendered on its own.

**Sound:** make it procedural and code-only like the existing reel: synthesised, with no samples or external services. Use tight percussive hits on each shape-match cut, small Foley-like ticks for typing, tile snaps and reactions, true silence at 10–10.5, and one warm, resolving chord under the mark that rings into the end card. Keep the mix clean, with no clipping.

**Delivery and review**
- Render the final video. Keep to 15 s exactly and match the reel's existing format conventions unless you have a reason not to.
- Inspect key frames, both sides of every shape-match cut and the 10–10.5 stop.
- Watch the result at normal speed and with sound.
- Acceptance conditions: each matched shape lines up across its cut with no jump in position or scale, text stays readable and within safe margins, and audio hits land on the picture.
- Verify the exported file's duration, resolution, FPS and audio. Fix defects within scope, recheck the affected range in the final file and report any checks you couldn't do.

Checks: run the repo's existing checks that cover any files you touch. Don't add new tests. No smoke runs, even if normally required; reviewing the final render is part of the deliverable.

</details>

**Enhanced · round 26 · Sonnet 5.5 Medium**

Make a 15-second motion-graphics video of Yuva (the invite-only friend-circle chat in this repo). It should work as my motion-design showreel piece for a résumé, and it should be good enough to open the reel. It's a single, dynamic piece that I can play on its own. Deliver the rendered video, plus the source if it's code-driven.

**Ground it in the product, not generic "app promo" moves.** Read `PRODUCT.md` and `DESIGN.md` first for the identity (warm near-black, cream, ember accent, Fraunces, the nest and hearth idea). Take real shapes and behaviour from the product: the single-use invite code, the invite tree (who brought whom), the walkable house with its lamp-lit rooms, a voice room where the person speaking lights up. Reuse existing brand and screen assets where they are good [asset folders]. Don't redraw them badly. Use no stock footage and no external generators. Motion should be crafted in code. Put no invented numbers, testimonials or claims on screen. Any UI copy stays in Turkish.

**Concept to commit to (rework it if you find something sharper).** The human want is to get into a closed place where your friends already are. Build the piece around one continuous transformation. A single-use code is handed over. Its characters and the invite-tree branch it travels along become the hall and doors of the house. The door opens onto a lamp-lit room. The final beat is someone arriving and the circle closing around the lamp, with the friend who is speaking lighting up. The viewer should be able to follow "you need someone inside to get in, and then you're home" with the logo and captions hidden.

**Rhythm.**
- Start already in motion. Alternate fast, precise moves with composed moments the eye can rest on.
- Save the biggest surprise for the second half, and give the longest beat its own action instead of a stretched reveal.
- Give one subject the viewer's attention at a time, and stagger arrivals when paths cross.
- Leave enough time at the end to read the final frame and the wordmark.
- Keep type expressive, but give it time to be read.
- Don't use habitual neon glow, decorative particle dust, identical fades or slide-like scene changes. Each effect must reveal or connect something.

**Delivery.**
- Check [previous film paths] first. They are earlier showreel and film work that may hold a usable renderer. They are context only, so don't reproduce their storyboard, and don't overwrite their existing deliverables.
- Output a 16:9 1920×1080 MP4 at 30 fps (or 60 if the renderer supports it cleanly), exactly 15.0 s.
- Make every frame deterministic, so any frame can be rendered independently with the same result. Before adding flourishes, trace startup through the first draw, each scene transition and the final frame. Make sure every scene gets the time, state and assets it uses.
- Inspect key frames, both sides of every transition and the busiest frame. Watch playback at normal speed.
- Verify the exported file's duration, resolution and fps. Fix defects in scope, recheck the affected range in the final output, and report anything you couldn't check.

## Design

`::ed` · [Scores](scores.md#design) · [Observed output](README.md#design)

**Raw**

Design and build a standalone interactive preview of a new Yuva room switcher. I'm usually on my phone and want to see where my friends are and hop into the right voice room without losing my place. Show me something that really belongs in Yuva, with sample people and rooms, no backend.

**Enhanced · round 01 · Opus 5.5 Medium**

Design and build a standalone interactive preview of a new Yuva room switcher. I'm usually on my phone and want to see where my friends are and hop into the right voice room without losing my place. Show me something that really belongs in Yuva, with sample people and rooms, no backend.

**Where it lives:** Put it on its own page outside the signed-in app. Don't change the real room list, the voice dock or any shared styles. Design for a phone portrait first (360–430px wide). On a wider screen it can sit in a phone-width column.

**Belongs in Yuva:** Use the existing "Hearth" system in `DESIGN.md` and the tokens and utilities in [style file]. That means the warm near-black surfaces, cream ink, Figtree for anything people read or tap, Fraunces only for counts, and `speaking` for the talking ring. Members keep their own hue on avatars and names. Ember is used only for where I am now, the one primary action and live signals. Don't add a second accent, glass panels or rows of identical cards. UI copy is in Turkish, with real Turkish first names. Don't invent stats, testimonials or features Yuva doesn't have.

**The experience:**
- **Before I open it:** I'm reading a text room in a lodge, a few messages in, with an unfinished draft in the composer, and I'm connected to a voice room.
- **What I open:** One clear, thumb-reachable control opens a bottom sheet ([sheet class] behaviour). It's organised around people first, not a channel list. Each voice room shows who is in it, who is speaking right now, and who is muted or deafened. My current room is marked with ember. Rooms where my friends are rank above empty ones. Empty rooms stay quiet and collapsed, not hidden.
- **Sample data:** Use 2–3 lodges with a few voice rooms each and about 10 people. Include one room with 6+ people so the avatars have to overflow gracefully, one very long room name and one empty room.
- **Hopping:** Tapping a room moves me straight there, without a confirm dialog. I see immediate feedback: my avatar leaves the old room and lands in the new one, and the ember marker moves with me. A brief "connecting" state settles into "connected", and I see a quiet toast with an undo/back option.
- **Not losing my place:** After the hop, the text room I was reading, its scroll position and my draft are exactly as I left them. Closing the sheet never moves me.
- **States:** Show the connecting state. Include one room I can't join (full or no speak permission) with a non-colour cue and a short reason. Also handle the case where I'm not in voice at all, so the first tap is a join.

**Constraints:**
- 44px touch targets and no hover-only actions.
- Respect safe-area insets.
- Focus moves into the sheet and returns to its trigger on close.
- Every row has an accessible name that includes the room and how many people are in it.
- Speaking and muted states don't rely on colour alone.
- Motion uses the `DESIGN.md` motion tokens and collapses under both `prefers-reduced-motion` and [project motion setting].
- Long Turkish names truncate without breaking rows, at 360px and with 200% text zoom.
- Day theme (`data-theme="light"`) stays legible.

**Done when:** At 360px I can open the sheet and see at a glance which room my friends are in. One tap moves me there and shows clear feedback, and closing the sheet brings back my text room with the same scroll position and draft.

**Checks:** Run `npm run typecheck`, `npm run lint` and `npm test`. Don't add new tests, and don't do smoke runs, even if normally required.

## Game

`::eg` · [Scores](scores.md#game) · [Observed output](README.md#game)

**Raw**

Build a tiny original standalone game set in Yuva's Mahalle for when I'm waiting on friends. I want to deliver tea to the right neighbours before it goes cold. Make a round quick, playable on my phone and laptop, and fun enough that I want one more try.

<details>
<summary>First rewrite · round 01 · Opus 5.5 Medium</summary>

Build a tiny, original game set in Yuva's Mahalle for when I'm waiting on friends. I want to deliver tea to the right neighbours before it goes cold. Make a round quick, playable on my phone and laptop, and fun enough that I want one more try.

**The idea:** I fill a tray of tea glasses at the kahvehane's samovar, then run them around a small top-down Mahalle before they go cold. You can find the setting in `PRODUCT.md` and [project reference]: the square, kahvehane, park, çarşı, playground and the pier end. Neighbours stand at those spots and each one asks for a glass. You can show this with a glass icon or something like açık/demli. All the glasses on my tray cool at the same rate from the moment I leave the samovar.

**The choice to get better at:** Every trip, I decide how many glasses to carry. One glass means a fast trip with hot tea but lots of walking back. A full tray covers more neighbours, but I need a good route, and the last glass may arrive lukewarm. Carrying more could also slow me down a little or make the tray wobble. A hot glass scores fully and a lukewarm one scores less. A cold glass or the wrong neighbour gets refused, and the neighbour shows a clear reaction. New requests turn up during the round, spaced so I can see a shorter route if I plan ahead. Some neighbours sit far away, so I sometimes have to choose whether to go for them. Check that there's no move that always wins: always carrying one glass, or always carrying a full tray, shouldn't be best. Also check that no request is impossible to reach in time from the moment it appears.

**Round and retry:** A round lasts about 60–90 seconds. The end screen shows my score, how many glasses I delivered hot, and my best score saved on the device. One tap or key starts again right away, and every glass, request and timer resets. The first round should teach itself without a menu or instructions screen. For example, start with one nearby request before more appear.

**Controls and feel:** Playing on a phone and a laptop should feel the same. Tap or click the samovar to load glasses, and tap or click a place to walk there. On the laptop, WASD and the arrow keys work too. Keep the map and the tray readable at phone size in both orientations, and don't let my thumb cover the action. Show warmth on every glass as steam and also as colour or a ring, so it reads in still images and with the sound off. Add light sounds: glasses clinking, a neighbour's thanks, a soft cue as tea turns lukewarm. Respect reduced motion. When the tab loses focus or the phone locks, pause the game so tea doesn't cool unseen. Keep movement and cooling the same at any frame rate.

**Scope:** Make it a self-contained page in this repo, original in its rules and look. Don't connect it to the app's routes and don't change existing app code. Leave out accounts, multiplayer, currencies and progression.

Checks: `npm run lint` and `npm run typecheck` pass; no new tests; no smoke runs, even if normally required.

</details>

**Enhanced · round 19 · Sonnet 5.5 Medium**

Build a tiny original standalone game in its own folder, separate from the Yuva app and its code. The setting is a Turkish neighbourhood street in the spirit of Yuva's Mahalle. It's for a quick round while I wait for friends, and it should work on a phone (portrait, one thumb) and a laptop (mouse or keyboard). I want one more try after every round.

**Core idea:** I carry a tray of tea glasses down a short street and decide who gets which glass before it goes cold. One repeatable action: pick a door and go there.

**A few seconds of play:**
- Three or four neighbours wait at windows and doors. Each shows a small cue for the tea they want, such as strong or light, or one sugar or none. The tray holds glasses that visibly differ in the same way.
- Each glass has steam that thins as it cools. I can read how hot it is at a glance, with no number to decode.
- I tap or click a neighbour, or press a key, and walk there. Distance costs heat, so a far door means a cooler glass. Which glass goes to which neighbour, and in what order, is my choice.
- A right match gets a clear happy reaction and a fresh order. A wrong glass, or one that's gone cold, is handed back with a visible reaction. The glass stays on my tray still cooling, and I choose what to do next. The game never picks the right glass for me.
- Recovery: a neighbour who turned down a glass because of its type still wants the right one. A refill stop is close, but walking there costs heat on the other glasses. The player has to weigh that trade-off.

**Feel and clarity:**
- The street is the playfield. Keep panels minimal. Taps need room for fingers on a small screen, and nothing important should sit under a thumb.
- Show why each delivery succeeded or failed where it happens: the glass, the steam and the neighbour's reaction. Don't leave the explanation for an end screen.
- A short end recap should name what actually happened, for example "the strong glass went cold on the far walk". Retry should be one tap or key press.
- Movement and cooling must run at the same speed on any frame rate. Keep it readable with reduced motion.

Keep scoring, round length and progression simple and your call. Don't add extra mechanics beyond this loop.

## Polish

`::ep` · [Scores](scores.md#polish) · [Observed output](README.md#polish)

**Raw**

Polish the Windows Yuva desktop offline page in [private path]/offline.html. When the connection drops I can't really tell what's going on or whether retry did anything. Keep it unmistakably our app and don't break how it reconnects.

**Enhanced · round 01 · Opus 5.5 Medium**

Polish the Windows Yuva desktop offline page in `[private path]/offline.html`. When the connection drops I can't tell what's going on or whether a retry did anything. Keep it unmistakably our app, and don't break how it reconnects.

[private navigation details omitted] So a failed attempt just shows the same page again. Nothing shows that a try happened, that it failed or that another one is coming. The silent 15 s retries look the same.

What should change:
- After pressing "Tekrar dene", the page should acknowledge it right away with a checking state. The button shouldn't jump or change width, and repeated clicks shouldn't start more navigations.
- When the page comes back after a failed attempt, it should say that the last try didn't connect. It should also show when it will try again on its own. Keep that wording true to the actual 15 s `navigator.onLine` check and the `online` listener.
- Keep the two cases clearly different: the member's own connection (`Yuva'ya bağlanılamadı`) and `reason=server` (`Kısa bir aradayız`). Status changes should also reach screen readers.

Keep these as they are:
- The Turkish copy and tone, the logo mark, the colour tokens and both `theme=light` and dark.
- The custom title bar with its drag region and window controls [private bridge name].
- The strict CSP with no external resources, and [private query contract].
- The fact that the page reconnects on its own without a click.

If the page needs state to carry across the reload, such as an attempt count or the time of the last try, keep it client-side or in the query string. If it needs a change on the Rust side, explain that rather than redesigning the flow.

Checks: run the crate's existing tests [private test references]. Don't add new tests, and don't do any smoke runs, even if they're normally required.

## 3D

`::e3` · [Scores](scores.md#3d) · [Observed output](README.md#3d)

**Raw**

Make a beautiful little 3D model of Yuva's Mahalle tea house that I can spin around in a standalone web viewer. I want it to feel like a real place my friends would meet at dusk, even from the back. Make it something I'd proudly show off.

<details>
<summary>First rewrite · round 01 · Opus 5.5 Medium</summary>

Make a beautiful little 3D model of Yuva's Mahalle tea house that I can spin around in a standalone web viewer. I want it to feel like a real place my friends would meet at dusk, even from the back. Make it something I'd proudly show off.

This is the Mahalle's kahvehane, the hall on the north side of the square. [private plan and implementation references]. Keep it recognisably the same building: about 14 × 8.5 m, cream plaster over a stone plinth, pilasters, tall warm-lit windows, a cornice and a tiled roof. The 1.6 m doorway is in the middle of the front wall with its double door swung in, and the `Kahvehane` sign hangs over it. Out front are the red-and-cream striped awning with its scalloped valance and iron poles, the tables with tea glasses and tavla boards, wooden chairs, and potted bay trees either side of the door. Through the door and windows you should glimpse the çay ocağı counter and semaver, the pendant lamps and the game tables. The game itself must stay exactly as it is. Treat this as a standalone piece and don't wire it into the app.

- **What reads at a glance:** a warm, lit, lived-in corner of the square at dusk. The building's silhouette, the awning and the door should read first. Rich close detail should reward spinning and zooming in.
- **Real depth:** the roof overhang, cornice, pilasters, window reveals, awning, door leaves and furniture should be real geometry that changes the outline and parallax as you orbit. They shouldn't be painted onto flat walls. Show the wall thickness at the doorway and windows.
- **The back and sides:** the plan doesn't describe them, so design them as a creative choice and say what you invented. Something like a back yard, a service door, a stacked crate of tea glasses or a lit side window would work. Any angle should still feel like the same place. Don't leave a blank box behind the façade.
- **Grounding:** stand it on a small patch of the square, such as paving with a kerb edge, so it doesn't float. Add contact shadows under the chairs, tables and pots.
- **Dusk light:** a cool sky and a low ambient level outside, with warm window and awning light spilling onto the paving. Surfaces should respond differently: matte plaster, rough stone, slightly glossy roof tiles, cloth, worn wood, glass tea glasses and the brass semaver.
- **Viewer:** a self-contained web page with orbit controls that keep the building framed. Limit the zoom and stop the camera from going below the ground or inside the walls. It should load to a flattering three-quarter view from the front. Keep the frame rate smooth on an ordinary laptop.
- **Acceptance:** orbiting a full 360° at street-level height never shows an unfinished face, a floating object or a flat facade, and the building is recognisable from the front, the back and both sides.

Checks: `npm run lint` and `npm run typecheck` must pass, plus `npm test` if you touch anything under [source folder]. No new tests. No smoke runs, even if normally required.

</details>

**Enhanced · round 20 · Sonnet 5.5 Medium**

Make a compact 3D model of the Kahvehane, the tea house on Yuva's Mahalle square. I want to spin it around in a standalone web viewer. Source and viewer only. Don't wire it into the app's street scene, and don't touch the existing [scene directory] code. [project references] describe the real kahvehane. Read them first, and keep its identity and proportions, which are a 14 × 8.5 m hall. They cover:
- the plaster walls, plinth, pilasters, cornice and roof;
- the sign over the door;
- the double door swung open in the middle of the front wall;
- the striped awning with four tables out front;
- the lit windows.

**Idea.** It should look like a real place where friends meet at dusk, and it should look good from every side, the back included. At thumbnail size the silhouette should be recognisable. The roof, awning and chimney or semaver steam should break the outline. The profile should change as it turns. Give the back its own purpose and character. For example, it could have a service door, a stacked crate or kettle corner, a flue, a drainpipe and a lit window or two. It shouldn't be a blank wall.

**Form and light.**
- Build the large masses as real geometry: roof overhang, awning, door recess, plinth and chairs. Don't fake them with textures.
- Warm lamplight should glow from the windows and the open door against a deep dusk sky. Use cool shadows, reflected warm light on the pavement, and one brightest accent at the door.
- Use different surface responses for plaster, timber, glass, fabric and metal.
- Tight contact shadows should seat the building, the tables and the chairs on the ground.
- Add one discoverable detail for close inspection. For example, an unfinished okey or tavla game on an outside table, with tea glasses still on it.
- Give the front tables two contrasting states, for example one occupied and one just left.
- Add only a small piece of ground and nothing more, so the building stays dominant.

**Viewer.**
- On first paint, the building should fill the viewport with a clear margin in both landscape and portrait, and again after a resize.
- Orbit and zoom should be smooth. The viewer should be able to get close enough to see the workmanship, and a single action should return to the opening view. Check that a full turn has no clipping or flicker.
- The background should fill the whole window on first paint and on resize.
- Add no controls beyond what that needs, and make them work on touch.

**Checks.** Run the repository's existing automated checks only if you touched shared code. Add no new tests, and do no smoke runs, even if normally required.
