# Dashboard Git Health Monitor

Chạy `npm run dev` trong thư mục `frontend` sau khi cài phụ thuộc. Vite chuyển tiếp `/api` đến `localhost:8080`. Xem [hướng dẫn bật phân tích và AI](../docs/week-08/runbook.md) để cấu hình backend.

- **Kho mã nguồn** dùng `GET /api/repositories/overview` để lấy snapshot gần nhất, trạng thái lần chạy cuối, tổng file Java, số file có điểm và cảnh báo mới. Bấm số cảnh báo để mở danh sách đang chờ xử lý.
- **Điểm nóng** mở snapshot mới nhất và xếp 5 file mỗi trang. File thiếu điểm không có thứ hạng. Bản đồ hiển thị các file cùng trang.
- **Chi tiết file** hiển thị cạnh danh sách trên màn hình rộng. Ở độ rộng tối đa 920 px, chọn file để xem riêng, sau đó quay lại danh sách ở đúng trang. Trình duyệt chỉ giữ trạng thái điều hướng, không lưu đoạn mã hoặc sự đồng ý gửi AI trong lịch sử.
- **So sánh** kiểm tra thứ tự, cấu hình, độ dài quan sát và độ phủ trước khi gọi API. Số liệu tăng và giảm tính trên toàn bộ hai snapshot. Danh sách xếp theo mức tăng Hotspot trước khi chia trang. Có thể mở file tại mốc gốc nếu file đã bị xóa.
- **Mã nguồn** đọc đúng phiên bản tại snapshot. Chạm một dòng để chọn riêng dòng đó, chạm thêm dòng cuối để chọn cả đoạn theo hai chiều. Mỗi trang hiển thị 100 dòng. **Tìm mã** tìm theo dòng trên toàn bộ file, không phân biệt chữ hoa và chữ thường. Dùng Enter hoặc mũi tên để chuyển giữa các dòng khớp. Có thể chuyển trang hoặc nhập số dòng mà vẫn giữ điểm đầu. Dùng **Mở rộng** khi đọc trên điện thoại, bật hoặc tắt ngắt dòng và nhấn **Thu nhỏ** hoặc Esc để quay lại. Trên máy tính, Shift + nhấp mở rộng từ đầu vùng đã chọn.
- **AI Review** có ba bước chọn dòng, xác nhận và đọc kết quả. Đổi đoạn mã hoặc nhận lỗi `CONTEXT_CHANGED_PREVIEW_AGAIN` sẽ hủy bản xem trước cùng xác nhận trước đó.

## Bộ lọc và so sánh

`GET /api/snapshots/{id}/hotspots` nhận `q` để tìm chuỗi trong đường dẫn, `sort` để xếp giảm dần theo `hotspot`, `ccn`, `churn` hoặc `hhi`. Có thể kết hợp `minHotspot`, `minCcn`, `minChurn` và `minHhi` theo điều kiện lớn hơn hoặc bằng. Giao diện chấp nhận cả 0,7 và 0.7. Chỉ số chưa đo được bị loại khi lọc trên chỉ số đó. `hotspotRank` tính trước bộ lọc, `matchCount` tính sau bộ lọc.

`GET /api/repositories/{repo}/snapshot-comparison` giữ các trường cũ, thêm `overview` cho cả kho và `beforeRank`, `afterRank` cho từng file. Ngưỡng hiển thị Hotspot cao là 0,7. Mỗi mốc tính churn trên tập file Java hiện diện ở mốc đó. Khi có file thiếu churn, tổng để trống. File mới, file đã xóa và file thiếu điểm nằm trong nhóm chưa so được.

**Lưu ý nâng cấp** · Quy tắc mới `git-metrics-v3` vẫn truy vết mọi đường dẫn khi merge. Lịch sử mơ hồ ngoài phạm vi Java được ghi ở `summary.historyFlags`. Nếu file đó đổi tên thành Java và còn mơ hồ, độ phủ vẫn bị chặn. Snapshot cũ được giữ nguyên. Khi cần đối chiếu theo quy tắc mới, dùng hai snapshot cùng phiên bản, cấu hình và độ dài cửa sổ. Không cần thay đổi lược đồ cơ sở dữ liệu.

## API xem mã và AI Review

Mặc định trình xem mã dùng cùng trạng thái bật/tắt với `APP_AI_REVIEW_ENABLED`. Đặt `APP_SOURCE_VIEW_ENABLED=true` để chỉ bật đọc mã khi AI đang tắt hoặc `false` để tắt riêng trình xem mã. Máy chủ cần có bản Git của snapshot trong thư mục cache và xác nhận kho còn công khai. Có thể xem mã và xem trước khi chưa có khóa AI nếu các tính năng tương ứng đã bật.

Các đường dẫn dưới đây nối vào `/api/snapshots/{snapshotId}/files/{fileId}`.

