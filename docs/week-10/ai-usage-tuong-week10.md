# Nhật ký sử dụng AI — Tuần 10 (Trần Văn Tưởng - 23110170)

- **Sinh viên thực hiện:** Trần Văn Tưởng (`23110170`)
- **Tuần / Giai đoạn:** Tuần 10 (`13/11/2026 – 16/11/2026`)
- **Nhánh & Pull Request:** `codex/tuong-week10` → `PR #13` (merge commit `8e437fd`)
- **Công cụ / Mô hình:** Antigravity (`Gemini 4 Neon`) — khớp khai báo Tuần 10 trên cổng Khoa
- **Ghi chú minh bạch:** Tệp nhật ký này được bổ sung tổng hợp từ lịch sử commit `PR #13` (`8e437fd`) và phần khai báo Tuần 10 đã nộp trên cổng Khoa để đầy đủ hồ sơ Mục 6, không chỉnh sửa lùi các tệp lịch sử đã commit trước đó.

---

## 1. Sự cần thiết phải sử dụng AI và ranh giới kiểm soát

- **Lý do sử dụng AI có giới hạn:** Trong Tuần 10, khối lượng kỹ thuật gồm đồng thời 4 mảng độc lập (`5` kịch bản thực nghiệm `RQ2`, benchmark `10.000` commit trên `NFR03`, cấu hình đo độ phủ `JaCoCo` và công cụ chấm điểm `SUS` cho `RQ3`). Sinh viên sử dụng AI ở mức trợ lý tra cứu cấu hình Maven/Git và sinh khung script Python lặp để dành thời gian cốt lõi cho việc thiết kế kịch bản kiểm chứng giả thuyết, chạy đo trực tiếp trên phần cứng thật và rà soát sai lệch số liệu.
- **Ranh giới không giao cho AI:** Không dùng AI tạo hoặc ước lượng số liệu benchmark, không sinh dữ liệu khảo sát `RQ3` giả, không tự thay đổi ngưỡng nghiệp vụ (`+0.15` trên `BigDecimal`, quy tắc `INCOMPLETE_COVERAGE`).

---

## 2. Chi tiết hoạt động, lỗi tự phát hiện và bằng chứng làm chủ

| STT | Tác vụ (`STT` kế hoạch) | Phạm vi AI hỗ trợ | Lỗi / Hạn chế của AI mà sinh viên tự phát hiện & sửa | Tự kiểm chứng & Minh chứng |
|---:|---|---|---|---|
| 1 | Kịch bản kiểm chứng `RQ2` (`S1..S5`, `STT 31`) | Tra cứu cú pháp `git fast-import` và gợi ý khung script sinh repo kiểm thử trong `tools/experiments/evaluate_rq2_scenarios.py` | **Lỗi 1 (`S2`):** Bản nháp đặt dòng `from` trong luồng `git fast-import` sai vị trí khiến chuỗi commit đứt quan hệ cha–con và không kiểm chứng được `git mv` giữ `lineageKey`. **Lỗi 2 (`S3`):** Thiếu nhóm tập tin nền ổn định làm dịch phân vị ngoài ý muốn khi kiểm tra trượt cửa sổ quan sát. Sinh viên tự sửa cấu trúc stream và thiết kế lại quần thể nền cho `S3`. | Chạy thật qua `HistoricalSnapshotExport` và `rq2_trends`: `5/5` kịch bản `S1..S5` đạt; lưu toàn bộ JSON tại `docs/week-10/evidence/rq2-scenarios/`. |
| 2 | Benchmark hiệu năng `10.000` commit (`STT 32`, `NFR03`) | Gợi ý khung script đo nhiều vòng lặp `tools/experiments/run_benchmark.py` và xuất báo cáo `docs/week-10/benchmark-report.md` | Sinh viên cố định quy trình chạy `3` lần lặp ở `3` mốc `1.000 / 5.000 / 10.000` commit ngay trên máy thật (i3-7020U), tách bạch rõ thời gian lõi (`48,96 s`) với chi phí khởi động JVM/CLI (`73,25 s`), xác định nút cổ chai nằm ở `JGit ingestion` (`92,2%`) thay vì lấy số ước lượng. | Lưu kết quả đo gốc tại `docs/week-10/evidence/benchmark-results.json`; kiểm tra `NFR03 <= 10 phút` đạt với biên an toàn lớn. |
| 3 | Tích hợp `JaCoCo 0.8.12` (`NFR08`) và công cụ chấm `SUS` (`STT 33`) | Tra cứu cấu hình `jacoco-maven-plugin 0.8.12` trong `backend/pom.xml`, gợi ý khung `tools/experiments/evaluate_rq3_sus.py` và kiểm thử đơn vị | Sinh viên tách bạch minh bạch độ phủ khi chạy không có DB (`49/49` test, tổng `64,06%`, `gitanalyzer 87,92%`) với kết quả chạy full-stack PostgreSQL 18.3 do Toản thực hiện ở `PR #14` (`122/122` test, tổng `89,07%`), tránh gộp nhầm hai ngữ cảnh đo. | Chạy `mvnw test` (`49/49` PASS không DB), `unittest` Python (`test_rq2_scenarios.py`, `test_rq3_sus.py` PASS), lưu `docs/week-10/evidence/jacoco-coverage-summary.json`. |
