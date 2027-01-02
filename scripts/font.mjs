import { readFile, writeFile } from 'node:fs/promises'
import { Blob, Face } from 'harfbuzzjs'
import subset from 'subset-font'
import { suggestions, verses } from '../gift/cut-verses.js'
import { slim } from './outline.mjs'

const face = 'node_modules/@fontsource/ma-shan-zheng/'
const original = await readFile(face + 'files/ma-shan-zheng-chinese-simplified-400-normal.woff2')

// The package numbers its slices of the face from rare to common.
const slices = Object.entries(JSON.parse(await readFile(face + 'unicode.json', 'utf8')))
  .filter(([name]) => name !== 'latin')
  .sort(([a], [b]) => b.slice(1, -1) - a.slice(1, -1))
const listed = slices.flatMap(([, ranges]) => ranges.split(',').flatMap(range => {
  const [from, to = from] = range.trim().slice(2).split('-').map(n => parseInt(n, 16))
  return Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i))
}))
// It also lists characters that the face does not have, such as kana.
const complete = await subset(original, undefined, { keepAllGlyphs: true, targetFormat: 'sfnt' })
const drawn = new Set(Array.from(new Face(new Blob(complete), 0).collectUnicodes(), code => String.fromCodePoint(code)))
// Three units are a fifth of a pixel in the finished picture.
const source = slim(complete, 3)
const make = characters => subset(source, characters, { targetFormat: 'woff2' })

// A small face for the landing page and for the labels around a letter. It
// comes first, so what it lacks is seen in another typeface for a while.
const labels = '岁岁有你新春祝福历贺卡正月初一二三四五六七八九十元宵日纳吉祥安康如意迎接年快乐平团圆开大好运来拆见字面第天'
  + verses.flat().join('') + suggestions.join('') + '就这一张点印写祝福轻点画面，随心剪一张继续上次我的祝福历拆信笺封开'
  + '贴上剪窗花给随心朵留句折新纸慢展开看看沿痕回去的了话下照样保存图片预览成品图继续修改另送给跳过动画再'
  + '向右撕开，或轻点封条信在路上，马上就到重新封好我也剪一朵返回。！？、：；“”‘’…—《》'
  + '这封信没有装完整请让寄信人再发一次完整链接看看窗花信没能展开，请再拆一次'
  + '改题词挑一句你的名字选填不署名，用梅花封口盖印封信成品图会显示全文。留言也存在这台设备上。选一句题词换一组取消自己写'
  + '刻一方印轻蘸朱泥落款折好封信信已封好链接含完整留言，拿到链接的人都能拆开。复制拆封链接试拆一下复制文案和链接分享图片'
  + '文案和链接已复制，发给想念的人吧。请长按选中的链接，手动复制。请长按这段文字，全选后复制。查看成品图图片里有完整留言，可以长按保存。放大读信'

