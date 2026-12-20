// Async transport boundary. create(card) resolves to an opaque id, read(id)
// resolves to a fresh card. Neither method takes a path or any client state.
// Reject with Error(code) for known failures. Unrecognized failures stay generic.
export const limits = { to: 16, from: 16, message: 180 }

export function normalize(draft) {
  const card = {}
  for (const field of Object.keys(limits)) {
    const value = draft && draft[field]
    if (typeof value !== 'string' || !value.trim()) throw Error('empty')
    if (value.length > limits[field]) throw Error('long')
    card[field] = value.trim()
  }
  return card
}

export function validId(id) {
  return typeof id === 'string' && /^demo_[a-f0-9]{32}$/.test(id)
}

export function shareCard(id) {
  if (!validId(id)) throw Error('invalid')
  return {
    title: '送你一张新春贺卡',
    path: '/pages/card/index?id=' + id,
    imageUrl: '/art/share.png',
  }
}

export function currentStore() {
  return typeof getApp === 'function' && getApp().offlineCards
}
