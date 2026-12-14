import { useEffect, useRef, useState } from 'react'
import { send } from '../api'
import { focusRegion } from './analysis'
import type { Row } from './analysis'
import { CodeViewer } from './CodeViewer'
import type { SourceLocation } from './CodeViewer'
import { Json } from './Panels'
import { Assumption, Prediction, ReviewAnalysis, VerdictLabel } from './ReviewAnalysis'
import type { Analysis, Verification, StatementCheck } from './ReviewAnalysis'
import './FindingReport.css'

const categories = {
  VALIDATION: 'Kiểm tra dữ liệu',
  LOGIC: 'Logic',
  ERROR_HANDLING: 'Xử lý lỗi',
  MAINTAINABILITY: 'Bảo trì',
  PERFORMANCE: 'Hiệu năng',
  TESTING: 'Kiểm thử',
}
const levels = { HIGH: 'cao', MEDIUM: 'vừa', LOW: 'thấp' }

type Finding = {
  title: string
  category: keyof typeof categories
  priority: keyof typeof levels
  confidence: keyof typeof levels
  codeReference: string
  startLine: number
  endLine: number
  observation: string
  potentialImpact: string
  recommendation: string
  testCases: { input: string; expected: string; conditionTrue?: boolean | null }[]
  evidenceIds: string[]
}

export type Findings = {
  riskSummary: string
  findings: Finding[]
  omittedCount: number
  limitations: string[]
  checks?: Verification[]
  analysis?: Analysis
}

type Props = { location: SourceLocation; excerpt: string; value: Findings; metadata?: Row; reviewId: string }

// These are prompts for manual checks, never claims that an assertion is right or wrong.
function TestCaution({ excerpt, expected }: { excerpt: string; expected: string }) {
  const outside = expected.match(/\b[A-Z][\w$]*(?:Exception|Error)\b/g)?.find(name => !excerpt.includes(name))
  const time = expected.match(/\b\d+(?:[.,]\d+)?\s*(?:ms|milliseconds?|giây|seconds?)\b/iu)?.[0]
  const unverifiedTime = time && !excerpt.includes(time)
  if (!outside && !unverifiedTime) return null
  return <p className="case-caution">
    {outside && <>Đoạn mã không nêu tên <code>{outside}</code>. Kiểm tra kiểu lỗi thực tế trước khi viết test. </>}
    {unverifiedTime && <>Mốc {time} do AI đề xuất. Hãy đối chiếu với yêu cầu hiệu năng của dự án.</>}
  </p>
}

function StatementResult({ value }: { value: StatementCheck }) {
  const { status, predicted, actual } = value
  return (
    <div className="statement-check" data-match={status}>
      <strong>{status === 'MATCH' ? 'Khớp câu lệnh đầu tiên' : status === 'DIFFERENT'
        ? 'Câu lệnh khác mã nguồn' : 'Chưa đối chiếu được câu lệnh'}</strong>
      {status !== 'MATCH' && <p>AI dự đoán <code>{predicted}</code></p>}
      {actual && <p>Dòng {actual.line} · <code>{actual.code}</code></p>}
    </div>
  )
}

