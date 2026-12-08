# Hồ sơ Cập nhật Mục 4 & Chốt duyệt Mục 1, 2, 4 trước hạn `12/12/2026`

## 1. Kết quả đo nền & đo thực tế Mistral (`codestral-latest`) trên Azure HTTPS Staging (`08/12/2026`)

- **Nguồn JSON đo nền (tắt provider):** [ai-review-preview-staging-baseline.json](evidence/ai-review-preview-staging-baseline.json)
- **Nguồn JSON đo Mistral thật (`8/8` mẫu):** [ai-review-metrics.json](evidence/ai-review-metrics.json)
- **Môi trường đo:** `https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com` (Azure VM Ubuntu `Standard_B2ls_v2`, HTTPS Caddy, kho `spring-projects/spring-petclinic`, `snapshotId = 1`, `8` tập tin Hotspot đầu bảng, `max-lines = 40`, giãn cách `--min-interval-sec 33` để tôn trọng đồng thời giới hạn backend `5 req/phút` và header upstream Mistral `x-ratelimit-limit-req-minute: 2`).

| Chỉ tiêu đo trực tiếp trên HTTPS Staging (`08/12/2026`) | Kết quả thực đo | Ngưỡng / Kỳ vọng | Trạng thái |
|---|---:|---|---|
| **Thành công `POST /ai-review-preview`** | **8 / 8 (`100%`)** | `100%` trả `contextHash` SHA-256 | **ĐẠT** |
| **Độ trễ `ai-review-preview` (`min / median / p95 / max`)** | **`128,75 / 157,20 / 868,34 / 868,34 ms`** *(đo nền trước đó: trung vị `267,27 ms`, cold call `1.028,27 ms`)* | `p95 <= 1.000 ms` (trạng thái ổn định) | **ĐẠT** |
| **Thành công gọi LLM `POST /ai-reviews` (`mistral / codestral-latest`)** | **8 / 8 (`100%`)** | `>= 90%` | **ĐẠT** |
| **Độ trễ gọi LLM `POST /ai-reviews` (`min / median / p95 / max`)** | **`4.435,45 / 5.800,65 / 6.534,53 / 6.534,53 ms`** | `p95 <= 30.000 ms` (`NFR04`) | **ĐẠT** |
| **Tuân thủ Strict JSON Schema (`5` trường cố định, `additionalProperties=false`)** | **8 / 8 (`100%`)** | `>= 90%` | **ĐẠT** |
| **Tuân thủ `evidenceAllowlist` (không bịa mã bằng chứng, không trùng `evidenceId`)** | **8 / 8 (`100%`)** | `100%` (`0%` bịa bằng chứng) | **ĐẠT** |
| **Chốt chặn bảo mật `consent = false`** | **`403 CONSENT_REQUIRED`** (`136,68 ms`) | Chặn `403` | **ĐẠT** |
| **Chốt chặn bảo mật sai `contextHash`** | **`409 CONTEXT_CHANGED_PREVIEW_AGAIN`** (`145,01 ms`) | Chặn `409` | **ĐẠT** |
| **Kiểm toán bảng `ai_review_audit` (PostgreSQL)** | **`0` dòng rò rỉ mã nguồn / prompt / output** (chỉ lưu metadata `reviewId`, `promptHash`, `contextHash`, `latencyMillis`, token usage) | `0` dòng mã nguồn thô trong DB | **ĐẠT** |

> **Ghi chú lỗi phát hiện và xử lý khi nối provider thật (`DEF-06`):** Ở lần thử live đầu tiên với Mistral `codestral-latest`, backend trả `502 INVALID_OUTPUT` do hằng `OUTPUT_SCHEMA_V1` trong `LlmReviewService.java` mới chỉ liệt kê danh sách khóa cấp ngoài mà chưa nhúng đầy đủ phần `properties`/`$defs` từ `docs/schemas/ai-review-output.schema.json`, và `SYSTEM_TEMPLATE_V1` chưa nêu tường minh quy tắc mỗi `evidenceId` chỉ xuất hiện tối đa `1` lần trong mảng `evidence[]`. Sau khi nhúng đầy đủ schema + quy tắc duy nhất `evidenceId` (kèm test hồi quy `aiT13` trong `LlmReviewServiceTests`, nâng tổng bộ test tự động lên **`178`** ca), kết quả live trên staging đạt **`8/8` (`100%`)** ở cả Strict JSON Schema và `evidenceAllowlist`.

