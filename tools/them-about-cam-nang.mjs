// Article.about cho 19 bai cam nang ve MOT diem tham quan (chu site 04-12-2026, sau khi soi theo bai
// "Schema Person / Profile page": tac gia = quan, CHU THE bai = diem tham quan -> khai bang about; nguoi
// duoc nhac toi trong bai (vua Bao Dai o bai Dinh Bao Dai) -> mentions, khong phai author).
// Kem: bo WebPage.about -> #restaurant o trang chinh sach bao mat / dieu khoan (VI + EN; 5 ban dich dung lai
// tu ban VI) — trang do noi ve cach xu ly du lieu, khong "ve quan"; quan da la publisher.
//
// sameAs chi gan khi Wikidata co muc dung dia diem do (toa do trong vung Da Lat, nhan / mo ta khop) — soat
// 04-12-2026 bang API wbsearchentities + wbgetentities. Khong co muc thi chi khai @type + name.
// Trang VI: name tieng Viet theo bang thuat ngu tools/dich/HUONG-DAN.md muc 7 -> tools/dich tach thanh doan
// "ld"; ban dich ten 5 thu tieng lay dung bang do (DICH ben duoi), --kho ghi vao kho.
// Trang EN: name tieng Anh nhu trong bai EN + alternateName tieng Viet (trang EN khong qua tools/dich).
// Khong doi chu hien thi -> khong nang dateModified.
//
// 04-12-2026 (lan 2, soi theo bai "Primary Keyword / Search Intent / Entity": moi URL phai xac lap thuc the):
// them 24 bai chu de con thieu about — bai ve Da Lat noi chung -> about Da Lat (Q25281); bai mua le -> about
// le / su kien + Da Lat; bai dich vu (cum loai dich-vu, than bai tu khai quan 12–31 lan) -> about Da Lat +
// mentions #restaurant (tham chieu @id). Le / su kien khai @type Thing + sameAs, KHONG dung Festival / Event:
// Google doc Event long ben trong va doi startDate / location (quan khong to chuc cac su kien do).
// Thuc the tung URL khai o tools/cum-chu-de.json muc "trang"; tools/vai-tro-trang.mjs muc 8 kiem khop.
//
// Chay:  node tools/them-about-cam-nang.mjs              chi kiem
//        node tools/them-about-cam-nang.mjs --write      ghi trang VI/EN
//        node tools/dich/tach.mjs && node tools/them-about-cam-nang.mjs --kho    ghi ban dich ten vao kho
//        node tools/dich/dung.mjs -> cache-bust --write -> csp-hash --write -> kiem-schema -> kiem-sitemap --sua
import fs from 'node:fs';
import path from 'node:path';
import { maDoan } from './dich/doan.mjs';

const ROOT = process.cwd();
const GHI = process.argv.includes('--write');
const KHO = process.argv.includes('--kho');
const WD = (q) => `https://www.wikidata.org/wiki/${q}`;
const VIWIKI = (t) => `https://vi.wikipedia.org/wiki/${encodeURI(t.replace(/ /g, '_'))}`;
const ENWIKI = (t) => `https://en.wikipedia.org/wiki/${encodeURI(t.replace(/ /g, '_'))}`;

