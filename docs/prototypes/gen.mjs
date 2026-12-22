// Static layout studies for PR #3. Not shipped: nothing here is imported by the site.
import { writeFileSync } from 'node:fs'
import { stories } from '../../gift/stories.js'
const label = '初一 初二 初三 初四 初五 初六 初七 初八 初九 初十 十一 十二 十三 十四 元宵'.split(' ')
const src = (kind) => '../../gift/' + (kind === 'noodle' || kind === 'lamp' ? kind + '.svg' : 'art/' + kind + '.webp')
const head = (title, css) => `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>
*{box-sizing:border-box}body,h1,h2,p,ol{margin:0;padding:0}body{font-family:'PingFang SC','Microsoft YaHei','Noto Sans CJK SC',system-ui,sans-serif;color:#182a58;-webkit-font-smoothing:antialiased;overflow-x:clip}
button{font:inherit;color:inherit;border:0;background:none;padding:0;text-align:left}img,svg{display:block}
nav{display:flex;align-items:center;justify-content:space-between;height:56px;font-size:16px;font-weight:700}nav span{font-size:14px;font-weight:500}
${css}</style>`
const rows = () => `<ol class="list">${stories.map((s, i) => `<li><button data-sample="${s.kind}"><img src="${src(s.kind)}" alt="" width="56" height="56" loading="lazy"><span><b>${s.hook.join('')}</b><small>${s.from}写给${s.to}</small></span><time>${label[i]}</time></button></li>`).join('')}</ol>`
const listCss = `.list{list-style:none}.list li+li{border-top:1px solid #182a581f}.list button{display:flex;align-items:center;gap:14px;width:100%;min-height:76px}.list img{object-fit:contain}.list span{flex:1;min-width:0}.list b{display:block;font-size:17px;font-weight:650;line-height:1.4}.list small{font-size:13px;color:#5b6684}.list time{font-size:13px;color:#5b6684}`
const more = `<section class="more"><button>十五天祝福历 <i>每天拆一封，拆到元宵</i></button><button>写张贺卡 <i>选封面，定个日子打开</i></button></section>`
const moreCss = `.more{margin-top:44px;display:grid;gap:4px}.more button{min-height:52px;font-size:16px;font-weight:650}.more i{font-style:normal;font-weight:400;font-size:13px;color:#5b6684;margin-left:8px}`

// A: warm paper, one named letter, a vermilion seal (the direction in ONE-SMALL-MEMORY-P1.md).
writeFileSync('a-seal.html', head('A 封签', `body{background:#faf6ec}main,nav{width:min(89%,460px);margin:auto}
.env{position:relative;margin-top:18px;background:#fffdf6;border-radius:6px;padding:34px 24px 92px;box-shadow:0 1px 2px #6b451e30,0 14px 30px #6b451e1f;text-align:center}
.env:after{content:'';position:absolute;inset:auto 0 0;height:66px;background:#c93a22;border-radius:0 0 6px 6px}.env em{position:absolute;z-index:1;left:0;right:0;bottom:20px;color:#fff6df;font-style:normal;font-weight:700}
.env small{color:#9d3a22;font-size:14px;font-weight:600}.env h1{font-size:30px;line-height:1.35;margin:10px 0 14px}.env img{margin:auto;width:210px;height:190px;object-fit:contain}
.lead{margin:22px 0 14px;font-size:15px;line-height:1.7}.go{display:block;width:100%;height:52px;border-radius:12px;background:#182a58;color:#fff;font-weight:700;text-align:center;font-size:17px}.sub{display:block;margin:12px auto;font-size:15px;text-decoration:underline;text-underline-offset:4px}
h2{font-size:20px;margin:40px 0 8px}${listCss}${moreCss}`) + `<nav>岁岁有你<span>我的祝福历</span></nav><main>
<div class="env"><small>示例 · 小满 亲启</small><h1>阿禾给你留了<br>一件小事</h1><img src="${src('noodle')}" alt=""><em>拆开看看</em></div>
<p class="lead">写一件你还记得的小事，做成一封信。TA 点开就能拆，不用注册。</p><button class="go">写一件小事</button><button class="sub">先拆一封示例</button>
<h2>十五封新年信</h2>${rows()}${more}</main>`)

