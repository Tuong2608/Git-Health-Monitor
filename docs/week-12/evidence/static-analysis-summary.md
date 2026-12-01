# Tổng hợp kết quả phân tích tĩnh, kiểm tra thư viện và quét secret — Tuần 12 (`Mục 8`)

- **Ngày đo & rà soát:** `01/12/2026` (trên nhánh `codex/tuong-week12`, sau nền `main @ 2ff8f5d`).
- **Mục đích:** Tạo bộ minh chứng thô theo yêu cầu **Mục 8** (giữ nguyên cả các cảnh báo còn lại để giải trình, không che giấu kết quả quét).

---

## 1. Bảng tổng hợp kết quả từ các công cụ

| Công cụ / Phạm vi | Phiên bản | Lệnh chạy | Kết quả trước xử lý | Kết quả sau xử lý (hiện tại) | Tệp log thô kèm theo |
|---|---|---|---|---|---|
| **Python (`ruff`)**<br>`tools/experiments/`, `deploy/seed_staging.py` | `ruff 0.17.3` | `ruff check tools/experiments deploy/seed_staging.py` | `70` cảnh báo (`13` `F401`/`I001`, `33` còn lại fixable kiểu `UP012`/`UP017`/`FURB167`, `24` cảnh báo gợi ý khác) | Đã chạy `--select F401,I001 --fix` dọn `13` lỗi import/sắp xếp import; còn **`57` cảnh báo gợi ý/phong cách** (giữ nguyên trong log thô); **`38/38` Python unittest PASS** | [ruff-report.txt](ruff-report.txt) |
| **Frontend Lint & TypeCheck**<br>`frontend/` | ESLint (`npm run lint`) + TypeScript `tsc -b` | `npm run lint` và `npm run build` | `0` lỗi lint, `0` lỗi TypeScript | **`0` lỗi, `0` cảnh báo** (thoát mã `0`) | [eslint-report.txt](eslint-report.txt) |
| **Frontend Dependency Audit**<br>`frontend/` | `npm audit` | `npm audit --audit-level=high` & `npm audit` | **`10` lỗ hổng (`9` moderate, `1` critical)**: `cross-spawn 7.0.0 - 7.0.6` (`GHSA-ghv9-86vm-4v8m`, Critical) và `minimatch 7.0.0 - 11.0.0` (`GHSA-g3hv-75wg-m249`, Moderate) | Đã chạy `npm audit fix` (không `--force`, chỉ cập nhật `frontend/package-lock.json`); kết quả sau vá: **`found 0 vulnerabilities`** (mã thoát `0`) | [npm-audit-report.txt](npm-audit-report.txt) |
| **Quét Secret toàn lịch sử Git**<br>Toàn repository | `gitleaks 8.30.1` (và `v8.24.2` trên CI) | `gitleaks git --no-banner --redact --verbose` | `0` secret rò rỉ | **`51` commit / `5.86 MB` đã quét — `no leaks found` (mã thoát `0`)** | [gitleaks-report.txt](gitleaks-report.txt) |

---

## 2. Giải thích các cảnh báo còn lại trong `ruff-report.txt` (`57` mục)

Thay vì xóa bỏ toàn bộ cảnh báo bằng `--unsafe-fixes` hoặc cấu hình bỏ qua hàng loạt, nhóm giữ nguyên log gốc và giải thích các nhóm chính còn lại:
1. **`UP012` (`17` mục — `unnecessary-encode-utf8`), `UP017` (`10` mục — `datetime-timezone-utc`), `FURB167` (`6` mục — `regex-flag-alias`):** Cảnh báo hiện đại hóa cú pháp Python 3.11+ (ví dụ `.encode("utf-8")` -> `.encode()`, `timezone.utc` -> `UTC`, `re.I` -> `re.IGNORECASE`); không ảnh hưởng đúng sai thuật toán và giữ tính rõ nghĩa trên nhiều môi trường Python 3.12.
2. **`BLE001` (`4` mục) & `S110` (`3` mục) trong `deploy/seed_staging.py` và runner:** Chủ yếu nằm tại vòng lặp chờ `wait_health` (bắt `Exception` để thử lại HTTP tới khi container backend khởi động xong trong khoảng timeout 120s).
3. **`TRY004` (`4` mục):** Dùng `ValueError` thống nhất khi kiểm tra schema JSON đầu vào của các script đánh giá thực nghiệm (`audit_rq2_coverage.py`).
4. **Cảnh báo `F841` / `B023` / `FURB192` / `PLW1510` / `RUF046` / `RUF059` / `RUF007` (`13` mục còn lại):** Không làm sai logic thực nghiệm (`38/38` unit test Python đều đạt).

---

## 3. Tham chiếu CI gần nhất trên GitHub Actions

- Đợt chạy CI gần nhất trên `main` (`PR #16`, commit `2ff8f5d`): https://github.com/Tuong2608/Git-Health-Monitor/actions/runs/45787548956 (`5/5` job `experiments`, `backend`, `frontend`, `secret-scan`, `package` đều xanh).
- Đợt chạy CI kèm phần sửa `F401/I001` Python và `npm audit fix` trên `frontend/package-lock.json` sẽ được gắn trực tiếp ở **PR #17**.
