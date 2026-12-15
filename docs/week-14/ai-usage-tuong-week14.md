# Nhật ký sử dụng AI — Tuần 14 (Trần Văn Tưởng - 23110170)

- **Sinh viên thực hiện:** Trần Văn Tưởng (`23110170`)
- **Tuần / Giai đoạn:** Tuần 14 (`09/12/2026 – 15/12/2026`)
- **Nhánh & Pull Request liên quan:** Review & merge `PR #25` (`feat/toan-review-workspace` → `main @ bdc5f7f`), hồ sơ nộp cổng Khoa hạn `12/12` và cập nhật bộ Tiểu luận / Slide / Tiến độ Tuần 14
- **Công cụ / Mô hình:** Antigravity (`Gemini 4 Neon`)

---

## 1. Sự cần thiết phải sử dụng AI và ranh giới kiểm soát

- **Lý do sử dụng AI có giới hạn:** Tuần 14 tập trung vào 3 việc cần độ chính xác chéo cao trong thời gian ngắn: (1) rà soát diff lớn của `PR #25` (`80` tệp, `+8.320 / -2.071` dòng) trước khi ghép vào `main`, (2) chụp ảnh giao diện thực tế từ môi trường Azure HTTPS staging và cập nhật đồng bộ quyển Tiểu luận Word (`70` trang, `12` hình, `20` bảng) cùng bộ Slide bảo vệ (`19` trang), và (3) đối chiếu công thức/tiến độ bảng Excel Tuần 14. AI chỉ được dùng để hỗ trợ kiểm tra chéo, tự động hóa bước dựng tệp Word/Slide/Excel và soát định dạng.
- **Ranh giới không giao cho AI:** Không dùng AI tự quyết định chấp nhận PR khi chưa có bằng chứng CI xanh và kiểm tra thực tế trên staging; không sinh trước số liệu điểm `SUS` hay tỷ lệ hoàn thành tác vụ `RQ3` khi chưa xuất đủ file CSV khảo sát; không sửa lùi các tệp nhật ký AI cũ đã commit ở Tuần 3–13.

---

## 2. Chi tiết hoạt động, lỗi tự phát hiện và bằng chứng làm chủ

| STT | Công việc thực hiện | Phạm vi AI hỗ trợ | Lỗi / Điểm chưa chuẩn sinh viên tự phát hiện & điều chỉnh | Tự kiểm chứng & Minh chứng |
|---:|---|---|---|---|
| 1 | Rà soát & nộp cập nhật Mục 1, 2, 4 đúng hạn `12/12` và gom góp ý khảo sát từ `6` bạn dùng thử | Hỗ trợ rà soát tính nhất quán số liệu giữa 3 mục cổng Khoa với mã nguồn thực tế (`33` API, `11` bảng, kết quả đo Mistral `8/8` ở Mục 4) | Tự đối chiếu hạn nộp thực tế trên cổng Khoa, gửi biểu mẫu cho bạn bè dùng thử staging HTTPS và chuyển trực tiếp phản hồi UI/UX (bố cục di động, đọc mã nguồn tại snapshot, bộ lọc) sang cho Toản để cải thiện trong `PR #25`. | Hoàn tất nộp đúng hạn `12/12` kèm 3 tệp Word chuẩn (`Nop_Web_Khoa_12_12/`). |
| 2 | Review & merge `PR #25` vào `main` (`bdc5f7f`) | Hỗ trợ phân tích diff `80` tệp (`JavaParser 3.27.1`, `ReviewAnalysis`, `CodeViewer`, `git-metrics-v3`) và tự động chụp `9` ảnh màn hình Retina trên staging thật (`Desktop 1440px` & `Mobile 375px`) | Sinh viên tự xác minh các tiêu chí bắt buộc trước khi merge: không làm hỏng chốt chặn bảo mật `403`/`409`, không lộ khóa API, không tràn ngang di động (`scrollWidth <= innerWidth` tại `375px`), và kiểm tra phản hồi thực tế trên Azure HTTPS staging sau khi ghép. | CI GitHub Actions run `#49226159269` đạt `5/5` job xanh (`323` test mặc định: `213` JUnit + `66` Python + `44` Playwright E2E CI, `Gitleaks 0` rò rỉ); `/api/health` trả `OK`, `/api/repositories/overview` trả `200`. |
| 3 | Cập nhật quyển Tiểu luận Word (`70` trang), bộ Slide (`19` trang) và bảng tiến độ Tuần 14 | Hỗ trợ script `python-docx`, `python-pptx`, `matplotlib` và `openpyxl` để cập nhật hình ảnh thực tế từ `PR #25`, bổ sung biểu đồ đối chứng `60` hàm Java (`V5` vs `V5.1`/`AUTO`) và tính lại công thức Excel | **3 lỗi thực tế tự phát hiện khi kiểm tra bản xuất PDF/ảnh:** (1) Số liệu `JaCoCo 89,07%` là mốc đo ở `122` JUnit (Tuần 10), yêu cầu ghi rõ mốc đo trung thực thay vì gán nhầm cho bản `213` JUnit mới; (2) Nhãn biểu đồ `fig_4_5` đè nhau và phần mở đầu Word bị nhảy sang trang 14 (lệch khung 13 trang chuẩn), cùng lỗi căn lề chữ nhiều dòng ở Slide 14 → đã sửa dứt điểm; (3) Giữ trung thực trạng thái `RQ3` đang hoàn tất xuất CSV, không bịa điểm `SUS`. | Xuất kiểm tra PDF bằng LibreOffice (`0` lỗi audit trên Word 70 trang, `0` lỗi XML trên Slide 19 trang, `0` lỗi công thức Excel Tuần 14 với `33` Hoàn thành / `5` Đang làm / `1` Chưa bắt đầu). |
| 4 | Kiểm toán và tổng hợp toàn bộ nhật ký sử dụng AI (`Mục 6`) | Hỗ trợ đối chiếu tự động `20` tệp log trong GitHub với `13` tuần báo cáo trên cổng Khoa để phát hiện tệp thiếu và chỗ lệch tên công cụ | Sinh viên quyết định giữ nguyên toàn bộ `20` tệp lịch sử đã commit (không sửa lùi lịch sử Git), chỉ bổ sung minh bạch các tệp còn thiếu (`W10 Tưởng`, `W14`) và lập bảng tổng hợp chuẩn giải trình rõ **sự cần thiết dùng AI** và **12 lỗi thực tế tự phát hiện** theo đúng góp ý của GVHD. | Lưu tại `docs/ai-usage/README.md` và xuất tệp Word nộp Mục 6 trước hạn `31/12`. |
