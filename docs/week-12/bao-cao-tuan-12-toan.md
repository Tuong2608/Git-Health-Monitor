# Báo cáo Tuần 12 — Trần Quang Toản (`23110158`)

- **Ngày thực hiện:** `01/12/2026`
- **Nhánh phát triển:** `feat/toan-week-12` (khởi tạo từ `main @ ea7f18f` sau PR #17 của Tưởng)
- **Nguyên tắc giữ nguyên:** Tôn trọng `CODE FREEZE` đối với mã nguồn ứng dụng (`backend/` và `frontend/` không sửa đổi).

---

## 1. Các đầu việc đã hoàn tất trong đợt triển khai Tuần 12 (`feat/toan-week-12`)

1. **Dựng khung báo cáo Tiểu luận Word hợp nhất theo mẫu chuẩn Khoa CNTT HCMUTE (`Mục 14` — `STT 36, 37`):**
   - Tải trực tiếp mẫu chính thức của Khoa (`BaoCao-Mau.docx` & `Mau-5-TrinhBay-BaoCao.docx`), giữ nguyên bìa chính, bìa phụ, trang Phiếu nhận xét GVHD/GVPB, Tóm tắt + Abstract, Mục lục/Danh mục hình/Danh mục bảng tự động, Times New Roman 13pt và quy cách bảng biểu.
   - Viết bộ ghép tự động `D:\Toane\TLCN\outputs\build_thesis_docx.py` kết nối toàn bộ bản thảo Chương 1, Chương 5, Tài liệu tham khảo `[Tài liệu ngoại ngữ]` (Tưởng) với Chương 2, Chương 3, Chương 4 và Phụ lục (Toản) thành tập tin **`docs/week-12/BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx`** (`14` bảng, nhúng đủ `4` ảnh UI Before/After Desktop `1440×1000` & Mobile `375×812`, `0` ký tự Markdown thô lọt vào văn bản).
   - Giữ nguyên đánh dấu trung thực `[CHỜ SỐ LIỆU KHẢO SÁT THỰC TẾ]` tại mục `4.4.1` và Chương `5.1` để điền ngay khi có `rq3-results.json`.
2. **Xây dựng bộ công cụ & bộ kiểm thử tự động đo Metric AI Review cho `Mục 4` (`Hạn: 12/12/2026`):**
   - Triển khai [`tools/experiments/measure_ai_review_metrics.py`](../../tools/experiments/measure_ai_review_metrics.py) đo trực tiếp độ trễ `POST /ai-review-preview`, độ trễ `POST /ai-reviews` (`p50`, `p95`, `max`), tỷ lệ đạt Strict JSON Schema (`5` trường bắt buộc), tỷ lệ tuân thủ `evidenceAllowlist`, và kiểm chứng bảo mật `403 CONSENT_REQUIRED` / `409 CONTEXT_CHANGED_PREVIEW_AGAIN`.
   - Bổ sung `4` ca unit test & HTTP mock test không cần mạng ngoài trong [`tools/experiments/test_measure_ai_review_metrics.py`](../../tools/experiments/test_measure_ai_review_metrics.py), nâng tổng bộ test Python lên **`43 / 43 PASS`**.
   - Soạn [`docs/week-12/muc-04-bo-sung-metric-ai.md`](muc-04-bo-sung-metric-ai.md) kèm hướng dẫn lệnh chạy khi nạp `APP_AI_REVIEW_PROVIDER_API_KEY` Mistral `codestral-latest`.
3. **Chuẩn hóa sẵn nội dung dán cổng Khoa cho `Mục 7` và `Mục 9` (`Hạn: 31/12/2026`):**
   - Đối chiếu lại từng annotation Controller trong `backend/` để lập bảng `24` nhóm endpoint REST API và toàn bộ nội dung SRS/SDD trong [`docs/week-12/muc-07-srs-sdd-api-nop-web.md`](muc-07-srs-sdd-api-nop-web.md).
   - Tổng hợp kế hoạch kiểm thử, độ phủ JaCoCo `89,07%` theo từng package và nhật ký defect `DEF-01..DEF-05` trong [`docs/week-12/muc-09-kiem-thu-do-phu-defect-nop-web.md`](muc-09-kiem-thu-do-phu-defect-nop-web.md).

---

## 2. Hai thao tác phụ thuộc tài khoản ngoài còn lại Toản cần trực tiếp thực hiện

1. **Dựng VM Ubuntu Staging sống (`STT 27, 28` → đóng `Mục 10` & mở `RQ3 Mục 11`):**
   - Cần tài khoản **Azure for Students** hoặc VPS cá nhân + API key Mistral thật trong `.env` để chạy `docker compose -f compose.yaml -f compose.staging.yaml up -d --build` và `python3 deploy/seed_staging.py` theo [`docs/week-11/staging-runbook.md`](../week-11/staging-runbook.md).
2. **Chạy đo `ai-review-metrics.json` với key Mistral thật (`Mục 4` trước `12/12`):**
   - Chạy lệnh ở mục 2 của [`docs/week-12/muc-04-bo-sung-metric-ai.md`](muc-04-bo-sung-metric-ai.md) để sinh `docs/week-12/evidence/ai-review-metrics.json` rồi gửi thầy Hoàng Văn Dũng duyệt các mục `1, 2, 4` trước ngày `12/12/2026`.
