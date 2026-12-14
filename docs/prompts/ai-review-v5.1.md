# AI Review V5.1 · Kế hoạch và tiêu chí đối chứng

## Mục tiêu

Giữ cách V5 viết kết quả nghiệp vụ, nâng độ phủ đối chiếu mà không gắn nhãn đúng cho cả câu diễn giải. Giữ V5 để chạy đối chứng và quay lại khi cần.

1. Gắn ID theo từng đoạn mã cho nhánh và giả định, xác định lại dòng bằng JavaParser. Giữ cách trích mã trực tiếp cho hành vi khác. Không tin ID ngoài phạm vi hoặc ghép đầu vào khác nhánh.
2. Tách đối chiếu hướng if và câu lệnh đầu tiên. Xét return, throw và lệnh biểu thức trực tiếp có căn cứ, gồm lời gọi hàm. Không thực thi mã nguồn. Hiện riêng trường hợp mâu thuẫn và chưa đủ dữ liệu trên cả điện thoại.
3. Giữ phần xem trước và phân tích tĩnh khi nhà cung cấp giới hạn tần suất. Hiển thị thời gian chờ nếu có, cho thử lại thủ công, không tự gửi lại khi gặp 429.
4. Kiểm thử hồi quy V3–V5, ánh xạ ID, dự đoán sai, ràng buộc đồng ý, 429 và giao diện hẹp.
5. Chạy hai phiên bản trên 20 hàm mỗi repo tại SHA cố định của Spring Petclinic, Apache Commons CLI và Apache Commons Lang. Khóa bộ mẫu trước khi xem kết quả. Dùng cùng model codestral-latest, nhiệt độ 0, tối đa 2.048 token đầu ra. Đảo thứ tự V5/V5.1 theo cặp. Chỉ dùng mã công khai.

## Cách đọc số liệu

- Chấm tay từng hàm. Đạt khi có ít nhất một ca với trạng thái cụ thể và kết quả quan sát được phù hợp mã. Một hướng if đơn thuần không đủ. Kết quả rỗng tính trượt. So sánh trên các cặp cùng thành công và báo thêm tỷ lệ trên toàn bộ mẫu.
- Tách tỷ lệ hàm có nhánh đối chiếu được, tỷ lệ ca đối chiếu được, khớp, mâu thuẫn, chưa xác định. Không cộng số lệnh vào số nhánh. Đo riêng các dự đoán lệnh trực tiếp.
- Báo lỗi lần đầu, lượt bổ sung, độ trễ và token. Chỉ thử lại lỗi tạm thời, không lấy câu trả lời khác thay một kết quả thành công. Không dùng tỷ lệ hữu ích làm độ chính xác phát hiện lỗi.
- Không lưu khóa, prompt, mã mẫu hoặc phản hồi thô vào Git. Báo cáo gồm SHA, đường dẫn, số dòng, số liệu và lý do chấm.

## Phạm vi xác minh

Mặc định backend dùng `APP_AI_REVIEW_PROMPT_VERSION=AUTO`. Chọn `V51` nếu đoạn Java có ít nhất một điều kiện kèm đầu vào để đối chiếu, chọn `V5` ở các đoạn khác. Chọn từ trước khi gửi dữ liệu, không gọi cả hai phiên bản. Nếu kết quả rỗng, không gọi thêm phiên bản khác. Khi chạy đối chứng, cố định `V5` hoặc `V51` rồi khởi động lại. Hợp đồng V5.1 có dấu phiên bản ngay cả khi không có nhánh. Nếu ngữ cảnh thay đổi cần xem trước và xác nhận lại.

Quy tắc AUTO được chọn sau khi quan sát kết quả các cặp đầu tiên, vì thế phép tính AUTO trong [báo cáo](ai-review-v5.1-results.md) chỉ mang tính thăm dò. Dùng trực tiếp đầu ra của phiên bản đã chọn trên từng mẫu. Chưa có lần đo AUTO trên bộ mã độc lập.

