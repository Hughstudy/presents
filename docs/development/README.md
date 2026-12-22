# 开发导航 · 路由、分享链接与存储

[项目首页](../../README.md) · [修改索引](../README.md) · [产品需求](../prd/README.md) · [Web 运行与发布](web.md) · [微信小程序](mini.md)

## 从地址找到页面

[index.html](../../index.html) 加载 [gift/entry.js](../../gift/entry.js)，按 URL 片段选择 React 主站或原生 JavaScript 小事信。两者共用一次 Vite 构建。跨入口时会重新加载页面，排查返回位置或丢稿问题时先看是否发生了重载。

| 地址 | 打开的页面 | 代码入口 |
| --- | --- | --- |
| 站点根路径 | 橘子与键盘的首屏、写信按钮、示例列表、祝福历与贺卡入口 | [main.tsx](../../src/main.tsx) 的 `App` → [Home.tsx](../../src/Home.tsx) 的 `Home` 和 `YearLetters` |
| `#little` | 展开全部 15 封示例并定位到列表，清除片段 | [entry.js](../../gift/entry.js) 的 `showLetters` → [Home.tsx](../../src/Home.tsx) |
| `#little=umbrella` 等 | 指定示例的封面 | [app.js](../../gift/app.js) 的 `route` → [stories.js](../../gift/stories.js) 的 `byKind` |
| `#write` | 直接写一件小事 | [app.js](../../gift/app.js) 的 `writeFrom`、`write` |
| `#g2=…`、旧 `#gift1=…` | 收到的小事信。发信人原来的分享页也用同一地址 | [link.js](../../gift/link.js) 的 `decodeGift` → [app.js](../../gift/app.js) 的 `route` |
| `#v1=…` | 普通贺卡、祝福历邀请、回信或整本礼物 | [data.ts](../../src/data.ts) 的 `fromHash` → [main.tsx](../../src/main.tsx) |
| `#book=…` | 当前浏览器保存的一本祝福历 | [storage.ts](../../src/storage.ts) 的 `library`、`readBook` |

**三个容易混淆的入口**　小事信「回一句」只复制文字。「我也记得一件」会生成另一封 `#g2=` 信。祝福历「生成回信链接」会生成 `#v1=` 回信，只有它能导入日历。

## 小事信的链接和草稿

[link.js](../../gift/link.js) 只生成 `#g2=`，同时读取两代链接。片段含前缀最多 1,024 个字符。图案的 `kind` 和单字母 `code` 都是永久标识，调整[插画顺序](../design/stories.md)时保持原有对应关系，停用的编码不再分配。

| 版本 | 字段顺序 | 编码 |
| --- | --- | --- |
| `#g2=` | `code`、称呼、署名、小事、心里话、逗趣句（`hook`）、`meta` | 以制表符连接七项，空字段保留位置。UTF-16LE 字节转为无填充 Base64URL |
| `#gift1=` | `kind`、称呼、署名、小事、心里话 | JSON 数组转 UTF-8，再转 Base64URL。读取时补空 `hook` 和空 `meta` |

- `decodeGift` 遇未知图案、字段错误或无效编码返回 `null`。新版还要求字节数为偶数，重新编码后与原片段完全相同。协议只要求小事非空，写信页另要求署名，以兼容早期无署名的信。字段长度按 UTF-16 单元计，见[小事信需求](../prd/letters.md)。
- [words.js](../../gift/words.js) 的 `metaFor` 在包好时记录设备本地月日 `MMDD` 和时段码（0 为 5–8 时、1 为 9–16 时、2 为 17–21 时、3 为 22 时至次日 4 时），回给发信人时再加 `r`。不存年份或具体时间。祝福历的开启日另按北京时间计算。
- 在 [app.js](../../gift/app.js) 查分享和返回逻辑。`address` 把完整链接放进地址栏，`history.state` 只存来源 `giftShare` 和草稿标识 `desk`。刷新该分享页或前进时，`route` 从链接重建发信人视图。另一个浏览器打开链接时没有这两个标记，先看到未拆的封面。
- `writeFrom` 按来源片段和写给谁（回给发信人或另写给别人）分开保存草稿。前进和后退要保留各自未送出的文字，「修改内容」才编辑原信。草稿、划线和文字回复仅在页面内存中，刷新会丢失未写入链接的内容。回首页或年信列表前，`mayLeave` 检查尚未包好的小事、心里话和逗趣句。

## 普通贺卡与祝福历

[data.ts](../../src/data.ts) 的 `toHash`、`fromHash` 按下表编解码。每行都是一个 JSON 数组，依次转为 UTF-8 和无填充 Base64URL。读取时整段 `#v1=` 最长 16,384 个字符。调整顺序会影响已发出的链接。

| 类型 | 数组字段顺序 |
| --- | --- |
| 普通贺卡 | `c`、收件人、署名、正文、主题、开启日 |
| 邀请 | `i`、收件人、日历 ID、开始日、主题、已占日期数组、制作者（可选） |
| 回信 | `r`、收件人、日历 ID、信件 ID、第几天、署名、正文。新版追加开始日、主题、制作者（可选） |
| 整本礼物 | `g`、收件人、制作者、日历 ID、开始日、主题、信件数组。每封依次为第几天、署名、正文、信件 ID（旧版可缺） |

[storage.ts](../../src/storage.ts) 以 `suisui:calendar:v1:` 加日历 ID 为键，把已放入红包的祝福、已收信件和已拆状态写进 localStorage。数据随浏览器和站点来源隔离。普通贺卡、小事信和公开示例都不进入「我的祝福历」。

1. **收回信**　[ImportReply](../../src/Compose.tsx) 解析粘贴的 `#v1=` 回信，[collect](../../src/main.tsx) 在内存中逐条执行 [addReply](../../src/data.ts)，全部成功才保存。丢失本机日历时，带封面信息的单封回信可用 `blankFor` 重建空日历。
2. **收礼物**　`newLetters` 优先匹配信件 ID，旧信再按原日期、署名和正文等条件判断。`acceptGift` 只合并缺少的信。保存成功后才切换至本机 `#book=` 地址，失败时保留礼物链接供重试。邀请亲友要从页面另取邀请链接。
3. **拆信和导出**　[openDay](../../src/main.tsx) 检查日期并保存已拆标记。[Keepsake](../../src/Keepsake.tsx) 只导出已拆内容。小事信封面与小签分别由 [drawCover 和 makePrint](../../gift/app.js) 绘制。

## 分享与排错

| 看到二维码的位置 | 扫码结果 |
| --- | --- |
| 小事信封面图 | 完整的私人信件链接。出图失败时改发链接 |
| 普通贺卡或祝福历的[分享面板](../../src/Compose.tsx) | 对应的 `#v1=` 链接。完整网址超过 1,000 个字符时不显示二维码 |
| 祝福历纪念图 | 站点首页，无查询参数和私人片段。图片本身含已拆祝福 |

URL 片段不会随常规 HTTP 请求发给静态主机。持有完整链接的人可以读取、改写、转发内容。排错时使用虚构数据，避免把私人链接、二维码和正文写进日志、截图或提交。改协议后复查[小事信单测](../../tests/gift.test.ts)、[日历单测](../../tests/data.test.ts)和 [Web 兼容性检查](web.md)。
