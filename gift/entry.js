// Keep v1 calendar links inside the original reader with its own stylesheet.
// Reload only when switching between the two independent entry points.
const legacy = (hash) => /^#(v1|book)=/.test(hash)
if (legacy(location.hash)) {
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#gift')) location.reload()
  })
  import('../src/main.tsx')
} else {
  document.getElementById('root').id = 'app'
  window.addEventListener('hashchange', () => location.reload())
  import('./app.js')
}
