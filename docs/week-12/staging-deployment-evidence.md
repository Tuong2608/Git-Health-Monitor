# Minh chứng Triển khai Môi trường Staging Sống (`STT 27, 28` — Phục vụ `Mục 10` & `RQ3 Mục 11`)

- **Ngày triển khai & kiểm chứng:** `01/12/2026`
- **URL Staging công khai (HTTPS Let's Encrypt qua Caddy 2.9):** https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com
- **Hạ tầng VM:** Azure for Students (`rg-ghm-malaysiawest`, khu vực `malaysiawest`, máy chủ `vm-ghm-staging` cấu hình `Standard_B2ls_v2` `2 vCPU / 4 GiB RAM`, `Ubuntu 24.04 LTS`, đĩa `30 GiB Standard SSD`, cộng `2 GiB` swapfile).
- **Mở cổng mạng (NSG):** TCP `22` (SSH khóa `ed25519`), `80` (HTTP redirect), `443` (HTTPS TLS tự động qua `caddy:2.9-alpine`).

---

## 1. Kết quả kiểm chứng dịch vụ & API qua HTTPS thật

1. **`GET https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com/api/health`** → **`200 OK`** (`OK`).
2. **`GET https://ghm-staging-265-ute.malaysiawest.cloudapp.azure.com/api/analysis-capabilities`** (lưu tại [staging-capabilities.json](evidence/staging-capabilities.json)):
   - `workerEnabled`: `true`
   - `canAnalyze`: `true`
   - `writesEnabled`: `true`
   - `pipelineAvailable`: `true`
   - `maxObservationDays`: `365`
3. **Nạp dữ liệu mẫu chuẩn cho `RQ3` (`deploy/seed_staging.py` → [staging-seed-summary.json](evidence/staging-seed-summary.json)):**
   - `spring-projects/spring-petclinic` (`repositoryId=1`, `snapshotId=1`, `headSha=6b2ad3e46f086bcafdb102314a605e837f582e1e`, `50` tập tin Java, `26` tập tin thuộc quần thể Hotspot).
   - `apache/commons-csv` (`repositoryId=2`, `snapshotId=2`, `headSha=e4e283337c8284782d64918b34b922bef70fca08`, `56` tập tin Java, `46` tập tin thuộc quần thể Hotspot).
   - Chủ động để trống `spring-guides/gs-rest-service` để người tham gia khảo sát `RQ3` tự thực hiện ở **Tác vụ T1**.
4. **Kiểm thử giao diện web thật trên Chromium (1440×960):**
   - Tải trang qua HTTPS `0` lỗi console, `0` lỗi CORS/mixed-content.
   - Mở `spring-petclinic` → snapshot `#1` → `OwnerController.java` → bấm **Xem trước dữ liệu gửi (`T7 Preview`)** trả về chính xác `contextHash SHA-256` (`45ffa8d1edd178534507ba5a6346b89d1a19e36bfc6fe5f0e310ebea24f5ba94`).
   - Ảnh chụp toàn trang: [staging-live-https.png](evidence/staging-live-https.png).

---

## 2. Trạng thái AI Review & Cách nạp khóa Mistral (`codestral-latest`) trên VM

- Hiện máy chủ staging đang bật `APP_AI_REVIEW_ENABLED=true` và `APP_AI_REVIEW_PROVIDER_ENABLED=false` (vì chưa nạp API key thương mại vào `.env`): người dùng khảo sát thực hiện đầy đủ **Bước 1 & Bước 2 (`T7 Preview` + `contextHash SHA-256`)** mà không lộ hay tiêu tốn key.
- Khi nhóm nạp API key Mistral để chạy `T7` hoàn chỉnh hoặc đo `docs/week-12/evidence/ai-review-metrics.json` cho **Mục 4**, SSH vào VM cập nhật `.env`:

```bash
ssh -i ~/.ssh/ghm_staging_ed25519 azureuser@85.211.194.205
cd ~/Git-Health-Monitor
# Đặt APP_AI_REVIEW_PROVIDER_ENABLED=true và APP_AI_REVIEW_PROVIDER_API_KEY=<key> trong .env
sudo docker compose -f compose.yaml -f compose.staging.yaml up -d backend
```

> *(Ghi chú bảo mật: Mật khẩu PostgreSQL và mọi tệp khóa SSH/API key đều chỉ nằm cục bộ ngoài kho Git; không lưu vào commit.)*