| Yêu cầu | Hành vi |
| --- | --- |
| `GET /source` | Trả `headSha`, `path`, `lineCount` và `content` từ commit của snapshot, dùng LF giữa các dòng. Chỉ áp dụng cho file văn bản tối đa 2 MiB. Phản hồi đặt `Cache-Control: no-store`. |
| `GET /ai-review-range` | Kiểm tra kho công khai rồi đọc file tại HEAD của snapshot. Trả `lineCount`, `startLine`, `endLine`, `functionName`, `maxCcn` và `truncated`. Lizard tìm hàm đạt Max CCN, ưu tiên hàm đầu tiên nếu bằng điểm. Khi chưa xác định được hàm, gợi ý tối đa 20 dòng đầu. |
| `POST /ai-review-preview` | Nhận `startLine` và `endLine` tính từ 1, gồm cả hai đầu. Trả `context`, `contextHash`, `providerName` và `providerAvailable`. Giới hạn 200 dòng và 8192 byte UTF-8. |
| `POST /ai-reviews` | Gửi lại hai số dòng cùng `contextHash` và `consent: true` sau khi người dùng xác nhận. Máy chủ dựng lại dữ liệu để kiểm tra trước khi gọi nhà cung cấp. |
| `PUT /ai-reviews/{reviewId}/feedback` | Nhận `{"rating":"HELPFUL"}`, `INACCURATE` hoặc `NEEDS_CONTEXT` cho đúng lượt review, file và snapshot. |
| `PUT /ai-reviews/{reviewId}/findings/{index}/feedback` | Nhận cùng ba nhãn cho từng nhận xét V4, V5 hoặc V5.1. Vị trí bắt đầu từ 0, tính sau khi lọc. Máy chủ kiểm tra lượt review, file, snapshot và số mục. |

Chỉ bước gửi `POST /ai-reviews` gọi mô hình. Đánh giá có thể thay đổi trên màn hình kết quả. Máy chủ lưu nhãn gần nhất và thời điểm cập nhật trong metadata của lượt review, không lưu mã hoặc phản hồi của mô hình.

Mặc định dùng `AUTO`. Xem trước hiển thị V5.1 nếu có đầu vào kiểm chứng, V5 trong các trường hợp còn lại. Từng thẻ hiển thị biểu thức trích nguyên văn, hành vi, ảnh hưởng có thể xảy ra, đề nghị kiểm tra và 1–3 ca kiểm thử chưa chạy. Chọn **Xem dòng** để mở đúng dòng trong trình đọc mã, sau đó **Quay lại** hoặc Esc để giữ nguyên đánh giá và những mục đang mở. Có thể thu gọn từng thẻ trên điện thoại.

Dữ liệu trả về có `findings`, `riskSummary`, `limitations` và `omittedCount`. V5.1 hỗ trợ trỏ tới ID nhánh trong đoạn đã xác nhận. Các trích dẫn văn bản cần khớp duy nhất một vị trí trong E2. Máy chủ tự xác định số dòng. Mục bị lọc và trường hợp không có nhận xét là hai trạng thái riêng. `metadata.checkedMetricClaims` đếm các lần đối chiếu số liệu được nhận diện. Con số này không xác nhận độ đúng của lập luận hoặc ca kiểm thử. Đặt `APP_AI_REVIEW_PROMPT_VERSION=V3` ở backend để so sánh với phiên bản checklist cũ. Bản V5.1 hiển thị kết quả so khớp lệnh trực tiếp tách khỏi hướng if. Khi có Retry-After, nút thử lại đếm ngược và không tự gửi. V4 vẫn hỗ trợ nhận xét theo dòng. V5 bổ sung phân tích cục bộ ngay ở bản xem trước, kể cả khi chưa có nhà cung cấp. Thẻ kết quả hiển thị riêng hành vi dự kiến (`expected`) và dự đoán điều kiện (`conditionTrue` khi là boolean). Phản hồi cũ vẫn hiển thị được. Nhãn màu chỉ áp dụng cho dự đoán nhánh của ca thử. Mở phần đối chiếu để xem đầu vào và kết quả của quy tắc. Khi AI lỗi, giữ kết quả cục bộ, không tự gửi lại từ giao diện. Xem [quy trình thử nghiệm](../docs/prompts/ai-review-v5.md).

### Đo lựa chọn đoạn mã

Ví dụ kiểm tra trên cùng một snapshot từ thư mục gốc, thay 8 bằng ID thật. Cả hai lệnh chỉ lấy gợi ý và xem trước.

```powershell
python tools/experiments/measure_ai_review_metrics.py --snapshot-id 8 --selection file-start --max-lines 40 --preview-only --out-json start.json
python tools/experiments/measure_ai_review_metrics.py --snapshot-id 8 --selection max-ccn --max-lines 40 --preview-only --out-json function.json
```

Khi cần đo chất lượng mô hình, chỉ bỏ `--preview-only` sau khi được phép gửi mã đến nhà cung cấp. CLI mặc định giãn cách 13 giây giữa các lần gửi. Dùng cùng tập file và ngân sách dòng khi so sánh. `file-start` dùng số dòng vật lý, vì vậy có thể khác kết quả lịch sử vốn dùng NLOC. `max-ccn` bỏ qua file chưa xác định được hàm và ghi lý do. Báo cáo phiên bản 2 tách số mẫu đã chọn, số mẫu xem trước, lượt gửi, số lần phát hiện sai số đo và số lần trích được đối chiếu. Tỷ lệ đúng cấu trúc JSON và ID bằng chứng chỉ phản ánh các kiểm tra đó.

## Kiểm thử

Chạy `npm run lint`, `npm run build` và `npm run test:e2e`. Playwright mặc định dùng dữ liệu mẫu. Chỉ bật `GHM_LIVE_BACKEND=1` với cơ sở dữ liệu kiểm thử riêng vì ca đăng ký tạo bản ghi. Đặt `GHM_WEEK8_LIVE` bằng tên một kho đã có snapshot để kiểm thử mở file qua API thật.

---

# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
