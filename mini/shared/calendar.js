export const DAYS = 15

/** @param {unknown} value @returns {value is string} */
export function validDate(value) {
  if (typeof value !== 'string' || !/^(?!0000)\d{4}-\d\d-\d\d$/.test(value)) return false
  const time = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().startsWith(value)
}

/** @param {unknown} day @returns {day is number} */
export function validDay(day) {
  return typeof day === 'number' && Number.isInteger(day) && day >= 1 && day <= DAYS
}

/** @param {string} start @param {number} day */
export function dayDate(start, day) {
  if (!validDate(start) || !validDay(day)) throw new Error('日期或天数无效')
  const date = new Date(start + 'T00:00:00Z')
  date.setUTCDate(date.getUTCDate() + day - 1)
  if (date.getUTCFullYear() > 9999) throw new Error('日期超出范围')
  return date.toISOString().slice(0, 10)
}

export const festival = '2027-02-06'
const lunar = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '十五']

/** @param {string} start @param {number} day */
export function dayLabel(start, day) {
  return start === festival ? lunar[day - 1] : '第' + lunar[day - 1].replace('初', '') + '天'
}

/** @param {string} start */
export function dateRange(start) {
  const end = dayDate(start, 15)
  return start.replace(/-/g, '.') + ' — ' + (end.slice(0, 4) === start.slice(0, 4) ? end.slice(5) : end).replace(/-/g, '.')
}

export const themes = {
  plum: { name: '梅开五福', pattern: [0, 1, 3, 2, 4, 5] },
  mountain: { name: '山高水长', pattern: [2, 5, 0, 4, 1, 3] },
  lantern: { name: '灯火团圆', pattern: [3, 4, 2, 1, 5, 0] },
}

export const samples = [
  ['妈妈', '新年快乐！小时候你总要守到十二点，抢着说第一声过年好。今年，换我抢个第一。'],
  ['阿宁', '还记得去年在海边等的那场日出吗？今年想和你一起，再去看一次。'],
  ['爸爸', '出门在外，记得好好吃饭。想家的时候就打个电话，我们都在。'],
  ['小满', '愿你新的一年有很多很多个睡到自然醒的早晨，还有人约你喝早茶。'],
  ['外婆', '初五接财神，也给你接点好福气。锅里的饺子留了你最爱的那一盘。'],
  ['阿远', '谢谢你在我最没底气的时候，总是第一个说「你可以」。今年换我给你加油。'],
  ['姐姐', '今天是人日，祝你生日快乐！愿你一直有重新出发的勇气。'],
  ['大宇', '那张没用上的车票我还留着。今年春天，我们把欠下的那趟旅行补上吧。'],
  ['阿梨', '愿你忙的时候有奔头，闲的时候有趣味，回家的路上总能遇到晚霞。'],
  ['奶奶', '新的一年，平平安安，健健康康。等你回家，咱们再一起包汤圆。'],
  ['一然', '不用等到谁过生日，咱们也可以点一块蛋糕，坐下来聊一下午。'],
  ['小雨', '愿新一年的你，能对喜欢的事多说几次「好呀」，对勉强的事多说几次「不了」。'],
  ['舅舅', '小时候教你放风筝，今年春天换你教我拍照，拉钩了啊。'],
  ['小鹿', '有些话平时说不出口。能和你做这么多年的朋友，我真的很幸运。'],
  ['家人们', '花灯亮了，汤圆也煮好了。无论走到哪里，总有一盏灯为你留着。元宵快乐！'],
]