// Ten dia danh 5 thu tieng: dung bang thuat ngu HUONG-DAN.md muc 7 (ru viet hoa chu dau vi dung mot minh).
const DICH = {
  'Chùa Linh Phước': ['灵福寺', '린푸억 사원', 'リンフオック寺', 'Пагода Линьфуок', 'วัดลินห์เฟือก'],
  'Cổng Trời Bali': ['巴厘天空之门', '발리 하늘문', 'バリの天空の門', '«Небесные врата Бали»','ประตูสวรรค์บาหลี'],
  'Dalat Fairytale Land': ['Dalat Fairytale Land', 'Dalat Fairytale Land', 'Dalat Fairytale Land', 'Dalat Fairytale Land', 'Dalat Fairytale Land'],
  'Đèo Prenn': ['普伦山口', '프렌 고개', 'プレン峠', 'Перевал Пренн', 'ช่องเขาเพรนน์'],
  'Dinh I': ['一号宫', '제1별궁', '第1離宮', 'Резиденция I', 'ตำหนักที่ 1'],
  'Dinh III': ['三号宫', '제3별궁', '第3離宮', 'Резиденция III', 'ตำหนักที่ 3'],
  'Bảo Đại': ['Bảo Đại', 'Bảo Đại', 'Bảo Đại', 'Bảo Đại', 'Bảo Đại'],
  'Núi Langbiang': ['朗边山', '랑비앙산', 'ランビアン山', 'Гора Лангбианг', 'ภูเขาลังเบียง'],
  'Đồi Robin': ['罗宾山', '로빈 언덕', 'ロビンの丘', 'Холм Робин', 'เนินเขาโรบิน'],
  'Đường hầm điêu khắc': ['雕刻隧道', '조각 터널', '彫刻トンネル', 'Скульптурный туннель', 'อุโมงค์ประติมากรรม'],
  'Ga Đà Lạt': ['大叻火车站', '달랏 기차역', 'ダラット駅', 'Вокзал Далата', 'สถานีรถไฟดาลัด'],
  'Cao đẳng Sư phạm Đà Lạt': ['大叻师范学院', '달랏 사범대학', 'ダラット師範大学', 'Далатский педагогический колледж', 'วิทยาลัยครุศาสตร์ดาลัด'],
  'Hồ Than Thở': ['叹息湖', '탄터 호수', 'タントー湖', 'Озеро Тхантхо', 'ทะเลสาบทานเทอ'],
  'Hồ Tuyền Lâm': ['泉林湖', '뚜옌럼 호수', 'トゥエンラム湖', 'Озеро Туенлам', 'ทะเลสาบเตวี่ยนเลิม'],
  'Hồ Xuân Hương': ['春香湖', '쑤언흐엉 호수', 'スアンフーン湖', 'Озеро Суанхыонг', 'ทะเลสาบซวนเฮือง'],
  'Thác Datanla': ['达坦拉瀑布', '다딴라 폭포', 'ダタンラの滝', 'Водопад Датанла', 'น้ำตกดาตันลา'],
  'Thung lũng Tình Yêu': ['爱情谷', '사랑의 계곡', '愛の谷', 'Долина любви', 'หุบเขาแห่งความรัก'],
  'Nhà thờ Con Gà': ['公鸡教堂', '닭 성당', '鶏の教会', 'Петушиный собор', 'โบสถ์ไก่'],
  'Quảng trường Lâm Viên': ['林园广场', '럼비엔 광장', 'ラムヴィエン広場', 'Площадь Ламвьен', 'จัตุรัสเลิมเวียน'],
  'Thiền viện Trúc Lâm': ['竹林禅院', '쭉럼 선원', 'チュックラム禅院', 'Дзен-монастырь Чуклам', 'วัดเซนจุ๊กเลิม'],
  'Wonderland Đà Lạt': ['大叻 Wonderland', 'Wonderland 달랏', 'Wonderland ダラット', 'Wonderland в Далате', 'Wonderland ดาลัด'],
  // 04-12 lan 2: bang thuat ngu muc 7 (Da Lat, cho dem, Tet) + chu da dung trong ban dich bai thang 12 (Festival Hoa)
  'Đà Lạt': ['大叻', '달랏', 'ダラット', 'Далат', 'ดาลัด'],
  // 01-01-2027: dia danh nho giu tieng Viet theo bang thuat ngu muc 7
  'Trại Mát': ['Trại Mát', 'Trại Mát', 'Trại Mát', 'Trại Mát', 'Trại Mát'],
  'Xóm Lèo': ['Xóm Lèo', 'Xóm Lèo', 'Xóm Lèo', 'Xóm Lèo', 'Xóm Lèo'],
  'Taxi': ['出租车', '택시', 'タクシー', 'Такси', 'แท็กซี่'],
  'Sân bay Liên Khương': ['莲姜机场', '리엔크엉 공항', 'リエンクオン空港', 'Аэропорт Льенкхыонг', 'สนามบินเลียนเคือง'],
  'Thời tiết Đà Lạt': ['大叻天气', '달랏 날씨', 'ダラットの天気', 'Погода в Далате', 'อากาศดาลัด'],
  'Làng Cù Lần': ['Cù Lần 村', 'Cù Lần 마을', 'Cù Lần 村', 'Деревня Cù Lần', 'หมู่บ้านกู่เลิน (Cù Lần)'],
  'Vườn hoa thành phố Đà Lạt': ['大叻城市花园', '달랏 꽃 정원', 'ダラット花園', 'Городской цветочный сад Далата', 'สวนดอกไม้เมืองดาลัด'],
  'Đồi chè Cầu Đất': ['Cầu Đất 茶山', 'Cầu Đất 차밭', 'Cầu Đất の茶畑', 'Чайные холмы Cầu Đất', 'ไร่ชา Cầu Đất'],
  'Khu vui chơi trẻ em': ['儿童游乐场所', '아이와 가볼 만한 곳', '子ども向けの遊び場', 'Места для отдыха с детьми', 'ที่เที่ยวสำหรับเด็ก'],
  'Chi phí du lịch': ['旅行费用', '여행 경비', '旅行費用', 'Расходы на поездку', 'ค่าใช้จ่ายในการเที่ยว'],
  'Mai anh đào': ['越南樱花', '마이안다오 (베트남 벚꽃)', 'ベトナム桜（マイアンダオ）', 'вьетнамская сакура', 'ซากุระเวียดนาม'],
  'Lẩu cá tầm': ['鲟鱼火锅', '철갑상어 전골', 'チョウザメ鍋', 'Хотпот из осетра', 'หม้อไฟปลาสเตอร์เจียน'],
  'Chợ đêm Đà Lạt': ['大叻夜市', '달랏 야시장', 'ダラット・ナイトマーケット', 'Ночной рынок Далата', 'ตลาดกลางคืนดาลัด'],
  'Festival Hoa Đà Lạt': ['大叻花卉节', '달랏 꽃 축제', 'ダラット花祭り', 'Фестиваль цветов Далата', 'เทศกาลดอกไม้ดาลัด'],
  'Giáng sinh': ['圣诞节', '크리스마스', 'クリスマス', 'Рождество', 'คริสต์มาส'],
  'Giao thừa': ['跨年夜', '새해 전야', '大晦日', 'Канун Нового года', 'คืนส่งท้ายปีเก่า'],
  'Tết Nguyên đán': ['春节', '베트남 설(뗏)', 'テト（旧正月）', 'Тэт (Лунный Новый год)', 'เทศกาลเต๊ด (ตรุษญวน)'],
};
const MA = ['zh', 'ko', 'ja', 'ru', 'th'];