---

## 2. Lệnh tái lập đo Mistral thật (`codestral-latest`) trên staging

```powershell
python tools/experiments/measure_ai_review_metrics.py `
  --base-url "https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com" `
  --repo-url "https://github.com/spring-projects/spring-petclinic" `
  --samples 8 `
  --max-lines 40 `
  --min-interval-sec 33 `
  --out-json docs/week-13/evidence/ai-review-metrics.json
```

Xác nhận trong `docs/week-13/evidence/ai-review-metrics.json`:
- `providersObserved`: `["mistral"]`, `modelsObserved`: `["codestral-latest"]`
- `reviewLatency`: `min = 4.435,45 ms`, `median = 5.800,65 ms`, `p95 = 6.534,53 ms`, `max = 6.534,53 ms` (`<= 30.000 ms`)
- `schemaPassRate`: `1.0` (`8/8`, `>= 0.90`) và `evidenceAllowlistPassRate`: `1.0` (`8/8`)
- `securityGuards.noConsentPassed == true` (`403`) và `securityGuards.badHashPassed == true` (`409`)

---

## 3. Đoạn bổ sung dán trực tiếp vào cuối **Mục 4** trên cổng Khoa

*(Đã điền đầy đủ số liệu đo thật từ `docs/week-13/evidence/ai-review-metrics.json` — sẵn sàng dán nộp và nhắn thầy Hoàng Văn Dũng duyệt cùng Mục 1, Mục 2 trước `16:44 ngày 12/12/2026`)*:

```text
Bo sung metric rieng cho thanh phan Tro ly AI Review (UC11):
- Thoi gian phan hoi buoc Preview (POST /ai-review-preview, trich Git blob + contextHash SHA-256): cam ket p95 <= 1.000 ms o trang thai on dinh; ket qua do thuc te tren Azure HTTPS staging (8/8 file spring-petclinic): min 128,75 ms, trung vi 157,20 ms, p95 868,34 ms (max 868,34 ms).
- Thoi gian phan hoi goi LLM (POST /ai-reviews, Mistral codestral-latest): cam ket <= 30.000 ms (NFR04); ket qua do tren 8 file mau spring-petclinic: min 4.435,45 ms, trung vi 5.800,65 ms, p95 6.534,53 ms, max 6.534,53 ms.
- Do chinh xac cau truc va bang chung: cam ket ty le dat Strict JSON Schema >= 90% va 0% ma bang chung bi bia (evidenceAllowlist); ket qua do thuc te: Schema 8/8 (100%), Evidence Allowlist 8/8 (100%).
- Bao mat va an toan: chan dung 403 CONSENT_REQUIRED (136,68 ms), 409 CONTEXT_CHANGED_PREVIEW_AGAIN (145,01 ms), 403 SECRET_DETECTED va 0 dong ma nguon/prompt/output tho luu trong bang ai_review_audit (chi luu metadata).
- Minh chung JSON va cong cu do tu dong: tools/experiments/measure_ai_review_metrics.py va docs/week-13/evidence/ai-review-metrics.json.
```

> **Checklist nhanh trước `12/12`:**
> - [ ] **Mục 1 (`16:44 12/12`):** Đã nộp (`16/11`), nhắc thầy bấm xác nhận.
> - [ ] **Mục 2 (`16:46 12/12`):** Đã nộp (`16/11`), nhắc thầy bấm xác nhận.
> - [x] **Đo số liệu Mistral thật (`ai-review-metrics.json`):** Hoàn tất `8/8` (`100%`) trên Azure HTTPS staging (`08/12/2026`).
> - [ ] **Mục 4 (`16:49 12/12`):** Dán đoạn metric AI Review thật ở Mục 3 trên vào cổng Khoa -> nhắc thầy bấm xác nhận.
> - [ ] **Mục 13 (`31/12`, cần GVHD xác nhận):** Điền `"Không có"` (theo hướng dẫn thầy Phụng) để thầy bấm duyệt chung một lượt nếu tiện.
