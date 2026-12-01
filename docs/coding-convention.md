# Quy ước viết mã của nhóm (Coding Convention) — Git Health Monitor

Tài liệu này tổng hợp các quy ước viết mã và kiểm tra chất lượng thực tế mà hai thành viên (`Trần Văn Tưởng - 23110170` và `Trần Quang Toản - 23110158`) áp dụng xuyên suốt trong repository `Git-Health-Monitor`.

---

## 1. Backend Java 21 & Spring Boot (`backend/`)

1. **Tổ chức theo gói chức năng rõ ranh giới:**
   - Tách thành 4 package chính: `repository` (đăng ký, chuẩn hóa URL kho), `gitanalyzer` (JGit, Lizard, tính metric, xuất CLI lịch sử), `monitoring` (hàng đợi job, xuất bản snapshot, cảnh báo, truy vấn API), `aireview` (xây ngữ cảnh, kiểm soát privacy/allowlist, HTTP provider adapter) và lớp `api` (xử lý lỗi & CORS).
   - Giao tiếp giữa `monitoring` và `gitanalyzer` qua interface `AnalysisPipeline` để test tích hợp không phụ thuộc mạng ngoài.
2. **Dữ liệu bất biến và độ chính xác thập phân:**
   - Các DTO truyền dữ liệu nội bộ (`SnapshotData`, `FileData`, `Fact`, `Claim`, `VerifiedReviewContext`) dùng Java `record` và sao chép phòng thủ (`List.copyOf`, `Map.copyOf`).
   - Toàn bộ điểm tỷ lệ (`hotspot_score`, `coupling_degree`) dùng `BigDecimal` kết hợp `NUMERIC(7,6)` trong PostgreSQL, tránh sai số `float/double` IEEE-754 tại biên ngưỡng cảnh báo `+0.15`.
3. **Chính sách `NULL` tách biệt `0`:**
   - Tuyệt đối không thay thế dữ liệu thiếu (`LINEAGE_AMBIGUOUS`, `NO_FUNCTIONS`, `NO_LINE_CONTRIBUTION`) bằng `0`. Mọi giá trị `NULL` phải đi kèm `unavailableReason`.
4. **An toàn tiến trình con, SQL và I/O:**
   - Gọi `lizard` qua `ProcessBuilder` với mảng tham số tách biệt (không gọi shell), thiết lập deadline hủy tiến trình và đọc XML bằng `DocumentBuilderFactory` đã tắt `XXE`.
   - Truy vấn DB qua `JdbcTemplate` dùng SQL có tham số (`?`), không nối chuỗi đầu vào người dùng.
   - Gọi LLM qua `HttpLlmProviderAdapter` bắt buộc giới hạn timeout (`<= 30s`), đọc `InputStream` theo khối `4 KiB` và không ghi API key hay mã nguồn vào log/database (`ai_review_audit`).

---

## 2. Frontend TypeScript & React 19 (`frontend/`)

1. **Kiểm tra kiểu nghiêm ngặt & ESLint sạch lỗi:**
   - Bật chế độ `strict` trong TypeScript (`npx tsc -b`) và chạy `npm run lint` (`eslint .`) bắt buộc `0` lỗi trước khi tạo PR.
2. **An toàn đồng bộ giao diện & biểu đồ:**
   - Dùng `AbortController` trong hook `useRemote` (`AnalysisDashboard.tsx`) để hủy request cũ khi người dùng chuyển kho/snapshot, tránh ghi đè dữ liệu lỗi thời (*stale response*).
   - Biểu đồ xu hướng `Recharts` phải bật `connectNulls={false}` và tách đoạn khi `coverageComplete = false` hoặc lệch cấu hình.
3. **Responsive Desktop & Mobile:**
   - Các khối chứa chuỗi SHA, đường dẫn file dài và biểu đồ SVG phải bảo đảm không tràn ngang trên viewport `375px` (`overflow-wrap: anywhere`, `min-width: 0`) và được kiểm chứng tự động qua bộ test Playwright E2E.

---

## 3. Công cụ thực nghiệm & Script Python (`tools/experiments/`, `deploy/`)

1. **Chuẩn tính toán & tái lập:**
   - Các phép tính so sánh ngưỡng dùng `decimal.Decimal` với hằng số chính xác; mọi chọn mẫu ngẫu nhiên phải neo seed cố định (`seed=23110170`) và lưu kèm mã băm SHA-256 kiểm chứng tái lập.
2. **Định dạng & kiểm tra tĩnh:**
   - Kiểm tra bằng `ruff` (bắt buộc sạch import thừa `F401` và thứ tự import chuẩn `I001`; các cảnh báo gợi ý khác được lưu nguyên bản báo cáo để theo dõi).
   - Toàn bộ hàm tính metric, phân rã độ phủ và chấm SUS phải có bộ `unittest` chạy độc lập không cần mạng trong CI (`python -m unittest discover -s tools/experiments -v`).

---

## 4. Quy trình Git, Pull Request và Bảo mật

1. **Phân nhánh & hợp nhất:** Phát triển trên nhánh theo từng thành viên (`codex/tuong-week*`, `feat/toan-week*`), mọi thay đổi chỉ merge vào `main` qua Pull Request sau khi **5/5 job CI** (`experiments`, `backend`, `frontend`, `secret-scan`, `package`) đều xanh.
2. **Chống lộ thông tin nhạy cảm:** Không commit tệp `.env`, khóa API hoặc token; mọi commit phải vượt qua bước quét toàn lịch sử Git bằng `gitleaks`.
