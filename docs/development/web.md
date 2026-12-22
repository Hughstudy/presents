# Web 开发、验证与发布

[项目首页](../../README.md) · [修改索引](../README.md) · [路由与存储](README.md) · [微信真机清单](../testing/wechat.md) · [小程序原型](mini.md)

## 本地运行

使用 Node.js 24 和 npm。在仓库根目录按[锁文件](../../package-lock.json)安装依赖，启动后打开终端显示的地址。

```sh
npm ci
npm run dev
```

直接试写可在地址末尾加 `#write`。要看全部示例可用 `npm run dev:gift`，它会打开 `/#little`。两处共用一次构建，[package.json](../../package.json) 中的 `build:gift` 调用 `npm run build`。构建成功后可用 `npm run preview` 预览 `dist/`。

## 根据改动选择检查

| 改动 | 在仓库根目录执行 | 重点检查 |
| --- | --- | --- |
| 文档或目录 | `git diff --check`，从 README 打开改过的链接 | 相对路径、大小写、锚点和按钮名称 |
| 数据、链接、文案规则 | `npm test` | [测试目录](../../tests/) 中的 `*.test.ts`，含日历、贺卡、小事信及小程序 |
| 类型、组件、资源路径 | `npm run build` | TypeScript 检查和 Vite 生产构建 |
| 首页、表单、草稿、日历、导出 | `npm run test:browser` | [用户流程](../../tests/flows.spec.ts)和[纪念图更新](../../tests/keepsake.spec.ts)，桌面 Chrome 与 Pixel 7 模拟 |
| 插画、拆信、回复、封面图 | `npm run build` 后执行 `npm run test:gift` | [小事信专项](../../scripts/check-gift.mjs)覆盖 15 封示例、独立收发端、撕开即读、划线、PNG、键盘和减弱动效 |
| 发布、子目录兼容 | 运行下方 Pages 检查 | [历史链接与 JPEG 二维码](../../scripts/check-pages.mjs)，以及 `/presents/` 下的资源请求 |

## 浏览器测试

以下命令从已安装项目依赖的状态开始。只跑 `test:browser` 需要 Chromium。小事信专项默认还跑 WebKit，未安装时可单独执行 `GIFT_ENGINES=chromium npm run test:gift`。已有浏览器可设置 `PLAYWRIGHT_EXECUTABLE_PATH` 和 `WEBKIT_EXECUTABLE_PATH`。

```sh
npx playwright install chromium webkit
npm test
npm run test:browser
npm run build
npm install --prefix .local/qr --no-save --ignore-scripts jsqr@1.4.0 jpeg-js@0.4.4
npm run test:gift
NODE_PATH=.local/qr/node_modules node scripts/check-pages.mjs
```

这组命令按 macOS 或 Linux shell 编写。两个解码库只装进本机 `.local/qr/`，不会进入网站。三项浏览器检查各自使用不同的服务。

- **页面流程**　[Playwright 配置](../../playwright.config.ts) 默认启动开发服务器。指定 `PLAYWRIGHT_BASE_URL` 后改测该地址。
- **小事信专项**　临时服务读取 `dist/`，从根路径和 `/presents/` 进入。安装 `jsqr` 后会从封面图读回二维码，对比完整信件链接。未安装时会跳过解码。截图与下载保存在 `.local/gift-results/`。
- **Pages 检查**　临时服务只在 `/presents/` 下提供构建文件，缺少资源时返回 404。脚本用固定的旧版 `#v1=` 数据检查贺卡刷新、原样再分享、回信恢复与本地收取。最后下载 JPEG，解码确认二维码只指向首页。这一步需要两个解码库，截图和图片保存在 `.local/pages-check/`。

## 用构建产物跑完整页面流程

排查「开发服务器正常，部署后打不开」时，可在第一个终端构建并用 Python 3 模拟 Pages 子目录。

```sh
npm run build
mkdir -p .local/static
ln -sfn ../../dist .local/static/presents
python3 -m http.server 8341 --bind 127.0.0.1 --directory .local/static
```

另开终端，在同一仓库根目录运行以下命令。结束后回到第一个终端按 Ctrl+C 关闭服务。

```sh
PLAYWRIGHT_BASE_URL=http://127.0.0.1:8341/presents/ npm run test:browser
```

## 发布与复查

[Publish Pages](../../.github/workflows/pages.yml) 在推送到 `main` 或手动运行时安装依赖、执行单测、构建并上传 `dist/`。这份工作流只允许 `main` 部署，其他分支手动运行时跳过部署。提交 PR 不会触发这份工作流。浏览器测试需另跑，小程序需单独发布。

在其他静态站点预览时，只托管 `dist/`，保留 [Vite 相对路径](../../vite.config.ts)和 URL 片段。使用 HTTPS 和以斜杠结尾的站点地址，允许同源模块、样式及 `data:` 图片。小事信链接会去掉查询参数、用户名和密码。若托管方依赖临时授权，需换一个获准访问的浏览器确认链接可打开。

发布后在[线上首页](https://hughstudy.github.io/presents/)使用虚构数据复查。

1. 以 320 和 390 像素宽度检查首屏。点「先拆一封看看」后返回，应回到原按钮。再从列表打开靠后的示例并返回，列表应保持展开，焦点回到那一封。
2. 从「写一件小事给 TA」进入，填小事和署名，预览并送出。换浏览器打开分享链接，先看到未拆的封面，撕一次能读完整封。分别检查封面图、划线小签和复制受限时的手动操作。
3. 打开旧版小事信、普通贺卡和祝福历链接并刷新，检查图片、日期和下载。确认小事信封面二维码能打开那封信，祝福历纪念图二维码只回到首页。

微信聊天跳转、长链接截断、输入法遮挡和相册操作还需按[微信真机清单](../testing/wechat.md)在手机上验证。
