'use strict';
/* ===== Dữ liệu game ===== */
const T = { GRASS: 0, WATER: 1, SAND: 2, TREE: 3, ROCK: 4, PATH: 5, DFLOOR: 6, DWALL: 7, MUD: 8, HOUSE: 9, BRIDGE: 10, DOOR: 11 };
const SOLID = new Uint8Array(16);
[T.WATER, T.TREE, T.ROCK, T.DWALL, T.HOUSE].forEach((i) => (SOLID[i] = 1));

const RARITY = [
  { n: 'Thường', c: '#c9ccd3' },
  { n: 'Tốt', c: '#66df74' },
  { n: 'Hiếm', c: '#4ba7ff' },
  { n: 'Sử Thi', c: '#be70ff' },
  { n: 'Huyền Thoại', c: '#ff9d35' },
];

const ATTRS = [
  { id: 'str', name: 'Sức mạnh', desc: '+2 Công mỗi điểm' },
  { id: 'agi', name: 'Nhanh nhẹn', desc: '+0.8% Bạo kích, +1.5 Tốc chạy, +1% Tốc đánh' },
  { id: 'int', name: 'Trí tuệ', desc: '+8 Mana tối đa, +0.5 Hồi mana/s' },
  { id: 'vit', name: 'Thể lực', desc: '+16 Máu tối đa, +0.6 Thủ' },
];

const CLASSES = {
  warrior: {
    name: 'Kiếm Sĩ', icon: 'sword', color: '#e85b55',
    desc: 'Cận chiến bền bỉ. Chém cung 3 đòn liên hoàn, dẫn đầu với sinh lực và giáp thép.',
    hp: 145, mp: 65, atk: 12, def: 4, speed: 152, mpRegen: 5.5, range: 'Cận chiến',
    skills: {
      q: { name: 'Xoáy Kiếm', cd: 7.5, mp: 22, icon: 'whirl', desc: 'Xoay chém toàn bộ kẻ địch xung quanh.' },
      e: { name: 'Chấn Địa', cd: 11, mp: 32, icon: 'slam', desc: 'Nhảy tới con trỏ, đập đất gây choáng diện rộng.' },
      r: { name: 'Thiên Hỏa Trảm', cd: 20, mp: 45, icon: 'flame', desc: 'Tối thượng: Bùng phát vòng lửa, chém 3 tia lửa hủy diệt.' },
    },
    weapons: ['Kiếm Sắt', 'Trường Kiếm', 'Đại Kiếm', 'Kiếm Thép', 'Kiếm Rồng'], wicon: 'sword',
  },
  archer: {
    name: 'Cung Thủ', icon: 'bow', color: '#58c876',
    desc: 'Tầm xa linh hoạt. Bắn nhanh, di chuyển cơ động và bạo kích liên tục.',
    hp: 110, mp: 85, atk: 11, def: 2, speed: 168, mpRegen: 6.5, range: 'Tầm xa',
    skills: {
      q: { name: 'Mưa Tên', cd: 6.5, mp: 22, icon: 'rain', desc: 'Bắn loạt 7 mũi tên hình quạt.' },
      e: { name: 'Mũi Tên Xuyên', cd: 9.5, mp: 28, icon: 'pierce', desc: 'Mũi tên cực mạnh xuyên mọi mục tiêu.' },
      r: { name: 'Bão Tên Bóng Đêm', cd: 18, mp: 45, icon: 'volley', desc: 'Tối thượng: Liên tục bắn 12 mũi tên tự dẫn đường.' },
    },
    weapons: ['Cung Gỗ', 'Cung Săn', 'Trường Cung', 'Cung Thép', 'Cung Rồng'], wicon: 'bow',
  },
  mage: {
    name: 'Pháp Sư', icon: 'staff', color: '#7294ff',
    desc: 'Sát thương phép diện rộng. Mong manh nhưng sở hữu chiêu thức hủy diệt.',
    hp: 95, mp: 135, atk: 14, def: 1.5, speed: 152, mpRegen: 9.5, range: 'Phép thuật',
    skills: {
      q: { name: 'Băng Giá', cd: 8.5, mp: 28, icon: 'frost', desc: 'Sóng băng quanh người gây sát thương và làm chậm.' },
      e: { name: 'Thiên Lôi', cd: 11, mp: 36, icon: 'bolt', desc: 'Gọi 3 tia sét giáng xuống quanh con trỏ.' },
      r: { name: 'Thiên Thạch Tro Tàn', cd: 20, mp: 55, icon: 'meteor', desc: 'Tối thượng: Gọi thiên thạch khổng lồ thiêu rụi mục tiêu.' },
    },
    weapons: ['Gậy Gỗ', 'Trượng Tro', 'Quyền Trượng', 'Gậy Pha Lê', 'Trượng Rồng'], wicon: 'staff',
  },
};

