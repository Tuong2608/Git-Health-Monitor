import { lazy, Suspense, useState } from 'react'
import type { ReactNode } from 'react'
import type { TrackedRepository } from '../api'
import type { Section } from '../navigation'
import { basename, directory, num, text, useRemote } from './analysis'
import type { FileMetric, Row, Snapshot } from './analysis'
import { Failure, Json, Paged, WrapName } from './Panels'
import { AiReview } from './AiReview'
import { CodeViewer } from './CodeViewer'
import type { LineRange } from './CodeViewer'
import { IconSpark } from './Icons'

const Trend = lazy(() => import('./Trend'))

type Props = {
  snapshot: Snapshot
  repository: TrackedRepository
  file: number
  rank: number | null
  section: Section
  open: (file?: number, section?: Section) => void
  openAt: (snapshot: number) => void
}

const reasons: Record<string, string> = {
  NO_FUNCTIONS: 'Không có hàm để đo độ phức tạp.',
  LINEAGE_AMBIGUOUS: 'Chưa nối được lịch sử file qua các nhánh.',
  CCN_UNAVAILABLE: 'Chưa đo được độ phức tạp của file.',
  CHURN_UNAVAILABLE: 'Thiếu dữ liệu số dòng thay đổi.',
  BINARY: 'File nhị phân không có số đo theo dòng.',
  NON_REGULAR_FILE: 'Đây không phải file mã nguồn thông thường.',
}

