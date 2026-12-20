# Playbook: StoryDeck - Bộ Mẫu Video 9:16 Nguyên Bản & Quy Trình Xưởng Video (MIT)

StoryDeck được thiết kế theo nguyên tắc **chỉ rút nguyên lý dựng phim cốt lõi, tuyệt đối không làm lại giao diện hay kịch bản của video tham khảo**. Mọi thế giới thị giác, nhân vật, khối nội dung, bảng màu, kiểu phụ đề, kiểu chuyển cảnh và dự án Remotion 4 TSX đều là thiết kế gốc của Reels Studio (100% offline, 0 dependency ngoài, 0 CDN, 0 watermark).

---

## Phần 1: Bốn nguyên lý gốc (độc lập với mọi kênh mẫu)

1. **Mỏ neo tiến độ rõ ràng (hiệu ứng Zeigarnik):**
   - Người xem biết mình đang ở chặng mấy để giữ động lực xem hết clip.
   - Mỗi thế giới dùng 1 hình thái mỏ neo hoàn toàn khác nhau: tab kẹp sách phía trên (`desk-journal`), thanh phân đoạn + đồng hồ đáy (`swiss-poster`), vòng cung SVG quỹ đạo (`glass-deck`).
2. **Đổi trạng thái thị giác mỗi 2-3 giây:**
   - Không để khung hình đứng im: thanh đo `meter-gauge` chạy số, con dấu `stamp-seal` đóng xuống, thanh `funnel-bars` vươn dài, tick phiếu `checklist-ticket`, nhân vật chớp mắt / vẫy tai / cử động miệng liên tục.
3. **Phụ đề ngắn gọn nằm gọn trong vùng an toàn:**
   - Mỗi nhịp chỉ 5-10 từ ngắn, tránh 12% trên, 20% dưới và 15% cạnh phải.
   - Cú pháp nhấn thống nhất: `[từ]` kích hoạt điểm nhấn chính của thế giới đó (bút dạ quang / khối đen / badge ngọc bích), `*từ*` chuyển sang serif nghiêng.
4. **Kỷ luật âm thanh & Micro-SFX dẫn trước 2 frame:**
   - Chuẩn hóa `-14.0 LUFS`, `TP <= -1.5 dBTP`, loại bỏ khoảng lặng dài.
   - Mỗi lần render tự xuất `sfx-cues.json` dùng đúng mã `UI_MICRO_SFX_TYPES` (`ui-pop`, `ui-card-flip`, `ui-reticle-lock`, `ui-scan-sweep`, `ui-bookmark-snap`, `ui-toggle-on`, `ui-whoosh-soft`, `ui-follow-chime`...), đặt sớm hơn hình `2` frame (`~0.067s` ở `30fps`).

---

## Phần 2: So sánh 3 thế giới thị giác (`desk-journal` / `swiss-poster` / `glass-deck`)

| Thuộc tính | `desk-journal` (Sổ Tay Tạp Chí) | `swiss-poster` (Áp Phích Thụy Sĩ) | `glass-deck` (Bộ Thẻ Kính) |
| :--- | :--- | :--- | :--- |
| **Bảng màu** | Kem `#FBF6EC`, đất nung `#D95D39`, rêu `#2F6F5E` | Đá ấm `#F2EFE9`, đen `#111111`, đỏ son `#E63946`, vàng mù tạt `#F4B400` | Rừng tối `#0B191C`, ngọc bích `#2EC4B6`, mơ ấm `#FF9F68`, kem `#F8F5EE` |
| **Nền & bố cục** | Giấy kẻ ngang, lề đôi san hô, thẻ dán băng dính | Đường kẻ đen 3.5px, số chương khổng lồ mờ nền | Gradient cực quang ấm, vòng quỹ đạo, 2 thẻ kính chồng sau |
| **Mỏ neo tiến độ** | Tab kẹp sách trên cùng (`y = 196px`) | Thanh phân đoạn + đồng hồ đáy (`y = 1418px`) | Vòng cung SVG góc trên trái (`y = 204px`) |
| **Kiểu phụ đề** | Bút dạ quang vàng quét ngang (`y = 1278px`) | Khối đen bật từ dưới lên, căn trái (`y = 204px`) | Thanh kính nổi chữ sáng (`y = 1286px`) |
| **Chuyển cảnh** | Lật góc chéo như thẻ học | Trượt ngang dứt khoát | Hất thẻ 3D lên góc trên trái |
| **Nhân vật mặc định** | Mochi (`cat` - mèo) | Milo (`fox` - cáo) | Kiko (`kiko` - khối đèn bàn retro) |
| **Phù hợp nhất** | F&B, bán lẻ, câu chuyện đời sống | Năng suất, mẹo công việc, quản trị | Tài chính cá nhân, SaaS, công nghệ, phân tích |

---

## Phần 3: 10 khối cảnh nguyên bản (`scene.kind`)

