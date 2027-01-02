import { parseVerse, validVerse, verses } from './cut-verses.js'

// A single optional field, out of the way until someone wants to write
// their own. Browsing and cancelling never touch the active sheet.
export function inscriptionPicker(button, apply, shield) {
  const picker = document.createElement('dialog')
  picker.id = 'verse-picker'
  picker.setAttribute('aria-labelledby', 'verse-title')
  picker.innerHTML = `<div>
    <div class="verse-heading">
      <h2 id="verse-title">选一句题词</h2>
      <button id="more-verses">换一组</button>
    </div>
    <div id="verse-options"></div>
    <form id="verse-form" hidden>
      <input id="verse-text" aria-label="自写题词" aria-describedby="verse-help"
        placeholder="春风入户，福满人间" autocomplete="off" spellcheck="false" maxlength="161">
      <p id="verse-help"></p>
    </form>
    <div class="verse-actions">
      <button id="cancel-verse">取消</button>
      <button id="own-verse">自己写</button>
      <button id="apply-verse" form="verse-form" hidden>写到纸上</button>
    </div>
  </div>`
  button.closest('main').append(picker)
  const find = selector => picker.querySelector(selector)
  const input = find('#verse-text'), form = find('form'), options = find('#verse-options')
  let offset = 0
  function showOptions() {
    options.replaceChildren(...verses.slice(offset, offset + 4).map(pair => {
      const choice = document.createElement('button')
      choice.textContent = pair.join('，')
      choice.setAttribute('aria-pressed', String(button.dataset.verse === choice.textContent))
      choice.onclick = () => choose(pair)
      return choice
    }))
  }
  // Its own event for this can come later than the second of two quick taps.
  function leave() {
    picker.close()
    shield()
  }
  function choose(pair) {
    leave()
    apply(pair)
  }
  function own(value) {
    find('#verse-title').textContent = value ? '自己题字' : '选一句题词'
    form.hidden = find('#apply-verse').hidden = !value
    options.hidden = find('#more-verses').hidden = find('#own-verse').hidden = value
    if (!value) return
    input.value = button.dataset.verse
    validate()
    input.focus()
    input.select()
  }
  function validate() {
    const ok = validVerse(parseVerse(input.value))
    find('#apply-verse').disabled = !ok
    input.setAttribute('aria-invalid', String(!ok && !!input.value))
    find('#verse-help').textContent = ok || !input.value
      ? '每列最多七字。用逗号分列，也可以自动分。'
      : '请写两列，每列一至七字，中间可加一个逗号。'
  }
  button.onclick = () => {
    const index = verses.findIndex(pair => pair.join('，') === button.dataset.verse)
    offset = Math.floor(Math.max(0, index) / 4) * 4
    own(false)
    showOptions()
    picker.showModal()
    shield()
  }
  find('#more-verses').onclick = () => {
    offset = (offset + 4) % verses.length
    showOptions()
  }
  find('#own-verse').onclick = () => {
    own(true)
    shield()
  }
  input.oninput = validate
  form.onsubmit = event => {
    event.preventDefault()
    const pair = parseVerse(input.value)
    if (validVerse(pair)) choose(pair)
  }
  find('#cancel-verse').onclick = leave
  picker.onclick = event => { if (event.target === picker) leave() }
}
