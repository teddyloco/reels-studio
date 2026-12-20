import React from 'react';
import { Composition } from 'remotion';
import { StoryDeckVideo } from './StoryDeckVideo';
import type { DeckCard } from './types';

const DESK_CARDS: DeckCard[] = [
  {
    id: 'd1', kind: 'hook', tab: 'Mở đầu', durationSec: 3,
    kicker: 'SỔ TAY CHỦ QUÁN · #04',
    headline: 'Quán đông ngày khai trương nhưng tháng 3 lại vắng?',
    body: 'Thường không phải vì đồ uống dở, mà rơi vào đúng 4 điểm mù nhỏ.',
    caption: 'Không phải vì [*đồ uống dở*] mà vì *4 điểm mù*',
    badge: '4 điểm mù',
  },
  {
    id: 'd2', kind: 'bars', tab: 'Rơi rụng', durationSec: 3.5,
    headline: '100 khách ghé lần đầu đi đâu mất?',
    caption: 'Mỗi khâu hụt một chút, chỉ còn [19 người] *quay lại*',
    bars: [
      { label: 'Ghé thử lần 1', value: 100, text: '100' },
      { label: 'Đợi món dưới 7 phút', value: 72, text: '72' },
      { label: 'Nhớ đúng 1 món đinh', value: 41, text: '41' },
      { label: 'Quay lại trong 14 ngày', value: 19, text: '19' },
    ],
  },
  {
    id: 'd3', kind: 'cta', tab: 'Lưu lại', durationSec: 3,
    headline: 'Lưu lại rà quán tối nay',
    body: 'Gửi thêm cho người bạn đang chuẩn bị mở tiệm đầu tiên.',
    caption: 'Lưu lại và gửi cho bạn [sắp mở quán] *nhé*',
    badge: 'TỪ KHÓA: QUANMOI',
  },
];

const SWISS_CARDS: DeckCard[] = [
  {
    id: 's1', kind: 'hook', tab: 'Mở', durationSec: 3,
    kicker: 'ISSUE 07 · DEEP WORK',
    headline: 'Xong việc quan trọng trước 11 giờ trưa',
    body: 'Khóa gọn 3 giờ đầu ngày thay vì ngồi tới 8 giờ tối.',
    caption: 'Đừng làm [dài hơn], hãy khóa *3 giờ đầu ngày*',
    badge: '08:00 - 11:00',
  },
  {
    id: 's2', kind: 'before-after', tab: 'Đổi nhịp', durationSec: 3.5,
    headline: 'Cắt ngắt quãng ngay buổi sáng',
    caption: 'Giảm từ [14 lần] mở chat xuống *đúng 2 khung*',
    before: { label: 'TRƯỚC', value: '14 lần', note: 'Mở chat mỗi tiếng.' },
    after: { label: 'SAU', value: '2 khung', note: 'Chỉ mở lúc 11:15 & 16:30.' },
    badge: 'Tiết kiệm ~2,5 giờ/ngày',
  },
  {
    id: 's3', kind: 'checklist', tab: '3 bước', durationSec: 3,
    headline: 'Bắt đầu ngay sáng mai',
    caption: 'Chỉ [1 việc nặng] + *90 phút* tập trung',
    items: ['Chốt 1 việc nặng từ tối nay', '90 phút không thông báo', 'Nghỉ 10 phút đứng dậy'],
  },
];

const GLASS_CARDS: DeckCard[] = [
  {
    id: 'g1', kind: 'hook', tab: 'Mở màn', durationSec: 3,
    kicker: 'TÀI CHÍNH GỌN · #02',
    headline: 'Vì sao lương tăng nhưng cuối tháng vẫn trống ví?',
    body: 'Không phải thiếu kỷ luật, mà do thứ tự trích tiền bị ngược.',
    caption: 'Số dư đứng yên vì [*thứ tự trích tiền*] *bị ngược*',
    badge: '3 giỏ tiền',
  },
  {
    id: 'g2', kind: 'bars', tab: 'Tỷ lệ', durationSec: 3.5,
    headline: 'Công thức 3 giỏ 55 · 25 · 20',
    caption: 'Chỉ cần [3 giỏ rõ ràng]: *55 · 25 · 20*',
    bars: [
      { label: 'Thiết yếu cố định', value: 55, text: '55%' },
      { label: 'Tích lũy & dự phòng', value: 25, text: '25%' },
      { label: 'Tận hưởng thoải mái', value: 20, text: '20%' },
    ],
  },
  {
    id: 'g3', kind: 'cta', tab: 'Cài ngay', durationSec: 3,
    headline: 'Cài lệnh chuyển định kỳ 2 phút',
    body: 'Lưu thẻ này để thiết lập ngay ngày nhận lương kỳ tới.',
    caption: 'Cài lệnh [2 phút] và *quên nó đi cả năm*',
    badge: 'TỪ KHÓA: BAGIO',
  },
];

export const StoryDeckRoot: React.FC = () => (
  <>
    <Composition id="DeskJournalReel" component={StoryDeckVideo} durationInFrames={285} fps={30} width={1080} height={1920} defaultProps={{ world: 'desk-journal', cast: 'cat', title: 'Desk Journal', cards: DESK_CARDS }} />
    <Composition id="SwissPosterReel" component={StoryDeckVideo} durationInFrames={285} fps={30} width={1080} height={1920} defaultProps={{ world: 'swiss-poster', cast: 'fox', title: 'Swiss Poster', cards: SWISS_CARDS }} />
    <Composition id="GlassDeckReel" component={StoryDeckVideo} durationInFrames={285} fps={30} width={1080} height={1920} defaultProps={{ world: 'glass-deck', cast: 'kiko', title: 'Glass Deck', cards: GLASS_CARDS }} />
  </>
);
