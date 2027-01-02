import './cut-send.css'
import { encodeLetter } from './cut-letter.js'
import { packet, receive } from './cut-envelope.js'

export const dispatch = `<section class="dispatch" hidden>
  ${packet()}
  <div class="tools preview">
    <h1>信已封好</h1>
    <p id="link-hint">链接含完整留言，拿到链接的人都能拆开。</p>
    <div class="mail-row" id="mail-actions">
      <button class="primary" id="copy-letter" aria-describedby="link-hint">复制拆封链接</button>
      <button id="try-letter">试拆一下</button>
    </div>
    <textarea id="letter-address" readonly wrap="off" aria-label="拆封链接" hidden></textarea>
    <p role="status" id="copy-status"></p>
    <div class="mail-row image-actions">
      <button id="copy-words" aria-describedby="link-hint">复制文案和链接</button>
      <a download="窗花.png">保存成品图</a>
      <button id="share" hidden>分享图片</button>
    </div>
    <p id="share-status" role="status"></p>
    <details id="picture-view"><summary>查看成品图</summary>
      <p>图片里有完整留言，可以长按保存。</p>
      <div id="print"></div>
    </details>
    <div class="mail-row revise"><button id="edit">继续修改</button><button id="again">另剪一张</button></div>
  </div>
</section>
<dialog id="letter-preview" aria-label="试拆信件">
  <button id="close-letter">返回</button><div class="mail"></div>
</dialog>`

export function setupDelivery($, shield) {
  const dialog = $('#letter-preview'), host = $('#letter-preview .mail')
  const copy = $('#copy-letter'), status = $('#copy-status'), manual = $('#letter-address')
  $('#picture-view summary').onclick = () => shield()
  const root = dialog.closest('#root')
  function leave() {
    if (dialog.open) return
    host.replaceChildren()
    root.classList.remove('trying')
  }
  dialog.onclose = leave
  // Its own event can come later than the second of two quick taps.
  $('#close-letter').onclick = () => {
    dialog.close()
    leave()
    shield()
  }
  let link, attempt = 0
  const selected = text => document.activeElement === manual && manual.value === text &&
    manual.selectionStart === 0 && manual.selectionEnd === text.length
  // It worked only if the whole text was selected and nobody cancelled the
  // copy. Half a link on the clipboard would be worse than none.
  function copySelected(text) {
    let taken = false
    const check = event => { taken = !event.defaultPrevented && selected(text) }
    addEventListener('copy', check)
    try {
      manual.focus({ preventScroll: true })
      manual.setSelectionRange(0, text.length)
      return selected(text) && document.execCommand('copy') && taken
    } catch {
      return false
    } finally {
      removeEventListener('copy', check)
    }
  }
  async function take(button, text, what, here) {
    // The answer to an earlier tap may come after that to a later one.
    const mine = ++attempt
    let done = true
    status.textContent = ''
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      if (mine !== attempt) return
      // Web views inside apps may refuse the Clipboard API and still allow this.
      manual.hidden = false
      manual.value = text
      manual.rows = text.split('\n').length
      done = copySelected(text)
      if (done) button.focus({ preventScroll: true })
    }
    if (mine !== attempt) return
    manual.hidden = done
    status.textContent = done ? what + '已复制，发给想念的人吧。'
      : selected(text) ? `请长按选中的${what}，手动复制。` : `请长按${here}，全选后复制。`
    // The same words again still answer a second tap.
    if (!button.closest('.reduced')) status.animate?.([{ opacity: 0 }, { opacity: 1 }], 400)
    if (!done) manual.scrollIntoView({ block: 'nearest' })
  }
  copy.onclick = () => take(copy, link, '链接', '这个链接')
  // A link alone looks like an advertisement. These words say who it is from.
  const words = $('#copy-words')
  words.onclick = () => take(words, '给你剪了一朵窗花，还写了几句话，点开慢慢看：\n' + link, '文案和链接', '这段文字')
  return {
    clear() {
      attempt++
      link = null
      status.textContent = manual.value = ''
      manual.hidden = true
      $('#picture-view').open = false
      $('#try-letter').onclick = null
    },
    prepare(data, picture) {
      try {
        link = location.origin + location.pathname + encodeLetter(data)
        $('#mail-actions').hidden = words.hidden = false
        $('#link-hint').textContent = '链接含完整留言，拿到链接的人都能拆开。'
        $('#try-letter').onclick = () => {
          receive(host, data, () => picture, shield)
          root.classList.add('trying')
          dialog.showModal()
          shield()
          host.querySelector('.paper-seal').focus({ preventScroll: true })
        }
      } catch (error) {
        $('#mail-actions').hidden = words.hidden = true
        $('#link-hint').textContent = error instanceof RangeError ? error.message : '无法生成拆封链接，请保存成品图。'
      }
    },
  }
}
