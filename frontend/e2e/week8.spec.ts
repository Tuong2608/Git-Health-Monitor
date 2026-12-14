import { test, expect } from '@playwright/test'
import type { Page } from '@playwright/test'

// Deliberately labelled browser fixtures. Live Git/PostgreSQL evidence is recorded separately.
const repository = { id: 1, url: 'https://github.com/fixture/week8', owner: 'fixture', name: 'week8', createdAt: '2026-11-05T00:00:00Z' }
const snapshot = { id: 2, repositoryId: 1, headSha: 'a'.repeat(40), windowStart: '2026-05-01T00:00:00Z', windowEnd: '2026-11-01T00:00:00Z', configVersion: 'metric-v1', configHash: 'config-a', commitCount: 10, evaluationStatus: 'COMPLETE', summary: { coverageComplete: true, qualityFlags: [] as string[] }, truncated: false }
const file = { fileId: 11, pathAtSnapshot: 'src/Order.java', changeFrequency: 10, churn: 100, maxCcn: 3, hotspotScore: .8, hhi: .5, evidenceAvailable: true }
async function setup(page: Page, provider = true, current = snapshot) {
  let status = 'OPEN'
  const mutations: { path: string; body: Record<string, unknown> }[] = []
  await page.route('https://fonts.**/**', route => route.abort())
  await page.route('**/api/**', async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname
    const body = req.method() === 'GET' ? {} : req.postDataJSON() as Record<string, unknown>
    if (req.method() !== 'GET') mutations.push({ path, body })
    const collection = (items: unknown[]) => ({ items, page: 0, size: 20, hasNext: false })
    let response: unknown = {}
    if (path === '/api/repositories/overview') response = [repository]
    else if (path.endsWith('/analysis-capabilities')) response = { canAnalyze: true, writesEnabled: true }
    else if (path.endsWith('/analyses')) response = { jobId: 5, status: 'QUEUED' }
    else if (path.endsWith('/jobs')) response = collection([{ id: 5, status: 'FAILED', errorCode: 'ANALYSIS_FAILED' }])
    else if (path.endsWith('/retry')) response = { jobId: 6, status: 'QUEUED', retryOf: 5 }
    else if (path.endsWith('/snapshots')) response = collection([current, { ...snapshot, id: 1 }])
    else if (path.endsWith('/hotspots')) response = collection([file, { ...file, fileId: 12, pathAtSnapshot: 'src/Unknown.java', hotspotScore: null, maxCcn: null, unavailableReason: 'CCN_UNAVAILABLE' }])
    else if (path.endsWith('/files/11')) response = file
    else if (path.endsWith('/files/12')) response = { ...file, fileId: 12, pathAtSnapshot: 'src/Unknown.java', hotspotScore: null, maxCcn: null, unavailableReason: 'CCN_UNAVAILABLE' }
    else if (path.endsWith('/contributions')) response = collection([{ contributorId: 7, displayName: 'Dev', additions: 75, deletions: 25, share: 1 }])
    else if (path.endsWith('/evidence')) response = collection([{ evidenceIndex: 0, evidence: { commitSha: 'b'.repeat(40) } }])
    else if (path.endsWith('/couplings')) response = collection([{ relatedFileId: 13, relatedPath: 'src/OrderDto.java', sharedCommits: 6, fileCommitCount: 10, relatedCommitCount: 8, couplingDegree: .75 }])
    else if (path.endsWith('/trend')) response = collection([{ ...snapshot, snapshotId: 1, ...file, hotspotScore: 0, coverageComplete: true }, { ...snapshot, snapshotId: 2, ...file, coverageComplete: true }])
    else if (path.endsWith('/snapshot-comparison')) return route.fulfill({ status: 409, json: { detail: 'SNAPSHOTS_NOT_COMPARABLE_CONFIG' } })
    else if (path.endsWith('/monitoring')) response = { monitoringEnabled: false, intervalMinutes: 1440, monitoringVersion: 3, nextScanAt: null }
    else if (path.endsWith('/alert-rules')) response = collection([{ id: 7, type: 'STRONG_COUPLING', parameters: { threshold: .5, minShared: 5 }, enabled: true, version: 2 }])
    else if (path.endsWith('/alerts')) response = collection([{ id: 8, status, snapshotId: 2, observedValue: .8, threshold: .5, evidence: { sharedCommits: 6 } }])
    else if (path === '/api/alerts/8') { status = String(body.status); response = { status } }
    else if (path.endsWith('/ai-review-range')) response = { lineCount: 34, startLine: 3, endLine: 7, functionName: 'calculate', maxCcn: 3 }
    else if (path.endsWith('/ai-review-preview')) response = {
      contextHash: 'preview-hash', providerAvailable: provider, providerName: 'Fixture',
      context: { snapshotId: '2', headSha: snapshot.headSha, metrics: file, excerpts: [{
        path: file.pathAtSnapshot, startLine: body.startLine, endLine: body.endLine,
        content: orderSource.slice(Number(body.startLine) - 1, Number(body.endLine)).join('\n'),
      }] },
    }
    else if (path.endsWith('/ai-reviews')) response = {
      reviewId: '15fe9d2e-3b5e-4682-bd99-b01cc8719f30', aiGenerated: true, metadata: { checkedMetricClaims: 1 },
      result: {
        riskSummary: 'Ví dụ mô phỏng · Xác minh cách tính tổng khi giá trị đầu vào âm.',
        evidence: [{ evidenceId: 'E1', explanation: 'File có maxCcn=3.' }, { evidenceId: 'E2', explanation: 'Nhánh total < 0 trả về 0.' }],
        reviewChecklist: [{ text: 'Kiểm tra kết quả với tổng bằng -1 và 0.', evidenceIds: ['E2'] }],
        limitations: ['Thiếu quy tắc tính tổng cho đơn hoàn tiền.'],
      },
    }
    else if (/\/snapshots\/\d+$/.test(path)) response = path.endsWith('/2') ? current : { ...snapshot, id: 1 }
    else if (path.endsWith('/feedback') && req.method() === 'PUT') response = body
    else if (!path.startsWith('/api/alert-rules/')) return route.fulfill({ status: 404, json: { detail: `Unhandled fixture: ${path}` } })
    return route.fulfill({ status: path.endsWith('/analyses') || path.endsWith('/retry') ? 202 : 200, json: response })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Mở phân tích week8' }).click()
  return mutations
}
async function openFile(page: Page) {
  await expect(page.getByLabel('Snapshot đang xem')).toHaveValue('2')
  await page.getByRole('button', { name: 'src/Order.java', exact: true }).click()
}

test('snapshot, hotspot, null, evidence, coupling and measured zero trend', async ({ page }) => {
  await setup(page); await openFile(page)
  await expect(page.getByRole('heading', { name: 'Order.java' })).toBeVisible()
  await expect(page.getByText('Chưa đo', { exact: true })).toBeVisible()
  await page.getByText('Xem commit chung').click()
  await expect(page.getByRole('link', { name: /bbbbbbbb/ })).toHaveAttribute('href', repository.url + '/commit/' + 'b'.repeat(40))
  await page.getByText('Đóng góp theo tác giả').click()
  await expect(page.getByText('Dev', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'src/Unknown.java', exact: true }).click()
  await expect(page.getByText(/Chưa đo được độ phức tạp/)).toBeVisible()
  await expect(page.getByText('Chưa đo được', { exact: true }).first()).toBeVisible()
  await openFile(page)
  await page.getByRole('button', { name: 'Xu hướng' }).click()
  await expect(page.getByRole('region', { name: 'Xu hướng file' }).getByRole('cell', { name: '0', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'So sánh' }).click()
  await expect(page.getByRole('alert')).toContainText('khác cấu hình')
})
test('job enqueue and retry use backend state', async ({ page }) => {
  const requests = await setup(page)
  await page.getByRole('button', { name: 'Phân tích repository', exact: true }).click()
  await expect.poll(() => requests.some(r => r.path.endsWith('/analyses') && r.body.observationDays === 180)).toBe(true)
  await page.getByRole('button', { name: 'Lịch sử phân tích', exact: true }).click()
  await page.getByRole('button', { name: 'Thử lại', exact: true }).click()
  await expect.poll(() => requests.some(r => r.path === '/api/jobs/5/retry')).toBe(true)
})
test('monitoring preserves versions and alert transitions', async ({ page }) => {
  const requests = await setup(page)
  await page.getByRole('button', { name: 'Giám sát & cảnh báo' }).click()
  await page.getByRole('button', { name: 'Lưu và bật lịch' }).click()
  await expect.poll(() => requests.find(r => r.path.endsWith('/monitoring'))?.body.version).toBe(3)
  await page.getByRole('button', { name: 'Tắt quy tắc #7' }).click()
  await expect.poll(() => requests.find(r => r.path === '/api/alert-rules/7')?.body.version).toBe(2)
  await page.getByRole('button', { name: 'Đã xem #8' }).click()
  await expect(page.locator('.alert-head').getByText('Đã xem')).toBeVisible()
  await page.getByRole('button', { name: 'Đóng #8' }).click()
  await expect(page.locator('.alert-head').getByText('Đã đóng')).toBeVisible()
})
test('AI requires preview-bound consent and clears it on range change', async ({ page }) => {
  const requests = await setup(page); await openFile(page)
  await page.getByRole('button', { name: 'AI Review', exact: true }).click()
  await expect(page.getByLabel('Từ dòng')).toHaveValue('3')
  await expect(page.getByLabel('Đến dòng')).toHaveValue('7')
  expect(requests).toHaveLength(0)
  await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).click()
  const submit = page.getByRole('button', { name: 'Gửi yêu cầu AI review' })
  await expect(submit).toBeDisabled()
  await page.getByRole('checkbox').check()
  await page.getByLabel('Đến dòng').fill('10')
  await expect(submit).toHaveCount(0)
  await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).click()
  await page.getByRole('checkbox').check(); await submit.click()
  await expect.poll(() => requests.find(r => r.path.endsWith('/ai-reviews'))?.body).toEqual({ startLine: 3, endLine: 10, consent: true, contextHash: 'preview-hash' })
  await expect(page.getByText(/Nội dung do AI tạo/)).toBeVisible()
  await page.getByRole('button', { name: 'E2 ↑' }).first().click()
  await expect(page.locator('#review-E2')).toBeFocused()
})
test('missing provider stays explicit and mobile layout fits', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await setup(page, false); await openFile(page)
  await page.getByRole('button', { name: 'AI Review', exact: true }).click()
  // Exercise a wider Linux-like fallback font as well as the host's system font.
  await page.addStyleTag({ content: ':root { font-family: Arial, sans-serif; }' })
  await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).click()
  await expect(page.getByText('Máy chủ chưa cấu hình nhà cung cấp AI. Dữ liệu xem trước chưa được gửi ra ngoài.')).toBeVisible()
  await expect(page.getByRole('checkbox')).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Gửi yêu cầu AI review' })).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/week8-mobile-fixture.png', fullPage: true })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'test-results/week8-desktop-fixture.png', fullPage: true })
})
test('stale snapshot response is ignored after changing selection', async ({ page }) => {
  await setup(page)
  await page.route('**/api/snapshots/1', async route => { await new Promise(resolve => setTimeout(resolve, 600)); await route.fulfill({ json: { ...snapshot, id: 1, headSha: 'OLD_RESPONSE' } }) })
  await page.getByLabel('Snapshot đang xem').selectOption('1')
  await page.getByLabel('Snapshot đang xem').selectOption('2')
  await expect(page.getByText('HEAD aaaaaaaa')).toBeVisible()
  await page.waitForTimeout(800)
  await expect(page.getByText('OLD_RESPONSE', { exact: false })).toHaveCount(0)
})

