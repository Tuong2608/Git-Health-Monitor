import { useState } from 'react'
import type { FormEvent } from 'react'
import type { FileFilters } from '../navigation'

const fields = [
  ['minHotspot', 'Hotspot', 1],
  ['minCcn', 'Max CCN', 2147483647],
  ['minChurn', 'Churn', Number.MAX_SAFE_INTEGER],
  ['minHhi', 'HHI', 1],
] as const

type Props = { filters: FileFilters; apply: (next: FileFilters) => void }

export function FileSearch({ filters, apply }: Props) {
  const [expanded, setExpanded] = useState(false)
  const count = fields.filter(([key]) => filters[key] != null).length + (filters.sort ? 1 : 0)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const next: FileFilters = expanded ? {} : { ...filters }
    delete next.q
    const q = String(data.get('q') ?? '').trim()
    if (q) next.q = q
    const sort = String(data.get('sort'))
    if (sort === 'ccn' || sort === 'hhi' || sort === 'churn') next.sort = sort
    for (const [key] of fields) {
      const value = String(data.get(key) ?? '').replace(',', '.')
      if (value) next[key] = String(Number(value))
    }
    setExpanded(false)
    apply(next)
  }

  return (
    <form className="file-search" role="search" aria-label="Tìm trong snapshot" onSubmit={submit}>
      <div className="file-query">
        <input type="search" name="q" maxLength={512} defaultValue={filters.q}
          placeholder="Tên file hoặc đường dẫn" aria-label="Tìm tên file hoặc đường dẫn" />
        <button type="button" className="secondary" aria-expanded={expanded}
          aria-controls="metric-filter" onClick={() => setExpanded(!expanded)}>
          Lọc{count > 0 && ` (${count})`}
        </button>
        {!expanded && <button type="submit">Tìm</button>}
      </div>
      {expanded && <div id="metric-filter">
        <label>Xếp giảm dần theo
          <select name="sort" defaultValue={filters.sort ?? 'hotspot'}>
            <option value="hotspot">Hotspot</option>
            <option value="ccn">Max CCN</option>
            <option value="churn">Churn</option>
            <option value="hhi">HHI</option>
          </select>
        </label>
        <p className="muted">Đặt giá trị tối thiểu. Bỏ trống chỉ số không cần lọc.</p>
        <div className="filter-grid">
          {fields.map(([key, title, max]) => (
            <label key={key}>{title} ≥
              {max === 1 ? (
                <input type="text" inputMode="decimal" name={key} defaultValue={filters[key]}
                  pattern="0([.,][0-9]+)?|1([.,]0+)?" maxLength={15} placeholder="0 – 1"
                  title="Nhập từ 0 đến 1, ví dụ 0,7" />
              ) : (
                <input type="number" inputMode="numeric" name={key} min={0} max={max}
                  step={1} defaultValue={filters[key]} placeholder="Tất cả" />
              )}
            </label>
          ))}
        </div>
        <button type="submit">Áp dụng bộ lọc</button>
      </div>}
      {(filters.q || count > 0) && (
        <div className="filter-applied">
          <span>{fields.filter(([key]) => filters[key] != null)
            .map(([key, title]) => `${title} ≥ ${Number(filters[key]).toLocaleString('vi-VN', { maximumFractionDigits: 12 })}`)
            .join(' · ')}</span>
          <button className="text-button" type="button" onClick={() => apply({})}>Xóa bộ lọc</button>
        </div>
      )}
    </form>
  )
}