export function FindingReport({ location, excerpt, value, metadata, reviewId }: Props) {
  const [source, setSource] = useState<Finding>()
  const { findings, limitations, omittedCount, checks, analysis } = value
  const decisions = checks?.flatMap(c => c.cases) ?? []
  const v51 = metadata?.promptVersion === 'ai-review/v5.1'
  const stepDiffers = (index: number) => checks?.[index]?.cases.some(c => c.statement?.status === 'DIFFERENT')
  const compared = decisions.filter(c => c.statement?.actual)
  const differences = compared.filter(c => c.statement?.status === 'DIFFERENT').length
  const verified = decisions.filter(c => c.verdict === 'VERIFIED').length
  const conflicts = decisions.filter(c => c.verdict === 'CONTRADICTED').length
  function jumpToConflict() {
    const at = checks?.findIndex(check => check.verdict === 'CONTRADICTED') ?? -1
    const card = document.getElementById(`review-item-${at}`) as HTMLDetailsElement | null
    if (!card) return
    card.open = true
    const tests = card.querySelector<HTMLDetailsElement>('.test-cases')
    if (tests) tests.open = true
    const conflict = card.querySelector<HTMLElement>('.case-verdict [data-status="CONTRADICTED"]')?.closest('li')
    conflict?.focus({ preventScroll: true })
    conflict?.scrollIntoView({ block: 'center' })
  }
  const cases = findings.reduce((sum, item) => sum + item.testCases.length, 0)
  const endpoint = reviewId && `${location.root}/ai-reviews/${reviewId}`
  const claims = Number(metadata?.checkedMetricClaims)
  return (
    <article className="ai-result-card findings">
      <div className="finding-top">
        <h3 tabIndex={-1} id="review-result">Kết quả AI Review</h3>
        <small>{v51 ? 'V5.1' : analysis ? 'V5' : 'V4'} · {String(metadata?.providerName || 'AI')}
          {metadata?.providerAttempts === 2 && ' · Đã thử lại 1 lần'}</small>
      </div>
      <p className="review-count">{findings.length} điểm cần kiểm tra · {cases} ca kiểm thử</p>
      {analysis && <>
        {!!cases && <div className="case-overview">
          <span>{verified} khớp nhánh</span><span>{cases - verified - conflicts} cần xác minh</span>
          {conflicts > 0 && <button type="button" className="text-button" onClick={jumpToConflict}>Xem {conflicts} mâu thuẫn ↓</button>}
        </div>}
        {!!compared.length && <p className="statement-overview">
          Câu lệnh đầu tiên · {compared.length - differences} khớp
          {differences > 0 && <strong> · {differences} khác mã nguồn</strong>}
        </p>}
        {findings.length ? <details className="analysis-summary">
          <summary>Đối chiếu với Java và Git</summary>
          <ReviewAnalysis value={analysis} />
        </details> : <ReviewAnalysis value={analysis} fallback />}
      </>}
      {findings.length ? <p>{value.riskSummary}</p> : <p className="explain" role="status">
        {omittedCount > 0 ? 'Chưa có nhận xét đủ căn cứ. Hãy chọn thêm ngữ cảnh quanh nhánh cần kiểm tra.'
          : 'AI chưa thấy điểm đáng chú ý trong đoạn đã chọn. Kết quả này không đảm bảo mã không có lỗi.'}
      </p>}
      {omittedCount > 0 && <p className="muted">{omittedCount} nhận xét bị ẩn do trùng lặp, thiếu dẫn chứng rõ ràng hoặc ca kiểm thử quá chung.</p>}
      <p className="muted">{analysis
        ? v51 ? 'Đối chiếu hướng if và nguyên văn câu lệnh trực tiếp khi đủ dữ liệu. Chưa chạy test hay xác nhận kết quả nghiệp vụ.'
          : 'Chỉ đối chiếu hướng đi của nhánh if. Các ca thử chưa chạy và diễn giải của AI cần kiểm tra riêng.'
        : 'Dòng dẫn chứng đã được đối chiếu với mã nguồn. Ca kiểm thử do AI đề xuất, chưa chạy.'}
        {claims > 0 && ` Đã đối chiếu ${claims} lần trích số đo toàn file.`}</p>
      {findings.map((item, i) => (
        <details id={`review-item-${i}`} className="finding" key={i} open={i === 0 || checks?.[i]?.verdict === 'CONTRADICTED' || stepDiffers(i)} data-priority={item.priority}>
          <summary>
            <span className="finding-tags">
              <span>Ưu tiên {levels[item.priority]}</span>
              {checks?.[i] && <VerdictLabel value={checks[i].verdict} />}
              {stepDiffers(i) && <span className="validation-state" data-status="CONTRADICTED">Lệnh khác dự đoán</span>}
              {categories[item.category]} · Dòng {item.startLine}
            </span>
            <strong>{item.title}</strong>
          </summary>
          <div className="finding-body">
            <button className="reference-link" onClick={() => setSource(item)}>
              <code>{item.codeReference}</code>
              <span>Xem dòng {item.startLine} ↗</span>
            </button>
            {checks?.[i]?.verdict === 'CONTRADICTED' && <p className="conflict-note">
              Dự đoán của AI trái với điều kiện trong mã. Xem phần đối chiếu ở ca thử trước khi dùng nhận xét này.
            </p>}
            <dl>
              <dt>{analysis ? 'AI diễn giải' : 'Hành vi trong mã'}</dt><dd>{item.observation}</dd>
              <dt>Ảnh hưởng có thể xảy ra</dt><dd>{item.potentialImpact}</dd>
              <dt>Cách kiểm chứng</dt><dd>{item.recommendation}</dd>
            </dl>
            <div className="muted evidence-jump">
              <span>Mức tự tin của AI {levels[item.confidence]} ·</span>
              {item.evidenceIds.map(id => (
                <button key={id} className="text-button" onClick={() => focusRegion(`review-${id}`)}>
                  {id === 'E1' ? 'E1 · Chỉ số' : 'E2 · Đoạn mã'} ↑
                </button>
              ))}
            </div>
            <details className="test-cases" open={checks?.[i]?.verdict === 'CONTRADICTED' || stepDiffers(i)}>
              <summary>{item.testCases.length} ca kiểm thử đề xuất</summary>
              <ol>
                {item.testCases.map((test, n) => (
                  <li key={n} tabIndex={checks?.[i]?.cases[n]?.verdict === 'CONTRADICTED' ? -1 : undefined}>
                    <strong>Đầu vào {n + 1}</strong><p>{analysis ? <Assumption input={test.input} /> : test.input}</p>
                    <strong>{analysis ? 'Kết quả AI dự đoán' : 'Kết quả cần xác minh'}</strong>
                    <p>{analysis ? <Prediction value={test.expected} /> : test.expected}</p>
                    {typeof test.conditionTrue === 'boolean' && <p className="branch-prediction">
                      <strong>Dự đoán nhánh</strong> · {test.conditionTrue ? 'Đi vào thân if' : 'Bỏ qua thân if'}
                    </p>}
                    {checks?.[i]?.cases[n] && <div className="case-verdict">
                      <VerdictLabel value={checks[i].cases[n].verdict} />
                      <p>{checks[i].cases[n].explanation}</p>
                      {checks[i].cases[n].statement && <StatementResult value={checks[i].cases[n].statement} />}
                    </div>}
                    <TestCaution excerpt={excerpt} expected={test.expected} />
                  </li>
                ))}
              </ol>
            </details>
            {endpoint && <ReviewFeedback path={`${endpoint}/findings/${i}/feedback`} number={i+1} />}
          </div>
        </details>
      ))}
      <h4>Giới hạn của kết quả</h4>
      <ul>{limitations.map((s, i) => <li key={i}>{s}</li>)}</ul>
      {!findings.length && endpoint && <ReviewFeedback path={endpoint + '/feedback'} />}
      <details>
        <summary>Thông tin truy vết kết quả AI</summary>
        <Json value={metadata} />
      </details>
      {source && <Reference location={location} finding={source} close={() => setSource(undefined)} />}
    </article>
  )
}

