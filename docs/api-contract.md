# API contract sơ bộ — tuần 4

**Cập nhật 05/11/2026:** [API/UI tuần 8](week-08/api-and-ai-contract.md) là hợp đồng triển khai AI mới nhất: preview, startLine/endLine, consent/contextHash và audit metadata. Các dòng “dự kiến/chưa cài” bên dưới là thiết kế lịch sử tuần 4; xem tài liệu tuần 6–8 cho trạng thái runtime.

Ngày 08/10/2026. Toản phụ trách. **Contract để review, chưa triển khai các route dự kiến.** Base `/api`, JSON UTF-8, ID nguyên dương, timestamp UTC ISO-8601. Không đổi ngầm response shape của API tuần 3.

## Quy ước

Cập nhật 29/10/2026: các API file detail, contribution/evidence, coupling, trend, snapshot comparison, job history/readiness/retry đã có mã và tests tuần7. Xem [API tuần7](week-07/api-week7.md) cho route/DTO/status thực tế; AI review vẫn chưa cài. Bảng tuần4 bên dưới là thiết kế lịch sử, không phải toàn bộ trạng thái triển khai mới nhất.

Cập nhật 22/10/2026: phần job/monitoring/snapshot/hotspot/rules/alerts đã có cài đặt tuần 6. Xem [API tuần 6](week-06/api-week6.md) để biết DTO thực tế, version bắt buộc, cờ bật/tắt và các mã 403/503. Bảng dưới giữ thiết kế tổng thể tuần 4; trạng thái triển khai mới nhất của các route này theo tài liệu tuần 6. Các route file detail/coupling/trend/comparison/AI vẫn chưa cài.

Route phải kiểm tra quan hệ repo/snapshot/file. Collection dự kiến nhận `page>=0`, `size=1..100` mặc định 20 và trả `{items,page,size,hasNext}`; ngoại lệ GET repositories hiện trả mảng trực tiếp. Lỗi dự kiến theo Problem Detail `{type,title,status,detail,code,instance}`; code ổn định, detail không chứa stack trace/secret. Prototype chưa bảo đảm code/instance.

400 input sai; 403 không được phép/thao tác tắt; 404 không tồn tại; 409 xung đột; 413 context quá lớn; 429 quota/queue đầy; 502 upstream/output sai; 503 chưa sẵn sàng; 504 timeout. Endpoint ghi/gọi provider cần được bảo vệ trước public release; bản hiện tại chưa có tài khoản, CORS không thay authorization.

## Danh mục endpoint

| Method và path sau /api | Input chính | Output/ý nghĩa | UC | Trạng thái |
|---|---|---|---|---|
| POST /repositories | url | 201 repository DTO + Location | UC01 | Có, mới syntax validation |
| GET /repositories | page,size | 200 mảng DTO | UC01 | Có |
| GET /repositories/{repositoryId} | id | 200 DTO /404 | UC01 | Có |
| GET /health | — | 200 chuỗi OK, chỉ liveness | Vận hành | Có |
| POST /repositories/{repositoryId}/analyses | observationDays,configVersion | 202 jobId/status + Location | UC02 | Dự kiến |
| GET /jobs/{jobId} | id | status/phase/progress/outcome/snapshotId/errorCode | UC03 | Dự kiến |
| GET /repositories/{repositoryId}/snapshots | page,size | Snapshot thành công mới nhất trước | UC04/07 | Dự kiến |
| GET /snapshots/{snapshotId} | id | HEAD/window/config/summary/truncated | UC04 | Dự kiến |
| GET /snapshots/{snapshotId}/hotspots | page,size | Score giảm dần, path tăng dần khi tie | UC04 | Dự kiến |
| GET /snapshots/{snapshotId}/files/{fileId} | id | Metric/ownership/commit evidence | UC05 | Dự kiến |
| GET /snapshots/{snapshotId}/files/{fileId}/couplings | page,size | Cặp file/shared/mẫu số/evidence | UC06 | Dự kiến |
| GET /repositories/{repositoryId}/files/{fileId}/trend | page,size | Chuỗi snapshot tăng theo thời gian | UC07 | Dự kiến |
| GET /repositories/{repositoryId}/monitoring | id | enabled/intervalMinutes/version | UC08 | Dự kiến |
| PUT /repositories/{repositoryId}/monitoring | enabled,intervalMinutes | 200 cấu hình, interval>=60 đề xuất | UC08 | Dự kiến |
| GET /repositories/{repositoryId}/alert-rules | page,size | Rule/version/threshold/enabled | UC08 | Dự kiến |
| POST /repositories/{repositoryId}/alert-rules | type,threshold,enabled | 201 rule thuộc type hỗ trợ | UC08 | Dự kiến |
| PUT /alert-rules/{ruleId} | type,threshold,enabled | 200 version mới, giữ evidence cũ | UC08 | Dự kiến |
| GET /repositories/{repositoryId}/alerts | status,page,size | Cảnh báo, lý do và evidence | UC09 | Dự kiến |
| PATCH /alerts/{alertId} | status | ACKNOWLEDGED/CLOSED, idempotent | UC09 | Dự kiến |
| GET /repositories/{repositoryId}/snapshot-comparison | fromSnapshotId,toSnapshotId,page,size | Before/after/delta hoặc 409 | UC10 | Dự kiến |
| POST /snapshots/{snapshotId}/files/{fileId}/ai-reviews | lineRanges,consent | 200 reviewId/snapshotId/fileId/generatedAt/aiGenerated/result | UC11 | Dự kiến |

