# Paper cut, advanced mode

Status: scope agreed with the owner on 2027-01-01, built on [pull request 8](https://github.com/Hughstudy/presents/pull/8). Merging publishes the site, so the merge is the owner's decision.

## Entering from home

The [home scene](../src/CutScene.tsx) shows a single tilted sheet of ivory xuan paper with a brush-written couplet, a randomly chosen red window flower and a small vermilion seal. The first tap determines what opens in `#cut-free`.

- Tap 「就这一张」 on the seal to keep the displayed flower and its couplet and write a greeting. In `#cut-free`, tap 「折回去再剪」 directly in the writing view to edit the pattern. The couplet and greeting stay intact.
- Tap elsewhere on the artwork to bring in a fresh sheet of red paper. Three folds turn it into a blank triangle ready for the first cut. Skipping the animation or enabling reduced motion leads to the same triangle.
- When a local draft exists, 「继续上次」 resumes it. Both ways of starting a new piece ask for confirmation before replacing that draft.

Opening `#cut-free` directly restores the local draft or shows a blank folded triangle immediately. The original six fixed positions remain available at `#cut`. See [the guide](PAPER-CRAFT.md) for both modes.

## Original first version

1. **Place.** Pick a shape and tap anywhere on the folded paper. Move, turn or resize it before cutting. It snaps to a fold when it is near one.
2. **Random.** A button suggests shapes and places. It never moves or changes cuts the maker made, and its suggestions can be undone.
3. **Real paper.** A cut goes through all eight layers. Loose pieces fall, overlapping cuts merge, and very thin spots get a warning before unfolding.
4. **Splits.** If a cut splits the paper, the bigger part stays. A tap keeps the other part instead.
5. **Unfold, fold back, keep.** The sheet unfolds slowly as in the basic mode and folds back for more cuts. Undo and restart work. A draft stays on the device, so leaving the page does not silently lose the work.
6. **Give.** Both modes support a sealed letter link or a PNG.
7. **A place of its own.** The owner asked for a personal touch and a designed background, and chose a morning paper window. The maker picks whose shadow falls on the paper.

Freehand cutting with a finger remains out of scope.

## Must keep working

The basic mode, every other part of the site, and old letters and links.

## Design

### Where it lives

- `#cut-free` opens the free editor. `#cut-letter=` opens a received letter from either mode.
- The basic page gets one text link at its end: 「想剪在哪儿就剪在哪儿？试试随心剪」. Nothing else on the page moves. With cuts on the paper, the link asks before leaving, as 「另剪一张」 does.
- Both modes share the unfolding, note, preview and PNG export flow in `gift/cut-stage.js`. The unfolding in `gift/cut-paper.js` takes the outline to draw as a parameter.

### Paper calculation

- `gift/cut-sheet.js`, without DOM or canvas. The folded eighth has corners (0,0), (200,0) and (200,200), folds on y=0 and y=x, and its free edge on x=200.
- The paper is 800 scan lines, 0.25 units apart. Each is a short list of intervals that are still paper. A cut subtracts a polygon from these lines. Neighbouring intervals that touch belong to one part.
- A part that touches both folds opens as 1 piece, one fold gives 4, no fold gives 8. The biggest part on the folded paper stays. Specks under 1 square unit vanish.
- Shape, place, size and turn are rounded before cutting, and sine and cosine are rounded as well. The same list of cuts must give exactly the same paper on every device.
- The picture is traced from the scan lines, so the maker sees what was calculated.
- Thin spots come from a distance map of the folded eighth, with cells of half a unit. It measures to cut edges and the free edge only. **A fold is not an edge**, because the paper continues across it. A mirror image of an edge is never nearer than the edge itself, so this gives the same distances as the opened sheet.
- A cell counts as open if any part of a cut touches it, read from the scan lines. Otherwise the sharp end of a crescent would be lost between two cells.
- Every cell takes the name of its nearest opening. Where two names meet, or one meets its own image behind a fold, the paper is as wide as the way to both. That finds every thin bridge, however short. A tongue that hangs inside one single opening is found by letting the broad paper grow back into the narrow. The tip of a point is not a thin spot, because nothing hangs on it. Warn below about 5 units. This runs after a cut, never during a drag.

### Cutting

- A tap puts a dashed shape on the paper. Dashed means not cut yet. The main button reads 「剪下去」 while something is dashed and 「展开看看」 otherwise.
- Drag anywhere on the board to move the shape. One handle turns and resizes it. Everything also works with single taps: tap another place, or use buttons for turn, smaller, larger and cancel. On a keyboard, arrow keys move the shape and Enter places it.
- The centre snaps to a fold or to the free edge within 6 units. Until the maker turns a shape, it follows the fold it snaps to. Arrow keys do not snap.
- Six shapes: petal, crescent, diamond, circle, drop, heart.
- A cut that removes nothing, or leaves less than 1% of the sheet, is refused with a message and adds no undo step.
- When a fallen part is at least 1% of the sheet, its place stays as a faint outline until the next action. Tapping it, or the button 「留另一块」, keeps that part instead.
- If the kept part misses a fold, it opens as 4 or 8 loose pieces. That is allowed, with a warning before unfolding.

### Random

- The button adds a dashed group. 「剪下去」 cuts it as one undo step, pressing the button again swaps the group, and cancel removes it. Cuts already made are never touched.
- Big shapes sit on the folds, small ones between them, and an even row on the rim, with at least 6 units of paper around each. A crescent sits on a fold only with its own axis along the fold. A group is rejected if it loosens paper or adds a thin neck.

### Warning, draft and motion

- Thin spots are marked on the paper soon after the cut. A line of text counts them and the button changes to 「照样展开」. There is no extra dialog, because opening loses nothing.
- Only `#cut-free` saves a draft. It holds the steps, the paper colour, whether the sheet was open, the window shadow, the selected or custom couplet, the greeting and the optional signature. A step is one cut or one random group, **together with the part that the maker chose to keep**, as its place in the order of size. Replaying the steps therefore gives the same paper after a swap too. It is kept in `localStorage` after every change and restored on return. The page says that the message is stored too. 「另剪一张」 deletes the draft. If storage fails, the page says so at once.
- Unfolding keeps the hinges and the 3.2 seconds of the basic mode. Reduced motion, skip and going to the background land on the same still picture. 「减少动效」 also ends a letter that is being sealed.
- For 620 ms after 「剪下去」 the button waits, so that the second tap of a slow double tap does not open the sheet.

### The table and the window

- `gift/cut-window.js` draws both from code, without image files. While cutting, the sheet lies on a wooden table in the light of the window. While it unfolds, the table fades into the window, and the flower ends up in the middle frame with the paper showing through its holes.
- Only `#cut-free` offers 「窗影」. Select a plum branch, bamboo or a cat while cutting or viewing the open flower. The shadow appears immediately and carries through to the PNG.
- Shadows stay faint behind the title and the hint. A test measures the contrast of every text on the table for each shadow, and it must be above 4.5.
- Each background is a still picture that is drawn again only for another shadow or size. During a turn the folded layers move as ready pictures, because filling every outline again for each layer was twice as slow as the basic mode.

### The desk

A letter is written, folded, sealed and read on the same table in paler wood, with the chosen shadow at the foot of the screen. Letters of the fixed mode have the light of the window without a shadow.

- [The desk](../gift/cut-desk.js) is one still picture of at most two million pixels below the page, which crops it. It is drawn while the flower hangs in the window, and for the reader after the envelope is there. Only another screen or shadow needs a new one. If an opened picture or enlarged text makes the page longer than that, the wood goes on below, and what was in view stays as it was.
- The sheet has the long fibres of xuan paper. Its grey mat is left to the PNG. The colour of the flower shows faintly through the closed envelope.
- The seal is pressed once, a little uneven. Every copy of it in a letter is that same print.
- A test measures the contrast of every text on the desk for each shadow, and it must be above 4.5.

### Writing on the paper

Both modes let the maker edit the upright ivory xuan paper directly. Every new sheet, including the one on the home page, starts with a curated brush couplet of five characters per column. The maker can keep it without entering anything.

- Tap the couplet or 「改题词」 at the upper right of the paper to choose from four presets. Tap 「换一组」 for another four.
- Tap 「自己写」 to enter both lines in one field, with up to seven characters per column. Use a comma to mark the break or let the editor split the text automatically. 「取消」 keeps the original couplet.
- The chosen couplet stays with the flower through edits and refolding and appears in the exported PNG.
- Tap the message below the flower to write the greeting. The name stands right below it, with up to 20 characters. The same seal shows beside the name and faintly on the sheet, where it will be printed. Without a name that place stays empty, and a plum blossom closes the letter.
- On a phone the row with 「挑一句」, the name and 「盖印封信」 stays at the lower edge of the screen. Its height is kept free with `scroll-padding-bottom`, so that the browser shows the line being written above it, also while the keyboard is open. If text is enlarged so much that the row would take more than about half of the screen, it waits below the letter instead.
- The greeting and signature use the bundled Ma Shan Zheng calligraphic font. Missing glyphs use system fonts. See [Slow connections](#slow-connections) for how it is loaded.
- The PNG includes the complete greeting. The name appears only inside the seal. Leaving the name blank omits the seal entirely. Editing prompts and the wooden frame stay out of the image.

### Sharing a sealed letter

Tap 「盖印封信」 once, and [the seal](../gift/cut-sealing.js) does the rest in 5 seconds: it is carved, dipped in vermilion ink and signs the open sheet. It waits in its ink while the sheet folds, then closes the letter across the edge of the vertical paper strip. Without a name the sheet stays blank and the whole takes 4.3 seconds. 「跳过动画」, 「减少动效」 and going to the background lead to the same letter at once.

- A print appears in the moment the wood touches the paper, and exactly there. The places are measured again when the screen changes, such as when the keyboard closes after the tap.
- The signed sheet and its picture are made while the maker pauses, so the movement starts at once. The faces that fold are ready before the first move. Only the seal is drawn for each frame, on a canvas no larger than itself.
- If the movement fails on a phone, the letter is sealed without it.

Once sealed, the maker can try opening the envelope, copy its link, download the PNG or share the image on supported devices. Expand 「查看成品图」 to inspect the image or tap 「继续修改」 to unfold the sheet and go on writing, or to change the name.

「复制拆封链接」 copies the bare link and stays the first choice. 「复制文案和链接」 puts one line before it, because a link alone looks like an advertisement: 「给你剪了一朵窗花，还写了几句话，点开慢慢看：」. It tells nothing of the letter itself.

Web views inside apps may refuse the Clipboard API. The page then selects the text and copies it with the older command. It says 「已复制」 only if the whole text was selected and nothing cancelled the copy. Otherwise the selected text stays on the page for a long press.

The reader can tap the closed letter anywhere or drag its strip to the right to peel it off, then reseal the letter. The strip uses the existing signature field, so previously issued links still open.

「放大读信」 below the open letter shows the same words as large text, 28 px at a width of 320 and 33 px at 390. It follows the text size that is set in the phone, can be read aloud, and closes with 「返回」 or Escape. The picture stays as it is for a long press. Browsers without the dialog element, such as iOS before 15.4, do not get the button.

**Anyone with the full link can read it.** There is no encryption or identity check. The [fragment codec](../gift/cut-letter.js) encodes the paper colour, complete cut geometry, selected shadow if applicable, couplet, greeting and signature in `#cut-letter=`. Resealing the envelope or deleting the local draft leaves shared copies readable.

The fragment is limited to 4,096 characters including the `#`. Free-mode letters support up to 160 cuts across all steps. For larger designs or truncated chat links, send the PNG.

### Slow connections

[A script](../scripts/font.mjs) turns the brush font into 30 small faces. The first has the labels of the site and its own file. The others follow each other in one file, and [the loader](../gift/cut-ink.js) uses each as soon as it has arrived. The script also draws the same outlines with fewer points, which halves the font from 2.7 to 1.3 MB. No outline moves by more than 0.5 % of the character's size, a third of a pixel in the finished picture. Only 40 loose specks are gone, each smaller than one such pixel.

**The requests say nothing about the words.** Every phone reads the same file from start to end with one request, whatever a letter says. The loader asks for it, never the style sheet, so neither typing nor opening a letter can start a request. One request for each face would be worse: a phone that stops to draw a letter asks for the next face later, which shows the last face that the letter needed. For the same reason nothing is drawn ahead of time before the whole font is there. Anyone who can watch the network still sees that somebody opens a letter, and when. If the connection breaks while a phone draws a letter that was torn open early, the place where the next request goes on can still hint at which faces the letter needed.

The order decides how long a letter waits. Characters for family, food, home and names come early, so that half of our test letters are complete after about 400 KB. To bring others forward, add words to the list in the script.

- Once the whole font is there, the reader's letter is drawn while its envelope still lies there. A strip that is torn earlier opens the letter as soon as its own characters have arrived. Until then the hint says 「信在路上，马上就到」.
- Nobody waits for the font without an end: 4 seconds after a tear, 3 seconds at 「盖印封信」. After that the whole text uses the system font, never a mix of both. If the brush font arrives later, the next opening shows it. Nothing is drawn while the letter unfolds.
- If the file breaks off or nothing comes for 8 seconds, the next try goes on after the last whole face, and past the browser's cache. Each wait is twice as long as the last one, and after nine fruitless tries only a connection that returns starts anew. The loader checks the start and the length of every face, so that the login page of a hotel's network does not pass for a font. Once the file is complete, writing works offline.
- [The start page](../index.html) says 「正在打开，请稍等…」 after 1.5 seconds and offers 「再试一次」 after 8 seconds, or at once when a file is lost. Trying again keeps the whole address with the letter, and the flower and couplet that were chosen on the first page. Back and Forward then work as usual.
- If the phone cannot draw a letter, the envelope closes again with 「信没能展开，请再拆一次」. Only an incomplete link blames the link. A full stop or a bracket after a link does no harm, nor do parameters that a chat adds, such as `&from=singlemessage`.

Run `node scripts/font.mjs` after changing a couplet, a suggested line or a label in brush lettering. It takes about half a minute.

### Checks

- Unit tests for cuts on a fold, across both folds, on the edge, overlapping, splitting and almost cut through, for strips along each fold just under and over the 5 unit limit, for exact replay, also after keeping the other part and cutting again, for the piece count against a separate count on the opened sheet, and for hundreds of seeded random groups.
- Browser tests with taps only, dragging and the keyboard, for the draft (including a reload after 「留另一块」), for 44 px targets at 320 px width, and on a slowed processor.
- Browser tests for slow, stalled and lost files, and a unit test for what a letter may cost.
- [Browser tests](../tests/cut-touch.spec.ts) for fingers, a phone's keyboard, text enlarged to 150 % and a refused clipboard, at 320 and 390 px, for the places of both prints, and for a sealing that is broken off in any of its parts.
- Browser tests for [the desk](../tests/cut-desk.spec.ts) and for [the large text](../tests/cut-reading.spec.ts), also enlarged to 200 %.
- The basic mode's tests pass without edits.
- A real phone, WeChat and the native share sheet need a person. [The checklist](WECHAT-TEST.md) has a part for this letter.
