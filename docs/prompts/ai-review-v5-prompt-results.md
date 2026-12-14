# Tinh chỉnh prompt V5 · Mistral thật ngày 14/12/2026

Có 16 cặp chấm trực tiếp. V5 mới đạt 14/16 (87,5%), bản cũ đạt 10/16 (62,5%). Năm hàm cải thiện, một hàm giảm điểm.

Bốn phản hồi ban đầu ở mẫu 17–20 chỉ còn metadata, nên được đo riêng để chấm nội dung. Có 4 cặp chấm bổ sung. Khi ghép hai nhóm, kết quả tham khảo là 14/20 (70,0%) cho bản cũ và 18/20 (90,0%) cho bản mới. Không thay thế số liệu lượt gốc.

Trên 15 hàm có cả phản hồi V4 và phiếu chấm trực tiếp của hai bản V5, V4 đạt 10/15, V5 cũ đạt 9/15 và V5 mới đạt 13/15. So sánh này loại mẫu 14 vì V4 gặp lỗi, cùng bốn mẫu phải chấm bổ sung.

## Số đo trên 20 hàm ở lượt chính

| Chỉ tiêu | V5 cũ | V5 mới |
|---|---:|---:|
| Ca chỉ ghi THEN hoặc SKIP | 60/83 | 0/58 |
| Hàm có ca ghi kết quả bằng lời | 9/20 | 18/20 |
| Nhận xét hiển thị | 42 | 32 |
| Tổng số ca thử | 83 | 58 |
| Ca khớp hướng nhánh | 29 | 18 |
| Ca mâu thuẫn | 6 | 2 |
| Ca chưa thể kiểm chứng | 48 | 38 |
| Hàm có nhánh được đối chiếu | 14/20 | 10/20 |
| Trung vị xử lý | 3,94 giây | 2,85 giây |
| Trung vị tổng token | 2.779,5 | 2.763,5 |
| HTTP 200 lần đầu | 17/20 | 17/20 |

Đầu ra mới dành expected cho hành vi cần quan sát, conditionTrue cho hướng đi của điều kiện. Trong 58 ca, 47 có dự đoán boolean song chỉ 20 khớp đúng biểu thức, dòng và giả định đầu vào để đối chiếu. Hai dự đoán sai ở dòng 100 của VisitController vẫn bị phát hiện. Ngày null bỏ qua nhánh này, ngày hôm nay đi vào nhánh báo lỗi.

## Phương pháp

Mỗi hàm đạt khi có ít nhất một ca với đầu vào hoặc trạng thái cụ thể và kết quả quan sát được phù hợp mã. Xét cả mô tả gắn trực tiếp với ca. Chỉ dự đoán hướng đi của nhánh chưa đủ. Một hàm đạt vẫn có thể chứa ca sai.

Giữ nguyên số liệu V5 cũ, chạy lại Mistral codestral-latest với nhiệt độ 0 và tối đa 2.048 token đầu ra. Dùng 20 hàm Java của Spring Petclinic tại commit 6b2ad3e46f086bcafdb102314a605e837f582e1e. Đã kiểm tra SHA-256 của ngữ cảnh gồm mã, dữ liệu Git và gợi ý AST. Chấp nhận hai thứ tự của start và end trong window, giữ nguyên các trường khác.

Cả hai bản có 17/20 phản hồi 200 ở lượt đầu và 3 lỗi 429. Ba lượt bổ sung mỗi bản đều thành công. Thời gian và token chỉ tính phản hồi thành công, gồm cả danh sách rỗng. Bốn lượt chấm riêng không tính vào các số liệu này. Hai đợt chạy khác thời điểm nên không thể quy toàn bộ chênh lệch tốc độ cho prompt.

Chấm tay không mù trên một dự án đã được dùng để tinh chỉnh. Chưa thực thi ca thử do mô hình sinh ra. Đánh giá thay đổi kết hợp giữa prompt và schema. Khớp nhánh không xác nhận toàn bộ diễn giải và không phải độ chính xác phát hiện bug.

