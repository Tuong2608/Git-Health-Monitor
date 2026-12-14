# Git Health Monitor

## AI Review V5.1 · 14/12/2026

Bản hiện tại tích hợp JGit, Lizard, PostgreSQL và AI Review. Trong chi tiết file Java, chọn đoạn mã rồi bấm **Xem trước dữ liệu gửi** để đọc điều kiện Java và bối cảnh Git. Bật `APP_AI_REVIEW_ENABLED=true` để dùng luồng này. Bản xem trước hoạt động cả khi nhà cung cấp AI chưa được bật. Khi cấu hình Mistral và người dùng xác nhận, hệ thống đối chiếu các dự đoán nhánh với mã tại snapshot. Mặc định `APP_AI_REVIEW_PROMPT_VERSION=AUTO` chọn V5.1 nếu phân tích Java tạo được đầu vào kiểm chứng, còn lại dùng V5. V5.1 dùng ID theo ngữ cảnh, đối chiếu riêng câu lệnh trực tiếp và hiển thị thời gian chờ khi có. Có thể cố định `V3`, `V4`, `V5` hoặc `V51` để đối chứng.

- [Thiết kế và cách đo V5.1](docs/prompts/ai-review-v5.1.md)
- [Đối chứng V5 và V5.1 trên ba repo](docs/prompts/ai-review-v5.1-results.md)

- [Phạm vi, giới hạn và cách đo V5](docs/prompts/ai-review-v5.md)
- [Kết quả đo các bản V3, V4 và V5](docs/prompts/ai-review-v5-results.md)
- [Đối chứng prompt V5 trước và sau tinh chỉnh](docs/prompts/ai-review-v5-prompt-results.md)
- [Hợp đồng API](docs/api-contract.md)

## Mốc bàn giao trước đây

Các ghi chú theo tuần bên dưới mô tả trạng thái tại thời điểm bàn giao.

Bản thực hành tuần 3 của Toản: đăng ký URL repository, lưu PostgreSQL, xem danh sách/chi tiết qua REST API và React; biểu đồ Recharts dùng **dữ liệu minh họa** có nhãn riêng. Backend hiện tại **có module đọc Git đơn lập chưa nối adapter, đã có job/snapshot/cảnh báo trên PostgreSQL nhưng mặc định tắt; chưa tính metric và chưa gọi LLM**.

Nhóm đã có PoC/feasibility riêng để xác minh hướng dùng JGit và Lizard; PoC này **chưa được tích hợp vào backend hiện tại**. Baseline metric chuẩn bị cho giai đoạn cài đặt nằm tại [Metric Specification v1](docs/metric-spec-v1.md).

Tài liệu bắt đầu: [Bộ bàn giao tuần 3](docs/week-03/README.md).

## Công nghệ thực tế

- Java 21, Spring Boot **4.1.1** (kế thừa repo; đề cương v3 ghi Boot 3, cần nhóm xác nhận khác biệt).
- PostgreSQL 18, Spring Data JPA, Flyway; V1 tạo bảng `tracked_repository`, V2 thêm 10 bảng job/snapshot/metric/cảnh báo.
- React 19, TypeScript, Vite 8, Recharts; dùng Node 24 như CI.

## Chạy local bằng Docker và Vite

1. Cần Docker Engine đang chạy, Node 24 và npm.
2. Sao chép `.env.example` thành `.env`, đặt mật khẩu local riêng.
3. Từ thư mục gốc: `docker compose up --build -d`.
4. Trong `frontend`: `npm ci`, rồi `npm run dev`.
5. Mở `http://localhost:5173`. Backend ở `http://localhost:8080/api/health`.

Compose chỉ bind cổng database/backend vào localhost. Cờ cho phép đăng ký được bật trong Compose cho thử nghiệm local. `.env` không được commit. Không chạy `docker compose down -v` nếu muốn giữ dữ liệu.

## Chạy với PostgreSQL và Java có sẵn

Tạo database phát triển riêng, ví dụ `git_health_monitor`, không dùng database quan trọng. Trong PowerShell:

```powershell
$env:JAVA_HOME='DUONG_DAN_JDK_21'
$env:PATH="$env:JAVA_HOME\bin;$env:PATH"
$env:DB_URL='jdbc:postgresql://localhost:5432/git_health_monitor'
$env:DB_USERNAME='TEN_USER_DATABASE'
$env:DB_PASSWORD='MAT_KHAU_LOCAL_CUA_BAN'
$env:APP_REGISTRATION_ENABLED='true'
cd backend
.\mvnw.cmd spring-boot:run
```

Mở terminal thứ hai, vào `frontend`, chạy `npm ci` và `npm run dev`. Vite chuyển tiếp `/api` tới backend local. Backend **không tự đọc `.env`** khi chạy trực tiếp bằng Maven; `.env` ở root dành cho Compose.

## Kiểm thử

Dùng database thử nghiệm riêng vì bộ test ghi dữ liệu.

