# Đối chứng V3, V4, V5 trên Mistral ngày 14/12/2026

## Kết quả

Chuẩn chấm cho mỗi hàm đòi hỏi ít nhất một ca cụ thể và kết quả quan sát được phù hợp mã. Chấm thủ công cùng quy tắc cho ba bản, kể cả văn xuôi trong checklist V3. Dự đoán THEN/SKIP và ví dụ do hệ thống sinh chưa đủ để đạt. Tính cả mô tả đi kèm nếu hành vi gắn trực tiếp với ca thử. Khi ca thử trái với mô tả thì loại ca đó. Đây là đánh giá thủ công không chấm mù. Tỷ lệ đạt không phải độ chính xác phát hiện bug. Xem [thiết kế V5](ai-review-v5.md).

| Chỉ tiêu | V3 | V4 | V5 |
|---|---:|---:|---:|
| Phản hồi HTTP 200 lượt đầu | 13/20 | 12/20 | 17/20 |
| Có nội dung lượt đầu | 13/20 | 11/20 | 16/20 |
| Tổng yêu cầu kể cả đo bổ sung | 30 | 30 | 23 |
| Phản hồi HTTP 200 sau bổ sung | 20/20 | 19/20 | 20/20 |
| Có nội dung sau bổ sung | 20/20 | 15/20 | 19/20 |
| Đạt trên bộ cùng thành công lượt đầu | 2/6 | 5/6 | 5/6 |
| Đạt trên bộ cùng thành công sau bổ sung | 4/19 (21,1%) | 14/19 (73,7%) | 13/19 (68,4%) |
| Trung vị xử lý máy chủ trên bộ đủ ba bản | 2,62 giây | 3,59 giây | 3,90 giây |
| Trung vị tổng token trên bộ đủ ba bản | 2.092,0 | 2.395,0 | 2.762,0 |

So với V3, V5 chênh 47,4 điểm phần trăm. So với V4, chênh -5,3 điểm phần trăm. Có 2 hàm chuyển từ chưa đạt lên đạt và 3 hàm chuyển ngược lại so với V4. Không đủ căn cứ để suy rộng kết quả từ một kho mã.

## Cách đo

