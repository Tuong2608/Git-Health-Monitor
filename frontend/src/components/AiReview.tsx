import { useEffect, useState } from 'react'
import { ApiError, send } from '../api'
import { focusRegion, num, useRemote } from './analysis'
import type { Row } from './analysis'
import { Failure, Json, WrapName } from './Panels'
import { CodeExcerpt } from './JavaCode'
import type { LineRange, SourceLocation } from './CodeViewer'
import { FindingReport, ReviewFeedback } from './FindingReport'
import { ReviewAnalysis } from './ReviewAnalysis'
import type { Analysis } from './ReviewAnalysis'
import type { Findings } from './FindingReport'

type ReviewProps = {
  location: SourceLocation
  root: string
  initial?: LineRange
  onSelect: (range?: LineRange) => void
  onCode: () => void
}

type RangeHint = {
  lineCount: number
  startLine: number
  endLine: number
  functionName: string | null
  maxCcn: number | null
  truncated: boolean
}
type Preview = {
  contextHash: string
  selectedVersion?: string
  providerAvailable: boolean
  providerName?: string
  localAnalysis?: Analysis
  context: {
    snapshotId: string
    headSha: string
    metrics: Row
    excerpts: { path: string; startLine: number; endLine: number; content: string }[]
  }
}

export function AiReview(props: ReviewProps) {
  const { root } = props
  const { data, error, code } = useRemote<RangeHint>(`${root}/ai-review-range`)
  if (!error && !data) return <p role="status">Đang tìm hàm có Max CCN tại snapshot…</p>
  if (code === 'AI_REVIEW_DISABLED') return <p className="explain">{error}</p>
  if (data?.lineCount === 0) return <p>File trống, chưa có đoạn mã để rà soát.</p>
  return (
    <section className="ai-review" aria-label="Trợ lý AI review">
      {error && <p className="muted">Chưa lấy được gợi ý dòng. {error}</p>}
      <ReviewForm {...props} hint={data} />
    </section>
  )
}

