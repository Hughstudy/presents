# 按功能找文件

[项目首页](../README.md) · [产品定义](prd/core.md) · [PRD 五层总览](prd/README.md) · [视觉与素材](design/README.md) · [开发指南](development/README.md) · [微信真机测试](testing/wechat.md)

**先看按钮上的字。** 「写一件小事给 TA」由 [gift/app.js](../gift/app.js) 负责，「写张贺卡」由 [src/Compose.tsx](../src/Compose.tsx) 负责。两处都有封面、正文和分享，改动各自独立。

[首页](#首页) · [小事信](#小事信) · [普通贺卡和祝福历](#普通贺卡和祝福历) · [春节换年](#春节换年) · [目录分工](#目录分工) · [旧文档去向](#旧文档去向)

## 首页

表中的函数名和样式名都可以在对应文件内搜索。改完先对照[首页验收](prd/README.md#首页怎样引导用户)，再看[浏览器用例](../tests/flows.spec.ts)。

| 想改哪里 | 先打开 | 关联位置 |
| --- | --- | --- |
| 橘子那句话、称呼、署名、桌角插画 | [Home.tsx](../src/Home.tsx) 的 `blockquote` 和 [desk.webp](../src/desk.webp) | [首屏样式](../src/home.css) 的 `.line`、`.said`。原文另见[初四的故事](design/stories.md) |
| 写信、试拆、祝福历、贺卡四个入口 | [Home.tsx](../src/Home.tsx) 的 `Home`、`openSample` | [main.tsx](../src/main.tsx) 的 `writeLittle`、`create`、`compose` |
| 列表先露几封、看全部、返回定位 | [Home.tsx](../src/Home.tsx) 的 `firstFew`、`YearLetters` | [app.js](../gift/app.js) 的 `backToLetters` 和[列表样式](../src/home.css) |
| 顶栏、弹窗、页尾与玩法说明 | [main.tsx](../src/main.tsx) 的 `Header`、`Modal`、`footer` | [Letters.tsx](../src/Letters.tsx) 的 `Help` 和 [style.css](../src/style.css) |
| 背景音乐、贺卡和红包拆封声 | [sound.ts](../src/sound.ts) 的 `score`、`playOpen` | [main.tsx](../src/main.tsx) 的 `useMusic` 和 [Greeting](../src/Letters.tsx) |
| 网站标题、描述、图标 | [index.html](../index.html) | 小事信单独设置[页面标题](../gift/app.js)，收信与分享用 [coverTitle](../gift/words.js) |

## 小事信

[产品需求与验收](prd/letters.md) · [文案和插画对照表](design/stories.md) · [单元测试](../tests/gift.test.ts) · [浏览器专项检查](../scripts/check-gift.mjs) · [微信真机测试](testing/wechat.md)

| 想改哪里 | 先打开 | 关联位置 |
| --- | --- | --- |
| 某天的故事、插画、提示或纸色 | [stories.js](../gift/stories.js) 按 `kind` 搜 | [art.js](../gift/art.js) · [paper.css](../gift/paper.css) |
| 写信问题、「再加一点」、字数和报错 | [app.js](../gift/app.js) 的 `write`、`warningBy` | [link.js](../gift/link.js) 的 `limits` 和 `checked`，同步核对表单的 `maxlength` |
| 自动配图、套话提醒、「给我个提示」 | [words.js](../gift/words.js) 的 `pickCover`、`needsDetail` | [app.js](../gift/app.js) 的 `matchCover`、`suggest` |
| 草稿、回信、返回后显示哪一封 | [app.js](../gift/app.js) 的 `writeFrom`、`deskOf`、`route` | [历史记录与草稿](development/README.md#小事信的链接和草稿) |
| 封面、撕条、展开、正文 | [app.js](../gift/app.js) 的 `cover`、`tear`、`read` | [style.css](../gift/style.css) 的 `.strip`、`.lift` 和 [postmark](../gift/words.js) |
| 划线、回复建议、复制回复 | [words.js](../gift/words.js) 的 `letterLines`、`replyFor` | [app.js](../gift/app.js) 的 `underline`、`response`、`answer` |
| 分享文案、二维码封面、下载小签 | [words.js](../gift/words.js) 的 `shareText` 和 [app.js](../gift/app.js) 的 `share` | 封面用 `drawCover`，小签与划线图用 `makePrint`。两种图片展示的内容不同 |

## 普通贺卡和祝福历

[普通贺卡需求](prd/card.md) · [祝福历需求](prd/calendar.md) · [数据测试](../tests/data.test.ts) · [浏览器用例](../tests/flows.spec.ts) · [微信小程序页面](development/mini.md)

| 想改哪里 | 先打开 | 关联位置 |
| --- | --- | --- |
| 贺卡填写、封面、开启日期 | [Compose.tsx](../src/Compose.tsx) 的 `Compose`、`Designs` | [data.ts](../src/data.ts) 的 `validText`、`today`、`unpack` |
| 纸艺图案、主题顺序、拆封效果 | [themes](../mini/shared/calendar.js) 和 [prints](../mini/shared/prints.js) | [Unseal](../src/CalendarView.tsx)、[Greeting 和 Letter](../src/Letters.tsx)、[样式](../src/style.css) |
| 邀请、回信、礼物的分享话术与二维码 | [Compose.tsx](../src/Compose.tsx) 的 `wording`、`Share` | [data.ts](../src/data.ts) 的 `toHash`、`fromHash` |
| 红包空位、已拆、锁定 | [CalendarView.tsx](../src/CalendarView.tsx) | [main.tsx](../src/main.tsx) 的 `openDay` 和 [isAvailable](../src/data.ts) |
| 邀请、撞期和批量导入 | [data.ts](../src/data.ts) 的 `makeInvite`、`addReply` | [ImportReply](../src/Compose.tsx) 和 [collect](../src/main.tsx) |
| 送出、补送、去重 | [Letters.tsx](../src/Letters.tsx) 的 `GiftBox` | [data.ts](../src/data.ts) 的 `makeGift`、`newLetters`、`acceptGift` |
| 本机日历、删除与找回 | [Letters.tsx](../src/Letters.tsx) 的 `Library`、`Receive` | [storage.ts](../src/storage.ts) 和 [blankFor](../src/data.ts) |
| 下载已拆信件的 JPEG 纪念图 | [Keepsake.tsx](../src/Keepsake.tsx) 的 `draw`、`wrap` | [跨标签页测试](../tests/keepsake.spec.ts) 和 [二维码检查](../scripts/check-pages.mjs) |

## 春节换年

1. 在 [calendar.js](../mini/shared/calendar.js) 更新 `festival`，核对第 15 天和跨月日期。已有日历保留原开始日，只有与当前默认日匹配的日历使用农历标签。
2. 修改[网页版祝福历](../src/CalendarView.tsx)、[小程序首页](../mini/pages/home/index.wxml)的年份与生肖，再更新[祝福历需求](prd/calendar.md)的默认日期。小事信首页的日期来自共享数据。
3. [flows.spec.ts](../tests/flows.spec.ts) 校验默认开始日，[check-gift.mjs](../scripts/check-gift.mjs) 逐封校验日期。跨月时要改日期断言。[data.test.ts](../tests/data.test.ts) 与 [gift.test.ts](../tests/gift.test.ts) 也有历史日期样本，保留闰日、零点、邮戳等用例的原意。

## 目录分工

| 目录 | 放什么 |
| --- | --- |
| [prd/](prd/README.md) | [前三层产品定义](prd/core.md) · [产品机制](prd/README.md#第四层-产品机制) · [表达机制与感谢选句](prd/expression.md) · [产品形态与现有功能验收](prd/README.md#第五层-产品形态) |
| [design/](design/README.md) | 画面取舍、素材位置、故事与配色对照 |
| [development/](development/README.md) | 链接协议、存储、Web 与小程序开发、自动化测试和部署 |
| [testing/](testing/wechat.md) | 需要微信客户端与两台手机配合的测试步骤 |
| [src/](../src/) · [gift/](../gift/) · [mini/](../mini/) | React 主站、小事信、微信小程序原型。网页由 [entry.js](../gift/entry.js) 分流，部分纸艺和日期来自 `mini/` |
| [public/](../public/) | 构建时原样复制的资源。首屏桌角图在 `src/`，小事信插画在 `gift/`，纸艺图案在 `mini/art/` |
| [tests/](../tests/) · [scripts/](../scripts/) · [工作流](../.github/workflows/pages.yml) | 自动化用例、专项检查和 Pages 部署 |

## 旧文档去向

左列保留重整前的版本，便于回看当时的方案。后续修改请编辑右列。

| 旧版原文 | 当前维护位置 |
| --- | --- |
| [LITTLE-THINGS.md](https://github.com/Hughstudy/presents/blob/5c1f4c18dc0cf3eb43b8a6c015c0634197edcf86/docs/LITTLE-THINGS.md) | [小事信需求](prd/letters.md) · [插画对照](design/stories.md) · [链接格式](development/README.md) |
| [ONE-SMALL-MEMORY-P1.md](https://github.com/Hughstudy/presents/blob/5c1f4c18dc0cf3eb43b8a6c015c0634197edcf86/docs/ONE-SMALL-MEMORY-P1.md) | [首页需求](prd/README.md#首页怎样引导用户) · [定稿依据](design/README.md) · [体验验证](prd/README.md#怎样判断改版有用) |
| [SPRING-POST.md](https://github.com/Hughstudy/presents/blob/5c1f4c18dc0cf3eb43b8a6c015c0634197edcf86/docs/SPRING-POST.md) | [纸艺方案与选稿依据](design/README.md) · [小程序原型](development/mini.md) |
| [TARGETS.md](https://github.com/Hughstudy/presents/blob/5c1f4c18dc0cf3eb43b8a6c015c0634197edcf86/docs/TARGETS.md) | [Web 测试与部署](development/web.md) · [小程序复验](development/mini.md) |
| [WECHAT-TEST.md](https://github.com/Hughstudy/presents/blob/5c1f4c18dc0cf3eb43b8a6c015c0634197edcf86/docs/WECHAT-TEST.md) | [微信真机清单](testing/wechat.md)，沿用原测试编号 |
