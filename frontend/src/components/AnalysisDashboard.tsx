import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { request, send } from '../api'
import type { TrackedRepository } from '../api'
import {
  IconAlert,
  IconBell,
  IconClock,
  IconFileCode,
  IconFlame,
  IconLink,
  IconPlay,
  IconRefresh,
  IconShield,
  IconSpark,
} from './Icons'

type Row = Record<string, unknown>
type Page = { items: Row[]; page: number; hasNext: boolean }
type Capabilities = { canAnalyze: boolean; writesEnabled: boolean }

const text = (value: unknown) => (value == null ? 'Chưa đo được' : String(value))
const num = (value: unknown) =>
  typeof value === 'number'
    ? value.toLocaleString('vi-VN', { maximumFractionDigits: 4 })
    : 'Chưa đo được'
const date = (value: unknown) =>
  typeof value === 'string' ? new Date(value).toLocaleString('vi-VN') : '—'

function riskLevel(score: unknown): 'high' | 'medium' | 'low' | 'unknown' {
  if (typeof score !== 'number') return 'unknown'
  if (score >= 0.7) return 'high'
  if (score >= 0.4) return 'medium'
  return 'low'
}

function statusTone(status: unknown): 'ok' | 'warn' | 'danger' | 'neutral' {
  const s = String(status ?? '').toUpperCase()
  if (s === 'SUCCEEDED' || s === 'COMPLETE' || s === 'CLOSED') return 'ok'
  if (s === 'RUNNING' || s === 'QUEUED' || s === 'ACKNOWLEDGED') return 'warn'
  if (s === 'FAILED' || s === 'OPEN') return 'danger'
  return 'neutral'
}

// Cancel on selection changes; an older request may never overwrite a new selection.
function useRemote<T>(path: string, refresh = 0, poll = 0) {
  const [state, setState] = useState<{ path: string; refresh: number; data?: T; error?: string }>({
    path: '',
    refresh: -1,
  })
  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const load = async () => {
      try {
        const data = await request<T>(path, { signal: controller.signal })
        if (!controller.signal.aborted) setState({ path, refresh, data })
      } catch (error) {
        if (!controller.signal.aborted) {
          setState({
            path,
            refresh,
            error: error instanceof Error ? error.message : 'Không tải được dữ liệu.',
          })
        }
      } finally {
        if (poll && !controller.signal.aborted) timer = setTimeout(load, poll)
      }
    }
    void load()
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [path, refresh, poll])
  return state.path === path && state.refresh === refresh
    ? state
    : { data: undefined, error: undefined }
}

function Failure({ message }: { message?: string }) {
  if (!message) return null
  return (
    <div className="error" role="alert">
      <div className="error-row">
        <IconAlert size={16} />
        <p>{message}</p>
      </div>
    </div>
  )
}

function Json({ value }: { value: unknown }) {
  return <pre className="evidence-json">{JSON.stringify(value, null, 2)}</pre>
}

function Paged({
  path,
  title,
  render,
  refresh = 0,
  poll = 0,
}: {
  path: string
  title: string
  render: (rows: Row[]) => ReactNode
  refresh?: number
  poll?: number
}) {
  const [page, setPage] = useState(0)
  const { data, error } = useRemote<Page>(
    `${path}${path.includes('?') ? '&' : '?'}page=${page}&size=20`,
    refresh,
    poll,
  )
  return (
    <section className="subsection" aria-label={title}>
      <h3>{title}</h3>
      <Failure message={error} />
      {!data && !error ? (
        <p role="status" className="empty">
          Đang tải…
        </p>
      ) : (
        data &&
        (data.items.length ? render(data.items) : <p className="empty">Chưa có dữ liệu phù hợp.</p>)
      )}
      <nav className="pagination" aria-label={`Trang ${title}`}>
        <button className="secondary" disabled={!data || page === 0} onClick={() => setPage(page - 1)}>
          Trước
        </button>
        <span>Trang {page + 1}</span>
        <button className="secondary" disabled={!data?.hasNext} onClick={() => setPage(page + 1)}>
          Sau
        </button>
      </nav>
    </section>
  )
}

