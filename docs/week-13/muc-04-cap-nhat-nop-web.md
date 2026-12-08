# Hồ sơ Cập nhật Mục 4 & Chốt duyệt Mục 1, 2, 4 trước hạn `12/12/2026`

## 1. Kết quả đo nền thực tế trên Azure HTTPS Staging (`08/12/2026`)

Nguồn JSON gốc: [ai-review-preview-staging-baseline.json](evidence/ai-review-preview-staging-baseline.json)
Lệnh đã chạy trên server sống `https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com` (kho `spring-projects/spring-petclinic`, `snapshotId = 1`, `8` tập tin Hotspot đầu bảng, `max-lines = 40`):

| Chỉ tiêu đo trực tiếp trên HTTPS Staging (`08/12`) | Kết quả thực đo | Ngưỡng / Kỳ vọng | Trạng thái |
|---|---:|---|---|
| **Thành công `POST /ai-review-preview`** | **8 / 8 (`100%`)** | `100%` trả `contextHash` SHA-256 | **ĐẠT** |
| **Độ trễ `ai-review-preview` (`min / median / max`)** | **`224,81 / 267,27 / 1.028,27 ms`** *(lần đầu cold TLS + git blob warm-up `1.028,27 ms`; 7 lần sau `224,81–547,46 ms`)* | `p95 <= 1.000 ms` (trạng thái ổn định) | **Đạt trung vị (`267 ms`), ghi nhận cold call đầu qua HTTPS** |
| **Chốt chặn `consent = false`** | **`403 CONSENT_REQUIRED`** (`243,48 ms`) | Chặn `403` | **ĐẠT** |
| **Trạng thái Provider hiện tại trên VM** | **`503 AI_PROVIDER_UNAVAILABLE`** (`233,56 ms`) | Khớp cấu hình `APP_AI_REVIEW_PROVIDER_ENABLED=false` | **Chờ Toản nạp Mistral key để đo live** |

---

## 2. Lệnh 1 dòng chạy đo Mistral thật (`codestral-latest`) ngay sau khi Toản nạp key lên VM

Sau khi Toản SSH vào VM, đặt `APP_AI_REVIEW_PROVIDER_ENABLED=true` + `APP_AI_REVIEW_PROVIDER_API_KEY=<key>` trong `.env` và chạy `sudo docker compose -f compose.yaml -f compose.staging.yaml up -d backend`, từ máy local chạy đúng 1 lệnh sau để xuất file minh chứng đầy đủ cho **Mục 4**:

```powershell
python tools/experiments/measure_ai_review_metrics.py `
  --base-url "https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com" `
  --repo-url "https://github.com/spring-projects/spring-petclinic" `
  --samples 8 `
  --max-lines 40 `
  --out-json docs/week-13/evidence/ai-review-metrics.json
```

Kiểm tra nhanh trong `docs/week-13/evidence/ai-review-metrics.json` sau khi chạy:
- `providersObserved`: `["mistral"]`, `modelsObserved`: `["codestral-latest"]`
- `reviewLatency.medianMs` và `reviewLatency.p95Ms` (`<= 30.000 ms`)
- `schemaPassRate` (`>= 0.90`) và `evidenceAllowlistPassRate` (`1.0`)
- `securityGuards.noConsentPassed == true` (`403`) và `securityGuards.badHashPassed == true` (`409`)

---

## 3. Đoạn bổ sung dán vào cuối **Mục 4** trên cổng Khoa (sau khi chạy lệnh ở mục 2)

*(Thay đúng 4 con số đo thật từ `ai-review-metrics.json` trước khi bấm lưu và nhắn thầy Hoàng Văn Dũng duyệt cùng Mục 1, Mục 2 trước `16:44 ngày 12/12/2026`)*:

```text
Bo sung metric rieng cho thanh phan Tro ly AI Review (UC11):
- Thoi gian phan hoi buoc Preview (POST /ai-review-preview, trich Git blob + contextHash SHA-256): cam ket p95 <= 1.000 ms o trang thai on dinh; da do thuc te tren Azure HTTPS staging (8/8 file spring-petclinic): trung vi 267,27 ms (min 224,81 ms, cold call dau 1.028,27 ms).
- Thoi gian phan hoi goi LLM (POST /ai-reviews, Mistral codestral-latest): cam ket <= 30.000 ms (NFR04); ket qua do tren 8 file mau spring-petclinic: trung vi <medianMs> ms, p95 <p95Ms> ms, max <maxMs> ms.
- Do chinh xac cau truc va bang chung: cam ket ty le dat Strict JSON Schema >= 90% va 0% ma bang chung bi bia (evidenceAllowlist); ket qua do thuc te: Schema <schemaPassCount>/<reviewAttempts>, Evidence Allowlist <allowCount>/<reviewAttempts>.
- Bao mat va an toan: chan dung 403 CONSENT_REQUIRED, 409 CONTEXT_CHANGED_PREVIEW_AGAIN, 403 SECRET_DETECTED va 0 dong ma nguon tho luu trong bang ai_review_audit.
- Minh chung JSON va cong cu do tu dong: tools/experiments/measure_ai_review_metrics.py va docs/week-13/evidence/ai-review-metrics.json.
```

> **Checklist nhanh trước `12/12`:**
> - [ ] **Mục 1 (`16:44 12/12`):** Đã nộp (`16/11`), nhắc thầy bấm xác nhận.
> - [ ] **Mục 2 (`16:46 12/12`):** Đã nộp (`16/11`), nhắc thầy bấm xác nhận.
> - [ ] **Mục 4 (`16:49 12/12`):** Bổ sung đoạn metric AI Review thật ở trên + commit `ai-review-metrics.json` -> nhắc thầy bấm xác nhận.
> - [ ] **Mục 13 (`31/12`, cần GVHD xác nhận):** Điền `"Không có"` (theo hướng dẫn thầy Phụng) để thầy bấm duyệt chung một lượt nếu tiện.
