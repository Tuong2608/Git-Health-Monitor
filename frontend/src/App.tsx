import { lazy, Suspense, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { listRepositories, registerRepository } from './api'
import type { RepositoryOverview, TrackedRepository } from './api'
import { BrandMark, IconAlert, IconPlus, IconRefresh, IconRepo, IconShield } from './components/Icons'
import { useNavigation } from './navigation'
import { RepositoryCard } from './components/RepositoryCard'
import './App.css'
import './Dashboard.css'

const AnalysisDashboard = lazy(() =>
  import('./components/AnalysisDashboard').then((module) => ({ default: module.AnalysisDashboard })),
)

function App() {
  const [repositories, setRepositories] = useState<RepositoryOverview[]>([])
  const { route, navigate } = useNavigation()
  const selected = route.repo
  const [saved, setSaved] = useState<TrackedRepository>()
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [listError, setListError] = useState('')
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    if (selected) return
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
    const load = () => {
      listRepositories(page, controller.signal)
        .then(rows => {
          if (controller.signal.aborted) return
          setRepositories(rows)
          setListError('')
          if (rows.some(row => ['RUNNING', 'QUEUED'].includes(row.jobStatus ?? '')))
            timer = setTimeout(load, 5000)
        })
        .catch((reason: Error) => {
          if (!controller.signal.aborted) setListError(reason.message)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }
    load()
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [page, refresh, selected])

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
      setSaved(repository)
      setNotice(`Đã lưu ${repository.owner}/${repository.name}.`)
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
          </div>
          {selected ? (
            <button className="back-repos" onClick={() => navigate({})}>← Danh sách kho</button>
          ) : (
            <div className="topbar-meta">
              <span className="shell-pill">
                <span className="shell-dot" aria-hidden="true" />
                Phân tích &amp; giám sát
              </span>
            </div>
          )}
        </div>
      </header>

      <main className="page-main">
        {selected ? (
          <Suspense fallback={<p role="status" className="empty">Đang tải bảng phân tích…</p>}>
            <AnalysisDashboard key={selected.id} repository={selected} route={route} navigate={navigate} />
          </Suspense>
        ) : (
          <>
            <section className="workbench-header">
              <div>
                <h1>Kho mã nguồn</h1>
                <p>Chọn một kho để xem các file cần rà soát và kiểm tra lịch sử thay đổi.</p>
              </div>
              <button className="jump-register" onClick={() => document.getElementById('repository-url')?.focus()}>
                <IconPlus /> Thêm kho
              </button>
              <div className="workbench-stats">
                <span className="stat-chip">
                  <IconRepo size={14} />
                  {repositories.length} kho trên trang {page + 1}
                </span>
                <span className="stat-chip">
                  <IconShield size={14} />
                  Chỉ đọc mã nguồn
                </span>
              </div>
            </section>

            <div className={repositories.length ? 'workspace has-repos' : 'workspace'}>
              <section className="panel" aria-labelledby="register-title">
                <h2 id="register-title" className="panel-heading">
                  <IconPlus size={17} />
                  Thêm repository
                </h2>
                <p className="muted">
                  Nhập URL kho GitHub công khai có mã Java. Kho sẽ được kiểm tra khi phân tích.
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
                  <div className="notice" role="status">
                    <IconShield size={16} />
                    <span>{notice}</span>
                    {saved && <button className="text-button" onClick={() => navigate({ repo: saved })}>Mở kho vừa lưu →</button>}
                  </div>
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
                    {repositories.map(repo =>
                      <RepositoryCard key={repo.id} repo={repo} navigate={navigate} />
                    )}
                  </ul>
                )}

                {(page > 0 || repositories.length === 20) && <nav className="pagination" aria-label="Trang repository">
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
                </nav>}
              </section>
            </div>
          </>
        )}
      </main>

      <footer className="page-footer">
        Điểm Hotspot giúp ưu tiên rà soát. Hãy đối chiếu với mã nguồn và lịch sử commit.
      </footer>
    </div>
  )
}

export default App