test('week 11 RQ3 UI guidance exposes metric formulas, AI 3-step contextHash and coverage explanation', async ({ page }) => {
  await setup(page, true, { ...snapshot, summary: { coverageComplete: false, qualityFlags: ['LINEAGE_AMBIGUOUS'] } })
  await openFile(page)
  await page.getByText('Thiếu dữ liệu', { exact: true }).click()
  await expect(page.getByText(/LINEAGE_AMBIGUOUS/).first()).toBeVisible()
  await page.getByText('Đọc các chỉ số như thế nào?').click()
  await expect(page.getByText('Hotspot = √(P_change × P_complexity)', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'AI Review', exact: true }).click()
  await expect(page.getByLabel('Quy trình AI review').getByRole('listitem')).toHaveCount(3)
  await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).click()
  await page.getByText(/Toàn bộ dữ liệu và mã xác thực SHA-256/).click()
  await expect(page.locator('.context-hash code')).toHaveText('preview-hash')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: 'test-results/week11-after-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/week11-after-mobile.png', fullPage: true })
})

test('live published snapshot opens through React with no API mocks', async ({ page }) => {
  test.skip(!process.env.GHM_WEEK8_LIVE, 'Requires a completed public-repository analysis in the disposable live database')
  await page.goto('/')
  await page.getByRole('button', { name: `Mở phân tích ${process.env.GHM_WEEK8_LIVE}` }).click()
  await expect(page.getByLabel('Snapshot đang xem')).toBeVisible()
  const list = page.getByRole('region', { name: 'Điểm nóng', exact: true })
  await expect(list.getByRole('listitem').first()).toBeVisible()
  await list.getByRole('button', { name: /\.java$/ }).first().click()
  await expect(page.getByRole('region', { name: 'Chi tiết file', exact: true })).toBeVisible()
  await page.screenshot({ path: 'test-results/week8-live-desktop.png', fullPage: true })
  await page.setViewportSize({ width: 375, height: 812 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await page.screenshot({ path: 'test-results/week8-live-mobile.png', fullPage: true })
})

test('conflict requires a fresh preview, including a new consent', async ({ page }) => {
  const requests = await setup(page)
  await page.route('**/ai-reviews', route =>
    route.fulfill({ status: 409, json: { code: 'CONTEXT_CHANGED_PREVIEW_AGAIN' } }))
  await page.getByRole('button', { name: 'AI Review src/Order.java' }).click()
  await page.getByLabel('Đến dòng').fill('35')
  const preview = page.getByRole('button', { name: 'Xem trước dữ liệu gửi' })
  await expect(preview).toBeDisabled()
  await page.getByRole('button', { name: 'Đặt lại' }).click()
  await preview.click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Gửi yêu cầu AI review' }).click()
  await expect(page.getByRole('alert')).toContainText('Hãy xem trước và đồng ý lại')
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await preview.click()
  await expect(page.getByRole('checkbox')).not.toBeChecked()
  expect(requests.filter(r => r.path.endsWith('/ai-review-preview'))).toHaveLength(2)
})

test('comparison prechecks, signed changes and detail navigation at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await setup(page)
  let calls = 0
  await page.route('**/snapshot-comparison?**', route => {
    calls++
    return route.fulfill({ json: { page: 0, size: 20, hasNext: false, items: [
      { fileId: 11, beforePath: 'src/Before.java', afterPath: file.pathAtSnapshot, state: 'CHANGED',
        metrics: { hotspotScore: { before: 0, after: 0.8, absoluteDelta: 0.8, relativeDelta: null, reason: 'BASE_ZERO' } } },
      { fileId: 12, beforePath: 'src/Unknown.java', afterPath: null, state: 'REMOVED',
        metrics: { hotspotScore: { before: null, after: null, absoluteDelta: null, reason: 'UNAVAILABLE' } } },
    ] } })
  })
  await page.getByRole('button', { name: 'So sánh' }).click()
  await expect(page.getByText(/1 tăng · 0 giảm · 0 giữ nguyên · 1 chưa so được/)).toBeVisible()
  const initialCalls = calls // StrictMode may also start and abort a first request in development.
  await page.getByLabel('Mốc gốc').selectOption('2')
  await expect(page.getByRole('alert')).toContainText('cùng một mốc')
  await page.getByLabel('Mốc mới').selectOption('1')
  await expect(page.getByRole('alert')).toContainText('phải cũ hơn')
  expect(calls).toBe(initialCalls)
  await page.getByRole('button', { name: /Đổi chiều/ }).click()
  await page.locator('summary').filter({ hasText: 'Order.java' }).click()
  await expect(page.getByText(/Mốc gốc bằng 0/)).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByRole('button', { name: 'Mở file tại #2' }).click()
  await expect(page.getByRole('heading', { name: 'Order.java' })).toBeVisible()
  await page.goBack()
  await expect(page.getByLabel('Mốc gốc')).toHaveValue('1')
})

test('mobile file list, ranking, deep selection and Back retain the page', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await setup(page)
  await page.route('**/hotspots?**', route => {
    const index = Number(new URL(route.request().url()).searchParams.get('page'))
    return route.fulfill({ json: { page: index, size: 5, hasNext: index === 0, items: index === 0
      ? [1,2,3,4,5].map(i => ({ ...file, fileId: i, pathAtSnapshot: 'src/' + 'LongName'.repeat(6) + i + '.java' })) : [file] } })
  })
  await page.getByRole('button', { name: 'Tải lại dữ liệu' }).click()
  const next = page.getByRole('button', { name: 'Sau', exact: true })
  await expect(next).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await next.click()
  const pick = page.getByRole('button', { name: file.pathAtSnapshot, exact: true })
  await expect(pick).toContainText('#6')
  await pick.click()
  await expect(page.getByRole('heading', { name: 'Vì sao đứng thứ 6?' })).toBeVisible()
  await expect(pick).not.toBeVisible()
  await page.getByRole('button', { name: '← Danh sách file' }).click()
  await expect(pick).toBeVisible()
  await page.getByRole('button', { name: 'AI Review src/Order.java' }).click()
  await expect(page.getByLabel('Từ dòng')).toBeVisible()
  await page.goBack()
  await expect(pick).toBeVisible()
  await expect(page.getByText('Trang 2')).toBeVisible()
})

