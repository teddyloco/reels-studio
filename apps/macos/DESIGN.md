# Thiết kế giao diện: Reels Studio cho macOS

Tài liệu để code thẳng bằng SwiftUI. Yêu cầu cố định nằm ở [SPEC.md](SPEC.md); file này chỉ nói giao diện trông và hành xử thế nào.
Nguyên tắc: dùng control chuẩn của macOS (`NavigationSplitView`, `Table`, `Form`, `Picker`, `Slider`, `ProgressView`, `.popover`, `.fileImporter`, `.confirmationDialog`). Chỉ tự vẽ ba thứ: `PrimaryButtonStyle`, `StatusBadge`, `SceneThumb`.

## 1. Token màu

Khai báo trong `Assets.xcassets` (mỗi màu có Any/Dark), gọi qua `Color("bg")`... Tỉ lệ tương phản đã tính theo WCAG.

| Token | Sáng | Tối | Dùng cho | Tương phản chữ |
|---|---|---|---|---|
| `bg` | `#f4f4ef` | `#0e1116` | nền cửa sổ, thanh bên, thanh trạng thái | |
| `surface` | `#ffffff` | `#181c23` | thẻ, bảng thuộc tính, popover, ô nhập | |
| `surfaceAlt` | `#e9e9e2` | `#222730` | nền khung xem video, hover, ô thả tệp, khung chờ tải | |
| `border` | `#d9d9d0` | `#2e343e` | đường kẻ 1pt, viền thẻ (trang trí, không mang nghĩa) | |
| `text` | `#0e1116` | `#f4f4ef` | chữ chính | 17,1 trên `bg`; 18,9 / 15,5 trên `surface` |
| `textSecondary` | `#4a5058` | `#a9afb8` | chú thích, nhãn phụ, placeholder | sáng 7,4 / 8,1 / 6,7; tối 8,6 / 7,7 / 6,8 (bg / surface / surfaceAlt) |
| `accent` | `#1f6f3d` | `#6fcf8e` | chữ và icon nhấn, liên kết, viền focus, mục đang chọn, dấu "Xong" | sáng 5,6 / 6,2; tối 9,9 / 8,9 |
| `accentFill` | `#1f6f3d` | `#1f6f3d` | nền nhãn "Xong", nền ô đang chọn; chữ trên nó luôn `#ffffff` | 6,2 |
| `highlight` | `#a8ff3e` | `#a8ff3e` | nền nút chính, nền nhãn "Đang dựng", phần đã chạy của thanh tiến độ | chữ `ink` trên nó: 15,3 |
| `ink` | `#0e1116` | `#0e1116` | chữ và icon nằm trên `highlight` (không đổi theo chế độ) | |
| `danger` | `#b3261e` | `#ff8a80` | lỗi, nút xoá | sáng 5,9 / 6,5; tối 8,3 / 7,5 |
| `warning` | `#8a5a00` | `#f2c14e` | cảnh báo "chưa có giọng đọc" | sáng 5,4 / 5,9; tối 11,3 / 10,2 |

Luật màu:
- `highlight` chỉ xuất hiện ở 3 chỗ ghi trong bảng. Trên nền sáng nó chỉ đạt 1,1 so với `bg`, nên **không bao giờ làm màu chữ, icon hay chấm trần**; luôn là mảng nền có chữ `ink` bên trên, và ở chế độ sáng thêm viền 1pt `ink` độ mờ 20%.
- Mỗi màn hình chỉ có **một** nút `highlight`.
- `AccentColor` của app = token `accent`. Không dùng `.borderedProminent` mặc định (chữ trắng trên `#6fcf8e` không đủ tương phản); nút chính luôn dùng `PrimaryButtonStyle`.
- Hai điều cấm về màu và font trong SPEC.md áp dụng cho cả gradient, icon và ảnh giữ chỗ. Không gradient trang trí.
- Trạng thái không chỉ báo bằng màu: mỗi `StatusBadge` có icon SF Symbol và chữ.

## 2. Chữ

Nhúng 3 họ font OFL vào `Resources/Fonts` và khai `ATSApplicationFontsPath`. Nơi nào thiếu font thì rơi về font hệ thống (San Francisco), không thêm họ font thứ tư.