// Mot the (thuc the duoc noi toi). sameAs rong = Wikidata khong co muc dung dia diem do.
const the = (loai, vi, en, sameAs = [], them = {}) => ({ loai, vi, en, sameAs, them });
// Tham chieu tran toi node Restaurant (node day du o trang chu + /duong-di/) — khong co chu nao can dich
const QUAN = { id: 'https://xomleo.vn/#restaurant', vi: '#restaurant', sameAs: [] };
const BAI = {
  'chua-linh-phuoc-toa-do-tam-linh-doc-dao': { about: [the('BuddhistTemple', 'Chùa Linh Phước', 'Linh Phuoc Pagoda', [WD('Q10748461'), VIWIKI('Chùa Linh Phước'), ENWIKI('Linh Phước Temple')])] },
  'cong-troi-bali-da-lat-diem-goc-song-ao-dep-tua-bali': { about: [the('TouristAttraction', 'Cổng Trời Bali', 'Heaven’s Gate Bali')] },
  'dalat-fairytale-land-bo-tui-kinh-nghiem-vui-choi': { about: [the('TouristAttraction', 'Dalat Fairytale Land', 'Dalat Fairytale Land')] },
  'deo-prenn-da-lat-cung-duong-quyen-ru': { about: [the('TouristAttraction', 'Đèo Prenn', 'Prenn Pass', [WD('Q10840550'), VIWIKI('Đèo Prenn')])] },
  'dinh-bao-dai-da-lat-di-tich-kien-truc-dac-sac': {
    about: [
      the('LandmarksOrHistoricalBuildings', 'Dinh I', 'Bao Dai Palace I', [WD('Q10755586'), VIWIKI('Dinh I')]),
      the('LandmarksOrHistoricalBuildings', 'Dinh III', 'Bao Dai Palace III', [WD('Q10755588'), VIWIKI('Dinh III'), ENWIKI('Dinh III')]),
    ],
    mentions: [the('Person', 'Bảo Đại', 'Bảo Đại', [WD('Q223771'), VIWIKI('Bảo Đại'), ENWIKI('Bảo Đại')])],
  },
  'dinh-langbiang': { about: [the('Mountain', 'Núi Langbiang', 'Langbiang Peak', [WD('Q3217169'), VIWIKI('Núi Langbiang')])] },
  'doi-robin-ngam-toan-canh-da-lat-mong-mo-tu-tren-cao': { about: [the('TouristAttraction', 'Đồi Robin', 'Robin Hill')] },
  'duong-ham-dieu-khac-tuyet-tac-kien-truc': { about: [the('TouristAttraction', 'Đường hầm điêu khắc', 'Sculpture Tunnel', [WD('Q56084745')])] },
  'ga-xe-lua-da-lat-goc-song-ao-co-kinh-bac-nhat-da-lat': { about: [the('TrainStation', 'Ga Đà Lạt', 'Da Lat Train Station', [WD('Q3096348'), VIWIKI('Ga Đà Lạt'), ENWIKI('Da Lat station')])] },
  'kham-pha-cao-dang-su-pham-da-lat-kien-truc-co': { about: [the('CollegeOrUniversity', 'Cao đẳng Sư phạm Đà Lạt', 'Da Lat Pedagogical College', [WD('Q10828808'), VIWIKI('Trường Cao đẳng Đà Lạt'), ENWIKI('Lycée Yersin')])] },
  'kham-pha-ho-than-tho-da-lat-canh-dep-va-trai-nghiem': { about: [the('LakeBodyOfWater', 'Hồ Than Thở', 'Lake of Sighs', [WD('Q10772002'), VIWIKI('Hồ Than Thở')])] },
  'kham-pha-ho-tuyen-lam': { about: [the('LakeBodyOfWater', 'Hồ Tuyền Lâm', 'Tuyen Lam Lake', [WD('Q10772031'), VIWIKI('Hồ Tuyền Lâm'), ENWIKI('Tuyền Lâm Lake')])] },
  'kham-pha-ho-xuan-huong-da-lat-kem-review-chi-tiet': { about: [the('LakeBodyOfWater', 'Hồ Xuân Hương', 'Xuan Huong Lake', [WD('Q10772055'), VIWIKI('Hồ Xuân Hương (hồ nước)'), ENWIKI('Xuân Hương Lake')])] },
  'kham-pha-thac-datanla-da-lat-thien-duong-phieu-luu': { about: [the('Waterfall', 'Thác Datanla', 'Datanla Waterfall', [WD('Q10825643'), VIWIKI('Thác Datanla')])] },
  'kham-pha-thung-lung-tinh-yeu-2025': { about: [the('TouristAttraction', 'Thung lũng Tình Yêu', 'Valley of Love', [WD('Q10825388'), VIWIKI('Thung lũng Tình Yêu')])] },
  'nha-tho-con-ga': { about: [the('CatholicChurch', 'Nhà thờ Con Gà', 'Chicken Church', [WD('Q10800904'), VIWIKI('Nhà thờ chính tòa Đà Lạt'), ENWIKI('St. Nicholas Cathedral, Da Lat')])] },
  'quang-truong-lam-vien-bieu-tuong-doc-dao-giua-da-lat': { about: [the('TouristAttraction', 'Quảng trường Lâm Viên', 'Lam Vien Square', [WD('Q56072444'), VIWIKI('Quảng trường Lâm Viên'), ENWIKI('Lam Vien Square')])] },
  'thien-vien-truc-lam': { about: [the('BuddhistTemple', 'Thiền viện Trúc Lâm', 'Truc Lam Zen Monastery', [WD('Q7847137'), VIWIKI('Thiền viện Trúc Lâm Đà Lạt'), ENWIKI('Trúc Lâm Monastery of Da Lat')])] },
  'wonderland-da-lat-dia-diem-vui-choi-song-ao-hot-nhat': { about: [the('TouristAttraction', 'Wonderland Đà Lạt', 'Wonderland Da Lat')] },
  ...BAI_CHU_DE(),
};