test('an import-only excerpt offers the measured function and cannot be submitted', async ({ page }) => {
  await setup(page)
  await page.route('**/ai-review-preview', route => route.fulfill({ json: {
    providerAvailable: true, contextHash: 'imports', context: {
      headSha: snapshot.headSha, snapshotId: '2', metrics: file,
      excerpts: [{ path: file.pathAtSnapshot, startLine: 1, endLine: 2, content: '/* Copyright\n * terms\n */\npackage shop;\nimport java.util.List;\n/** Summary' }],
    },
  } }))
  await page.getByRole('button', { name: 'AI Review src/Order.java' }).click()
  await page.getByLabel('Từ dòng').fill('1')
  await page.getByLabel('Đến dòng').fill('2')
  await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).click()
  await expect(page.getByRole('alert')).toContainText('phần thân hàm')
  await expect(page.getByRole('checkbox')).toHaveCount(0)
  await page.getByRole('button', { name: 'Chọn lại calculate' }).click()
  await expect(page.getByLabel('Từ dòng')).toHaveValue('3')
  await expect(page.getByLabel('Đến dòng')).toHaveValue('7')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('incomplete coverage blocks comparison and links back to the snapshot', async ({ page }) => {
  await setup(page, true, { ...snapshot, summary: { coverageComplete: false, qualityFlags: [] } })
  const calls: string[] = []
  page.on('request', req => { if (req.url().includes('snapshot-comparison')) calls.push(req.url()) })
  await page.getByRole('button', { name: 'So sánh' }).click()
  await expect(page.getByRole('alert')).toContainText('Snapshot #2 thiếu dữ liệu')
  await page.getByRole('button', { name: 'Mở snapshot #2' }).click()
  await expect(page.getByText('Thiếu dữ liệu', { exact: true })).toBeVisible()
  expect(calls).toHaveLength(0)
})

test('disabled AI is explained without offering a broken preview action', async ({ page }) => {
  const requests = await setup(page)
  await page.route('**/ai-review-range', route =>
    route.fulfill({ status: 403, json: { code: 'AI_REVIEW_DISABLED' } }))
  await page.getByRole('button', { name: 'AI Review src/Order.java' }).click()
  await expect(page.getByText('Máy chủ chưa bật chức năng AI review.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Xem trước dữ liệu gửi' })).toHaveCount(0)
  expect(requests).toHaveLength(0)
})

