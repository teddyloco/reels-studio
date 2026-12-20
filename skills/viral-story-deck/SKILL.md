---
name: viral-story-deck
description: "StoryDeck: Bộ 3 mẫu video 9:16 nguyên bản (desk-journal, swiss-poster, glass-deck), 4 nhân vật hoạt hình SVG (Mochi cat, Milo fox, Ollie owl, Kiko retro), Remotion 4 TSX starter riêng và quy trình 3 thư mục (01-nguon-tho / 02-hoc-nhip / 03-ban-dung) cho Reels Studio."
license: MIT
---

# StoryDeck - Bộ Mẫu Video Giải Thích Nguyên Bản (Reels Studio · MIT)

> Học **nguyên lý giữ chân** (mỏ neo tiến độ, đổi trạng thái mỗi 2-3 giây, âm thanh sạch không khoảng chết, micro-SFX dẫn trước 2 frame), rồi **sáng tạo hoàn toàn mẫu mới, nhân vật mới và chủ đề riêng** - không làm lại video của người khác. Đọc đầy đủ tại [`PLAYBOOK.md`](./PLAYBOOK.md).

## 1. Ba thế giới thị giác độc lập (Template #26-#28)
1. **`desk-journal` (Sổ Tay Tạp Chí Sáng):** giấy kem kẻ ngang + lề đỏ san hô + băng dính dán thẻ, tiến độ **tab kẹp sách phía trên**, phụ đề **bút dạ quang quét ngang** (`#FDE68A`), chuyển cảnh lật góc thẻ, mặc định **Mochi (mèo)**.
2. **`swiss-poster` (Áp Phích Thụy Sĩ Năng Động):** nền đá ấm + đường kẻ đen đậm bất đối xứng + số chương lớn mờ phía sau, tiến độ **thanh phân đoạn + đồng hồ đáy**, phụ đề **khối chữ đen bật từ dưới lên** căn trái, chuyển cảnh trượt ngang, mặc định **Milo (cáo)**.
3. **`glass-deck` (Bộ Thẻ Kính Tầng Sâu):** nền rừng ngọc bích tối ấm + vòng quỹ đạo, tiến độ **vòng cung SVG phía trên**, **xấp thẻ kính 3D chồng tầng**, phụ đề **thanh kính nổi** ở dưới, chuyển cảnh hất thẻ lên góc trái, mặc định **Kiko (khối đèn bàn retro)**.

## 2. Bốn nhân vật hoạt hình gốc (`--cast`) + ảnh riêng (`--avatar`)
- `cat` (Mochi - mèo), `fox` (Milo - cáo), `owl` (Ollie - cú đeo kính), `kiko` (khối đèn bàn kiểu Braun), `none` (chỉ chữ), hoặc `--avatar ./anh.png` (`<= 1 MB`, chặn symlink).

## 3. Lệnh chạy nhanh (HTML 0-CDN, Remotion TSX & Quy trình 3 thư mục)
- **Render 1 mẫu (kèm `sfx-cues.json` & tùy chọn MP4):**
  `reels template render desk-journal --cast owl --out-dir ./out-desk --render --out ./out-desk/reel.mp4`
- **Thử 1 nội dung qua cả 3 mẫu + `papercut-reel`:**
  `reels template restyle --pack story-deck --title "Chủ đề" --points "Ý 1;Ý 2;Ý 3" --out-dir ./out-compare`
- **Xuất sang Remotion TSX / HyperFrames theo đúng thế giới:**
  `reels remotion-bridge --plan plan.json --out ./remotion-app --format remotion --theme swiss-poster`
  `reels remotion-bridge --plan plan.json --out ./hf-app --format hyperframes --theme glass-deck`
- **Dự án Remotion 4 TSX đầy đủ:** `skills/viral-story-deck/remotion-starter/` (3 composition: `DeskJournalReel`, `SwissPosterReel`, `GlassDeckReel`).
- **Khởi tạo xưởng 3 thư mục & kiểm thử thật:**
  `reels doctor --smoke --pretty`
  `reels style-profile init-workspace --dir "./Xuong-Video"`
  `reels style-profile analyze-ref "./Xuong-Video/02-hoc-nhip"/*.mp4 --project-dir "./Xuong-Video" --export-md`
  `reels edit-flow assemble --project-dir "./Xuong-Video" --source raw.mp4 --out "./Xuong-Video/03-ban-dung/draft.mp4" --auto-version --edit-table`