// What people write home about. These characters come early, so that most
// letters are complete long before the whole face has arrived.
const letters = `
  因为所以 但是而且 虽然却 并且或者 什么怎么怎样 谁哪里 每天每次每年 很真的 都才 自己他她它 应该觉得记得 别忘了知道认识决定希望帮助帮忙 总是突然渐渐逐渐终于曾经一直永远 互相甚至恐怕唯一
  声音味道礼物节日朋友故事习惯变化游戏艺术历史 离开回头走路跑步听见讲话谈心诉说读书写字唱歌跳舞玩耍买菜卖掉换掉穿衣吃顿饭爬山赶路停下睡觉休息探望遇见等候接送带着放下拿起抓紧追赶翻开顶住
  简单普通危险适合熟悉惊喜激动误会困难痛苦 黑坏错乱贵够少空满半双久绿亮软短深浅厚薄鲜脏破旧细粗稳 商店超市银行药店餐厅公园城市乡下镇上草地大树湖边船土地石头 块毛角分 左右前后里外顶底
  爸爸妈妈 爷爷奶奶 外公外婆 姥姥姥爷 哥哥姐姐 弟弟妹妹 叔叔伯伯 姑姑姑父 姨妈舅舅婶婶 嫂子侄女外甥 孙子孙女 囡囡宝贝
  老公老婆 丈夫妻子 亲爱的 女婿儿媳 岳父岳母 亲家 师傅徒弟 老师同学 闺蜜哥们 邻居街坊 战友 老板同事 客户 孩子们 全家 长辈晚辈
  年夜饭 饺子馅 汤圆 年糕 粽子 包子馒头 面条米粥 红烧肉 糖醋鱼 排骨鸡鸭鹅 虾螃蟹 豆腐青菜萝卜白菜韭菜芹菜蘑菇木耳竹笋红薯 馄饨烧饼油条豆浆麻花芝麻丸子 葱姜蒜 盐油酱醋 辣椒花椒 酸甜苦咸香 腊肠熏肉 火锅烧烤
  苹果橘子橙子柚子 葡萄桃李杏梨枣 柿子 栗子花生瓜子 糖葫芦 西瓜荔枝石榴香蕉芒果 茶酒咖啡奶茶牛奶 热水壶 碗筷盘勺锅盆 煮炒蒸炖煎炸烤熬 尝一口 吃饱 馋了 胃口
  门窗 灯笼 火炉炕 床被枕毯 围巾毛衣棉袄 手套帽子 鞋袜裤裙 织补缝扣拉链 洗晒扫擦收拾 钥匙锁伞 书桌椅子柜箱 厨房灶台院墙楼梯阳台 瓶罐篮绳桶铃铛 村口巷子街路桥池塘稻田麦井沙滩
  车票高铁地铁火车飞机航班 行李箱 快递包裹 手机视频电话照片相册 信纸笔墨 贴春联 挂历 针线 剪刀 收音机 自行车
  春夏秋冬 晴雨雪霜雾风雷冰 冷暖凉热烫 太阳月亮星星 夜晚清晨早晨黄昏 今天昨天明天后天 去年明年 除夕守岁 腊八小年 正月初 元宵 中秋重阳端午清明国庆 生日
  鞭炮烟花 对联福字 压岁钱红包 舞龙舞狮 庙会 拜年 辞旧迎新 张灯结彩 阖家欢乐 团团圆圆 万事如意 心想事成 恭喜发财 大吉大利 岁岁平安 年年有余 步步高升 财源滚滚
  龙马精神 福寿安康 笑口常开 长命百岁 前程似锦 金榜题名 一帆风顺 身体健康 吉祥如意 红红火火 招财进宝 五福临门 花好月圆 喜气洋洋 瑞雪兆丰年 国泰民安 学业进步 事业顺利 生意兴隆
  鼠牛虎兔龙蛇马羊猴鸡狗猪 猫狗鸟鱼蝴蝶喜鹊燕子 梅兰竹菊莲荷桂柳松柏牡丹水仙柿枣
  想念惦记牵挂盼望等待陪伴疼爱珍惜感谢感恩辛苦累歇睡醒 笑哭泪眼睛 拥抱牵手扶背靠着肩膀 腰腿脚胳膊膝盖 耳朵嘴巴鼻子牙嗓子脸头发白了皱纹胡子辫子梳头 瘦了胖了 感冒咳嗽发烧血压吃药打针医院手术 拐杖轮椅老花镜打呼噜 保重
  开心快乐难过委屈害怕生气吵架唠叨嘱咐催促 乖懂事傻慢急忙闲孤单寂寞 勇敢努力加油坚持 原谅对不起抱歉遗憾后悔 值得幸福温柔 烦恼忍着瞒着羡慕骄傲抱怨撒娇惹你慌张 偷偷悄悄藏攒省舍不得
  拎拧搓揉捏抖兜逗蹲踮趴瞧盯瞅喊嚷拍抹撕粘挠捧捂搂哄喂劝骂挑担挤排队 搬摔碰碎丢捡摸洒栽种踩逛寄寻找凑合 笨懒瞎忙熬夜 咱们俩 哪啥嘛呗啦哎哟嘿哈呀哦嗯呢吧吗唉哇噢
  加班出差工地工资上班下班 考试高考毕业学校作业幼儿园小学中学大学 结婚恋爱怀孕宝宝 新加坡马来西亚国外海外签证时差 隔着屏幕太平洋
  王李张刘陈杨黄赵吴周徐孙马朱胡郭何高林罗郑梁谢宋唐许韩冯邓曹彭曾肖田董袁潘于蒋蔡余杜叶程苏魏吕丁任沈姚卢姜崔钟谭陆汪范金石廖贾夏韦付方邹孟熊秦邱江尹薛闫段雷侯龙史陶黎贺顾毛郝龚邵万钱严覃武戴莫孔向汤温康施文牛樊葛邢安齐易乔伍庞颜倪庄聂章鲁岳翟殷詹申欧耿关兰焦俞左柳甘祝包宁尚符舒阮柯纪梅童凌毕单季裴霍涂成苗谷盛曲翁冉骆蓝路游辛靳欧阳
  伟芳娜敏静丽强磊军洋勇艳杰娟涛明超秀霞平刚桂英华玉兰建国文辉力晨宇轩浩然子涵梓萱欣怡诗雨嘉佳琪雪婷雅思颖慧俊豪志鹏飞鑫博睿泽皓瑞昊天一诺梦瑶紫语桐可馨依芷若沐宸奕辰铭远楠凯璐倩莹萍燕玲红梅云莉珍凤香春菊翠芬琴素媛悦彤妍婧琳珊蕾薇璇楚昕航翔霖阳旭峰斌彬波亮安康乐阿大老美淑惠敬德福生根水木林森海江河山峰岩松柏枫叶秋冬青`

const seen = new Set()
const fresh = (...texts) => texts.flatMap(text => [...text]).filter(c => drawn.has(c) && !seen.has(c) && seen.add(c))
const small = fresh(labels).join('')
await writeFile('public/brush.woff2', await make(small))

// Every phone reads the rest in this order, whatever a letter says. The first
// faces are small, so that a slow phone can use each of them early.
const latin = [...drawn].filter(c => c < 'Ā')
const order = fresh(latin, listed.slice(0, 500), letters, listed, [...drawn])
const faces = []
while (order.length) faces.push(order.splice(0, faces.length < 15 ? 120 : 300).join(''))

await writeFile('gift/ink.bin', Buffer.concat(await Promise.all(faces.map(make))))
await writeFile('gift/ink.js', `// Written by scripts/font.mjs: the characters in /brush.woff2, then those of
// each face in ink.bin.
export default ${JSON.stringify([small, ...faces], null, 2)}
`)
