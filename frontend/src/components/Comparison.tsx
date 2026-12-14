import { basename, date, incomplete, num } from './analysis'
import type { Row, Snapshot } from './analysis'
import { Paged, WrapName } from './Panels'

type Props = {
  root: string
  snapshots: Snapshot[]
  current: number
  pair?: [number, number]
  page: number
  onChange: (pair: [number, number], page?: number) => void
  open: (snapshot: number, file?: number) => void
}

const states: Record<string, string> = {
  ADDED: 'File mới', REMOVED: 'Đã xóa', CHANGED: 'Thay đổi',
  UNCHANGED: 'Giữ nguyên', UNAVAILABLE: 'Thiếu chỉ số',
}

// API times are UTC instants. Preserve PostgreSQL microseconds when snapshots share a millisecond.
function micros(value: string) {
  const fraction = value?.match(/\.(\d+)/)?.[1] ?? ''
  return Date.parse(value) * 1000 + Number(fraction.padEnd(6, '0').slice(3, 6))
}

function order(a: Snapshot, b: Snapshot) {
  return micros(a.windowEnd) - micros(b.windowEnd) ||
    micros(a.createdAt) - micros(b.createdAt) || a.id - b.id
}

function blocked(a: Snapshot, b: Snapshot) {
  if (a.id === b.id) return 'Bạn đang chọn cùng một mốc. Hãy chọn hai snapshot khác nhau.'
  if (order(a, b) >= 0) return 'Mốc gốc phải cũ hơn mốc mới. Hãy đổi chiều.'
  if (incomplete(a) || incomplete(b)) {
    const ids = [a, b].filter(incomplete).map(s => `#${s.id}`).join(', ')
    return `Snapshot ${ids} thiếu dữ liệu. Hãy mở mốc này để xem độ phủ, hoặc chọn mốc khác.`
  }
  const length = (s: Snapshot) => micros(s.windowEnd) - micros(s.windowStart)
  if (a.configHash !== b.configHash || a.configVersion !== b.configVersion || length(a) !== length(b))
    return 'Hai snapshot khác cấu hình hoặc độ dài cửa sổ quan sát. Hãy chọn cặp tương thích.'
}

function signed(n: unknown) {
  return typeof n !== 'number' ? '—' : (n > 0 ? '+' : '') + num(n)
}

