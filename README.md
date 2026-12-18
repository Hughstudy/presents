# 岁岁有你 · 新春祝福历

[打开 GitHub Pages 试用版](https://hughstudy.github.io/presents/)

从正月初一到元宵，每天拆开一份祝福。默认日期为 [2027 年 2 月 6 日到 20 日](https://www.hko.gov.hk/en/gts/time/calendar/pdf/files/2027e.pdf)。首页的十五个红包都可以试拆。

## 两个人怎么试

1. 点「创建祝福历」，填昵称，把开始日期改为今天。把邀请链接或二维码发给朋友。
2. 朋友选第一天，写祝福，点「生成回信链接」，通过微信私发回来。
3. 在创建祝福历的浏览器打开回信，点「收进祝福历」。也可以在「我的祝福历」里选中这本日历，点「导入回信」粘贴链接。
4. 点第一个红包拆信。其他日期按设备上的北京时间逐日开放。再次邀请时，复制最新的邀请链接。

如果只想单独送一张贺卡，点「写张贺卡」，选封面和开启日期，再把链接或二维码发给对方。

## 试用版的限制

- 无账号、支付或后端。日历和已收的祝福仅保存在创建者当前浏览器的 localStorage 中。换浏览器或清除网站数据会失去访问权，无法用旧回信恢复。
- 邀请链接记录发出时已选的日期，未包含留言。不同朋友选中同一天时，后收的回信会顺延到下一个空位，末尾会绕回第一天。重复导入同一回信不会覆盖内容。
- 回信与贺卡使用 URL 片段保存 Base64URL 编码的数据。任何获得完整链接的人都能解读内容。日期由设备时钟判断，仅用于仪式感。请避开敏感信息。
- 在微信里请直接粘贴完整链接或分享二维码。若浏览器拦截剪贴板，请长按输入框手动复制。上线推广前还需实测微信内置浏览器和目标地区网络。

## 本地开发

使用 Node.js 24 和 npm。

```sh
npm ci
npm run dev
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

设置 `PLAYWRIGHT_EXECUTABLE_PATH` 可使用本机 Chromium 或 Edge。设置 `PLAYWRIGHT_BASE_URL` 可对已部署的版本运行同一组测试。

项目使用 React、TypeScript、Vite 和本地静态资源。修改书法标题后，可在 `scripts/font.mjs` 补充字形并运行 `node scripts/font.mjs` 重新生成字体子集。[马善政楷书字体许可](public/ma-shan-zheng-LICENSE.txt) 随站点发布。

## 发布

在仓库 Settings → Pages 选择 GitHub Actions，推送到 main 后由 [工作流](.github/workflows/pages.yml) 运行单元测试、构建并发布 dist。相对资源路径和 URL 片段允许直接打开仓库子路径下的分享链接。