test('320px composes decimal filters and restores global rank after file navigation', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await setup(page)
  const queries: URLSearchParams[] = []
  await page.route('**/hotspots?**', route => {
    const params = new URL(route.request().url()).searchParams
    queries.push(params)
    return route.fulfill({ json: {
      page: 0, size: 5, hasNext: false,
      items: [{ ...file, hotspotRank: 27, matchCount: 1 }],
    } })
  })
  const search = page.getByRole('searchbox')
  await search.fill('src/Order')
  await page.getByRole('button', { name: 'Lọc', exact: true }).click()
  await page.getByLabel('Xếp giảm dần theo').selectOption('ccn')
  await page.getByLabel('Hotspot ≥').fill('0,7')
  await page.getByLabel('Churn ≥').fill('10')
  await page.getByLabel('Max CCN ≥').fill('2')
  await page.getByLabel('HHI ≥').fill('0.2')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  await page.getByRole('button', { name: 'Áp dụng bộ lọc' }).click()
  await expect(page.getByText('1 file phù hợp')).toBeVisible()
  expect(Object.fromEntries(queries.at(-1)!)).toMatchObject({
    page: '0', q: 'src/Order', sort: 'ccn', minHotspot: '0.7', minChurn: '10', minCcn: '2', minHhi: '0.2',
  })
  await page.getByRole('button', { name: file.pathAtSnapshot, exact: true }).click()
  await expect(page.getByText('Vì sao đứng thứ 27?')).toBeVisible()
  await page.getByRole('button', { name: '← Danh sách file' }).click()
  await expect(search).toHaveValue('src/Order')
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).click()
  await expect(search).toHaveValue('')
  await expect.poll(() => queries.at(-1)?.has('minCcn')).toBe(false)
})

