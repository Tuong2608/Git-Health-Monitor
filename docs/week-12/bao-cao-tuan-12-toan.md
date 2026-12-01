# Báo cáo Tuần 12 — Trần Quang Toản (`23110158`)

- **Ngày thực hiện:** `01/12/2026`
- **Nhánh phát triển:** `feat/toan-week-12` (khởi tạo từ `main @ ea7f18f` sau PR #17 của Tưởng)
- **Nguyên tắc giữ nguyên:** Tôn trọng `CODE FREEZE` đối với mã nguồn ứng dụng (`backend/` và `frontend/` không sửa đổi).

---

## 1. Các đầu việc đã hoàn tất trong đợt triển khai Tuần 12 (`feat/toan-week-12`)

1. **Dựng thành công VM Ubuntu Staging sống có HTTPS công khai (`STT 27, 28` → đóng `Mục 10`, mở khóa `RQ3 Mục 11`):**
   - Tạo VM Azure for Students (`rg-ghm-malaysiawest`, `Standard_B2ls_v2` `2 vCPU / 4 GiB RAM`, `Ubuntu 24.04 LTS`, `2 GiB` swap), cài Docker Engine + Compose plugin và triển khai trọn bộ `compose.yaml` + `compose.staging.yaml` (`db` PostgreSQL 18.7, `backend`, `frontend`, `caddy:2.9-alpine` tự động Let's Encrypt HTTPS).
   - URL công khai ai cũng mở được: **https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com** (`GET /api/health` → `200 OK`, `GET /api/analysis-capabilities` → `canAnalyze=true, writesEnabled=true, pipelineAvailable=true`).
   - Chạy `deploy/seed_staging.py` nạp sẵn `spring-projects/spring-petclinic` và `apache/commons-csv` kèm quy tắc cảnh báo cho `T2..T7` (giữ trống `gs-rest-service` cho `T1`), kiểm chứng E2E trên Chromium thực tế (`T7 Preview` trả `contextHash` SHA-256, `0` lỗi console/CORS) tại [`docs/week-12/staging-deployment-evidence.md`](staging-deployment-evidence.md).
2. **Dựng khung báo cáo Tiểu luận Word hợp nhất theo mẫu chuẩn Khoa CNTT HCMUTE (`Mục 14` — `STT 36, 37`):**
   - Tải mẫu chính thức của Khoa (`BaoCao-Mau.docx` & `Mau-5-TrinhBay-BaoCao.docx`), giữ nguyên bìa chính, bìa phụ, trang Phiếu nhận xét GVHD/GVPB, Tóm tắt + Abstract, Mục lục/Danh mục hình/Danh mục bảng tự động, Times New Roman 13pt và quy cách bảng biểu.
   - Viết bộ ghép tự động `D:\Toane\TLCN\outputs\build_thesis_docx.py` kết nối toàn bộ bản thảo Chương 1, Chương 5, Tài liệu tham khảo `[Tài liệu ngoại ngữ]` (Tưởng) với Chương 2, Chương 3, Chương 4 và Phụ lục (Toản) thành tập tin **`docs/week-12/BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx`** (`14` bảng, nhúng đủ `4` ảnh UI Before/After Desktop `1440×1000` & Mobile `375×812`, `0` ký tự Markdown thô lọt vào văn bản).
   - Giữ nguyên đánh dấu trung thực `[CHỜ SỐ LIỆU KHẢO SÁT THỰC TẾ]` tại mục `4.4.1` và Chương `5.1` để điền ngay khi thu xong `8–10` phiếu `rq3-results.json`.
3. **Xây dựng bộ công cụ & bộ kiểm thử tự động đo Metric AI Review cho `Mục 4` (`Hạn: 12/12/2026`):**
   - Triển khai [`tools/experiments/measure_ai_review_metrics.py`](../../tools/experiments/measure_ai_review_metrics.py) đo trực tiếp độ trễ `POST /ai-review-preview`, độ trễ `POST /ai-reviews` (`p50`, `p95`, `max`), tỷ lệ đạt Strict JSON Schema (`5` trường bắt buộc), tỷ lệ tuân thủ `evidenceAllowlist`, và kiểm chứng bảo mật `403 CONSENT_REQUIRED` / `409 CONTEXT_CHANGED_PREVIEW_AGAIN`.
   - Bổ sung `5` ca unit test & HTTP mock test không cần mạng ngoài trong [`tools/experiments/test_measure_ai_review_metrics.py`](../../tools/experiments/test_measure_ai_review_metrics.py), nâng tổng bộ test Python lên **`43 / 43 PASS`**.
   - Soạn [`docs/week-12/muc-04-bo-sung-metric-ai.md`](muc-04-bo-sung-metric-ai.md) kèm hướng dẫn lệnh chạy khi nạp `APP_AI_REVIEW_PROVIDER_API_KEY` Mistral `codestral-latest`.
4. **Chuẩn hóa sẵn nội dung dán cổng Khoa cho `Mục 7` và `Mục 9` (`Hạn: 31/12/2026`):**
   - Đối chiếu lại từng annotation Controller trong `backend/` để lập bảng `24` nhóm endpoint REST API và toàn bộ nội dung SRS/SDD trong [`docs/week-12/muc-07-srs-sdd-api-nop-web.md`](muc-07-srs-sdd-api-nop-web.md).
   - Tổng hợp kế hoạch kiểm thử, độ phủ JaCoCo `89,07%` theo từng package và nhật ký defect `DEF-01..DEF-05` trong [`docs/week-12/muc-09-kiem-thu-do-phu-defect-nop-web.md`](muc-09-kiem-thu-do-phu-defect-nop-web.md).

---

## 2. Hai việc thực tế tiếp theo sau Tuần 12

1. **Mời 8–10 người thực hiện khảo sát `RQ3` (`STT 33` → đóng `Mục 11` & cải tiến UI nếu có góp ý):**
   - Gửi ngay URL https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com kèm Google Form `RQ3` cho bạn bè chạy `T1..T7`, xuất CSV và chạy `evaluate_rq3_sus.py` tạo `rq3-results.json`.
2. **Nạp API key Mistral thật vào `.env` trên VM & chạy đo `ai-review-metrics.json` (`Mục 4` trước `12/12`):**
   - Chạy lệnh ở mục 2 của [`docs/week-12/muc-04-bo-sung-metric-ai.md`](muc-04-bo-sung-metric-ai.md) trỏ tới URL staging để sinh `docs/week-12/evidence/ai-review-metrics.json` rồi gửi thầy Hoàng Văn Dũng duyệt `Mục 1, 2, 4` trước ngày `12/12/2026`.
