import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'
import { IconAlert } from './Icons'
import { useRemote } from './analysis'
import type { Page, Row } from './analysis'

// Let long Java identifiers and paths wrap without changing the text users copy.
export function WrapName({ value }: { value: string }) {
  return value.split(/(?<=\/)|(?<=[a-z0-9])(?=[A-Z])/).map((part, i) =>
    <Fragment key={i}>{i > 0 && <wbr />}{part}</Fragment>
  )
}

export function Failure({ message }: { message?: string }) {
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

export function Json({ value }: { value: unknown }) {
  return <pre className="evidence-json">{JSON.stringify(value, null, 2)}</pre>
}

export function Paged({
  path,
  title,
  render,
  refresh = 0,
  poll = 0,
  currentPage,
  changePage,
}: {
  path: string
  title: string
  render: (rows: Row[], overview?: Row) => ReactNode
  currentPage?: number
  changePage?: (page: number) => void
  refresh?: number
  poll?: number
}) {
  const [internalPage, setInternalPage] = useState(0)
  const page = currentPage ?? internalPage
  const setPage = changePage ?? setInternalPage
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
        (data.items.length || data.overview ? render(data.items, data.overview) : <p className="empty">Chưa có dữ liệu phù hợp.</p>)
      )}
      {(page > 0 || data?.hasNext) && <nav className="pagination" aria-label={`Trang ${title}`}>
        <button className="secondary" disabled={!data || page === 0} onClick={() => setPage(page - 1)}>
          Trước
        </button>
        <span>Trang {page + 1}</span>
        <button className="secondary" disabled={!data?.hasNext} onClick={() => setPage(page + 1)}>
          Sau
        </button>
      </nav>}
    </section>
  )
}
