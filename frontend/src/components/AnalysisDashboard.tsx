import { useEffect, useState } from 'react'
import { request, send } from '../api'
import type { TrackedRepository } from '../api'
import type { Navigate, Route } from '../navigation'
import { date, incomplete, statusTone, text, useRemote } from './analysis'
import type { Capabilities, Page, Snapshot } from './analysis'
import { Failure, Json, Paged } from './Panels'
import { Monitoring } from './Monitoring'
import { Comparison } from './Comparison'
import { FileWorkspace } from './FileWorkspace'
import { IconAlert, IconBell, IconClock, IconFlame, IconPlay, IconRefresh } from './Icons'

const tabs = [
  ['snapshot', 'Điểm nóng', <IconFlame size={15} />],
  ['comparison', 'So sánh', <span aria-hidden="true">⇄</span>],
  ['monitoring', 'Cảnh báo', <IconBell size={15} />],
  ['jobs', 'Lịch sử', <IconClock size={15} />],
] as const

type Props = { repository: TrackedRepository; route: Route; navigate: Navigate }

export function AnalysisDashboard({ repository, route, navigate }: Props) {
  const root = `/api/repositories/${repository.id}`
  const tab = route.tab ?? 'snapshot'
  const [refresh, setRefresh] = useState(0)
  const [days, setDays] = useState(180)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const caps = useRemote<Capabilities>('/api/analysis-capabilities', refresh)
  const first = useRemote<Page<Snapshot>>(`${root}/snapshots?page=0&size=100`, refresh, 10000)
  const [older, setOlder] = useState<Snapshot[]>([])
  const [next, setNext] = useState<number | null>(1)
  const items = first.data?.items ?? []
  const all = [...items, ...older.filter(s => !items.some(i => i.id === s.id))]
  const id = route.snapshot ?? all[0]?.id
  const current = useRemote<Snapshot>(id ? `/api/snapshots/${id}` : null, refresh)
  const snapshot = current.data
  const options = snapshot && !all.some(s => s.id === snapshot.id) ? [snapshot, ...all] : all
  const canRun = !busy && caps.data?.canAnalyze && Number.isInteger(days) && days >= 1 && days <= 365

  useEffect(() => {
    window.scrollTo(0, 0)
    document.getElementById('repo-title')?.focus({ preventScroll: true })
  }, [repository.id, tab])

  const open = (snapshot: number, file?: number) =>
    navigate({ repo: repository, snapshot, file })

  async function loadOlder() {
    if (!next) return
    setBusy(true)
    setError('')
    try {
      const page = await request<Page<Snapshot>>(`${root}/snapshots?page=${next}&size=100`)
      setOlder(list => [...list, ...page.items.filter(s => !list.some(i => i.id === s.id))])
      setNext(page.hasNext ? next + 1 : null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không tải được các mốc cũ.')
    } finally {
      setBusy(false)
    }
  }

  async function mutate(path: string, method: string, body: unknown) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const response = await send<{ jobId?: number }>(path, method, body)
      setRefresh(x => x + 1)
      if (response.jobId) {
        setNotice(`Đã xếp hàng phân tích #${response.jobId}. Lịch sử sẽ tự cập nhật.`)
        navigate({ ...route, tab: 'jobs' }, tab === 'jobs')
      } else setNotice('Đã cập nhật giám sát và cảnh báo.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Thao tác thất bại.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="dashboard" aria-label="Bảng phân tích repository">
      <div className="section-head repo-header">
        <div>
          <h1 id="repo-title" tabIndex={-1}>
            <a href={repository.url} title="Mở trên GitHub" target="_blank" rel="noreferrer">
              {repository.owner} / {repository.name} <span aria-hidden="true">↗</span>
            </a>
          </h1>
        </div>
        <div className="command-bar">
          <label>Quan sát (ngày)
            <input aria-label="Cửa sổ quan sát (ngày)" type="number" min="1" max="365"
              value={days || ''} onChange={e => setDays(Number(e.target.value))} />
          </label>
          <button disabled={!canRun} aria-label="Phân tích repository"
            onClick={() => void mutate(`${root}/analyses`, 'POST', { observationDays: days })}>
            <IconPlay size={13} /> Phân tích
          </button>
          <button className="secondary" aria-label="Tải lại dữ liệu" title="Tải lại dữ liệu"
            onClick={() => setRefresh(x => x + 1)}><IconRefresh /></button>
        </div>
      </div>
      {caps.data && !caps.data.canAnalyze && <p className="muted">Máy chủ chưa bật phân tích. Bạn vẫn có thể xem các snapshot đã lưu.</p>}
      {(!Number.isInteger(days) || days < 1 || days > 365) && <p role="alert">Chọn số ngày từ 1 đến 365.</p>}
      <nav className="primary-nav" aria-label="Chức năng phân tích">
        {tabs.map(([key, title, icon]) =>
          <button key={key} aria-pressed={tab === key}
            aria-label={key === 'jobs' ? 'Lịch sử phân tích' : key === 'monitoring' ? 'Giám sát & cảnh báo' : title}
            onClick={() => {
              setNotice('')
              setError('')
              if (tab !== key) navigate({ ...route, snapshot: id, tab: key, openAlertsOnly: undefined })
              else if (key === 'snapshot' && route.file) navigate({ ...route, file: undefined, section: undefined })
            }}>
            {icon}{title}
          </button>
        )}
      </nav>
      <Failure message={error || caps.error || first.error} />
      {notice && <p role="status" className="notice">{notice}</p>}

      {tab === 'jobs' && (
        <div className="panel">
          <Paged path={`${root}/jobs`} title="Lịch sử phân tích" refresh={refresh} poll={3000}
            render={rows => rows.map(r => (
              <div className="job-row section-head" key={text(r.id)}>
                <div><b>#{text(r.id)}</b> · {date(r.requestedAt)}
                  <div className="muted">{text(r.errorCode ?? r.outcome ?? r.phase ?? 'Đang chờ')}
                    {r.retryOf != null && ` · Chạy lại #${text(r.retryOf)}`}
                  </div>
                </div>
                <span className={`status-pill ${statusTone(r.status)}`}>{text(r.status)}</span>
                {r.status === 'FAILED' &&
                  <button disabled={busy || !caps.data?.canAnalyze}
                    onClick={() => void mutate(`/api/jobs/${r.id}/retry`, 'POST', {})}>Thử lại</button>}
                {r.snapshotId != null &&
                  <button onClick={() => open(Number(r.snapshotId))}>Xem snapshot #{text(r.snapshotId)}</button>}
              </div>
            ))} />
        </div>
      )}
      {tab === 'monitoring' && (
        <Monitoring root={root} openAlertsOnly={route.openAlertsOnly} refresh={refresh} mutate={mutate} busy={busy} open={open}
          writes={!!caps.data?.writesEnabled} canAnalyze={!!caps.data?.canAnalyze} />
      )}
      {(tab === 'snapshot' || tab === 'comparison') && (
        <>
          <Failure message={current.error} />
          {!first.data && !first.error && <p role="status">Đang tải các mốc phân tích…</p>}
          {first.data && !id && (
            <div className="panel">
              <h2>Chưa có snapshot</h2>
              <p>Chạy phân tích để tìm các file cần rà soát hoặc xem tiến độ trong Lịch sử.</p>
            </div>
          )}
          {id && tab === 'snapshot' && (
            <>
              <div className="snapshot-tool">
                <select aria-label="Snapshot đang xem" value={id} onChange={e => open(Number(e.target.value))}>
                  {!options.some(s => s.id === id) && <option value={id}>Snapshot #{id}</option>}
                  {options.map(s => <option key={s.id} value={s.id}>#{s.id} · {date(s.windowEnd)}</option>)}
                </select>
                {snapshot && <Quality snapshot={snapshot} />}
              </div>
              {snapshot && <FileWorkspace key={id} snapshot={snapshot} repository={repository}
                route={route} navigate={navigate} />}
            </>
          )}
          {id && tab === 'comparison' && first.data && (
            <Comparison root={root} snapshots={options} current={id} pair={route.compare}
              page={route.comparisonPage ?? 0}
              onChange={(compare, comparisonPage = 0) => navigate({ ...route, compare, comparisonPage }, true)} open={open} />
          )}
          {first.data?.hasNext && next && <button className="secondary older" disabled={busy}
            onClick={loadOlder}>Tải thêm snapshot cũ</button>}
        </>
      )}
    </section>
  )
}

function Quality({ snapshot: s }: { snapshot: Snapshot }) {
  const limited = incomplete(s)
  const summary = s.summary
  const count = summary?.hotspotPopulation
  const days = (Date.parse(s.windowEnd) - Date.parse(s.windowStart)) / 86400000
  return (
    <details className="quality">
      <summary>
        <span className={`status-pill ${limited ? 'warn' : 'ok'}`}>
          {limited && <IconAlert size={14} />}
          {limited ? 'Thiếu dữ liệu' : 'Đủ dữ liệu'}
        </span>
        <span>{Number.isInteger(days) && `${days} ngày · `}{s.commitCount} commit</span>
        <span className="head-sha">HEAD {s.headSha.slice(0, 8)}</span>
      </summary>
      <p>{date(s.windowStart)} → {date(s.windowEnd)} · {s.configVersion}</p>
      {count != null && <p>{count} trong {summary?.currentJavaFiles ?? '—'} file Java có điểm Hotspot.</p>}
      {limited && <p>Chưa đủ dữ liệu để so sánh toàn bộ hoặc kết luận không có cảnh báo.</p>}
      {s.truncated && <p>Quá trình thu thập dừng trước khi đọc hết dữ liệu.</p>}
      {summary?.qualityFlags?.includes('LINEAGE_AMBIGUOUS') &&
        <p>Chưa nối được lịch sử file qua các nhánh khi merge (LINEAGE_AMBIGUOUS). Số file Java hiện còn mơ hồ: {summary.ambiguousFiles ?? '—'}.</p>}
      {summary?.historyFlags?.includes('OUT_OF_SCOPE_LINEAGE_AMBIGUOUS') &&
        <p>Một số đường dẫn ngoài phạm vi Java có lịch sử chưa rõ. Các đường dẫn này được ghi nhận riêng khi đánh giá độ phủ.</p>}
      {summary?.qualityFlags?.includes('NO_FUNCTIONS') &&
        <p>File không có hàm (NO_FUNCTIONS) được loại khỏi tập tính điểm Hotspot.</p>}
      <p>Trạng thái xử lý cảnh báo: {s.evaluationStatus}. {s.evaluationNotes?.length ? 'Một số quy tắc thiếu dữ liệu hoặc mốc gốc.' : ''}</p>
      <details><summary>Thông tin kỹ thuật</summary><Json value={summary} /><Json value={s.evaluationNotes} /></details>
    </details>
  )
}