export function FileDetail({ snapshot, repository, file, rank, section, open, openAt }: Props) {
  const root = `/api/snapshots/${snapshot.id}/files/${file}`
  const { data, error } = useRemote<FileMetric>(root)
  const path = data?.pathAtSnapshot
  const [range, setRange] = useState<LineRange>()
  function switchTo(next: Section) {
    open(file, next)
    requestAnimationFrame(() => {
      const nav = document.querySelector('.detail-nav')
      if (nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' })
      nav?.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({ preventScroll: true })
    })
  }
  const days = (Date.parse(snapshot.windowEnd) - Date.parse(snapshot.windowStart)) / 86400000
  return (
    <section className="panel file-detail" aria-label="Chi tiết file">
      <button className="text-button mobile-back" onClick={() => open()}>← Danh sách file</button>
      <h2 id="detail-title" tabIndex={-1}>{path ? <WrapName value={basename(path)} /> : `File #${file}`}</h2>
      {path && <p className="muted">{directory(path) && <><WrapName value={directory(path)} /> · </>}#{snapshot.id}</p>}
      <Failure message={error} />
      {!data && !error && <p role="status">Đang tải chi tiết…</p>}
      {data && <>
        <nav className="detail-nav" aria-label="Nội dung file">
          {([['facts', 'Bằng chứng'], ['trend', 'Xu hướng'], ['code', 'Mã nguồn'], ['ai', 'AI Review']] as const).map(
            ([id, title]) => <button key={id} aria-pressed={section === id}
              onClick={() => switchTo(id)}>{title}</button>
          )}
        </nav>
        {section === 'facts' && <>
          <h3>{rank == null ? 'Chỉ số của file' : `Vì sao đứng thứ ${rank}?`}</h3>
          <p>
            {data.changeFrequency != null && <>File được sửa qua <b>{num(data.changeFrequency)} commit</b> {Number.isInteger(days) ? `trong ${days} ngày` : 'ở kỳ này'}. </>}
            {data.maxCcn != null && <>Hàm phức tạp nhất có <b>CCN bằng {num(data.maxCcn)}</b>. </>}
            {data.hotspotScore == null && 'File chưa có điểm Hotspot. '}
            {data.unavailableReason && (reasons[data.unavailableReason] ?? 'Thiếu dữ liệu để tính đủ các chỉ số.')}
          </p>
          <dl className="file-stats">
            {([['Hotspot', 'hotspotScore'], ['Max CCN', 'maxCcn'], ['Churn', 'churn'], ['HHI', 'hhi']] as const)
              .map(([title, key]) => <div key={key}><dt>{title}</dt><dd>{num(data[key])}</dd></div>)}
          </dl>
          <details className="metric-guide">
            <summary>Đọc các chỉ số như thế nào?</summary>
            <ul>
              <li>Hotspot = √(P_change × P_complexity). Hai phân vị được tính theo số commit sửa file và Max CCN trong cùng snapshot.</li>
              <li>Tần suất chỉ tính commit không phải merge. Churn là tổng số dòng thêm và xóa.</li>
              <li>Max CCN đo độ phức tạp chu trình cao nhất của một hàm tại HEAD.</li>
              <li>HHI là tổng bình phương tỷ trọng churn của từng tác giả. Gần 1 nghĩa là thay đổi tập trung ở một người.</li>
            </ul>
            <p>CCN trung bình {num(data.avgCcn)} · Số hàm {num(data.functionCount)} · Số dòng mã {num(data.nloc)}</p>
            {data.unavailableReason && <code>{data.unavailableReason}</code>}
          </details>
          <Paged path={`${root}/couplings`} title="File thường sửa cùng" render={rows => <>
            {rows.map(r => (
              <div className="coupling-row" key={text(r.relatedFileId)}>
                <button className="text-button" title={text(r.relatedPath)}
                  onClick={() => open(Number(r.relatedFileId), 'facts')}>{basename(text(r.relatedPath))} ↗</button>
                <small>{num(r.sharedCommits)} commit chung / min({num(r.fileCommitCount)}, {num(r.relatedCommitCount)}) = {num(r.couplingDegree)}</small>
                <Disclosure label="Xem commit chung">
                  <Commits repo={repository.url} root={`${root}/couplings/${r.relatedFileId}`} />
                </Disclosure>
              </div>
            ))}
            <small>Cùng thay đổi trong lịch sử chưa chứng minh hai file phụ thuộc nhau.</small>
          </>} />
          {data.evidenceAvailable === false ? <p className="muted">Chưa có bằng chứng commit cho file này.</p> :
            <Disclosure label="Xem bằng chứng commit">
              <Commits repo={repository.url} root={root} />
            </Disclosure>}
          <Disclosure label="Đóng góp theo tác giả">
            <Paged
              path={`${root}/contributions`}
              title="Đóng góp theo thay đổi dòng"
              render={(rows) => (
                <ul className="bar-list">
                  {rows.map((r) => {
                    const pct =
                      typeof r.share === 'number'
                        ? Math.max(0, Math.min(100, Math.round(r.share * 100)))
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
          </Disclosure>
          <button className="review-action" onClick={() => switchTo('code')}>
            <IconSpark /> Xem mã và chọn dòng
          </button>
        </>}
        {section === 'trend' && (
          <Paged path={`/api/repositories/${repository.id}/files/${file}/trend`}
            title="Xu hướng file" render={rows => (
              <Suspense fallback={<p role="status">Đang tải biểu đồ…</p>}>
                <Trend rows={rows} openAt={openAt} />
              </Suspense>
            )} />
        )}
        {section === 'code' && <CodeViewer root={root} sha={snapshot.headSha} path={data.pathAtSnapshot}
          url={repository.url} range={range} select={setRange} review={() => switchTo('ai')} />}
        {section === 'ai' && <AiReview root={root} location={{ root, sha: snapshot.headSha, path: data.pathAtSnapshot, url: repository.url }}
          initial={range} onSelect={setRange} onCode={() => switchTo('code')} />}
      </>}
    </section>
  )
}

function Disclosure({ label, children }: { label: string; children: ReactNode }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <details onToggle={e => setExpanded(e.currentTarget.open)}>
      <summary>{label}</summary>
      {expanded && children}
    </details>
  )
}

function Commits({ root, repo }: { root: string; repo: string }) {
  return <Paged path={`${root}/evidence`} title="Bằng chứng commit" render={rows => <>
    {rows.map(({ evidence }, i) => {
      const item = evidence as Row
      const sha = String(item.commitSha ?? '')
      return <p key={i}>
        {/^[a-f0-9]{7,64}$/i.test(sha) && (
          <a href={`${repo}/commit/${sha}`} target="_blank" rel="noreferrer"><code>{sha.slice(0, 8)} ↗</code></a>
        )} {String(item.changeType ?? '')} {String(item.newPath ?? item.oldPath ?? '')}
      </p>
    })}
    <details><summary>Dữ liệu commit</summary><Json value={rows.map(r => r.evidence)} /></details>
  </>} />
}
