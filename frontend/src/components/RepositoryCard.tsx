import type { RepositoryOverview } from '../api'
import type { Navigate } from '../navigation'
import { date, statusTone } from './analysis'
import { IconBell, IconExternal } from './Icons'

const jobs: Record<string, string> = {
  QUEUED: 'Đang chờ', RUNNING: 'Đang phân tích', SUCCEEDED: 'Đã phân tích', FAILED: 'Phân tích lỗi',
}

export function RepositoryCard({ repo, navigate }: { repo: RepositoryOverview; navigate: Navigate }) {
  const snapshot = repo.snapshotId ?? undefined
  const status = repo.jobStatus
  const active = status === 'RUNNING' || status === 'QUEUED'
  const alerts = repo.openAlerts
  return (
    <li className="repository-item">
      <div className="repo-info">
        <div className="repo-identity">
          <a className="repo-link-row" href={repo.url} target="_blank" rel="noreferrer">
            {repo.owner}/{repo.name}<IconExternal size={13} />
          </a>
          <span className={`status-pill ${statusTone(status)}`}>
            {status ? jobs[status] ?? status : snapshot ? 'Có kết quả' : 'Chưa phân tích'}
          </span>
        </div>
        <p className="muted">
          {snapshot ? `Snapshot #${snapshot} · ${date(repo.analyzedAt)}` : `Đã lưu ${date(repo.createdAt)}`}
        </p>
        <div className="repo-facts">
          {snapshot && <span><b>{repo.scoredFiles}/{repo.javaFiles}</b> file Java có điểm</span>}
          {snapshot && repo.coverageComplete === false && <span className="partial">Thiếu dữ liệu</span>}
          {alerts != null && (
            <button className={`repo-alerts${alerts ? ' pending' : ''}`}
              aria-label={`${alerts} cảnh báo mới của ${repo.name}`}
              onClick={() => navigate({ repo, tab: 'monitoring', openAlertsOnly: true })}>
              <IconBell size={14} /> {alerts} cảnh báo mới
            </button>
          )}
        </div>
      </div>
      <div className="repo-actions">
        <button aria-label={`Mở phân tích ${repo.name}`} onClick={() => navigate({ repo, snapshot })}>
          {snapshot ? 'Xem kết quả' : 'Mở phân tích'} →
        </button>
        {(active || status === 'FAILED') && <button className="secondary" onClick={() => navigate({ repo, tab: 'jobs' })}>
          {active ? 'Xem tiến độ' : 'Xem lỗi'}
        </button>}
      </div>
    </li>
  )
}
