import './paper.css'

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
// A weak connection or a new release can lose a file on the way. Say so and
// offer another try, instead of leaving the page blank.
function lost(error) {
  console.error(error)
  const note = document.querySelector('.on-its-way')
  if (!note) return
  note.classList.add('lost')
  note.querySelector('p').textContent = '网络不稳，页面没能打开。'
}
if (location.hash.startsWith('#cut-letter=')) {
  import('./cut-receive.js').catch(lost)
} else if (location.hash === '#cut-free') {
  import('./cut-free.js').catch(lost)
} else if (cut) {
  import('./cut.js').catch(lost)
} else if (fold) {
  import('./fold.js').catch(lost)
} else if (gift) {
  // The letter app sets the title itself: the sender's name on a received letter.
  document.getElementById('root').id = 'app'
  import('./app.js').catch(lost)
} else {
  import('../src/main.tsx').catch(lost)
}