- Nhánh `B1` và đầu vào `B1.P1` là chỉ mục trong một ngữ cảnh cụ thể. Chỉ hệ thống chọn số dòng, nội dung biểu thức và giả định. Nếu một tham chiếu sai nhánh, bỏ riêng ca đó. Nếu không còn ca hợp lệ thì ẩn nhận xét. Khi không dùng ID, bộ lọc trích mã vẫn yêu cầu chuỗi duy nhất trong E2. Có thể thêm khoảng trắng quanh dấu bằng của giả định đơn.
- Model chỉ nhận biểu thức và các đầu vào đề nghị. Không gửi đáp án, lệnh đúng theo từng đầu vào hoặc nhãn kiểm chứng. Giữ giới hạn đọc của [V5](ai-review-v5.md). Không suy ra trạng thái cả hàm từ một điều kiện.
- Nếu đã đối chiếu được hướng if và có `nextStatement`, lấy lệnh trực tiếp đầu tiên của đường đi do bộ quy tắc tính. Khi bỏ qua if không có else, chỉ xét câu lệnh kế tiếp cùng khối. Không đi xuyên nhánh lồng nhau hoặc theo lời gọi vào hàm khác. Chỉ xét câu lệnh một dòng, tối đa 180 ký tự.
- Khớp nguyên văn không chứng minh lời gọi hoàn thành hay giá trị trả về đúng yêu cầu. Hai cách viết tương đương có thể bị báo khác chữ. Trạng thái này hiển thị riêng với mâu thuẫn hướng if.
- Với 429 hoặc lỗi 5xx có Retry-After, không tự gửi lại. Đọc số giây hoặc HTTP-date, chuyển thành thời gian chờ trên UI. Nếu thiếu thông tin không bịa thời gian. Giữ bản phân tích tĩnh, đoạn mã và xác nhận khi người dùng thử lại. Đổi dòng vẫn hủy xác nhận. Không thêm cache nội dung review.

## Tái lập thí nghiệm

Bộ mẫu thủ công, không chọn ngẫu nhiên. Dùng lại 20 hàm Petclinic để kiểm tra hồi quy, thêm 20 hàm xử lý tùy chọn CLI và 20 hàm tiện ích Lang. Các mẫu gồm điều kiện null, boolean, xử lý chuỗi, vòng lặp, chuyển kiểu và lỗi. Chỉ dùng mã Java công khai theo SHA trong [trình chuẩn bị](../../tools/experiments/prepare_v51_samples.py). Không dùng DB staging. E1 đánh dấu thiếu số đo ở cả hai phiên bản để không lẫn hiệu ứng Git. Kết quả không đo khả năng ưu tiên hotspot.

1. Từ thư mục gốc, truyền ba kho Git dạng bare có chứa đúng commit và đường dẫn tệp tạm ngoài Git.

```sh
python tools/experiments/prepare_v51_samples.py petclinic.git commons-cli.git commons-lang.git --out samples.json
```

2. Từ backend, dùng JDK 21 và Maven Wrapper chạy `./mvnw test-compile`. Chạy lớp test [PairedReviewBenchmark](../../backend/src/test/java/com/example/demo/aireview/PairedReviewBenchmark.java) với classpath kiểm thử và đối số là đường dẫn samples.json. Mặc định chỉ phân tích ngoại tuyến, phải đủ 120 ngữ cảnh. Chỉ khi được phép dùng API, cấu hình biến môi trường `APP_AI_REVIEW_PROVIDER_API_KEY` và thêm đối số `--live`. Chuyển stdout của lớp Java sang tệp JSONL tạm, tách khỏi log Maven. API có thể tính phí. Khi tiếp tục sau gián đoạn, truyền thêm đường dẫn bản sao JSONL trước đó và nối kết quả mới vào tệp gốc.
3. Hai phía dùng cùng adapter, bộ phân tích và luồng xét duyệt đầu ra như ứng dụng. Không đo HTTP của ứng dụng, đọc DB, mạng trình duyệt hay thời gian chờ giữa các lượt. Thứ tự xen kẽ theo hàm và repo. Chỉ thử lại lỗi tạm thời, tối đa ba lượt đo mỗi bên. Không tính đầu ra trống là lỗi nhà cung cấp.
4. Phiếu chấm tạm `scores.json` có khóa số mẫu kèm A hoặc B, giá trị là cặp chuỗi bit và lý do. Ví dụ `{"1A":["10","Ca đầu trả về 0. Ca sau thiếu điều kiện."]}`. Thứ tự A/B do hàm `order` trong công cụ xác định từ hash. Mỗi bit ứng với một ca theo thứ tự hiển thị. Chuỗi rỗng dành cho danh sách trống. Không chấm lượt lỗi. Khi chấm, giả sử đã đến dòng được dẫn, các thao tác trước đó hoàn thành. Loại ca dự đoán ngược hướng if, ca thiếu kết quả quan sát được và khẳng định quá mức. Câu lệnh khác nguyên văn được báo riêng. Đây là đánh giá thủ công có hỗ trợ của trợ lý, không phải đánh giá độc lập của nhiều lập trình viên.
5. Tạo phiếu rút gọn và tính lại số liệu từ thư mục gốc.

```sh
python tools/experiments/compare_v51.py paired.json --build samples.json rows.jsonl scores.json
python tools/experiments/compare_v51.py paired.json
```

Tệp rút gọn chứa nhãn, lý do và metadata, không chứa prompt, mã nguồn hay câu chữ gốc của Mistral. Giữ tệp tạm riêng trong lúc chấm, sau đó dọn khỏi máy đo.
