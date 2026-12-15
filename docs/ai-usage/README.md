# Nhật ký sử dụng AI toàn kỳ — Mục 6 (AI Usage Log)

- **Đề tài:** Xây dựng hệ thống phân tích và giám sát sức khỏe dự án phần mềm dựa trên lịch sử kho mã nguồn Git (**Git Health Monitor**)
- **Học phần:** Tiểu luận chuyên ngành CNPM — HK1 năm học 2026–2027 (Mã đề tài: `265`, Khoa CNTT — ĐH SPKT TP.HCM)
- **Nhóm thực hiện:** Trần Văn Tưởng (`23110170`, nhóm trưởng) & Trần Quang Toản (`23110158`)
- **Giảng viên hướng dẫn:** PGS.TS. Hoàng Văn Dũng | **Giảng viên phản biện:** ThS. Nguyễn Trần Thi Văn
- **Kho mã nguồn:** `https://github.com/Tuong2608/Git-Health-Monitor` (`main @ bdc5f7f`, `PR #1 .. PR #25`)
- **Phạm vi ghi nhận:** Tuần 1 – Tuần 14 (`09/09/2026 – 15/12/2026`; cập nhật bổ sung Tuần 15 trước hạn `31/12/2026`)

---

## 1. Sự cần thiết sử dụng AI và ranh giới kiểm soát của nhóm

Tiếp thu trực tiếp các nhận xét của GVHD ở Tuần 1, Tuần 8, Tuần 10 và Tuần 11 (*"Cần thể hiện sự cần thiết phải sử dụng, mức độ làm chủ được giải pháp khi AI tạo sinh để giải quyết bài toán"*), nhóm xác lập rõ ranh giới **AI chỉ là công cụ tăng tốc kỹ thuật có kiểm soát**, không thay thế tư duy thiết kế, lập trình lõi hay thực nghiệm khoa học.

### 1.1. Lý do cần dùng AI có chọn lọc (4 nhóm việc ĐƯỢC hỗ trợ)

1. **Giảm thời gian mã lặp (boilerplate) cho nhóm 2 người:** Đề tài kết hợp cả hệ thống full-stack (`Java 21`, `Spring Boot 4.1.1`, `PostgreSQL 18`, `React 19/TypeScript`), động cơ khai phá Git/AST (`JGit`, `Lizard`, `JavaParser`) và 3 thực nghiệm `RQ1–RQ3` trong 15 tuần. Dùng AI gợi ý khung DTO, migration, fixture test ca biên và script xuất bảng giúp nhóm dồn thời gian cốt lõi vào thiết kế thuật toán, duyệt thủ công `141` commit `RQ1`, đo thực nghiệm và sửa lỗi thực tế.
2. **Tra cứu nhanh API và cấu hình chuẩn:** Tra cứu cấu hình `jacoco-maven-plugin`, `git fast-import`, `Java 21 HttpClient`, `com.sun.net.httpserver.HttpServer`, `JavaParser 3.27.1` và cấu hình reverse proxy `Caddy`.
3. **Kiểm tra nhất quán chéo tài liệu và mã nguồn:** Đối chiếu chéo giữa đặc tả yêu cầu (`SRS`), hợp đồng `33` REST API, `11` bảng PostgreSQL và mã nguồn Java/TypeScript giữa hai thành viên để sớm phát hiện lệch hợp đồng.
4. **Rà soát cú pháp, lỗi tĩnh và định dạng hồ sơ:** Hỗ trợ chạy công cụ kiểm tra tĩnh (`ruff`, `ESLint`, `npm audit`, `Gitleaks`), xuất biểu đồ và rà lỗi trình bày bảng biểu trong Tiểu luận/Slide.

### 1.2. Ranh giới kiểm soát bắt buộc (4 nguyên tắc CẤM giao cho AI)

