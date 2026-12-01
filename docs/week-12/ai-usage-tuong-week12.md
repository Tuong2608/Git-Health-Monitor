# Nhật ký sử dụng AI — Tuần 12 (Trần Văn Tưởng - 23110170)

*Ghi nhận theo đúng quy định Mục 6: ghi ngày, công cụ/model, tóm tắt prompt gốc, phạm vi AI tạo ra và phần sinh viên kiểm tra thực tế.*

---

## Phiên làm việc ngày `01/12/2026` — Nhánh `codex/tuong-week12` (`PR #17`)

- **Ngày dùng:** `01/12/2026`
- **Công cụ / Model:** Antigravity (Gemini 4 Neon) + Browser Subagent kiểm tra read-only trang `projects-fit.hcmute.edu.vn/?view=student-mytopic&topic=265`.
- **Prompt gốc đã dùng:**
  1. Đọc lại trang Đề tài 265 trên cổng Khoa (chế độ chỉ đọc) để kiểm tra hạn nộp thực tế sau gia hạn và đối chiếu với 2 email hướng dẫn của thầy Phụng.
  2. Chuẩn bị báo cáo Tuần 12, đồng thời chạy các công cụ phân tích tĩnh (`ruff`, `ESLint`, `npm audit`, `gitleaks`), xuất log thô cho Mục 8, viết `docs/coding-convention.md` và chuẩn bị sẵn nội dung Mục 12–13.
- **Phần AI tạo ra / thực hiện:**
  - Chạy `ruff check --select F401,I001 --fix` dọn 13 lỗi import thừa/thứ tự import trên `tools/experiments/` & `deploy/seed_staging.py`; xuất 4 file log thô (`ruff-report.txt`, `eslint-report.txt`, `npm-audit-report.txt`, `gitleaks-report.txt`) và viết `static-analysis-summary.md`.
  - Khi chạy `npm audit --audit-level=high` phát hiện 1 cảnh báo `critical` (`cross-spawn 7.0.0 - 7.0.6`) + 9 `moderate` (`minimatch`), đã chạy `npm audit fix` cập nhật `frontend/package-lock.json` đưa xuống `0` lỗ hổng và chạy lại `npm run lint` + `npm run build`.
  - Soạn `docs/coding-convention.md`, `docs/week-12/tai-lieu-tham-khao-va-muc-12-13.md`, `docs/week-12/ke-hoach-14-muc-thang-12.md`, `bao-cao-tuan-12-tuong.md`, `noi-dung-nop-web-tuan-12.md` và tạo file Excel `BaoCaoTIenDo_TLCN_Tuan12.xlsx`.
- **Phần sinh viên kiểm tra và xác nhận:**
  - Sinh viên trực tiếp đăng nhập cổng Khoa trên trình duyệt để AI đọc đúng bảng hạn mới (`12/12` cho Mục 1, 2, 4; `31/12` cho Mục 3, 5–14; `03/01–10/01` thi chống đạo văn; `04/01` phản biện với thầy Nguyễn Trần Thi Văn), rà soát lại danh sách 14 mục còn thiếu và xác nhận cho phép chạy `npm audit fix` khi thấy cảnh báo `critical` làm nghẽn job `frontend` trên CI.
  - Kiểm tra lại kết quả `38/38` Python unittest PASS sau khi dọn import và đọc rà lại nội dung báo cáo Tuần 12 trước khi dán lên web.

## Phiên bổ sung tối ngày `01/12/2026` — Ghép `PR #18` (Toản) & Đồng bộ Tuần 12 (`PR #19`)

- **Ngày dùng:** `01/12/2026`
- **Công cụ / Model:** Antigravity
- **Prompt gốc đã dùng:** Sau khi Toản đẩy nhánh `feat/toan-week-12`, hỗ trợ kiểm tra diff, mở và ghép PR #18, cập nhật file Excel tiến độ (`BaoCaoTIenDo_TLCN_Tuan12.xlsx`) và soạn lại nội dung báo cáo Tuần 12 cho gọn.
- **Phần AI tạo ra / thực hiện:** Rà soát 13 tệp trên `feat/toan-week-12`, kiểm tra `/api/health` và `/api/analysis-capabilities` trên server staging HTTPS của Toản, mở và ghép `PR #18` sau khi CI đạt `5/5`, cập nhật `noi-dung-nop-web-tuan-12.md`, `ke-hoach-14-muc-thang-12.md`, `README.md`, sửa số lượng phân tách `38 + 5 = 43` trong `muc-09-kiem-thu-do-phu-defect-nop-web.md` và tạo lại `BaoCaoTIenDo_TLCN_Tuan12.xlsx` (`32 Hoàn thành / 6 Đang làm / 1 Chưa bắt đầu`).
- **Phần sinh viên kiểm tra và xác nhận:** Kiểm tra phản hồi `200 OK` của staging HTTPS, xác nhận CI `5/5` job xanh và `43/43` test Python PASS sau khi ghép `PR #18`, đọc rà lại toàn bộ văn bản báo cáo và file Excel trước khi nộp. (Nhật ký dùng AI của Toản cho `PR #18` được lưu riêng tại `docs/week-12/ai-usage-toan-week12.md`.)
