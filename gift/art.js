import noodle from './noodle.svg'
import lamp from './lamp.svg'
import { stories } from './stories.js'

// Eagerly resolve small URL strings, never preload the image bytes on a gift link.
const files = import.meta.glob('./art/*.webp', { eager: true, query: '?url', import: 'default' })
export const art = Object.fromEntries(stories.map(({ kind }) => [kind, files['./art/' + kind + '.webp']]))
Object.assign(art, { noodle, lamp })