| Token | Font | Cỡ / đậm | Dùng cho |
|---|---|---|---|
| `display` | Bricolage Grotesque | 28 / 700 | tiêu đề màn hình |
| `title` | Bricolage Grotesque | 18 / 600 | tiêu đề thẻ, tiêu đề nhóm, tiêu đề trạng thái trống |
| `body` | Be Vietnam Pro | 13 / 400 | nội dung, nhãn form, nút |
| `bodyStrong` | Be Vietnam Pro | 13 / 600 | nhãn nhấn, tên cột bảng |
| `caption` | Be Vietnam Pro | 11 / 400 | chú thích, thanh trạng thái |
| `mono` | JetBrains Mono | 12 / 500 | phần trăm, mã thời gian, số đếm hàng đợi, tên tệp |

Tất cả gọi qua `Font.custom(_, size:, relativeTo:)` để theo cỡ chữ hệ thống. Kiểm dấu tiếng Việt (ằ, ễ, ữ, ợ) của cả 3 font trong ảnh chụp CI.

## 3. Khoảng cách, bo góc, thành phần chung

- Khoảng cách: 4, 8, 12, 16, 24, 32. Lề màn hình 24. Khoảng giữa thẻ 20.
- Bo góc: thẻ 12, ô nhập và nút 8, ảnh thu nhỏ 6, khung video 12. Bóng: không dùng; tách lớp bằng `border`.
- `PrimaryButtonStyle`: cao 32, lề ngang 16, nền `highlight`, chữ `ink` kiểu `bodyStrong`. Khi tắt: nền `surfaceAlt`, chữ `textSecondary`. Khi nhấn: độ mờ 85%.
- Nút phụ: `.bordered` chuẩn. Nút nguy hiểm: `.bordered` với `role: .destructive`.
- `StatusBadge` (viên bo tròn, cao 20, chữ `caption`):

| Trạng thái engine | Chữ | Icon | Nền / chữ |
|---|---|---|---|
| `queued` | Đang chờ | `clock` | `surfaceAlt` / `textSecondary` |
| `running` | Đang dựng | `arrow.triangle.2.circlepath` | `highlight` / `ink` |
| `done` | Xong | `checkmark` | `accentFill` / `#ffffff` |
| `failed` | Lỗi | `exclamationmark.triangle` | `surface` viền `danger` / `danger` |
| `canceled` | Đã huỷ | `xmark` | `surfaceAlt` / `textSecondary` |

- Tiến độ dựng: `ProgressView(value:)` tô `highlight`, bên phải là phần trăm kiểu `mono`, bên dưới là dòng trạng thái của engine kiểu `caption` (một dòng, cắt đuôi). **Không hiện thời gian còn lại** vì engine không cho biết. Khi chưa có phần trăm: thanh chạy vô định.
- Trạng thái trống dùng `ContentUnavailableView` (icon, tiêu đề `title`, một câu mô tả, tối đa một nút).
- Lỗi theo màn hình: dải ngang trên đầu nội dung, nền `surface`, viền trái 3pt `danger`, icon, câu lỗi, nút "Thử lại". Không dùng hộp thoại chặn cho lỗi tải dữ liệu.

## 4. Khung cửa sổ

```
┌──────────┬────────────────────────────────────────────┐
│ Thanh bên│ Thanh công cụ (cao 52): tiêu đề + nút       │
│ rộng 200 ├────────────────────────────────────────────┤
│          │ Nội dung màn hình                           │
├──────────┴────────────────────────────────────────────┤
│ Thanh trạng thái (cao 28)                             │
└───────────────────────────────────────────────────────┘
```

- Cỡ nhỏ nhất 1120×720; cỡ mặc định 1280×800; nhớ cỡ và vị trí bằng `.defaultSize` + khôi phục cửa sổ chuẩn.
- Vùng nội dung: 1080×720 ở cửa sổ 1280×800; 1312×902 ở 1512×982.
- Thanh bên (`List` kiểu `.sidebar`, rộng cố định 200), đúng 5 mục, phím ⌘1 đến ⌘5:

| Mục | SF Symbol | `accessibilityIdentifier` |
|---|---|---|
| Dự án | `square.grid.2x2` | `nav.projects` |
| Bàn dựng | `film` | `nav.workbench` |
| Tạo video | `wand.and.stars` | `nav.create` |
| Hàng loạt | `list.bullet.rectangle` | `nav.batch` |
| Âm thanh | `waveform` | `nav.sound` |

- **Thanh trạng thái** (nền `bg`, viền trên `border`), trái sang phải:
  - Chấm engine + chữ `caption`: "Đang khởi động engine…" (vòng quay), "Engine sẵn sàng" (icon `checkmark.circle` màu `accent`), "Engine đã dừng" (icon `exclamationmark.triangle` màu `danger`, kèm nút "Khởi động lại").
  - Giữa: khi có việc chạy, thanh tiến độ rộng 160 + phần trăm `mono` + tên việc.
  - Phải: nút `status.queue`, chữ "N đang dựng · M đang chờ" (số kiểu `mono`); không có việc thì ghi "Không có việc nào". Nhấp mở popover **Danh sách việc** rộng 380, cao tối đa 420: mỗi dòng gồm tên, `StatusBadge`, tiến độ, nút "Huỷ" (việc đang chờ hoặc đang dựng) hoặc "Mở" (việc xong). Trống: "Chưa có việc nào trong hàng đợi."
- **Engine chưa sẵn sàng**: vùng nội dung của mọi màn hình hiện trạng thái trống "Đang khởi động engine…" kèm vòng quay. Khởi động hỏng: "Không khởi động được engine" + dòng lỗi đầu tiên kiểu `mono` + nút "Khởi động lại" và "Sao chép lỗi".
- **Menu**: File (Dự án mới ⌘N, Mở video… ⌘O, Nhập danh sách hàng loạt…, Hiện trong Finder), Edit (chuẩn), View (5 màn hình ⌘1–⌘5, Hiện/ẩn thanh bên, Danh sách việc ⌘J), Dựng (Dựng lại ⌘R, Huỷ việc đang chạy ⌘., Phát/Tạm dừng Space), Window (chuẩn), Help (Hướng dẫn cài, mở README). Space chỉ điều khiển phát khi con trỏ không nằm trong ô nhập chữ.
- **Kéo thả vào cửa sổ**: `.mp4`/`.mov` mở ở Bàn dựng; `.csv`/`.json` mở ở Hàng loạt; `.wav` mở ở Âm thanh. Khi đang kéo, phủ lớp `surfaceAlt` 90% có viền nét đứt `accent` và chữ "Thả để mở". Tệp khác loại: thông báo "Loại tệp này chưa được hỗ trợ."

## 5. Màn hình

### 5.1 Dự án

- Thanh công cụ: tiêu đề "Dự án"; phải là nút chính "Dự án mới" (`projects.new`, ⌘N).
- Nội dung: `LazyVGrid` cột `adaptive(minimum: 220, maximum: 280)`, khoảng cách 20, lề 24. Ra 4 cột ở 1280, 5 cột ở 1512.
- Thẻ (`surface`, bo 12, viền `border`): ảnh bìa tỉ lệ 4:5 cắt giữa từ khung hình đầu của video mới nhất; dưới là tên dự án (`title`, một dòng) và "N video" (`caption`; N kiểu `mono`). Chưa có video: ảnh bìa là nền `surfaceAlt` với icon `film` màu `textSecondary`.
- Thao tác: nhấp chọn (viền 2pt `accent`), nhấp đúp hoặc Return mở dự án ở Bàn dựng, chuột phải có "Mở", "Hiện trong Finder", "Xoá…". Delete cũng xoá.
- Tạo: sheet rộng 420, một ô "Tên dự án", nút "Huỷ" và "Tạo" (chính). Tên trống thì tắt nút "Tạo".
- Xoá: `.confirmationDialog` "Xoá dự án “<tên>”?", mô tả "Thư mục dự án và các video bên trong sẽ bị xoá. Không hoàn tác được.", nút "Xoá" (destructive), "Huỷ".
- Trống: icon `square.grid.2x2`, "Chưa có dự án nào", "Tạo dự án đầu tiên để bắt đầu dựng video.", nút "Dự án mới".
- Đang tải: 8 thẻ khung chờ `surfaceAlt` (`.redacted(reason: .placeholder)`).
- Lỗi: dải lỗi "Không tải được danh sách dự án." + "Thử lại".