function ReviewForm({ root, location, hint, initial, onCode, onSelect }: ReviewProps & { hint?: RangeHint }) {
  const [start, setStart] = useState(initial?.start ?? hint?.startLine ?? 1)
  const [end, setEnd] = useState(initial?.end ?? hint?.endLine ?? 20)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [consent, setConsent] = useState(false)
  const [result, setResult] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [retry, setRetry] = useState(false)
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    if (seconds <= 0) return
    const until = Date.now() + seconds * 1000
    const timer = window.setTimeout(() => setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 1000)
    return () => window.clearTimeout(timer)
  }, [seconds])
  const importsOnly = preview && preview.context.excerpts.every(e =>
    e.content.replace(/\/\*[\s\S]*?(?:\*\/|$)/g, '').split('\n').every(line => /^\s*(?:$|\/\/|(?:package|import)\s+[^;]+;\s*(?:$|\/\/))/.test(line))
  )
  const changed = hint && (start !== hint.startLine || end !== hint.endLine)
  const invalid = !Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end < start
    ? 'Nhập số dòng nguyên dương theo thứ tự từ đầu đến cuối.'
    : hint && end > hint.lineCount ? `File chỉ có ${hint.lineCount} dòng.`
    : end - start >= 200 ? 'Chọn tối đa 200 dòng.' : ''
  const canSend = seconds === 0 && !busy && !importsOnly && !invalid && preview?.providerAvailable && consent && !result

  useEffect(() => {
    if (result) focusRegion('review-result')
    else if (preview) focusRegion('preview-title')
  }, [preview, result])

  function select(from: number, to: number) {
    onSelect(Number.isInteger(from) && Number.isInteger(to) && from >= 1 && to >= from &&
      to - from < 200 && (!hint || to <= hint.lineCount) ? { start: from, end: to } : undefined)
    setStart(from)
    setEnd(to)
    setPreview(null)
    setConsent(false)
    setRetry(false)
    setResult(null)
    setError('')
  }

  async function run(review: boolean) {
    if (busy || invalid || (review && !canSend)) return
    setBusy(true)
    setRetry(false)
    setError('')
    setResult(null)
    try {
      if (review && preview) {
        const response = await send<Row>(`${root}/ai-reviews`, 'POST',
          { startLine: start, endLine: end, contextHash: preview.contextHash, consent }, 40000)
        setResult(response)
      } else {
        setPreview(null)
        setConsent(false)
        setPreview(await send<Preview>(`${root}/ai-review-preview`, 'POST', { startLine: start, endLine: end }))
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONTEXT_CHANGED_PREVIEW_AGAIN') {
        setPreview(null)
        setConsent(false)
      }
      if (review && e instanceof ApiError && ['RATE_LIMITED', 'PROVIDER_RATE_LIMITED', 'PROVIDER_UNAVAILABLE'].includes(e.code)) {
        setSeconds(e.retryAfterSeconds)
        setRetry(true)
      }
      setError(e instanceof Error ? e.message : 'AI review thất bại.')
    } finally {
      setBusy(false)
    }
  }

  const current = result ? 3 : preview ? 2 : 1
  return (
    <>
      <ol className="review-steps" aria-label="Quy trình AI review">
        {['Chọn dòng', 'Xác nhận', 'Kết quả'].map((title, i) =>
          <li key={title} aria-current={i + 1 === current ? 'step' : undefined}>{i + 1}. {title}</li>)}
      </ol>
      {hint?.functionName && hint.endLine >= hint.startLine ? (
        <p className="explain">Gợi ý <b>{hint.functionName}</b> · Max CCN {num(hint.maxCcn)} · dòng {hint.startLine}–{hint.endLine}.
          {hint.truncated && ' Đoạn gợi ý chỉ gồm phần đầu của hàm.'}</p>
      ) : <p>Chọn đoạn mã muốn kiểm tra. Chưa xác định được vị trí hàm có Max CCN.</p>}
      <button className="secondary" disabled={busy} onClick={() => {
        if (!invalid) onSelect({ start, end })
        onCode()
      }}>Chọn trên mã nguồn</button>
      <div className="range-inputs">
        <label>Từ dòng<input type="number" inputMode="numeric" min={1} max={hint?.lineCount} value={start || ''}
          disabled={busy} onChange={e => select(Number(e.target.value), end)} /></label>
        <label>Đến dòng<input type="number" inputMode="numeric" min={start || 1} max={hint?.lineCount} value={end || ''}
          disabled={busy} onChange={e => select(start, Number(e.target.value))} /></label>
        {changed && <button className="text-button" disabled={busy}
          onClick={() => select(hint.startLine, hint.endLine)}>Đặt lại</button>}
      </div>
      <p className="muted">{hint && `File có ${hint.lineCount} dòng · `}Tối đa 200 dòng và 8 KB. Xem trước chưa gửi đến AI.</p>
      {invalid && <p role="alert" className="invalid">{invalid}</p>}
      <button className={preview ? 'secondary' : ''} disabled={busy || !!invalid} onClick={() => void run(false)}>
        {busy && !preview ? 'Đang tạo bản xem trước…' : 'Xem trước dữ liệu gửi'}
      </button>
      {preview && (
        <div className="review-preview">
          <h3 id="preview-title" tabIndex={-1}>Dữ liệu sẽ gửi · #{preview.context.snapshotId} · {preview.context.headSha.slice(0, 8)}</h3>
          <div id="review-E1" tabIndex={-1}>
            <p><b>E1 · Chỉ số tại snapshot</b></p>
            <dl className="review-metrics">
              {[['Hotspot', 'hotspotScore'], ['Max CCN', 'maxCcn'], ['Churn', 'churn'], ['HHI', 'hhi'],
                ['Tần suất', 'changeFrequency'], ['CCN TB', 'avgCcn'], ['Số hàm', 'functionCount'], ['NLOC', 'nloc']]
                .map(([name, key]) => (
                  <div key={key}><dt>{name}</dt><dd>{num(preview.context.metrics[key])}</dd></div>
                ))}
            </dl>
          </div>
          <div id="review-E2" tabIndex={-1}>
            {preview.context.excerpts.map(e => (
              <div key={e.startLine}>
                <p><b>E2 · Mã nguồn</b> · <WrapName value={e.path} /> · dòng {e.startLine}–{e.endLine}</p>
                <CodeExcerpt start={e.startLine} content={e.content} />
              </div>
            ))}
          </div>
          {preview.localAnalysis && !result && (
            <ReviewAnalysis value={preview.localAnalysis} fallback={!preview.providerAvailable || !!error} />
          )}
          {preview.localAnalysis && !result && preview.selectedVersion && <p className="muted">
            {preview.selectedVersion === 'V51' ? 'V5.1 · Đề xuất ca thử và đối chiếu nhánh khi đủ dữ liệu.'
              : 'V5 · Đề xuất ca thử theo đoạn mã.'}
          </p>}
          <details className="context-hash">
            <summary>Toàn bộ dữ liệu và mã xác thực SHA-256</summary>
            <code>{preview.contextHash}</code>
            <Json value={preview.context} />
          </details>
          {importsOnly && (
            <p className="explain" role="alert">
              Đoạn mã chỉ có khai báo gói, import, chú thích hoặc dòng trống. Hãy chọn phần thân hàm để kiểm tra logic.
              {changed && hint.functionName &&
                <button className="text-button" onClick={() => select(hint.startLine, hint.endLine)}>Chọn lại {hint.functionName}</button>}
            </p>
          )}
          {!preview.providerAvailable && <p className="explain" role="status">Máy chủ chưa cấu hình nhà cung cấp AI. Dữ liệu xem trước chưa được gửi ra ngoài.</p>}
          {!result && !importsOnly && <>
            <label className="consent">
              <input type="checkbox" checked={consent} disabled={busy || !preview.providerAvailable}
                onChange={e => setConsent(e.target.checked)} />
              <span>Tôi đồng ý gửi đoạn mã, chỉ số{preview.localAnalysis && ', phân tích cấu trúc, gợi ý đầu vào (không gửi đáp án)'} và thông tin snapshot đã xem trước đến {preview.providerName || 'nhà cung cấp AI'}.{preview.localAnalysis && ' Có thể thử lại một lần khi gặp lỗi tạm thời.'}</span>
            </label>
            <button disabled={!canSend} onClick={() => void run(true)}>
              {busy ? 'Đang chờ kết quả…' : seconds > 0 ? `Thử lại sau ${seconds} giây`
                : retry ? 'Thử lại AI review' : 'Gửi yêu cầu AI review'}
            </button>
            {retry && <p className="muted" role="status">Đã giữ đoạn mã và xác nhận của bạn. Chỉ gửi lại khi bạn bấm thử lại.</p>}
          </>}
        </div>
      )}
      <Failure message={error} />
      {error && preview?.localAnalysis && <p className="explain" role="status">
        Bạn vẫn có thể xem phân tích tĩnh phía trên hoặc chọn lại đoạn mã.
      </p>}
      {result && preview && <ReviewResult location={location} value={result} context={preview.context} />}
    </>
  )
}

