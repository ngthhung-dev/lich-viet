# Lịch Âm Dương

App lịch âm dương cho Windows, Android và iOS:

- Lịch tháng dương lịch kèm ngày âm, can chi, tiết khí, giờ hoàng đạo; đổi ngày âm ↔ dương.
- Ngày lễ Việt Nam (dương và âm lịch) có nhắc trước; nhắc mùng 1 và rằm.
- Ngày quan trọng cá nhân (giỗ, sinh nhật, kỷ niệm) lặp theo âm hoặc dương lịch, nhắc trước 0/1/3/7 ngày.
- Ghi chú, việc cần làm, có giờ nhắc, ghim, tìm kiếm.
- Dữ liệu lưu trên máy, không cần mạng. Có sao lưu / khôi phục.

Đổi lịch dùng thuật toán thiên văn của Hồ Ngọc Đức (múi giờ UTC+7).

## Phát triển

```
npm install
npm run dev        # chạy giao diện trong trình duyệt (http://localhost:5178)
npm test           # kiểm tra đổi âm lịch
npm run app        # chạy bản Windows (Electron)
npm run cap:sync   # chép bản web sang android/ và ios/
python scripts/make_icons.py   # tạo lại icon
```

## Cấu trúc

- `src/lunar.ts` – đổi lịch âm dương, can chi, tiết khí, giờ hoàng đạo
- `src/holidays.ts` – danh sách ngày lễ
- `src/reminders.ts` – tính ngày sự kiện và các lần nhắc
- `src/platform.ts` – lưu dữ liệu và thông báo theo nền tảng
- `src/main.ts`, `src/style.css` – giao diện
- `electron/` – bản Windows (khay hệ thống, chạy cùng Windows, thông báo)
- `android/`, `ios/` – dự án Capacitor

## Build

GitHub Actions (`.github/workflows/build.yml`) build bộ cài Windows (.exe), APK Android và IPA iOS chưa ký, rồi tạo Release.
APK được ký bằng keystore trong Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
