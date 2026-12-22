# 微信小程序原型

[项目首页](../../README.md) · [修改索引](../README.md) · [产品需求](../prd/README.md) · [Web 开发](web.md)

用微信开发者工具导入 [mini/](../../mini/)。[项目配置](../../mini/project.config.json) 使用游客占位值 `touristappid`。可以试拆 15 封公开示例信，也可以在支持的开发模拟器中离线试写。**私人贺卡目前无法通过微信聊天跨设备送达。** 发布 Web 版不会发布小程序。

在微信聊天里打开网页链接、长按识别封面二维码，走的是 Web 版。测试这些操作请用[小事信微信真机清单](../testing/wechat.md)。

## 从哪里改

[app.json](../../mini/app.json) 注册了四个页面。各目录的 `index.js` 管交互，`index.wxml` 管结构，`index.wxss` 管样式。

| 想改的内容 | 页面 | 相关文件 |
| --- | --- | --- |
| 首页、年份标题、已拆标记 | [home](../../mini/pages/home/) | [示例读取与本机缓存](../../mini/sample.js) |
| 公开信、日期、纸艺、分享预览 | [letter](../../mini/pages/letter/) | [示例文案与日期](../../mini/shared/calendar.js) · [配色与图案](../../mini/shared/prints.js) · [图片](../../mini/art/) |
| 离线表单、字数、预览 | [write](../../mini/pages/write/) | [字段校验与路径](../../mini/private/cards.js) · [共用信纸](../../mini/private/paper.wxml) |
| 模拟收信、过期、重试 | [card](../../mini/pages/card/) | [启动时初始化](../../mini/app.js) · [模拟器开关与内存存储](../../mini/private/offline.js) |

## 试拆公开信

1. 首页任选一天，点「拆开这封信」，再点「回到祝福历」。首页会标记「已拆」。本机仅缓存已拆编号，写入失败仍能读信。
2. 用自定义编译条件直达 `pages/letter/index`，参数填 `sample=5`。即使没有本机记录，也应先看到「来自外婆的祝福」，拆开后读到初五的饺子。改成 `sample=16` 应提示示例不存在。冷启动时点返回会重新打开首页。
3. 核对分享配置。首页默认分享初一，信件页分享当前示例，路径为 `/pages/letter/index?sample=1` 至 `15`，使用固定标题和[预览图](../../mini/art/share.png)。

**两组示例分别维护。** 小程序初五是外婆的饺子，文案在 [calendar.js](../../mini/shared/calendar.js) 的 `samples`。Web 首页初五是《偏过来的伞》，见[插画故事对照表](../design/stories.md)。两端共用日期和纸艺主题配置，调整时要一起复验。

## 离线试写与排错

若首页没有「写张贺卡 · 离线试写」，先检查环境。只有 `envVersion=develop`、`platform=devtools` 且提供 `wx.getRandomValues` 时才启用。缺少任一条件，直接访问试写或收信页也无法使用。

1. 用虚构内容填写称呼、祝福和署名。三项必填，称呼和署名各限 16 个 UTF-16 单元，正文限 180 个。
2. 点「预览贺卡」→「生成测试路径」→「模拟收件人打开」→「拆开贺卡」。拆开前只显示署名与封面，拆开后核对称呼、正文、换行和署名。两个页面都关闭了分享菜单。
3. 测试路径只带 `id`，格式为 `/pages/card/index?id=demo_` 后接 32 个小写十六进制字符。`create` 写入内存并返回标识，`read` 按标识返回副本。同一模拟存储中持有路径即可读取，不能用来验证身份隔离。

一次最多存 12 张，重启后清空。创建或读取时检查 30 分钟有效期，已显示的正文不会自动消失。「返回修改」会清空当前预览路径，旧副本仍按原时间失效。路径丢失或过期时重新生成，临时读取失败时点「重新取信」。

## 本地复验

在仓库根目录使用 Node.js 24。[公开信测试](../../tests/mini.test.ts) 检查 15 个编号、无效路径和缓存失败。[离线贺卡测试](../../tests/private-card.test.ts) 检查环境限制、输入、重复提交、重试、容量和过期。

```sh
node --experimental-strip-types --test tests/mini.test.ts tests/private-card.test.ts
```

要额外检查页面排版和点击流程，在支持编译器内置 `wcc`、`wcsc` 的环境中执行以下命令。已有 Chromium 可设置 `PLAYWRIGHT_EXECUTABLE_PATH` 并跳过浏览器安装。

```sh
npm ci
npx playwright install chromium
npm install --prefix .local/sdk --no-save miniprogram-compiler@0.2.3
NODE_PATH=.local/sdk/node_modules node scripts/check-private-card.mjs
```

[模拟脚本](../../scripts/check-private-card.mjs) 编译 WXML 和 WXSS，在 Chromium 中关闭写信端、用全新浏览器上下文打开收信端，再推进测试时钟检查过期提示。两个上下文共享同一个 Node 进程的内存，截图保存在 `.local/private-card/`。该流程没有连接微信客户端。

## 正式上线前待验证

- **公开信分享**。取得授权主体和真实 AppID 后，用两台手机和两个微信账号互发初五示例。检查聊天预览、首次打开、二次打开、正文和返回路径，再验证其他日期及无效编号。
- **私人贺卡**。明确跨设备存取、访问权限、误转发、失效、撤回、数据留存和删除方案。核对适用的内容审核要求和接口条件。替换内存存储后，验证聊天预览不含私人正文、失败重试不丢稿及双账号内容隔离。
- **真机体验**。检查输入法、字体、换行与导航。如增加纪念图，再验证相册授权、保存失败和拒绝授权后的预览。

以下资料供上线前重新核对。[微信运营规范](https://developers.weixin.qq.com/miniprogram/product/) · [文本检测接口](https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/sec-center/sec-check/msgSecCheck.html) · [Page 类型定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.page.d.ts) · [API 类型定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts) · [内容审核实践](https://cloud.tencent.com/developer/article/2016368) · [海报生成实践](https://cloud.tencent.com/document/practice/1301/103698)
