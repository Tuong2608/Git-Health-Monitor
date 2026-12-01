# Tuần 12 — Phân tích tĩnh, Bộ đo AI Review, Khung Word Tiểu luận & 14 mục cổng Khoa

Thực hiện ngày `01/12/2026` trên nhánh `codex/tuong-week12` (**PR #17**, đã hợp nhất), nhánh `feat/toan-week-12` (**PR #18**, đã hợp nhất) và `codex/tuong-week12-sync` (**PR #19** đồng bộ báo cáo cuối tuần), bám sát lịch nộp gia hạn mới trên cổng Khoa (`12/12` cho Mục 1, 2, 4 và `31/12` cho Mục 3, 5–14) cùng hai email hướng dẫn của thầy Phùng Huỳnh Xuân.

## Danh mục tài liệu Tuần 12

| Tài liệu / Minh chứng | Phụ trách | Nội dung chính |
|---|---|---|
| [Quy ước viết mã nhóm (`docs/coding-convention.md`)](../coding-convention.md) | Tưởng (`PR #17`) | Coding convention thực tế cho Java 21 / Spring Boot, TypeScript / React, Python và quy trình Git/CI/Secret |
| [Tổng hợp phân tích tĩnh (`static-analysis-summary.md`)](evidence/static-analysis-summary.md) | Tưởng (`PR #17`) | Báo cáo trước/sau và giải thích các cảnh báo từ `ruff`, `ESLint`, `tsc -b`, `npm audit`, `gitleaks` (phục vụ **Mục 8**) |
| Các file log thô (`Mục 8`) | Tưởng (`PR #17`) | [ruff-report.txt](evidence/ruff-report.txt), [eslint-report.txt](evidence/eslint-report.txt), [npm-audit-report.txt](evidence/npm-audit-report.txt), [gitleaks-report.txt](evidence/gitleaks-report.txt) |
| [Kế hoạch 14 mục tháng 12 (`ke-hoach-14-muc-thang-12.md`)](ke-hoach-14-muc-thang-12.md) | Tưởng (`PR #17`) | Theo dõi chính xác hạn `12/12`, `31/12` của 14 mục, báo cáo tuần 12–15 và lịch thi `03/01–10/01` + phản biện `04/01` |
| [Tài liệu tham khảo & Mục 12–13](tai-lieu-tham-khao-va-muc-12-13.md) | Tưởng (`PR #17`) | 10 tài liệu tham khảo đánh dấu `[Tài liệu ngoại ngữ]`, quy trình check trùng lặp (Mục 12) và khai `"Không có"` cho Mục 13 |
| [Khung Word Tiểu luận hợp nhất (`BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx`)](BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx) | Toản (`feat/toan-week-12`) | Bản Word ghép đủ Chương 1–5, TLTK, Phụ lục & 4 ảnh UI trên mẫu `BaoCao-Mau.docx` chuẩn HCMUTE (chờ điền số liệu thật RQ3/AI) |
| [Minh chứng Staging HTTPS (`staging-deployment-evidence.md`)](staging-deployment-evidence.md) & [Seed JSON](evidence/staging-seed-summary.json) | Toản (`feat/toan-week-12`) | Dựng thành công Azure VM Ubuntu (`https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com`), Caddy HTTPS & seed sẵn `petclinic` + `commons-csv` (**Mục 10**) |
| [Bổ sung Metric AI Review (`Mục 4`)](muc-04-bo-sung-metric-ai.md) & [measure_ai_review_metrics.py](../../tools/experiments/measure_ai_review_metrics.py) | Toản (`feat/toan-week-12`) | Bộ metric riêng cho AI Review + script đo tự động (`latency`, `JSON schema`, `evidenceAllowlist`, `403/409`) |
| [Nội dung nộp web Mục 7 (SRS/SDD/API)](muc-07-srs-sdd-api-nop-web.md) & [Mục 9 (Test/JaCoCo/Defect)](muc-09-kiem-thu-do-phu-defect-nop-web.md) | Toản (`feat/toan-week-12`) | Tài liệu đối chiếu chuẩn 24 nhóm endpoint, 177 test case, 89,07% JaCoCo và 5 defect để dán trực tiếp lên cổng Khoa |
| [Báo cáo Tuần 12 (Tưởng)](bao-cao-tuan-12-tuong.md) & [(Toản)](bao-cao-tuan-12-toan.md) | Riêng | Chi tiết từng đầu việc và minh chứng kiểm thử của mỗi thành viên |
| [AI Usage Log Tuần 12 (Tưởng)](ai-usage-tuong-week12.md) & [(Toản)](ai-usage-toan-week12.md) | Cả hai | Nhật ký sử dụng AI đầy đủ prompt, sản phẩm sinh ra và cách kiểm chứng |
| [Nội dung nộp web Tuần 12](noi-dung-nop-web-tuan-12.md) | Tưởng | Bản text thuần súc tích dán vào `BC tuần 12` (trước `06:47 02/12/2026`) |
