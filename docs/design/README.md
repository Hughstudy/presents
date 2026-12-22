# 视觉与素材

[项目首页](../../README.md) · [按功能找文件](../README.md) · [产品需求](../prd/README.md) · [十五封年信对照表](stories.md)

## 先找对画面

| 画面 | 视觉重点 | 改动位置 |
| --- | --- | --- |
| 首页第一屏 | 薄荷绿背景、深蓝字。四瓣橘子排在键盘旁，句子按短语断行 | [首屏内容](../../src/Home.tsx) · [布局与裁切](../../src/home.css) · [桌角原图](../../src/desk.webp) |
| 「别人还记得这些」 | 每封以一句话为主，配物件缩略图、写信人与日期 | [YearLetters](../../src/Home.tsx) · [文案与插画](stories.md) |
| 小事信封套与信纸 | 封套放插画、邮戳和封条。撕开后突出回忆，心里话和落款跟在后面 | [内容与交互](../../gift/app.js) · [排版与动效](../../gift/style.css) · [各款纸色](../../gift/paper.css) |
| 普通贺卡和日历红包 | 折梅、远山、灯笼等轮廓区分主题，拆开后缩小图案，给正文留白 | [图案顺序](../../mini/shared/calendar.js) · [配色](../../mini/shared/prints.js) · [纸艺 PNG](../../mini/art/) |
| 小程序 | 沿用纸艺风格，公开示例和私信试写各有页面 | [页面对照](../development/mini.md) · [分享预览图](../../mini/art/share.png) |

## 为什么首页用橘子

首页第一眼就能读到一件具体的事。试拆入口选《半碗面》，让看过橘子的读者仍有惊喜。写信时把署名留在同一页，减少一次跳转。拆信时去掉猜题，让小事和感谢的话连在一起读。这些取舍来自 [PR #3](https://github.com/Hughstudy/presents/pull/3)。效果还要通过[真实收发体验](../prd/README.md#怎样判断改版有用)验证。

**换首屏需要一起改三处。**

1. 在 [Home.tsx](../../src/Home.tsx) 的 `figure` 中改称呼、按短语分行的句子、署名、图片说明和宽高。它们独立写在组件里，修改故事数据不会自动刷新首屏。
2. 核对 [stories.js](../../gift/stories.js) 的原信。当前摘自初四 `tangerine` 的 `memory`。首屏的 [desk.webp](../../src/desk.webp) 单独画了桌面和键盘，橘瓣与橘皮取自[年信插画](../../gift/art/tangerine.webp)。更换故事时让图中物件和文字彼此对应。
3. 在 [home.css](../../src/home.css) 核对 `.line img` 的裁切和 `blockquote` 的分行。320、390 像素宽时保留关键物件、橘皮和两个入口。桌面宽屏检查左右图文不相压。换底色时同步检查组件内的 `theme-color`。

## 页面和导出的图片分开检查

Canvas 单独绘图。改完网页样式，还要打开下载结果，查看长称呼、换行、图片边缘和二维码。

| 图片 | 该展示什么 | 在哪里画 |
| --- | --- | --- |
| 小事信分享封面 PNG | 标题、称呼或通用抬头、插画、可用时的邮戳、完整信件二维码。正文和逗趣句不直接画出来 | [app.js](../../gift/app.js) 的 `drawCover` |
| 小签和划线图 PNG | 信件内容。划线图逐行标红选中的一句，底部显示谁划了线 | [app.js](../../gift/app.js) 的 `makePrint` · [跨行计算](../../gift/words.js) 的 `underlineSpans` |
| 祝福历纪念图 JPEG | 只放已拆的祝福，二维码回到网站首页 | [Keepsake.tsx](../../src/Keepsake.tsx) 的 `draw`、`wrap` |

## 纸艺方案与共用素材

早期比较过留白纸艺与粉蓝贴纸。贴纸在聊天缩略图里容易看清「春」字，十五格并排时会分散对祝福文字的注意。普通贺卡、日历与小程序沿用纸艺方案，纸扇仍出现在祝福历页。

- **改某款封面。** `themes` 里的 `pattern` 按数组位置引用 `prints`。第一项用于普通贺卡，日历按顺序循环。改动共享配色前检查其他主题。
- **替换纸扇。** [fan.png](../../mini/art/fan.png) 同时用于网站图标、部分页面的品牌、祝福历、部分红包、纪念图和小程序。若只想改一处，在该处单独引用新图。
- **改插画年信。** 先查[故事对照表](stories.md)。封套、信纸、分享图与小签都要检查，确认换图后旧链接仍能打开原来的物件。

### 早期设计参考

- [香港邮政羊年邮品](https://www.info.gov.hk/gia/general/202612/15/P2026121400469.htm)和[纪念封原图](https://gia.info.gov.hk/general/202612/15/P2026121400469_photo_1345976.jpg)用于比较同一图案在不同纸幅与邮戳上的比例。
- [安戈力春节创作记录](https://www.xmugly.com/archives/guo-zi-shu-liao-wu-tang-cha-cny-mg-dong-hua-an-ge-li-wen-hua/)与 [LINE 新年贴图](https://store.line.me/stickershop/product/32188028/zh-Hant)提供剪纸造型和聊天场景参考。
- [春节采访](https://www.jfdaily.com/journal/getMobileArticle.htm?id=492513)、[线上送礼调研报道](https://d.youth.cn/newtech/202502/t20250214_15827210.htm)与 [LINE 发送观察](https://www.linecorp.com/tw/pr/news/2026/1201)是早期调研材料。各自的样本和场景不同，不能据此断定某个年龄段偏好一种画风。