function EvidenceLink({ id }: { id: string }) {
  return <button className="text-button" onClick={() => focusRegion(`review-${id}`)}>{id} ↑</button>
}

function ReviewResult({ location, value, context }: { location: SourceLocation; value: Row; context: Preview['context'] }) {
  const { metrics, excerpts } = context
  const root = location.root
  const report = value.result as Findings
  if (Array.isArray(report.findings)) return (
    <FindingReport location={location} excerpt={excerpts[0]?.content ?? ''} value={report} reviewId={String(value.reviewId ?? '')}
      metadata={value.metadata as Row} />
  )
  const checked = (value.metadata as Row | undefined)?.checkedMetricClaims
  const output = value.result as {
    riskSummary?: string
    evidence?: { evidenceId: string; explanation: string }[]
    reviewChecklist?: { text: string; evidenceIds: string[] }[]
    refactorSuggestions?: { text: string; evidenceIds: string[] }[]
    limitations?: string[]
  }
  return (
    <article className="ai-result-card">
      <h3 tabIndex={-1} id="review-result">Kết quả AI Review</h3>
      <p className="muted">Nội dung do AI tạo. Max CCN là giá trị cao nhất trong file. Đoạn đã chọn có thể thuộc hàm khác.
        {metrics.changeFrequency === 1 && ' Trong kỳ chỉ có một commit sửa file, chưa đủ để kết luận file thay đổi thường xuyên.'}</p>
      {typeof checked === 'number' && (
        <p className="explain">{checked > 0
          ? `Đã đối chiếu ${checked} lần trích số đo với snapshot.`
          : 'Chưa nhận diện được số đo cụ thể để đối chiếu.'} Các nhận định về logic vẫn cần kiểm tra thủ công.</p>
      )}
      <h4>Nhận xét rủi ro</h4>
      <p>{output.riskSummary}</p>
      <h4>Bằng chứng</h4>
      <ul>
        {output.evidence?.map((e) => (
          <li key={e.evidenceId}>
            <EvidenceLink id={e.evidenceId} /> {e.explanation}
          </li>
        ))}
      </ul>
      {!!output.reviewChecklist?.length && <h4>Điểm cần kiểm tra</h4>}
      <ul>
        {output.reviewChecklist?.map((a, i) => (
          <li key={i}>
            {a.text} {a.evidenceIds.map(id => <EvidenceLink key={id} id={id} />)}
          </li>
        ))}
      </ul>
      {!!output.refactorSuggestions?.length && <h4>Gợi ý cải tiến mã</h4>}
      <ul>
        {output.refactorSuggestions?.map((a, i) => (
          <li key={i}>
            {a.text} {a.evidenceIds.map(id => <EvidenceLink key={id} id={id} />)}
          </li>
        ))}
      </ul>
      {!!output.limitations?.length && <h4>Giới hạn</h4>}
      <ul>
        {output.limitations?.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      {typeof value.reviewId === 'string' && (
        <ReviewFeedback key={value.reviewId} path={`${root}/ai-reviews/${value.reviewId}/feedback`} />
      )}
      <details>
        <summary>Thông tin truy vết kết quả AI</summary>
        <Json value={value.metadata} />
      </details>
    </article>
  )
}
