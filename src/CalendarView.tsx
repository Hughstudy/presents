import { prints } from '../mini/shared/prints.js'
import noodles from '../gift/noodle.svg'
import fan from '../mini/art/fan.png'
import { useState } from 'react'
import {
  Check, ChevronRight, Gift, ImageIcon, Pointer, LockKeyhole, MailOpen, MailPlus, PenLine, Plus, Share2,
} from 'lucide-react'
import { dayDate, type Calendar, type Invite, type Theme } from './data'
import { dateRange, dayLabel, festival, themes } from './festival'

export function Ornament({ children }: { children: React.ReactNode }) {
  return <div className="ornament">{children}</div>
}

export function PacketArt({ motif, children }: { motif: number, children?: React.ReactNode }) {
  const { paper, ink, art } = prints[motif]
  return <span className={'packet-art ' + art} style={{ backgroundColor: paper, color: ink }}>
    <span className="seal" aria-hidden="true" />{children}
  </span>
}

export function Unseal({ motif }: { motif: number }) {
  return <div className="unseal" aria-hidden="true">
    <div className="pocket">
      <PacketArt motif={motif} />
      <span className="insert">福</span>
      <PacketArt motif={motif} />
    </div>
  </div>
}

function Name({ name }: { name: string }) {
  return <bdi>{name}</bdi>
}

export function CalendarView({ book, invite, onCreate, onCompose, onInvite, onImport, onGive, onKeepsake, onOwn, onDay, currentDay }: {
  book?: Calendar
  invite?: Invite
  onCreate: () => void
  onCompose: () => void
  onInvite: () => void
  onImport: () => void
  onGive: () => void
  onKeepsake: () => void
  /** Present when the invitation was sent from this browser. */
  onOwn?: () => void
  onDay: (day: number) => void
  currentDay: string
}) {
  const calendar = book || invite
  const demo = !calendar
  const start = calendar?.start || festival
  const theme: Theme = calendar?.theme || 'plum'
  const pattern = themes[theme].pattern
  const [seen, setSeen] = useState<number[]>([])
  const count = book?.entries.length ?? invite?.taken.length ?? 0
  const isFull = count === 15
  const draft = !!book?.maker
  const openedCount = book?.entries.filter(e => e.opened).length ?? 0
  return <main>
    <section className={'hero' + (calendar ? ' personal' : '')}>
      <img className="fold" src={fan} width="800" height="800" alt="" />
      <Ornament>{start === festival ? '2027   /   丁未羊年' : '十五日  ·  祝福相伴'}</Ornament>
      <h1><span>新春</span>祝福历</h1>
      {demo && <>
        <p className="subtitle">从初一到元宵，每天拆开一封祝福。</p>
        <div className="actions">
          <button className="primary" onClick={onCompose}><PenLine />写张贺卡</button>
          <button className="secondary" onClick={onCreate}><Plus />创建祝福历</button>
        </div>
      </>}
      {book && draft && <>
        <p className="subtitle">送给 <Name name={book.recipient} /> 的祝福历，已写好 {count} / 15 封</p>
        <div className="actions">
          {count > 0 && <button className="primary" onClick={onGive}><Gift />送出祝福历</button>}
          {!isFull && <button className="secondary" onClick={onInvite}><Share2 />邀请亲友一起写</button>}
        </div>
        {!isFull && <button className="text-link" onClick={onImport}>导入亲友的回信</button>}
      </>}
      {book && !draft && <>
        <p className="subtitle"><Name name={book.recipient} />，你已收到 {count} / 15 份祝福</p>
        <div className="actions">
          {!isFull && <button className="primary" onClick={onInvite}><Share2 />邀请亲友</button>}
          {!isFull && <button className="secondary" onClick={onImport}><MailPlus />导入回信</button>}
          {isFull && <button className="secondary" onClick={onCompose}><PenLine />写张贺卡</button>}
        </div>
      </>}
      {invite && <>
        <p className="subtitle">{invite.maker
          ? <><Name name={invite.maker} /> 邀你一起给 <Name name={invite.recipient} /> 写新春祝福</>
          : <><Name name={invite.recipient} /> 邀你送一份新春祝福</>}</p>
        <p className="instructions">{isFull ? '这本祝福历已经收满啦' : '选一个日子写祝福，再把回信链接发给' + (invite.maker || '对方') + '。'}</p>
        {onOwn && <button className="text-link" onClick={onOwn}>这是你创建的祝福历，点这里打开</button>}
      </>}
    </section>
    {demo && <a className="little-entry" href="#little">
      <img src={noodles} alt="" width="92" height="82" />
      <span><strong>有件小事</strong><small>挑张图，写你们的故事</small></span>
      <span className="little-count">15 款<ChevronRight aria-hidden="true" /></span>
    </a>}
    <section className="calendar" aria-label={demo ? '祝福历示例' : '祝福历'}>
      <div className="calendar-heading">
        <h2>{demo ? '十五封新年信' : start === festival ? '新春十五日' : '祝福十五日'}</h2>
        <span className="date-range">{dateRange(start)}</span>
        {demo && <span className="hint"><Pointer />点一封试拆</span>}
        {draft && <span className="hint"><Pointer />点红包写祝福</span>}
        {book && !draft && <span className="hint"><MailOpen />已拆 {openedCount} / 15</span>}
        {invite && <span className="hint">可选 {15 - count} / 15</span>}
      </div>
      <div className="grid">
        {Array.from({ length: 15 }, (_, index) => {
          const day = index + 1
          const d = dayDate(start, day)
          const shortDate = d.slice(5).replace('-', '.')
          const label = dayLabel(start, day)
          const entry = book?.entries.find(e => e.day === day)
          const opened = entry?.opened || (demo && seen.includes(day))
          const taken = invite?.taken.includes(day)
          const empty = book && !entry
          const written = draft && entry
          const locked = entry && !written && !opened && d > currentDay
          const status = taken ? '已有人选' : written ? '已写好' : empty ? (draft ? '写祝福' : '待收福')
            : opened ? '已拆开' : locked ? '待开启' : invite ? '写祝福' : '拆红包'
          return <button type="button" key={day}
            aria-label={[label, demo ? shortDate : d, status, entry?.sender].filter(Boolean).join(' ')}
            className={'packet' + (opened ? ' opened' : '') + (empty ? ' empty' : '')}
            aria-description={demo ? d : undefined}
            disabled={taken}
            onClick={() => {
              if (demo && !opened) setSeen([...seen, day])
              onDay(day)
            }}>
            <PacketArt motif={pattern[index % pattern.length]}>
              <span className="day-label">{label}</span>
              <span className="day-date">{shortDate}</span>
              {(opened || locked || taken || empty || written) && <span className="status">
                {locked ? <LockKeyhole /> : opened ? <MailOpen /> : empty ? <Plus /> : written ? <Check /> : '已选'}
              </span>}
            </PacketArt>
            {book && <span className="sender">{entry ? entry.sender : draft ? '写祝福' : '邀请亲友'}{empty && <ChevronRight size={12} />}</span>}
          </button>
        })}
      </div>
      {invite && <p className="note">可选日期以这次邀请为准。若选了同一天，收信时会自动分到下一个空位。</p>}
      {draft && <p className="note">草稿保存在当前浏览器中 · 送出后，对方从 {start} 起每天拆开一封</p>}
      {book && !draft && <>
        {openedCount > 0 && <div className="actions"><button className="secondary" onClick={onKeepsake}><ImageIcon />生成新春纪念图</button></div>}
        <p className="note">按北京时间开启 · 祝福历保存在当前浏览器中</p>
      </>}
    </section>
  </main>
}
