# Tài liệu Đặc tả Yêu cầu & Thiết kế Hệ thống (`Mục 7` — Hạn `31/12/2026`)

Tài liệu tổng hợp nội dung chuẩn để dán trực tiếp lên **Mục 7 (SRS / SDD)** trên cổng Khoa (`projects-fit.hcmute.edu.vn`), kèm tham chiếu thẳng tới các tập tin kiến trúc, migration SQL và REST Controller thật trong repository `Git-Health-Monitor`.

---

## 1. Tóm tắt Đặc tả Yêu cầu Phần mềm (SRS)

### 1.1. Yêu cầu chức năng (`UC01..UC11`)
- **Quản lý kho & Phân tích bất đồng bộ (`UC01..UC03`):** Đăng ký kho GitHub công khai qua HTTPS (`GitHubRepositoryUrl.parse`), kích hoạt phân tích cửa sổ `1..365` ngày trả `202 Accepted` kèm `jobId` (chống trùng `409`, giới hạn hàng đợi 20 `429`), theo dõi trạng thái `QUEUED / RUNNING / SUCCEEDED / FAILED` và `POST /api/jobs/{id}/retry`.
- **Chỉ số Hotspot, Bằng chứng & Đóng góp (`UC04..UC07`):** Xem tổng quan snapshot (`headSha`, `coverageComplete`, `LINEAGE_AMBIGUOUS`, `NO_FUNCTIONS`), bảng & heatmap Điểm nóng (`hotspot_score`), chi tiết file giữ nguyên `NULL` tách biệt `0`, danh sách commit bằng chứng, cặp `temporal_coupling` (`shared_commits >= 5`, `coupling_degree >= 0.50`) và đóng góp HHI (ẩn email thô trên API công khai).
- **Theo dõi lịch sử & So sánh Snapshot (`UC08..UC09`):** Biểu đồ xu hướng `Recharts` nối theo `logical_file.id` (bền vững qua đổi tên `git mv`), tự ngắt nét khi thiếu coverage/khác cấu hình; so sánh 2 snapshot qua `FULL OUTER JOIN`, trả `409 SNAPSHOTS_NOT_COMPARABLE_COVERAGE` hoặc `SNAPSHOTS_NOT_COMPARABLE_CONFIG` nếu không tương thích.
- **Giám sát định kỳ & Cảnh báo (`UC10`):** Cấu hình lịch quét định kỳ (`optimistic locking` qua `monitoring_version`), quản lý quy tắc `HOTSPOT_INCREASE` / `STRONG_COUPLING` (so sánh `BigDecimal`/`NUMERIC` chính xác tại biên `+0.15`), ghim `pinned_rules` theo snapshot, vòng đời cảnh báo `OPEN -> ACKNOWLEDGED -> CLOSED`.
- **Trợ lý AI Review an toàn (`UC11`):** Quy trình opt-in 2 bước bắt buộc `POST /ai-review-preview` (đọc blob tại đúng `headSha`, sinh `contextHash` SHA-256) và `POST /ai-reviews` (bắt buộc `consent=true` + khớp `contextHash`, `SECRET_PATTERN` trả `403`, kiểm tra Strict JSON Schema + `evidenceAllowlist`, ghi metadata vào `ai_review_audit`).

### 1.2. Yêu cầu phi chức năng (`NFR01..NFR08`)
- `NFR01`: `POST /analyses` `<= 2.000 ms` (đo thực tế max `46,00 ms`).
- `NFR02`: `GET /hotspots` & `GET /files/{id}` `<= 1.000 ms` (đo thực tế p95 `28,42 ms` & `28,05 ms`).
- `NFR03`: Phân tích kho `10.000` commit `<= 600 s` (đo thực tế `48,96 s` lõi / `73,25 s` CLI + `59,90 ms` DB).
- `NFR04`: Deadline gọi LLM provider `<= 30 s`, đọc luồng từng khối `4 KiB`.
- `NFR05`: Tự động thu hồi job treo khi hết `lease_until` (`LEASE_EXPIRED`).
- `NFR06`: Xuất bản snapshot nguyên tử 6 bảng qua `@Transactional`.
- `NFR07`: Kiểm tra đầu vào URL, tách đối số `ProcessBuilder`, `0` secret lộ trên Gitleaks.
- `NFR08`: Độ phủ dòng lệnh toàn backend `>= 70%` (đạt `89,07%` trên PostgreSQL 18.3).

---

## 2. Thiết kế Hệ thống (SDD)

- **Kiến trúc Modular Monolith (`docs/architecture.md`):** Java 21 + Spring Boot 4.1.1 chia 4 package độc lập: `repository`, `gitanalyzer`, `monitoring`, `aireview` (+ tầng `api`). Giao tiếp `monitoring -> gitanalyzer` qua interface `AnalysisPipeline`.
- **Quyết định thiết kế trọng tâm:** `ADR-001` (`docs/adr/001-full-clone.md` — JGit full bare clone/fetch cục bộ thay partial clone) và `ADR-002` (`docs/adr/002-no-redis.md` — hàng đợi PostgreSQL `FOR UPDATE SKIP LOCKED` thay Redis).
- **Thiết kế CSDL 11 bảng (Flyway `V1..V4`):** `tracked_repository`, `analysis_job`, `analysis_snapshot`, `logical_file`, `file_metric`, `contributor`, `file_contribution`, `temporal_coupling`, `alert_rule`, `alert`, `ai_review_audit`. Chi tiết migration ở `backend/src/main/resources/db/migration/V1__*.sql..V4__*.sql`.
- **Luồng xử lý chính:** Client React -> `POST /analyses` (`202`) -> `MonitoringStore.enqueue` -> `AnalysisWorker` (`claim` lease 120s + heartbeat) -> `GitAnalysisPipeline` (JGit + Lizard XML + `RepositoryMetricCalculator`) -> `SnapshotPublisher.publish` (`@Transactional`) -> `AlertService.evaluateNext()`.