1. **Không giao quyền quyết định kiến trúc, công thức và nghiệp vụ:** Mọi quyết định nền tảng (`bare repository` không checkout — ADR 001; hàng đợi PostgreSQL không Redis — ADR 002; công thức coupling `shared/min` thay `shared/union`; giữ giá trị `NULL` kèm `unavailable_reason` thay vì điền `0` giả; quy trình AI Review 2 bước gắn `ConsentReceipt` + `contextHash` SHA-256 + `evidenceAllowlist`) đều do sinh viên tự phân tích, bác bỏ gợi ý chưa phù hợp và chốt.
2. **Không dùng AI sinh số liệu thực nghiệm hay tự gán nhãn:** 100% số liệu `RQ1` (`401` file, `141` commit duyệt tay qua `git show`), `RQ2` (`369` lượt file trên `9` snapshot OSS + `5` kịch bản `S1..S5`), Benchmark `NFR03` (`10.000` commit), đo Mistral `8/8` file thật và đối chứng `60` hàm Java đều chạy trực tiếp từ chương trình thật trên dữ liệu thật.
3. **Không bịa dữ liệu người dùng (`RQ3`):** Toàn bộ nhận xét sửa giao diện Tuần 14 đến từ `6` người dùng thực tế dùng thử trên Azure HTTPS staging; nhóm không tự tạo trước điểm `SUS` khi chưa xuất đủ bảng CSV khảo sát.
4. **Không chấp nhận mã khi chưa kiểm chứng độc lập:** Mọi thay đổi đều qua Pull Request (`PR #1..#25`) và phải vượt qua `5/5` chặng CI tự động (`323` ca kiểm thử mặc định: `213` JUnit trên PostgreSQL 18, `66` Python unittest, `44` Playwright E2E CI, `ESLint`/`tsc`, `Gitleaks`).

---

## 2. Danh mục 12 lỗi kỹ thuật / ảo giác của AI do sinh viên tự phát hiện và sửa chữa

*Theo cam kết tiêu chí **TC2.3** (Mục 4), nhóm cam kết ghi nhận và tự sửa ít nhất **5 lỗi kỹ thuật thực tế** phát sinh khi dùng AI. Tính đến hết Tuần 14, nhóm đã ghi nhận và kiểm chứng hồi quy **12 nhóm lỗi thực tế** truy vết trực tiếp được về commit và test:*

