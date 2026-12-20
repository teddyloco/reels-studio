---
name: walzer-sound
description: Viết nhạc nền và hiệu ứng âm thanh bằng vài dòng JavaScript với Walzer (MIT), render ra WAV bằng dòng lệnh rồi lồng vào video Reels Studio 9:16.
license: MIT
---

# Walzer Sound: nhạc nền và SFX cho Reels

Walzer: một bài nhạc là file `*.music.js` ngắn, engine Rust/WASM render ra WAV. Nguồn: https://github.com/DominikScholz/walzer (MIT).

## Quy tắc bắt buộc
1. **Luôn đọc `docs/API.md` trong thư mục skill này trước khi viết/sửa bài.** Cú pháp còn thay đổi, không dựa vào trí nhớ.
2. **Không tham khảo Strudel hay Tidal Cycles** (AGPL/GPL): không đọc mã, tài liệu, ví dụ của hai dự án này.
3. **Giấy phép mẫu âm:** chỉ dùng mẫu đi kèm (CC0/Unlicense/MIT). Cấm `samples('github:tidalcycles/dirt-samples')` và `samples('github:geikha/tidal-drum-machines')` trong bản giao.
4. Mẫu cố định theo thương hiệu: không nhái giai điệu có bản quyền.

## Quy trình
1. Chọn bài mẫu gần nhất trong `examples/` (Kanal tối, Melange house, Wolkerl future bass, Krampus hardstyle, Dahoam ấm, Servus ident một lần). Sao chép rồi sửa.
2. Đặt `bpm` và `bars` sao cho tổng thời lượng ≈ độ dài video (giây = bars × 4 × 60 / bpm, nhịp 4/4). Reels 9:16 thường 15–30 giây.
3. Viết bài theo `docs/SOUND-DESIGN.md`: ghép bản thu với synth, bass dưới ~130 Hz, `.duck()` dưới kick, `master` có compressor, đỉnh dưới −1 dBFS.
4. Render (cần clone repo Walzer, `npm install`):
   `npm run render -- song.music.js --wasm` (thêm `--fetch-samples` nếu cần mẫu theo yêu cầu). Mẫu tải lỗi thì lệnh dừng và nêu tên mẫu.
5. Lồng vào video bằng công cụ có sẵn của Reels Studio: đưa WAV làm nhạc nền, kiểm `reels audio-levels <video>`; chuẩn đích `-14 LUFS`, `TP <= -1.5 dBTP`. Giọng đọc luôn nổi trên nhạc (nhạc thấp hơn lời khoảng 12–18 dB).
6. Hiệu ứng âm thanh ngắn (whoosh, hit, riser): viết bài 1 bar với `sound("...")` hoặc `swoosh`, `cymbalSwell`, `gong`, `bassDrum`, render rồi cắt đúng điểm chuyển cảnh.

## Ghi chú
- Cường độ: nhóm track dưới khóa số (`0.5: { lead }`) vào khi intensity ≥ số đó; dùng để bản 15 giây lên nhanh còn bản dài chậm hơn.
- Bài lặp liền mạch trừ Servus. Muốn đuôi dài, thêm bar trống cuối.
- Chưa kiểm chứng render trên máy này; kiểm bằng `npm run render` trước khi hứa với khách.
