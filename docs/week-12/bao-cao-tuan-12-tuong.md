# Báo cáo Tuần 12 — Trần Văn Tưởng (23110170)

- **Ngày thực hiện:** `01/12/2026`
- **Nhánh:** `codex/tuong-week12` (`PR #17`)

## 1. Công việc thực hiện trong Tuần 12

1. **Đối chiếu lại hạn nộp trên cổng Khoa (`projects-fit.hcmute.edu.vn` topic 265) & 2 email của thầy Phùng:**
   - Cập nhật lại lịch thật đã gia hạn: **Mục 1, 2, 4** hạn **`12/12/2026`** (cần GVHD duyệt); **Mục 3, 5–13** hạn **`31/12/2026`**; **Mục 14 (PDF cuối)** hạn **`09:54 31/12/2026`**; kỳ test chống đạo văn online diễn ra **`03/01–10/01/2027`**; phản biện với thầy Nguyễn Trần Thi Văn ngày **`04/01/2027`**.
   - Lập bảng theo dõi đủ 14 mục tại [ke-hoach-14-muc-thang-12.md](ke-hoach-14-muc-thang-12.md).
2. **Hoàn thiện bộ minh chứng thô cho Mục 8 (`Phân tích tĩnh, Quét secret & Coding Convention`):**
   - Chạy `ruff 0.17.3` trên `tools/experiments/` và `deploy/seed_staging.py`: phát hiện `70` cảnh báo ban đầu; sửa an toàn `13` lỗi `F401/I001` (unused import & import order), chạy lại toàn bộ **`38/38` Python unittest PASS**, giữ nguyên `57` cảnh báo gợi ý còn lại trong [ruff-report.txt](evidence/ruff-report.txt).
   - Chạy `npm run lint` và `npm run build` (`tsc -b && vite build`) trong `frontend/`: đạt **`0` lỗi, `0` cảnh báo** ([eslint-report.txt](evidence/eslint-report.txt)).
   - Chạy `npm audit` trong `frontend/` phát hiện lỗ hổng mới công bố `cross-spawn 7.0.0 - 7.0.6` (Critical) và `minimatch` (`9` moderate) làm `npm audit --audit-level=high` báo lỗi (`ExitCode: 1`); đã chạy `npm audit fix` cập nhật `frontend/package-lock.json` đưa xuống **`0` lỗ hổng** và lưu cả log trước-sau trong [npm-audit-report.txt](evidence/npm-audit-report.txt).
   - Chạy `gitleaks 8.30.1` quét `51` commit (`5.86 MB`) toàn lịch sử Git -> **`no leaks found`** ([gitleaks-report.txt](evidence/gitleaks-report.txt)).
   - Viết tài liệu quy ước mã nguồn thực tế tại [docs/coding-convention.md](../coding-convention.md).
3. **Chuẩn bị sẵn nội dung Mục 12 & Mục 13:**
   - Lập danh mục 10 tài liệu tham khảo có đánh dấu `[Tài liệu ngoại ngữ]` và mẫu `"Không có"` cho Mục 13 tại [tai-lieu-tham-khao-va-muc-12-13.md](tai-lieu-tham-khao-va-muc-12-13.md).

## 2. Việc còn lại chưa hoàn thành trong Tuần 12

- Chưa dựng VM Ubuntu Staging sống (`Mục 10`), chưa thu phiếu khảo sát `5–10` người dùng thật `RQ3` (`Mục 11`), chưa đo metric phản hồi AI trên ca mẫu (`Mục 4`) và chưa ghép file PDF báo cáo cuối cùng theo mẫu Khoa (`Mục 14`). Toàn bộ các việc này tiếp tục xử lý trong các tuần 12–15 trước hạn `12/12` và `31/12`.
