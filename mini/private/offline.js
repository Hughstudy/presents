import { normalize, validId } from './cards.js'

// Only for the development simulator. Never fall back to persistent storage.
export const lifetime = 30 * 60 * 1000
export const capacity = 12

export function makeTestStore(nextId, now = Date.now) {
  const records = new Map()
  return {
    async create(draft) {
      const card = normalize(draft)
      const id = await nextId()
      if (!validId(id) || records.has(id)) throw Error('invalid')
      const time = now()
      for (const [key, record] of records) {
        if (record.until <= time) records.delete(key)
      }
      if (records.size >= capacity) throw Error('full')
      records.set(id, { card, until: time + lifetime })
      return id
    },
    async read(id) {
      if (!validId(id)) throw Error('invalid')
      const record = records.get(id)
      if (!record) throw Error('missing')
      if (record.until <= now()) {
        records.delete(id)
        throw Error('expired')
      }
      return normalize(record.card)
    },
  }
}

function randomId(api) {
  return new Promise((resolve, reject) => api.getRandomValues({
    length: 16,
    fail: () => reject(Error('random')),
    success({ randomValues }) {
      const bytes = new Uint8Array(randomValues)
      resolve('demo_' + Array.from(bytes, byte => ('0' + byte.toString(16)).slice(-2)).join(''))
    },
  }))
}

export function simulatorStore(api) {
  try {
    if (api.getAccountInfoSync().miniProgram.envVersion !== 'develop' ||
        api.getDeviceInfo().platform !== 'devtools' ||
        typeof api.getRandomValues !== 'function') return null
    return makeTestStore(() => randomId(api))
  } catch {
    return null
  }
}