### 5.2 Bàn dựng

```
┌───────────────────────────────┬──────────────┐
│ Khung xem video (9:16, giữa)  │ Bảng thuộc   │
│                               │ tính 300     │
├───────────────────────────────┤ (320 ở 1512) │
│ Dải cảnh, cao 132             │              │
└───────────────────────────────┴──────────────┘
```

- Thanh công cụ: tên dự án; `Picker` chọn video trong dự án (`workbench.videoPicker`); nút "Hiện trong Finder"; nút chính "Dựng lại" (`workbench.render`, ⌘R), chỉ bật khi có sửa đổi chưa dựng.
- Khung xem: nền `surfaceAlt`, `VideoPlayer` (AVPlayer) căn giữa, giữ 9:16, lề 24, bo 12. Kích thước video: 304×540 ở 1280×800; 406×722 ở 1512×982. Dùng điều khiển phát chuẩn của AVKit.
- Dải cảnh: `ScrollView(.horizontal)`, mỗi `SceneThumb` rộng 56 × cao 100 (9:16), bo 6, dưới là nhãn `caption`. Cảnh lấy từ nội dung video mẫu: "Mở đầu" (tiêu đề), "Ý 1", "Ý 2"… (mỗi ý một cảnh), "Kết" (lời kêu gọi, nếu có). Ảnh thu nhỏ do app tự cắt từ MP4 bằng `AVAssetImageGenerator`. Cảnh đang chọn: viền 2pt `accent`. Cảnh đã sửa chưa dựng: chấm `warning` có viền ở góc + nhãn VoiceOver "đã sửa, chưa dựng lại". Nhấp cảnh thì video nhảy tới đầu cảnh.
- Bảng thuộc tính (`Form` kiểu `.grouped`, nền `surface`, viền trái `border`), 4 nhóm:
  1. **Chữ** (của cảnh đang chọn): `TextEditor` 3 dòng, nhãn "Nội dung cảnh". Cảnh "Mở đầu" sửa tiêu đề, cảnh "Kết" sửa lời kêu gọi.
  2. **Giọng** (cả video): công tắc "Đọc lời bằng giọng máy", `Picker` "Giọng đọc", nút "Nghe thử". Xem mục 6 khi không có giọng.
  3. **Nhạc** (cả video): tên tệp nhạc hiện có hoặc "Chưa có nhạc nền", nút "Mở Âm thanh" chuyển sang màn 5.5 với video này.
  4. **Phụ đề** (cả video): công tắc "Hiện phụ đề". Tắt và ghi chú "Cần bật giọng đọc để có phụ đề." khi video không có giọng.
  - Chân bảng: khi có sửa đổi, dòng `caption` "Có thay đổi chưa dựng. Nhấn ⌘R để dựng lại." và nút phụ "Bỏ thay đổi".
- Đang dựng lại: khung xem vẫn phát bản cũ; phủ dải đáy khung xem (nền `surface`, cao 56) gồm tiến độ + nút "Huỷ" (⌘.). Bảng thuộc tính khoá. Xong thì nạp bản mới và giữ cảnh đang chọn.
- Trống (chưa mở dự án hoặc dự án chưa có video): icon `film`, "Chưa có video để dựng", "Tạo video từ mẫu hoặc mở một tệp MP4 có sẵn.", nút "Tạo video"; nút phụ "Mở video…" (⌘O).
- Video mở từ tệp ngoài (không có dữ liệu cảnh): dải cảnh ghi "Video này không có dữ liệu cảnh nên chỉ xem được."; bảng thuộc tính chỉ còn nhóm Nhạc.
- Đang tải: vòng quay giữa khung xem, dải cảnh là 5 ô khung chờ.
- Lỗi: tệp hỏng: "Không phát được video này." + "Hiện trong Finder". Dựng lại hỏng: dải lỗi "Dựng lại không thành công." + dòng trạng thái cuối của engine + "Thử lại"; bản cũ vẫn xem được.

