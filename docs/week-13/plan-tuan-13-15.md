# Kế hoạch nước rút Tuần 13–15 & Bảo vệ (`08/12/2026 – 18/01/2027`)

*Chốt lịch chi tiết cho cả hai thành viên (Trần Văn Tưởng `23110170` & Trần Quang Toản `23110158`), bám sát hạn gia hạn trên cổng Khoa (`projects-fit.hcmute.edu.vn`, Topic `265`).*

## 1. Các mốc hạn cứng không gia hạn

| Mốc thời gian | Hạng mục | Ghi chú bắt buộc |
|---|---|---|
| `09/12/2026 06:47` | Báo cáo tuần 13 | Tùy chọn (không bắt buộc) |
| **`12/12/2026 16:44–16:49`** | **Mục 1 (Mục tiêu), Mục 2 (Phạm vi), Mục 4 (Cam kết & Metric)** | **Bắt buộc GVHD xác nhận** — chốt đo AI Review & nhắn thầy duyệt trước `12/12` |
| `16/12/2026 06:47` | Báo cáo tuần 14 | Bắt buộc |
| `23/12/2026 06:47` | Báo cáo tuần 15 | Bắt buộc |
| **`31/12/2026 09:54`** | **Mục 14 — File PDF Báo cáo cuối cùng** | **Bắt buộc GVHD xác nhận** — gửi thầy chậm nhất `27–28/12` |
| **`31/12/2026 16:48–22:36`** | **Mục 3 và Mục 5–13** | **Mục 13** (ghi `"Không có"`) cũng cần GVHD xác nhận |
| `03/01 – 10/01/2027` | Test chống đạo văn online (cá nhân) | Tự đăng ký khung giờ trước ít nhất `24h`, mở camera + share toàn màn hình |
| **`04/01/2027 08:26`** | **Báo cáo phản biện** | GVPB: thầy **Nguyễn Trần Thi Văn** |
| **`18/01/2027 08:26`** | **Báo cáo hội đồng** | Hội đồng bảo vệ cuối kỳ |

---

## 2. Tuần 13 (`08/12 – 15/12`): Chốt Mục 1, 2, 4 + Demo thử GVHD + Khảo sát RQ3

### Phần của Tưởng (`23110170`)
1. **`08/12`:** Chạy đo nền `ai-review-preview` & guard `403` trên staging HTTPS; dựng Slide báo cáo thử 18 trang (`.pptx`); gửi API key Mistral (`codestral-latest`) cho Toản nạp lên Azure VM; nhắn thầy Dũng xin lịch báo cáo & demo thử (`09/12–11/12`).
2. **`09/12`:** Sau khi Toản bật Mistral provider trên VM, chạy đo đầy đủ `ai-review-metrics.json`, cập nhật số liệu AI Review thật vào **Mục 4**, rà **Mục 1, 2** và điền `"Không có"` cho **Mục 13**.
3. **`09/12 – 10/12`:** Tạo Google Form tiếng Việt `RQ3` theo `docs/week-11/rq3-google-form-setup-and-csv-guide.md`.
4. **`10/12 – 13/12`:** Mời `4–5` bạn bên Tưởng chạy `7` tác vụ trên staging HTTPS + điền Form `RQ3`.
5. **`14/12 – 15/12`:** Xuất CSV -> chạy `tools/experiments/evaluate_rq3_sus.py` tạo `rq3-results.json`; review/merge PR tuần 13, cập nhật Excel tiến độ và nộp `BC tuần 14` (trước `06:47 16/12`).

### Phần của Toản (`23110158`)
1. **`08/12 – 09/12`:** SSH vào Azure VM nạp `APP_AI_REVIEW_PROVIDER_ENABLED=true` và key Mistral vào `.env`, restart `backend`, kiểm tra trực tiếp luồng `T7` 3 bước live và chạy `measure_ai_review_metrics.py --samples 8` ra `docs/week-13/evidence/ai-review-metrics.json`.
2. **`09/12 – 13/12`:** Giữ sạch dữ liệu staging (`spring-petclinic` và `commons-csv` sẵn sàng, `gs-rest-service` để trống cho `T1`); mời `4–5` bạn bên Toản làm khảo sát `RQ3` (tổng nhóm `8–10` phiếu) và theo dõi tài nguyên VM.
3. **`13/12 – 15/12`:** Gom góp ý thật từ khảo sát `RQ3` (và nhận xét của thầy) -> thực hiện **1 PR cải tiến UI/UX nhỏ + ảnh Before/After** để chốt `STT 34` và `Mục 11`; ghi `ai-usage-toan-week13.md`.

