import './cut-send.css'
import { encodeLetter } from './cut-letter.js'
import { packet, receive } from './cut-envelope.js'

export const dispatch = `<section class="dispatch" hidden>
  ${packet()}
  <div class="tools signing">
    <h1>落款封信</h1>
    <div class="signature-line">
      <input id="sign" maxlength="20" aria-label="印章上的名字，可以不写" aria-describedby="name-hint"
        placeholder="写下你的名字" autocomplete="off" spellcheck="false" enterkeyhint="done">
      <button id="press-seal" aria-label="用姓名印封信"><canvas id="stamp" width="240" height="240" aria-hidden="true"></canvas></button>
    </div>
    <p id="name-hint">不署名，就留一朵梅花。</p>
    <button id="make" class="primary">盖印封信</button>
    <p role="alert" id="seal-status"></p>
    <button id="unfold-letter">展开再写</button>
  </div>
  <div class="tools preview" hidden>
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

export function setupDelivery($) {
  const dialog = $('#letter-preview'), host = $('#letter-preview .mail')
  const copy = $('#copy-letter'), status = $('#copy-status'), manual = $('#letter-address')
  $('#close-letter').onclick = () => dialog.close()
  dialog.onclose = () => host.replaceChildren()
  let link
  copy.onclick = async () => {
    const current = link
    try {
      await navigator.clipboard.writeText(current)
      if (link !== current) return
      manual.hidden = true
      status.textContent = '链接已复制，发给想念的人吧。'
    } catch {
      if (link !== current) return
      manual.hidden = false
      manual.value = current
      manual.focus()
      manual.select()
      status.textContent = '请长按选中的链接，手动复制。'
    }
  }
  return {
    clear() {
      link = null
      status.textContent = manual.value = ''
      manual.hidden = true
      $('#picture-view').open = false
      $('#try-letter').onclick = null
    },
    prepare(data, image) {
      try {
        link = location.origin + location.pathname + encodeLetter(data)
        $('#mail-actions').hidden = false
        $('#link-hint').textContent = '链接含完整留言，拿到链接的人都能拆开。'
        $('#try-letter').onclick = () => {
          receive(host, data.name, () => image, true)
          dialog.showModal()
          host.querySelector('.paper-seal').focus({ preventScroll: true })
        }
      } catch (error) {
        $('#mail-actions').hidden = true
        $('#link-hint').textContent = error instanceof RangeError ? error.message : '无法生成拆封链接，请保存成品图。'
      }
    },
  }
}