### 5.3 Tạo video

```
┌──────────────────────┬────────────────────────┐
│ Cột nhập liệu 420    │ Lưới mẫu (phần còn lại)│
└──────────────────────┴────────────────────────┘
```

- Cột trái (`Form`, cuộn được):
  - "Tiêu đề" (`TextField`, bắt buộc), placeholder "Ví dụ: Cách pha cà phê phin tại nhà".
  - "Các ý chính" (`TextEditor` 6 dòng), chú thích "Mỗi dòng một ý. Mỗi ý thành một cảnh."
  - "Lời kêu gọi" (`TextField`, tuỳ chọn), placeholder "Ví dụ: Lưu lại để thử cuối tuần".
  - "Giá" (`TextField`, tuỳ chọn): chỉ hiện với mẫu có ô giá (`ecommerce-flash-sale`, `fnb-menu-promo`), placeholder "Nhập giá của bạn". Không điền sẵn giá trị nào.
  - "Dự án" (`Picker`, mặc định dự án đang mở).
  - Nhóm "Giọng đọc": `Picker` giọng + nút "Nghe thử" (`create.previewVoice`, icon `play.circle`; đang phát đổi thành `stop.circle`). Xem mục 6.
  - Nút chính "Tạo video" (`create.submit`, ⌘↩), rộng hết cột. Tắt khi thiếu tiêu đề hoặc chưa chọn mẫu; dưới nút ghi lý do ("Nhập tiêu đề để tiếp tục." / "Chọn một mẫu để tiếp tục.").
- Cột phải: ô tìm "Tìm mẫu" + `LazyVGrid` `adaptive(minimum: 150, maximum: 200)`, khoảng cách 16. Ô mẫu: ảnh 9:16 (nếu engine có ảnh mẫu; không có thì nền `surfaceAlt` với tên mẫu kiểu `title` căn giữa), dưới là tên mẫu 2 dòng `body`. Ô đang chọn: viền 2pt `accent` và dấu `checkmark.circle.fill`. Danh sách và số lượng mẫu lấy từ engine, không ghi cứng. Ra 3 cột ở 1280, 4 cột ở 1512.
- Sau khi bấm "Tạo video": form khoá; nút được thay bằng khối tiến độ (thanh, phần trăm, dòng trạng thái) + nút phụ "Huỷ" (`create.cancel`, ⌘.). Câu phụ: "Bạn có thể sang màn hình khác, việc vẫn chạy trong hàng đợi." Xong: tự chuyển sang Bàn dựng với video mới. Huỷ: form mở lại, giữ nguyên nội dung, ghi "Đã huỷ."
- Đang tải mẫu: 8 ô khung chờ. Lỗi tải mẫu: dải lỗi "Không tải được danh sách mẫu." + "Thử lại". Tìm không ra: "Không có mẫu nào khớp “<từ khoá>”."
- Tạo hỏng: dải lỗi "Tạo video không thành công." + dòng trạng thái cuối của engine + "Thử lại"; nội dung đã nhập giữ nguyên.
- Nội dung mẫu dùng cho ảnh chụp CI: tiêu đề "Cách pha cà phê phin tại nhà"; các ý "Tráng phin bằng nước nóng", "Cho cà phê vào và nén nhẹ", "Rót nước rồi chờ cà phê nhỏ giọt"; lời kêu gọi "Lưu lại để thử cuối tuần". Không giá, không phần trăm, không cam kết.

### 5.4 Hàng loạt

- Thanh công cụ: tiêu đề "Hàng loạt"; nút phụ "Nhập tệp…" (`batch.import`, mở `.fileImporter` cho CSV/JSON), nút phụ "Xoá danh sách"; nút chính "Xếp vào hàng đợi" (`batch.enqueue`).
- Trên (cao 200, thu gọn được): `TextEditor` kiểu `mono` để dán CSV hoặc JSON, nhãn "Dán danh sách vào đây hoặc thả tệp CSV/JSON". Chú thích định dạng: "Cột: tiêu đề, các ý (ngăn bằng dấu |), lời kêu gọi, mẫu." Nút phụ "Đọc danh sách" chuyển chữ thành các dòng trong bảng.
- Dưới: `Table` chuẩn, sắp xếp được, chọn nhiều dòng được.