const ENEMIES = {
  slime: { name: 'Slime Tro', hp: 26, dmg: 7, speed: 58, r: 11, aggro: 155, xp: 1, gold: [2, 5], lvl: [1, 3] },
  wolf: { name: 'Sói Xám', hp: 38, dmg: 10, speed: 112, r: 11, aggro: 215, xp: 1.5, gold: [3, 7], lvl: [3, 5] },
  bat: { name: 'Dơi Đầm Lầy', hp: 23, dmg: 8, speed: 126, r: 8, aggro: 245, xp: 1.35, gold: [3, 7], lvl: [4, 6] },
  skeleton: { name: 'Xương Cung Thủ', hp: 46, dmg: 12, speed: 70, r: 10, aggro: 275, xp: 1.85, gold: [5, 11], lvl: [6, 8] },
  golem: { name: 'Golem Đá', hp: 160, dmg: 26, speed: 46, r: 16, aggro: 215, xp: 4.5, gold: [18, 34], lvl: [8, 10] },
  boss: { name: 'Lãnh Chúa Tro', hp: 980, dmg: 18, speed: 74, r: 22, aggro: 430, xp: 65, gold: [240, 340], lvl: [12, 12] },
};

const ARMOR_NAMES = ['Áo Vải', 'Giáp Da', 'Giáp Xích', 'Giáp Thép', 'Giáp Rồng'];
const CHARM_NAMES = ['Nhẫn', 'Bùa Hộ Mệnh', 'Mặt Dây', 'Ấn Chú'];
const EPITHETS = ['của Tro Tàn', 'của Sói Đêm', 'của Bão Tố', 'của Bóng Tối', 'của Rồng Lửa', 'của Vì Sao', 'của Lãng Quên'];