export function AnalysisDashboard({ repository }: { repository: TrackedRepository }) {
  const root = `/api/repositories/${repository.id}`
  const [refresh, setRefresh] = useState(0)
  const [days, setDays] = useState(180)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [snapshot, setSnapshot] = useState<number | null>(null)
  const [baseline, setBaseline] = useState<number | null>(null)
  const [tab, setTab] = useState('snapshot')
  const caps = useRemote<Capabilities>('/api/analysis-capabilities', refresh)

  async function mutate(path: string, method: string, body: unknown) {
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await send(path, method, body)
      setRefresh((x) => x + 1)
      setNotice('Đã tiếp nhận yêu cầu. Xem trạng thái và kết quả bên dưới.')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Thao tác thất bại.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="dashboard panel" aria-label="Bảng phân tích repository">
      <div className="dashboard-top">
        <div className="dashboard-title-row">
          <div>
            <h2>
              {repository.owner}/{repository.name}
            </h2>
            <p className="muted">
              Hotspot giúp ưu tiên review, không khẳng định file có lỗi. Giá trị chưa đo được được
              giữ riêng với số 0.
            </p>
          </div>
          <div className="toolbar">
            <label>
              Cửa sổ quan sát (ngày)
              <input
                type="number"
                min="1"
                max="365"
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
              />
            </label>
            <button
              disabled={busy || !caps.data?.canAnalyze || days < 1 || days > 365 || !Number.isInteger(days)}
              onClick={() => void mutate(`${root}/analyses`, 'POST', { observationDays: days })}
            >
              <IconPlay size={13} />
              Phân tích repository
            </button>
            <button className="secondary" onClick={() => setRefresh((x) => x + 1)}>
              <IconRefresh size={14} />
              Tải lại dữ liệu
            </button>
          </div>
        </div>

        {caps.data && !caps.data.canAnalyze && (
          <p className="notice">
            <IconAlert size={15} />
            <span>Máy chủ chưa bật phân tích. Bạn vẫn có thể xem các snapshot đã lưu.</span>
          </p>
        )}
        <Failure message={error || caps.error} />
        {notice && (
          <p className="notice" role="status">
            <IconShield size={15} />
            <span>{notice}</span>
          </p>
        )}

        <nav className="tabs" aria-label="Chức năng phân tích">
          {(
            [
              ['snapshot', 'Snapshot & điểm nóng', <IconFlame key="f" size={14} />],
              ['monitoring', 'Giám sát & cảnh báo', <IconBell key="b" size={14} />],
              ['jobs', 'Lịch sử phân tích', <IconClock key="c" size={14} />],
            ] as const
          ).map(([id, label, icon]) => (
            <button
              key={id}
              className={tab === id ? '' : 'secondary'}
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
            >
              {icon}
              {label}
            </button>
          ))}
        </nav>
      </div>

      <div className="dashboard-body">
        {tab === 'jobs' && (
          <Paged
            path={`${root}/jobs`}
            title="Lịch sử job"
            refresh={refresh}
            poll={3000}
            render={(rows) => (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Job</th>
                      <th>Trạng thái</th>
                      <th>Kết quả / lỗi</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={text(r.id)}>
                        <td>
                          <strong>#{text(r.id)}</strong>
                          <small>{date(r.requestedAt)}</small>
                        </td>
                        <td>
                          <span className={`status-pill ${statusTone(r.status)}`}>
                            {text(r.status)}
                          </span>
                        </td>
                        <td>
                          <code>{text(r.errorCode ?? r.outcome ?? r.phase ?? 'Đang chờ')}</code>
                          {r.retryOf != null && <small>Chạy lại #{text(r.retryOf)}</small>}
                        </td>
                        <td>
                          {r.status === 'FAILED' && (
                            <button
                              disabled={busy || !caps.data?.canAnalyze}
                              onClick={() => void mutate(`/api/jobs/${r.id}/retry`, 'POST', {})}
                            >
                              Thử lại
                            </button>
                          )}
                          {r.snapshotId != null && (
                            <button
                              onClick={() => {
                                setSnapshot(Number(r.snapshotId))
                                setTab('snapshot')
                              }}
                            >
                              Xem snapshot #{text(r.snapshotId)}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          />
        )}

        {tab === 'monitoring' && (
          <Monitoring
            key={repository.id}
            root={root}
            refresh={refresh}
            mutate={mutate}
            busy={busy}
            writes={!!caps.data?.writesEnabled}
            canAnalyze={!!caps.data?.canAnalyze}
          />
        )}

        {tab === 'snapshot' && (
          <>
            <Paged
              path={`${root}/snapshots`}
              title="Snapshot đã lưu"
              refresh={refresh}
              poll={5000}
              render={(rows) => (
                <ul className="snapshot-list">
                  {rows.map((r) => (
                    <li
                      key={text(r.id)}
                      className={`snapshot-item${snapshot === r.id ? ' is-open' : ''}`}
                    >
                      <div className="snapshot-meta">
                        <strong>
                          #{text(r.id)} · {date(r.windowEnd)}
                        </strong>
                        <small>
                          {text(r.commitCount)} commit trong cửa sổ · HEAD{' '}
                          <code>{text(r.headSha).slice(0, 10)}</code>
                        </small>
                      </div>
                      <div className="snapshot-actions">
                        <button
                          className={snapshot === r.id ? '' : 'secondary'}
                          aria-pressed={snapshot === r.id}
                          onClick={() => setSnapshot(Number(r.id))}
                        >
                          Mở #{text(r.id)}
                        </button>
                        <button
                          className="secondary"
                          aria-pressed={baseline === r.id}
                          onClick={() => setBaseline(Number(r.id))}
                        >
                          Chọn mốc #{text(r.id)}
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            />

            {snapshot != null && <SnapshotView key={snapshot} id={snapshot} repo={repository.id} />}

            {snapshot != null && baseline != null && (
              <Paged
                key={`${baseline}-${snapshot}`}
                path={`${root}/snapshot-comparison?fromSnapshotId=${baseline}&toSnapshotId=${snapshot}`}
                title={`So sánh #${baseline} → #${snapshot}`}
                render={(rows) => (
                  <>
                    {rows.map((r) => (
                      <details key={text(r.fileId)}>
                        <summary>
                          <code>{text(r.afterPath ?? r.beforePath)}</code> · {text(r.state)}
                        </summary>
                        <p className="muted">
                          Chênh lệch tương đối là tỷ lệ; BASE_ZERO: mốc bằng 0 nên không tính tỷ lệ.
                          UNAVAILABLE: thiếu số đo, không thay bằng 0.
                        </p>
                        <MetricComparison metrics={r.metrics as Record<string, Row>} />
                      </details>
                    ))}
                  </>
                )}
              />
            )}
          </>
        )}
      </div>
    </section>
  )
}

function SnapshotView({ id, repo }: { id: number; repo: number }) {
  const { data, error } = useRemote<Row>(`/api/snapshots/${id}`)
  const [file, setFile] = useState<number | null>(null)

  return (
    <section className="snapshot-section" aria-label="Chi tiết snapshot">
      <h3>Snapshot #{id}</h3>
      <Failure message={error} />
      {data && (
        <>
          <div className="snapshot-meta-bar">
            <span className="meta-pill">
              Quan sát: {date(data.windowStart)} → {date(data.windowEnd)} · {text(data.configVersion)}
            </span>
            <span className="meta-pill mono">HEAD {text(data.headSha).slice(0, 12)}</span>
            <span className={`status-pill ${statusTone(data.evaluationStatus)}`}>
              Cảnh báo: {text(data.evaluationStatus)}
            </span>
          </div>
          {(data.truncated === true || (data.summary as Row)?.coverageComplete === false) && (
            <>
              <div className="error">
                <div className="error-row">
                  <IconAlert size={16} />
                  <p>
                    Dữ liệu chưa đầy đủ, không dùng để so sánh toàn bộ hoặc kết luận không có cảnh
                    báo.
                  </p>
                </div>
              </div>
              <p className="muted">
                Giải thích độ phủ: LINEAGE_AMBIGUOUS (file qua merge commit chưa rõ nhánh cha) làm
                coverageComplete = false và chặn cảnh báo/so sánh để tránh báo động giả;
                NO_FUNCTIONS (interface/package-info không có hàm) chỉ tách khỏi mẫu số phân vị
                Hotspot.
              </p>
            </>
          )}
          <details>
            <summary>Nguồn gốc và chất lượng dữ liệu</summary>
            <Json value={data.summary} />
            <Json value={data.evaluationNotes} />
          </details>
        </>
      )}

      <Paged
        path={`/api/snapshots/${id}/hotspots`}
        title="Điểm nóng"
        render={(rows) => (
          <>
            <p className="muted">
              Thứ tự mặc định xếp giảm dần theo Hotspot; 5 dòng đầu là Top 5 file ưu tiên rà soát
              (T2).
            </p>
            <div className="heatmap-legend" aria-hidden="true">
              <span className="legend-item">
                <span className="legend-swatch high" />
                Cao (≥ 0,70)
              </span>
              <span className="legend-item">
                <span className="legend-swatch medium" />
                Trung bình (0,40–0,69)
              </span>
              <span className="legend-item">
                <span className="legend-swatch low" />
                Thấp (&lt; 0,40)
              </span>
              <span className="legend-item">
                <span className="legend-swatch unknown" />
                Chưa đo được (NULL)
              </span>
            </div>
            <div className="heatmap" aria-label="Bản đồ điểm nóng của trang hiện tại">
              {rows.map((r, index) => {
                const level = riskLevel(r.hotspotScore)
                const pct =
                  typeof r.hotspotScore === 'number'
                    ? Math.max(4, Math.min(100, Math.round(r.hotspotScore * 100)))
                    : 0
                const isSelected = file === Number(r.fileId)
                return (
                  <button
                    key={text(r.fileId)}
                    className={`heat ${level}${isSelected ? ' is-selected' : ''}`}
                    onClick={() => setFile(Number(r.fileId))}
                  >
                    <span className="heat-path">{text(r.pathAtSnapshot)}</span>
                    <span className="heat-score-row">
                      <strong>{num(r.hotspotScore)}</strong>
                      <span className="heat-rank">#{index + 1}</span>
                    </span>
                    <span className="heat-bar-track" aria-hidden="true">
                      <span className="heat-bar-fill" style={{ width: `${pct}%` }} />
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>File</th>
                    <th>Hotspot</th>
                    <th>Tần suất</th>
                    <th>Churn</th>
                    <th>Max CCN</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => {
                    const level = riskLevel(r.hotspotScore)
                    const isSelected = file === Number(r.fileId)
                    return (
                      <tr
                        key={text(r.fileId)}
                        className={isSelected ? 'is-selected-row' : undefined}
                      >
                        <td>
                          <button
                            className="text-button"
                            onClick={() => setFile(Number(r.fileId))}
                          >
                            {text(r.pathAtSnapshot)}
                          </button>
                          {r.unavailableReason != null && (
                            <small>
                              <span className="reason-tag">{text(r.unavailableReason)}</span>
                            </small>
                          )}
                        </td>
                        <td>
                          <span className="score-cell">
                            <span className={`score-dot ${level}`} aria-hidden="true" />
                            <span>{num(r.hotspotScore)}</span>
                          </span>
                        </td>
                        <td>{num(r.changeFrequency)}</td>
                        <td>{num(r.churn)}</td>
                        <td>{num(r.maxCcn)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      />

      {file != null && <FileView key={file} snapshot={id} file={file} repo={repo} />}
    </section>
  )
}

function FileView({ snapshot, file, repo }: { snapshot: number; file: number; repo: number }) {
  const root = `/api/snapshots/${snapshot}/files/${file}`
  const { data, error } = useRemote<Row>(root)
  const [related, setRelated] = useState<number | null>(null)

  const metricHelp: Record<string, string> = {
    changeFrequency: 'Số non-merge commit chỉnh sửa file trong cửa sổ quan sát',
    churn: 'Tổng số dòng thêm + dòng xóa trong cửa sổ quan sát',
    maxCcn: 'Độ phức tạp vòng lặp McCabe lớn nhất của một hàm (Lizard 1.24.3)',
    hotspotScore: 'Trung bình nhân phân vị: sqrt(P_change × P_complexity) trong [0, 1]',
    hhi: 'Chỉ số tập trung đóng góp Herfindahl-Hirschman: sum(share_i^2) trong [0, 1]',
  }

  return (
    <section className="file-detail" aria-label="Chi tiết file">
      <div className="file-detail-head">
        <IconFileCode size={19} />
        <h3>{data ? text(data.pathAtSnapshot) : `File #${file}`}</h3>
      </div>
      <Failure message={error} />

      {data && (
        <>
          <dl className="metrics">
            {(
              [
                ['Tần suất', 'changeFrequency'],
                ['Churn', 'churn'],
                ['Max CCN', 'maxCcn'],
                ['Hotspot', 'hotspotScore'],
                ['HHI', 'hhi'],
              ] as const
            ).map(([label, key]) => (
              <div
                key={key}
                className={`metric-tile${key === 'hotspotScore' ? ' is-hotspot' : ''}`}
              >
                <dt title={metricHelp[key]}>{label}</dt>
                <dd>{num(data[key])}</dd>
              </div>
            ))}
          </dl>
          <p className="muted">
            HHI thể hiện mức tập trung đóng góp lịch sử, không đánh giá năng lực cá nhân.
          </p>
          <details className="metric-guide">
            <summary>Giải thích công thức chỉ số (Hotspot, Max CCN, HHI)</summary>
            <ul>
              <li>
                <strong>Hotspot = √(P_change × P_complexity):</strong> Kết hợp phân vị tần suất sửa
                và phân vị Max CCN trong cùng snapshot (0 đến 1).
              </li>
              <li>
                <strong>Max CCN:</strong> Độ phức tạp vòng lặp lớn nhất của một hàm trong file tại
                đúng commit HEAD của snapshot.
              </li>
              <li>
                <strong>HHI = Σ p_i²:</strong> Tổng bình phương tỷ trọng dòng thay đổi (churn) của
                từng tác giả; gần 1.0 là tập trung vào 1 người sửa chính.
              </li>
            </ul>
          </details>
          {data.evidenceAvailable === false && (
            <p className="muted">Chưa có bằng chứng commit cho file này.</p>
          )}
        </>
      )}

      <Paged
        path={`${root}/contributions`}
        title="Đóng góp theo thay đổi dòng"
        render={(rows) => (
          <ul className="bar-list">
            {rows.map((r) => {
              const pct =
                typeof r.share === 'number'
                  ? Math.max(2, Math.min(100, Math.round(r.share * 100)))
                  : 0
              return (
                <li key={text(r.contributorId)} className="bar-row">
                  <div className="bar-row-top">
                    <strong>{text(r.displayName)}</strong>
                    <span className="bar-row-meta">
                      thêm {num(r.additions)}, xóa {num(r.deletions)} ·{' '}
                      {r.share == null ? 'Chưa đo được tỷ lệ' : `${num(Number(r.share) * 100)}%`}
                    </span>
                  </div>
                  {typeof r.share === 'number' && (
                    <div className="proportion-track" aria-hidden="true">
                      <div className="proportion-fill" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      />

      <Paged
        path={`${root}/evidence`}
        title="Bằng chứng commit"
        render={(rows) => <Json value={rows.map((r) => r.evidence)} />}
      />

      <Paged
        path={`${root}/couplings`}
        title="File thường thay đổi cùng"
        render={(rows) => (
          <ul className="bar-list">
            {rows.map((r) => {
              const pct =
                typeof r.couplingDegree === 'number'
                  ? Math.max(4, Math.min(100, Math.round(r.couplingDegree * 100)))
                  : 0
              return (
                <li key={text(r.relatedFileId)} className="bar-row">
                  <div className="bar-row-top">
                    <span className="repo-link-row">
                      <IconLink size={13} />
                      <button
                        className="text-button"
                        onClick={() => setRelated(Number(r.relatedFileId))}
                      >
                        {text(r.relatedPath)}
                      </button>
                    </span>
                    <span className="bar-row-meta">
                      {num(r.sharedCommits)} commit chung / min({num(r.fileCommitCount)},{' '}
                      {num(r.relatedCommitCount)}) = {num(r.couplingDegree)}
                    </span>
                  </div>
                  <div className="proportion-track" aria-hidden="true">
                    <div className="proportion-fill coupling" style={{ width: `${pct}%` }} />
                  </div>
                  <small>Tương quan lịch sử, không chứng minh phụ thuộc mã nguồn.</small>
                </li>
              )
            })}
          </ul>
        )}
      />

      {related != null && (
        <Paged
          key={related}
          path={`${root}/couplings/${related}/evidence`}
          title="Bằng chứng cặp file"
          render={(rows) => <Json value={rows.map((r) => r.evidence)} />}
        />
      )}

      <Paged
        path={`/api/repositories/${repo}/files/${file}/trend`}
        title="Xu hướng file"
        render={(rows) => <Trend rows={rows} />}
      />

      <AiReview key={`${snapshot}-${file}`} root={root} />
    </section>
  )
}

function Trend({ rows }: { rows: Row[] }) {
  // Each contiguous compatible segment gets its own line; never connect across missing coverage/configuration.
  let segment = 0
  const groups: string[] = []
  const chart = rows.map((r, i) => {
    if (
      i &&
      (r.configHash !== rows[i - 1].configHash ||
        r.configVersion !== rows[i - 1].configVersion ||
        r.truncated ||
        rows[i - 1].truncated ||
        !r.coverageComplete ||
        !rows[i - 1].coverageComplete ||
        Date.parse(String(r.windowEnd)) - Date.parse(String(r.windowStart)) !==
          Date.parse(String(rows[i - 1].windowEnd)) - Date.parse(String(rows[i - 1].windowStart)))
    ) {
      segment++
    }
    const key = `series${segment}`
    if (!groups.includes(key)) groups.push(key)
    return { name: `#${r.snapshotId}`, [key]: r.hotspotScore }
  })

  return (
    <>
      <p className="muted">
        Hotspot 0–1 theo snapshot; đường ngắt khi cấu hình, cửa sổ hoặc độ đầy đủ không tương thích.
        Biểu đồ chỉ gồm trang đang xem.
      </p>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chart}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2eae6" vertical={false} />
            <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#5d736e' }} />
            <YAxis domain={[0, 1]} tick={{ fontSize: 12, fill: '#5d736e' }} width={40} />
            <Tooltip
              contentStyle={{
                borderRadius: 8,
                border: '1px solid #c2d0ca',
                fontSize: 12.5,
              }}
            />
            {groups.map((key) => (
              <Line
                key={key}
                dataKey={key}
                name="Hotspot"
                stroke="#0e6b5e"
                strokeWidth={2.25}
                dot={{ r: 4, fill: '#0e6b5e', stroke: '#ffffff', strokeWidth: 1.5 }}
                activeDot={{ r: 6 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Snapshot / cửa sổ</th>
              <th>File</th>
              <th>Hotspot</th>
              <th>Tần suất</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={text(r.snapshotId)}>
                <td>
                  <strong>#{text(r.snapshotId)}</strong>
                  <small>{date(r.windowEnd)}</small>
                </td>
                <td>
                  <code>{text(r.pathAtSnapshot)}</code>
                </td>
                <td>{num(r.hotspotScore)}</td>
                <td>{num(r.changeFrequency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}

function Monitoring({
  root,
  refresh,
  mutate,
  busy,
  writes,
  canAnalyze,
}: {
  root: string
  refresh: number
  mutate: (path: string, method: string, body: unknown) => Promise<void>
  busy: boolean
  writes: boolean
  canAnalyze: boolean
}) {
  const settings = useRemote<Row>(`${root}/monitoring`, refresh)
  const [interval, setInterval] = useState(1440)
  const [type, setType] = useState('HOTSPOT_INCREASE')
  const [threshold, setThreshold] = useState(0.2)
  const [filter, setFilter] = useState('ALL')

  return (
    <>
      <div className="monitoring-grid">
        <div className="sub-card">
          <h3>Lịch giám sát</h3>
          <Failure message={settings.error} />
          {settings.data && (
            <>
              <div className="snapshot-meta-bar">
                <span
                  className={`status-pill ${settings.data.monitoringEnabled ? 'ok' : 'neutral'}`}
                >
                  {settings.data.monitoringEnabled ? 'Đang bật' : 'Đang tắt'}
                </span>
                <span className="meta-pill">
                  Chu kỳ {text(settings.data.intervalMinutes)} phút
                </span>
                <span className="meta-pill">Lần kế tiếp {date(settings.data.nextScanAt)}</span>
              </div>
              <label>
                Chu kỳ mới (phút)
                <input
                  type="number"
                  min="60"
                  max="10080"
                  value={interval}
                  onChange={(e) => setInterval(Number(e.target.value))}
                />
              </label>
              <div className="toolbar">
                <button
                  disabled={
                    busy || !canAnalyze || interval < 60 || interval > 10080 || !Number.isInteger(interval)
                  }
                  onClick={() =>
                    void mutate(`${root}/monitoring`, 'PUT', {
                      enabled: true,
                      intervalMinutes: interval,
                      version: settings.data?.monitoringVersion,
                    })
                  }
                >
                  Lưu và bật lịch
                </button>
                <button
                  className="secondary"
                  disabled={busy || !writes || !settings.data.monitoringEnabled}
                  onClick={() =>
                    void mutate(`${root}/monitoring`, 'PUT', {
                      enabled: false,
                      intervalMinutes: settings.data?.intervalMinutes,
                      version: settings.data?.monitoringVersion,
                    })
                  }
                >
                  Tắt lịch
                </button>
              </div>
            </>
          )}
        </div>

        <div className="sub-card">
          <h3>Quy tắc cảnh báo</h3>
          <div className="toolbar">
            <label>
              Loại quy tắc
              <select
                value={type}
                onChange={(e) => {
                  setType(e.target.value)
                  setThreshold(e.target.value === 'STRONG_COUPLING' ? 0.5 : 0.2)
                }}
              >
                <option value="HOTSPOT_INCREASE">Hotspot tăng tuyệt đối</option>
                <option value="STRONG_COUPLING">Coupling mạnh (≥5 commit chung)</option>
              </select>
            </label>
            <label>
              Ngưỡng
              <input
                type="number"
                step="0.05"
                min={type === 'STRONG_COUPLING' ? 0.5 : 0}
                max="1"
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
              />
            </label>
            <button
              disabled={
                busy || !writes || threshold < (type === 'STRONG_COUPLING' ? 0.5 : 0) || threshold > 1
              }
              onClick={() =>
                void mutate(`${root}/alert-rules`, 'POST', {
                  type,
                  threshold,
                  minShared: 5,
                  enabled: true,
                })
              }
            >
              Thêm quy tắc
            </button>
          </div>
        </div>
      </div>

      <Paged
        path={`${root}/alert-rules`}
        title="Quy tắc đã lưu"
        refresh={refresh}
        render={(rows) => (
          <ul className="rule-list">
            {rows.map((r) => (
              <li key={text(r.id)}>
                <span>
                  <strong>#{text(r.id)}</strong> · <code>{text(r.type)}</code> ·{' '}
                  <span className={`status-pill ${r.enabled ? 'ok' : 'neutral'}`}>
                    {r.enabled ? 'Bật' : 'Tắt'}
                  </span>{' '}
                  · ngưỡng {num((r.parameters as Row).threshold)}
                </span>
                <button
                  className="secondary"
                  disabled={busy || !writes}
                  onClick={() =>
                    void mutate(`/api/alert-rules/${r.id}`, 'PUT', {
                      type: r.type,
                      ...(r.parameters as Row),
                      enabled: !r.enabled,
                      version: r.version,
                    })
                  }
                >
                  {r.enabled ? 'Tắt' : 'Bật'} quy tắc #{text(r.id)}
                </button>
              </li>
            ))}
          </ul>
        )}
      />

      <div className="subsection">
        <div className="toolbar">
          <label>
            Lọc cảnh báo
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="ALL">Tất cả</option>
              <option value="OPEN">Mới</option>
              <option value="ACKNOWLEDGED">Đã xem</option>
              <option value="CLOSED">Đã đóng</option>
            </select>
          </label>
        </div>
        <Paged
          key={filter}
          path={`${root}/alerts?status=${filter}`}
          title="Cảnh báo"
          refresh={refresh}
          render={(rows) => (
            <>
              {rows.map((r) => (
                <article className="alert-card" key={text(r.id)}>
                  <div className="alert-head">
                    <strong>
                      #{text(r.id)} · {text(r.status)} · snapshot #{text(r.snapshotId)}
                    </strong>
                    <span className={`status-pill ${statusTone(r.status)}`}>{text(r.status)}</span>
                  </div>
                  <p>
                    Giá trị <strong>{num(r.observedValue)}</strong> · ngưỡng{' '}
                    <strong>{num(r.threshold)}</strong>
                    <small>Kích hoạt khi giá trị vượt ngưỡng đã ghim của snapshot.</small>
                  </p>
                  <details>
                    <summary>Lý do và bằng chứng</summary>
                    <Json value={r.evidence} />
                  </details>
                  {r.status !== 'CLOSED' && (
                    <div className="toolbar">
                      <button
                        disabled={busy || !writes || r.status === 'ACKNOWLEDGED'}
                        onClick={() =>
                          void mutate(`/api/alerts/${r.id}`, 'PATCH', { status: 'ACKNOWLEDGED' })
                        }
                      >
                        Đã xem #{text(r.id)}
                      </button>
                      <button
                        className="secondary"
                        disabled={busy || !writes}
                        onClick={() =>
                          void mutate(`/api/alerts/${r.id}`, 'PATCH', { status: 'CLOSED' })
                        }
                      >
                        Đóng #{text(r.id)}
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </>
          )}
        />
      </div>
    </>
  )
}

type Preview = { contextHash: string; context: Row; providerAvailable: boolean }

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
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Chỉ số</th>
            <th>Trước</th>
            <th>Sau</th>
            <th>Chênh lệch</th>
            <th>Tương đối</th>
            <th>Giới hạn</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(metrics).map(([key, m]) => (
            <tr key={key}>
              <td>{labels[key] ?? key}</td>
              <td>{num(m.before)}</td>
              <td>{num(m.after)}</td>
              <td>{num(m.absoluteDelta)}</td>
              <td>
                {m.relativeDelta == null
                  ? 'Không tính được'
                  : `${num(Number(m.relativeDelta) * 100)}%`}
              </td>
              <td>{m.reason == null ? '—' : text(m.reason)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ReviewResult({ value }: { value: Row }) {
  const output = value.result as {
    riskSummary?: string
    evidence?: { evidenceId: string; explanation: string }[]
    reviewChecklist?: { text: string; evidenceIds: string[] }[]
    refactorSuggestions?: { text: string; evidenceIds: string[] }[]
    limitations?: string[]
  }
  return (
    <article className="ai-result-card">
      <h4>Nhận xét rủi ro</h4>
      <p>{output.riskSummary}</p>
      <h4>Bằng chứng</h4>
      <ul>
        {output.evidence?.map((e) => (
          <li key={e.evidenceId}>
            <code>{e.evidenceId}</code>: {e.explanation}
          </li>
        ))}
      </ul>
      <h4>Điểm cần kiểm tra</h4>
      <ul>
        {output.reviewChecklist?.map((a, i) => (
          <li key={i}>
            {a.text} <small>Bằng chứng: {a.evidenceIds.join(', ')}</small>
          </li>
        ))}
      </ul>
      <h4>Gợi ý cải tiến mã</h4>
      <ul>
        {output.refactorSuggestions?.map((a, i) => (
          <li key={i}>
            {a.text} <small>Bằng chứng: {a.evidenceIds.join(', ')}</small>
          </li>
        ))}
      </ul>
      <h4>Giới hạn</h4>
      <ul>
        {output.limitations?.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      <details>
        <summary>Thông tin truy vết kết quả AI</summary>
        <Json value={value.metadata} />
      </details>
    </article>
  )
}

function AiReview({ root }: { root: string }) {
  const [start, setStart] = useState(1)
  const [end, setEnd] = useState(20)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [consent, setConsent] = useState(false)
  const [result, setResult] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(review: boolean) {
    setBusy(true)
    setError('')
    setResult(null)
    try {
      if (review) {
        setResult(
          await send<Row>(
            `${root}/ai-reviews`,
            'POST',
            { startLine: start, endLine: end, contextHash: preview?.contextHash, consent },
            40000,
          ),
        )
      } else {
        setPreview(null)
        setConsent(false)
        setPreview(await send<Preview>(`${root}/ai-review-preview`, 'POST', { startLine: start, endLine: end }))
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'AI review thất bại.')
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setPreview(null)
    setConsent(false)
    setResult(null)
    setError('')
  }

  const step1State = preview ? 'is-done' : 'is-active'
  const step2State = result ? 'is-done' : preview ? 'is-active' : ''
  const step3State = result ? 'is-done' : preview && consent ? 'is-active' : ''

  return (
    <section className="subsection" aria-label="Trợ lý AI review">
      <h3 className="panel-heading">
        <IconSpark size={16} />
        Trợ lý AI review
      </h3>
      <p className="muted">
        Xem trước chính xác đoạn mã và chỉ số tại snapshot trước khi đồng ý gửi. Kết quả AI là gợi ý
        cần kiểm chứng.
      </p>
      <p className="muted ai-steps">
        Quy trình 3 bước: (1) Chọn dòng (tối đa 200 dòng) &amp; bấm Xem trước dữ liệu gửi → (2) Kiểm
        tra contextHash SHA-256 &amp; tích đồng thuận Consent → (3) Gửi yêu cầu AI review (chỉ đọc,
        không tự sửa code).
      </p>

      <div className="ai-stepper" aria-hidden="true">
        <div className={`ai-step ${step1State}`}>
          <span className="ai-step-num">1</span>
          <span>Chọn dòng &amp; Xem trước</span>
        </div>
        <div className={`ai-step ${step2State}`}>
          <span className="ai-step-num">2</span>
          <span>Kiểm tra SHA-256 &amp; Consent</span>
        </div>
        <div className={`ai-step ${step3State}`}>
          <span className="ai-step-num">3</span>
          <span>Nhận gợi ý có bằng chứng</span>
        </div>
      </div>

      <div className="toolbar">
        <label>
          Từ dòng
          <input
            type="number"
            min="1"
            disabled={busy}
            value={start}
            onChange={(e) => {
              setStart(Number(e.target.value))
              reset()
            }}
          />
        </label>
        <label>
          Đến dòng
          <input
            type="number"
            min={start}
            disabled={busy}
            value={end}
            onChange={(e) => {
              setEnd(Number(e.target.value))
              reset()
            }}
          />
        </label>
        <button
          disabled={
            busy ||
            start < 1 ||
            end < start ||
            end - start >= 200 ||
            !Number.isInteger(start) ||
            !Number.isInteger(end)
          }
          onClick={() => void run(false)}
        >
          Xem trước dữ liệu gửi
        </button>
      </div>

      <Failure message={error} />

      {preview && (
        <>
          <p className="context-hash">
            <IconShield size={15} />
            <span>Mã xác thực ngữ cảnh (contextHash SHA-256):</span>
            <code>{preview.contextHash}</code>
          </p>
          <Json value={preview.context} />
          {!preview.providerAvailable && (
            <p className="notice">
              <IconAlert size={15} />
              <span>
                Máy chủ chưa cấu hình nhà cung cấp AI. Dữ liệu xem trước chưa được gửi ra ngoài.
              </span>
            </p>
          )}
          <label className="consent">
            <input
              type="checkbox"
              checked={consent}
              disabled={busy}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <span>Tôi đồng ý gửi đúng dữ liệu đang xem tới nhà cung cấp AI do nhóm cấu hình.</span>
          </label>
          <button
            disabled={busy || !consent || !preview.providerAvailable}
            onClick={() => void run(true)}
          >
            {busy ? 'Đang xử lý…' : 'Gửi yêu cầu AI review'}
          </button>
        </>
      )}

      {result && (
        <>
          <p className="notice">
            <IconSpark size={15} />
            <span>Nội dung do AI tạo; đối chiếu bằng chứng trước khi quyết định.</span>
          </p>
          <ReviewResult value={result} />
        </>
      )}
    </section>
  )
}
