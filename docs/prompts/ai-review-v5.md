# AI Review V5

## Phạm vi

V5 là mốc đối chứng cho [V5.1](ai-review-v5.1.md). Mặc định hiện tại là `AUTO`. Đặt `APP_AI_REVIEW_PROMPT_VERSION` bằng `V3`, `V4` hoặc `V5` rồi khởi động lại backend để đối chứng. V5 hiện dùng [schema V5](../../backend/src/main/resources/ai-review-output-v5.schema.json). Bản V5 ban đầu dùng [schema V4](../../backend/src/main/resources/ai-review-output-v4.schema.json). Dùng `metadata.promptHash` và `metadata.schemaVersion` để phân biệt hai lần đo. Phiên bản prompt và phiên bản schema được ghi riêng. V5 không trao quyền gán số dòng hoặc trạng thái kiểm chứng cho mô hình.

1. Máy chủ kiểm tra quyền truy cập repo công khai và đọc mã từ Git tại SHA của snapshot. Giới hạn 200 dòng và 8 KiB. [ReviewAnalysis](../../backend/src/main/java/com/example/demo/aireview/ReviewAnalysis.java) dùng JavaParser ở chế độ Java 21, thử file đầy đủ, thành viên lớp, rồi khối lệnh hoàn chỉnh. Không nạp lớp hay chạy mã dự án. Sai cú pháp hoặc thiếu khối trả `INCOMPLETE`, ngôn ngữ khác trả `UNSUPPORTED`. Không suy ra số đo bằng 0 từ hai trạng thái này.
2. Đếm `if`, vòng lặp, độ sâu lồng của `if` và vòng lặp, `return`, `throw`. Tối đa bốn chữ ký và sáu điều kiện một dòng có độ dài đến 140 ký tự. Các số đo chỉ áp dụng cho phần được chọn. Không dùng độ sâu thay cho CCN.
3. Dữ liệu Git lấy từ E1 của cả file trong cửa sổ quan sát. Khi thiếu số commit, gắn `UNKNOWN`. Dưới hai commit là `LIMITED`. Có ít nhất hai commit với điểm hotspot từ 0,75 dùng `HOTSPOT` để ưu tiên kiểm thử hồi quy. Còn lại dùng `HISTORY`. Mốc 0,75 là lựa chọn ưu tiên review ở V5, chưa được hiệu chỉnh thực nghiệm. Hiển thị churn nếu có, không suy luận tác giả, quyền sở hữu hay bug từ chỉ số. Không tải các commit mới, không tự kết luận hành vi ở snapshot trước.
4. `context.analysis` gồm mô tả AST và đầu vào gợi ý, nằm trong ngữ cảnh SHA-256 được xác nhận trước khi gửi. `localAnalysis` đi kèm bản xem trước, chứa thêm đáp án và không gửi tới nhà cung cấp. Mất kết nối, hết hạn mức hay chưa cấu hình AI vẫn có thể đọc bản phân tích đã xem trước. API giữ nguyên lỗi để thống kê được độ ổn định.
5. [ReviewV5](../../backend/src/main/java/com/example/demo/aireview/ReviewV5.java) áp dụng bộ lọc V4 rồi đối chiếu từng ca. Phải khớp đúng biểu thức (trực tiếp hoặc bên trong `if (...)` có thể theo sau bởi dấu mở khối), dòng, đầu vào và có dự đoán boolean `conditionTrue` cho biểu thức if. Với phản hồi V5 cũ, bộ đối chiếu vẫn hiểu `THEN` và `SKIP` trong `expected`. Khớp quy tắc là `VERIFIED`. Dự đoán ngược lại là `CONTRADICTED`, thẻ mở sẵn và chỉ ra kết quả đúng theo quy tắc. Khi không đủ dữ liệu để đối chiếu hướng nhánh, trạng thái là `UNVERIFIED`. Trạng thái chung của thẻ ưu tiên mâu thuẫn, sau đó cần xác minh. Chỉ khi tất cả các ca cùng khớp mới hiển thị đã kiểm chứng nhánh. Nếu có thể, lời giải thích chỉ ra lệnh đầu tiên ở nhánh tương ứng. Chỉ lấy câu lệnh trực tiếp, trên một dòng, tối đa 180 ký tự. Phần diễn giải, ảnh hưởng nghiệp vụ và cách sửa luôn cần xem xét riêng.

