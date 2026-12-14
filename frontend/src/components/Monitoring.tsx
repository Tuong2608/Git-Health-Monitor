import { useState } from 'react'
import { num, date, statusTone, text, useRemote } from './analysis'
import type { Row } from './analysis'
import { Failure, Json, Paged } from './Panels'

const labels: Record<string, string> = { OPEN: 'Mới', ACKNOWLEDGED: 'Đã xem', CLOSED: 'Đã đóng' }

export function Monitoring({
  root,
  open,
  refresh,
  mutate,
  busy,
  writes,
  canAnalyze,
  openAlertsOnly,
}: {
  openAlertsOnly?: boolean
  root: string
  open: (snapshot: number, file?: number) => void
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
  const [filter, setFilter] = useState(openAlertsOnly ? 'OPEN' : 'ALL')

  return (
    <>
      <div className="panel inbox">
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
                      {text(r.filePath ?? `Cảnh báo #${r.id}`)}{r.relatedPath != null && ` ↔ ${r.relatedPath}`}
                    </strong>
                    <span className={`status-pill ${statusTone(r.status)}`}>{labels[text(r.status)] ?? text(r.status)}</span>
                  </div>
                  <p className="muted">Cảnh báo #{text(r.id)} · snapshot #{text(r.snapshotId)} · quy tắc v{text(r.ruleVersion)}</p>
                  <p>
                    {r.relatedFileId != null ? 'Hệ số cùng sửa' : 'Mức tăng Hotspot'}{' '}
                    <strong>{num(r.observedValue)}</strong>
                    {r.relatedFileId != null ? ' ≥ ' : ' > '}
                    <strong>{num(r.threshold)}</strong>
                    {r.relatedFileId != null && <small>{text((r.evidence as Row)?.sharedCommits)} commit chung</small>}
                  </p>
                  <div className="toolbar">
                    <button onClick={() => open(Number(r.snapshotId), r.fileId == null ? undefined : Number(r.fileId))}>Mở bằng chứng</button>
                  </div>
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
      <div className="panel settings">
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
      </div>
    </>
  )
}
