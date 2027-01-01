// Both the invitation and the desk should recognise the same recoverable draft.
import { shapes, side } from './cut-sheet.js'

export const key = 'suisui:cut-free:v1'
export const [smallest, biggest] = [5, 60]
const range = (n, low, high) => Number.isInteger(n * 2) && n >= low && n <= high
export function readDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem(key))
    const fine = draft?.v === 1 && typeof draft.text === 'string' && typeof draft.name === 'string' && draft.steps.every(({ cuts, keep }) =>
      range(keep, 0, 99) && cuts.length && cuts.every(([which, x, y, size, turn]) =>
        shapes[which]?.points && range(x, 0, side) && range(y, 0, x) && range(size, smallest, biggest) && range(turn, 0, 360)))
    return fine && draft
  } catch {
    return false
  }
}
