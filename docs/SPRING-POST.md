# 新春来信 · 纸艺版与微信小程序原型

本文记录纸艺版的公开示例。后续加入的私人贺卡仅供离线模拟，详见[两个运行目标及当前验收步骤](TARGETS.md)。

## 先试一封信

用微信开发者工具导入仓库里的 `mini/` 目录。项目使用游客占位值，不包含真实 AppID 或密钥。首页可试拆初一，也可以直接选十五天中的任意一封。收件页点「拆开这封信」，再回首页查看已拆标记。开发者工具不能替代微信聊天实测。

在自定义编译条件里打开 `pages/letter/index`，参数填 `sample=5`。即使没有本机数据，也应先看到「来自外婆的祝福」，拆开后能读到初五那盘饺子的祝福。参数改成 `sample=16` 应提示不存在。转发卡片只以公共示例为内容，不支持自写私信。

## 两个方向

同样的标题、说明、写贺卡和创建祝福历两个操作，分别试了留白的纸品与粉蓝撞色的贴纸。贴纸稿适合热闹的群聊，缩小后能看清「春」字，但高饱和色块铺满十五格，会与收件人的文字争夺视线。纸艺稿把红纸扇放在右侧，左侧保留大黑体，写贺卡排在第一位。封面以折梅、远山和灯笼形成不同轮廓。拆信后只保留一枚小图案。画面静止也能读懂。

- [香港邮政羊年邮品](https://www.info.gov.hk/gia/general/202612/15/P2026121400469.htm)及[纪念封原图](https://gia.info.gov.hk/general/202612/15/P2026121400469_photo_1345976.jpg)展示了同一套视觉在不同纸幅和邮戳上的组合。这里借鉴尺度变化，图案用代码独立绘制。
- [安戈力春节创作记录](https://www.xmugly.com/archives/guo-zi-shu-liao-wu-tang-cha-cny-mg-dong-hua-an-ge-li-wen-hua/)展示如何将剪纸、花形与品牌图形结合。[LINE 新年贴图](https://store.line.me/stickershop/product/32188028/zh-Hant)提供面向日常聊天的另一种表达。
- [《解放日报》春节采访](https://www.jfdaily.com/journal/getMobileArticle.htm?id=492513)提到年轻人收集红包封面、贴图和个性化祝词。[京东线上送礼调研报道](https://d.youth.cn/newtech/202502/t20250214_15827210.htm)中，90 后与 00 后合计 300 名受访者，语境是恋爱送礼。[LINE 台湾分龄发送观察](https://www.linecorp.com/tw/pr/news/2026/1201)描述不同群体的聊天习惯。这些资料支持测试个性化封面和简短表达，不能推断某一代人偏爱固定画风。此次选稿来自视觉审阅，仍需真人反馈。

## 迁移边界

|能力|现在如何工作|下一步与验收|
|---|---|---|
|页面与导航|Web 继续解析 #v1= 和 #book=。原生端在 app.json 注册两个页面。首页用 wx.navigateTo，收件页 onLoad 读参数，冷启动没有上一页时直接重开首页|保留原 Web 链接。新增正式收件页时区分邀请、回信、礼物和单卡，测试冷启动、已在前台和返回路径|
|分享|原型用 onShareAppMessage 和 open-type="share"。路径只允许 /pages/letter/index?sample=1 到 15。标题固定，使用独立的 5∶4 PNG 预览。不会将昵称、正文或旧版长链接拼入路径|个人祝福不能靠两台设备的本地缓存传递。正式版需单独评审跨设备存取方案，例如后端保存内容，分享只带不透明标识，服务端检查访问权限、失效与撤回。未连接任何服务|
|存储|Web 继续用既有 localStorage。原型的 wx 缓存只记录已拆示例编号。写入失败仍能读信|单键 1 MB、全部本地缓存 10 MB，缓存可能被清理。个人祝福须另行确认留存与恢复策略|
|日期与视觉|mini/shared/calendar.js 提供日期校验、天数计算、节日标签、主题顺序和示例。prints.js 提供图案与前景、背景的配对。两端读取相同的 mini/art 本地 PNG|Web 仍按北京时间判定开放日，原型仅试拆公开示例。正式版要核对设备时区、零点和后台唤醒|
|图片|Web 从真实收信流程导出 JPEG。原型只用本地 PNG 展示及分享|原生端需要 Canvas 2D、字体度量和换行适配，使用 wx.canvasToTempFilePath 导出，再由用户主动调用 wx.saveImageToPhotosAlbum。拒绝授权要保留预览。Web 页二维码不可当作小程序码|

微信开发者文档网站在本次检索环境无法直接打开。以上接口核对了微信团队的 [Page 定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.page.d.ts)、[API 定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts)以及本地 miniprogram-api-typings 5.3.2。图片流程参考[腾讯云小程序海报实践](https://cloud.tencent.com/document/practice/1301/103698)。

## 验证与剩余风险

运行 `npm ci`、`npm test`、`npm run build`。原生端测试在 tests/mini.test.ts，验证 15 个分享编号无本地数据可解析、非法输入、从首页进入收件页、打开和保存失败。Web 回归用 `npm run test:browser`。本轮额外以 miniprogram-compiler 0.2.3 封装的 wcc 和 wcsc 编译 WXML 与 WXSS，在浏览器中模拟渲染编译后的节点。预览只用于检查排版和事件绑定，未连接微信客户端。

**关键未决验收**：甲在真机微信将初五示例发到聊天。乙使用另一台没有本地数据的手机，从聊天卡片直接进入，核对署名外婆、正确祝福和返回路径。再交换角色，检查其他日期、无效链接和二次进入。开放私人祝福后还需双账户检查内容隔离与失效。游客模式、本机测试和浏览器模拟都无法代替这一项。未注册、提交审核或发布。