## Tách hành vi khỏi hướng nhánh

`testCases[].expected` mô tả điều người viết test cần quan sát. Trường tùy chọn `conditionTrue` chỉ dự đoán giá trị của toàn bộ biểu thức tại dòng đang xét. Khi không có đầu vào phù hợp, mô hình có thể bỏ trường này hoặc trả null. Kết quả thiếu dự đoán vẫn được hiển thị ở trạng thái cần xác minh. Máy chủ không dùng lời văn trong `expected` để khẳng định một điều kiện đúng. Trường hợp `conditionTrue=false` vẫn phải được giữ lại trong phản hồi API.

Ví dụ với `if (stock < 1) return EMPTY;`, một ca thử có thể là

```json
{"input":"stock=0","expected":"Hàm trả về EMPTY ngay.","conditionTrue":true}
```

Chỉ dự đoán `stock < 1` được so với quy tắc. Người đọc vẫn cần xác nhận nội dung `expected`. [Đối chứng prompt V5 ban đầu với bản đã chỉnh](ai-review-v5-prompt-results.md).

## Giới hạn của quy tắc

Giả định đã tới điều kiện, lời gọi hoàn thành bình thường và các lần đọc cùng giá trị cho kết quả nhất quán. Hỗ trợ phủ định, biểu thức boolean đơn, so sánh null, so sánh với số nguyên thập phân nhỏ, `isBefore` và `isAfter` với `LocalDate.now()` theo ngữ nghĩa LocalDate. Với `&&` và `||` chỉ kết luận khi toán hạng trái quyết định kết quả hoặc có kiểm tra null và so sánh ngày trên cùng giá trị. Không phân giải kiểu hay luồng giữa các hàm. Các chuỗi phản hồi bằng ngôn ngữ tự nhiên không được gán nhãn đúng nhờ khớp từ khóa. Ca thử do AI gợi ý chưa được thực thi.

## Độ ổn định

- Chặn hai yêu cầu đồng thời cho một repo. UI khóa gửi khi chờ, sau khi có kết quả và khi đổi dòng cho tới lúc xác nhận lại. Không lưu cache mã nguồn hoặc câu trả lời. Dữ liệu audit chỉ gồm metadata và đánh giá.
- Tối đa một lần thử lại sau 600 ms cho HTTP 408, 500, 502, 503, 504 nếu còn thời gian và quota. Không thử lại khi có `Retry-After` với 5xx, 429, hủy, quá hạn, sai cấu hình, JSON hỏng hoặc sai bằng chứng. Giữ nguyên giới hạn 5 lượt/phút và 35 giây cho cả yêu cầu. Không tự gửi lại ở client.

## Thực nghiệm

Chạy `python tools/experiments/compare_review_versions.py --base http://127.0.0.1:8080 --version v5 --out v5.json --baseline baseline.json` trên fixture Spring Petclinic ở snapshot 1. Mặc định chỉ xem trước. Thêm `--live` để đồng ý gửi mã công khai qua API, `--inspect` để chấm tại chỗ, không ghi stdout vào log. Dùng máy chủ cấu hình đúng phiên bản. Công cụ ghi số lượng, trạng thái và hash. Cùng một `contentHash` đối chiếu dữ liệu gốc sau khi bỏ phần `analysis` do V5 tính thêm. Khi gửi vẫn dùng `contextHash` của toàn bộ bản xem trước.

Từ phiếu chấm gồm các dòng `index`, `contentHash` và `v3`, `v4`, `v5` (mỗi ô chứa `attempts` theo thời gian và `passed` kiểu boolean hoặc null khi chưa thành công), chạy `python tools/experiments/summarize_review_versions.py worksheet.json` để tính lại số liệu. Chương trình từ chối trộn model, hash dữ liệu, hash prompt trong cùng phiên bản hoặc thay đổi một kết quả thành công bằng lần gọi sau.

Đánh giá độc lập tỷ lệ HTTP 200, tỷ lệ có nội dung, độ trễ, token, số ca có thể kiểm chứng, số ca mâu thuẫn và mức hữu ích chấm tay. Khi chấm chất lượng so sánh, chỉ tính những hàm mà cả ba phiên bản trả HTTP 200, kể cả kết quả rỗng. Không tính riêng dự đoán THEN/SKIP là một ca nghiệp vụ hoàn chỉnh. [Xem kết quả và phiếu chấm](ai-review-v5-results.md).
