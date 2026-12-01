# Nội dung nộp web Khoa Tuần 12 (Hạn: 06:47 02/12/2026)

## NỘI DUNG BÁO CÁO

```text
1. Công việc tuần 12:
- Rà lại toàn bộ hạn nộp mới sau gia hạn trên trang đề tài (Mục 1, 2, 4 hạn 12/12; Mục 3, 5-14 hạn 31/12; test đạo văn 03/01-10/01 và phản biện 04/01/2027) và đối chiếu 14 mục theo hướng dẫn chấm của thầy Phụng. Lập bảng theo dõi còn thiếu ở docs/week-12/ke-hoach-14-muc-thang-12.md.
- Chạy kiểm tra tĩnh mã nguồn và quét bảo mật để làm minh chứng cho Mục 8:
  + Frontend (ESLint + tsc -b): 0 lỗi. Chạy npm audit phát hiện 1 lỗ hổng critical (cross-spawn) và 9 moderate (minimatch) mới xuất hiện nên đã chạy npm audit fix cập nhật frontend/package-lock.json, đưa xuống 0 lỗ hổng và build lại đạt.
  + Python (ruff 0.17.3 trên tools/experiments và deploy/seed_staging.py): dọn 13 lỗi import thừa/thứ tự import, giữ nguyên 57 cảnh báo phong cách còn lại trong log để giải trình; chạy lại test Python vẫn đạt 38/38 ca.
  + Gitleaks: quét 51 commit trong lịch sử Git không phát hiện secret bị lộ.
  + Lưu đầy đủ 4 file log thô trong docs/week-12/evidence/ và viết quy ước mã nguồn thực tế ở docs/coding-convention.md.
- Chuẩn bị sẵn danh mục 10 tài liệu tham khảo có đánh dấu [Tài liệu ngoại ngữ] cho Mục 12 và ghi rõ "Không có" cho Mục 13 ở docs/week-12/tai-lieu-tham-khao-va-muc-12-13.md.
- Việc chưa hoàn thành: nhóm vẫn chưa dựng VM staging chạy thật (Mục 10), chưa phát khảo sát 5-10 người dùng thật RQ3 (Mục 11), chưa bổ sung metric đo riêng phần AI cho Mục 4 và chưa ghép file PDF báo cáo cuối cùng theo mẫu Khoa. Các việc này sẽ làm trong tuần 12-14 để kịp hạn 12/12 và 31/12.
- Tiến độ chung: giữ nguyên 30 việc hoàn thành, 8 việc đang làm, 1 việc chưa bắt đầu (chi tiết cập nhật và tô vàng mục Tuần 12 trong BaoCaoTIenDo_TLCN_Tuan12.xlsx).

2. Chi tiết theo thành viên:
- Trần Văn Tưởng (23110170 - PR #17): rà soát lại hạn nộp 14 mục trên cổng Khoa, chạy ruff/ESLint/npm audit/gitleaks xuất log thô cho Mục 8, cập nhật lockfile frontend vá lỗ hổng cross-spawn, viết docs/coding-convention.md, lập danh mục tài liệu tham khảo có đánh dấu ngoại ngữ và cập nhật file tiến độ tuần 12.
- Trần Quang Toản (23110158): đang chuẩn bị phần dựng VM staging sống để lấy đường dẫn mở công khai và phục vụ thu phiếu khảo sát RQ3 trong đợt tới (chưa có commit mới trong PR tuần này).

3. Link kết quả:
- Github: https://github.com/Tuong2608/Git-Health-Monitor (nhánh main, cập nhật tới PR #17)
- Hồ sơ tuần 12 và log thô Mục 8: thư mục docs/week-12/ và docs/coding-convention.md trên repo.
- Đề cương: https://drive.google.com/drive/folders/1Nx1qMCjnKJr293tqZKtUZKhuFzJa9gZT?usp=sharing
```

## AI HỖ TRỢ

- PROMPT:
```text
Đọc lại hạn nộp 14 mục trên cổng Khoa và đối chiếu 2 email hướng dẫn để lên việc tuần 12; chạy ruff, ESLint, npm audit, gitleaks xuất log thô cho Mục 8, viết docs/coding-convention.md, chuẩn bị Mục 12-13, cập nhật file Excel tuần 12 và soạn báo cáo nộp tuần 12.
```

- AI TẠO RA:
```text
Bảng theo dõi 14 mục (docs/week-12/ke-hoach-14-muc-thang-12.md), bản dọn 13 lỗi import trong Python (giữ nguyên 57 cảnh báo còn lại), bản cập nhật package-lock.json sau khi chạy npm audit fix, 4 file log thô trong docs/week-12/evidence/, file docs/coding-convention.md, danh mục Mục 12-13, báo cáo tuần 12 và file BaoCaoTIenDo_TLCN_Tuan12.xlsx.
```

- SV ĐÃ SỬA:
```text
Tưởng: trực tiếp đăng nhập trang đề tài 265 trên trình duyệt để kiểm tra lại toàn bộ hạn mới 12/12 và 31/12; kiểm tra kết quả 38/38 test Python, 0 lỗ hổng npm audit sau khi vá cross-spawn và đọc lại các file log cùng nội dung báo cáo trước khi nộp. Phần dùng AI của Toản (nếu có) sẽ do Toản tự ghi riêng khi nộp PR kế tiếp.
```
