# 岁岁有你

[打开网页版](https://hughstudy.github.io/presents/) · [写一件小事](https://hughstudy.github.io/presents/#write) · [先拆一封看看](https://hughstudy.github.io/presents/#little=noodle) · [产品定义](docs/prd/core.md) · [PRD 五层总览](docs/prd/README.md) · [按功能找文件](docs/README.md)

把想起一个人的那一刻，做成一份特意送给对方的礼物。

> 你把橘子剥成一瓣一瓣，排在我的键盘旁边。

网页版的「小事信」让你把这样一个瞬间写成新年信，发给当时陪在你身边的人。对方点开链接，撕开封条就能读，也可以划出最喜欢的一句回给你。

## 第一次试用

1. 在首页点「写一件小事给 TA」，写下一个具体的瞬间，填上署名。想换封面或加称呼，展开「再加一点」。
2. 点「包好，看看 TA 收到的样子」，拆开预览，再点「送出这件小事」。长按带二维码的封面图，或展开「或者发链接」复制到聊天里。
3. 想自己试收信，把完整链接粘贴到另一个浏览器。收信人无需登录，拆开一次就能读完。

还没想好怎么写，可以从[十五封示例](https://hughstudy.github.io/presents/#little)中挑一封，点「用这张图写一件」。示例随时可拆，不计入个人祝福历。

| 还想做什么 | 从首页哪里进入 | 操作和规则 |
| --- | --- | --- |
| 让对方到指定日期再拆 | 示例列表下方 →「写张贺卡」 | [普通贺卡](docs/prd/card.md) |
| 请亲友一起给自己写祝福 | 「做一本十五天祝福历」→「给自己」 | [两个人试收回信](docs/prd/calendar.md#给自己) |
| 和亲友合写一本送给家人 | 「做一本十五天祝福历」→「送给家人」 | [制作、送出与收下](docs/prd/calendar.md#送给家人) |

**分享前请留意**　网页版没有账号或云端同步。祝福历保存在当前浏览器。个人信件链接和对应二维码含可解读的内容，拿到的人可以转发。请私发，测试只用虚构内容。微信小程序仍是[开发原型](docs/development/mini.md)，私人贺卡仅供离线模拟。

## 准备改项目

| 你在找什么 | 从这里开始 |
| --- | --- |
| 参与产品讨论，评审新想法 | [产品内核、情感体验和体验原则](docs/prd/core.md) · [前三层评审问题](docs/prd/README.md#一起评审前三层) |
| 讨论怎样帮人说出感谢 | [第四层 · 表达机制](docs/prd/expression.md) · [下一轮评审](docs/prd/expression.md#下一轮评审) |
| 首页为什么这样排，改完如何验收 | [当前网页版](docs/prd/README.md#首页怎样引导用户) · [小事信](docs/prd/letters.md) |
| 改一句文案、一个按钮、一段拆信动画 | [按功能查文件和函数](docs/README.md) |
| 换首页插画、改某一天的故事或纸色 | [视觉与素材](docs/design/README.md) · [十五封年信对照表](docs/design/stories.md) |
| 排查旧链接、草稿、缓存和分享 | [路由与存储](docs/development/README.md) · [微信真机清单](docs/testing/wechat.md) |
| 跑测试、发布网页、导入小程序 | [Web 开发与发布](docs/development/web.md) · [小程序开发与验证](docs/development/mini.md) |

## 本地启动

在仓库根目录使用 Node.js 24 和 npm。启动后打开终端显示的地址。

```sh
npm ci
npm run dev
```

运行 `npm test` 检查业务规则，运行 `npm run build` 生成静态网站。浏览器测试和真机验证需单独执行。[Pages 工作流](.github/workflows/pages.yml)仅从 `main` 发布 `dist/`，小程序单独导入 `mini/`。
