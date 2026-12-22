# Reels Studio v5: hệ thiết kế giao diện web

Áp cho `engine/web/studio.html`. Trang giới thiệu `docs/showcase.html` chưa đổi theo bản này.

---

## 1. Màu

| Vai trò | Sáng | Tối | Dùng ở đâu |
| --- | --- | --- | --- |
| Nền | `#f4f4ef` | `#0b0f0d` | Nền trang, thanh bên |
| Thẻ | `#ffffff` | `#131916` | Khối nội dung |
| Chữ | `#0e1116` | `#eef1ec` | Nội dung chính |
| Nhấn | `#1f6f3d` | `#a8ff3e` | Mục đang chọn, nút chính trong màn |
| Điểm sáng | `#a8ff3e` | `#a8ff3e` | Chỉ nút "Tạo video" và chấm trạng thái |

Không dùng màu tím và phông Inter. Ba màu nhấn phụ người dùng tự chọn: cam, xanh dương, hồng.
Biến màu khai báo ở đầu `studio.html`, bản sao để tham khảo ở `engine/web/tokens.css`.

## 2. Chữ

- Tiêu đề: Bricolage Grotesque. Nội dung: Be Vietnam Pro. Số liệu, mốc giờ, lệnh: JetBrains Mono.
- Phông nằm sẵn trong `engine/web/fonts/` (giấy phép OFL), giao diện không gọi ra mạng.
- Nội dung 14.5 đến 15px, ô nhập trên điện thoại 16px để iOS không tự phóng to.
- Câu ngắn, tiếng Việt thường. Không in số liệu chưa đo được.

## 3. Bố cục

- **Điện thoại (dưới 900px):** thanh tab dưới 5 mục, "Tạo video" ở giữa. Công cụ ít dùng nằm trong ngăn "Thêm". Nút chính của màn Tạo video dính phía trên thanh tab. Vùng chạm tối thiểu 44px ở thanh điều hướng và màn Tạo video.
- **Máy tính (từ 900px):** thanh bên trái, nút "Tạo video" trên cùng, công cụ nâng cao gập lại, ô tìm kiếm ở thanh trên.
- Mỗi màn có địa chỉ riêng (`#library`, `#review`...) nên nút lùi của trình duyệt và điện thoại chạy đúng.

## 4. Trạng thái

- Đang tải: khung chờ đúng hình dòng thật. Rỗng: màn chính có hình và nút đi tiếp, khối phụ chỉ một dòng chữ mờ. Lỗi: nói chuyện gì xảy ra, cách xử lý và nút "Thử lại".
- Chưa biết phần trăm thì thanh tiến độ chạy qua lại, không điền số đoán.

## 5. Tailwind

`engine/web/studio.tw.css` là nguồn Tailwind CSS v4, `npm run build:css` sinh ra `engine/web/studio.css`. Lớp tiện ích mang tiền tố `tw:`. Người dùng cuối không phải cài Tailwind.

---

## 6. Quality Gates

- Chạy `vibe-design-harness scan` trên `engine/web/studio.html`, không để lại lỗi mức `FLOOR`.
- Visual inspection required at Desktop (`1440x900`) and Mobile (`390x844`) viewports via Headless Chrome with zero horizontal overflow (`overflow-x: clip`, `min-width: 0`).
- Zero third-party brand leaks, zero broken images, zero unstyled native buttons, zero solid red destructive buttons, and zero `min-h-screen` traps (strictly `min-h-dvh`).