// B: one remembered line fills the first screen; the picture shows exactly what the line says.
writeFileSync('b-line.html', head('B 一句话', `body{background:#fff}.w{width:min(88%,460px);margin:auto}
.hero{background:#bfe6cf;overflow:hidden}.who{font-size:15px;font-weight:600;margin-top:22px}.who i{font-style:normal;font-weight:400;opacity:.75;margin-left:8px}
h1{font-size:min(8.2vw,38px);line-height:1.42;font-weight:700;letter-spacing:-.01em;margin-top:12px}.pic{width:100%;max-width:560px;margin:18px auto 0}
.ask{padding-top:26px}.ask h2{font-size:22px;line-height:1.45}.ask p{font-size:15px;line-height:1.7;color:#46527a;margin:6px 0 18px}
.go{display:block;width:100%;height:54px;border-radius:12px;background:#182a58;color:#fff;font-weight:700;text-align:center;font-size:17px}.sub{display:block;width:100%;height:48px;text-align:center;font-size:15px;font-weight:600}
.rest{margin-top:44px}.rest h2{font-size:20px;margin-bottom:6px}${listCss}${moreCss}`) + `<div class="hero"><div class="w"><nav>岁岁有你<span>我的祝福历</span></nav>
<p class="who">小七写给哥哥<i>示例</i></p><h1>你把橘子剥成一瓣一瓣，排在我的键盘旁边。</h1></div><img class="pic" src="tangerine-keys.svg" alt="一排剥好的橘子瓣，排在键盘旁边"></div>
<div class="w"><section class="ask"><h2>你也记得一件这样的小事吧</h2><p>写下来，做成一封信发给 TA。点开就能拆，不用注册。</p><button class="go">写一件小事给 TA</button><button class="sub">先拆开小七这封看看</button></section>
<section class="rest"><h2>别人还记得这些</h2>${rows()}</section>${more}</div>`)

// C: the real pack a reader receives, already torn, with the letter half out.
writeFileSync('c-half.html', head('C 抽出半张', `body{background:#eef1f6}.w{width:min(88%,460px);margin:auto}
.scene{position:relative;height:430px;margin-top:8px}.sheet{position:absolute;left:7%;right:7%;top:6px;height:300px;background:#fff;border-radius:6px;padding:24px 22px;transform:rotate(-2deg);box-shadow:0 2px 3px #1b2c5022,0 14px 26px #1b2c5018}
.sheet small{color:#c5381d;font-size:14px;font-weight:650}h1{font-size:25px;line-height:1.5;margin-top:10px}
.bag{position:absolute;left:0;right:0;bottom:0;height:226px;background:#ffdc52;border-radius:0 0 8px 8px;box-shadow:0 14px 24px #6b451e26;overflow:hidden;clip-path:polygon(0 6%,6% 2%,13% 7%,21% 1%,30% 6%,39% 2%,48% 7%,57% 2%,66% 6%,75% 1%,84% 6%,93% 2%,100% 7%,100% 100%,0 100%)}
.bag img{width:250px;height:212px;object-fit:contain;margin:14px auto 0}
.lead{margin:22px 0 14px;font-size:15px;line-height:1.7}.go{display:block;width:100%;height:52px;border-radius:12px;background:#182a58;color:#fff;font-weight:700;text-align:center;font-size:17px}.sub{display:block;width:100%;height:46px;text-align:center;font-size:15px;font-weight:600}
h2{font-size:20px;margin:36px 0 8px}${listCss}${moreCss}`) + `<div class="w"><nav>岁岁有你<span>我的祝福历</span></nav><div class="scene"><div class="sheet"><small>示例 · 小满，过年好！</small><h1>面分了两碗，<br>两半溏心蛋都在我这碗。</h1></div><div class="bag"><img src="${src('noodle')}" alt=""></div></div>
<p class="lead">写一件你还记得的小事，做成一封信。TA 点开就能拆，不用注册。</p><button class="go">写一件小事给 TA</button><button class="sub">先拆一封示例</button><h2>十五封新年信</h2>${rows()}${more}</div>`)
