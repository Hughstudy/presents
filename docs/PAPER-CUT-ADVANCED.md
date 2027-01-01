# Paper cut, advanced mode

Status: scope agreed with the owner on 2027-01-01. The design below is under review on [pull request 8](https://github.com/Hughstudy/presents/pull/8). Nothing is built yet.

The paper cut game at `#cut` has six fixed places, which suits people who have never cut a window flower. That basic mode stays the default and does not change. The advanced mode sits beside it for people who want to choose the place themselves.

## First version

1. **Place.** Pick a shape and tap anywhere on the folded paper. Move, turn or resize it before cutting. It snaps to a fold when it is near one.
2. **Random.** A button suggests shapes and places. It never moves or changes cuts the maker made, and its suggestions can be undone.
3. **Real paper.** A cut goes through all eight layers. Loose pieces fall, overlapping cuts merge, and very thin spots get a warning before unfolding.
4. **Splits.** If a cut splits the paper, the bigger part stays. A tap keeps the other part instead.
5. **Unfold, fold back, keep.** The sheet unfolds slowly as in the basic mode and folds back for more cuts. Undo and restart work. A draft stays on the device, so leaving the page does not silently lose the work.
6. **Give.** The receiver gets a picture, as in the basic mode.

## Not in this version

- Cutting freely with a finger.
- A link that the receiver can unfold. Anyone with such a link could read the message.

## Must keep working

The basic mode, every other part of the site, and old letters and links.

## Design

### Where it lives

- Route `#cut-free`, loaded only on that route like the other apps in `gift/entry.js`. `#cut=` stays free for the later receiver link.
- The basic page gets one text link below its main button: 「想剪在哪儿就剪在哪儿？试试随心剪」. Nothing above it moves. With cuts on the paper, the link asks before leaving, as 「另剪一张」 does.
- The note, the preview and the PNG export move out of `gift/cut.js` into a module that both modes use. The unfolding in `gift/cut-paper.js` takes the outline to draw as a parameter. Board pixels, layout and PNG bytes of the basic mode must be identical before and after.

### Paper calculation

- `gift/cut-sheet.js`, without DOM or canvas. The folded eighth has corners (0,0), (200,0) and (200,200), folds on y=0 and y=x, and its free edge on x=200.
- The paper is 800 scan lines, 0.25 units apart. Each is a short list of intervals that are still paper. A cut subtracts a polygon from these lines. Neighbouring intervals that touch belong to one part.
- A part that touches both folds opens as 1 piece, one fold gives 4, no fold gives 8. The biggest part on the folded paper stays. Specks under 1 square unit vanish.
- Shape, place, size and turn are rounded before cutting, and sine and cosine are rounded as well. The same list of cuts must give exactly the same paper on every device.
- The picture is traced from the scan lines, so the maker sees what was calculated.
- Thin spots come from a distance map of the folded eighth. It measures to cut edges and the free edge only. **A fold is not an edge**, because the paper continues across it. A mirror image of an edge is never nearer than the edge itself, so this gives the same distances as the opened sheet. Shrink the paper by 2.5 units from those edges. A leftover strip that joins two places of the shrunk paper, or one place to its own mirror image across a fold, is a neck. A sharp tip is not. Warn below 5 units. This runs after a cut, never during a drag.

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
- The draft holds the steps, the paper colour, whether the sheet was open, and the message. A step is one cut or one random group, **together with the part that the maker chose to keep**, as its place in the order of size. Replaying the steps therefore gives the same paper after a swap too. It is kept in `localStorage` after every change and restored on return. The page says that the message is stored too. 「另剪一张」 deletes the draft. If storage fails, the page says so at once.
- Unfolding keeps the hinges and the 3.2 seconds of the basic mode. Reduced motion, skip and going to the background land on the same still picture.

### Checks

- Unit tests for cuts on a fold, across both folds, on the edge, overlapping, splitting and almost cut through, for strips along each fold just under and over the 5 unit limit, for exact replay, also after keeping the other part and cutting again, for the piece count against a separate count on the opened sheet, and for hundreds of seeded random groups.
- Browser tests with taps only, dragging and the keyboard, for the draft (including a reload after 「留另一块」), for 44 px targets at 320 px width, and on a slowed processor.
- The basic mode's tests pass without edits.
- A real phone, WeChat and the native share sheet need a person.
