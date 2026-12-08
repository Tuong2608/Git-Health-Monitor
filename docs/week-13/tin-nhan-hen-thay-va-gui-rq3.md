# Mẫu tin nhắn cho Tuần 13 (Hẹn thầy Dũng, gửi Toản và mời khảo sát RQ3)

---

## 1. Tin nhắn xin lịch gặp thầy Hoàng Văn Dũng (demo thử & nhờ duyệt Mục 1, 2, 4 trước `12/12`)

```text
Em chào thầy ạ, em là Trần Văn Tưởng (nhóm đề tài 265 - Git Health Monitor cùng bạn Trần Quang Toản).

Hiện nhóm em đã hoàn thiện phần hệ thống, triển khai xong môi trường staging HTTPS chạy thật trên Azure (https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com), chuẩn bị bộ slide tóm tắt và ghép xong khung báo cáo Word theo mẫu Khoa (đang chờ điền nốt số liệu khảo sát người dùng RQ3).

Tuần này nhóm em xin phép hẹn thầy một buổi (tầm 20-30 phút, theo khung giờ thầy thuận tiện trong khoảng Thứ 4 đến Thứ 6 tuần này, trực tiếp hoặc online đều được ạ) để báo cáo tiến độ, demo thử hệ thống và xin ý kiến thầy góp ý cho khung báo cáo. Đồng thời nhóm em cũng xin nhờ thầy xem và xác nhận giúp Mục 1, Mục 2 và Mục 4 (sau khi nhóm bổ sung số liệu đo phần AI Review) trên cổng Khoa trước hạn 12/12 ạ.

Em cảm ơn thầy nhiều ạ!
```

---

## 2. Tin nhắn mời bạn bè làm khảo sát RQ3 (`8–10` người, mất khoảng `10–15` phút)

*(Điền link Google Form thật của nhóm vào `<LINK_GOOGLE_FORM>` trước khi gửi)*

```text
Ê bạn ơi rảnh tầm 10-15 phút giúp nhóm mình test thử web đồ án Tiểu luận chuyên ngành (Git Health Monitor) với nha!

- Link web staging: https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com
- Link form điền kết quả & đánh giá SUS: <LINK_GOOGLE_FORM>

Cách làm rất gọn: bạn mở web trên máy tính, làm lần lượt 7 tác vụ ngắn ghi sẵn trong Form (đăng ký thử 1 repo nhỏ spring-guides/gs-rest-service rồi xem điểm nóng, chi tiết file, biểu đồ xu hướng, cảnh báo và AI review trên spring-projects/spring-petclinic đã có sẵn). Làm tới đâu bạn bấm giờ ước lượng số giây và đánh dấu Đạt/Không đạt vào Form, cuối cùng tick 10 câu đánh giá mức độ dễ dùng (SUS) và góp ý chỗ nào thấy rối là xong!

Kết quả khảo sát chỉ dùng ẩn danh trong báo cáo học thuật của nhóm. Cảm ơn bạn nhiều nha!
```

---

## 3. Tin nhắn ngắn nhắc Toản nạp Mistral key lên Azure VM cho Mục 4

```text
Toản ơi tối nay mình gửi bạn API key Mistral (codestral-latest) qua tin nhắn riêng nhé. Bạn SSH vào VM nạp 2 dòng này vào .env rồi restart backend giúp mình:
APP_AI_REVIEW_PROVIDER_ENABLED=true
APP_AI_REVIEW_PROVIDER_API_KEY=<key mình gửi>
Lệnh restart: sudo docker compose -f compose.yaml -f compose.staging.yaml up -d backend

Mình vừa chạy thử bản --preview-only lên staging rồi: 8/8 ca Preview 200 OK (trung vị 267,27 ms) và 403 CONSENT_REQUIRED đạt; hiện badHash đang trả 503 AI_PROVIDER_UNAVAILABLE do chưa bật key. Xong lúc nào bạn báo mình để chạy luôn measure_ai_review_metrics.py lấy ai-review-metrics.json cập nhật Mục 4 trước hạn 12/12 nha!
```
