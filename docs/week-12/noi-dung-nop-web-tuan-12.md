# Nội dung nộp web Khoa Tuần 12 (Hạn: 06:47 02/12/2026)

## NỘI DUNG BÁO CÁO

```text
1. Công việc tuần 12:
- Vào lại trang đề tài xem hạn nộp mới sau khi được gia hạn: Mục 1, 2, 4 hạn 12/12; Mục 3 và 5-14 hạn 31/12; test đạo văn từ 03/01 đến 10/01; phản biện ngày 04/01/2027. Đối chiếu 14 mục với hướng dẫn chấm của thầy Phụng, rồi lập bảng theo dõi mục còn thiếu ở docs/week-12/ke-hoach-14-muc-thang-12.md.
- Chạy kiểm tra tĩnh và quét bảo mật để lấy minh chứng cho Mục 8:
  + Frontend: ESLint và tsc -b đều 0 lỗi. Chạy npm audit thì thấy mới có 1 lỗ hổng critical (cross-spawn) và 9 moderate (minimatch), nên chạy npm audit fix và cập nhật frontend/package-lock.json. Sau đó còn 0 lỗ hổng, build lại vẫn đạt.
  + Python: chạy ruff 0.17.3 trên tools/experiments và deploy/seed_staging.py. Sửa 13 lỗi import thừa và sai thứ tự, còn 57 cảnh báo về phong cách thì giữ lại trong log để giải trình.
  + Gitleaks: quét 51 commit trong lịch sử Git, không thấy secret nào bị lộ.
  + Lưu 4 file log thô ở docs/week-12/evidence/ và viết quy ước code đang dùng thực tế ở docs/coding-convention.md.
- Dựng xong môi trường staging HTTPS chạy thật trên Azure VM (Ubuntu 24.04, Docker Compose, Caddy Let's Encrypt) tại https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com cho Mục 10 và khảo sát RQ3:
  + Kiểm tra trực tiếp /api/health trả về 200 OK và /api/analysis-capabilities đều bật sẵn sàng.
  + Seed sẵn spring-projects/spring-petclinic và apache/commons-csv, để trống spring-guides/gs-rest-service cho tác vụ T1 của khảo sát. Mở giao diện bằng Chromium không có lỗi console hay CORS, chức năng T7 Preview trả đúng contextHash SHA-256. Lưu log và ảnh chụp ở docs/week-12/staging-deployment-evidence.md.
- Ghép bản nháp báo cáo Word theo mẫu của Khoa ở docs/week-12/BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx (đủ Chương 1 đến 5, phụ lục, 14 bảng và 4 ảnh giao diện; phần số liệu khảo sát RQ3 vẫn để chỗ trống chờ đo thật).
- Chuẩn bị sẵn nội dung dán cổng Khoa cho các mục còn lại: viết script đo metric riêng cho phần AI Review (tools/experiments/measure_ai_review_metrics.py kèm 5 test mock, nâng tổng test Python lên 43/43 ca) và ghi bộ đo Mục 4 ở docs/week-12/muc-04-bo-sung-metric-ai.md; lập bảng 24 nhóm API và đặc tả SRS/SDD cho Mục 7; tổng hợp 177 test case, độ phủ JaCoCo 89,07% và 5 defect cho Mục 9; soạn danh mục 10 tài liệu tham khảo có đánh dấu [Tài liệu ngoại ngữ] cho Mục 12 và ghi "Không có" cho Mục 13.
- Chưa làm xong: chưa nạp API key Mistral lên server staging để chạy đo số liệu thật cho phần AI Review (Mục 4, hạn 12/12), chưa phát khảo sát cho 5-10 người dùng thật của RQ3 (Mục 11), chưa chạy kiểm tra trùng lặp và xuất file PDF báo cáo cuối cùng (Mục 12 và 14, hạn 31/12). Mấy việc này làm tiếp trong tuần 13-14.
- Tiến độ chung: 32 việc hoàn thành, 6 việc đang làm, 1 việc chưa bắt đầu (đã đóng STT 27 và STT 28 sau khi dựng và kiểm thử xong staging HTTPS). Chi tiết nằm ở các dòng tô vàng Tuần 12 trong BaoCaoTIenDo_TLCN_Tuan12.xlsx.

2. Chi tiết theo thành viên:
- Trần Văn Tưởng (23110170 - PR #17, PR #19): xem lại hạn nộp 14 mục trên cổng Khoa; chạy ruff, ESLint, npm audit, gitleaks và lưu log thô cho Mục 8; cập nhật lockfile frontend để vá lỗ hổng cross-spawn; viết docs/coding-convention.md; lập danh mục tài liệu tham khảo có đánh dấu ngoại ngữ cho Mục 12-13; kiểm tra và ghép PR #18 vào main; cập nhật file tiến độ và báo cáo tuần 12.
- Trần Quang Toản (23110158 - PR #18): dựng VM staging HTTPS trên Azure (Caddy + Let's Encrypt), seed dữ liệu mẫu spring-petclinic và apache/commons-csv cùng ảnh chụp minh chứng cho Mục 10; ghép bản nháp Word báo cáo theo mẫu Khoa; viết script measure_ai_review_metrics.py cùng 5 ca test cho Mục 4; chuẩn bị nội dung nộp web Mục 7 và Mục 9.

3. Link kết quả:
- Github: https://github.com/Tuong2608/Git-Health-Monitor (nhánh main, cập nhật tới PR #19)
- Staging HTTPS đang chạy: https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com
- Hồ sơ tuần 12, khung Word báo cáo và minh chứng Mục 4, 7, 8, 9, 10, 12, 13: thư mục docs/week-12/ và file docs/coding-convention.md trên repo.
- Đề cương: https://drive.google.com/drive/folders/1Nx1qMCjnKJr293tqZKtUZKhuFzJa9gZT?usp=sharing
```

## AI HỖ TRỢ

- PROMPT:
```text
Đọc lại hạn nộp 14 mục trên cổng Khoa và đối chiếu với 2 email hướng dẫn để lên việc tuần 12. Chạy ruff, ESLint, npm audit, gitleaks để xuất log thô cho Mục 8, viết docs/coding-convention.md và chuẩn bị Mục 12-13. Sau khi Toản đẩy nhánh feat/toan-week-12, hỗ trợ kiểm tra diff, mở và ghép PR #18, cập nhật file Excel tiến độ và soạn lại nội dung báo cáo tuần 12.
```

- AI TẠO RA:
```text
Bảng theo dõi 14 mục (docs/week-12/ke-hoach-14-muc-thang-12.md), bản sửa 13 lỗi import trong Python (giữ lại 57 cảnh báo còn lại), bản package-lock.json sau khi chạy npm audit fix, 4 file log thô trong docs/week-12/evidence/, file docs/coding-convention.md, danh mục Mục 12-13, bản cập nhật nội dung báo cáo tuần 12 và file BaoCaoTIenDo_TLCN_Tuan12.xlsx.
```

- SV ĐÃ SỬA:
```text
Tưởng: tự đăng nhập trang đề tài 265 trên trình duyệt để đối chiếu hạn mới 12/12 và 31/12; cho phép chạy npm audit fix khi thấy lỗ hổng critical cross-spawn; kiểm tra phản hồi 200 OK trên link staging HTTPS của Toản, xác nhận CI xanh đủ 5 job và 43/43 test Python đạt trước khi ghép PR #18; đọc lại các file log và chỉnh lại lời văn báo cáo cho ngắn gọn trước khi nộp. Nhật ký dùng AI của Toản cho PR #18 được Toản tự ghi riêng tại docs/week-12/ai-usage-toan-week12.md.
```