// Keep the current result, open cards, feedback and scroll position mounted under the native dialog.
function Reference({ location, finding, close }: {
  location: SourceLocation
  finding: Finding
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    el.showModal()
    return () => {
      el.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog className="reference-dialog" ref={dialog} aria-labelledby="source-title" onCancel={close}>
      <header>
        <h3 id="source-title">{location.path.split('/').at(-1)} · Dòng {finding.startLine}</h3>
        <button className="secondary" onClick={close}>Quay lại</button>
      </header>
      <CodeViewer {...location} inspect range={{ start: finding.startLine, end: finding.endLine }} />
    </dialog>
  )
}

const ratings = [
  ['HELPFUL', 'Hữu ích'],
  ['INACCURATE', 'Chưa chính xác'],
  ['NEEDS_CONTEXT', 'Thiếu ngữ cảnh'],
] as const

export function ReviewFeedback({ path, number }: { path: string; number?: number }) {
  const [rating, setRating] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  async function rate(next: string) {
    if (saving || next === rating) return
    setSaving(true)
    setError('')
    try {
      await send(path, 'PUT', { rating: next })
      setRating(next)
    } catch {
      setError('Chưa lưu được đánh giá. Hãy chọn lại để thử lần nữa.')
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className="review-feedback" aria-label={number ? `Đánh giá nhận xét ${number}` : 'Đánh giá kết quả AI'}>
      <h4>Bạn thấy nhận xét này thế nào?</h4>
      <div>
        {ratings.map(([key, title]) => (
          <button key={key} className="secondary" aria-pressed={rating === key}
            disabled={saving} onClick={() => void rate(key)}>{title}</button>
        ))}
      </div>
      {error ? <p role="alert" className="invalid">{error}</p> :
        <small role="status">{saving ? 'Đang lưu…' : rating ? 'Đã lưu. Bạn có thể đổi đánh giá.' :
          'Chỉ lưu lựa chọn của bạn. Không gửi lại mã đến AI.'}</small>}
    </section>
  )
}
