# Kế hoạch chốt đủ 14 mục nộp cổng Khoa & Kỳ thi đầu tháng 01/2027 (Cập nhật ngày 01/12/2026)

*Đối chiếu trực tiếp từ `https://projects-fit.hcmute.edu.vn/?view=student-mytopic&topic=265` ngày `01/12/2026` và 2 email thông báo của thầy Phùng Huỳnh Xuân.*

---

## 1. Bảng theo dõi 14 mục nộp minh chứng + Báo cáo cuối cùng

| Mục | Tên mục trên cổng Khoa | Hạn mới | Cần GVHD? | Trạng thái (`01/12`) | Việc cần làm tiếp để đạt tiêu chí thầy Phụng |
|---|---|---|---|---|---|
| **1** | Mục tiêu của đề tài | `12/12/2026 16:44` | Có | `Chờ GVHD xác nhận` | Đã đạt dạng 1 dòng/mục tiêu đo được; nhắn thầy Hoàng Văn Dũng duyệt trước `12/12`. |
| **2** | Phạm vi thực hiện của đề tài | `12/12/2026 16:46` | Có | `Chờ GVHD xác nhận` | Đã nêu rõ In-Scope & Out-of-Scope; nhắc thầy duyệt cùng Mục 1, 4. |
| **3** | Bảng phân công công việc theo thành viên | `31/12/2026 16:48` | Không | `Đã nộp` (`16/11`) | Cập nhật lại trước `31/12` để gắn đủ link PR `#1..#19+` và tách dòng việc cụ thể không ghi chung. |
| **4** | Bản cam kết sản phẩm cuối cùng và bộ metric | `12/12/2026 16:49` | Có | `Chờ GVHD xác nhận` | **Đã có harness `measure_ai_review_metrics.py` & `muc-04-bo-sung-metric-ai.md` (`PR #18`)**; còn nạp API key Mistral lên staging chạy đo `ai-review-metrics.json` rồi cập nhật Mục 4 và nhắn thầy duyệt trước `12/12`. |
| **5** | Link Git public + cấp quyền Hội đồng | `31/12/2026 16:50` | Không | `Chưa nộp` | Kho đang Public với lịch sử đều từ Tuần 1–12; kiểm tra hướng dẫn trên web xem có cần add thêm username Hội đồng không; nộp trước `31/12`. |
| **6** | Nhật ký sử dụng AI (AI Usage Log) | `31/12/2026 22:32` | Không | `Chưa nộp` | Gom bảng liệt kê ngày, công cụ/model, prompt gốc, phần việc & link commit từ `docs/ai-usage/` và `docs/week-05..12/ai-usage-*.md`. |
| **7** | Tài liệu đặc tả yêu cầu & thiết kế (SRS/SDD) | `31/12/2026 22:33` | Không | `Chưa nộp` | **Đã chuẩn bị xong ở PR #18 (`docs/week-12/muc-07-srs-sdd-api-nop-web.md`)** với FR/NFR, ERD 11 bảng và 24 nhóm endpoint REST API; dán lên cổng Khoa kèm link commit trước `31/12`. |
| **8** | Phân tích tĩnh, quét secret & coding convention | `31/12/2026 22:34` | Không | `Chưa nộp` | **Đã chuẩn bị xong ở PR #17**: `ruff-report.txt` (`57` cảnh báo giữ nguyên), `eslint-report.txt` (`0` lỗi), `npm-audit-report.txt` (`1` critical `cross-spawn` trước/sau vá về `0`), `gitleaks-report.txt` (`0` leaks) và `docs/coding-convention.md`. |
| **9** | Kế hoạch kiểm thử, test case, độ phủ, defect | `31/12/2026 22:34` | Không | `Chưa nộp` | **Đã chuẩn bị xong ở PR #18 (`docs/week-12/muc-09-kiem-thu-do-phu-defect-nop-web.md`)**: 177 test case (`122` JUnit + `43` Python + `12` Playwright), `89,07%` JaCoCo và 5 defect `DEF-01..DEF-05`; dán lên web trước `31/12`. |
| **10** | Pipeline CI/CD & Link môi trường đang chạy | `31/12/2026 22:35` | Không | `Chưa nộp` | **Đã dựng xong ở PR #18:** Azure VM Ubuntu + Caddy HTTPS tại `https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com` (`/api/health` 200 OK, đã seed `petclinic` + `commons-csv`, log ở `staging-deployment-evidence.md`); gắn thêm link CI run xanh khi nộp web trước `31/12`. |
| **11** | Thực nghiệm người dùng (`RQ3`) & Cải tiến UI | `31/12/2026 22:35` | Không | `Chưa nộp` | **Đã mở khóa staging URL:** Gửi link staging + Google Form cho `5–10` người dùng thật làm `7` tác vụ, chạy `evaluate_rq3_sus.py` -> `rq3-results.json`, làm 1 PR cải tiến theo góp ý thật. |
| **12** | Báo cáo kiểm tra trùng lặp & Tài liệu tham khảo | `31/12/2026 22:36` | Không | `Chưa nộp` | **Đã chuẩn bị xong danh mục 10 `[Tài liệu ngoại ngữ]`** ở `docs/week-12/tai-lieu-tham-khao-va-muc-12-13.md`; chờ chạy check trùng lặp trên file Word/PDF cuối cùng. |
| **13** | Minh chứng kết quả nổi bật | `31/12/2026 22:36` | Có | `Chưa nộp` | Ghi rõ **`Không có`** (theo quy tắc thầy Phụng) và nhờ GVHD xác nhận trước `31/12`. |
| **14** | **Báo cáo cuối cùng của đề tài (PDF)** | **`31/12/2026 09:54`** | Có | `Chưa nộp` | **Đã ghép khung Word chuẩn mẫu Khoa (`BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx`, PR #18)**; chờ điền số liệu thật RQ3/AI Review, xuất PDF và gửi thầy Hoàng Văn Dũng duyệt trước `31/12`. |

---

## 2. Lịch Báo cáo tuần, Thi chống đạo văn & Bảo vệ

- **Báo cáo tuần 12 (BẮT BUỘC):** hạn **`06:47 02/12/2026`** *(nộp tối nay `01/12` bằng `docs/week-12/noi-dung-nop-web-tuan-12.md`)*.
- **Các báo cáo tuần sau:** Tuần 13 (`06:47 09/12` - tùy chọn), Tuần 14 (`06:47 16/12`), Tuần 15 (`06:47 23/12`).
- **Bài test chống đạo văn online (cá nhân từng thành viên):** **`03/01/2027 – 10/01/2027`** — vào `https://projects-fit.hcmute.edu.vn/?view=student-report-sessions` chọn khung giờ trước ít nhất `24h`, mở camera + share toàn màn hình, không xem tài liệu, tự luận theo đúng code và báo cáo đã nộp.
- **Báo cáo phản biện:** **`08:26 04/01/2027`** — GVPB: **thầy Nguyễn Trần Thi Văn**.
- **Báo cáo hội đồng:** **`08:26 18/01/2027`**.
