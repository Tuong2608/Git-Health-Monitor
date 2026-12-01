# Hồ sơ Kiểm thử, Độ phủ Mã nguồn & Theo dõi Defect (`Mục 9` — Hạn `31/12/2026`)

Tài liệu tổng hợp nội dung chuẩn để dán lên **Mục 9** trên cổng Khoa (`projects-fit.hcmute.edu.vn`), trích xuất trực tiếp từ các biên bản chạy kiểm thử thật trên PostgreSQL 18.3, CI GitHub Actions và lịch sử PR `#1..#18`.

---

## 1. Kế hoạch và Tổng quan Các Tầng Kiểm thử Tự động

Hệ thống áp dụng chiến lược kiểm thử 4 tầng tự động hoàn toàn trong GitHub Actions (`.github/workflows/ci.yaml`), tổng cộng **177 ca kiểm thử tự động** (`122` JUnit + `43` Python + `12` Playwright E2E):

| Tầng kiểm thử | Công cụ / Môi trường | Số lượng ca | Phạm vi kiểm chứng chính | Nguồn trong Repo |
|---|---|---:|---|---|
| **Backend Unit & Integration** | JUnit 5 + Spring Boot Test + PostgreSQL 18.3 thật + Lizard 1.24.3 | **122 / 122 PASS** | `GitIngestion`, `Lizard`, `RepositoryMetricCalculator`, Flyway `V1..V4`, hàng đợi `SKIP LOCKED`, lease/heartbeat, `BigDecimal` edge `+0.15`, `LlmReviewService` & HTTP end-to-end | `backend/src/test/java/com/example/demo/` |
| **Python Experiment & Tools** | Python `unittest` | **43 / 43 PASS** *(38 ca trước Tuần 12 + 5 ca Tuần 12 cho `measure_ai_review_metrics`)* | Chia cắt thời gian `RQ1`, kịch bản `S1..S5` `RQ2`, phân rã độ phủ 369 file, tính điểm `SUS` Tiếng Việt/Anh và bộ đo `AI Review Mục 4` | `tools/experiments/test_*.py` |
| **Frontend UI & Responsive E2E** | Playwright + Chromium (`1440×1000` & `375×812`) | **12 ca** (`10/10` mock PASS; `2` ca live kèm backend) | Luồng đăng ký kho, enqueue job, heatmap/chi tiết file, ngắt nét trend, AI Review 3 bước, `AbortController` chống stale response và chống tràn ngang Mobile `375px` | `frontend/e2e/` |
| **API Latency & Security Live Check** | `measure_api_latency.py` + `demo-video` live capture | Xác nhận PASS | `POST /analyses` `202` max `46,00 ms`, `GET /hotspots` p95 `28,42 ms`, chặn `403 CONSENT_REQUIRED`, `409 CONTEXT_CHANGED_PREVIEW_AGAIN`, bảng `ai_review_audit` | `docs/week-11/evidence/nfr01-nfr02-api-latency.json` |

---

## 2. Kết quả Độ phủ Mã nguồn JaCoCo `0.8.12` (Full-Stack trên PostgreSQL 18.3)

Báo cáo gốc: `docs/week-10/evidence/jacoco-fullstack-coverage.json` (lượt chạy `./mvnw verify` toàn bộ 122 test trên PostgreSQL 18.3 thật trước mốc Code Freeze):

| Package | Số lớp | Dòng đã phủ / Tổng dòng | Line Coverage | Branch Coverage | Đạt ngưỡng `NFR08 >= 70%` |
|---|---:|---:|---:|---:|---|
| `com.example.demo.repository` | 7 | `48 / 48` | **100,00%** | `96,67%` | ĐẠT |
| `com.example.demo.api` | 2 | `14 / 14` | **100,00%** | `75,00%` | ĐẠT |
| `com.example.demo.monitoring` | 19 | `333 / 352` | **94,60%** | `75,00%` | ĐẠT |
| `com.example.demo.gitanalyzer` | 24 | `794 / 901` | **88,12%** | `66,67%` | ĐẠT |
| `com.example.demo.aireview` | 29 | `438 / 510` | **85,88%** | `60,31%` | ĐẠT |
| **Toàn bộ Backend** | **74** | **1.630 / 1.830** | **89,07%** | **67,80%** | **ĐẠT** |

---

## 3. Nhật ký Defect Đã Phát hiện, Sửa lỗi và Trạng thái Hiện tại

| Mã | Nguồn phát hiện | Mô tả lỗi (Defect) | Mức độ | Trạng thái & Bản sửa |
|---|---|---|---|---|
| **DEF-01** | Tự kiểm thử Playwright Mobile (`375×812`) Tuần 11 | Bố cục `.metric-guide` và phần `FileView` gây tràn ngang màn hình (`scrollWidth > innerWidth`) khi đóng/mở `<details>` ở độ rộng `375px` | Trung bình | **ĐÃ ĐÓNG (PR #15):** Bổ sung `overflow-wrap: anywhere` / `min-width: 0` trong `frontend/src/App.css`, bổ sung ca kiểm thử E2E thứ 12 xác nhận PASS trên `375×812` |
| **DEF-02** | Rà soát parser Google Form tiếng Việt Tuần 11 | `evaluate_rq3_sus.py` chưa nhận dạng nhãn `"Đạt (1)"` / `"Không đạt (0)"` xuất ra từ Google Form tiếng Việt và bị lệch khi có khoảng trắng/dòng trống | Trung bình | **ĐÃ ĐÓNG (PR #16):** Chuẩn hóa parser trong `tools/experiments/evaluate_rq3_sus.py`, thêm test trong `test_rq3_sus.py` |
| **DEF-03** | Quét `npm audit --audit-level=high` Tuần 12 | Xuất hiện lỗ hổng mới `cross-spawn 7.0.0 - 7.0.6` (Critical) và `minimatch` (`9` moderate) trong `frontend/package-lock.json` | Cao / Critical | **ĐÃ ĐÓNG (PR #17):** Chạy `npm audit fix`, cập nhật lockfile đưa về `0` lỗ hổng và build/lint lại `0` lỗi |
| **DEF-04** | Kiểm tra tĩnh Python (`ruff 0.17.3`) Tuần 12 | `13` lỗi unused import (`F401`) và thứ tự import (`I001`) trong `tools/experiments/` | Thấp | **ĐÃ ĐÓNG (PR #17):** Dọn sạch 13 lỗi `F401/I001` và chạy lại `unittest` đạt 100% PASS |
| **DEF-05** | Nghiệm thu sản xuất video demo trực tiếp (`30/11`) | Khi backend chạy live với stub/LLM, `ReviewContextBuilder` đặt `path` trong `excerpts[0].path` còn `GET /api/health` trả text `"OK"`, đồng thời `LINEAGE_AMBIGUOUS` v1 làm 6/6 cặp OSS bị chặn so sánh toàn phần | Ranh giới / Cải tiến v2 | **ĐÃ GHI NHẬN:** Giữ nguyên cơ chế bảo thủ `LINEAGE_AMBIGUOUS` làm giới hạn thiết kế v1 (Ch. 5) và định hướng mở rộng ở `v2` |
