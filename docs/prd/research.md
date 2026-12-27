# 贺卡与数字礼物研究笔记

[PRD 讨论入口](README.md) · [产品架构](architecture.md) · [验证顺序](roadmap.md) · [讨论沿革](#附录-讨论沿革)

**讨论资料**　从表达、创作、收礼到微信交付，按要解决的问题查阅来源。下文的「建议」都是待验证的推论。论文描述特定情境，产品文档说明已有做法，二者都不能替代「岁岁有你」的用户试用。

## 怎样让人觉得这是自己做的

| 资料 | 发现与限制 | 对创作的建议 |
| --- | --- | --- |
| [West，贺卡与真实表达](https://journals.sagepub.com/doi/10.1177/1367877910372703) | 访谈 51 位贺卡消费者，有人质疑预印贺词的真诚，也有人最看重这部分。访谈无法给出中文用户的偏好比例。 | 让直接选用与自己写同样顺手。改字率无法代表用心程度。 |
| [Gooch 与 Kelly，圣诞卡问卷](https://oro.open.ac.uk/46299/1/xmas_2016_preprint.pdf) | 依据 47 份答卷，作者提出用心要能被收礼人读懂。研究限于特定节日和样本。 | 分开问两端各自注意到什么。别用操作时间证明用心。 |
| [Hildebrand 等，先选完整方案再调整](https://journals.sagepub.com/doi/10.1509/jmr.13.0437) | 九项研究中，这种方式相比逐项配置降低了选择的复杂度。研究对象涉及服饰、旅行等消费选择。 | 让随意逛的人先试一件完整作品。还要看他会不会主动动手。 |
| [Franke 等，参与设计的价值](https://www.wu.ac.at/fileadmin/wu/d/i/entrep/4_forschung/full-text-papers/franke_schreier_kaiser_2010_designed_it_myself.pdf) | 成就感、成品质量与感知到的个人贡献影响自制产品的价值判断。研究衡量了支付意愿，无法推断收礼感受。 | 比较两次选择的结果，让作者看得见自己决定了什么。 |
| [Sio 等，设计示例的元分析](https://www.sciencedirect.com/science/article/abs/pii/S0142694X15000290) | 43 项研究显示，看到示例后，人们提出的想法类别变少，也可能更有新意。研究的是设计任务。 | 既保留打动人的完整作品，也让用户能跳出示例的情节。 |
| [Patall 等，选择与内在动机](https://selfdeterminationtheory.org/wp-content/uploads/2019/10/2008_PatallCooperRobinson_PsychBulletin.pdf) | 41 项研究整体上支持给予选择有助于内在动机，效果随人群和任务而变。 | 把「我愿意试一下」和「这份礼物像我做的」分开观察。 |
| [Scheibehenne 等，选择过多的元分析](https://ideas.repec.org/a/oup/jconrs/v37y2010i3p409-425.html) | 汇总 50 项实验，平均效应接近零，研究间差异较大。 | 可以用一两个决定做原型，不能据此规定最佳选项数或操作次数。 |

**反例**　样品已经足够好看，人看完就走了。下一步要查的是他有没有发现「我也想这样做一份」，以及他想留下的究竟是那句话、那种感受，还是形式。见[创作中的分工](architecture.md#功能边界)。

## 感谢怎样说才合适

| 资料 | 发现与限制 | 对表达的建议 |
| --- | --- | --- |
| [Kumar 与 Epley，感谢信实验](https://pubmed.ncbi.nlm.nih.gov/29949445/) | 写信者高估了对方的尴尬，低估了积极感受。实验中的写信情境有别于临时发一张卡。 | 让人先把想说的话做出来，预看后再决定送不送。 |
| [Yu 与 Chaudhry，关系中的感谢](https://pubmed.ncbi.nlm.nih.gov/37796591/)及[芝加哥大学的研究介绍](https://www.chicagobooth.edu/review/thank-you-can-be-loaded-phrase) | 当照顾被视作彼此理所当然会做的事，郑重道谢有时显得生分。研究比较了不同关系与文化情境。 | 同一份感谢，既可直说谢谢，也可只点出自己留意到了什么。别按亲疏标签替用户决定。 |
| [Liu 等，主动联系带来的意外](https://pubmed.ncbi.nlm.nih.gov/35816566/) | 主动联系的人往往低估对方的欣喜，在出乎意料的情境下差距更大。意外来自这次联系，研究没有测试特效。 | 给平常日子里的一声问候留位置。区分想起一个人的惊喜与拆礼的新奇。 |
| [Hallmark 致谢指南](https://ideas.hallmark.com/articles/thank-you-ideas/thank-you-messages-what-to-write-in-a-thank-you-card/)与[Greetings Island 编辑器说明](https://www.greetingsisland.com/cards) | 前者兼有简短致谢和按经历整理的建议，后者容许自写或使用建议语。英文案例只能参考编辑方法。 | 用经历帮编辑备句。先测试用户能不能认出自己的感受，再决定分类是否需要摆在眼前。 |

**反例**　用户想让对方知道「你的心思我看见了」，却只找到强调自己欠了人情的句子。应先调整[表达库的覆盖与分寸](expression.md#单句和整组分开评)，再判断是否需要更多分类。

## 从看作品到送作品

以下为产品方公开说明，未在这些服务中实际下单或发送。

| 产品与可核对的做法 | 可以借鉴 | 借鉴的边界 |
| --- | --- | --- |
| [LINE 礼物](https://help2.line.me/LINE_Giftshop_Global/web/categoryId/50000059/pc?lang=zh-Hant)可以从聊天或商品页开始送礼。 | 先有人和先看中礼物都能开始。 | 免去选择好友的前提。也可能有人只想做着玩。 |
| [Google Arts & Culture 的 Blob Opera](https://blog.google/company-news/outreach-and-initiatives/arts-culture/create-festive-song-blob-opera/)让人控制有限的声音变化，作品实时回应。 | 让不熟练的人第一次尝试就听得出差别。借鉴到贺卡，试一次就看得出自己的版本。 | 只参考创作分工。原型可以用预先设计的变化来试。 |
| [Canva 可画](https://www.canva.cn/create/creative-cards/)从成品模板开始设计。[SendLove 数字花束](https://sendlove.io/template/digital-bouquet)让作者挑花，收礼人解开丝带后看到花开。 | 让创作时亲手决定的东西在揭晓时再次出现。 | 完整样例只是一个起点。做什么礼物、是否需要署名仍可讨论。 |
| [Paperless Post](https://paperlesspost.zendesk.com/hc/en-us/articles/4410084225179-How-do-I-preview-my-Card-or-Flyer-Can-I-send-myself-a-test)在编辑中可预览卡面及信封动效。 | 在正式分享前体验一下对方会看到什么。 | 可复用收礼视角，无需引入名单或测试邮件。 |
| [Greetings Island 送卡说明](https://help.greetingsisland.com/hc/en-us/articles/360015257173-Sending-an-Online-Card)支持分享链接，收礼人可免账号在浏览器打开。 | 第一次接触网站的人也能直接收礼。 | 这无法证明我们的链接在所有聊天渠道都能完整传递。 |
| [GroupGreeting](https://groupgreeting.freshdesk.com/support/solutions/articles/63000275875-how-can-i-thank-everyone-who-signed-my-card-)在卡末提供致谢提示，部分操作可能要求账号。 | 把读完、想表达感谢和想回赠分开考虑。 | 是否给人带来压力要实测，不能从功能说明推断。 |

**反例**　[《半碗面》案例](pages.md#用现有页面做一次反例检查)里，喜欢图和认出一种感受可能是两回事。[用户流程](flows.md)应允许只取其中一种形式，换成自己的表达。示例中的私人经历留在示例里。

## 为什么需要拆礼又要克制

| 资料 | 发现与限制 | 对收礼的建议 |
| --- | --- | --- |
| [Kwon 等，数字礼物访谈](https://nottingham-repository.worktribe.com/file/843009/1/KwonEtAl_ItsNotYetAGift_CSCW17_AuthorVersion.pdf)与[Kwon，数字送礼仪式研究](https://www.aodr.org/_common/do.php?a=full&aidx=33129&b=&bidx=2949) | 有些数字内容没有被当作礼物。研究涉及挑选、包装、交付、揭晓和回想，未给出最佳动画。 | 把送礼人的选择带到收礼人面前。让人自己决定何时打开。 |
| [Yang 与 Urminsky，送礼与即时反应](https://journals.sagepub.com/doi/full/10.1177/0956797618761373) | 送礼人有时偏爱能引起强烈反应的礼物，未必最让对方满意。预期不当面送礼时，这种偏好会减弱。 | 动效结束后再看收礼人记得什么，不凭揭晓那一秒的反应判断。 |
| [Givi，互赠场合的回礼压力](https://ideas.repec.org/a/eee/jbrese/v129y2021icp393-405.html) | 在原本期待互赠的场合，送礼人低估了对方没能回礼的不适。日常电子贺卡是否相同仍待验证。 | 分开了解「想不想回」和「不回有没有负担」。允许安静收下。 |
| [星巴克中国「用星说」发布记录](https://www.starbucks.com.cn/about/news/starbucks-partners-weixin-launch-social-gifting-innovation-china/)与[Spence 等，混合礼物实地研究](https://napier-repository.worktribe.com/output/3007576/more-than-a-cliche-experiencing-hybrid-gifting-in-the-wild) | 前者以祝福搭配可兑换礼品，后者研究巧克力和数字内容的配合。两者都有实物基础。 | 未来可让虚拟礼物呼应线下惊喜。当前要保证只收到线上作品也完整，避免让人误以为要兑换或等待快递。 |

**反例**　能复述拆礼特效，却没看清对方想送什么。先回看[揭晓与停留](visual.md#呈现与动效)，再决定要不要增加新的形式。

## 怎样把讨论变成可复核的决定

- [GitHub 相对链接](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax)与[仓库活动记录](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/using-the-activity-view-to-see-changes-to-a-repository)用于定位同分支的最新文档和追踪变动。产品共识以各章状态为准。
- [GOV.UK 核对与修改模式](https://design-system.service.gov.uk/patterns/check-answers/)建议返回时带回已填内容。借鉴到[预览与修改](pages.md#状态与反馈)时，只保留用户已经决定的内容，避免把创作变成核对表。
- [GOV.UK 原型阶段](https://www.gov.uk/service-manual/agile-delivery/how-the-alpha-phase-works)与[主持式可用性测试](https://www.gov.uk/service-manual/user-research/using-moderated-usability-testing)帮助选择最有风险的假设，设计不暗示答案的任务。[版本建议](roadmap.md)据此提出验证顺序，仍需用户试用。
- 中文排版、无障碍及浏览器能力分别随[视觉设计](visual.md)和[技术验收](acceptance.md)维护。它们约束作品能否被顺利使用，审美和情感效果需要另外评审。


## 微信与上线核对

| 核对资料 | 对当前方案有什么影响 | 不能据此认定什么 |
| --- | --- | --- |
| [微信团队的页面类型定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.page.d.ts) | 转发内容可指定标题、路径和图片。默认截图存在提前露出内容的风险。应单独检查聊天封面与直达作品。 | 发起转发无法用来证明对方已收到或已读。 |
| [微信团队的 API 类型定义](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts) | 关注本地存储、私密消息校验和隐私授权等能力。若拟限制访问范围，需单独设计与实测。 | 本机存储不等于跨设备保存，普通分享也不能保证仅指定对象可见。 |
| [腾讯云开发新手指引](https://cloud.tencent.com/document/product/876/56375)与[小程序接入说明](https://docs.cloudbase.net/quick-start/frameworks/wechat-miniprogram) | 无需自购服务器也可以评估数据库和云函数。接入需小程序 AppID 及云环境。 | 仍涉及后端、费用和用户内容处理。技术可选不代表已同意使用。 |
| [工信部备案通知](https://www.miit.gov.cn/zwgk/zcwj/wjfb/tz/art/2023/art_920db564162e4312916a01bed6540ad8.html)及[个人信息保护法](https://www.cac.gov.cn/2021-08/20/c_1631050028355286.htm) | 发布前按主体与实际服务核对适用备案事项，梳理最小必要信息、用途、保存期限及删除方式。 | 尚未完成具体主体的备案、服务类目、内容安全和隐私审核。 |

### 首件作品的接口核对

| 依据 | 在方案里的用法 | 需要实测 |
| --- | --- | --- |
| [微信团队页面类型定义，ICustomShareContent](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.page.d.ts) | 独立指定标题、以斜线开头的路径和 5∶4 的本地封面。提前生成两张封面，避免默认截图 | 实际裁切、热启动、按钮及菜单入口，检查改字后不会发出上一版 |
| [微信团队 API 定义，CanvasToTempFilePathOption 和 ShowShareImageMenuOption](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts) | 由画布生成 PNG，传本地临时路径给图片菜单。类型定义记录基础库 3.8.2 起入口选项默认行为有变化，显式设置 `needShowEntrance: false` | 确认图片没有附带编辑页入口，核对不同手机、压缩、取消及不支持时的处理 |
| [微信团队 API 定义，hideShareMenu、saveImageToPhotosAlbum 和 getEnterOptionsSync](https://github.com/wechat-miniprogram/api-typings/blob/master/types/wx/lib.wx.api.d.ts) | 页面菜单与按钮分别检查。相册保存由用户另行点选。新卡进入时核对本次入口与原页面的状态 | 菜单行为、新卡热启动、保存拒绝或不支持。用当前客户端复测后才承诺可用 |

检索日期为 2026-12-26。接口类型是技术设计线索，无法替代真机、开发者后台或实际上架审核。接口行为可能随基础库和客户端变化。未引入托管后端。

以上资料支持[技术与验收](acceptance.md)中的检查。上线前仍需结合平台当时的文档、账号权限和真机结果重新核对。

---

## 附录 讨论沿革

### 2026-12-26 · 研究如何进入 PRD

- 第一轮对照贺卡、感谢表达与定制研究，保留直接选用的价值。第二轮从数字礼物与现有产品找反例，区分作品惊喜和关系中的心意。第三轮从收礼人倒推，补充预览、误转发与跨设备验收。
- 小程序讨论增加微信团队的接口定义、云开发与上线核对资料。研究发现、产品假设和实测结果分开管理。未把论文中的样本比例或其他产品的做法写成本项目的转化目标。

[查看整理前全文](https://github.com/Hughstudy/presents/blob/e986e114532182fd0793f168b79e31a81d3eaab2/docs/prd/research.md)

### 2026-12-26 · 微信交付核对

补入纸艺成品图、互动卡封面与热启动相关的接口核对项。保留既有论文、案例及平台边界，接口说明不作为两台设备通过的证据。 [调整前全文](https://github.com/Hughstudy/presents/blob/6358ba581783bc1bf677d29e159a6f03d958eb8a/docs/prd/research.md)
