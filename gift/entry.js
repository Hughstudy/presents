// The former standalone gallery now opens the same calendar list.
if (location.hash === '#little') {
  history.replaceState({ showLetters: true }, '', location.pathname)
}
// Load only the requested application and its styles, including on a direct chat link.
// The original reader owns #v1= and device-local #book= links as before.
// #write opens the little-thing letter straight on its writing page.
const isGift = () => /^#(?:little=|gift|g2=|write$)/.test(location.hash)
const isFold = () => /^#fold(?:=|$)/.test(location.hash)
// #cut has fixed places. #cut-free lets the maker choose the place.
const isCut = () => /^#cut(?:(?:-free)?$|-letter=)/.test(location.hash)
const cut = isCut()
const fold = isFold()
const gift = isGift()
window.addEventListener('hashchange', (event) => {
  // The home scene can mount the free editor in place. Its Back button
  // then leaves a cut route even though this document started at home.
  if (cut || isCut() || new URL(event.oldURL).hash === '#cut-free' || fold || isFold() || location.hash === '#little' || isGift() !== gift) {
    // Don't let the calendar show its damaged-link fallback during navigation.
    event.stopImmediatePropagation()
    location.reload()
  }
})
// onItsWay() is in index.html.
if (location.hash.startsWith('#cut-letter=')) {
  onItsWay(import('./cut-receive.js'))
} else if (location.hash === '#cut-free') {
  onItsWay(import('./cut-free.js'))
} else if (cut) {
  onItsWay(import('./cut.js'))
} else if (fold) {
  onItsWay(import('./fold.js'))
} else if (gift) {
  // The letter app sets the title itself: the sender's name on a received letter.
  document.getElementById('root').id = 'app'
  onItsWay(import('./app.js'))
} else {
  onItsWay(import('../src/main.tsx'))
}
