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
    <input id="letter-address" readonly aria-label="拆封链接" hidden>
    <p role="status" id="copy-status"></p>
    <div class="mail-row image-actions">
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
  $('#close-letter').onclick = () => {
    dialog.close()
    shield()
  }
  $('#picture-view summary').onclick = () => shield()
  const root = dialog.closest('#root')
  dialog.onclose = () => {
    host.replaceChildren()
    root.classList.remove('trying')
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
  async function take(button, text) {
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
      done = copySelected(text)
      if (done) button.focus({ preventScroll: true })
    }
    if (mine !== attempt) return
    manual.hidden = done
    status.textContent = done ? '链接已复制，发给想念的人吧。'
      : selected(text) ? '请长按选中的链接，手动复制。' : '请长按这个链接，全选后复制。'
    // The same words again still answer a second tap.
    if (!button.closest('.reduced')) status.animate?.([{ opacity: 0 }, { opacity: 1 }], 400)
    if (!done) manual.scrollIntoView({ block: 'nearest' })
  }
  copy.onclick = () => take(copy, link)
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
        $('#mail-actions').hidden = false
        $('#link-hint').textContent = '链接含完整留言，拿到链接的人都能拆开。'
        $('#try-letter').onclick = () => {
          receive(host, data, () => picture, true)
          root.classList.add('trying')
          dialog.showModal()
          shield()
          host.querySelector('.paper-seal').focus({ preventScroll: true })
        }
      } catch (error) {
        $('#mail-actions').hidden = true
        $('#link-hint').textContent = error instanceof RangeError ? error.message : '无法生成拆封链接，请保存成品图。'
      }
    },
  }
}