- Mã hash prompt cũ là `097fce351457d299598e0d9e73ba8c312f206d4652e1ea82d1d9492cab8e6f11` với `ai-review-output/v4`.
- Mã hash prompt mới là `f2d33fcb3abd1de9e8bf7e98e747dc15350ca28e86fe95291fef11be6ad69a1c` với `ai-review-output/v5`.
- Chạy `python tools/experiments/compare_prompt_revisions.py worksheet.json` và lặp lại với `supplement.json` để tính riêng từng nhóm. Không lưu nội dung gốc của mô hình.

## Phiếu chấm

Dấu * chỉ nhóm chấm bổ sung. Điểm từng hàm phản ánh tiêu chí có ít nhất một ca hữu ích.

| STT | Hàm | V5 cũ | V5 mới |
|---:|---|---|---|
| 1 | `PetValidator.validate` · 39–59 | Đạt · Trường hợp thiếu ngày sinh gắn với báo lỗi trong nhận xét. Có ca về giới hạn tên, giá trị hằng chưa nằm trong đoạn. | Đạt · Tên trống hoặc ngày sinh null dẫn tới lỗi REQUIRED ở đúng trường. Câu khẳng định không có lỗi khi chỉ một trường hợp lệ còn quá rộng. |
| 2 | `PetController.findPet` · 76–87 | Đạt · petId null trả về Pet mới. Không tìm thấy owner thì ném IllegalArgumentException. ID cụ thể cần giả lập dữ liệu. | Đạt · petId null trả về Pet mới. ID khác null còn phụ thuộc owner và dữ liệu tra cứu. |
| 3 | `PetController.processCreationForm` · 108–137 | Chưa đạt · Nhiều dự đoán vào hoặc bỏ qua nhánh, thiếu hành vi báo lỗi, view hoặc thay đổi dữ liệu sau đó. | Đạt · Có ca ngày sinh tương lai bị từ chối và ngoại lệ không phải trùng tên được ném lại. Bỏ qua một kiểm tra chưa bảo đảm không có lỗi. |
| 4 | `PetController.processUpdateForm` · 145–179 | Chưa đạt · Có dự đoán hướng nhánh kiểm tra ngày sinh và lỗi nhưng chưa chỉ ra hành vi sau nhánh. | Đạt · Có ca trùng tên nhưng khác ID, ngày sinh tương lai và trường hợp ném lại ngoại lệ. Cần kiểm tra phạm vi của câu không có lỗi. |
| 5 | `PetController.updatePetDetails` · 186–200 | Chưa đạt · Nêu hướng nhánh khi existingPet null, chưa nêu lời gọi thêm thú cưng trong else. | Đạt · Phân biệt rõ khi nào gọi thêm thú cưng và khi nào cập nhật thông tin cũ. Hai nhánh đều khớp. |
| 6 | `Owner.addPet` · 100–113 | Chưa đạt · Mô tả đúng việc dừng sớm nếu pet null nhưng dự đoán ngược nhánh cho cả null và khác null. Ca trùng pet cũng dự đoán sai. | Chưa đạt · Cả ba mục bị lọc nên không còn ca thử hiển thị. |
| 7 | `Owner.getPet` · 129–139 | Đạt · Danh sách rỗng trả null. Chỉ một phần tử chưa đủ để bảo đảm trả pet, còn phải khớp ID và trạng thái. | Đạt · Không tìm thấy ID 1 thì trả null. Trường hợp tìm thấy ID còn phụ thuộc trạng thái pet mới hay cũ. |
| 8 | `Owner.getPet` · 147–157 | Đạt · Không có tên phù hợp hoặc danh sách trống đều trả null. Có xét tùy chọn bỏ qua pet mới. | Đạt · Không tìm thấy tên thì trả null. Có xét ignoreNew và tên không phân biệt hoa thường. Đầu vào ghép nhiều giá trị nên không khớp chính xác probe. |
| 9 | `Owner.addVisit` · 176–186 | Đạt · ID hoặc lượt khám null đi kèm thông báo lỗi của từng lệnh Assert.notNull. | Chưa đạt · AI nhận ra bước kiểm tra đối số nhưng không đề xuất ca thử. |
| 10 | `VisitController.loadPetWithVisit` · 64–81 | Chưa đạt · Nêu đúng ngoại lệ khi pet null nhưng hai ca cụ thể đều dự đoán ngược nhánh. | Đạt · pet null dẫn tới IllegalArgumentException. Cả hai dự đoán nhánh đúng. pet khác null chưa chắc toàn bộ phần còn lại không ném lỗi. |
| 11 | `VisitController.processNewVisitForm` · 98–112 | Đạt · Có lỗi thì trả về form. Hai dự đoán tại dòng 100 bị đánh dấu sai. Ngày null bỏ qua if, hôm nay đi vào nhánh báo lỗi. | Đạt · Khi đã có lỗi thì trả form. Tại dòng 100 vẫn có hai dự đoán ngược với mã. Ngày null bỏ qua nhánh, hôm nay đi vào nhánh báo lỗi. |
| 12 | `OwnerController.findOwner` · 65–70 | Chưa đạt · Phản hồi 200 không có nhận xét hiển thị. | Đạt · ownerId null trả Owner mới. Điều kiện thuộc biểu thức ba ngôi nên bộ kiểm chứng if chưa đối chiếu được. |
| 13 | `OwnerController.processCreationForm` · 78–87 | Đạt · Khi có lỗi, nhận xét gắn với việc hiển thị lại form và thêm thông báo lỗi. | Đạt · Khi phát hiện lỗi sẽ trả lại form. Khi không có lỗi sẽ gọi lưu chủ sở hữu. Hai dự đoán nhánh khớp mã. |
| 14 | `OwnerController.processFindForm` · 95–130 | Đạt · lastName null đổi thành chuỗi rỗng, tìm không có bản ghi thì trả về trang tìm kiếm. | Đạt · Họ null đổi thành chuỗi rỗng, trang 0 chuyển hướng, tập rỗng trả form tìm kiếm. Ba nhánh khớp. |
| 15 | `OwnerController.findPaginatedForOwnersLastName` · 141–146 | Đạt · Trang 0 và -1 đều được chặn tại 1. Các giả định về tập kết quả khi họ rỗng cần xem repository. | Đạt · Trang 0 được đưa về trang đầu, trang 5 giữ nguyên số trang hiển thị. Cần nhớ chỉ số PageRequest bắt đầu từ 0. |
| 16 | `OwnerController.processUpdateOwnerForm` · 154–171 | Đạt · Khi dữ liệu hợp lệ và ID khớp, hàm thêm thông báo cập nhật thành công. | Đạt · Khi có lỗi thì thêm thông báo và trả form. Hai ID không khớp dẫn đến chuyển hướng về trang sửa. |
| 17* | `PetTypeFormatter.print` · 46–49 | Đạt · Tên null trả chuỗi ký hiệu chứa chữ null giữa hai dấu ngoặc nhọn. | Đạt · Tên null trả chuỗi ký hiệu chứa chữ null đặt trong ngoặc nhọn. |
| 18* | `PetTypeFormatter.parse` · 52–60 | Đạt · Khi không có loại phù hợp sẽ ném ParseException. Ví dụ Bird chỉ hợp lệ nếu tập giả lập không chứa tên đó. | Đạt · Tập loại rỗng hoặc không có tên giả lập đều dẫn đến ParseException với thông báo cụ thể. |
| 19* | `VetController.showVetList` · 46–54 | Đạt · Trang 0 thuộc nhánh chuyển hướng. Dự đoán cho trang 100 cần biết tổng số trang. | Đạt · Trang 0 chuyển hướng về trang đầu. Trang 1 đi vào thao tác thêm thông tin phân trang. |
| 20* | `VetController.findPaginated` · 65–70 | Đạt · Trang -1, 0 và 1 đều cho safePage bằng 1. Có thêm tình huống giả lập lời gọi repository. | Đạt · Trang 0 và 1 đều cho safePage bằng 1. Câu khẳng định truy vấn không thể lỗi cần kiểm tra riêng với repository. |
