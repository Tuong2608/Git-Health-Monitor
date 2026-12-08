# Tuần 13 — Chốt hạn 12/12 (Mục 1, 2, 4), Đo nền AI Preview trên Staging, Slide Báo cáo thử & Kế hoạch Tuần 13–15

Thực hiện ngày `08/12/2026` trên các nhánh Tuần 13 (`PR #20`, `PR #21`, `PR #22`, `PR #23`) nhằm chuẩn bị đầy đủ hồ sơ trước buổi báo cáo/demo thử với GVHD (**PGS.TS. Hoàng Văn Dũng**), mốc hạn cứng **`12/12/2026`** của Mục 1, 2, 4 và đợt thu phiếu khảo sát thực tế `RQ3` (`Mục 11`).

## Danh mục tài liệu Tuần 13

| Tài liệu / Minh chứng | Phụ trách | Nội dung chính |
|---|---|---|
| [Ảnh giao diện mới Desktop (`ui-redesign-desktop.png`)](evidence/ui-redesign-desktop.png) & [Mobile (`ui-redesign-mobile.png`)](evidence/ui-redesign-mobile.png) | Tưởng (`PR #22`) | Thiết kế lại toàn bộ `frontend/` (Studio Pine Light, thanh tỷ lệ HHI/Coupling, bản đồ Hotspot có mức rủi ro, stepper 3 bước AI Review), giữ nguyên `backend/` và đạt `10/10` Playwright E2E |
| [Kế hoạch nước rút Tuần 13–15 & Bảo vệ (`plan-tuan-13-15.md`)](plan-tuan-13-15.md) | Tưởng (`PR #20`) | Phân công chi tiết từng tuần cho Tưởng, Toản và phần làm chung từ `08/12/2026` tới Hội đồng `18/01/2027` |
| [Đo nền AI Preview & Guard trên Staging (`evidence/ai-review-preview-staging-baseline.json`)](evidence/ai-review-preview-staging-baseline.json) | Tưởng (`PR #20`) | Đo thực tế trên Azure HTTPS staging khi tắt provider (`8/8` `ai-review-preview` `200 OK`, trung vị `267,27 ms`, `403 CONSENT_REQUIRED` PASS, `503 AI_PROVIDER_UNAVAILABLE`) |
| [Đo Mistral thật `codestral-latest` trên Staging (`evidence/ai-review-metrics.json`)](evidence/ai-review-metrics.json) | Toản (`feat/toan-week-13`) | Sửa lỗi schema prompt `DEF-06` (`LlmReviewService` + `aiT13`), nạp Mistral key lên Azure VM và đo live `8/8` mẫu `spring-petclinic`: `100%` Strict JSON Schema, `100%` `evidenceAllowlist`, median `5.800,65 ms`, p95 `6.534,53 ms`, `403/409` PASS, `0` rò rỉ trong `ai_review_audit` |
| [Phiếu chuẩn bị cập nhật Mục 4 & duyệt Mục 1, 2, 13 (`muc-04-cap-nhat-nop-web.md`)](muc-04-cap-nhat-nop-web.md) | Tưởng & Toản | Tổng hợp đầy đủ số liệu đo Mistral thật `8/8` trên staging và đoạn văn bản hoàn chỉnh sẵn sàng dán nộp Mục 4 trước hạn `12/12` |
| [Mẫu mời khảo sát RQ3 & bật Mistral VM (`mau-gui-khao-sat-rq3.md`)](mau-gui-khao-sat-rq3.md) | Tưởng (`PR #20–21`) | Tin nhắn mời bạn bè làm khảo sát RQ3 và hướng dẫn nhanh cho Toản bật Mistral key trên Azure VM |
| [AI Usage Log Tuần 13 — Tưởng (`ai-usage-tuong-week13.md`)](ai-usage-tuong-week13.md) & [Toản (`ai-usage-toan-week13.md`)](ai-usage-toan-week13.md) | Tưởng & Toản | Nhật ký sử dụng AI đầy đủ ngày, công cụ, prompt gốc, đầu ra và phần tự kiểm chứng của cả 2 thành viên |
| [Nội dung nộp web Tuần 13 (`noi-dung-nop-web-tuan-13.md`)](noi-dung-nop-web-tuan-13.md) | Tưởng (`PR #20`) | Bản chữ thuần dán vào `BC tuần 13` (hạn `06:47 09/12/2026`, tuần tùy chọn) |

> **Slide báo cáo thử 18 trang (`.pptx`):** Được xuất cục bộ tại `D:\02_University\TLCN_GitHealthMonitor\Slide_BaoCao_TLCN_GitHealthMonitor_Tuan13.pptx` (cập nhật `177` test tự động, staging HTTPS, ảnh giao diện Before/After thật, biểu đồ native và ghi chú thuyết trình chia đều 9 slide Tưởng + 9 slide Toản) để mang lên demo thử với GVHD; sẽ cập nhật thêm số liệu `RQ3` và `ai-review-metrics.json` thật trước bản bảo vệ cuối.
