# Nhật ký sử dụng AI Tuần 12 — Trần Quang Toản (`23110158`)

- **Ngày thực hiện:** `01/12/2026`
- **Nhánh:** `feat/toan-week-12`

| STT | Ngày | Công cụ / Mô hình | Mục đích & Prompt chính | Phần AI hỗ trợ tạo (Tệp) | Phần sinh viên tự kiểm chứng & sửa đổi | Cách kiểm chứng |
|---:|---|---|---|---|---|---|
| 1 | `01/12/2026` | Antigravity AI Assistant | Đối chiếu kế hoạch Tuần 12 của Tưởng (`PR #17`) và email gia hạn cổng Khoa; tải mẫu `BaoCao-Mau.docx` từ Google Drive Khoa và ghép toàn bộ bản thảo Chương 1–5, TLTK `[Tài liệu ngoại ngữ]`, Phụ lục + 4 ảnh UI Before/After thành file Word khung | `docs/week-12/BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx`, `outputs/build_thesis_docx.py` | Kiểm tra cấu trúc bảng `T00..T13`, lọc các công thức LaTeX còn ký tự thô (`\min`, `{,}`, `√{...}`) và dấu `*` bọc backtick để render thuần Unicode/Word sạch hoàn toàn (`0` markdown rò rỉ) | Kiểm tra bằng script Python `python-docx`: xác nhận `15` mục `Heading 1`, `14` bảng, `4` ảnh nhúng, `0` leaked tokens |
| 2 | `01/12/2026` | Antigravity AI Assistant | Viết công cụ đo hiệu năng & tuân thủ schema/allowlist cho Trợ lý AI Review (`Mục 4`), kèm test mock độc lập; tổng hợp nội dung chuẩn cho `Mục 7` và `Mục 9` | `tools/experiments/measure_ai_review_metrics.py`, `tools/experiments/test_measure_ai_review_metrics.py`, `docs/week-12/muc-04-*.md`, `muc-07-*.md`, `muc-09-*.md`, `bao-cao-tuan-12-toan.md` | Đối chiếu từng URL/HTTP code trong `muc-07` với 5 Controller Java thật; giữ nguyên nguyên tắc trung thực không tạo số liệu giả cho Mistral `codestral-latest` hay `RQ3` khi chưa có key/VM | Chạy `py_compile` + `python -m unittest discover -s tools/experiments -v` đạt `43/43 PASS`; `git diff` xác nhận `backend/` và `frontend/` giữ nguyên `Code Freeze` |
