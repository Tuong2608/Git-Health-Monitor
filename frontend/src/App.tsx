import { lazy, Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { listRepositories, registerRepository } from './api'
import type { TrackedRepository } from './api'
import { BrandMark, IconAlert, IconExternal, IconPlus, IconRefresh, IconRepo, IconShield } from './components/Icons'
import './App.css'

const AnalysisDashboard = lazy(() =>
  import('./components/AnalysisDashboard').then((module) => ({ default: module.AnalysisDashboard })),
)

function App() {
  const [repositories, setRepositories] = useState<TrackedRepository[]>([])
  const [selected, setSelected] = useState<TrackedRepository | null>(null)
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    listRepositories(page, controller.signal)
      .then(setRepositories)
      .catch((reason: Error) => {
        if (!controller.signal.aborted) setListError(reason.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [page, refresh])

  function reload(nextPage = page) {
    setError('')
    setListError('')
    setLoading(true)
    setPage(nextPage)
    setRefresh((value) => value + 1)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const repository = await registerRepository(url)
      setUrl('')
      setNotice(`Đã lưu ${repository.owner}/${repository.name}. Chưa phân tích lịch sử Git.`)
      reload(0)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Không thể lưu repository.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand-group">
            <a className="brand" href="/">
              <span className="brand-icon">
                <BrandMark size={19} />
              </span>
              Git Health Monitor
            </a>
            {selected && (
              <>
                <span className="topbar-sep" aria-hidden="true">
                  /
                </span>
                <span className="topbar-active-repo">
                  {selected.owner}/{selected.name}
                </span>
              </>
            )}
          </div>
          <div className="topbar-meta">
            <span className="shell-pill">
              <span className="shell-dot" aria-hidden="true" />
              Phân tích &amp; giám sát
            </span>
          </div>
        </div>
      </header>

      <main className="page-main">
        <section className="workbench-header">
          <div>
            <h1>Giám sát sức khỏe mã nguồn theo lịch sử Git</h1>
            <p>Theo dõi lịch sử thay đổi, tìm file cần review và kiểm chứng bằng dữ liệu.</p>
          </div>
          <div className="workbench-stats">
            <span className="stat-chip">
              <IconRepo size={14} />
              {repositories.length} kho trên trang {page + 1}
            </span>
            <span className="stat-chip">
              <IconShield size={14} />
              Chỉ đọc bare repo
            </span>
          </div>
        </section>

        <div className="workspace">
          <section className="panel" aria-labelledby="register-title">
            <h2 id="register-title" className="panel-heading">
              <IconPlus size={17} />
              Thêm repository
            </h2>
            <p className="muted">
              Bản thử chỉ lưu địa chỉ GitHub. Chưa kiểm tra kho có tồn tại hoặc công khai.
            </p>
            <form onSubmit={submit}>
              <label htmlFor="repository-url">
                URL repository GitHub
                <input
                  id="repository-url"
                  type="url"
                  required
                  maxLength={512}
                  value={url}
                  placeholder="https://github.com/owner/repository"
                  onChange={(event) => setUrl(event.target.value)}
                />
              </label>
              <button disabled={saving} type="submit">
                {saving ? 'Đang lưu…' : 'Lưu repository'}
              </button>
            </form>
            {notice && (
              <p className="notice" role="status">
                <IconShield size={16} />
                <span>{notice}</span>
              </p>
            )}
            {(error || listError) && (
              <div className="error" role="alert">
                <div className="error-row">
                  <IconAlert size={16} />
                  <p>{error || listError}</p>
                </div>
                <button className="secondary" onClick={() => reload()}>
                  Tải lại danh sách
                </button>
              </div>
            )}
          </section>

          <section className="panel" aria-labelledby="repositories-title">
            <div className="section-head">
              <h2 id="repositories-title" className="panel-heading">
                <IconRepo size={17} />
                Repository đã lưu
              </h2>
              <button className="secondary" disabled={loading} onClick={() => reload()}>
                <IconRefresh size={14} />
                Làm mới
              </button>
            </div>

            {loading ? (
              <p role="status" className="empty">
                Đang tải danh sách…
              </p>
            ) : listError ? (
              <p className="empty">Chưa thể xác nhận danh sách mới nhất. Hãy tải lại.</p>
            ) : repositories.length === 0 ? (
              <p className="empty">Chưa có repository ở trang này.</p>
            ) : (
              <ul className="repository-list">
                {repositories.map((repository) => {
                  const isActive = selected?.id === repository.id
                  return (
                    <li
                      key={repository.id}
                      className={`repository-item${isActive ? ' is-selected' : ''}`}
                    >
                      <div className="repo-info">
                        <div className="repo-link-row">
                          <a href={repository.url} target="_blank" rel="noreferrer">
                            {repository.owner}/{repository.name}
                          </a>
                          <IconExternal size={12} />
                        </div>
                        <p className="muted">
                          Đã lưu {new Date(repository.createdAt).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      <button
                        className={isActive ? '' : 'secondary'}
                        onClick={() => setSelected(repository)}
                      >
                        Mở phân tích {repository.name}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}

            <nav className="pagination" aria-label="Trang repository">
              <button
                className="secondary"
                disabled={page === 0 || loading}
                onClick={() => reload(page - 1)}
              >
                Trước
              </button>
              <span>Trang {page + 1}</span>
              <button
                className="secondary"
                disabled={repositories.length < 20 || loading}
                onClick={() => reload(page + 1)}
              >
                Sau
              </button>
            </nav>
          </section>
        </div>

        {selected && (
          <Suspense fallback={<p role="status" className="empty">Đang tải bảng phân tích…</p>}>
            <AnalysisDashboard key={selected.id} repository={selected} />
          </Suspense>
        )}
      </main>

      <footer className="page-footer">
        Chọn một repository để mở dữ liệu phân tích. Các chỉ số là tín hiệu hỗ trợ review và cần đối
        chiếu bằng chứng.
      </footer>
    </div>
  )
}

export default App
