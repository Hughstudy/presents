import { dayDate, dayLabel, festival, samples, themes, validDay } from './shared/calendar.js'
import { prints } from './shared/prints.js'

// Only public examples can cross devices in this prototype. No URL decoding,
// user-written letters, IDs from storage or fallback to a different day.
export function lookupSample(key) {
  if (typeof key !== 'string' || !/^[1-9][0-9]?$/.test(key)) return null
  const day = Number(key)
  if (!validDay(day)) return null
  const pattern = themes.plum.pattern
  const [sender, message] = samples[day - 1]
  return {
    day, sender, message,
    label: dayLabel(festival, day),
    date: dayDate(festival, day).slice(5).replace('-', '.'),
    print: prints[pattern[(day - 1) % pattern.length]],
  }
}

export function samplePath(day) {
  if (!validDay(day)) throw new Error('示例日期无效')
  return '/pages/letter/index?sample=' + day
}

export function shareSample(day) {
  return {
    title: '岁岁有你 · 拆一封新春示例信',
    path: samplePath(day),
    imageUrl: '/art/share.png',
  }
}

const openedKey = 'suisui:demo:opened:v1'

export function openedDays() {
  try {
    const stored = wx.getStorageSync(openedKey)
    return Array.isArray(stored) ? stored.filter(validDay) : []
  } catch {
    return []
  }
}

export function remember(day) {
  const days = openedDays()
  if (!validDay(day) || days.includes(day)) return
  try {
    wx.setStorageSync(openedKey, days.concat(day))
  } catch {
    wx.showToast({ title: '未能保存已读标记', icon: 'none' })
  }
}