export function Comparison({ root, snapshots, current, pair, page, onChange, open }: Props) {
  const sorted = [...snapshots].sort((a, b) => order(b, a))
  const active = sorted.find(s => s.id === current) ?? sorted[0]
  if (!active || sorted.length < 2) return (
    <div className="panel empty">Cần ít nhất hai snapshot của cùng kho. Hãy chạy thêm một lượt phân tích với cùng cửa sổ quan sát.</div>
  )
  const previous = sorted.find(s => !blocked(s, active))
  const newer = sorted.find(s => !blocked(active, s))
  const index = sorted.indexOf(active)
  // Keep the selected snapshot visible even when no matching snapshot exists.
  const [first, last] = previous ? [previous, active]
    : newer ? [active, newer]
    : sorted[index + 1] ? [sorted[index + 1], active]
    : [active, sorted[index - 1]]
  const from = sorted.find(s => s.id === pair?.[0]) ?? first
  const to = sorted.find(s => s.id === pair?.[1]) ?? last
  const reason = blocked(from, to)
  const valid = !blocked(first, last)
  const choices = sorted.map(s => (
    <option key={s.id} value={s.id}>#{s.id} · {date(s.windowEnd)}{incomplete(s) ? ' · Thiếu dữ liệu' : ''}</option>
  ))

  return (
    <section className="comparison panel" aria-label="So sánh snapshot">
      <h2>So sánh hai snapshot</h2>
      <p className="muted">Chọn hai mốc có cùng cấu hình, cùng độ dài quan sát và đủ dữ liệu.</p>
      <div className="compare-select">
        <label>Mốc gốc
          <select value={from.id} onChange={e => onChange([Number(e.target.value), to.id])}>{choices}</select>
        </label>
        <label>Mốc mới
          <select value={to.id} onChange={e => onChange([from.id, Number(e.target.value)])}>{choices}</select>
        </label>
        <button className="secondary" disabled={from.id === to.id}
          onClick={() => onChange([to.id, from.id])}>⇄ Đổi chiều</button>
      </div>
      {reason ? (
        <div className="compare-warning">
          <p role="alert">{reason}</p>
          <div className="toolbar">
            {valid && <button onClick={() => onChange([first.id, last.id])}>Dùng cặp #{first.id} và #{last.id}</button>}
            {[...new Set([from, to])].filter(incomplete).map(s =>
              <button className="secondary" key={s.id} onClick={() => open(s.id)}>Mở snapshot #{s.id}</button>)}
          </div>
        </div>
      ) : (
        <Paged key={`${from.id}-${to.id}`}
          currentPage={page} changePage={next => onChange([from.id, to.id], next)}
          path={`${root}/snapshot-comparison?fromSnapshotId=${from.id}&toSnapshotId=${to.id}`}
          title={`So sánh #${from.id} → #${to.id}`}
          render={(rows, overview) => {
            const changes = rows.map(row => {
              const metrics = row.metrics as Record<string, Row>
              const delta = metrics.hotspotScore?.absoluteDelta
              return { row, metrics, score: typeof delta === 'number' ? delta : null }
            })
            const up = changes.filter(c => c.score != null && c.score > 0).length
            const down = changes.filter(c => c.score != null && c.score < 0).length
            const missing = changes.filter(c => c.score == null).length
            return (
              <>
                {overview ? <Overview stats={overview} from={from.id} to={to.id} /> :
                  <p className="explain" role="status">Hotspot trên trang này · {up} tăng · {down} giảm · {changes.length - up - down - missing} giữ nguyên · {missing} chưa so được</p>}
                {overview && <h3>{changes.length ? 'File theo mức tăng Hotspot' : 'Hai mốc đều không có file Java'}</h3>}
                {changes.map(({ row, metrics, score }) => {
                  const path = String(row.afterPath ?? row.beforePath)
                  const point = metrics.hotspotScore
                  const target = row.afterPath ? to.id : from.id
                  return (
                    <details className="change" key={String(row.fileId)}>
                      <summary>
                        <span className="change-title"><WrapName value={basename(path)} /><small>{states[String(row.state)]}
                          {row.beforeRank != null && row.afterRank != null &&
                            ` · Hạng #${row.beforeRank} → #${row.afterRank}`}
                        </small></span>
                        <span>{point?.before == null ? '—' : num(point.before)} → {point?.after == null ? '—' : num(point.after)}</span>
                        <b className={score && score > 0 ? 'increased' : ''}>{signed(score)}</b>
                      </summary>
                      <p className="muted">{row.beforePath && row.afterPath && row.beforePath !== row.afterPath
                        ? `${row.beforePath} → ${path}` : path}</p>
                      <MetricComparison metrics={metrics} />
                      <button className="secondary" onClick={() => open(target, Number(row.fileId))}>Mở file tại #{target}</button>
                    </details>
                  )
                })}
              </>
            )
          }} />
      )}
    </section>
  )
}

const indicators = [
  ['files', 'File Java'],
  ['scored', 'File có điểm'],
  ['high', 'Hotspot ≥ 0,7'],
  ['maxCcn', 'Max CCN'],
  ['churn', 'Tổng churn'],
] as const

function Overview({ stats, from, to }: { stats: Row; from: number; to: number }) {
  return (
    <section className="compare-overview" aria-label="Tổng quan toàn kho">
      <p role="status">Hotspot toàn kho · {num(stats.increased)} tăng · {num(stats.decreased)} giảm · {num(stats.stable)} giữ nguyên · {num(stats.missing)} chưa so được</p>
      <table>
        <thead><tr><th>Chỉ số</th><th>#{from}</th><th>#{to}</th><th>Chênh lệch</th></tr></thead>
        <tbody>
          {indicators.map(([key, label]) => {
            const before = stats[key + 'Before']
            const after = stats[key + 'After']
            const delta = typeof before === 'number' && typeof after === 'number' ? after - before : null
            return (
              <tr key={key}>
                <th scope="row">{label}</th>
                <td>{before == null ? '—' : num(before)}</td>
                <td>{after == null ? '—' : num(after)}</td>
                <td>{signed(delta)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="muted">Có {num(stats.added)} file mới và {num(stats.removed)} file đã xóa. Các file này và file thiếu điểm được tính vào nhóm chưa so được. Dấu — chỉ số liệu còn thiếu.</p>
    </section>
  )
}

function MetricComparison({ metrics }: { metrics: Record<string, Row> }) {
  const labels: Record<string, string> = {
    changeFrequency: 'Tần suất',
    churn: 'Churn',
    maxCcn: 'Max CCN',
    avgCcn: 'CCN trung bình',
    functionCount: 'Số hàm',
    nloc: 'Dòng mã',
    hotspotScore: 'Hotspot',
    hhi: 'HHI',
  }
  return (
    <dl className="delta-values">
      {Object.entries(metrics).map(([key, m]) =>
        <div key={key}>
          <dt>{labels[key] ?? key}</dt>
          <dd>{num(m.before)} → {num(m.after)}</dd>
          <dd>{signed(m.absoluteDelta)} {m.relativeDelta != null
            ? `(${signed(Number(m.relativeDelta) * 100)}%)`
            : m.reason === 'BASE_ZERO' ? '· Mốc gốc bằng 0' : '· Thiếu số đo'}</dd>
        </div>
      )}
    </dl>
  )
}
