# Nhật ký sử dụng AI — Tuần 14 (Trần Quang Toản - 23110158)

- **Sinh viên phụ trách:** Trần Quang Toản (`23110158`)
- **Tuần / Giai đoạn:** Tuần 14 (`14/12/2026`)
- **Nhánh & Pull Request:** `feat/toan-review-workspace` → `PR #25` (commits `62dc24b`, `631fccc`, merge `bdc5f7f`)
- **Công cụ / Mô hình:** Codex (theo ghi chú công cụ AI trong mô tả `PR #25`)
- **Ghi chú minh bạch:** Bản nhật ký này tổng hợp trực tiếp từ thông tin commit `62dc24b`, `631fccc`, báo cáo đối chứng `docs/prompts/ai-review-v5.1-results.md` và kiểm chứng CI của `PR #25` để đồng bộ hồ sơ Mục 6; Toản rà soát và bổ sung chi tiết thao tác cá nhân nếu cần trước hạn `31/12`.

---

## 1. Sự cần thiết phải sử dụng AI và ranh giới kiểm soát

- **Lý do sử dụng AI có giới hạn:** Sau khi tiếp nhận nhận xét thực tế từ `6` người dùng thử biểu mẫu khảo sát trên staging HTTPS, `PR #25` cần xử lý đồng thời nhiều hạng mục phức tạp trong cùng chu kỳ: cải thiện bố cục di động và thêm trình đọc mã nguồn tại snapshot (`CodeViewer`), bổ sung bộ lọc server/so sánh thứ hạng, tích hợp `JavaParser 3.27.1` để kiểm chứng nhánh điều kiện (`if`) trong Trợ lý AI Review `V5.1`/`AUTO`, và viết bộ kiểm thử bao phủ đầy đủ 3 tầng (`JUnit`, `Python`, `Playwright`). AI hỗ trợ tăng tốc phần khung mã nguồn, cấu trúc JSON Schema (`v4`, `v5`, `v5.1`) và khung test hồi quy.
- **Ranh giới không giao cho AI:** Không dùng AI bịa kết quả đối chứng `60` hàm Java; toàn bộ lượt đo `V5` và `V5.1` được chạy thật qua `PairedReviewBenchmark.java` với Mistral `codestral-latest` (`temperature = 0`), giữ nguyên và báo cáo trung thực cả các trường hợp mâu thuẫn hướng nhánh (`6` ca) và các lượt cần chạy lại sau giới hạn tần suất.

---

## 2. Chi tiết hoạt động, lỗi kỹ thuật phát hiện và kiểm chứng

| STT | Hạng mục (`PR #25`) | Phạm vi AI hỗ trợ | Điểm kỹ thuật sinh viên trực tiếp quyết định / kiểm soát | Tự kiểm chứng & Minh chứng |
|---:|---|---|---|---|
| 1 | Nâng cấp UI/UX Desktop & Mobile theo góp ý `6` người khảo sát (`commit 62dc24b`) | Hỗ trợ tái cấu trúc `AnalysisDashboard.tsx`, `App.css`, bổ sung trình đọc mã nguồn chốt theo `headSha`, chọn dòng thân thiện cảm ứng và kiểm thử `frontend/e2e/week8.spec.ts` | Quyết định giữ toàn bộ quy trình xem trước (`preview`) gắn `contextHash` SHA-256 khi người dùng chọn dải dòng trên `CodeViewer`; tách trạng thái `OUT_OF_SCOPE_LINEAGE_AMBIGUOUS` (`git-metrics-v3`, `DEF-07`) để không báo sai mức phủ của snapshot. | `npm run lint` (`0` lỗi), `npm run build` đạt, `44` ca Playwright E2E trên CI PASS (`0` tràn ngang di động `375px`). |
| 2 | AI Review `V5.1`/`AUTO` kèm kiểm chứng AST bằng `JavaParser 3.27.1` (`commit 631fccc`) | Hỗ trợ viết `ReviewAnalysis.java`, `ReviewV4/V5/V51.java`, `MetricClaims.java`, 3 lược đồ JSON đầu ra và các lớp kiểm thử `ReviewV4Tests`, `ReviewV5Tests`, `ReviewV51Tests` | Chốt nguyên tắc chỉ dùng AST cục bộ (`JavaParser`) để **kiểm chứng ngược** nhận xét của LLM (đối chiếu hướng nhánh `if` và trích lệnh nguyên văn), giữ chế độ `AUTO` chọn `V5.1` khi có đầu vào AST và fallback `V5` khi không có AST; bổ sung xử lý rate-limit rõ ràng cho nhà cung cấp LLM. | `213/213` JUnit PASS trên PostgreSQL 18; `66/66` Python unittest PASS; CI GitHub Actions `5/5` job xanh. |
| 3 | Thực nghiệm đối chứng có ghép cặp `60` hàm Java trên `3` kho công khai & triển khai Azure staging | Hỗ trợ viết khung chạy `PairedReviewBenchmark.java` và tổng hợp bảng số liệu tại `docs/prompts/ai-review-v5.1-results.md` | Tự kiểm tra đối chiếu từng ca trên `commons-cli`, `commons-lang`, `spring-petclinic` (`60/60` cặp hợp lệ): ghi nhận thẳng thắn cả điểm mạnh (`40/40 = 100%` hàm có AST được đối chiếu nhánh) lẫn hạn chế (`6` ca mâu thuẫn hướng `if`, phép gộp `AUTO` đạt `55/60 = 91,7%` là ước tính hậu nghiệm chưa phải lượt chạy độc lập). Triển khai bản mới lên Azure HTTPS staging. | Lưu đầy đủ báo cáo đối chứng tại `docs/prompts/ai-review-v5.1-results.md`; xác nhận staging HTTPS hoạt động ổn định (`/api/health` OK, `/api/repositories/overview` 200). |