| `kind` | Mô tả | Trường dữ liệu chính |
| :--- | :--- | :--- |
| `hook-headline` | Mở màn bằng tiêu đề mạnh + phụ đề ngắn + chip số | `kicker`, `headline`, `sub`, `stat` |
| `myth-vs-fact` | Đối chiếu Hiểu nhầm (gạch ngang) vs Sự thật + con dấu | `mythTag`, `mythText`, `factTag`, `factText`, `stamp` |
| `meter-gauge` | Đồng hồ bán nguyệt SVG chạy số 0 -> N | `label`, `value`, `unit`, `note` |
| `step-cards` | Danh sách 2-4 thẻ bước đánh số trượt nối tiếp | `title`, `steps[{no,title,desc}]` |
| `funnel-bars` | Biểu đồ thanh ngang so sánh tỷ lệ / phễu rơi rụng | `title`, `bars[{label,val,text}]` |
| `quote-stamp` | Trích dẫn serif nghiêng cỡ lớn + tác giả + dấu chốt | `quote`, `author`, `stamp` |
| `timeline-arc` | Đường cong mốc thời gian 4 điểm sáng dần | `title`, `nodes[{time,label}]` |
| `before-after-card` | So sánh 2 cột Trước / Sau + chip chênh lệch | `beforeLabel`, `beforeVal`, `afterLabel`, `afterVal`, `delta` |
| `checklist-ticket` | Phiếu viền đứt nét tích xanh lần lượt từng mục | `ticketNo`, `title`, `items[]` |
| `cta-postcard` | Bưu thiếp/thẻ kết gọn gàng + từ khóa + gợi ý tập sau | `kicker`, `headline`, `body`, `badge`, `author`, `nextLabel` |

---

## Phần 4: Dùng bản Remotion 4 TSX (`remotion-starter/`)

Ngoài renderer HTML 0-CDN có sẵn (`reels template render --render`), StoryDeck đi kèm mã nguồn Remotion 4 React/TSX độc lập tại `skills/viral-story-deck/remotion-starter/`:
- `src/types.ts`: kiểu dữ liệu & 3 bảng màu chuẩn `WORLD_THEMES`.
- `src/components/MascotCast.tsx`: 4 nhân vật SVG chuyển động bằng `useCurrentFrame()`.
- `src/components/DeckChrome.tsx`: 3 bộ mỏ neo tiến độ + 3 bộ phụ đề dùng `spring()`.
- `src/StoryDeckVideo.tsx`: bố cục & 3 kiểu chuyển cảnh vật lý `spring()`.
- `src/Root.tsx`: đăng ký sẵn `DeskJournalReel`, `SwissPosterReel`, `GlassDeckReel` (`1080x1920 @ 30fps`).

Cách chạy:
```bash
cp -R skills/viral-story-deck/remotion-starter ./my-story-deck
cd my-story-deck && npm install
npm run dev           # Mở Remotion Studio xem trực tiếp
npm run render:swiss  # Xuất out/swiss-poster.mp4
```

Hoặc sinh nhanh project Remotion/HyperFrames từ `timeline.json` bất kỳ:
```bash
reels remotion-bridge --plan plan.json --out ./out-rem --format remotion --theme desk-journal
reels remotion-bridge --plan plan.json --out ./out-hf --format hyperframes --theme glass-deck
```

---

## Phần 5: Quy trình Xưởng Video 3 thư mục (Sạch, không sửa gốc)

```bash
# 1. Kiểm tra công cụ & chạy thử thật FFmpeg/FFprobe (không chỉ xem --version)
reels doctor --smoke --pretty

# 2. Tạo xưởng 3 thư mục gọn (ASCII, không dấu cách lỗi script)
reels style-profile init-workspace --dir "./Xuong-Video"
# -> 01-nguon-tho/ (bản quay gốc, không sửa/xóa)
# -> 02-hoc-nhip/  (video mẫu cục bộ, chỉ xem & học nhịp)
# -> 03-ban-dung/  (bản nháp đánh phiên bản & bản cuối)
# -> ho-so-phong-cach.md (thông số cụ thể + mục Quy tắc tránh lặp & không làm)

# 3. Đo nhịp/âm lượng từ 1-5 video cục bộ (chỉ lấy cảm hứng, không sao chép)
reels style-profile analyze-ref "./Xuong-Video/02-hoc-nhip"/*.mp4 \
  --project-dir "./Xuong-Video" --out-dir "./Xuong-Video/refs-qa" --save --export-md

# 4. Dựng bản nháp đánh phiên bản mới + bảng mốc giây đã cắt/giữ
reels edit-flow assemble --project-dir "./Xuong-Video" \
  --source "./Xuong-Video/01-nguon-tho/raw.mp4" \
  --out "./Xuong-Video/03-ban-dung/draft.mp4" \
  --auto-version --edit-table
```

### Quy tắc bản quyền & tính nguyên bản
- Chỉ rút **nhịp cắt, mật độ thông tin, cách giữ chú ý và chuẩn âm lượng** từ video tham khảo (`inspiration_only: true`).
- Tuyệt đối không sao chép hình ảnh, âm thanh, nhạc nền, nhân vật, logo, bảng màu+bố cục y hệt hoặc kịch bản của kênh khác; luôn đổi sang mẫu, nhân vật và chủ đề riêng của bạn.