| Cột | Rộng | Nội dung |
|---|---|---|
| # | 40 | số thứ tự, `mono` |
| Tiêu đề | co giãn | `body`, một dòng |
| Mẫu | 180 | tên mẫu; mẫu không tồn tại ghi "Không có mẫu này" màu `danger` |
| Trạng thái | 120 | `StatusBadge` |
| Tiến độ | 160 | thanh + phần trăm `mono`; chỉ hiện khi đang dựng |
| (thao tác) | 120 | "Huỷ" khi đang chờ/đang dựng; "Mở" và icon `folder` (Hiện trong Finder) khi xong; "Thử lại" khi lỗi |

- Dòng đầu bảng: tóm tắt `caption` "N dòng · X xong · Y lỗi" (số kiểu `mono`). Nhấp đúp dòng đã xong mở ở Bàn dựng.
- Dòng sai dữ liệu (thiếu tiêu đề, mẫu lạ) vẫn hiện nhưng không được xếp hàng; phía trên bảng ghi "K dòng chưa hợp lệ và sẽ bị bỏ qua."
- Trống: icon `list.bullet.rectangle`, "Chưa có danh sách", "Dán CSV/JSON ở trên hoặc thả tệp vào cửa sổ. Mỗi dòng là một video.", nút "Nhập tệp…".
- Lỗi đọc: dải lỗi "Không đọc được danh sách. Kiểm tra dòng <số>." (chỉ ghi số dòng khi biết). Lỗi từng dòng: nhãn "Lỗi", rê chuột hoặc VoiceOver đọc dòng trạng thái cuối của engine.

### 5.5 Âm thanh

Engine nhận **một tệp WAV** và trộn lên tiếng sẵn có của video (giọng đọc được giữ nguyên), tạo ra **tệp video mới**; bản gốc không đổi.

```
┌──────────────────────────┬─────────────────────┐
│ Xem trước 9:16 (giữa)    │ Bảng trộn 360       │
└──────────────────────────┴─────────────────────┘
```

- Trái: `Picker` "Video" (video trong dự án đang mở) phía trên; `VideoPlayer` 9:16 cùng kích thước như Bàn dựng.
- Phải (`Form`):
  - Ô thả tệp cao 96, nền `surfaceAlt`, viền nét đứt `border`: "Thả tệp WAV vào đây" + nút "Chọn tệp…" (`sound.pickFile`). Đã chọn: tên tệp kiểu `mono` + nút `xmark` bỏ chọn.
  - "Kiểu" (`Picker` kiểu `.segmented`): "Nhạc nền" (lặp lại cho hết video) / "Hiệu ứng" (phát một lần).
  - "Âm lượng" (`Slider` 0 đến 100, giá trị `mono` bên phải).
  - "Bắt đầu tại" (ô số + `Stepper`, đơn vị giây): chỉ hiện với kiểu "Hiệu ứng".
  - Nút chính "Trộn âm thanh" (`sound.mix`, ⌘↩). Tắt khi thiếu video hoặc thiếu tệp WAV.
- Đang trộn: nút thành vòng quay vô định + "Đang trộn…" (engine không báo phần trăm cho việc này); form khoá.
- Xong: dải `surface` viền trái `accent`: "Đã lưu bản trộn mới: <tên tệp>." + "Phát bản mới", "Hiện trong Finder", "Mở ở Bàn dựng". Trình xem trước chuyển sang bản mới.
- Trống (dự án chưa có video): icon `waveform`, "Chưa có video để trộn", "Tạo một video trước, rồi quay lại thêm nhạc nền.", nút "Tạo video".
- Lỗi (câu của app, không lộ lỗi thô): sai loại tệp "Chỉ nhận tệp WAV."; tệp quá lớn "Tệp âm thanh quá lớn."; thời điểm vượt độ dài "Thời điểm bắt đầu nằm ngoài độ dài video."; còn lại "Trộn không thành công." + "Thử lại".

