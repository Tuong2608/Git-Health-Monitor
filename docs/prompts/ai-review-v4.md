# AI Review V4

## Phạm vi

Nguồn chuẩn của prompt là [ReviewV4.java](../../backend/src/main/java/com/example/demo/aireview/ReviewV4.java) và [JSON Schema](../../backend/src/main/resources/ai-review-output-v4.schema.json). Backend gắn mã phiên bản và hash prompt vào mỗi kết quả. V4 từng là mặc định ở đợt 4. Hiện tại máy chủ dùng [V5](ai-review-v5.md) khi không đặt phiên bản. V3 giữ nguyên mẫu yêu cầu trước đó và schema v1 để đối chứng. Thay đổi phiên bản bằng cấu hình máy chủ `app.ai-review.prompt-version`, không nhận từ client.

- E1 cung cấp chỉ số toàn file. E2 cung cấp duy nhất đoạn mã người dùng đã chọn. Cả hai luồng giữ kiểm tra công khai, snapshot, đồng ý, ngưỡng dữ liệu, giới hạn tần suất và thời gian chờ.
- Mô hình đề xuất tối đa ba nhận xét, từng nhận xét có mức ưu tiên, mức tự tin, hành vi, hệ quả giả định, cách kiểm chứng và 1–3 ca thử. Có thể trả về danh sách rỗng.
- Máy chủ xác định dòng theo vị trí trích dẫn nguyên văn duy nhất trong E2. Không hiển thị mục nếu trích dẫn mơ hồ, bắt đầu trong chuỗi hoặc chú thích, cắt giữa định danh, trùng với mục trước hoặc hết ca thử sau khi loại các câu mẫu. `omittedCount` là số mục bị loại.
- Kiểm tra theo văn bản chỉ áp dụng trong phần mã được gửi. Công cụ chưa phân tích AST, chưa giải quyết lời gọi giữa các hàm và chưa thực thi ca thử. Người dùng cần kiểm chứng điều kiện và kết quả mong đợi, nhất là khi cần thông tin từ nơi gọi.
- Giao diện nhắc kiểm chứng khi kết quả dự kiến nêu một kiểu ngoại lệ hoặc mốc thời gian không xuất hiện trong đoạn trích. Cảnh báo dùng tên và số liệu trong văn bản, không phát hiện được mọi lỗi suy luận.
- Phản hồi sai cấu trúc hoặc có bằng chứng ngoài danh sách được phép làm hỏng toàn lượt. Chỉ số nhận diện được trong nội dung hiển thị vẫn qua cùng bộ so sánh của V3. Không tự động gọi lại mô hình. Trên máy chủ chỉ lưu metadata và đánh giá.
- Giao diện hiển thị checklist V3 khi máy chủ dùng V3. Với V4, nút mở dòng dùng GET nguồn đã ghim vào snapshot, không gửi lại mã cho mô hình.

## Đối chiếu hai phiên bản

[Chương trình đo](../../tools/experiments/compare_review_versions.py) định nghĩa trước 20 hàm của Petclinic ở snapshot 1, SHA `6b2ad3e46f086bcafdb102314a605e837f582e1e`. Dùng hai server tách biệt chạy cùng snapshot, cấu hình nhà cung cấp và model. Chạy từ thư mục gốc. Hai ví dụ chỉ xem trước.

```sh
python tools/experiments/compare_review_versions.py --base http://127.0.0.1:8083 --version v3 --out baseline.json
python tools/experiments/compare_review_versions.py --base http://127.0.0.1:8084 --version v4 --baseline baseline.json --out candidate.json
```

Chỉ thêm `--live` khi được phép gửi các hàm công khai đã chọn đến Mistral và sử dụng hạn mức của dự án. Thêm `--inspect` để đọc các gợi ý trong phiên đánh giá thủ công, không chuyển hướng nội dung đó vào log. Dùng `--start` và `--limit` khi cần chia lô. Mỗi lượt vẫn dùng hash do chính backend cấp để xác nhận. `contentHash` là digest độc lập của JSON sắp xếp theo khóa dùng so sánh hai lượt, tránh ảnh hưởng của thứ tự khóa giữa hai JVM.

Đối chiếu theo hai mẫu số. Trên toàn bộ mẫu đã gửi, báo số HTTP 200, số lỗi theo mã, số kết quả rỗng và kết quả có nhận xét. Trên các cặp cùng nội dung có phản hồi 200 ở cả hai phiên bản, kiểm tra bằng tay xem ít nhất một gợi ý có đầu vào hoặc trạng thái cụ thể và kết quả có thể quan sát, phù hợp với code hay không. Đánh giá theo nội dung, kể cả khi V3 diễn đạt ca thử bằng câu văn. Tách các đề xuất chưa đúng hoặc cần xác minh ra khỏi kết luận về chất lượng. So sánh độ trễ và số token trên cùng các cặp. Không suy ra độ chính xác của toàn bộ mô hình từ một lần chạy.

Xem [phiếu chấm 20 hàm trên Mistral thật](ai-review-v4-results.md).