---

## 3. Danh mục REST API Đầy đủ (Đối chiếu trực tiếp 5 Controller trong `backend/`)

| STT | Method & Đường dẫn | Controller | Chức năng & Mã phản hồi chính |
|---:|---|---|---|
| 1 | `GET /api/health` | `HealthController` | Kiểm tra sống backend (`200 OK`) |
| 2 | `GET /api/repositories` | `RepositoryController` | Liệt kê kho đã đăng ký có phân trang (`200`) |
| 3 | `POST /api/repositories` | `RepositoryController` | Đăng ký kho GitHub công khai (`201`, trùng `409`, tắt cờ `403`) |
| 4 | `GET /api/repositories/{id}` | `RepositoryController` | Xem chi tiết kho (`200`, `404`) |
| 5 | `GET /api/analysis-capabilities` | `MonitoringController` | Kiểm tra khả năng chạy phân tích & quyền ghi (`200`) |
| 6 | `POST /api/repositories/{repo}/analyses` | `MonitoringController` | Đưa job phân tích vào hàng đợi (`202`, trùng `409`, đầy `429`) |
| 7 | `GET /api/repositories/{repo}/jobs` | `MonitoringController` | Danh sách lịch sử job của kho (`200`) |
| 8 | `GET /api/jobs/{id}` | `MonitoringController` | Trạng thái & tiến độ chi tiết của job (`200`) |
| 9 | `POST /api/jobs/{id}/retry` | `MonitoringController` | Thử lại job `FAILED` kế thừa provenance (`202`) |
| 10 | `GET /api/repositories/{repo}/monitoring` | `MonitoringController` | Đọc cấu hình lịch quét định kỳ (`200`) |
| 11 | `PUT /api/repositories/{repo}/monitoring` | `MonitoringController` | Cập nhật lịch quét (`200`, xung đột phiên bản `409`) |
| 12 | `GET /api/repositories/{repo}/snapshots` | `MonitoringController` | Danh sách snapshot của kho (`200`) |
| 13 | `GET /api/snapshots/{id}` | `MonitoringController` | Chi tiết snapshot & trạng thái đánh giá cảnh báo (`200`) |
| 14 | `GET /api/snapshots/{id}/hotspots` | `MonitoringController` | Bảng xếp hạng Điểm nóng phân trang (`200`) |
| 15 | `GET /api/repositories/{repo}/alert-rules` | `MonitoringController` | Liệt kê quy tắc cảnh báo (`200`) |
| 16 | `POST /api/repositories/{repo}/alert-rules` | `MonitoringController` | Tạo quy tắc cảnh báo mới (`201`) |
| 17 | `PUT /api/alert-rules/{id}` | `MonitoringController` | Cập nhật quy tắc cảnh báo có khóa lạc quan (`200`, `409`) |
| 18 | `GET /api/repositories/{repo}/alerts` | `MonitoringController` | Hộp thư cảnh báo theo trạng thái (`200`) |
| 19 | `PATCH /api/alerts/{id}` | `MonitoringController` | Chuyển trạng thái cảnh báo `ACKNOWLEDGED` / `CLOSED` (`200`, `409`) |
| 20 | `GET /api/snapshots/{snapshot}/files/{file}` | `SnapshotQueryController` | Chi tiết chỉ số một tập tin (`200`) |
| 21 | `GET .../contributions`, `.../evidence`, `.../couplings`, `.../couplings/{related}/evidence` | `SnapshotQueryController` | Chi tiết đóng góp HHI, bằng chứng commit & cặp coupling (`200`) |
| 22 | `GET /api/repositories/{repo}/files/{file}/trend` & `/snapshot-comparison` | `SnapshotQueryController` | Chuỗi xu hướng lịch sử (`200`) & so sánh 2 snapshot (`200`, `409`) |
| 23 | `POST /api/snapshots/{snapshot}/files/{file}/ai-review-preview` | `AiReviewController` | Tạo bản xem trước gắn `contextHash` SHA-256 (`200`, `400`, `403`) |
| 24 | `POST /api/snapshots/{snapshot}/files/{file}/ai-reviews` | `AiReviewController` | Gửi AI Review sau khi đồng thuận (`200`, `403`, `409`, `429`, `502`, `504`) |

---

## 4. Liên kết Tài liệu Gốc trong Repository (đính kèm khi nộp Mục 7)
- `docs/requirements-week4.md`, `docs/usecases-draft.md`, `docs/business-rules-nfr.md`, `docs/metric-spec-v1.md`
- `docs/architecture.md`, `docs/monitoring-design.md`, `docs/api-contract.md`, `docs/ai-review-scope.md`
- `docs/adr/001-full-clone.md`, `docs/adr/002-no-redis.md`
- `backend/src/main/resources/db/migration/` (`V1` đến `V4`)