Đường dẫn lồng dưới repository thay ví dụ phẳng POST /analysis trong phân công để rõ phạm vi; không thêm use case. Evidence dài cần phân trang khi thiết kế chi tiết tuần 5, không trả toàn bộ lịch sử trong file detail.

## Analysis job

Request đề xuất: `{"observationDays":180,"configVersion":"metric-v1"}`. observationDays 1..3650 đề xuất; configVersion thuộc allowlist server, không nhận công thức thực thi tùy ý.

Response minh họa, không phải dữ liệu thật: `{"jobId":101,"status":"QUEUED"}`, Location `/api/jobs/101`.

```json
{"id":101,"repositoryId":1,"status":"RUNNING","phase":"EXTRACTING","progress":null,"snapshotId":null,"outcome":null,"errorCode":null}
```

QUEUED → RUNNING → SUCCEEDED/FAILED. Phase: FETCHING/EXTRACTING/COMPLEXITY/METRICS/PERSISTING. progress=null khi chưa có mẫu số thật. outcome cuối CREATED hoặc NO_CHANGE; NO_CHANGE trỏ snapshot cũ. FAILED không công bố snapshot mới dở dang.

Chống trùng bằng transaction/constraint PostgreSQL, không chỉ Java check. Ghi QUEUED trước trả 202; dispatcher đọc queue bền vững. Restart giữ job QUEUED; job RUNNING hết lease → FAILED; lần thử mới có id mới. [ADR 002](adr/002-no-redis.md) đề xuất lease/fencing.

## Snapshot và tương thích

Metadata: repositoryId/headSha/createdAt/observationStart/End/configVersion/configHash/toolVersions/analyzedCommitCount/truncated. Window bounds cố định cho lần chạy lại; không dùng now khác nhau rồi nhận cùng input. configHash là effectiveConfigHash gồm tool versions, filters, cách chọn commit và tham số metric; window bounds lưu riêng. NO_CHANGE chỉ khi snapshot thành công cùng repo/headSha/observationStart/End/configHash; cùng HEAD nhưng cửa sổ trượt không đủ điều kiện. Hotspot trả raw frequency/churn/max_ccn cùng percentile/score; null kèm unavailableReason, không giả 0. Quy tắc percentile/empty file cần algorithm design.

So sánh khác repo →400; khác công thức/config không tương thích →409 INCOMPATIBLE_SNAPSHOTS. File thiếu một phía trả null và added/removed, không coi là delta từ 0. UI có thể xem riêng nhưng không nối biểu đồ/delta gây hiểu nhầm.

## AI review

Các thao tác dưới đây dùng tiền tố `/api/snapshots/{snapshot}/files/{file}`.

1. Gửi `POST /ai-review-preview` với `{"startLine":39,"endLine":59}`. Server chỉ đọc đúng phiên bản công khai tại SHA của snapshot. Giới hạn 200 dòng và 8192 byte UTF-8.
2. Sau khi kiểm tra và đồng ý gửi tới nhà cung cấp, gọi `POST /ai-reviews` với hai số dòng trên, `contextHash` của bản xem trước và `consent: true`. Ngân sách toàn API 35 giây, thời gian chờ nhà cung cấp tối đa 30 giây. Khi ngữ cảnh thay đổi, tạo lại bản xem trước và xác nhận mới.
3. Phản hồi 200 gồm `reviewId`, `result` và `metadata`. Mô hình dùng [schema V4](../backend/src/main/resources/ai-review-output-v4.schema.json), [schema V5](../backend/src/main/resources/ai-review-output-v5.schema.json) hoặc [schema V5.1](../backend/src/main/resources/ai-review-output-v5.1.schema.json). Server bổ sung `startLine`, `endLine` tuyệt đối vào mỗi nhận xét sau kiểm tra và `omittedCount` vào kết quả. `metadata.findingCount` đếm nhận xét còn lại. Phản hồi hợp lệ có thể có danh sách rỗng. Phản hồi sai cấu trúc, ID bằng chứng hoặc số đo sẽ bị từ chối. Xem [quy tắc V4](prompts/ai-review-v4.md) và [schema cũ cho V3](schemas/ai-review-output.schema.json).
4. Gọi `PUT /ai-reviews/{reviewId}/findings/{index}/feedback` để cập nhật nhãn cho một mục V4/V5/V5.1 hoặc `PUT /ai-reviews/{reviewId}/feedback` để đánh giá cả lượt. Nội dung là `{"rating":"HELPFUL"}`, `INACCURATE` hoặc `NEEDS_CONTEXT`. Vị trí bắt đầu từ 0. Không lưu nội dung review hay mã nguồn vào bảng audit.

