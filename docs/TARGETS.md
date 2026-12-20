# 同一套纸艺，两种运行环境

Web 构建只输出静态文件。原生小程序由微信加载 Page、WXML 和 WXSS，复用本地纸艺图案、配色和日历数据。两个入口分别使用各自的路由和存储。Web 的旧链接继续在浏览器打开，小程序没有加载网页或调用线上服务。

## Web 与 GitHub Pages

使用 Node.js 24。先运行以下命令，得到的 dist 即发布内容。额外的两种解码器只在本地检查下载文件，不会被打包。已有 Chromium 时可设置 PLAYWRIGHT_EXECUTABLE_PATH。

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm install --prefix .local/qr --no-save --ignore-scripts jsqr@1.4.0 jpeg-js@0.4.4
NODE_PATH=.local/qr/node_modules node scripts/check-pages.mjs
```

[检查脚本](../scripts/check-pages.mjs) 在回环地址临时启动静态服务器，仅暴露 dist 下的资源，挂载在 /presents/，找不到的资源返回 404。它用独立构造的历史 v1 元组验证贺卡刷新后拆开和原样再分享，以及回信刷新、收进本地祝福历、再次刷新、收下、下载 JPEG 并解码二维码。二维码必须等于此次运行的站点根地址，不能包含个人内容、查询参数或片段。截图与下载默认留在被 Git 忽略的 .local/pages-check。测试生成的二维码只用于核对内容，临时服务随检查结束而关闭。

完整的桌面和移动 Chrome 回归可用 `npm run test:browser`。要对同一份 dist 运行全套测试，可在仓库根目录执行以下命令。先在一个终端启动静态服务，再在另一个终端执行最后一行。

```sh
mkdir -p .local/static
ln -sfn ../../dist .local/static/presents
python3 -m http.server 8341 --bind 127.0.0.1 --directory .local/static
PLAYWRIGHT_BASE_URL=http://127.0.0.1:8341/presents/ npm run test:browser
```

保留 Vite 的相对 base 和 #v1= 片段。浏览器处理片段，无需服务器重写路径。Web 贺卡片段含可解码内容，请仅向预期收件人发送完整链接。测试、仓库和静态包仅使用虚构样例，不收集真实私人祝福。

### 发布边界

- 现有 [Pages 工作流](../.github/workflows/pages.yml) 使用 GitHub Actions。main 推送会运行 npm ci、单测、构建，并上传 dist。也可在 Actions 的 Publish Pages 手动选择 main。无需将 dist 提交到仓库。原生小程序项目和测试截图不在上传目录。
- [手动运行可以选择分支](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)。此版工作流没有 PR 触发器，deploy 任务还要求 github.ref 等于 refs/heads/main。只有 deploy 任务获得 Pages 写入和身份令牌权限。其他分支手动运行这版定义只能构建。该条件随工作流版本生效，无法约束仍使用旧定义的其他 ref。仓库环境若启用分支保护可另加限制。
- 本地验证无需调度工作流。实际发布后再从 https://hughstudy.github.io/presents/ 核对资源缓存、手机首屏、旧链接和下载。小程序不随 Pages 发布。

## 原生小程序与离线测试

用微信开发者工具导入 mini/。游客占位值不会提供正式分享能力。首页原有的 15 封公开信保留原路由，只有开发模拟器同时报告 develop、devtools 并提供 wx.getRandomValues 时才显示「写张贺卡 · 离线试写」。缺少接口或环境异常时入口隐藏，直接打开私信页也不可用。没有可以通过链接开启的调试开关。

使用虚构内容依次点「预览贺卡」「生成测试路径」「模拟收件人打开」「拆开贺卡」。模拟器里的按钮只进行本次进程内导航。返回修改会清空当前预览路径，之前生成的副本仍会按原时间失效。页面关闭分享菜单，不提供真实发送按钮。

### 可复跑的双端模拟

在上述 Node 和 Chromium 环境中，另装仅用于检查的编译器。需要操作系统支持软件包内的 wcc 和 wcsc，本次使用 Linux。

```sh
npm install --prefix .local/sdk --no-save miniprogram-compiler@0.2.3
NODE_PATH=.local/sdk/node_modules node scripts/check-private-card.mjs
```

[脚本](../scripts/check-private-card.mjs) 编译实际 WXML、WXSS，把原生控件映射到 Chromium 控件，触发对应的输入和点击处理函数。写信端从首页开始，预览后生成路径。关闭其浏览器上下文后，接收端用全新上下文，只传入这条路径。两个客户端仅共享 Node 进程中的测试适配器，接收端只有读取方法。核对拆信前隐藏正文、拆开后的称呼、换行、正文和署名，以及推进测试时钟后的过期状态。画面默认保存在 .local/private-card。浏览器的控件、字体、导航栏和键盘无法还原微信真机。

[单元测试](../tests/private-card.test.ts) 另测模拟器开关、错误与重试、过长和空内容、重复提交、ID 冲突、容量、失效与重启丢失。无需填写 AppID、配置密钥或连接远端存储。

### 私人贺卡合约

- [create 和 read](../mini/private/offline.js) 均异步执行。create 接收 to、from、message 三个字符串，返回独立标识。read 仅按标识返回内容副本。称呼、署名各限 16 个 UTF-16 单元，正文 180 个。仅校验格式，未执行内容审核。
- [路径](../mini/private/cards.js) 只允许 /pages/card/index?id=demo_ 加 32 个小写十六进制字符。标题固定，预览图固定为通用 5∶4 PNG。路径与昵称、正文无关。知道路径且能访问同一模拟存储即可读信，不保证身份隔离或保密。
- 离线测试存储是内存 Map，最多 12 张，重启即丢失。30 分钟是测试有效期，在读取或新建时检查，已显示的内容不会被远程撤回。缺失、超时、容量和临时故障分别给出提示。该模块不读写微信缓存，不调用网络。正式实现必须更换适配器并重新评审分享和授权。

## 上线前仍需核实

1. **微信主体与分享**。待有获授权的小程序主体和真实 AppID 后，在开发者工具与真机验证页面入口及用户主动转发。[微信团队 Page 定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.page.d.ts) 说明路径以斜杠开头，默认预览可能是当前截图。私信不能把正文截图带入聊天预览。当前仅生成离线路径。
2. **用户写作与内容安全**。微信[运营规范](https://developers.weixin.qq.com/miniprogram/product/)和[文本检测接口](https://developers.weixin.qq.com/miniprogram/dev/OpenApiDoc/sec-center/sec-check/msgSecCheck.html)在本次环境返回 403。[开发者实践](https://cloud.tencent.com/developer/article/2016368)提示用户内容可能涉及审核，无法据此断言私人贺卡的具体类目与义务。上线前对照届时规则核实适用范围、接口条件及处置方式。若需审核，在可信服务端通过后才发放路径，异常时保留草稿，不放行。
3. **服务与隐私**。[微信团队 API 定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts)涉及服务器域名、隐私声明状态与版本环境。确定跨设备服务后再核对 HTTPS 合法域名、数据使用和留存告知、隐私指引及必要授权。明确谁能读取、转发与撤回、服务端过期清理及日志脱敏方案。Pages 与本地缓存均无法替代跨设备存取。
4. **双真机验收**。甲在微信中写好并主动发给乙，乙以另一账号在没有本地数据的手机从聊天直接打开，逐字核对署名、称呼和换行。验证预览无正文、误转发与权限策略、过期和失败重试。该步骤未执行，离线测试不能证明真实聊天可达。