// 04-12 lan 2 — thuc the chu de (Wikidata soat 04-12: Q25281 toa do 11.94,108.44; Q16976122 P31 festival;
// Q19809 Christmas; Q11269 New Year's Eve 31/12; Q912988 Tet). "Cho dem Da Lat" khong co muc rieng (Q10748819 la
// toa nha Cho Da Lat) -> chi khai ten.
function BAI_CHU_DE() {
  const DL = the('City', 'Đà Lạt', 'Da Lat', [WD('Q25281'), VIWIKI('Đà Lạt'), ENWIKI('Da Lat')]);
  const GS = the('Thing', 'Giáng sinh', 'Christmas', [WD('Q19809'), VIWIKI('Lễ Giáng sinh'), ENWIKI('Christmas')]);
  const FH = the('Thing', 'Festival Hoa Đà Lạt', 'Da Lat Flower Festival', [WD('Q16976122'), VIWIKI('Festival Hoa Đà Lạt'), ENWIKI('Dalat Flower Festival')]);
  const GT = the('Thing', 'Giao thừa', 'New Year’s Eve', [WD('Q11269'), VIWIKI('Giao thừa'), ENWIKI('New Year\'s Eve')]);
  const TET = the('Thing', 'Tết Nguyên đán', 'Tết', [WD('Q912988'), VIWIKI('Tết Nguyên Đán'), ENWIKI('Tết')]);
  const CHO_DEM = the('TouristAttraction', 'Chợ đêm Đà Lạt', 'Da Lat Night Market');
  const o = {};
  for (const s of ['kham-pha-da-lat-2-ngay-1-dem', 'cam-nang-du-lich-da-lat', 'da-lat-choi-o-dau-kham-pha-10-diem-den-hap-dan-nhat',
    'da-lat-ve-dem-top-nhung-noi-phai-den', 'goi-y-homestay-da-lat-cho-chuyen-di-3-ngay-2-dem', 'kham-pha-da-lat-thanh-pho-suong-mu',
    'mon-ngon-da-lat', 'quan-ca-phe-dep-o-da-lat', 'thang-3-da-lat-co-gi', 'top-11-dia-diem-chill-o-da-lat-de-thu-gian',
    'top-30-dia-diem-an-sang-o-da-lat', 'top-5-canh-dong-hoa-cam-tu-cau-da-lat']) o[s] = { about: [DL] };
  o['kham-pha-cho-dem-da-lat'] = { about: [CHO_DEM] };
  // 01-01-2027: bai trung tam khu Trai Mat — Wikidata chua soat muc rieng cho hai dia danh nay nen chi khai ten
  o['trai-mat-da-lat-co-gi'] = { about: [the('Place', 'Trại Mát', 'Trai Mat'), the('Place', 'Xóm Lèo', 'Xom Leo'), DL], mentions: [QUAN] };
  // 01-01-2027: mon an khong co muc Wikidata rieng nen chi khai ten
  o['lau-ca-tam-da-lat'] = { about: [the('Thing', 'Lẩu cá tầm', 'Sturgeon hot pot'), DL], mentions: [QUAN] };
  // 02-01-2027: loai cay, chi khai ten
  o['taxi-grab-thue-xe-da-lat'] = { about: [the('Thing', 'Taxi', 'Taxi'), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), the('Airport', 'Sân bay Liên Khương', 'Lien Khuong Airport'), QUAN] };
  o['khu-vui-choi-tre-em-da-lat'] = { about: [the('Thing', 'Khu vui chơi trẻ em', 'Places for children'), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), the('Waterfall', 'Thác Datanla', 'Datanla Waterfall', [WD('Q10825643'), VIWIKI('Thác Datanla')]), QUAN] };
  o['doi-che-cau-dat-da-lat'] = { about: [the('TouristAttraction', 'Đồi chè Cầu Đất', 'Cau Dat Tea Hill'), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), QUAN] };
  // 02-01-2027: ma Wikidata soat theo toa do va trang Wikipedia tieng Viet
  o['lang-cu-lan-da-lat'] = { about: [the('TouristAttraction', 'Làng Cù Lần', 'Cu Lan Village', [WD('Q16481192'), VIWIKI('Làng Cù Lần')]), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), QUAN] };
  o['vuon-hoa-thanh-pho-da-lat'] = { about: [the('TouristAttraction', 'Vườn hoa thành phố Đà Lạt', 'Da Lat Flower Garden', [WD('Q10752061'), VIWIKI('Vườn hoa thành phố Đà Lạt')]), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), QUAN] };
  o['thoi-tiet-da-lat'] = { about: [the('Thing', 'Thời tiết Đà Lạt', 'Da Lat weather'), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), QUAN] };
  o['chi-phi-du-lich-da-lat'] = { about: [the('Thing', 'Chi phí du lịch', 'Travel cost'), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), QUAN] };
  o['mai-anh-dao-da-lat'] = { about: [the('Thing', 'Mai anh đào', 'Da Lat cherry blossom'), DL], mentions: [the('Place', 'Trại Mát', 'Trai Mat'), QUAN] };
  o['da-lat-thang-12-giang-sinh'] = { about: [DL, GS, FH] };
  o['noel-da-lat'] = { about: [GS, DL] };
  o['countdown-da-lat'] = { about: [GT, DL] };
  o['quan-an-da-lat-mo-cua-tet'] = { about: [TET, DL], mentions: [QUAN] };
  for (const s of ['quan-nuong-da-lat-tiem-nuong-va-chill-xom-leo', 'dat-tiec-sinh-nhat-o-da-lat', 'quan-nuong-da-lat-cho-nhom-dong',
    'thuc-don-nhau-da-lat', 'chi-phi-an-uong-o-da-lat', 'chon-quan-nuong-da-lat', 'dat-ban-truoc-o-da-lat-co-can-khong', 'viec-lam-da-lat-khong-can-kinh-nghiem']) o[s] = { about: [DL], mentions: [QUAN] };
  return o;
}