- Backend: cấu hình `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` rồi chạy `backend/mvnw -B -ntp verify` (Windows: `mvnw.cmd`). Flyway chạy trên PostgreSQL thật.
- Frontend: `npm run lint`, `npm run build`, `npx playwright install chromium`, `npm run test:e2e`.
- Mặc định test browser mock API, test live được skip có lý do. Muốn chạy live, khởi động backend ở port 8080 trên database test và đặt `GHM_LIVE_BACKEND=1` trước `npm run test:e2e`.
- Báo cáo backend: `backend/target/surefire-reports/`; browser: `frontend/playwright-report/`.
- Module đọc Git (tuần 6) không cần database: `mvnw.cmd -B -ntp test "-Dtest=GitIngestion*Tests"` chạy được cả bộ ngay cả khi Docker/PostgreSQL đang hỏng.

## Phạm vi và triển khai

Bộ đặc tả tuần 4 của Toản: [yêu cầu, rule/NFR, API và ADR](docs/week-04/README.md). Đây là thiết kế để review, không đồng nghĩa các endpoint tương lai đã triển khai.

Bộ thiết kế tuần 5 của Toản: [database 10 bảng, wireframe, thực nghiệm và minh chứng](docs/week-05/README.md).

Bộ cài đặt tuần 6 của Toản: [snapshot, PostgreSQL job/scheduler, cảnh báo, API và kiểm thử](docs/week-06/README.md). Cần adapter `AnalysisPipeline` của module Git/metric để phân tích repository thật. `APP_ANALYSIS_ENABLED` và `APP_ANALYSIS_WRITES_ENABLED` mặc định `false`; chỉ bật trong môi trường nhóm kiểm soát sau khi có adapter. Xem [hướng dẫn tích hợp](docs/week-06/ban-giao-tuong.md).

Tuần 7: [API file/evidence/coupling/trend/comparison, retry job và metric nullable](docs/week-07/README.md). V3 giữ dữ liệu chưa đo được là null; xem [hợp đồng tích hợp mới](docs/week-07/integration-contract.md) trước khi nối adapter.

- URL hợp cú pháp chưa chứng minh repo tồn tại/công khai. Module đọc Git của Tưởng chỉ phát hiện điều đó khi clone/fetch thất bại, tức vẫn **không** có xác nhận sớm tại thời điểm đăng ký.
- Có chuẩn hóa URL, chống trùng tại database, giới hạn `size` của danh sách 1–100, CORS theo danh sách origin.
- Chưa có authentication/quota. Đăng ký mặc định **tắt** (`APP_REGISTRATION_ENABLED=false`); chỉ bật cho phiên thử nghiệm được kiểm soát. CORS không thay thế xác thực/phân quyền.
- **Trước khi triển khai bản này lên Render phải cấu hình PostgreSQL và DB_*:** skeleton cũ không cần DB nhưng bản mới có Flyway/JPA nên sẽ không khởi động nếu thiếu kết nối.
- Hướng dẫn và giới hạn staging: [staging-week3.md](docs/week-03/staging-week3.md).

Bản review tích hợp tuần 4: [kiến trúc](docs/architecture.md), [đối chiếu Tưởng và Toản](docs/week-04/review-tich-hop-tuong-toan.md). Quyết định mới chờ nhóm review; không phải tính năng runtime đã triển khai.

Phần tuần 5 của Tưởng: [bàn giao](docs/week-05/README.md), [thuật toán](docs/algorithm-design.md), [giám sát](docs/monitoring-design.md), [đề xuất thực nghiệm chung](docs/experiment-design.md). Interface/prompt AI được bổ sung trong AI scope; ERD và wireframe chờ phần Toản.

Phần tuần 6 của Tưởng: [module thu thập Git](docs/week-06/git-ingestion.md) — hợp đồng `Fact`/lineage cho lớp lưu trữ, lệnh chạy mẫu không cần database, minh chứng test và ba điểm còn mở cần hai người chốt.

Phần tuần 7 của Tưởng: [bộ tính chỉ số, Lizard XML, adapter AnalysisPipeline và LlmReviewService](docs/week-07/metric-and-pipeline-tuong.md) — cài đặt công thức Metric Spec v1, lệnh chạy mẫu full pipeline và 41/41 test không cần database.
# Bổ sung tuần 8, tuần 9, tuần 10 và chặng về đích (tuần 11–12)

[Bộ bàn giao tuần 8 của nhóm](docs/week-08/README.md): dashboard React dữ liệu thật, AI preview/review API (ReviewContextBuilder, AiReviewController, V4__ai_review_audit.sql), adapter HTTP LLM provider thật ([HttpLlmProviderAdapter](docs/week-08/provider-and-review-tuong.md)), Docker frontend/backend có Lizard 1.24.3 và minh chứng tích hợp (115 test backend duy nhất, 11 UI test). Xem [runbook](docs/week-08/runbook.md) để bật pipeline có Lizard và cấu hình APP_AI_REVIEW_PROVIDER_*.

