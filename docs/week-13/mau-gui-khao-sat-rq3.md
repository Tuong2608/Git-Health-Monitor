# Mẫu gửi khảo sát RQ3 và hướng dẫn bật Mistral trên Azure VM (Tuần 13)

---

## 1. Tin nhắn mời bạn bè làm khảo sát RQ3 (`8–10` người, mất khoảng `10–15` phút)

*(Điền link Google Form thật của nhóm vào `<LINK_GOOGLE_FORM>` trước khi gửi)*

```text
Ê bạn ơi rảnh tầm 10-15 phút giúp nhóm mình test thử web đồ án Tiểu luận chuyên ngành (Git Health Monitor) với nha!

- Link web staging: https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com
- Link form điền kết quả & đánh giá SUS: <LINK_GOOGLE_FORM>

Cách làm rất gọn: bạn mở web trên máy tính, làm lần lượt 7 tác vụ ngắn ghi sẵn trong Form (đăng ký thử 1 repo nhỏ spring-guides/gs-rest-service rồi xem điểm nóng, chi tiết file, biểu đồ xu hướng, cảnh báo và AI review trên spring-projects/spring-petclinic đã có sẵn). Làm tới đâu bạn bấm giờ ước lượng số giây và đánh dấu Đạt/Không đạt vào Form, cuối cùng tick 10 câu đánh giá mức độ dễ dùng (SUS) và góp ý chỗ nào thấy rối là xong!

Kết quả khảo sát chỉ dùng ẩn danh trong báo cáo học thuật của nhóm. Cảm ơn bạn nhiều nha!
```

---

## 2. Hướng dẫn gửi Toản nạp Mistral key lên Azure VM cho Mục 4

```text
Toản ơi tối nay mình gửi bạn API key Mistral (codestral-latest) qua tin nhắn riêng nhé. Bạn SSH vào VM nạp 2 dòng này vào .env rồi restart backend giúp mình:
APP_AI_REVIEW_PROVIDER_ENABLED=true
APP_AI_REVIEW_PROVIDER_API_KEY=<key mình gửi>
Lệnh restart: sudo docker compose -f compose.yaml -f compose.staging.yaml up -d backend

Mình vừa chạy thử bản --preview-only lên staging rồi: 8/8 ca Preview 200 OK (trung vị 267,27 ms) và 403 CONSENT_REQUIRED đạt; hiện badHash đang trả 503 AI_PROVIDER_UNAVAILABLE do chưa bật key. Xong lúc nào bạn báo mình để chạy luôn measure_ai_review_metrics.py lấy ai-review-metrics.json cập nhật Mục 4 trước hạn 12/12 nha!
```
