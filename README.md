# Lịch Việt

App lịch âm dương cho Windows, Android và iOS:

- Lịch tháng dương lịch kèm ngày âm, can chi, tiết khí, giờ hoàng đạo; đổi ngày âm ↔ dương.
- Ngày lễ Việt Nam (dương và âm lịch) có nhắc trước; nhắc mùng 1 và rằm, kèm văn khấn.
- Ngày quan trọng cá nhân (giỗ, sinh nhật, kỷ niệm) lặp theo âm hoặc dương lịch, nhắc trước.
- Nhắc nhở, việc cần làm: giờ nhắc, lặp lại, mức quan trọng, ghim, kéo thả, tìm kiếm, phân trang.
- Widget Windows (gắn nền desktop) và Android: ngày dương / âm, việc sắp tới, thời tiết theo vị trí
  (Open-Meteo) có hiệu ứng mưa / tuyết.
- Dữ liệu lưu trên máy, không cần mạng. Sao lưu / khôi phục; đồng bộ qua tài khoản (Firebase, tùy chọn).

Đổi lịch dùng thuật toán thiên văn của Hồ Ngọc Đức (múi giờ UTC+7).

## Phát triển

```
npm install
npm run dev        # chạy giao diện trong trình duyệt (http://localhost:5178)
npm test           # kiểm tra đổi âm lịch, nhắc, đồng bộ, thời tiết
npm run app        # chạy bản Windows (Electron)
npm run cap:sync   # chép bản web sang android/ và ios/
python scripts/make_icons.py     # tạo lại icon
python scripts/weather_tiles.py  # tạo lại ảnh hạt mưa / tuyết cho widget Android
```

## Cấu trúc

- `src/lunar.ts` – đổi lịch âm dương, can chi, tiết khí, giờ hoàng đạo
- `src/holidays.ts` – danh sách ngày lễ
- `src/reminders.ts` – tính ngày sự kiện và các lần nhắc
- `src/platform.ts` – lưu dữ liệu và thông báo theo nền tảng
- `src/sync.ts`, `src/sync-engine.ts` – đồng bộ tài khoản (Firebase chỉ nạp khi cần)
- `src/weather.ts` – mã thời tiết, cấp mưa, số hạt và thời gian rơi dùng chung cho widget
- `src/main.ts`, `src/style.css` – giao diện app
- `src/widget.ts`, `src/widget.css` – widget Windows
- `electron/` – bản Windows (khay hệ thống, chạy cùng Windows, widget gắn desktop, thời tiết)
- `android/`, `ios/` – dự án Capacitor; widget Android trong `android/app/src/main/java/.../LichWidget.java`, `Weather.java`

## Build

GitHub Actions (`.github/workflows/build.yml`) build bộ cài Windows (.exe), APK Android và IPA iOS chưa ký, rồi tạo Release.
APK được ký bằng keystore trong Secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`.
