# Nhật ký sử dụng AI — Tuần 13 (Trần Văn Tưởng - 23110170)

*Ghi nhận theo đúng quy định Mục 6: ghi ngày, công cụ/model, tóm tắt prompt gốc, phạm vi AI tạo ra và phần sinh viên kiểm tra thực tế.*

---

## Phiên làm việc ngày `08/12/2026` — Nhánh `codex/tuong-week13` (`PR #20`)

- **Ngày dùng:** `08/12/2026`
- **Công cụ / Model:** Antigravity
- **Prompt gốc đã dùng:**
  1. Chuẩn bị các đầu việc cần làm và kịch bản demo thử với GVHD tuần 13.
  2. Lập kế hoạch phân công chi tiết cho cả hai thành viên từ tuần 13 đến lúc bảo vệ (bao gồm quyển báo cáo Word/PDF, 14 mục cổng Khoa và lịch ôn code chéo).
  3. Triển khai các phần việc Tuần 13 có thể làm ngay: chạy đo nền AI Preview & chốt chặn bảo mật trên staging HTTPS, chuẩn bị hồ sơ cập nhật Mục 4 & mẫu mời khảo sát RQ3, dựng bộ slide thuyết trình 18 trang (`.pptx`) và cập nhật báo cáo tuần 13.
- **Phần AI tạo ra / thực hiện:**
  - Chạy `tools/experiments/measure_ai_review_metrics.py --preview-only` vào server staging HTTPS `https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com` và lưu kết quả thực tế tại `docs/week-13/evidence/ai-review-preview-staging-baseline.json`.
  - Tạo thư mục tài liệu Tuần 13 gồm `docs/week-13/README.md`, `plan-tuan-13-15.md`, `muc-04-cap-nhat-nop-web.md`, `mau-gui-khao-sat-rq3.md`, `noi-dung-nop-web-tuan-13.md` và `ai-usage-tuong-week13.md`.
  - Viết script Python dựng bộ Slide báo cáo 18 trang (`D:\02_University\TLCN_GitHealthMonitor\Slide_BaoCao_TLCN_GitHealthMonitor_Tuan13.pptx`) tích hợp ảnh chụp UI thật (`ui-before-desktop.png`, `ui-after-desktop.png`, `ui-after-mobile.png`, `staging-live-https.png`), biểu đồ native (RQ1, RQ2 369 file, JaCoCo, NFR03) và ghi chú thuyết trình chia đều 2 thành viên, sau đó chuyển PDF qua LibreOffice để kiểm tra trực quan từng trang.
- **Phần sinh viên kiểm tra và xác nhận:**
  - Kiểm tra kết quả đo thực tế trên staging (`8/8` `ai-review-preview` `200 OK`, trung vị `267,27 ms`, `403 CONSENT_REQUIRED` đạt, `503 AI_PROVIDER_UNAVAILABLE` xác nhận provider đang tắt và tuyệt đối không ghi giả số liệu Mistral).
  - Rà soát lại toàn bộ kế hoạch chia việc để gửi Toản thống nhất, xem kiểm tra trực quan bộ slide 18 trang trước khi mang lên báo cáo thử với GVHD và kiểm tra lại nội dung báo cáo tuần 13 trước khi nộp.

## Phiên nâng cấp giao diện ngày `08/12/2026` — Nhánh `feat/tuong-week13-ui-redesign` (`PR #22`)

- **Ngày dùng:** `08/12/2026`
- **Công cụ / Model:** Antigravity (áp dụng skill `impeccable`, `frontend-design`, `emil-design-engineering`)
- **Prompt gốc đã dùng:** Thiết kế lại giao diện `frontend/` theo hướng công cụ phân tích chuyên nghiệp, bỏ vẻ đơn điệu và khử kiểu giao diện AI rập khuôn, giữ nguyên `backend/` và vượt qua toàn bộ bộ kiểm thử Playwright E2E.
- **Phần AI tạo ra / thực hiện:** Xây dựng hệ thống token màu Studio Pine Light, tích hợp font `Be Vietnam Pro` + `JetBrains Mono` (`frontend/index.html`), bộ icon SVG thống nhất (`frontend/src/components/Icons.tsx`), viết lại `index.css`, `App.css`, `App.tsx`, `AnalysisDashboard.tsx` (thanh App Bar màu xanh rêu đậm, segmented tabs, thẻ Hotspot có thanh mức độ rủi ro & trạng thái NULL nét đứt, thanh tỷ lệ đóng góp HHI & cường độ Temporal Coupling, biểu đồ Trend có lưới, console bằng chứng nền tối và thanh tiến độ 3 bước AI Review) và xuất ảnh minh chứng `docs/week-13/evidence/ui-redesign-desktop.png`, `ui-redesign-mobile.png`.
- **Phần sinh viên kiểm tra và xác nhận:** Kiểm tra trực quan ảnh chụp Desktop (`1440px`) & Mobile (`375px`), xử lý 3 lỗi hiển thị sau vòng QA đầu (đổi topbar từ sticky sang relative, tách nút `Mở #ID` đang chọn, dịu vòng chọn Hotspot), xác nhận `npm run lint` (`0` lỗi), `npm run build` đạt, `10/10` ca Playwright E2E PASS (`0` tràn ngang Mobile) và CI `5/5` job xanh.
