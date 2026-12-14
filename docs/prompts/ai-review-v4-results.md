# So sánh checklist V3 và nhận xét V4 ngày 14/12/2026

Đo trên 20 hàm trong 7 file Java của [Spring Petclinic](https://github.com/spring-projects/spring-petclinic/tree/6b2ad3e46f086bcafdb102314a605e837f582e1e). Hai backend nhận cùng mã và chỉ số ở snapshot 1. Đã so khớp hash nội dung JSON trên 20 cặp. Mistral `codestral-latest`, nhiệt độ 0, tối đa 2.048 token đầu ra. [Phương pháp và công cụ](ai-review-v4.md).

**Tiêu chí tối thiểu cho từng hàm** là có ít nhất một ca thử với đầu vào hoặc trạng thái cụ thể và hành vi có thể quan sát, phù hợp với mã được gửi. Chấm thủ công trên nội dung checklist V3 và đề xuất còn lại của V4. Không yêu cầu V3 có trường JSON riêng cho ca thử. Không đánh giá độ đúng của từng câu trong toàn bộ phản hồi bằng tiêu chí này.

| Chỉ tiêu | V3 | V4 |
|---|---:|---:|
| Lượt đầu trả HTTP 200 | 13/20 | 12/20 |
| Lượt đầu trả 502 PROVIDER_FAILED | 7/20 | 8/20 |
| Lượt đầu có ít nhất một mục hiển thị | 13/20 | 11/20 |
| Đạt ở 6 hàm mà cả hai cùng trả 200 lần đầu | 2/6 | 5/6 |
| Đạt ở 14 cặp sau đo bổ sung | 3/14 | 10/14 |
| Trung vị xử lý trên 14 cặp | 2,59 s | 3,56 s |
| Trung vị tổng token trên 14 cặp | 2.123,5 | 2.395,5 |

Sau 40 lượt đầu, đo bổ sung đúng một lần cho phía thiếu trên 13 hàm chỉ có một bên thành công. Có thêm 8 cặp. Không thay thế kết quả đã có. Toàn bộ thử nghiệm gồm 53 yêu cầu review. Lỗi PROVIDER_FAILED không cho biết cụ thể nguyên nhân. Thứ tự chạy theo lô và giãn cách thay đổi giữa các lượt nên tỷ lệ lỗi chưa chứng minh phiên bản nào ổn định hơn.

V4 hiển thị tổng cộng 33 nhận xét kèm 56 ca thử sau lọc, loại 13 nhận xét. Đã đối chiếu độc lập cả 33 trích dẫn với đúng dòng tại commit. 3 phản hồi HTTP 200 của V4 không còn mục nào sau lọc. Ngoài ca sai về ngày khám ở mẫu 11, mẫu 18 có đề xuất ngưỡng 100 ms thiếu cơ sở. Tính đúng đắn của ca thử vẫn cần con người kiểm tra. Chưa thực thi các ca AI đề xuất.

## Phiếu chấm

Dấu (*) chỉ phản hồi có được từ lượt bổ sung. Lỗi 502 được thống kê riêng. Mẫu thiếu phản hồi từ một hoặc cả hai bên được loại khỏi so sánh theo cặp.

| STT | Hàm và dòng | V3 | V4 |
|---:|---|---|---|
| 1 | `PetValidator.validate` · 39–59 | Chưa đạt · Nêu tên trống, tên dài, thiếu loại và ngày sinh nhưng chưa chỉ ra lỗi mong đợi. | Đạt · Tên trắng, thiếu loại khi tạo mới và thiếu ngày sinh đều có lỗi dự kiến. Ca tên quá dài cần đối chiếu thêm nhánh kế tiếp. |
| 2 | `PetController.findPet` · 76–87 | Chưa đạt · Bàn về số hàm và HHI, bỏ qua nhánh petId rỗng. | Chưa đạt · Kết quả khi petId không hợp lệ còn mơ hồ. Hành vi phụ thuộc Owner.getPet. |
| 3 | `PetController.processCreationForm` · 108–137 | Chưa đạt · Yêu cầu rà lỗi và thông báo chung, chưa có đầu vào. | Đạt (*) · Đề xuất thử ngày sinh tương lai bị từ chối và lỗi không phải trùng tên được ném lại. |
| 4 | `PetController.processUpdateForm` · 145–179 | Chưa đạt · Chỉ nêu chia file và kiểm tra logic. | Chưa đạt (*) · Ba nhận xét bị lọc, chưa có ca thử hiển thị. |
| 5 | `PetController.updatePetDetails` · 186–200 | Lỗi 502 | Đạt · Có ca ID null gây ngoại lệ và nhánh không tìm thấy thú cưng. |
| 6 | `Owner.addPet` · 100–113 | Chưa đạt (*) · Nhắc thú cưng rỗng và trùng, chưa chỉ ra việc hàm dừng mà không thêm. | Chưa đạt · Cả ba nhận xét bị lọc. Không có ca thử hiển thị. |
| 7 | `Owner.getPet` · 129–139 | Đạt · Nêu rõ không tìm thấy thú cưng thì trả null. | Đạt (*) · Danh sách rỗng trả null, thú cưng mới được bỏ qua khi tìm theo ID. |
| 8 | `Owner.getPet` · 147–157 | Chưa đạt · Bàn về số hàm, HHI và CCN dù đoạn mã có logic lọc tên. | Đạt · Nêu ví dụ tìm tên không phân biệt hoa thường và điều kiện bỏ qua bản ghi mới. |
| 9 | `Owner.addVisit` · 176–186 | Lỗi 502 | Đạt · Ba tình huống thiếu ID, thiếu visit và ID không tồn tại đều gắn với các lệnh kiểm tra. |
| 10 | `VisitController.loadPetWithVisit` · 64–81 | Lỗi 502 | Lỗi 502 |
| 11 | `VisitController.processNewVisitForm` · 98–112 | Chưa đạt (*) · Yêu cầu xem xét lỗi nói chung, không nêu ca cụ thể. | Đạt · Ngày hôm qua bị từ chối. Dự đoán hôm nay hợp lệ lại sai vì điều kiện phủ định isAfter. |
| 12 | `OwnerController.findOwner` · 65–70 | Đạt · Nêu ngoại lệ nếu không có ownerId trong dữ liệu. Riêng ownerId bằng null lại tạo Owner mới. | Đạt · ownerId bằng null thì tạo Owner mới, ID tồn tại trả về bản ghi. |
| 13 | `OwnerController.processCreationForm` · 78–87 | Chưa đạt · Đề nghị kiểm tra lỗi và thông báo nhưng chưa chỉ ra tình huống cùng kết quả. | Chưa đạt (*) · Hai nhận xét bị lọc, chưa có ca thử hiển thị. |
| 14 | `OwnerController.processFindForm` · 95–130 | Đạt · Có cặp trang không hợp lệ và chuyển hướng, dù chưa nêu đích. | Lỗi 502 |
| 15 | `OwnerController.findPaginatedForOwnersLastName` · 141–146 | Chưa đạt (*) · Đề nghị kiểm tra biên nhưng thiếu đầu vào và hành vi dự kiến. | Đạt · Kiểm tra trang -1, 0, 1 và chỉ số trang bắt đầu từ 0. |
| 16 | `OwnerController.processUpdateOwnerForm` · 154–171 | Chưa đạt · Nhắc ID trên URL và biểu mẫu, chưa nêu kết quả khi hai ID lệch nhau. | Đạt · Hai ID khác nhau dẫn tới lỗi và chuyển hướng. Nhánh hasErrors trả về view, cần phân biệt với redirect. |
| 17 | `PetTypeFormatter.print` · 46–49 | Chưa đạt · Có nhắc null, thiếu kết quả mong đợi. | Đạt (*) · Tên rỗng theo nghĩa null thì trả chuỗi ký hiệu chứa chữ null giữa hai dấu ngoặc nhọn. |
| 18 | `PetTypeFormatter.parse` · 52–60 | Lỗi 502 | Đạt · Tên loại không tồn tại dẫn tới ParseException. Dự đoán NullPointerException và ngưỡng 100 ms không có đủ căn cứ. |
| 19 | `VetController.showVetList` · 46–54 | Đạt · Có page=0 và chuyển hướng. Thiếu tổng số trang để kết luận về page=100. | Đạt · page=0 dẫn đến chuyển hướng với tham số trang 1. |
| 20 | `VetController.findPaginated` · 65–70 | Chưa đạt · Có nêu page nhỏ hơn 1 nhưng không nhận ra page được chặn dưới bằng 1. | Lỗi 502 |

Đây là một bộ mẫu nhỏ, chọn trước trên một dự án, không chấm mù. Kết quả cho thấy tiến bộ về gợi ý có thể kiểm chứng trong bộ mẫu này, chưa chứng minh mô hình tìm lỗi chính xác hơn trong dự án khác.
