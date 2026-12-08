# Nội dung nộp web Khoa Tuần 13 (Hạn: 06:47 09/12/2026 - tuần tùy chọn)

## NỘI DUNG BÁO CÁO

```text
1. Công việc tuần 13:
- Kiểm tra lại trạng thái server staging HTTPS tại https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com (/api/health trả 200 OK, /api/analysis-capabilities sẵn sàng đầy đủ) và chạy đo nền trực tiếp cho phần AI Review (tools/experiments/measure_ai_review_metrics.py --preview-only) trên 8 tập tin Hotspot đầu bảng của spring-petclinic:
  + Bước Preview (POST /ai-review-preview): 8/8 ca thành công (200 OK), trung vị 267,27 ms, nhỏ nhất 224,81 ms, lần đầu mở kết nối HTTPS 1.028,27 ms.
  + Chốt chặn bảo mật consent=false: trả đúng 403 CONSENT_REQUIRED (243,48 ms). Khi chưa bật khóa LLM trên VM, endpoint trả 503 AI_PROVIDER_UNAVAILABLE đúng như thiết kế.
  + Lưu log đo thực tế ở docs/week-13/evidence/ai-review-preview-staging-baseline.json và chuẩn bị sẵn mẫu cập nhật Mục 4 ở docs/week-13/muc-04-cap-nhat-nop-web.md để điền nốt số liệu gọi Mistral thật ngay khi nạp key lên VM.
- Dựng xong bộ Slide thuyết trình báo cáo thử 18 trang (Slide_BaoCao_TLCN_GitHealthMonitor_Tuan13.pptx) từ dàn ý tuần 11, đã cập nhật số lượng kiểm thử lên 177 ca, gắn ảnh giao diện Before/After thật, ảnh staging HTTPS, biểu đồ thực nghiệm và ghi chú thuyết trình chia đều 9 trang cho mỗi thành viên.
- Lập kế hoạch chia việc chi tiết cho giai đoạn nước rút tuần 13-15 và lịch tháng 01/2027 tại docs/week-13/plan-tuan-13-15.md (chốt Mục 1, 2, 4 trước 12/12; thu phiếu RQ3 và cải tiến UI cho Mục 11; hoàn thiện Word/PDF và check trùng lặp cho Mục 12, 14 trước 31/12; 3 buổi ôn code chéo trước kỳ test đạo văn 03/01-10/01 và phản biện 04/01/2027). Chuẩn bị mẫu tin nhắn hẹn lịch demo thử với GVHD và mẫu mời khảo sát RQ3 tại docs/week-13/tin-nhan-hen-thay-va-gui-rq3.md.
- Chưa hoàn thành trong tuần này: chưa nạp xong API key Mistral lên Azure VM để chạy xuất file ai-review-metrics.json cho Mục 4 (nhóm chạy ngay trong ngày 08-09/12 để kịp nhờ GVHD xác nhận Mục 1, 2, 4 trước 12/12), chưa thu đủ 5-10 phiếu khảo sát người dùng thật RQ3 (Mục 11), chưa hoàn tất bản Word/PDF cuối và kiểm tra trùng lặp (Mục 12, 14).
- Tiến độ chung: giữ nguyên 32 việc hoàn thành, 6 việc đang làm, 1 việc chưa bắt đầu (giữ mốc trên file BaoCaoTIenDo_TLCN_Tuan13.xlsx, sẽ đóng tiếp STT 33 và STT 34 sau khi thu đủ phiếu RQ3 và làm PR cải tiến UI).

2. Chi tiết theo thành viên:
- Trần Văn Tưởng (23110170 - PR #20): kiểm tra staging HTTPS và chạy đo nền AI Preview cùng chốt chặn 403 trên 8 file mẫu spring-petclinic; dựng bộ Slide 18 trang báo cáo thử với GVHD; lập kế hoạch chi tiết tuần 13-15 và chuẩn bị hồ sơ cập nhật Mục 4 cùng mẫu mời khảo sát RQ3; cập nhật báo cáo và file tiến độ tuần 13.
- Trần Quang Toản (23110158): tiếp tục duy trì server staging HTTPS trên Azure, phối hợp nạp API key Mistral lên VM để chạy đo đầy đủ ai-review-metrics.json cho Mục 4 và chuẩn bị cho buổi demo thử với GVHD cùng đợt thu khảo sát RQ3. Tuần này chưa có commit mới trên repo.

3. Link kết quả:
- Github: https://github.com/Tuong2608/Git-Health-Monitor (nhánh main, cập nhật tới PR #20)
- Staging HTTPS đang chạy: https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com
- Hồ sơ tuần 13 và log đo nền AI Preview: thư mục docs/week-13/ trên repo.
- Đề cương: https://drive.google.com/drive/folders/1Nx1qMCjnKJr293tqZKtUZKhuFzJa9gZT?usp=sharing
```

## AI HỖ TRỢ

- PROMPT:
```text
Kiểm tra trạng thái repo và staging HTTPS, chạy đo nền AI Preview cùng chốt chặn 403 trên staging, lập kế hoạch chia việc tuần 13-15, chuẩn bị mẫu cập nhật Mục 4 và tin nhắn hẹn GVHD/mời khảo sát RQ3, dựng bộ Slide 18 trang (.pptx) để báo cáo thử và soạn báo cáo tuần 13.
```

- AI TẠO RA:
```text
File log đo nền docs/week-13/evidence/ai-review-preview-staging-baseline.json, bộ tài liệu tuần 13 trong docs/week-13/ (plan-tuan-13-15.md, muc-04-cap-nhat-nop-web.md, tin-nhan-hen-thay-va-gui-rq3.md, noi-dung-nop-web-tuan-13.md, ai-usage-tuong-week13.md), file Slide 18 trang Slide_BaoCao_TLCN_GitHealthMonitor_Tuan13.pptx và file BaoCaoTIenDo_TLCN_Tuan13.xlsx.
```

- SV ĐÃ SỬA:
```text
Tưởng: kiểm tra trực tiếp kết quả đo nền 8/8 ca Preview 200 OK và 403 CONSENT_REQUIRED trên staging (ghi rõ chưa có số liệu Mistral live để giữ trung thực), rà soát kế hoạch chia việc gửi Toản xác nhận, kiểm tra từng trang Slide 18 trang và đọc lại báo cáo tuần 13 trước khi nộp. Tuần này chỉ khai phần sử dụng AI của Tưởng.
```
