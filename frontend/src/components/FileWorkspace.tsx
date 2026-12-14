import { useEffect, useState, useSyncExternalStore } from 'react'
import type { TrackedRepository } from '../api'
import type { Navigate, Route, Section } from '../navigation'
import { basename, directory, num, riskLevel, useRemote } from './analysis'
import type { FileMetric, Page, Snapshot } from './analysis'
import { FileSearch } from './FileSearch'
import { FileDetail } from './FileDetail'
import { Failure, WrapName } from './Panels'

const narrow = window.matchMedia('(max-width: 920px)')
function subscribe(listener: () => void) {
  narrow.addEventListener('change', listener)
  return () => narrow.removeEventListener('change', listener)
}

type Props = {
  snapshot: Snapshot
  repository: TrackedRepository
  route: Route
  navigate: Navigate
}

export function FileWorkspace({ snapshot, repository, route, navigate }: Props) {
  const page = route.page ?? 0
  const filters = route.filters ?? {}
  const query = new URLSearchParams(filters).toString()
  const order = filters.sort ?? 'hotspot'
  const label = { hotspot: 'Hotspot', ccn: 'Max CCN', churn: 'Churn', hhi: 'HHI' }[order]
  const [map, setMap] = useState(false)
  const mobile = useSyncExternalStore(subscribe, () => narrow.matches)
  const { data, error } = useRemote<Page<FileMetric>>(
    `/api/snapshots/${snapshot.id}/hotspots?page=${page}&size=5${query ? '&' + query : ''}`,
  )
  const files = data?.items ?? []
  const selected = route.file ?? (mobile ? undefined : files[0]?.fileId)
  const index = files.findIndex(f => f.fileId === selected)
  const rank = (i: number) => files[i]?.hotspotScore == null ? null
    : files[i].hotspotRank ?? (query ? null : page * (data?.size ?? 5) + i + 1)
  const total = snapshot.summary?.hotspotPopulation
  const scored = files.filter(f => f.hotspotScore != null).length
  let heading = page === 0 && scored ? `${scored} file nên rà soát trước` : 'File trong snapshot'
  if (query) heading = data ? `${files[0]?.matchCount ?? files.length} file phù hợp` : 'Kết quả tìm kiếm'
  const open = (file?: number, section?: Section) =>
    navigate({ ...route, snapshot: snapshot.id, file, section }, file != null && file === route.file)
  const turn = (page: number) =>
    navigate({ ...route, snapshot: snapshot.id, page, file: undefined, section: undefined })

  useEffect(() => {
    if (!route.file && !mobile && page === 0) return
    const target = document.getElementById(route.file ? 'detail-title' : 'file-list-title')
    if (!target) return
    if (route.file || page > 0) target.focus({ preventScroll: true })
    const y = target.getBoundingClientRect().top
    if (y < 0 || y > window.innerHeight - 140)
      target.closest('section')?.scrollIntoView({ block: 'start' })
  }, [route.file, mobile, page])

  return (
    <div className={`inspector${route.file ? ' open' : ''}`}>
      <section className="panel file-list" aria-label="Điểm nóng">
        <div className="list-head">
          <div className="section-head">
            <h2 id="file-list-title" tabIndex={-1}>
              {heading}
            </h2>
            <button className="text-button" aria-pressed={map} onClick={() => setMap(!map)}>
              {map ? 'Danh sách' : 'Bản đồ'}
            </button>
          </div>
          <p className="muted">Xếp theo {label}{!query && total != null && ` · ${total} file có điểm`}.</p>
          <FileSearch key={query} filters={filters} apply={next =>
            navigate({ ...route, snapshot: snapshot.id, page: 0, file: undefined, section: undefined, filters: next }, true)
          } />
          <details>
            <summary>Điểm này có ý nghĩa gì?</summary>
            <p>Thứ hạng luôn tính theo Hotspot của toàn snapshot. Điểm từ 0 đến 1 kết hợp tần suất sửa và độ phức tạp cao nhất trong file.
              Điểm càng cao, càng nên đọc kỹ trước. Điểm này không dự đoán xác suất có lỗi.</p>
          </details>
        </div>
        <Failure message={error} />
        {!data && !error && <p className="empty" role="status">Đang tải danh sách file…</p>}
        {data && !files.length && <p className="empty" role="status">{query ? 'Không tìm thấy file. Hãy đổi từ khóa hoặc xóa bộ lọc.' : 'Chưa có file Java trong trang này.'}</p>}
        <ol className={map ? 'file-rows map' : 'file-rows'}>
          {files.map((f, i) => {
            const path = f.pathAtSnapshot
            const score = f.hotspotScore
            const secondary = order === 'ccn' ? f.maxCcn : order === 'churn' ? f.churn : f.hhi
            const position = rank(i)
            return (
              <li key={f.fileId} className={riskLevel(score)} aria-current={selected === f.fileId}>
                <button className="file-pick" aria-label={path} title={path}
                  onClick={() => open(f.fileId, 'facts')}>
                  <span className="rank">{position ? String(position).padStart(2, '0') : '—'}</span>
                  <span className="file-name"><WrapName value={basename(path)} />
                    <small>
                      {position && <span className="mobile-rank">#{position} · </span>}
                      {directory(path) && basename(directory(path)) + ' · '}
                      {order !== 'hotspot' ? `${label} ${num(secondary)}` : f.changeFrequency == null ? 'Chưa rõ tần suất' : `${num(f.changeFrequency)} lần sửa`}
                    </small>
                  </span>
                  <span className="score" title="Điểm Hotspot">
                    {order !== 'hotspot' && <small>Hotspot</small>}
                    {score == null ? <small>Chưa đo</small> : <>
                      {num(score)}
                      <span className="score-track"><span style={{ width: `${score * 100}%` }} /></span>
                    </>}
                  </span>
                </button>
                <button className="secondary review-link" aria-label={`AI Review ${path}`}
                  onClick={() => open(f.fileId, 'ai')}>AI Review</button>
              </li>
            )
          })}
        </ol>
        {(page > 0 || data?.hasNext) && (
          <nav className="pagination" aria-label="Trang file">
            <button className="secondary" disabled={!page} onClick={() => turn(page - 1)}>Trước</button>
            <span>Trang {page + 1}</span>
            <button className="secondary" disabled={!data?.hasNext} onClick={() => turn(page + 1)}>Sau</button>
          </nav>
        )}
      </section>
      {selected != null && (
        <FileDetail key={`${snapshot.id}-${selected}`} snapshot={snapshot} repository={repository} file={selected}
          rank={rank(index)} section={route.section ?? 'facts'} open={open}
          openAt={snapshot => navigate({ repo: repository, snapshot, file: selected })} />
      )}
    </div>
  )
}