## 6. Khi máy không có giọng đọc

Giọng đọc cần bộ TTS cài riêng trên máy, **không đi kèm app**. App hỏi engine khi khởi động và mỗi lần mở màn có nhóm Giọng.
- Có giọng: `Picker` liệt kê giọng từ engine; "Nghe thử" phát một câu mẫu; đang tạo mẫu thì nút thành vòng quay.
- Không có giọng: `Picker` và "Nghe thử" bị tắt; ngay dưới là dòng `caption` màu `warning` có icon `speaker.slash`: "Máy này chưa cài bộ giọng đọc. Video vẫn tạo được nhưng không có lời đọc." Nút "Tạo video" vẫn bật. Không hiện hộp thoại, không chặn luồng.
- Nghe thử hỏng: dòng `caption` màu `danger` "Không phát được giọng thử." ngay dưới nút.
- Ảnh chụp CI chụp ở trạng thái không có giọng (đúng với runner).

## 7. VoiceOver và truy cập

Mọi nút chỉ có icon phải có `accessibilityLabel`. `accessibilityIdentifier` (đã ghi ở trên) dùng cho XCUITest, không đổi theo ngôn ngữ.

| Nút | Nhãn đọc | Gợi ý (`accessibilityHint`) |
|---|---|---|
| `projects.new` | Dự án mới | Tạo một dự án trống |
| Thẻ dự án | "<tên>, N video" | Nhấp đúp để mở ở Bàn dựng |
| `workbench.render` | Dựng lại video | Dựng lại với các thay đổi vừa sửa |
| `SceneThumb` | "Cảnh <nhãn>: <chữ của cảnh>" | thêm "đã sửa, chưa dựng lại" khi có |
| `create.previewVoice` | Nghe thử giọng đọc / Dừng nghe thử | |
| `create.submit` | Tạo video | Bắt đầu dựng và mở Bàn dựng khi xong |
| `create.cancel`, nút "Huỷ" trong danh sách việc | Huỷ việc "<tên>" | |
| `batch.import` | Nhập tệp danh sách | Chọn tệp CSV hoặc JSON |
| `batch.enqueue` | Xếp vào hàng đợi | Dựng lần lượt các dòng hợp lệ |
| Icon `folder` trong bảng | Hiện "<tên>" trong Finder | |
| `sound.pickFile` | Chọn tệp WAV | |
| `sound.mix` | Trộn âm thanh | Tạo một tệp video mới có âm thanh đã trộn |
| `status.queue` | "Hàng đợi: N đang dựng, M đang chờ" | Mở danh sách việc |

- Tiến độ: `accessibilityValue` = "<số> phần trăm"; khi việc xong, lỗi hoặc bị huỷ thì phát `AccessibilityNotification.Announcement` ("Đã dựng xong <tên>" / "Dựng <tên> bị lỗi" / "Đã huỷ <tên>").
- Thứ tự Tab: thanh bên, thanh công cụ, nội dung, bảng thuộc tính, thanh trạng thái. Viền focus dùng `accent`.
- Tôn trọng "Giảm chuyển động": bỏ hiệu ứng chuyển màn hình và hiệu ứng khung chờ.

## 8. Điểm lập trình viên cần xác nhận với engine

Những chỗ dưới đây thiết kế đã có sẵn đường lui; nếu engine không cấp dữ liệu thì dùng đường lui, không tự bịa.
1. Mốc thời gian từng cảnh: nếu engine không trả, chia đều độ dài video cho số cảnh để cắt ảnh thu nhỏ và nhảy cảnh.
2. Ảnh mẫu cho lưới mẫu: không có thì dùng ô chữ như mục 5.3.
3. Phụ đề cho video mẫu: nếu engine chưa có tuỳ chọn này thì ẩn hẳn nhóm Phụ đề, không để công tắc giả.
4. Cách biết máy có giọng đọc hay không: cần một trường rõ ràng từ engine (thêm nhỏ nhất nếu chưa có).
