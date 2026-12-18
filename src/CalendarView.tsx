import { useState } from 'react'
import { CalendarDays, ChevronRight, Pointer, LockKeyhole, MailOpen, MailPlus, PenLine, Plus, Share2 } from 'lucide-react'
import { dayDate, type Calendar, type Invite, type Theme } from './data'
import { dateRange, dayLabel, festival, themes } from './festival'

export function Ornament({ children }: { children: React.ReactNode }) {
  const cloud = <svg width="58" height="20" viewBox="0 0 58 20" fill="none" stroke="currentColor" aria-hidden="true">
    <path d="M0 13h33c5 0 6-6 2-7-2-1-5 1-4 3 0 2 2 2 3 1M12 16h29c5 0 8-4 6-8-1-3-5-5-8-3a7 7 0 0 0-13 2c-4-2-9-1-10 3h11M46 15h12m-5-3h-3" />
  </svg>
  return <div className="ornament">{cloud}{children}{cloud}</div>
}

export function PacketArt({ motif, children }: { motif: number, children?: React.ReactNode }) {
  return <span className={'packet-art motif-' + motif}>{children}</span>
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

export function CalendarView({ book, invite, onCreate, onCompose, onInvite, onImport, onDay, currentDay }: {
  book?: Calendar
  invite?: Invite
  onCreate: () => void
  onCompose: () => void
  onInvite: () => void
  onImport: () => void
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
  return <main>
    <section className={'hero' + (calendar ? ' personal' : '')}>
      <Ornament>{start === festival ? '2027  ·  丁未羊年' : '十五日  ·  祝福相伴'}</Ornament>
      <h1>新春祝福历<span className="stamp" aria-hidden="true">纳福</span></h1>
      {demo && <>
        <p className="subtitle">从初一到元宵，每天拆开一份亲友的祝福</p>
        <div className="actions">
          <button className="primary" onClick={onCreate}><Plus />创建祝福历</button>
          <button className="secondary" onClick={onCompose}><PenLine />写张贺卡</button>
        </div>
      </>}
      {book && <>
        <p className="subtitle"><Name name={book.recipient} />，你已收到 {count} / 15 份祝福</p>
        <div className="actions">
          {!isFull && <button className="primary" onClick={onInvite}><Share2 />邀请亲友</button>}
          {!isFull && <button className="secondary" onClick={onImport}><MailPlus />导入回信</button>}
          {isFull && <button className="secondary" onClick={onCompose}><PenLine />写张贺卡</button>}
        </div>
      </>}
      {invite && <>
        <p className="subtitle"><Name name={invite.recipient} /> 邀你送一份新春祝福</p>
        <p className="instructions">{isFull ? '这本祝福历已经收满啦' : '选一个日子写祝福，再把回信链接发给对方。'}</p>
      </>}
    </section>
    <section className="calendar" aria-label={demo ? '祝福历示例' : '祝福历'}>
      <div className="calendar-heading">
        <h2><CalendarDays />{start === festival ? '新春十五日' : '祝福十五日'}</h2>
        <span className="date-range">{dateRange(start)}</span>
        {demo && <span className="hint"><Pointer />点击红包试拆</span>}
        {book && <span className="hint"><MailOpen />已拆 {book.entries.filter(e => e.opened).length} / 15</span>}
        {invite && <span className="hint">可选 {15 - count} / 15</span>}
      </div>
      <div className="grid">
        {Array.from({ length: 15 }, (_, index) => {
          const day = index + 1
          const d = dayDate(start, day)
          const label = dayLabel(start, day)
          const entry = book?.entries.find(e => e.day === day)
          const opened = entry?.opened || (demo && seen.includes(day))
          const taken = invite?.taken.includes(day)
          const empty = book && !entry
          const locked = entry && !opened && d > currentDay
          const status = taken ? '已有人选' : empty ? '待收福' : opened ? '已拆开' : locked ? '待开启' : invite ? '写祝福' : '拆红包'
          return <button type="button" key={day}
            aria-label={[label, d, status, entry?.sender].filter(Boolean).join(' ')}
            className={'packet' + (opened ? ' opened' : '') + (empty ? ' empty' : '')}
            disabled={taken}
            onClick={() => {
              if (demo && !opened) setSeen([...seen, day])
              onDay(day)
            }}>
            <PacketArt motif={pattern[index % pattern.length]}>
              <span className="day-label">{label}</span>
              <span className="day-date">{d.slice(5).replace('-', '.')}</span>
              {(opened || locked || taken || empty) && <span className="status">
                {locked ? <LockKeyhole /> : opened ? <MailOpen /> : empty ? <Plus /> : '已选'}
              </span>}
            </PacketArt>
            {book && <span className="sender">{entry ? entry.sender : '邀请亲友'}{empty && <ChevronRight size={12} />}</span>}
          </button>
        })}
      </div>
      {invite && <p className="note">可选日期以这次邀请为准。若选了同一天，收信时会自动分到下一个空位。</p>}
      {book && <p className="note">按北京时间开启 · 祝福历保存在当前浏览器中</p>}
    </section>
  </main>
}