| STT | Tuần / PR | Hạng mục | Lỗi / Hạn chế trong gợi ý ban đầu của AI | Phân tích nguyên nhân & Cách sinh viên tự xử lý | Bằng chứng kiểm chứng |
|---:|---|---|---|---|---|
| 1 | W3 / `PR #2` | Công thức `Temporal Coupling` & diễn giải `HHI` | Bản tổng hợp ban đầu dùng `shared/union` cho coupling và diễn giải `HHI` như "mức hiểu mã nguồn của lập trình viên". | Đối chiếu lại đề cương và tài liệu MSR gốc, bác bỏ `shared/union` để chốt `shared/min` (`>= 5` commit chung, `>= 50%`), giới hạn `HHI` chỉ phản ánh độ tập trung đóng góp churn lịch sử. | [metric-spec-v1.md](../metric-spec-v1.md) |
| 2 | W5 / `PR #4` | Độ chính xác `createdAt` giữa `POST` & `GET` | Kiểm thử API sinh ban đầu so sánh trực tiếp `Instant` nanosecond Java với cột `TIMESTAMPTZ` PostgreSQL. | Chạy thật `40` test tích hợp trên PostgreSQL riêng, phát hiện lệch độ chính xác và chuẩn hóa về `microsecond`. | [tuong-week05.md](tuong-week05.md) |
| 3 | W7 / `PR #8` | Treo `DEADLINE_EXCEEDED` khi gọi Lizard qua `ProcessBuilder` | Gợi ý đọc stdout bằng pipe bộ đệm mặc định gây nghẽn toàn bộ tiến trình con khi quét `50` file `spring-petclinic`. | Phân tích nguyên nhân đầy OS pipe buffer, sửa sang `ProcessBuilder.redirectOutput(outFile)` ghi tệp tạm, giảm thời gian chạy còn `~8 giây`. | [tuong-week07.md](tuong-week07.md), `LizardComplexityAnalyzer.java` |
| 4 | W7 / `PR #8` | Lizard bỏ qua tập tin trùng nội dung (`gs-rest-service`) | Hai file Java có nội dung hệt nhau làm Lizard bỏ qua file thứ hai trong XML, gây báo nhầm `CCN_PARSE_ERROR`. | Bác bỏ phương án tắt kiểm tra; chọn deduplicate theo JGit blob `ObjectId` trước khi gọi Lizard rồi ánh xạ lại kết quả cho mọi đường dẫn trùng `ObjectId`. | [tuong-week07.md](tuong-week07.md), `RepositoryMetricAndPipelineTests` |
| 5 | W9 / `PR #12` | Sai thứ tự thời gian & lệch tập mẫu âm trong `run_rq1.py` | Bản nháp viết `sorted((sha, int(ts)))` làm Python sắp theo chuỗi `sha` thay vì `int(ts)`; nhánh lọc `src/main/java` lấy lại mẫu âm trên tập con. | Sửa khóa sắp xếp `key=lambda x: (x[1], x[0])`, cố định lấy mẫu trên tập đầy đủ và bổ sung test hồi quy với SHA ngược thời gian (`z1..a5`). | [ai-usage-tuong-week09.md](../week-09/ai-usage-tuong-week09.md), `test_rq1_runner.py` |
| 6 | W9 / `PR #12` | Nhiễu dương tính giả regex `fix/bug` & `javapoet` `LINEAGE_AMBIGUOUS` | Lọc regex tự động gắn nhầm commit sửa Javadoc/Checkstyle thành bug-fix và bỏ sót bug-fix không chứa từ khóa. | Duyệt tay `git show` cho `141` commit (`101` ứng viên + `40` mẫu âm `seed=23110170`), lọc sạch nhiễu, tìm thêm `9` bug-fix thật; giữ minh bạch `javapoet` (`36/36` `LINEAGE_AMBIGUOUS`) thay vì xóa khỏi báo cáo. | [rq1-commit-reviews.json](../week-09/rq1-commit-reviews.json), [ai-usage-tuong-week09.md](../week-09/ai-usage-tuong-week09.md) |
| 7 | W10 / `PR #13` | Lỗi stream `git fast-import` (`S2`) & dịch phân vị (`S3`) | Đặt dòng `from` sai vị trí trong `S2` làm đứt lịch sử `git mv`; `S3` thiếu quần thể nền cố định gây dịch phân vị ngoài ý muốn. | Tự sửa thứ tự lệnh `fast-import` và thiết kế lại quần thể nền cho `S3`, kiểm chứng chạy qua chính `HistoricalSnapshotExport` đạt `5/5` kịch bản `S1..S5`. | [ai-usage-tuong-week10.md](../week-10/ai-usage-tuong-week10.md), `test_rq2_scenarios.py` |
| 8 | W10 / `PR #14` | 3 lỗi kiểm toán `RQ2` & benchmark PostgreSQL | `audit_rq2_coverage.py` đếm trùng `Greeting.java` vào cả `LINEAGE_AMBIGUOUS` và `NO_FUNCTIONS`; import nhầm `MonitoringStore.Claim`; gọi `page=1` thay vì `0-based`. | Đối chiếu trực tiếp `HistoricalSnapshotExport.java` và `SnapshotQueries.java`, tách rõ `ambiguous_with_ccn`/`ambiguous_without_ccn`, sửa import và đổi về `page=0` (`122/122` JUnit PASS). | [ai-usage-toan-week10.md](../week-10/ai-usage-toan-week10.md), `Week10PersistenceBenchmarkTests` |
| 9 | W11 / `PR #15–16` | Tràn ngang di động `375px` & lỗi parser nhãn CSV tiếng Việt | Hộp `<details>` mở cùng `<ResponsiveContainer>` gây `scrollWidth > 375`; hàm `load_csv_responses` không đọc được nhãn `"Đạt (1)"`/`"Không đạt (0)"` từ Google Form. | Thêm `min-width: 0; max-width: 100%; overflow: hidden` cho `.chart`/`.subsection`; mở rộng bộ chuẩn hóa nhãn tiếng Việt kèm test hồi quy (`38/38` Python PASS). | [ai-usage-toan-week11.md](../week-11/ai-usage-toan-week11.md), [ai-usage-tuong-week11.md](../week-11/ai-usage-tuong-week11.md) |
| 10 | W12 / `PR #17–18` | Rò rỉ cú pháp LaTeX trong Word khung & lỗ hổng `critical` `cross-spawn` | Script ghép bản thảo giữ nguyên chuỗi `\min`, `{,}` thô; `npm audit` báo lỗ hổng `critical` làm chặn job frontend CI. | Lọc sạch về Unicode/Word (`0` leaked tokens bằng script kiểm tra tự động) và chạy `npm audit fix` đưa lỗ hổng high/critical về `0`. | [ai-usage-toan-week12.md](../week-12/ai-usage-toan-week12.md), [ai-usage-tuong-week12.md](../week-12/ai-usage-tuong-week12.md) |
| 11 | W13 / `PR #24` | Lỗi `DEF-06`: `502 INVALID_OUTPUT` khi gọi Mistral thật | `OUTPUT_SCHEMA_V1` trong `LlmReviewService.java` thiếu khối `properties/$defs` và quy tắc không trùng `evidenceId`, khiến mô hình thật trả JSON lệch schema. | Nhúng đầy đủ `ai-review-output.schema.json` vào prompt hệ thống, bổ sung ca test hồi quy `aiT13` và đo thật `8/8` file `spring-petclinic` đạt `100%` Schema & Allowlist. | [ai-usage-toan-week13.md](../week-13/ai-usage-toan-week13.md), `LlmReviewServiceTests.java` |
| 12 | W14 / `PR #25` | `DEF-07` (`git-metrics-v3`), đối chứng `60` hàm AST & kiểm toán hồ sơ | Phân loại tập tin ngoài phạm vi thiếu tách biệt; bản dựng Tiểu luận/Slide đầu còn nhầm mốc `JaCoCo 89,07%` và tràn nhãn biểu đồ `fig_4_5`. | Tách rõ `OUT_OF_SCOPE_LINEAGE_AMBIGUOUS`, chạy đối chứng `60` hàm Java ghi nhận thẳng `6` ca mâu thuẫn hướng `if`, sửa sạch mốc đo `JaCoCo` và bố cục Word `70` trang / Slide `19` trang (`0` lỗi audit). | [ai-usage-toan-week14.md](../week-14/ai-usage-toan-week14.md), [ai-usage-tuong-week14.md](../week-14/ai-usage-tuong-week14.md) |

