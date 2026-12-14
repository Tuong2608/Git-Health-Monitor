import { useEffect, useMemo, useRef, useState } from 'react'
import { useRemote } from './analysis'
import { useJavaLines } from './javaLines'
import { Failure } from './Panels'
import './CodeViewer.css'

export type LineRange = { start: number; end: number }
type Source = { headSha: string; path: string; lineCount: number; content: string }
export type SourceLocation = {
  root: string
  sha: string
  path: string
  url: string
}

type Props = SourceLocation & (
  | { inspect: true; range: LineRange; select?: never; review?: never }
  | { inspect?: false; range?: LineRange; select: (value?: LineRange) => void; review: () => void }
)

const PAGE = 100

export function CodeViewer(props: Props) {
  const [refresh, setRefresh] = useState(0)
  const { data, error } = useRemote<Source>(props.root + '/source', refresh)
  const external = props.url + '/blob/' + props.sha + '/' + props.path.split('/').map(encodeURIComponent).join('/')
  if (error || (data && (data.headSha !== props.sha || data.path !== props.path))) {
    return (
      <div>
        <Failure message={error ?? 'Mã nguồn trả về không khớp với file tại snapshot.'} />
        <div className="toolbar">
          <button className="secondary" onClick={() => setRefresh(x => x + 1)}>Tải lại mã</button>
          <a href={external} target="_blank" rel="noreferrer">Xem commit này trên GitHub ↗</a>
        </div>
      </div>
    )
  }
  if (!data) return <p role="status">Đang đọc mã nguồn tại {props.sha.slice(0, 8)}…</p>
  if (!data.lineCount) return <p className="empty">File này trống.</p>
  return <Reader {...props} source={data} />
}

