export type Analysis = {
  status: 'PARSED' | 'UNSUPPORTED' | 'INCOMPLETE'
  methods: { line: number; signature: string }[]
  conditions: number
  loops: number
  depth: number
  returns: number
  throwsCount: number
  branches: { line: number; condition: string; probes: { input: string; entersThen: boolean }[] }[]
  git: { mode: 'LIMITED' | 'UNKNOWN' | 'HOTSPOT' | 'HISTORY'; reason: string; action: string }
}

type Verdict = 'VERIFIED' | 'UNVERIFIED' | 'CONTRADICTED'
export type StatementCheck = {
  status: 'MATCH' | 'DIFFERENT' | 'UNVERIFIED'
  predicted: string
  actual: { line: number; code: string } | null
}
export type Verification = { verdict: Verdict; cases: { verdict: Verdict; explanation: string; statement?: StatementCheck }[] }

const modes = {
  UNKNOWN: 'Thiếu dữ liệu Git', LIMITED: 'Ít lịch sử', HOTSPOT: 'Ưu tiên hồi quy', HISTORY: 'Có lịch sử thay đổi',
}

export function Assumption({ input }: { input: string }) {
  const names: Record<string, string> = {
    TODAY: 'hôm nay', TOMORROW: 'ngày mai', YESTERDAY: 'hôm qua', NON_NULL: 'khác null',
  }
  return <code>{input.replace(/=(TODAY|TOMORROW|YESTERDAY|NON_NULL)$/, (_, value: string) => ' = ' + names[value])}</code>
}

export function Prediction({ value }: { value: string }) {
  return <>{value === 'THEN' ? 'Đi vào thân if.' : value === 'SKIP' ? 'Bỏ qua thân if.' : value}</>
}

export function VerdictLabel({ value }: { value: Verdict }) {
  return <span className="validation-state" data-status={value}>
    {value === 'VERIFIED' ? 'Đã kiểm chứng nhánh' : value === 'CONTRADICTED' ? 'Mâu thuẫn với mã' : 'Cần xác minh'}
  </span>
}

export function ReviewAnalysis({ value, fallback = false }: { value: Analysis; fallback?: boolean }) {
  const { git, branches, methods, status } = value
  const examples = branches.filter(b => b.probes.length)
  const dates = examples.some(b => b.probes.some(p => p.input.endsWith('=TODAY')))
  return (
    <section className="analysis-v5" aria-label="Phân tích tĩnh Java">
      <header>
        <h4>{fallback ? 'Kết quả phân tích tĩnh' : 'Phân tích đoạn Java'}</h4>
        <span>Không dùng AI</span>
      </header>
      {status === 'PARSED' ? <>
        {methods.map(m => <code className="ast-signature" key={m.line + m.signature}>{m.signature}</code>)}
        <dl>
          {([['Nhánh if', value.conditions], ['Vòng lặp', value.loops], ['Độ sâu', value.depth],
            ['return', value.returns], ['throw', value.throwsCount]] as const).map(([label, n]) =>
              <div key={label}><dt>{label}</dt><dd>{n}</dd></div>)}
        </dl>
      </> : <p>{status === 'UNSUPPORTED' ? 'Hiện chỉ hỗ trợ phân tích tĩnh mã Java.'
        : 'Chưa đọc được cấu trúc Java. Chọn trọn hàm hoặc một khối lệnh hoàn chỉnh để kiểm tra nhánh.'}</p>}
      <div className="git-context">
        <strong>Git · {modes[git.mode]}</strong>
        <p>{git.reason} {git.action}</p>
        <small>Áp dụng cho toàn file trong kỳ. {git.mode === 'HOTSPOT' && 'Ngưỡng ưu tiên là 0,75 với ít nhất 2 commit. '}Chỉ số không chứng minh lỗi.</small>
      </div>
      {examples.length > 0 && <details open={fallback}>
        <summary>Đối chiếu {examples.length} điều kiện</summary>
        <p>Giả sử đã tới dòng này với giá trị bên dưới. Chỉ xét thân if, chưa chạy hàm. Các lần đọc cùng giá trị được giả định nhất quán.{dates && ' Phép so sánh ngày dùng quy tắc LocalDate của Java.'}</p>
        {examples.map((branch, index) => <div className="branch-example" key={index}>
          <strong>Dòng {branch.line}</strong> <code>{branch.condition}</code>
          <ul>{branch.probes.map(probe => <li key={probe.input}>
            <Assumption input={probe.input} /><span>{probe.entersThen ? 'Vào if' : 'Bỏ qua if'}</span>
          </li>)}</ul>
        </div>)}
      </details>}
      {status === 'PARSED' && !examples.length && <small>Đoạn này chưa có điều kiện đủ căn cứ để tự đối chiếu.</small>}
    </section>
  )
}