### Làm chung
- **`09/12 – 11/12`:** Chạy nháp 1 lượt demo 5 phút rồi lên gặp thầy Dũng báo cáo & demo thử (mang Slide `.pptx` + `BaoCao_TLCN_GitHealthMonitor_Khung_Ghep.docx` + mở cổng Khoa xin thầy duyệt Mục 1, 2, 4).
- **`13/12 – 15/12`:** **Buổi 1 ôn code chéo (~1.5–2h)** — Tưởng giảng `gitanalyzer` + `LlmReviewService` cho Toản.

---

## 3. Tuần 14 (`16/12 – 22/12`): Hoàn thiện quyển Báo cáo Word + Nộp dần Mục 5–11

### Phần của Tưởng
1. **`16/12 – 18/12`:** Viết phần phân tích kết quả `RQ3` + cập nhật Chương 1, Chương 5 và Tài liệu tham khảo theo góp ý của thầy.
2. **`18/12 – 20/12`:** Gom bảng tổng hợp AI Usage Log toàn kỳ (`Mục 6`) và danh sách PR đầy đủ (`Mục 3`).
3. **`20/12 – 22/12`:** Dán nộp trước lên cổng Khoa **Mục 5, 8, 10, 11**; cập nhật Excel tuần 14 và nộp `BC tuần 15` (trước `06:47 23/12`).

### Phần của Toản
1. **`16/12 – 19/12`:** Điền đủ số liệu thật `rq3-results.json`, `ai-review-metrics.json` và ảnh Before/After mới vào file Word khung (xóa sạch `[CHỜ SỐ LIỆU KHẢO SÁT THỰC TẾ]`); chỉnh Chương 2, 3, 4 và Phụ lục theo góp ý thầy.
2. **`19/12 – 21/12`:** Chuẩn hóa định dạng toàn quyển Word (Times New Roman 13pt, bảng biểu, cập nhật Mục lục/Danh mục hình-bảng tự động).
3. **`21/12 – 22/12`:** Hỗ trợ dán nộp **Mục 7** và **Mục 9** lên cổng Khoa; ghi `ai-usage-toan-week14.md`.

### Làm chung
- **`19/12 – 21/12`:** **Buổi 2 ôn code chéo (~1.5–2h)** — Toản giảng DB 11 bảng, `MonitoringStore`/`AnalysisWorker`, `SnapshotPublisher`/`AlertService`, `ReviewContextBuilder` và `AnalysisDashboard.tsx` cho Tưởng.

---

## 4. Tuần 15 (`23/12 – 30/12`): Kiểm tra đạo văn + Xuất PDF cuối + Chốt 14/14 mục

- **Tưởng (`23/12 – 29/12`):** Rà chéo chính tả/số liệu toàn quyển Word khớp 100% file JSON -> chạy kiểm tra trùng lặp/đạo văn xuất biên bản cho **Mục 12** -> nộp dứt điểm **Mục 3, 6, 12** -> rà 14/14 mục và nhắc thầy duyệt **Mục 14 & Mục 13** trước `30/12`.
- **Toản (`24/12 – 30/12`):** Chỉnh các điểm rà soát/trùng lặp -> xuất file **PDF báo cáo cuối** (không vỡ bảng/rớt dòng), nộp **Mục 14** trước `27–28/12` để thầy kịp duyệt -> hoàn thiện Slide bảo vệ 18 trang bản cuối + quay clip demo 5 phút dự phòng -> kiểm tra lần cuối staging HTTPS & CI xanh.
- **Làm chung (`28/12 – 30/12`):** **Buổi 3 ôn phản biện** — tập 5 câu hỏi phản biện cốt lõi + chạy thử thuyết trình 15 phút bấm giờ.

---

## 5. Tháng 01/2027: Test chống đạo văn & Bảo vệ

- **Trước `02/01`:** Mỗi thành viên tự đăng ký slot test chống đạo văn online (`03/01 – 10/01`) trước ít nhất `24h`.
- **`04/01 (08:26)`:** Bảo vệ phản biện với thầy **Nguyễn Trần Thi Văn**, ghi nhận đầy đủ góp ý để chỉnh sửa bổ sung trước hội đồng.
- **`18/01 (08:26)`:** Bảo vệ chính thức trước Hội đồng.