---

## 3. Bảng tổng hợp và liên kết nhật ký AI theo từng tuần (Tuần 1 – Tuần 14)

| Tuần | Mốc thời gian | Công cụ / Mô hình đã khai | Tóm tắt phạm vi hỗ trợ & phần SV làm chủ | Nhật ký chi tiết (Tưởng) | Nhật ký chi tiết (Toản) | PR / Minh chứng chính |
|---|---|---|---|---|---|---|
| **W1** | `09/09 – 13/09` | Claude (`Claude Sonnet 5`) | Dựng khung đề cương & kế hoạch `39` việc từ mẫu; SV tự đối chiếu yêu cầu GVHD, phân công 2 thành viên và tìm đọc tài liệu chỉ số MSR. | Khai báo trên cổng Khoa Tuần 1 | Phối hợp chung | Khởi tạo repo, Đề cương |
| **W2** | `14/09 – 24/09` | Claude (`Claude Sonnet 5`) | Hoàn thiện ma trận so sánh `5` công cụ và phác thảo `11` Use Case; SV tự phân loại UC bắt buộc/mở rộng và dựng khung Spring Boot + React + CI. | Khai báo trên cổng Khoa Tuần 2 | Phối hợp chung | `competitor-matrix.md` |
| **W3** | `25/09 – 02/10` | Claude (`Sonnet 5`), ChatGPT (`GPT-5`), Codex desktop | Chốt `Metric Spec v1`, PoC JGit/Lizard, khảo sát `5` stakeholder; SV tự bác bỏ `shared/union`, chốt `shared/min` và phát hiện cần bật rename detection. | Khai báo trên cổng Khoa Tuần 3 | [toan-week03.md](toan-week03.md) | `PR #1`, `PR #2` |
| **W4** | `03/10 – 09/10` | ChatGPT (`GPT-5`) / Codex desktop | Đặc tả `11` UC (`25` AC), `18` BR, `10` NFR, ADR 001–002, API Contract, phạm vi AI Review; SV tự đối chiếu và xử lý sai lệch giữa tài liệu 2 thành viên. | [tuong-week04.md](tuong-week04.md) | [toan-week04.md](toan-week04.md) | `PR #3` |
| **W5** | `10/10 – 16/10` | Codex (`GPT-6 Astra`) | Thiết kế thuật toán chi tiết, ERD `10` bảng + SQL tham chiếu, wireframe `4` màn hình, `40` test backend; SV phát hiện và sửa lỗi độ chính xác `createdAt`. | [tuong-week05.md](tuong-week05.md) | [ai-usage-toan-week05.md](../week-05/ai-usage-toan-week05.md) | `PR #4` |
| **W6** | `17/10 – 23/10` | Codex (`GPT-6 Astra`) | Cài `GitIngestion`/`GitRepositoryClient` (JGit) và hàng đợi job PostgreSQL (V2); SV phát hiện `4` điểm lệch hợp đồng và chủ động báo cáo trung thực `13/50` file bất định. | [tuong-week06.md](tuong-week06.md) | [ai-usage-toan-week06.md](../week-06/ai-usage-toan-week06.md) | `PR #5`, `PR #7` |
| **W7** | `24/10 – 30/10` | Antigravity (`Gemini 4 Argon`), Qoder (`Qwen 3.8 Flash`), Codex | Cài `LizardComplexityAnalyzer`, `RepositoryMetricCalculator`, `LlmReviewService`, REST API V3; SV tự bắt và sửa 2 lỗi Lizard (pipe deadlock & duplicate blob). | [tuong-week07.md](tuong-week07.md) | [ai-usage-toan-week07.md](../week-07/ai-usage-toan-week07.md) | `PR #6`, `PR #8` |
| **W8** | `31/10 – 06/11` | Antigravity (`Gemini 4 Argon`), Codex | Tích hợp end-to-end `HttpLlmProviderAdapter`, `AiReviewController`, Dashboard React & Playwright E2E; SV tự thiết kế logic cắt deadline/byte stream và sửa lỗi tràn bảng mobile. | [tuong-week08.md](tuong-week08.md) | [ai-usage-toan-week08.md](../week-08/ai-usage-toan-week08.md) | `PR #9`, `PR #10` |
| **W9** | `07/11 – 12/11` | Antigravity (`Gemini 4 Argon`), Codex | Thực nghiệm `RQ1` (`401` file) và xuất chuỗi snapshot lịch sử `RQ2` (`9` snapshot); SV duyệt tay `141` commit `git show` và sửa lỗi sắp xếp `choose_temporal_split`. | [ai-usage-tuong-week09.md](../week-09/ai-usage-tuong-week09.md) | [ai-usage-toan-week09.md](../week-09/ai-usage-toan-week09.md) | `PR #11`, `PR #12` |
| **W10** | `13/11 – 21/11` | Antigravity (`Gemini 4 Neon`), Codex | Hoàn tất `RQ2` (`S1..S5`, kiểm toán `369` file), Benchmark `10.000` commit (`NFR03`), JaCoCo `89,07%` (`122` JUnit); SV tự sửa `5` lỗi thực tế (`S2`, `S3`, `Greeting.java`, `Claim`, `page=0`). | [ai-usage-tuong-week10.md](../week-10/ai-usage-tuong-week10.md) *(bổ sung từ PR #13)* | [ai-usage-toan-week10.md](../week-10/ai-usage-toan-week10.md) | `PR #13`, `PR #14` |
| **W11** | `22/11 – 26/11` | Antigravity (`Gemini 4 Neon`) | Chuẩn bị cấu hình Docker staging HTTPS (`Caddy`), cải tiến UI Before/After và công cụ chấm `RQ3`; SV tự sửa tràn ngang Mobile `375px` và lỗi parser CSV tiếng Việt. | [ai-usage-tuong-week11.md](../week-11/ai-usage-tuong-week11.md) | [ai-usage-toan-week11.md](../week-11/ai-usage-toan-week11.md) | `PR #15`, `PR #16` |
| **W12** | `27/11 – 01/12` | Antigravity (`Gemini 4 Neon`) | Triển khai Azure HTTPS staging thật, chạy phân tích tĩnh Mục 8 (`ruff`, `ESLint`, `npm audit`, `Gitleaks`), dựng khung Word; SV xử lý lỗ hổng `cross-spawn` và lọc LaTeX thô. | [ai-usage-tuong-week12.md](../week-12/ai-usage-tuong-week12.md) | [ai-usage-toan-week12.md](../week-12/ai-usage-toan-week12.md) | `PR #17`, `PR #18`, `PR #19` |
| **W13** | `02/12 – 08/12` | Antigravity | Làm lại UI `Studio Pine Light`, bật Mistral `codestral-latest` trên staging và đo thực tế `8/8` file Mục 4; SV chẩn đoán & vá lỗi thật `DEF-06` + thêm test `aiT13` (`178` test CI). | [ai-usage-tuong-week13.md](../week-13/ai-usage-tuong-week13.md) | [ai-usage-toan-week13.md](../week-13/ai-usage-toan-week13.md) | `PR #20..#24` |
| **W14** | `09/12 – 15/12` | Codex, Antigravity (`Gemini 4 Neon`) | Cải thiện UI/UX từ góp ý `6` bạn khảo sát, thêm `CodeViewer`, nâng cấp AI Review `V5.1`/`AUTO` (`JavaParser 3.27.1`), đối chứng `60` hàm Java, hoàn thiện Word `70` trang & Slide `19` trang (`323` test CI). | [ai-usage-tuong-week14.md](../week-14/ai-usage-tuong-week14.md) | [ai-usage-toan-week14.md](../week-14/ai-usage-toan-week14.md) | `PR #25` (`bdc5f7f`) |

---

## 4. Ghi chú đối soát minh bạch giữa Cổng Khoa và Kho Git

Nhóm giữ nguyên toàn bộ `20` tệp nhật ký lịch sử đã commit từ Tuần 3 đến Tuần 13 (không chỉnh sửa lùi lịch sử Git) và giải trình rõ 3 điểm khác biệt nhỏ về cách ghi nhận:

1. **Tên mô hình so với tên ứng dụng (Tuần 3 – Tuần 4):** Trên cổng Khoa nhóm ghi tên họ mô hình (`ChatGPT / GPT-5`, `Claude`), trong khi các tệp nhật ký gốc trên Git ghi tên ứng dụng chạy cục bộ (`Codex desktop`). Cả hai cùng phản ánh các phiên làm việc trong giai đoạn đó.
2. **Tóm tắt trên cổng Khoa so với nhật ký tách riêng hai thành viên (Tuần 7 – Tuần 9):** Biểu mẫu cổng Khoa chỉ cho một đầu mục tóm tắt chung nên chủ yếu ghi công cụ phần nhóm trưởng (`Antigravity`), còn các phiên dùng `Codex` của thành viên Trần Quang Toản được lưu riêng đầy đủ trong `docs/week-07..09/ai-usage-toan-week*.md`. Từ Tuần 11 trở đi nhóm đã ghi rõ chú thích dẫn chéo hai tệp ngay trên báo cáo tuần.
3. **Bổ sung tệp còn thiếu bằng commit mới:** Các tệp Tuần 8–11 trên Git ban đầu tập trung liệt kê lỗi kỹ thuật và kiểm chứng mà quên lặp lại tên công cụ ở đầu tệp; Tuần 10 của Tưởng (`PR #13`) chưa có tệp riêng. Bản tổng hợp này cùng tệp bổ sung `docs/week-10/ai-usage-tuong-week10.md` và bộ `docs/week-14/ai-usage-*.md` được thêm mới minh bạch để hoàn thiện Mục 6.

---

## 5. Cam kết làm chủ mã nguồn và phân công giải trình trước Hội đồng

Cả hai thành viên đã tổ chức rà soát chéo toàn bộ mã nguồn và cam kết chịu trách nhiệm giải trình 100% thiết kế, thuật toán và số liệu thực nghiệm trước Hội đồng chấm Tiểu luận:

| Phân hệ / Gói mã nguồn | Thành viên phụ trách chính | Thành viên rà soát chéo | Phạm vi sẵn sàng giải trình & demo trực tiếp |
|---|---|---|---|
| `backend/.../gitanalyzer` | Trần Văn Tưởng (`23110170`) | Trần Quang Toản (`23110158`) | Bare clone JGit (ADR 001), duyệt topo theo dõi `lineageKey` qua rename/merge, tích hợp Lizard XML & deduplicate blob `ObjectId`, chuẩn hóa midrank percentile, `Hotspot`, `HHI`, `Temporal Coupling`. |
| `backend/.../aireview` | Phối hợp (Tưởng: `LlmReviewService`, `HttpLlmProviderAdapter`; Toản: `ReviewContextBuilder`, `AiReviewController`, `ReviewAnalysis`/`V5.1`) | Cả hai thành viên | Luồng 2 bước Preview + `ConsentReceipt` (`contextHash` SHA-256), quét secret (`403`), kiểm tra Strict JSON Schema & `evidenceAllowlist`, kiểm chứng AST bằng `JavaParser 3.27.1`, bảng `ai_review_audit`. |
| `backend/.../monitoring` & `repository` + `db/migration` (`V1..V4`) | Trần Quang Toản (`23110158`) | Trần Văn Tưởng (`23110170`) | Lược đồ `11` bảng PostgreSQL 18, hàng đợi bất đồng bộ không Redis (ADR 002) với lease/heartbeat/recovery, xuất bản snapshot nguyên tử, `AlertService` (`+0.15` `BigDecimal`) và `33` REST API. |
| `frontend/` (React 19, TypeScript, Playwright) | Phối hợp (Toản: khung Dashboard, `CodeViewer`, E2E; Tưởng: thiết kế lại UI `Studio Pine Light` PR #22) | Cả hai thành viên | Bản đồ Hotspot, bảng chỉ số, `CodeViewer` chốt `headSha`, biểu đồ xu hướng & so sánh snapshot, hộp thoại AI Review 3 bước, responsive Mobile `375px` (`44` ca Playwright CI). |
| `tools/experiments/` & Thực nghiệm `RQ1–RQ3`, Benchmark | Tưởng: `RQ1`, `Benchmark NFR03`, `S1..S5`; Toản: `RQ2` OSS, `audit_rq2_coverage`, `PairedReviewBenchmark` 60 hàm | Cả hai thành viên | Quy trình chia thời gian 80/20, duyệt tay `141` commit `git show`, phân rã `369` file `RQ2`, kết quả `10.000` commit, đo Mistral `8/8` & đối chứng `60` hàm Java, khảo sát `RQ3`. |