test('mobile AI discards fabricated metric and keeps measured evidence available', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 })
  await setup(page)
  await page.route('**/ai-reviews', route =>
    route.fulfill({ status: 502, json: { code: 'METRIC_MISMATCH', detail: 'Max CCN = 99' } }))
  await page.getByRole('button', { name: 'AI Review src/Order.java' }).click()
  await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Gửi yêu cầu AI review' }).click()
  await expect(page.getByRole('alert')).toContainText('AI trích sai số đo')
  await expect(page.locator('#review-E1')).toContainText('Max CCN3')
  await expect(page.getByText(/Max CCN = 99/)).toHaveCount(0)
  await expect(page.locator('#review-result')).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('comparison preserves page and totals after opening a file and returning', async ({ page }) => {
  await setup(page)
  await page.route('**/snapshot-comparison?**', route => {
    const second = new URL(route.request().url()).searchParams.get('page') === '1'
    return route.fulfill({ json: {
      page: second ? 1 : 0, hasNext: !second, size: 20,
      overview: { increased: 20, decreased: 1, stable: 0, missing: 0, added: 0, removed: 0,
        filesBefore: 21, filesAfter: 21, scoredBefore: 21, scoredAfter: 21, highBefore: 0, highAfter: 1,
        maxCcnBefore: 4, maxCcnAfter: 3, churnBefore: 300, churnAfter: 220 },
      items: [{ fileId: 11, beforePath: file.pathAtSnapshot, afterPath: file.pathAtSnapshot,
        beforeRank: 4, afterRank: 6, state: 'CHANGED',
        metrics: { hotspotScore: { before: 0.7, after: 0.4, absoluteDelta: -0.3 } } }],
    } })
  })
  await page.getByRole('button', { name: 'So sánh' }).click()
  await page.getByRole('button', { name: 'Sau', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('20 tăng · 1 giảm')
  await page.locator('summary').filter({ hasText: 'Order.java' }).click()
  await page.getByRole('button', { name: 'Mở file tại #2' }).click()
  await expect(page.getByRole('heading', { name: 'Order.java' })).toBeVisible()
  await page.goBack()
  await expect(page.getByText('Trang 2')).toBeVisible()
  await expect(page.getByRole('status')).toContainText('20 tăng · 1 giảm')
})

const orderSource = [
  'package shop;',
  'public class Order {',
  '  int calculate(int total) {',
  '    if (total < 0) {',
  '      return 0;',
  '    }',
  '    return total;',
  '  }',
  '  String html = "<script>example</script>";',
  '  // Long comment for horizontal scroll '.repeat(8),
  '}',
]

async function openSource(page: Page, lines: string[]) {
  const requests = await setup(page)
  await page.route('**/source', route => route.fulfill({ json: {
    path: file.pathAtSnapshot, headSha: snapshot.headSha, lineCount: lines.length, content: lines.join('\n'),
  } }))
  await openFile(page)
  await page.getByRole('button', { name: 'Mã nguồn', exact: true }).click()
  return requests
}

test.describe('source selection on a touch screen', () => {
  test.use({ hasTouch: true, isMobile: true })
  for (const width of [320, 375, 430]) {
    test(`select lines and edit feedback at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 })
      const requests = await openSource(page, orderSource)
      const row = (n: number) => page.getByRole('button', { name: 'Dòng ' + n, exact: true })
      await expect(row(9)).toContainText('<script>example</script>')
      await expect(row(9).locator('script')).toHaveCount(0)
      await expect(row(3).locator('.syntax-keyword')).toHaveText(['int', 'int'])
      expect((await row(3).boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await row(7).tap()
      await row(3).tap()
      await expect(page.locator('.source-line[aria-pressed=true]')).toHaveCount(5)
      expect(requests).toHaveLength(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.locator('.file-detail').screenshot({ path: `test-results/viewer-${width}.png` })
      await page.getByRole('button', { name: 'Mở rộng', exact: true }).tap()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.getByRole('button', { name: 'Không ngắt dòng' }).tap()
      expect(await page.locator('.source-lines').evaluate(el => el.scrollWidth > el.clientWidth)).toBe(true)
      await page.getByRole('button', { name: 'Ngắt dòng', exact: true }).tap()
      await page.getByRole('button', { name: 'Tìm mã' }).tap()
      await page.getByLabel('Tìm trong toàn bộ file').fill('CALCULATE')
      await page.getByRole('button', { name: 'Kết quả tiếp theo' }).tap()
      await expect(row(3)).toHaveClass(/found/)
      await expect(page.locator('.source-line[aria-pressed=true]')).toHaveCount(5)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.getByRole('button', { name: 'Đóng tìm' }).tap()
      await expect(page.getByText(/Chạm dòng đầu và dòng cuối/)).toBeVisible()
      await page.screenshot({ path: `test-results/expanded-${width}.png`, animations: 'disabled' })
      await page.setViewportSize({ width: 812, height: width })
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await expect(page.getByRole('button', { name: 'AI Review →' })).toBeInViewport()
      await page.setViewportSize({ width, height: 812 })
      await page.getByRole('button', { name: 'AI Review →' }).tap()
      await expect(page.getByLabel('Từ dòng')).toHaveValue('3')
      await expect(page.getByLabel('Đến dòng')).toHaveValue('7')
      await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).tap()
      await page.getByRole('checkbox').check()
      await page.locator('.review-preview').screenshot({ path: `test-results/preview-${width}.png` })
      await page.getByRole('button', { name: 'Chọn trên mã nguồn' }).tap()
      await expect(row(3)).toHaveAttribute('aria-pressed', 'true')
      await row(5).tap()
      await row(3).tap()
      await page.getByRole('button', { name: 'AI Review →' }).tap()
      await expect(page.getByLabel('Đến dòng')).toHaveValue('5')
      await expect(page.getByRole('checkbox')).toHaveCount(0)
      await page.getByRole('button', { name: 'Xem trước dữ liệu gửi' }).tap()
      await expect(page.getByRole('checkbox')).not.toBeChecked()
      expect(requests.map(r => r.body)).toEqual([{ startLine: 3, endLine: 7 }, { startLine: 3, endLine: 5 }])
      await page.getByRole('checkbox').check()
      await page.getByRole('button', { name: 'Gửi yêu cầu AI review' }).tap()
      await page.route('**/feedback', route => route.fulfill({ status: 503, json: {} }), { times: 1 })
      const rate = page.getByRole('button', { name: 'Thiếu ngữ cảnh' })
      await rate.tap()
      await expect(page.getByText(/Chưa lưu được đánh giá/)).toBeVisible()
      await rate.tap()
      await expect(rate).toHaveAttribute('aria-pressed', 'true')
      await page.getByRole('button', { name: 'Hữu ích' }).tap()
      await expect(rate).toHaveAttribute('aria-pressed', 'false')
      await expect(page.getByText(/Đã lưu. Bạn có thể đổi đánh giá/)).toBeVisible()
      expect(requests.filter(r => r.path.endsWith('/ai-reviews')).map(r => r.body))
        .toEqual([{ startLine: 3, endLine: 5, consent: true, contextHash: 'preview-hash' }])
      expect(requests.filter(r => r.path.endsWith('/ai-reviews/15fe9d2e-3b5e-4682-bd99-b01cc8719f30/feedback')).map(r => r.body))
        .toEqual([{ rating: 'NEEDS_CONTEXT' }, { rating: 'HELPFUL' }])
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.locator('.ai-result-card').screenshot({ path: `test-results/feedback-${width}.png` })
    })
  }
})

test('code reader limits, jump, cross-page selection and keyboard controls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1024 })
  const lines = Array.from({ length: 205 }, (_, i) => i === 204 ? 'ế'.repeat(2800) : '// ' + (i + 1))
  const requests = await openSource(page, lines)
  const row = (n: number) => page.locator(`[data-line="${n}"]`)
  const next = page.getByRole('button', { name: 'AI Review →' })
  await expect(next).toBeDisabled()
  await row(1).press('Enter')
  await expect(next).toBeEnabled()
  await page.getByRole('button', { name: 'Tìm mã' }).click()
  const query = page.getByLabel('Tìm trong toàn bộ file')
  await query.fill('unknown')
  await query.press('Enter')
  await expect(page.getByText(/Không tìm thấy trong file/)).toBeVisible()
  await query.fill('// 20')
  await query.press('Enter')
  await expect(row(20)).toHaveClass(/found/)
  await page.getByRole('button', { name: 'Kết quả tiếp theo' }).click()
  await expect(row(200)).toHaveClass(/found/)
  await expect(row(200)).toHaveAttribute('aria-pressed', 'false')
  await page.getByRole('button', { name: 'Kết quả trước' }).click()
  await expect(row(1)).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Đóng tìm' }).click()
  await page.getByLabel('Đến số dòng').fill('201')
  await page.getByRole('button', { name: 'Đến', exact: true }).click()
  await row(201).click()
  await expect(page.getByText(/Tối đa 200 dòng. Chọn điểm cuối/)).toBeVisible()
  await expect(next).toBeDisabled()
  await page.getByRole('button', { name: 'Trang mã trước' }).click()
  await row(200).click()
  await expect(page.getByText('Dòng 1–200', { exact: true })).toBeVisible()
  await expect(next).toBeEnabled()
  await page.getByRole('button', { name: 'Trang mã sau' }).click()
  await row(205).press('Enter')
  await expect(page.getByText(/Đoạn mã vượt 8 KB/)).toBeVisible()
  await expect(next).toBeDisabled()
  await page.getByRole('button', { name: 'Xóa', exact: true }).click()
  await row(202).click()
  await row(202).click()
  await row(204).click({ modifiers: ['Shift'] })
  await expect(page.getByText('Dòng 202–204', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Mở rộng', exact: true }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  expect(requests).toHaveLength(0)
})

test('rejects a different source SHA and recovers without reusing another file selection', async ({ page }) => {
  await setup(page)
  await openFile(page)
  await page.route('**/source', route => route.fulfill({ json: {
    path: file.pathAtSnapshot, headSha: 'b'.repeat(40), lineCount: 1, content: 'wrong revision',
  } }), { times: 1 })
  await page.getByRole('button', { name: 'Xem mã và chọn dòng' }).click()
  await expect(page.getByText(/Mã nguồn trả về không khớp/)).toBeVisible()
  await expect(page.getByText('wrong revision')).toHaveCount(0)
  await page.route('**/source', route => route.fulfill({ json: {
    path: file.pathAtSnapshot, headSha: snapshot.headSha, lineCount: 11, content: orderSource.join('\n'),
  } }))
  await page.getByRole('button', { name: 'Tải lại mã' }).click()
  await page.locator('[data-line="8"]').click()
  await page.locator('[data-line="3"]').click()
  await page.locator('.file-detail').screenshot({ path: 'test-results/viewer-desktop.png' })
  await page.getByRole('button', { name: 'src/Unknown.java', exact: true }).click()
  await page.getByRole('button', { name: 'AI Review', exact: true }).click()
  await expect(page.getByLabel('Đến dòng')).toHaveValue('7')
})

test('source unavailable still offers a snapshot link and manual AI selection', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 })
  const requests = await setup(page)
  await page.route('**/source', route => route.fulfill({ status: 503, json: { detail: 'SNAPSHOT_SOURCE_UNAVAILABLE' } }))
  await openFile(page)
  await page.getByRole('button', { name: 'Mã nguồn', exact: true }).click()
  await expect(page.getByText(/chưa có trong bộ nhớ lưu Git/)).toBeVisible()
  await expect(page.getByRole('link', { name: /Xem commit này trên GitHub/ }))
    .toHaveAttribute('href', repository.url + '/blob/' + snapshot.headSha + '/' + file.pathAtSnapshot)
  await page.getByRole('button', { name: 'AI Review', exact: true }).click()
  await page.getByLabel('Từ dòng').fill('4')
  await page.getByLabel('Đến dòng').fill('6')
  await page.route('**/source', route => route.fulfill({ json: {
    path: file.pathAtSnapshot, headSha: snapshot.headSha, lineCount: orderSource.length, content: orderSource.join('\n'),
  } }))
  await page.getByRole('button', { name: 'Chọn trên mã nguồn' }).click()
  await expect(page.locator('.source-line[aria-pressed=true]')).toHaveCount(3)
  await expect(page.getByText('Dòng 4–6', { exact: true })).toBeVisible()
  expect(requests).toHaveLength(0)
})
