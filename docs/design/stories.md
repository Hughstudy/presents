# 十五封年信 · 故事与插画对照表

[项目首页](../../README.md) · [修改索引](../README.md) · [小事信需求](../prd/letters.md) · [视觉与素材](README.md)

点故事名可以试拆线上示例，点文件名可查看原图。要改某一封，在 [gift/stories.js](../../gift/stories.js) 搜索对应的 `kind`。本表只列定位信息，完整文案保留在代码中。

| 日期 | 试拆示例 | 代号 kind | 编码 code | 插画文件 | 纸色 tone |
| --- | --- | --- | --- | --- | --- |
| 初一 | [半碗面](https://hughstudy.github.io/presents/#little=noodle) | `noodle` | `a` | [noodle.svg](../../gift/noodle.svg) | `sun` |
| 初二 | [留灯](https://hughstudy.github.io/presents/#little=lamp) | `lamp` | `b` | [lamp.svg](../../gift/lamp.svg) | `lamp` |
| 初三 | [最后一个饺子](https://hughstudy.github.io/presents/#little=dumplings) | `dumplings` | `c` | [dumplings.webp](../../gift/art/dumplings.webp) | `peach` |
| 初四 | [剥好的橘子](https://hughstudy.github.io/presents/#little=tangerine) | `tangerine` | `d` | [tangerine.webp](../../gift/art/tangerine.webp) | `mint` |
| 初五 | [偏过来的伞](https://hughstudy.github.io/presents/#little=umbrella) | `umbrella` | `e` | [umbrella.webp](../../gift/art/umbrella.webp) | `sky` |
| 初六 | [没扔的车票](https://hughstudy.github.io/presents/#little=ticket) | `ticket` | `f` | [ticket.webp](../../gift/art/ticket.webp) | `rose` |
| 初七 | [一杯温水](https://hughstudy.github.io/presents/#little=thermos) | `thermos` | `g` | [thermos.webp](../../gift/art/thermos.webp) | `butter` |
| 初八 | [给我留的座](https://hughstudy.github.io/presents/#little=chair) | `chair` | `h` | [chair.webp](../../gift/art/chair.webp) | `mint` |
| 初九 | [分我的耳机](https://hughstudy.github.io/presents/#little=earbud) | `earbud` | `i` | [earbud.webp](../../gift/art/earbud.webp) | `lilac` |
| 初十 | [备用钥匙](https://hughstudy.github.io/presents/#little=key) | `key` | `j` | [key.webp](../../gift/art/key.webp) | `peach` |
| 十一 | [忘还的围巾](https://hughstudy.github.io/presents/#little=scarf) | `scarf` | `k` | [scarf.webp](../../gift/art/scarf.webp) | `sky` |
| 十二 | [拍糊的合照](https://hughstudy.github.io/presents/#little=camera) | `camera` | `l` | [camera.webp](../../gift/art/camera.webp) | `butter` |
| 十三 | [口袋里的糖](https://hughstudy.github.io/presents/#little=snack) | `snack` | `m` | [snack.webp](../../gift/art/snack.webp) | `rose` |
| 十四 | [冰箱上的字条](https://hughstudy.github.io/presents/#little=note) | `note` | `n` | [note.webp](../../gift/art/note.webp) | `mint` |
| 元宵 | [楼下的仙女棒](https://hughstudy.github.io/presents/#little=firework) | `firework` | `o` | [firework.webp](../../gift/art/firework.webp) | `dusk` |

## 改一句话

以初五为例，在 [stories.js](../../gift/stories.js) 搜索 `kind: 'umbrella'`。首页列表显示的是 `hook`，写信选图时显示的是 `title`。

| 想改的位置 | 字段 | 初五的内容 |
| --- | --- | --- |
| 封面选择器和插画名称 | `title` | 偏过来的伞 |
| 列表首行、示例封套、正文里的逗趣句 | `hook` | 咱俩淋的，是同场雨？ |
| 拆开后最醒目的回忆 | `memory` | 到站才看清，你半边肩膀都湿透了。 |
| 故事经过和最后一句 | `body` 和 `sign` | 伞又挪过来一寸，结尾写「下次换我撑。你走里边。」 |
| 收信人和写信人 | `to` 和 `from` | 林林和小川 |
| 选择这张图后点「给我个提示」 | `prompt` | 哪一次，你后来才发现对方在照顾你？ |

有三处文字需要另找文件。

- **首页橘子那句话**在 [Home.tsx](../../src/Home.tsx) 里单独排版。改初四原文时一起核对[首屏配图和分行](README.md#为什么首页用橘子)。
- **个人信件封面**用 [words.js](../../gift/words.js) 的 `coverTitle`，聊天引导语用 `shareText`。个人逗趣句只在拆开后展示。写信页主问题在 [app.js](../../gift/app.js) 的 `write`，自动配图关键词在 [words.js](../../gift/words.js) 的 `coverWords`。
- **小程序公开信**在 [calendar.js](../../mini/shared/calendar.js) 的 `samples`。初五是外婆的饺子，与网页版的伞分开维护。

## 换图、调色或调序

1. [art.js](../../gift/art.js) 显式导入初一和初二的 SVG，其余按 `gift/art/<kind>.webp` 取图。只换画风时保留文件名和物件含义，旧信也会用到新图。
2. [paper.css](../../gift/paper.css) 用 `tone` 对应的类名控制纸色。多封信可能共用一种颜色，先按表格最后一列查影响范围。
3. **数组位置决定日期，永久标识决定旧链接打开哪幅图。** 示例与旧信使用 `kind`，新版小事信使用 `code`。保留二者的对应关系，停用的编码不再分配。调序前同时检查日期、首页试拆入口、自动配图和测试中的原有顺序约束。

## 改完怎么检查

- 运行 `npm test`。[年信测试](../../tests/gift.test.ts) 核对 15 幅插画各不相同、每幅大于 4,000 字节、每行 `hook` 最多 6 个 UTF-16 单元、编码顺序为 `a` 到 `o`，以及字段唯一性和链接往返。
- 对照 [Web 验证步骤](../development/web.md)，检查列表、试拆、提示、手选图、自动配图、收信页、分享封面和小签。文案调整还要核对[浏览器用例](../../tests/flows.spec.ts)与[小事信专项](../../scripts/check-gift.mjs)中的固定字句。