Mặc định `APP_AI_REVIEW_PROMPT_VERSION=AUTO`. Preview trả `selectedVersion=V51` nếu phân tích tạo được ít nhất một đầu vào kiểm chứng, tương ứng `metadata.promptVersion=ai-review/v5.1`. Khi không có, preview chọn `V5` và dùng `ai-review/v5`. Chỉ chọn một lần trước khi xác nhận. Có thể cố định `V5` hoặc `V51` để đối chứng.

- Với [V5.1](prompts/ai-review-v5.1.md), `context.analysis.format` phân biệt hợp đồng mới. Mỗi nhánh có `id`, ví dụ `B1`, mỗi probe có `id` và `value`. Ở đầu ra mô hình, `codeReference` và `input` có thể là ID. API trả lại biểu thức và giá trị đã tra từ đúng đoạn mã. ID không khớp không được dùng để suy ra kết luận.
- `testCases[].nextStatement` là dự đoán tùy chọn. Khi có dự đoán, `checks[i].cases[j].statement` chứa `predicted`, `actual` (dòng và mã hoặc null) và `status` với giá trị `MATCH`, `DIFFERENT` hoặc `UNVERIFIED`. Đây là đối chiếu văn bản câu lệnh. Nhãn `verdict` vẫn chỉ áp dụng cho hướng if.
- Với V5 và V5.1, lỗi 429 hoặc 503 có thể kèm header `Retry-After` bằng số giây và trường `retryAfterSeconds` tương ứng. Chờ đủ rồi gửi lại thủ công nếu vẫn muốn dùng đoạn đã xác nhận.

V5 và V5.1 dùng chung các trường sau. Bản xem trước có `context.analysis` (cấu trúc, gợi ý đầu vào và tín hiệu Git, nằm trong hash) và `localAnalysis` (có thêm đáp án cục bộ, không gửi cho AI). V5 trả `result.analysis` và `result.checks` theo thứ tự nhận xét, `checks[i].cases` theo thứ tự ca thử. Trong `testCases[]`, `expected` mô tả kết quả, `conditionTrue` là dự đoán boolean tùy chọn. `VERIFIED` chỉ kiểm chứng việc đi vào hoặc bỏ qua thân if, không xác thực kết quả bằng lời. `CONTRADICTED` là dự đoán ngược với quy tắc. `UNVERIFIED` cần người kiểm tra. `metadata.providerAttempts` đếm lượt gọi trên phản hồi thành công. Lỗi `PROVIDER_RATE_LIMITED` trả 429. `PROVIDER_CONFIGURATION` và `PROVIDER_UNAVAILABLE` trả 503. Không dùng phản hồi phân tích tĩnh thay cho HTTP 200 của mô hình. Xem [giới hạn và cách chạy V5](prompts/ai-review-v5.md).

Tuần 4 bàn giao contract, tuần 5 chốt DTO/ERD/security, giai đoạn cài đặt mới thêm handler. API/DB/UI: Toản; worker/metric: Tưởng. Nguồn định dạng lỗi: [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457.html); mã lỗi dự án là đề xuất riêng.

## Ghi chú tích hợp ngày 09/10/2026

AI v1 POST 200 trực tiếp, không có GET ai-reviews/{id}; reviewId chỉ truy vết metadata. Client AI cần budget riêng 40 giây do api.ts hiện 15 giây; khi triển khai kiểm tra proxy/host. Các giá trị là đề xuất, chưa sửa runtime.

NO_CHANGE là outcome, không thêm state job. Chỉ dùng snapshot cũ có identity đầy đủ tương đương; CREATED có snapshot mới. configVersion là nhãn, không thay configHash.

BR14/16, deadline/quota/queue vẫn Proposed. Xem [kiến trúc](architecture.md) và [đối chiếu](week-04/review-tich-hop-tuong-toan.md). Mã lỗi public verification/authorization hoàn thiện tuần 5; không nhận handler đã có.
