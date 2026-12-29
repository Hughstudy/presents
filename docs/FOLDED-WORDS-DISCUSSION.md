# Folded words · native WeChat pilot

The [PM brief](https://github.com/Hughstudy/presents/blob/9ed80377295f05889b9021fb518e9caeb6be393d/docs/prd/build.md), [visual rules](https://github.com/Hughstudy/presents/blob/9ed80377295f05889b9021fb518e9caeb6be393d/docs/prd/visual.md) and [acceptance cases A–K](https://github.com/Hughstudy/presents/blob/9ed80377295f05889b9021fb518e9caeb6be393d/docs/prd/acceptance.md) are pinned to `docs/project-guide@9ed8037`. [Pilot decision](https://github.com/Hughstudy/presents/pull/6#issuecomment-8183721119). The four existing Mini Program routes remain first. Web and its existing links are unchanged.

## Try it locally

Import `mini/` in WeChat DevTools. Keep the default homepage. Use custom compile conditions for the following entries.

| Page | Query | Check |
| --- | --- | --- |
| `pages/fold/index` | Empty | Try the example, choose a boat and select 用这句. Finish with 折起来. Open or preview before sharing. |
| `pages/unfold/index` | `v=1&sid=a1.0&fold=boat` | Start sealed. Open to 我随口一说，你却记得那么认真。 |
| `pages/unfold/index` | `v=1&sid=b1.1&fold=flower` | Start sealed. Open to 跟你聊过，心里轻松多了。 |
| `pages/unfold/index` | `v=01&sid=a1.0&fold=boat` | Show the unavailable message without reusing another card. |

Change 说 to 提. The author can still fold, hand over a sealed gift, or preview a PNG that shows every word. Typing 说 again keeps the work personal. Replacing it with the public sentence requires deliberate adoption. Anyone with the public card may open or forward it. There is no author verification, private remote interactive channel or delivery receipt.

## Evidence and open gates

Use Node 24 and run `npm test` and `npm run build`. The focused command is `node --experimental-strip-types --test tests/fold*.ts tests/mini.test.ts tests/private-card.test.ts`. The page tests simulate WeChat events. A separate offline check compiled WXML/WXSS, mapped controls into Chromium and rendered the actual Canvas code with synthetic text.

| Cases | Local checks | Required before rollout |
| --- | --- | --- |
| A–D | Exact inputs, all 18 variants, adoption, edit, cancel, undo, fold provenance | Real IME, keyboard, cursor and draft recovery |
| E–F | 1200px-wide PNGs, stale and denied operations, reviewed snapshot, neutral fallback | Verify actual received files, cover crops, cancellation and hidden menus on device |
| G–I | All 36 public paths, A → B → invalid → A, resume, independent receiver | Real cold and warm opens on two phones and accounts, third-account forwarding, prior version and offline checks |
| J–K | 320/375/430px, default and enlarged text, both folds, direct read, interruption and resealed handover | Device font fallback, accessibility, safe areas, frame pacing and real handover |

The project uses `touristappid`. True delivery requires an authorized experience build. Block rollout on missing or incorrect text, unexpected exposure, stale output or a simulated result presented as real.

Start the human pilot with free choice. Then compare the public boat, a one-character edit as a PNG and the same edit in the existing Web envelope with a fictional signature. Record host access failures separately. Pause expansion if authors give up intended wording for interactivity, recipients remember only the animation or feel obliged to reply. Keep private text and identities out of the test record.