const QUESTS = {
  q_slime: {
    name: 'Nỗi Lo Của Làng', giver: 'aldric', requires: [],
    offer: ['Ngươi đến đúng lúc, lữ khách. Lũ Slime Tro đang tràn ra từ khu rừng và phá hoại ruộng vườn của dân làng.', 'Hãy tiêu diệt 6 con Slime quanh làng. Mũi tên vàng trên người sẽ dẫn đường cho ngươi!'],
    hint: 'Tiêu diệt Slime Tro quanh làng Embervale.',
    done: ['Tuyệt vời! Ruộng vườn yên ổn rồi. Đây là phần thưởng xứng đáng của ngươi.'],
    obj: [{ type: 'kill', target: 'slime', n: 6, label: 'Diệt Slime Tro' }],
    reward: { xp: 95, gold: 50, item: { slot: 'weapon', ilvl: 2, rar: 1 } },
  },
  q_wolf: {
    name: 'Bầy Sói Đói', giver: 'aldric', requires: ['q_slime'],
    offer: ['Chuyện chưa dừng lại. Đàn sói xám đã xuất hiện dọc đường mòn phía ngoài và tấn công người đi đường.', 'Hãy săn 6 con Sói Xám. Chúng nhanh và hay lao tới — nhớ lăn né bằng Space!'],
    hint: 'Săn Sói Xám ngoài vùng rừng xa hơn.',
    done: ['Bầy sói đã tan rã. Cả làng nợ ngươi một ân tình lớn.'],
    obj: [{ type: 'kill', target: 'wolf', n: 6, label: 'Săn Sói Xám' }],
    reward: { xp: 270, gold: 95, item: { slot: 'armor', ilvl: 4, rar: 2 } },
  },
  q_herb: {
    name: 'Cỏ Huyết Đầm Lầy', giver: 'mira', requires: ['q_slime'],
    offer: ['Ta là Mira, thầy thuốc của làng. Dân làng đang đổ bệnh vì một thứ bụi độc lạ tràn từ phía Nam.', 'Thuốc giải cần Cỏ Huyết mọc ở Đầm Lầy Sương Độc, phía Đông Nam. Hãy hái giúp ta 4 cây nhé!'],
    hint: 'Hái Cỏ Huyết (hoa đỏ phát sáng) trong Đầm Lầy phía Đông Nam.',
    done: ['Cỏ Huyết đây rồi! Cảm ơn ngươi, ta sẽ pha thuốc ngay. Hãy nhận lấy báu vật này.'],
    obj: [{ type: 'collect', target: 'herb', n: 4, label: 'Hái Cỏ Huyết' }],
    reward: { xp: 310, gold: 90, mp: 2, item: { slot: 'charm', ilvl: 5, rar: 2 } },
  },
  q_boss: {
    name: 'Lãnh Chúa Tro', giver: 'aldric', requires: ['q_wolf', 'q_herb'],
    offer: ['Ngươi đã chứng tỏ bản lĩnh. Giờ là lúc nói ra sự thật: mọi tai họa bắt nguồn từ Hầm Ngục Tro Tàn ở Đông Bắc.', 'Lãnh Chúa Tro, vị hiệp sĩ bị nguyền rủa, đã thức dậy và đánh thức cả đạo quân xương. Hãy chấm dứt hắn.', 'Ghé Lò Rèn Borin cường hóa trang bị, mang đủ thuốc rồi đi theo con đường mòn lên Đông Bắc!'],
    hint: 'Theo đường mòn lên Đông Bắc, vào Hầm Ngục Tro Tàn và hạ Lãnh Chúa Tro.',
    done: ['Ngươi... đã làm được! Embervale sẽ khắc ghi tên ngươi mãi mãi, người anh hùng của chúng ta!'],
    obj: [{ type: 'boss', target: 'boss', n: 1, label: 'Hạ gục Lãnh Chúa Tro' }],
    reward: { xp: 1600, gold: 550, item: { slot: 'weapon', ilvl: 12, rar: 4 } },
  },
};

const NPCS = {
  aldric: { name: 'Trưởng Làng Aldric', role: 'quest', body: '#7c4c94', hair: '#e4e0d8', hat: 'none', beard: true, cloak: '#4e2d62', lines: ['Cầu cho ngọn lửa Embervale luôn cháy sáng, lữ khách.', 'Hầm ngục phía Đông Bắc... đã bao năm không ai dám bước vào.'] },
  borin: { name: 'Thợ Rèn Borin', role: 'shop', body: '#8f5829', hair: '#4a2e14', hat: 'none', apron: true, lines: ['Thép tốt không bao giờ phản bội chủ nhân. Muốn mua đồ hay cường hóa cứ nói!', 'Đứng cạnh lửa trại trong làng giúp ngươi hồi sức nhanh lắm đấy.'] },
  mira: { name: 'Thầy Thuốc Mira', role: 'quest', body: '#3c9b78', hair: '#92402c', hat: 'hood', cloak: '#25614b', lines: ['Ngươi bị thương à? Để ta chữa lành miễn phí cho.', 'Đầm Lầy Sương Độc ẩm ướt lắm, nhớ mang theo bình máu!'] },
  rowan: { name: 'Lữ Khách Rowan', role: 'talk', body: '#465e8f', hair: '#2a2626', hat: 'cap', cloak: '#2d3f64', lines: ['Phía sau cánh cửa đá này là Hầm Ngục Tro Tàn. Tiếng gầm vẫn vọng ra mỗi đêm...', 'Hãy chắc rằng ngươi đã có vũ khí cường hóa và vài bình máu trước khi tiến sâu.', 'Golem Đá rất chậm nhưng cú đập của chúng chấn động cả căn phòng!'] },
};

const ZONE_NAMES = ['Rừng Thì Thầm', 'Đầm Lầy Sương Độc', 'Hầm Ngục Tro Tàn', 'Làng Embervale'];
const SLOT_LABELS = { weapon: 'Vũ khí', armor: 'Giáp', charm: 'Bùa chú' };