- [Spring Petclinic](https://github.com/spring-projects/spring-petclinic/tree/6b2ad3e46f086bcafdb102314a605e837f582e1e), snapshot 1, 20 hàm Java thuộc 7 file. Mistral `codestral-latest`, nhiệt độ 0, tối đa 2.048 token đầu ra. Không thực thi các ca do AI đề xuất.
- Giữ các kết quả đã chấm từ [V3/V4](ai-review-v4-results.md) ở cùng phiên bản prompt, gọi lại những mẫu thiếu và đo V5 riêng. Đối chiếu hash nội dung JSON chuẩn hóa của E1, E2 và metadata trên cả 20 hàm, chỉ bỏ `analysis` do V5 tính thêm khi ghép cặp. Không bỏ kết quả rỗng. Không chấm lỗi HTTP là câu trả lời sai. Giữ phản hồi 200 đầu tiên ngay cả khi rỗng. Độ trễ và token chỉ xét lượt thành công có đủ ba bản, không tính thời gian chờ để gọi lại.
- Tổng bảng chính có 83 yêu cầu review, gồm 53 lượt đối chứng đã đo ở đợt trước. Tách riêng khảo sát gồm 20 lượt V3 (14 phản hồi 200, chỉ còn metadata) và 23 lượt xen kẽ (V3 thành công 3/7, V4 3/8, V5 2/8). Dừng xen kẽ sớm vì 6/8 lượt V5 trả 429. Bảng chính dùng V5 đã bổ sung điều kiện null đi kèm ngày, khoảng cách yêu cầu trong từng nhóm tối thiểu 22 giây, sau lỗi thường tăng lên 38 giây. Tỷ lệ HTTP chịu ảnh hưởng thời điểm và hạn mức. Không dùng để suy ra phiên bản nào ổn định hơn.
- JavaParser đọc đủ 20 đoạn, sinh 44 đầu vào điều kiện trên 14 hàm. Mô hình nhận gợi ý đầu vào, không nhận đáp án. Sau bộ lọc có 42 nhận xét V5 và 83 ca. Đã đối chiếu vị trí trích dẫn với đúng dòng ở commit. Có 29 ca khớp hướng nhánh, 6 ca mâu thuẫn, 48 ca cần kiểm tra thủ công. 3 nhận xét bị loại trước khi hiển thị.
- Đã chạy lại bộ kiểm chứng Java sau khi bổ sung cách trích nguyên điều kiện có `if (...) {`. Chỉ đối chiếu lại cùng biểu thức, dòng và dự đoán của các câu trả lời cũ. Số liệu trên dùng bộ đối chiếu đã sửa. Prompt và đầu vào mô hình giữ nguyên. Thời gian lấy từ API lúc đo ban đầu. Không lấy kết quả quy tắc làm điểm chấm của mô hình.
- Ở `VisitController.processNewVisitForm` dòng 100, Mistral vẫn dự đoán sai hôm nay và null. Theo điều kiện kiểm tra, hôm nay đi vào nhánh báo lỗi, null bỏ qua nhánh này. Hai dự đoán mâu thuẫn được cảnh báo. Không thể kết luận null hợp lệ cho cả hàm chỉ từ điều kiện này.

## Phiếu chấm

(*) Phản hồi có được sau lượt bổ sung. Đối chiếu theo cùng số thứ tự của bộ mẫu gốc.

| STT | Hàm và dòng | V3 | V4 | V5 |
|---:|---|---|---|---|
| 1 | `PetValidator.validate` · 39–59 | Chưa đạt · Nêu tên trống, tên dài, thiếu loại và ngày sinh nhưng chưa chỉ ra lỗi mong đợi. | Đạt · Tên trắng, thiếu loại khi tạo mới và thiếu ngày sinh đều có lỗi dự kiến. Ca tên quá dài cần đối chiếu thêm nhánh kế tiếp. | Đạt · Trường hợp thiếu ngày sinh gắn với báo lỗi trong nhận xét. Có ca về giới hạn tên, giá trị hằng chưa nằm trong đoạn. |
| 2 | `PetController.findPet` · 76–87 | Chưa đạt · Bàn về số hàm và HHI, bỏ qua nhánh petId rỗng. | Chưa đạt · Kết quả khi petId không hợp lệ còn mơ hồ. Hành vi phụ thuộc Owner.getPet. | Đạt · petId null trả về Pet mới. Không tìm thấy owner thì ném IllegalArgumentException. ID cụ thể cần giả lập dữ liệu. |
| 3 | `PetController.processCreationForm` · 108–137 | Chưa đạt · Yêu cầu rà lỗi và thông báo chung, chưa có đầu vào. | Đạt (*) · Đề xuất thử ngày sinh tương lai bị từ chối và lỗi không phải trùng tên được ném lại. | Chưa đạt (*) · Nhiều dự đoán vào hoặc bỏ qua nhánh, thiếu hành vi báo lỗi, view hoặc thay đổi dữ liệu sau đó. |
| 4 | `PetController.processUpdateForm` · 145–179 | Chưa đạt · Chỉ nêu chia file và kiểm tra logic. | Chưa đạt (*) · Ba nhận xét bị lọc, chưa có ca thử hiển thị. | Chưa đạt · Có dự đoán hướng nhánh kiểm tra ngày sinh và lỗi nhưng chưa chỉ ra hành vi sau nhánh. |
| 5 | `PetController.updatePetDetails` · 186–200 | Đạt (*) · Nối trường hợp existingPet null với lời gọi owner.addPet(pet) trong checklist. | Đạt · Có ca ID null gây ngoại lệ và nhánh không tìm thấy thú cưng. | Chưa đạt · Nêu hướng nhánh khi existingPet null, chưa nêu lời gọi thêm thú cưng trong else. |
| 6 | `Owner.addPet` · 100–113 | Chưa đạt (*) · Nhắc thú cưng rỗng và trùng, chưa chỉ ra việc hàm dừng mà không thêm. | Chưa đạt · Cả ba nhận xét bị lọc. Không có ca thử hiển thị. | Chưa đạt · Mô tả đúng việc dừng sớm nếu pet null nhưng dự đoán ngược nhánh cho cả null và khác null. Ca trùng pet cũng dự đoán sai. |
| 7 | `Owner.getPet` · 129–139 | Đạt · Nêu rõ không tìm thấy thú cưng thì trả null. | Đạt (*) · Danh sách rỗng trả null, thú cưng mới được bỏ qua khi tìm theo ID. | Đạt · Danh sách rỗng trả null. Chỉ một phần tử chưa đủ để bảo đảm trả pet, còn phải khớp ID và trạng thái. |
| 8 | `Owner.getPet` · 147–157 | Chưa đạt · Bàn về số hàm, HHI và CCN dù đoạn mã có logic lọc tên. | Đạt · Nêu ví dụ tìm tên không phân biệt hoa thường và điều kiện bỏ qua bản ghi mới. | Đạt · Không có tên phù hợp hoặc danh sách trống đều trả null. Có xét tùy chọn bỏ qua pet mới. |
| 9 | `Owner.addVisit` · 176–186 | Chưa đạt (*) · Chỉ đề nghị kiểm tra ngoại lệ và thao tác thêm lượt khám, thiếu tình huống và đầu ra. | Đạt · Ba tình huống thiếu ID, thiếu visit và ID không tồn tại đều gắn với các lệnh kiểm tra. | Đạt (*) · ID hoặc lượt khám null đi kèm thông báo lỗi của từng lệnh Assert.notNull. |
| 10 | `VisitController.loadPetWithVisit` · 64–81 | Chưa đạt (*) · Yêu cầu xem xét xử lý lỗi và độ phức tạp chung, không nêu ca cụ thể. | Chưa đạt (*) · Phản hồi hợp lệ nhưng không còn nhận xét sau lọc. | Chưa đạt · Nêu đúng ngoại lệ khi pet null nhưng hai ca cụ thể đều dự đoán ngược nhánh. |
| 11 | `VisitController.processNewVisitForm` · 98–112 | Chưa đạt (*) · Yêu cầu xem xét lỗi nói chung, không nêu ca cụ thể. | Đạt · Ngày hôm qua bị từ chối. Dự đoán hôm nay hợp lệ lại sai vì điều kiện phủ định isAfter. | Đạt · Có lỗi thì trả về form. Hai dự đoán tại dòng 100 bị đánh dấu sai. Ngày null bỏ qua if, hôm nay đi vào nhánh báo lỗi. |
| 12 | `OwnerController.findOwner` · 65–70 | Đạt · Nêu ngoại lệ nếu không có ownerId trong dữ liệu. Riêng ownerId bằng null lại tạo Owner mới. | Đạt · ownerId bằng null thì tạo Owner mới, ID tồn tại trả về bản ghi. | Chưa đạt · Phản hồi 200 không có nhận xét hiển thị. |
| 13 | `OwnerController.processCreationForm` · 78–87 | Chưa đạt · Đề nghị kiểm tra lỗi và thông báo nhưng chưa chỉ ra tình huống cùng kết quả. | Chưa đạt (*) · Hai nhận xét bị lọc, chưa có ca thử hiển thị. | Đạt · Khi có lỗi, nhận xét gắn với việc hiển thị lại form và thêm thông báo lỗi. |
| 14 | `OwnerController.processFindForm` · 95–130 | Đạt · Có cặp trang không hợp lệ và chuyển hướng, dù chưa nêu đích. | HTTP 502 | Đạt · lastName null đổi thành chuỗi rỗng, tìm không có bản ghi thì trả về trang tìm kiếm. |
| 15 | `OwnerController.findPaginatedForOwnersLastName` · 141–146 | Chưa đạt (*) · Đề nghị kiểm tra biên nhưng thiếu đầu vào và hành vi dự kiến. | Đạt · Kiểm tra trang -1, 0, 1 và chỉ số trang bắt đầu từ 0. | Đạt · Trang 0 và -1 đều được chặn tại 1. Các giả định về tập kết quả khi họ rỗng cần xem repository. |
| 16 | `OwnerController.processUpdateOwnerForm` · 154–171 | Chưa đạt · Nhắc ID trên URL và biểu mẫu, chưa nêu kết quả khi hai ID lệch nhau. | Đạt · Hai ID khác nhau dẫn tới lỗi và chuyển hướng. Nhánh hasErrors trả về view, cần phân biệt với redirect. | Đạt · Khi dữ liệu hợp lệ và ID khớp, hàm thêm thông báo cập nhật thành công. |
| 17 | `PetTypeFormatter.print` · 46–49 | Chưa đạt · Có nhắc null, thiếu kết quả mong đợi. | Đạt (*) · Tên rỗng theo nghĩa null thì trả chuỗi ký hiệu chứa chữ null giữa hai dấu ngoặc nhọn. | Đạt · Tên null trả chuỗi ký hiệu chứa chữ null giữa hai dấu ngoặc nhọn. |
| 18 | `PetTypeFormatter.parse` · 52–60 | Chưa đạt (*) · Nêu ParseException và đầu vào không hợp lệ nhưng không chỉ ra tên loại không tồn tại. | Đạt · Tên loại không tồn tại dẫn tới ParseException. Dự đoán NullPointerException và ngưỡng 100 ms không có đủ căn cứ. | Đạt (*) · Khi không có loại phù hợp sẽ ném ParseException. Ví dụ Bird chỉ hợp lệ nếu tập giả lập không chứa tên đó. |
| 19 | `VetController.showVetList` · 46–54 | Đạt · Có page=0 và chuyển hướng. Thiếu tổng số trang để kết luận về page=100. | Đạt · page=0 dẫn đến chuyển hướng với tham số trang 1. | Đạt · Trang 0 thuộc nhánh chuyển hướng. Dự đoán cho trang 100 cần biết tổng số trang. |
| 20 | `VetController.findPaginated` · 65–70 | Chưa đạt · Có nêu page nhỏ hơn 1 nhưng không nhận ra page được chặn dưới bằng 1. | Đạt (*) · Trang -1 hoặc 0 bị chặn thành 1. Khi safePage bằng 1, chỉ số của PageRequest là 0. | Đạt · Trang -1, 0 và 1 đều cho safePage bằng 1. Có thêm tình huống giả lập lời gọi repository. |
