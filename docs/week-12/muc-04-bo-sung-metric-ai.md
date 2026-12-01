# Bổ sung Metric đánh giá riêng cho Trợ lý AI Review (`Mục 4` — Hạn `12/12/2026`)

Tài liệu này bổ sung đầy đủ bộ metric định lượng dành riêng cho thành phần AI Review (`UC11`) theo yêu cầu email của thầy Phùng Huỳnh Xuân (*"đề tài có tích hợp AI cần thêm metric cho phần AI: thời gian phản hồi, độ chính xác trên bộ câu hỏi mẫu"*), đồng thời cung cấp công cụ đo tự động `tools/experiments/measure_ai_review_metrics.py` để thu thập số liệu thực tế khi bật `APP_AI_REVIEW_PROVIDER_API_KEY`.

---

## 1. Bộ Metric bổ sung cho Mục 4 (Bản cam kết sản phẩm & Metric)

| Tiêu chí Mục 4 | Metric định lượng AI Review | Ngưỡng cam kết | Cách đo & Nguồn minh chứng | Trạng thái (`01/12/2026`) |
|---|---|---|---|---|
| **Hiệu năng AI Preview** | Độ trễ `POST /api/snapshots/{s}/files/{f}/ai-review-preview` (`p50`, `p95`, `max`) | `p95 <= 1.000 ms` | `measure_ai_review_metrics.py` (trích Git blob `headSha` + tính `contextHash` SHA-256) | Sẵn sàng đo |
| **Thời gian phản hồi AI Review** | Độ trễ đầu-cuối `POST /api/snapshots/{s}/files/{f}/ai-reviews` (`p50`, `p95`, `max`) | `<= 30.000 ms` (`NFR04`, deadline backend `35s`) | `measure_ai_review_metrics.py` trên `5–10` file Java mẫu của `spring-petclinic` với Mistral `codestral-latest` | *Chờ chạy với Mistral API key thật của nhóm trước `12/12`* |
| **Độ chính xác cấu trúc & Bằng chứng** | Tỷ lệ phản hồi đạt **Strict JSON Schema** (đủ 5 trường bắt buộc, không text thừa) & **Evidence Allowlist** (`100%` `evidenceId` thuộc ngữ cảnh gửi đi) | Schema pass `>= 90%`; Allowlist violation bị chặn ở server (`0%` lọt ra UI) | Hàm `validate_review_output()` trong `measure_ai_review_metrics.py` & `LlmReviewService.review()` | Đã kiểm chứng logic unit/HTTP mock (`100%`), chờ chạy trên Mistral thật |
| **Bảo mật & Không bịa/lộ secret** | Chặn `403 CONSENT_REQUIRED`, `409 CONTEXT_CHANGED_PREVIEW_AGAIN`, `403 SECRET_DETECTED` & `0` dòng raw code trong `ai_review_audit` | `100%` ca vi phạm bị chặn đúng HTTP code; `0` secret/raw source lưu DB | `LlmReviewServiceTests`, `Week7AiReviewHttpTests`, `run_security_checks()` & `psql ai_review_audit` | **Đã đạt** trên JUnit + Live Backend + PostgreSQL 18 |

---

## 2. Lệnh chạy thu thập `docs/week-12/evidence/ai-review-metrics.json` với Mistral thật

Khi đã bật PostgreSQL 18 và có khóa `APP_AI_REVIEW_PROVIDER_API_KEY` của Mistral (`codestral-latest`) — có thể chạy thẳng vào VM Staging hoặc backend local:

```powershell
# Chạy đo trên backend local hoặc URL staging (thay bằng URL thật nếu đã dựng VM)
$env:APP_AI_REVIEW_ENABLED = "true"
$env:APP_AI_REVIEW_PROVIDER_ENABLED = "true"
$env:APP_AI_REVIEW_PROVIDER_NAME = "mistral"
$env:APP_AI_REVIEW_PROVIDER_ENDPOINT = "https://api.mistral.ai/v1/chat/completions"
$env:APP_AI_REVIEW_PROVIDER_MODEL = "codestral-latest"
$env:APP_AI_REVIEW_PROVIDER_API_KEY = "<DIEN_KEY_MISTRAL_CUA_NHOM>"

& .\.local\week8-python\Scripts\python.exe tools\experiments\measure_ai_review_metrics.py `
  --base-url "http://127.0.0.1:8080" `
  --repo-url "https://github.com/spring-projects/spring-petclinic" `
  --samples 8 `
  --max-lines 40 `
  --out-json docs/week-12/evidence/ai-review-metrics.json
```

> **Lưu ý trung thực:** Tuyệt đối không ghi số liệu đo từ loopback stub vào báo cáo Mục 4 như kết quả Mistral. Tập tin `docs/week-12/evidence/ai-review-metrics.json` ghi rõ trường `providersObserved` và `modelsObserved` trả về từ server để minh bạch nguồn gốc số liệu.