// Trang chinh sach / dieu khoan: bo WebPage.about -> #restaurant
const BO_ABOUT = ['chinh-sach-bao-mat', 'dieu-khoan-su-dung', 'en/privacy-policy', 'en/terms-of-use'];

let loi = 0;
const bao = (s) => { console.log(`  ! ${s}`); loi++; };
const conCho = (v) => typeof v === 'string';

function nut(t, en) {
  if (t.id) return { '@id': t.id };
  const o = { '@type': t.loai, name: en ? t.en : t.vi };
  if (en && t.en !== t.vi) o.alternateName = t.vi;
  Object.assign(o, t.them);
  if (t.sameAs.length) o.sameAs = t.sameAs.length === 1 ? t.sameAs[0] : t.sameAs;
  return o;
}
const giaTri = (ds, en) => (ds.length === 1 ? nut(ds[0], en) : ds.map((t) => nut(t, en)));
// ind = thut le cap ngoai cung cua khoi (trang cu 2 dau cach, bai sinh bang tao-bai-nhap 1 dau cach)
const khoiJson = (khoa, v, eol, ind = '  ') => `${ind}"${khoa}": ${JSON.stringify(v, null, ind.length).split('\n').map((l, i) => (i ? ind + l : l)).join(eol)},${eol}`;
const RE_LD = /(<script[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g;

function themVaoTrang(file, muc, en) {
  const f = path.join(ROOT, file, 'index.html');
  if (!fs.existsSync(f)) return bao(`${file}: khong co file`);
  const s = fs.readFileSync(f, 'utf8');
  const eol = s.includes('\r\n') ? '\r\n' : '\n';
  let gap = 0, daCo = 0, moi = s;
  moi = s.replace(RE_LD, (all, mo, body, dong) => {
    let j; try { j = JSON.parse(body); } catch { return all; }
    if (j['@type'] !== 'Article') return all;
    gap++;
    if (j.about || j.mentions) { daCo++; return all; }
    const ind = (body.match(/\n( +)"@type":/) || [])[1];
    if (!ind) { bao(`${file}: khong do duoc thut le khoi Article`); return all; }
    const moc = `${eol}${ind}"author": {`;
    if (body.split(moc).length !== 2) { bao(`${file}: khong thay dung mot "author" cap ngoai cung`); return all; }
    let chen = khoiJson('about', giaTri(muc.about, en), eol, ind);
    if (muc.mentions) chen += khoiJson('mentions', giaTri(muc.mentions, en), eol, ind);
    const body2 = body.replace(moc, `${eol}${chen}${ind}"author": {`);
    let j2; try { j2 = JSON.parse(body2); } catch (e) { bao(`${file}: JSON hong sau khi chen: ${e.message}`); return all; }
    if (JSON.stringify(j2.about) !== JSON.stringify(giaTri(muc.about, en)) || !j2.author) { bao(`${file}: kiem lai about lech`); return all; }
    return mo + body2 + dong;
  });
  if (gap !== 1) return bao(`${file}: ${gap} khoi Article (can dung 1)`);
  if (daCo) { console.log(`  = ${file}: da co about, bo qua`); return; }
  if (moi === s) return;
  console.log(`  + ${file}: about ${muc.about.map((t) => (en ? t.en : t.vi)).join(' + ')}${muc.mentions ? ` · mentions ${muc.mentions.map((t) => t.vi).join(', ')}` : ''} · sameAs ${muc.about.reduce((a, t) => a + t.sameAs.length, 0)}`);
  if (GHI) fs.writeFileSync(f, moi);
}

function boAbout(file) {
  const f = path.join(ROOT, file, 'index.html');
  const s = fs.readFileSync(f, 'utf8');
  const eol = s.includes('\r\n') ? '\r\n' : '\n';
  const cu = `},${eol}  "about": {${eol}    "@id": "https://xomleo.vn/#restaurant"${eol}  }${eol}}`;
  const n = s.split(cu).length - 1;
  if (n === 0 && !s.includes('"about"')) { console.log(`  = ${file}: da bo about`); return; }
  if (n !== 1) return bao(`${file}: gap ${n} cho about (can 1)`);
  const moi = s.replace(cu, `}${eol}}`);
  for (const m of moi.matchAll(RE_LD)) { try { JSON.parse(m[2]); } catch (e) { return bao(`${file}: JSON hong sau khi bo: ${e.message}`); } }
  console.log(`  - ${file}: bo WebPage.about`);
  if (GHI) fs.writeFileSync(f, moi);
}

// Kiem du lieu: khong con mau cho, ten VI nao cung co ban dich
for (const [slug, muc] of Object.entries(BAI)) {
  for (const t of [...muc.about, ...(muc.mentions || [])]) {
    if (t.id) continue; // tham chieu @id, khong co ten can dich
    if (conCho(t.sameAs)) bao(`${slug}: ${t.vi} chua dien sameAs (${t.sameAs})`);
    if (!DICH[t.vi]) bao(`${slug}: ${t.vi} chua co ban dich ten trong DICH`);
  }
}

if (KHO) {
  const { doan } = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/dich/nguon.json'), 'utf8'));
  const ten = new Set(Object.values(BAI).flatMap((m) => [...m.about, ...(m.mentions || [])]).filter((t) => !t.id).map((t) => t.vi));
  for (const [k, ma] of MA.entries()) {
    const f = path.join(ROOT, 'tools/dich/kho', `${ma}.json`);
    const kho = JSON.parse(fs.readFileSync(f, 'utf8'));
    let them = 0, coSan = 0, khongTach = 0;
    for (const t of ten) {
      const id = maDoan(t);
      if (!doan[id]) { khongTach++; continue; } // tach khong lay chuoi nay (trung doan hien thi) -> dung tu lo
      if (id in kho) { coSan++; continue; }
      kho[id] = DICH[t][k]; them++;
    }
    const sapXep = Object.fromEntries(Object.keys(kho).sort().map((x) => [x, kho[x]]));
    fs.writeFileSync(f, JSON.stringify(sapXep, null, 1) + '\n');
    console.log(`kho ${ma}: +${them}, co san ${coSan}, khong tach rieng ${khongTach}`);
  }
} else if (!loi) {
  for (const [slug, muc] of Object.entries(BAI)) { themVaoTrang(slug, muc, false); themVaoTrang(`${slug}-en`, muc, true); }
  for (const f of BO_ABOUT) boAbout(f);
}
console.log(loi ? `\nLOI: ${loi} — chua ghi gi` : GHI ? '\nDa ghi.' : KHO ? '' : '\nChua ghi gi (them --write).');
if (loi) process.exitCode = 1;
