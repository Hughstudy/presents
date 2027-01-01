import { blades, drawPaper, papers, sites } from './cut-paper.js'
import { $, $$, stage } from './cut-stage.js'

let blade = 1, color = 0, cuts = sites.map(() => 0)
const past = []

const table = stage({
  name: '剪窗花',
  title: '剪一朵窗花',
  promise: '成品图会显示全文。草稿只留在本页。',
  links: '<a href="#cut" aria-current="page">剪窗花</a>',
  marks: `<div class="marks" role="group" aria-label="纸上的剪口">
        ${sites.map((s, i) => `<button data-site="${i}" style="left:${s.left}%;top:${s.top}%"></button>`).join('')}
      </div>`,
  tools: `<div class="blades" role="group" aria-label="剪口形状">
          ${blades.map((b, i) => `<button data-blade="${i + 1}"><i></i>${b}</button>`).join('')}
        </div>
        <div class="strip">
          <div class="papers" role="group" aria-label="纸色">
            ${papers.map((p, i) => `<button data-paper="${i}" style="--ink:${p.dark}"><i></i>${p.name}</button>`).join('')}
          </div>
          <div class="history">
            <button id="undo">撤销</button>
            <button id="clear">重剪</button>
          </div>
        </div>
        <button id="open" class="primary">展开看看</button>`,
  draw: (c, texture, progress, scrap) =>
    drawPaper(c, cuts, papers[color], texture, progress, table.mode === 'cut' ? blade : 0, scrap),
  enter: selectTool,
  describe: describeFlower,
  letter: () => ({ kind: 'fixed', paper: color, cuts }),
  reset() {
    blade = 1
    color = 0
    cuts = sites.map(() => 0)
    past.length = 0
  },
})
const marks = $$('[data-site]')

function selectTool() {
  $('main').style.setProperty('--blade', papers[color].dark)
  for (const b of $$('[data-blade]')) {
    b.setAttribute('aria-pressed', String(+b.dataset.blade === blade))
  }
  for (const b of $$('[data-paper]')) {
    b.setAttribute('aria-pressed', String(+b.dataset.paper === color))
  }
  marks.forEach((button, i) => {
    const shape = cuts[i] ? blades[cuts[i] - 1] : '未剪'
    const action = cuts[i] === blade ? '还原' : (cuts[i] ? '换成' : '剪出') + blades[blade - 1]
    button.setAttribute('aria-label', sites[i].label + '，' + shape + '，' + action)
    button.classList.toggle('cut', !!cuts[i])
  })
  const empty = !cuts.some(Boolean)
  $('#open').disabled = $('#clear').disabled = empty
  $('#undo').disabled = !past.length
  $('#hint').textContent = empty ? '点纸边的虚线剪一刀，猜猜会开几朵花？' : '换个形状再点可替换，同样的再点可还原。'
}

function describeFlower() {
  // Two cuts on a fold meet as one opening. Free edges stay separate.
  const used = sites.filter((_, i) => cuts[i])
  const outer = used.filter(s => s.outer).length
  const holes = (used.length - outer) * 4
  const pattern = [holes && holes + ' 个花孔', outer && 8 * outer + ' 处花边']
  return used.length + ' 刀，剪出了 ' + pattern.filter(Boolean).join('、') + '。'
}

function change(next, message, site) {
  cuts = next
  selectTool()
  table.still()
  table.say(message)
  if (site) table.animate(620, t => table.draw(0, { site, t }), () => table.draw(0))
}

marks.forEach((button, i) => {
  button.onclick = () => {
    past.push(cuts)
    const next = [...cuts]
    const remove = cuts[i] === blade
    next[i] = remove ? 0 : blade
    const action = remove ? '已还原' : (cuts[i] ? '换成了' : '剪出了') + blades[blade - 1]
    change(next, sites[i].label + action, remove ? null : sites[i])
  }
})
for (const b of $$('[data-blade], [data-paper]')) {
  b.onclick = () => {
    if (b.dataset.blade) blade = +b.dataset.blade
    else color = +b.dataset.paper
    change(cuts, '')
  }
}
$('#undo').onclick = () => change(past.pop(), '已撤销上一步')
$('#clear').onclick = () => {
  past.push(cuts)
  change(sites.map(() => 0), '已清空剪口，可以撤销')
}

$('#open').onclick = () => table.turn(true)
// It comes last, so that nothing on this page had to move for it.
$('#status').insertAdjacentHTML('afterend', '<a id="free" href="#cut-free">想剪在哪儿就剪在哪儿？试试随心剪</a>')
$('#free').onclick = event => {
  const busy = cuts.some(Boolean) || table.field.value || table.sign.value
  if (busy && !window.confirm('去随心剪会放下现在这张，继续吗？')) event.preventDefault()
}

table.start()