[Bộ bàn giao tuần 9 của nhóm (RQ1 & RQ2)](docs/week-09/README.md):
- **Phần RQ1 (Trần Văn Tưởng — 23110170):** Chốt giao thức thực nghiệm v1 ([rq1-protocol.md](docs/week-09/rq1-protocol.md)), đóng băng 5 kho Java OSS chọn mù ([rq1-frozen-manifest.json](docs/week-09/evidence/rq1-frozen-manifest.json)), rà soát thủ công `141` commit ứng viên/mẫu âm (`seed=23110170`), chạy `run_rq1.py` đánh giá xếp hạng trên `401` file Java đủ điều kiện ([kết quả RQ1](docs/week-09/evidence/rq1/results.md)) và xác nhận tái lập khớp SHA-256 `13/13` file JSON.
- **Phần RQ2 (Trần Quang Toản — 23110158):** Cài đặt CLI `HistoricalSnapshotExport.java`, `run_rq2.py`, `rq2_trends.py`; chạy `9/9` snapshot lịch sử trên 3 dự án Java và `6` cặp đối chiếu ([kết quả RQ2](docs/week-09/evidence/pilot/results.md)), xác nhận tái lập khớp SHA-256 `15/15` file JSON.

[Bộ bàn giao tuần 10 của nhóm](docs/week-10/README.md):
- **Hoàn tất RQ2 (`STT 31`):** Kịch bản tiến hóa `S1..S5` ([rq2-complete-evaluation.md](docs/week-10/rq2-complete-evaluation.md)), kiểm toán `91/91` file chung OSS, phân rã `369` thực thể file Java (`COMPLETE` / `NO_FUNCTIONS` / `LINEAGE_AMBIGUOUS` — [rq2-coverage-audit.json](docs/week-10/evidence/rq2-coverage-audit.json)) và kiểm chứng đồng nhất trên PostgreSQL 18.3 (`Week10PersistenceBenchmarkTests`).
- **Hoàn tất Benchmark hiệu năng 10.000 commit & PostgreSQL (`STT 32` & `NFR03`):** Lõi phân tích 10.000 commit đạt TB `48.96 s` / CLI `73.25 s` ([benchmark-report.md](docs/week-10/benchmark-report.md)), cộng chu trình lưu trữ/cảnh báo/so sánh trên PostgreSQL 18.3 chỉ `50.08..63.34 ms` ([postgres-persistence-benchmark.json](docs/week-10/evidence/postgres-persistence-benchmark.json)).
- **Độ phủ JaCoCo `0.8.12` (`NFR08`) & Tổng hợp công cụ (`STT 35`):** Chạy đầy đủ `122/122` JUnit test trên PostgreSQL 18.3 đạt **89.07% line coverage** toàn cục ([jacoco-fullstack-coverage.json](docs/week-10/evidence/jacoco-fullstack-coverage.json)); `37/37` unit test Python PASS; tổng hợp đối chiếu công cụ & *Threats to Validity* ([synthesis-and-threats.md](docs/week-10/synthesis-and-threats.md)); chuẩn bị sẵn bộ đề và phiếu khảo sát người dùng RQ3 ([rq3-user-study-protocol.md](docs/week-10/rq3-user-study-protocol.md), [mau-khao-sat-rq3-gui-nguoi-tham-gia.txt](docs/week-10/mau-khao-sat-rq3-gui-nguoi-tham-gia.txt)).

[Bộ bàn giao tuần 11 & Chặng Về Đích của Toản](docs/week-11/README.md):
- **Chuẩn bị Staging sống Cách 1 (`STT 06, 27, 28`):** Tham số hóa `compose.yaml`, bổ sung [compose.staging.yaml](compose.staging.yaml), [deploy/Caddyfile](deploy/Caddyfile), script nạp dữ liệu mẫu [deploy/seed_staging.py](deploy/seed_staging.py) và [staging-runbook.md](docs/week-11/staging-runbook.md).
- **Cải tiến giao diện React Before/After cho RQ3 (`STT 34`):** Bổ sung 4 cải tiến trực quan trên `AnalysisDashboard.tsx` & `App.css`, ca kiểm thử Playwright E2E thứ 12 (`10/10` ca mock PASS) và bộ ảnh Before/After ([ui-improvements-before-after.md](docs/week-11/ui-improvements-before-after.md)).
- **Bản thảo Tiểu luận (Chương 2, 3, 4, Phụ lục), Slide, Kịch bản Demo 5 phút & Cẩm nang Ôn bảo vệ 3 buổi (`STT 36..39`):** Xem [tieu-luan-phan-toan-chuong-2-3-4-phu-luc.md](docs/week-11/tieu-luan-phan-toan-chuong-2-3-4-phu-luc.md) và [slide-demo-va-on-bao-ve-toan.md](docs/week-11/slide-demo-va-on-bao-ve-toan.md).
