import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { date, num, text } from './analysis'
import type { Row } from './analysis'

export default function Trend({ rows, openAt }: { rows: Row[]; openAt: (snapshot: number) => void }) {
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
        Hotspot 0–1 theo snapshot. Đường ngắt khi cấu hình, cửa sổ hoặc độ đầy đủ không tương thích.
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
      <div className="table-scroll trend-table">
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
                  <button className="text-button" onClick={() => openAt(Number(r.snapshotId))}>#{text(r.snapshotId)} ↗</button>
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