function Reader({ source, range, select, review, inspect }: Props & { source: Source }) {
  const lines = useMemo(() => source.content.split('\n'), [source.content])
  const [target, setTarget] = useState(Math.min(range?.start ?? 1, lines.length))
  const [jump, setJump] = useState('')
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [matches, setMatches] = useState<number[]>()
  const [hit, setHit] = useState(0)
  const [anchor, setAnchor] = useState<number>()
  const [wrap, setWrap] = useState(true)
  const [expanded, setExpanded] = useState(false)
  const [message, setMessage] = useState('')
  const expandButton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const first = Math.floor((target - 1) / PAGE) * PAGE
  const last = Math.min(first + PAGE, lines.length)
  const colored = useJavaLines(lines, first, last)
  const digits = Math.max(3, String(last).length)
  const count = range ? range.end - range.start + 1 : 0
  const bytes = range ? new TextEncoder().encode(lines.slice(range.start - 1, range.end).join('\n')).length : 0
  const valid = !!range && range.end <= lines.length && count <= 200 && bytes <= 8192

  function scrollLine(n: number) {
    const list = scroller.current
    const row = list?.querySelector<HTMLElement>(`[data-line="${n}"]`)
    if (row && list) list.scrollTop = Math.max(0, row.offsetTop - list.clientHeight / 4)
  }

  useEffect(() => { scrollLine(target) }, [target])
  useEffect(() => {
    if (!expanded || !panel.current) return
    const siblings: HTMLElement[] = []
    let current: HTMLElement = panel.current
    while (current.parentElement && current !== document.body) {
      for (const sibling of current.parentElement.children) {
        if (sibling !== current && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true
          siblings.push(sibling)
        }
      }
      current = current.parentElement
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setExpanded(false)
        expandButton.current?.focus({ preventScroll: true })
      }
    }
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      siblings.forEach(el => { el.inert = false })
      document.body.style.overflow = previous
    }
  }, [expanded])

  function go(n: number) {
    if (n === target) scrollLine(n)
    else setTarget(n)
    setJump('')
  }

  function find(step: number) {
    const needle = query.trim().toLowerCase()
    if (!needle) return
    let results = matches
    if (!results) {
      results = []
      for (let i = 0; i < lines.length; i++) {
        if (lines[i].toLowerCase().includes(needle)) results.push(i + 1)
      }
      setMatches(results)
    }
    if (!results.length) return
    const index = matches ? (hit + step + results.length) % results.length : step > 0 ? 0 : results.length - 1
    setHit(index)
    go(results[index])
  }

  function choose(n: number, shift: boolean) {
    if (!select) return
    const origin = anchor ?? (shift ? range?.start : undefined)
    setMessage('')
    if (origin == null) {
      select({ start: n, end: n })
      setAnchor(n)
      return
    }
    if (Math.abs(origin - n) >= 200) {
      setMessage('Tối đa 200 dòng. Chọn điểm cuối gần hơn hoặc xóa để chọn lại.')
      return
    }
    select({ start: Math.min(n, origin), end: Math.max(n, origin) })
    setAnchor(undefined)
  }

  return (
    <div className={`source-reader${expanded ? ' expanded' : ''}`} ref={panel}
      role={expanded ? 'dialog' : undefined} aria-modal={expanded || undefined}
      aria-label={expanded ? source.path : undefined}>
      {expanded && <strong className="expanded-title">{source.path.split('/').at(-1)}</strong>}
      <div className="reader-title">
        <strong>{lines.length} dòng · <code>{source.headSha.slice(0, 8)}</code></strong>
        <div>
          <button className="text-button" aria-expanded={searching} onClick={() => {
            setSearching(!searching)
            setMatches(undefined)
          }}>{searching ? 'Đóng tìm' : 'Tìm mã'}</button>
          <button className="text-button" aria-pressed={wrap} onClick={() => setWrap(!wrap)}>
            {wrap ? 'Không ngắt dòng' : 'Ngắt dòng'}
          </button>
          {!inspect && <button ref={expandButton} className="text-button" aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Thu nhỏ' : 'Mở rộng'}
          </button>}
        </div>
      </div>
      {searching ? (
        <form className="code-search" onSubmit={e => { e.preventDefault(); find(1) }}>
          <input aria-label="Tìm trong toàn bộ file" placeholder="Từ khóa hoặc tên hàm" value={query}
            autoFocus type="search" autoCapitalize="off" autoComplete="off" spellCheck={false}
            onChange={e => { setQuery(e.target.value); setMatches(undefined) }} />
          <button className="secondary" type="button" aria-label="Kết quả trước"
            disabled={!query.trim()} onClick={() => find(-1)}>↑</button>
          <button className="secondary" aria-label="Kết quả tiếp theo" disabled={!query.trim()}>↓</button>
        </form>
      ) : <div className="reader-tools">
        {lines.length > PAGE ? <div className="reader-pager">
          <button className="secondary" aria-label="Trang mã trước" disabled={!first}
            onClick={() => go(first - PAGE + 1)}>‹</button>
          <span>{first + 1}–{last}</span>
          <button className="secondary" aria-label="Trang mã sau" disabled={last === lines.length}
            onClick={() => go(last + 1)}>›</button>
        </div> : <span className="language-label"><span aria-hidden="true">{'{ }'}</span> Java</span>}
        <form onSubmit={e => { e.preventDefault(); go(Number(jump)) }}>
          <input aria-label="Đến số dòng" type="number" min={1} max={lines.length} required
            placeholder="Dòng" inputMode="numeric" value={jump} onChange={e => setJump(e.target.value)} />
          <button className="secondary" type="submit">Đến</button>
        </form>
      </div>}
      <p className="reader-hint" aria-live="polite">
        {matches && (matches.length ? `Kết quả ${hit + 1}/${matches.length} · dòng ${target}. ` : 'Không tìm thấy trong file. ')}
        {inspect ? `Dòng ${range.start} là dẫn chứng cho nhận xét này.` : anchor != null ? `Đã chọn dòng ${anchor}. Chạm dòng cuối hoặc review một dòng.`
          : searching ? 'Tìm mã không làm thay đổi vùng chọn.' : 'Chạm dòng đầu và dòng cuối. Có thể chọn ngược hoặc qua trang.'}
      </p>
      <div ref={scroller} className={`source-lines${wrap ? '' : ' nowrap'}`}
        style={{ '--digits': digits } as React.CSSProperties}
        role="region" aria-label="Nội dung mã nguồn" tabIndex={0}>
        {colored.map((pieces, i) => {
          const n = first + i + 1
          const selected = range && range.start <= n && n <= range.end
          const body = <>
            <span className="line-number">{n}</span>
            <code id={`code-line-${n}`}>{pieces}</code>
          </>
          const className = `source-line${n === target ? ' target' : ''}${n === matches?.[hit] ? ' found' : ''}`
          if (inspect) return (
            <div key={n} data-line={n} className={className} data-reference={!!selected}>{body}</div>
          )
          return (
            <button type="button" key={n} data-line={n} aria-label={`Dòng ${n}`}
              aria-describedby={`code-line-${n}`} aria-pressed={!!selected}
              className={className}
              onClick={e => choose(n, e.shiftKey)}>
              {body}
            </button>
          )
        })}
      </div>
      {!inspect && <>
        <div className="selection-bar">
          <div role="status">
            <strong>{range ? (count === 1 ? `Dòng ${range.start}` : `Dòng ${range.start}–${range.end}`) : 'Chưa chọn dòng'}</strong>
            <small>{range ? `${count}/200 dòng · ${bytes}/8192 byte` : 'Tối đa 200 dòng và 8 KB'}</small>
          </div>
          {range && <button className="text-button" onClick={() => {
            setMessage(''); setAnchor(undefined); select()
          }}>Xóa</button>}
          <button disabled={!valid || !!message} onClick={review}>AI Review →</button>
        </div>
        {range && range.end > lines.length && <p role="alert" className="invalid">Vùng đã chọn vượt quá số dòng của file. Vui lòng chọn lại.</p>}
        {(message || bytes > 8192) && <p className="invalid" role="alert">{message || 'Đoạn mã vượt 8 KB. Hãy chọn ít dòng hơn.'}</p>}
        <p className="muted">Chỉ gửi mã đến AI sau khi bạn xem trước và đồng ý.</p>
      </>}
    </div>
  )
}
