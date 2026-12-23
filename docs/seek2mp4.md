# Bộ dựng seek2mp4 (tuỳ chọn)

`motion-render` mặc định dùng Playwright. Có thể chọn [seek2mp4](https://github.com/TongDucThanhNam/seek2mp4) (Apache-2.0, © Tong Duc Thanh Nam) để dựng nhanh hơn. Kho này không chứa mã seek2mp4; LICENSE và NOTICE đi cùng gói npm của họ.

## Cài (Node 22.12 trở lên)

```bash
npm install --prefix ~/seek2mp4 seek2mp4@0.2.9
node ~/seek2mp4/node_modules/seek2mp4/dist/cli.js setup   # tải Electron khoảng 160 MB, chạy một lần
export REELS_SEEK2MP4_CLI=~/seek2mp4/node_modules/seek2mp4/dist/cli.js
```

Đúng bản 0.2.9 mới chạy.

## Bật

- Một lần dựng: `reels motion-render film.html --out a.mp4 --duration 10 --engine seek2mp4`
- Mọi lần dựng đi qua `motion-render` (`quick`, `template`, `batch`; ba lệnh jetlag, ui-stage-kit, mascot-host thì không): `export REELS_RENDER_ENGINE=seek2mp4`
- Tắt: bỏ biến đó.
- Chạy nhiều video song song (`batch --concurrency 4`): đặt thêm `REELS_SEEK2MP4_WORKERS=1`.

Khi bật qua biến môi trường, trang cần WebGL, `--selector`, `--serve-root`, tự dò thời lượng hoặc có chữ dạng link vẫn dựng bằng Playwright.

## An toàn

seek2mp4 chạy trang không có sandbox. Chỉ dùng cho trang do Reels Studio hoặc chính bạn tạo. Bộ nối từ chối trang có link ngoài, chèn Content-Security-Policy và một đoạn chặn chuyển trang (cấm iframe), và không chuyển khoá hay token trong biến môi trường sang tiến trình dựng. Đây không phải sandbox: đừng dựng trang lạ.

## Số đo (23/12/2026, máy Linux 4 vCPU, không GPU, 1080x1920, 30 fps, 10 giây)

| Mẫu | Playwright | seek2mp4 |
|---|---|---|
| Trang `quick` F&B, 1 video | 22–25 giây, 1,3 MB | 5–6 giây, 2,1 MB |
| Trang nhiều chuyển động, 1 video | 36–41 giây, 8,6 MB | 9–10 giây, 8,8 MB |
| 4 video song song, trang `quick`, `WORKERS=1` | 35–38 giây | 17–19 giây |
| 4 video song song, trang nhiều chuyển động, `WORKERS=1` | 90–92 giây | 34–37 giây |

Số này không nói lên tốc độ trên máy có card NVIDIA. Chưa đo trên macOS và Windows.

## Khác biệt đã thấy

29 mẫu không dùng WebGL đều dựng được bằng cả hai (thử 2 giây mỗi mẫu). Riêng `elevated-editorial` có CSS transition 0,18 giây khi đổi nền sáng/tối: seek2mp4 chạy đúng theo thời gian của video nên thấy vài khung xám mờ giữa hai cảnh, giống khi xem trước trong trình duyệt. Playwright chạy theo đồng hồ thật nên gần như cắt thẳng.
