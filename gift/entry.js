// Load only the requested application and its styles, including on a direct chat link.
// The original reader owns #v1= and device-local #book= links as before.
const isGift = () => /^#(?:little(?:=|$)|gift)/.test(location.hash)
const gift = isGift()
window.addEventListener('hashchange', (event) => {
  if (isGift() !== gift) {
    // Don't let the calendar show its damaged-link fallback during navigation.
    event.stopImmediatePropagation()
    location.reload()
  }
})
if (gift) {
  document.title = '岁岁有你 · 有件小事'
  document.getElementById('root').id = 'app'
  import('./app.js')
} else {
  import('../src/main.tsx')
}
