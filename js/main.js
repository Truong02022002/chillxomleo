// --- Tracking Traffic Source ---
function captureTrafficSource() {
  const urlParams = new URLSearchParams(window.location.search);
  const ua = navigator.userAgent || '';

  // Trợ lý AI: nhận cả tên miền referrer lẫn giá trị utm_source mà nền tảng tự gắn
  // (ChatGPT gắn utm_source=chatgpt.com vào link). Chung tiền tố "AI: " để lọc một lần.
  // AI Overviews / AI Mode gửi referrer google.com nên vẫn tính là "Google Search".
  const aiAssistant = (value) => {
    const v = String(value || '').toLowerCase().replace(/^www\./, '');
    if (!v) return '';
    for (const [name, hosts] of [
      ['ChatGPT',    ['chatgpt.com', 'chat.openai.com']],
      ['Gemini',     ['gemini.google.com', 'bard.google.com']],
      ['NotebookLM', ['notebooklm.google.com']],
      ['Perplexity', ['perplexity.ai']],
      ['Claude',     ['claude.ai']],
      ['Copilot',    ['copilot.microsoft.com']],
      ['DeepSeek',   ['deepseek.com']],
      ['Grok',       ['grok.com']],
      ['Meta AI',    ['meta.ai']],
      ['Mistral',    ['chat.mistral.ai']],
      ['Qwen',       ['chat.qwen.ai']],
      ['Kimi',       ['kimi.com', 'kimi.moonshot.cn']],
    ]) {
      if (v === name.toLowerCase() || hosts.some((h) => v === h || v.endsWith('.' + h))) return 'AI: ' + name;
    }
    return '';
  };

  // Trang khách vào đầu tiên, gom về bộ từ cố định (xem nhánh UTM bên dưới).
  const trangVao = (duong) => {
    const p = String(duong || '/').toLowerCase().replace(/index\.html$/, '');
    if (p === '/' || p === '/en/' || p === '/en') return 'trang_chu';
    if (p.startsWith('/menu')) return 'menu';
    if (p.startsWith('/duong-di') || p.startsWith('/en/directions')) return 'duong_di';
    if (p.startsWith('/blog')) return 'blog';
    if (/^\/(ve-chung-toi|about)/.test(p)) return 'gioi_thieu';
    return 'bai_viet';
  };

  // 1. UTM Parameters (highest priority — campaign tag chủ động)
  if (urlParams.get('utm_source')) {
    if (urlParams.get('utm_medium'))   sessionStorage.setItem('xomleo_utm_medium',   urlParams.get('utm_medium'));
    if (urlParams.get('utm_campaign')) sessionStorage.setItem('xomleo_utm_campaign', urlParams.get('utm_campaign'));
    if (urlParams.get('utm_term'))     sessionStorage.setItem('xomleo_utm_term',     urlParams.get('utm_term'));
    if (urlParams.get('utm_content'))  sessionStorage.setItem('xomleo_utm_content',  urlParams.get('utm_content'));
    // Lượt bấm quảng cáo trên AI không phải lượt AI trích dẫn: OpenAI tự gắn `oppref`
    // vào mọi lượt bấm quảng cáo ChatGPT (mở ở Việt Nam từ 23-09-2026), còn mẫu UTM hay
    // dùng là utm_source=chatgpt&utm_medium=cpc. Trước 05-10-2026 cả hai bị ghi "AI:
    // ChatGPT", quảng cáo lẫn vào số trích dẫn tự nhiên. Quảng cáo thì đi tiếp xuống
    // nhãn "<trang vào>/<utm_source>" như mọi chiến dịch khác, medium giữ ở cột riêng.
    const quangCao = /^(cpc|ppc|cpm|paid)/i.test(urlParams.get('utm_medium') || '') ||
      ['oppref', 'gclid', 'gbraid', 'wbraid', 'msclkid', 'ttclid'].some((k) => urlParams.get(k));
    const aiUtm = aiAssistant(urlParams.get('utm_source'));
    if (aiUtm && !quangCao) return aiUtm;
    // "<trang vào>/<utm_source>", ví dụ "menu/google_maps": GBP có 3 nút cùng một
    // UTM (Trang web, Thực đơn, Đặt chỗ) nên phải biết khách bấm nút nào. KHÔNG ghép
    // medium vào đây — medium đã có cột riêng, trước 19-09-2026 ghép vào thì Apps
    // Script nối thêm lần nữa thành "organic / organic". Tên trang lấy từ bộ từ cố
    // định, không lấy slug bài hay utm_content: hệ thống quản lý quán gom nguồn bằng
    // regex trên cả chuỗi (facebook|tiktok|google...), chữ tự do lọt vào sẽ xếp sai nhóm.
    return trangVao(window.location.pathname) + '/' + urlParams.get('utm_source');
  }

  // 2. Click-ID parameters (link qua tracker/redirect thường mất referrer nhưng giữ click-id)
  // KHÔNG có fbclid ở đây: Facebook gắn fbclid vào MỌI link đi ra (bài đăng thường
  // của Fanpage, Messenger, Instagram), không riêng quảng cáo. Trước 19-09-2026 nó
  // bị ghi thành 'Facebook Ads' nên cột nguồn trong sheet đặt bàn thổi phồng quảng
  // cáo. Muốn tách quảng cáo Facebook thì gắn UTM cho link quảng cáo (tools/do-luong.md).
  if (urlParams.get('ttclid'))  return 'TikTok Ads';
  if (urlParams.get('gclid') || urlParams.get('gbraid') || urlParams.get('wbraid')) return 'Google Ads';
  if (urlParams.get('msclkid')) return 'Bing Ads';
  if (urlParams.get('oppref'))  return 'ChatGPT Ads';
  if (urlParams.get('zarsrc') || urlParams.get('zalo_source')) return 'Zalo';

  // 3. In-app browser detection (UA-based — referrer thường rỗng nên phải bắt trước)
  if (/musical_ly|trill|bytedance|ttwebview|aweme|tiktok/i.test(ua)) return 'TikTok (in-app)';
  if (/fban|fbav|fb_iab|fb4a|fbios/i.test(ua)) {
    return /messenger/i.test(ua) ? 'Messenger (in-app)' : 'Facebook (in-app)';
  }
  if (/instagram/i.test(ua))                return 'Instagram (in-app)';
  if (/barcelona/i.test(ua))                return 'Threads (in-app)';
  if (/zalo/i.test(ua))                     return 'Zalo (in-app)';
  if (/twitterandroid|twitter for/i.test(ua)) return 'Twitter / X (in-app)';
  if (/linkedinapp/i.test(ua))              return 'LinkedIn (in-app)';
  if (/pinterest/i.test(ua))                return 'Pinterest (in-app)';
  if (/snapchat/i.test(ua))                 return 'Snapchat (in-app)';
  if (/line\//i.test(ua))                   return 'LINE (in-app)';

  // 4. Referrer-based detection
  const referrer = document.referrer;
  if (!referrer) return urlParams.get('fbclid') ? 'Facebook' : 'Trực tiếp (Gõ URL / Bookmark)';

  try {
    const refUrl = new URL(referrer);
    const host = refUrl.hostname.toLowerCase();
    const path = refUrl.pathname.toLowerCase();

    // Internal trước (rút ngắn flow)
    if (host.includes('xomleo.vn')) return 'Nội bộ';

    // Trợ lý AI phải xét TRƯỚC nhóm Google: gemini.google.com chứa 'google.' nên
    // trước 14-09-2026 bị ghi nhầm thành 'Google Search'.
    const aiRef = aiAssistant(host);
    if (aiRef) return aiRef;

    // Subdomain Google specific (PHẢI check trước host.includes('google.'))
    if (host === 'mail.google.com')  return 'Gmail';
    if (host === 'meet.google.com')  return 'Google Meet';
    if (host === 'chat.google.com')  return 'Google Chat';
    if (host === 'lens.google.com')  return 'Google Lens';
    if (host === 'play.google.com')  return 'Google Play';
    if (host.startsWith('news.google.')) return 'Google News';
    if (host.startsWith('maps.google.') || (host.includes('google.') && path.startsWith('/maps'))) return 'Google Maps';

    // Mạng xã hội (kể cả subdomain redirect: l.facebook.com, lm.facebook.com, m.facebook.com, l.instagram.com)
    if (host.endsWith('facebook.com') || host === 'fb.com' || host === 'fb.me' || host.endsWith('.fb.com')) return 'Facebook';
    if (host.endsWith('messenger.com')) return 'Messenger';
    if (host.endsWith('instagram.com') || host === 'l.instagram.com') return 'Instagram';
    if (host.endsWith('tiktok.com') || host === 'vt.tiktok.com' || host === 'vm.tiktok.com') return 'TikTok';
    if (host.endsWith('youtube.com') || host === 'youtu.be' || host === 'm.youtube.com') return 'YouTube';
    if (host === 't.co' || host.endsWith('twitter.com') || host.endsWith('x.com')) return 'Twitter / X';
    if (host.endsWith('threads.net')) return 'Threads';
    if (host.endsWith('pinterest.com') || host === 'pin.it') return 'Pinterest';
    if (host.endsWith('linkedin.com') || host === 'lnkd.in') return 'LinkedIn';
    if (host.endsWith('reddit.com')) return 'Reddit';
    if (host.endsWith('snapchat.com')) return 'Snapchat';
    if (host === 't.me' || host.endsWith('telegram.org') || host.endsWith('telegram.me')) return 'Telegram';
    if (host.endsWith('discord.com') || host.endsWith('discord.gg')) return 'Discord';

    // Search engines (sau khi đã loại trừ subdomain Google specific ở trên)
    if (host.includes('google.'))      return 'Google Search';
    if (host.includes('bing.com'))     return 'Bing';
    if (host.includes('coccoc.com'))   return 'Cốc Cốc';
    if (host.includes('yahoo.'))       return 'Yahoo';
    if (host.includes('duckduckgo.com')) return 'DuckDuckGo';
    if (host.includes('yandex.'))      return 'Yandex';

    // Apps Vietnam
    if (host.includes('zalo.me') || host.includes('zaloapp.com') || host.includes('chat.zalo')) return 'Zalo';
    if (host.includes('shopee.vn'))    return 'Shopee';
    if (host.includes('grab.com'))     return 'Grab';
    if (host.includes('foody.vn') || host.includes('shopeefood')) return 'ShopeeFood / Foody';

    // Travel & Review
    if (host.includes('tripadvisor.')) return 'TripAdvisor';
    if (host.includes('booking.com'))  return 'Booking.com';
    if (host.includes('agoda.com'))    return 'Agoda';
    if (host.includes('traveloka.com')) return 'Traveloka';

    return 'Web khác: ' + host;
  } catch (e) {
    return 'Web khác';
  }
}

// Persist source: nếu URL hiện tại có UTM/click-id thì LUÔN ghi đè (campaign mới override),
// không có thì chỉ ghi nếu chưa có (giữ first-touch trong session).
(function persistTrafficSource() {
  try {
    const p = new URLSearchParams(window.location.search);
    const hasUtm     = !!p.get('utm_source');
    const hasClickId = !!(p.get('ttclid') || p.get('fbclid') || p.get('gclid') ||
                          p.get('gbraid') || p.get('wbraid') || p.get('msclkid') || p.get('oppref'));
    const stored = sessionStorage.getItem('xomleo_traffic_source');
    if (!stored || hasUtm || hasClickId) {
      // Xoá UTM của chiến dịch trước: captureTrafficSource chỉ ghi khoá có trong URL
      // hiện tại, nên trước 05-10-2026 medium cũ dính sang nguồn mới (vào bằng quảng cáo
      // Google `cpc`, sau đó vào lại bằng link Facebook -> dashboard đếm "Facebook Ads").
      ['medium', 'campaign', 'term', 'content'].forEach((k) => sessionStorage.removeItem('xomleo_utm_' + k));
      sessionStorage.setItem('xomleo_traffic_source', captureTrafficSource());
      sessionStorage.setItem('xomleo_landing_page', window.location.pathname + window.location.search);
      sessionStorage.setItem('xomleo_landing_referrer', document.referrer || '');
    }
  } catch (e) { /* sessionStorage có thể bị tắt — bỏ qua */ }
})();

// --- Đo lường GA4: sự kiện hành vi có giá trị ---
// Trước 16-09-2026 site chỉ có page_view: không biết khách gọi điện, nhắn Zalo,
// bấm chỉ đường hay gửi form từ trang nào, nên không đánh giá được bài viết nào
// thật sự ra khách (mục 247-250, 253 của cẩm nang).
//
// Ba nguyên tắc khi sửa khối này:
//  1. MỘT thao tác chỉ bắn MỘT event — bộ lắng nghe uỷ quyền bên dưới `return`
//     ngay sau lần khớp đầu tiên; đừng gắn thêm listener riêng cho từng nút.
//  2. KHÔNG gửi dữ liệu nhận dạng cá nhân vào GA4 (tên, số điện thoại, ghi chú
//     của khách). Chỉ gửi ngữ cảnh: loại trang, vị trí nút, số khách, dịp.
//  3. Event tuỳ chỉnh viết snake_case và bắt đầu bằng động từ; ưu tiên tên
//     khuyến nghị của GA4 khi có (form đặt bàn dùng `generate_lead`).
//
// ⚠ GIỚI HẠN ĐÃ BIẾT của số liệu GA4 site này (đo 16-09-2026, chủ site đã chốt
// giữ nguyên để không mất điểm PSI): khách KHÔNG chạm/cuộn thì gtag/js chỉ được
// tải sau 5,0-8,1 giây (máy nhanh 6757ms; CPU x4 + 4G chậm 4999ms; CPU x6 + 3G
// chậm 5919ms; bài viết + 4G chậm 8094ms) vì script nội tuyến đợi FCP rồi đợi lúc
// CPU rảnh. Ai rời trang trước mốc đó thì GA4 không nhận được gì — mất cả
// page_view lẫn phiên. Hệ quả khi đọc báo cáo: phiên ngắn bị thiếu có hệ thống,
// nên mọi tỉ lệ chuyển đổi (lead / phiên) ĐẸP HƠN thực tế. Đừng coi đây là lỗi đo
// lường: đó là đánh đổi cố ý, xem commit dad65de0.
//
// gtag() do script nội tuyến trong <head> khai báo; nó đẩy vào dataLayer nên gọi
// được cả trước lúc gtag/js tải xong. Thứ tự vẫn đúng vì gtag/js được nạp ở
// `pointerdown`/`keydown`/`touchstart` — tức là TRƯỚC sự kiện `click` mà khối này
// nghe, nên lệnh `config` luôn nằm trước `event` trong hàng đợi.
const XL_DO = (function () {
  // Trang dich /zh/ /ko/ /ja/ /ru/ /th/ (21-10-2026) dung lai duong dan Viet sau tien to: bo tien to
  // de page_type / intent_stage giong ban Viet; ngon ngu da co rieng o page_language.
  const duongDan = (window.location.pathname || '/').toLowerCase().replace(/index\.html$/, '').replace(/^\/(zh|ko|ja|ru|th)(?=\/)/, '');

  // page_type: nhóm trang để báo cáo Landing Page → Key Events (mục 253) đọc được
  // ngay, khỏi phải tự gom 123 URL bằng tay trong Explorations.
  function loaiTrang() {
    if (duongDan === '/' || duongDan === '/en/' || duongDan === '/en') return 'home';
    if (duongDan.startsWith('/menu')) return 'menu';
    if (duongDan.startsWith('/blog')) return 'blog_index';
    if (duongDan.startsWith('/duong-di')) return 'directions';
    if (duongDan.startsWith('/chinh-sach-bao-mat') || duongDan.startsWith('/dieu-khoan-su-dung')) return 'policy';
    if (/^\/(about|ve-chung-toi)/.test(duongDan)) return 'about';
    if (document.querySelector('article')) return 'blog_post';
    return 'other';
  }

  // intent_stage: giai đoạn của TRANG nơi hành vi xảy ra, không phải của hành vi
  // (mọi hành vi đo ở đây đều là "action" nên gán theo hành vi sẽ thành hằng số
  // vô dụng). Nhờ vậy trả lời được "bao nhiêu cuộc gọi đến từ bài du lịch chung".
  function giaiDoan(loai) {
    if (loai === 'directions' || loai === 'menu') return 'action';
    if (loai === 'home' || /xom-leo|tiem-nuong|quan-nuong|dat-tiec/.test(duongDan)) return 'consideration';
    return 'awareness';
  }

  const LOAI_TRANG = loaiTrang();
  const GIAI_DOAN = giaiDoan(LOAI_TRANG);

  // cta_position: đọc từ DOM lúc bấm. Site không có class riêng cho từng khối CTA
  // nên bám vào landmark có thật (.floating-contact, #mobile-menu, header, footer,
  // #booking, aside giữa bài) — xem `tools/` nếu đổi cấu trúc các khối này.
  function viTri(el) {
    const bang = [
      ['[role="status"]', 'toast'],
      ['[role="alert"]', 'toast'],  // thông báo gửi đặt bàn thất bại
      ['.floating-contact', 'floating'],
      ['#mobile-menu', 'mobile_menu'],
      // Thanh điều hướng trên cùng là <nav id="navbar">, KHÔNG phải <header>:
      // trang chủ/menu/blog không có thẻ <header> nào, còn trong bài viết thì
      // <header> là phần tiêu đề bài. Bắt bằng 'header' sẽ gán sai vị trí.
      ['#navbar', 'navbar'],
      ['footer', 'footer'],
      ['#booking', 'booking_form'],
      // Chỉ section hero thật. Đừng nới thành [class*="hero"]: <body> trang chủ
      // mang class 'home-hero-dark' nên mọi nút trên trang sẽ thành 'hero'.
      ['.hero-cinematic', 'hero'],
      ['aside', 'article_aside'],   // khối phụ cuối bài (bài liên quan, nguồn tham khảo)
      ['article', 'article_body'],  // CTA chèn giữa thân bài
      ['main', 'main'],
    ];
    for (const [chon, ten] of bang) {
      try { if (el.closest(chon)) return ten; } catch (e) { /* selector không hợp lệ trên trình duyệt cũ */ }
    }
    return 'other';
  }

  function gui(ten, thamSo) {
    try {
      const payload = Object.assign({
        page_type: LOAI_TRANG,
        intent_stage: GIAI_DOAN,
        page_language: document.documentElement.lang || 'vi',
      }, thamSo || {});
      if (typeof window.gtag === 'function') {
        window.gtag('event', ten, payload);
      } else {
        // Stub chuyển hướng và trang không có thẻ GA: giữ lệnh trong hàng đợi,
        // gtag/js xử lý nếu có; không có thì cũng không văng lỗi.
        window.dataLayer = window.dataLayer || [];
        window.dataLayer.push(['event', ten, payload]);
      }
    } catch (e) { /* chặn quảng cáo / gtag bị chặn — không được làm hỏng nút bấm */ }
  }

  // Bắt ở pha capture để một handler khác gọi stopPropagation cũng không làm mất
  // số liệu (khối nhúng iframe và mục lục đều preventDefault ở pha bubble).
  document.addEventListener('click', function (e) {
    const el = e.target;
    if (!el || typeof el.closest !== 'function') return;
    const a = el.closest('a[href]');
    if (!a) return;

    const href = a.getAttribute('href') || '';
    const viTriNut = viTri(a);

    if (/^tel:/i.test(href)) {
      return gui('click_call', { cta_position: viTriNut, contact_method: 'phone' });
    }
    if (/^(https?:)?\/\/(www\.)?zalo\.me\//i.test(href) || /^https?:\/\/zalo\.me/i.test(href)) {
      return gui('chat_open', { cta_position: viTriNut, chat_channel: 'zalo' });
    }
    if (/^https?:\/\/(www\.)?(m\.me|messenger\.com)\//i.test(href)) {
      return gui('chat_open', { cta_position: viTriNut, chat_channel: 'messenger' });
    }
    if (/^https?:\/\/([a-z0-9.-]*\.)?(google\.[a-z.]+\/maps|goo\.gl\/maps|maps\.app\.goo\.gl)/i.test(href)) {
      return gui('click_directions', { cta_position: viTriNut, map_target: 'google_maps' });
    }
    if (/(^|\/)#booking$/.test(href)) {
      // Bấm nút "Đặt bàn" mới chỉ là ý định, KHÔNG phải khách hàng tiềm năng.
      // Để đo tỉ lệ hoàn tất form, đừng đánh dấu event này là Key Event.
      return gui('click_booking_cta', { cta_position: viTriNut });
    }
  }, true);

  return { gui: gui, loaiTrang: LOAI_TRANG, giaiDoan: GIAI_DOAN, viTri: viTri };
})();

// --- Chu do JS sinh ra theo ngon ngu trang (21-10-2026) ---
// Tieng Viet va tieng Anh viet thang trong code nhu cu. Trang /zh/ /ko/ /ja/ /ru/ /th/ nap them
// js/ngon-ngu.js TRUOC main.min.js: file do dat window.XL_DICH = { "<cau tieng Anh>": "<ban dich>" }
// cho dung ngon ngu cua trang. Cau chua co ban dich thi hien tieng Anh. {0} {1}… la cho dien bien.
// Them cau moi: viet tieng Anh qua dichJs('...') roi bo sung ban dich vao js/ngon-ngu.js.
const XL_NN = (document.documentElement.lang || 'vi').slice(0, 2).toLowerCase();
const XL_LA_VI = XL_NN === 'vi';
function dichJs(cau) {
  const bien = Array.prototype.slice.call(arguments, 1);
  const t = (window.XL_DICH && window.XL_DICH[cau]) || cau;
  return t.replace(/\{(\d+)\}/g, (_, i) => bien[i]);
}

// --- Gio mat troi lan tai quan (05-10-2026) ---
// Hoang hon la ly do so 1 khach tim toi quan, nhung site chi noi chung chung "17:20–18:15 tuy
// thang". Tinh dung gio cho tung ngay theo cong thuc NOAA Solar Calculator, toa do lay tu
// GeoCoordinates trong schema (113 Huynh Tan Phat). Doi chieu ca nam 2026: som nhat 17:18
// (19/11), muon nhat 18:15 (11/7) — khop so lieu cac bai tren site. Sai so cua cong thuc ~1 phut;
// doi nui phia tay co the che mat troi som hon vai phut nen chu tren trang ghi "khoang".
// Moi gio tinh theo GIO VIET NAM (UTC+7, khong doi mua), khong theo mui gio may khach — khach
// nuoc ngoai len lich tu nha van thay dung gio o Da Lat.
const XL_HOANG_HON = (function () {
  const VI_DO = 11.9543314, KINH_DO = 108.4944158, R = Math.PI / 180;
  // Tra ve { lan, vang }: phut tinh tu 0h gio VN luc mat troi lan (do cao -0,833°, tinh ca khuc
  // xa) va luc bat dau "gio vang" (mat troi con 6° tren chan troi).
  function tinh(nam, thang, ngay) {
    const jd = Date.UTC(nam, thang - 1, ngay, 5) / 864e5 + 2440587.5; // 12:00 gio VN
    const t = (jd - 2451545) / 36525;
    const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
    const m = 357.52911 + t * (35999.05029 - 0.0001537 * t);
    const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
    const c = Math.sin(m * R) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(2 * m * R) * (0.019993 - 0.000101 * t) + Math.sin(3 * m * R) * 0.000289;
    const om = 125.04 - 1934.136 * t;
    const lam = l0 + c - 0.00569 - 0.00478 * Math.sin(om * R);
    const eps = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(om * R);
    const dec = Math.asin(Math.sin(eps * R) * Math.sin(lam * R));
    const y = Math.tan(eps * R / 2) ** 2;
    const eot = 4 / R * (y * Math.sin(2 * l0 * R) - 2 * e * Math.sin(m * R) + 4 * e * y * Math.sin(m * R) * Math.cos(2 * l0 * R) - 0.5 * y * y * Math.sin(4 * l0 * R) - 1.25 * e * e * Math.sin(2 * m * R));
    const trua = 720 - 4 * KINH_DO - eot + 420;
    const ha = (z) => Math.acos(Math.cos(z * R) / (Math.cos(VI_DO * R) * Math.cos(dec)) - Math.tan(VI_DO * R) * Math.tan(dec)) / R;
    return { lan: Math.round(trua + 4 * ha(90.833)), vang: Math.round(trua + 4 * ha(84)) };
  }
  const hm = (phut) => String(Math.floor(phut / 60)).padStart(2, '0') + ':' + String(phut % 60).padStart(2, '0');
  // "Bay gio" theo gio VN: [nam, thang, ngay, phut trong ngay]
  const bayGio = (them) => {
    const d = new Date(Date.now() + 7 * 36e5 + (them || 0) * 864e5);
    return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours() * 60 + d.getUTCMinutes()];
  };
  return { tinh: tinh, hm: hm, bayGio: bayGio };
})();

document.addEventListener('DOMContentLoaded', () => {
  // --- Hoang hon hom nay: dai "Hom nay" tren bang gio trang chu + dong lich trinh trang Trai nghiem ---
  // HTML co san cau tinh (17:20–18:15 tuy thang) cho may khong chay JS; o day thay bang gio that.
  (function () {
    const en = !XL_LA_VI;
    const [nam, thang, ngay, phut] = XL_HOANG_HON.bayGio();
    const homNay = XL_HOANG_HON.tinh(nam, thang, ngay);
    const o = (gio) => '<span class="lat" aria-hidden="true">' + gio.split('').map((k) => (k === ':' ? '<span class="lat-cham">:</span>' : '<span class="lat-o">' + k + '</span>')).join('') + '</span>';

    const bang = document.querySelector('[data-hoang-hon="bang"]');
    if (bang) {
      // Sau 23:00 quan da dong -> bao cho ngay mai; da lan nhung con mo cua -> bao den thung lung.
      let nhan, cau, mat, them;
      if (phut >= 23 * 60) {
        const mai = XL_HOANG_HON.bayGio(1);
        const r = XL_HOANG_HON.tinh(mai[0], mai[1], mai[2]);
        nhan = en ? dichJs('Tomorrow') : 'Ngày mai';
        cau = en ? dichJs('Sunset at') : 'Mặt trời lặn lúc';
        mat = r.lan;
        them = en ? dichJs('golden hour from {0}', XL_HOANG_HON.hm(r.vang)) : `giờ vàng từ ${XL_HOANG_HON.hm(r.vang)}`;
      } else if (phut >= homNay.lan) {
        nhan = en ? dichJs('Tonight') : 'Tối nay';
        cau = en ? dichJs('The sun set at') : 'Mặt trời đã lặn lúc';
        mat = homNay.lan;
        them = en ? dichJs('the greenhouse valley is lighting up') : 'thung lũng nhà kính đang lên đèn';
      } else {
        nhan = en ? dichJs('Today') : 'Hôm nay';
        cau = en ? dichJs('Sunset at') : 'Mặt trời lặn lúc';
        mat = homNay.lan;
        them = en ? dichJs('golden hour from {0}', XL_HOANG_HON.hm(homNay.vang)) : `giờ vàng từ ${XL_HOANG_HON.hm(homNay.vang)}`;
      }
      const gio = XL_HOANG_HON.hm(mat);
      bang.innerHTML =
        `<p class="bg-hn-nhan">${nhan}</p>` +
        `<p class="bg-hn-chu"><span class="an-mat">${en ? dichJs('{0}: {1} {2} (Vietnam time), {3}.', nhan, cau.toLowerCase(), gio, them) : `${nhan}: ${cau.toLowerCase()} ${gio}, ${them}.`}</span>` +
        `<span aria-hidden="true">${cau}</span>${o(gio)}<span aria-hidden="true" class="bg-hn-them">${them}${en ? dichJs(' · Vietnam time') : ''}</span></p>` +
        `<a class="bg-hn-dat" href="#booking">${en ? dichJs('Book a sunset table') : 'Đặt bàn ngắm hoàng hôn'}</a>`;
    }

    // Trang Trai nghiem: "Mat troi lan khoang 17:20–18:15 tuy thang" + " · hom nay 17:34". Ban EN
    // cua dong nay viet gio 12h ("5:20–6:15 PM") nen them cung kieu: " · today 5:34 PM".
    document.querySelectorAll('[data-hoang-hon="hom-nay"]').forEach((el) => {
      const s = document.createElement('span');
      s.className = 'hh-hom-nay';
      const p = homNay.lan;
      // Tieng Anh viet gio 12h nhu dong goc cua ban EN; cac tieng khac dich tu ban Viet (24h).
      s.textContent = XL_NN === 'en'
        ? ` · today ${(Math.floor(p / 60) % 12) || 12}:${String(p % 60).padStart(2, '0')} ${p < 720 ? 'AM' : 'PM'}`
        : en ? dichJs(' · today {0}', XL_HOANG_HON.hm(p)) : ' · hôm nay ' + XL_HOANG_HON.hm(p);
      el.appendChild(s);
    });
  })();

  // --- Mobile Menu Toggle ---
  const mobileMenuBtn = document.getElementById('mobile-menu-btn');
  const mobileMenu = document.getElementById('mobile-menu');

  if (mobileMenuBtn && mobileMenu) {
    const ICON_MO = `<svg class="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>`;
    const ICON_DONG = `<svg class="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16"/></svg>`;
    // Nhan doi theo trang thai: truoc 05-10-2026 nut luon doc "Mo menu" ke ca khi menu dang mo.
    const NHAN_MENU = !XL_LA_VI
      ? { mo: dichJs('Open navigation menu'), dong: dichJs('Close navigation menu') }
      : { mo: 'Mở menu điều hướng', dong: 'Đóng menu điều hướng' };

    // Panel chi bi day ra ngoai bang transform nen khi "dong" no van nam trong
    // cay tieu diem: nguoi dung ban phim/screen reader van Tab vao 8 muc vo hinh.
    // `inert` go han no khoi cay tieu diem lan cay tro nang.
    const datTrangThai = (mo) => {
      mobileMenu.classList.toggle('translate-x-full', !mo);
      mobileMenu.inert = !mo;
      mobileMenuBtn.setAttribute('aria-expanded', mo ? 'true' : 'false');
      mobileMenuBtn.setAttribute('aria-label', mo ? NHAN_MENU.dong : NHAN_MENU.mo);
      mobileMenuBtn.innerHTML = mo ? ICON_MO : ICON_DONG;
    };

    datTrangThai(!mobileMenu.classList.contains('translate-x-full'));

    mobileMenuBtn.addEventListener('click', () => {
      datTrangThai(mobileMenu.classList.contains('translate-x-full'));
    });

    // Close menu when clicking a link
    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => datTrangThai(false));
    });

    // Escape dong menu va tra tieu diem ve nut
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (mobileMenu.classList.contains('translate-x-full')) return;
      datTrangThai(false);
      mobileMenuBtn.focus();
    });
  }

  // --- Dynamic Active Nav Highlighting ---
  function highlightActiveNav() {
    const path = window.location.pathname;
    const desktopNavLinks = document.querySelectorAll('.hidden.lg\\:flex.items-center.space-x-8 a');
    const mobileNavLinks = document.querySelectorAll('#mobile-menu .flex-col.gap-6.text-2xl a');

    function isMatch(href, currentPath) {
      if (!href) return false;
      // Normalize both paths for comparison
      const normHref = href.endsWith('/') ? href.slice(0, -1) : href;
      const normPath = currentPath.endsWith('/') ? currentPath.slice(0, -1) : currentPath;

      if (normHref === normPath) return true;
      if (normHref === '' && (normPath === '/' || normPath === '/index.html' || normPath === '/en' || normPath === '/en/index.html')) return true;
      if (normHref === '/en' && (normPath === '/en/' || normPath === '/en/index.html')) return true;
      return false;
    }

    desktopNavLinks.forEach(link => {
      const href = link.getAttribute('href');
      if (isMatch(href, path)) {
        link.className = 'transition-all duration-300 relative py-1 px-3 rounded-full bg-white/10 text-foreground';
        link.setAttribute('aria-current', 'page');
      } else {
        link.className = 'transition-all duration-300 relative py-1 px-3 rounded-full text-foreground/70 hover:text-foreground';
        link.removeAttribute('aria-current');
      }
    });

    mobileNavLinks.forEach(link => {
      const href = link.getAttribute('href');
      if (isMatch(href, path)) {
        link.className = 'transition-colors text-primary pl-4 border-l-2 border-primary';
        link.setAttribute('aria-current', 'page');
      } else {
        link.className = 'transition-colors text-foreground/70 pl-4 border-l-2 border-transparent';
        link.removeAttribute('aria-current');
      }
    });
  }
  highlightActiveNav();


  // --- Bo chon ngon ngu (21-10-2026) ---
  // 7 thu tieng: <details class="chon-ngon-ngu"> (thanh dieu huong may tinh) va <ul class="cnn-luoi">
  // (menu dien thoai), sinh boi tools/dich/bo-chon.mjs voi href DUNG trang tuong ung cua tung thu
  // tieng — khong con doan duong dan bang JS nhu bo VN | EN cu (bo doan -en sai voi /en/directions/).
  // Khong co JS thi <details> van mo/dong duoc; JS chi them: bam ra ngoai hoac Esc thi dong.
  document.querySelectorAll('details.chon-ngon-ngu').forEach((hop) => {
    document.addEventListener('click', (e) => { if (hop.open && !hop.contains(e.target)) hop.open = false; });
    hop.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !hop.open) return;
      hop.open = false;
      hop.querySelector('summary').focus();
    });
  });

  // --- Glassmorphism Navbar on Scroll ---
  const navbar = document.getElementById('navbar');
  if (navbar) {
    let navTicking = false;
    let lastScrolled = null;
    const onScroll = () => {
      if (navTicking) return;
      navTicking = true;
      requestAnimationFrame(() => {
        const scrolled = window.scrollY > 60;
        if (scrolled !== lastScrolled) {
          navbar.classList.toggle('scrolled', scrolled);
          lastScrolled = scrolled;
        }
        navTicking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // --- Cinematic Pre-loader ---
  const preloader = document.getElementById('preloader');
  const brandMain = document.querySelector('.preloader-brand-main');
  const brandContainer = document.querySelector('.preloader-brand');

  // Mobile: remove preloader DOM entirely (CSS already hidden via media query, this cleans up the work)
  if (preloader && window.matchMedia('(max-width: 768px)').matches) {
    if (preloader.parentNode) preloader.parentNode.removeChild(preloader);
  } else if (preloader) {
    // Split brand text into characters for cinematic reveal
    if (brandMain) {
      const text = brandMain.textContent.trim();
      brandMain.innerHTML = text.split('').map((char, i) =>
        `<span style="transition-delay: ${0.4 + (i * 0.08)}s">${char === ' ' ? '&nbsp;' : char}</span>`
      ).join('');

      // Trigger reveal animation after a slight delay
      setTimeout(() => {
        if (brandContainer) brandContainer.classList.add('active');
      }, 100);
    }

    // Hide preloader after 2.8s OR when page is loaded (whichever is later, max 3.5s)
    const hidePreloader = () => {
      preloader.classList.add('hide');
      // Remove from DOM after transition ends
      setTimeout(() => {
        if (preloader.parentNode) preloader.parentNode.removeChild(preloader);
      }, 900);
    };

    const isMobile = window.matchMedia('(max-width: 768px)').matches;
    const minShowTime = isMobile ? 400 : 1200;
    const startTime = Date.now();

    // Truoc day cho mot stylesheet ten 'tailwind-output'. File do da duoc gop vao
    // site.css tu commit d88d2d5 nen dieu kien khong bao gio dung -> vong poll chay
    // het timeout va preloader khoa man hinh 5,6s thay vi 1,2s.
    // site.css la render-blocking trong <head> nen luc script nay chay CSS chac chan
    // da parse xong; chi can doi 'load' roi ha preloader.
    const tryHide = () => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, minShowTime - elapsed);
      setTimeout(hidePreloader, remaining);
    };

    if (document.readyState === 'complete') {
      tryHide();
    } else {
      window.addEventListener('load', tryHide, { once: true });
      // Hard failsafe at 5s — absolute last resort
      setTimeout(() => {
        if (preloader && !preloader.classList.contains('hide')) hidePreloader();
      }, 5000);
    }
  }

  // --- Scroll Reveal (IntersectionObserver) ---
  const revealElements = document.querySelectorAll('.reveal, .reveal-left, .reveal-right, .reveal-scale');
  if (revealElements.length > 0 && 'IntersectionObserver' in window) {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          // Unobserve after reveal to free up resources
          revealObserver.unobserve(entry.target);
        }
      });
    }, {
      threshold: 0.08,
      rootMargin: '0px 0px -60px 0px'
    });

    revealElements.forEach(el => revealObserver.observe(el));
  } else {
    // Fallback: show all if no IntersectionObserver support
    revealElements.forEach(el => el.classList.add('visible'));
  }

  // --- HTML Escape (XSS Prevention) ---
  function escapeHTML(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // --- Input Validation ---
  // Moi loi gan voi O GAY RA NO ({ o: id o nhap, loi: cau bao }) de hien ngay canh o do.
  // Truoc 05-10-2026 ham tra mang chu roi alert() gop tat ca: hop thoai chan ca trang, dong
  // lai la khong con biet o nao sai (Web Interface Guidelines: "errors inline next to fields;
  // focus first error on submit"). Cau bao noi luon cach sua, khong chi noi "sai".
  function validateBookingInput(name, phone, guests, note, date, time, isEnglish) {
    const errors = [];
    const loi = (o, vi, en, ...bien) => errors.push({ o, loi: isEnglish ? dichJs(en, ...bien) : vi });
    // Name: 1-50 chars, no dangerous chars
    if (!name || name.trim().length === 0) {
      loi('book_name', 'Vui lòng nhập tên để quán xác nhận bàn cho bạn', 'Please enter your name so we can confirm');
    } else if (name.length > 50) {
      loi('book_name', 'Tên không quá 50 ký tự', 'Name must be under 50 characters');
    } else if (/[<>{}\[\]\\]/.test(name)) {
      loi('book_name', 'Tên chỉ gồm chữ và khoảng trắng, bỏ các ký tự < > { } [ ]', 'Use letters and spaces only — remove < > { } [ ]');
    }
    // Phone: Vietnamese format
    const phoneClean = phone.replace(/[\s\-\.]/g, '');
    if (!phoneClean) {
      loi('book_phone', 'Vui lòng nhập số Zalo hoặc WhatsApp, ví dụ 0901 234 567', 'Please enter your Zalo or WhatsApp number, e.g. +84 901 234 567');
    } else if (!/^(\+?\d{1,4})?\d{6,15}$/.test(phoneClean)) {
      loi('book_phone', 'Số chưa đúng: chỉ gồm 6–15 chữ số, ví dụ 0901 234 567', 'Number looks wrong: use 6–15 digits, e.g. +84 901 234 567');
    }
    // Guests: 1-50
    const guestsNum = parseInt(guests);
    if (isNaN(guestsNum) || guestsNum < 1 || guestsNum > 50) {
      loi('book_guests',
        'Số khách từ 1 đến 50 — đoàn trên 50 người vui lòng gọi 076 452 7336',
        'Guests must be 1–50 — for groups over 50, please call +84 76 452 7336');
    }
    // Note: max 200 chars
    if (note && note.length > 200) {
      loi('book_note', `Ghi chú tối đa 200 ký tự (đang có ${note.length})`, 'Notes can be up to 200 characters (now {0})', note.length);
    }
    // Date + Time: không cho đặt quá khứ. Nếu hôm nay, time phải >= now + 30min (đủ để NV nhắn Zalo xác nhận trước khi khách tới).
    if (!date) {
      loi('book_date', 'Vui lòng chọn ngày đến quán', 'Please choose the date of your visit');
    } else {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const [yy, mm, dd] = date.split('-').map(Number);
      const picked = new Date(yy, (mm || 1) - 1, dd || 1);
      if (isNaN(picked.getTime())) {
        loi('book_date', 'Ngày chưa hợp lệ, vui lòng chọn lại', 'Invalid date — please pick it again');
      } else if (picked < today) {
        loi('book_date', 'Ngày này đã qua, vui lòng chọn từ hôm nay trở đi', 'That date has passed — please pick today or later');
      } else if (picked.getTime() === today.getTime() && time) {
        const [hh, mi] = time.split(':').map(Number);
        const pickedDateTime = new Date(yy, mm - 1, dd, hh || 0, mi || 0);
        const minLeadTime = new Date(now.getTime() + 30 * 60 * 1000); // +30 phút
        if (pickedDateTime < minLeadTime) {
          loi('book_time',
            'Giờ này quá sát: chọn giờ muộn hơn ít nhất 30 phút để nhân viên kịp xác nhận qua Zalo',
            'Too soon: pick a time at least 30 minutes from now so our staff can confirm via Zalo');
        }
      }
    }
    return errors;
  }

  // Hien / xoa loi ngay duoi o nhap. aria-describedby noi o voi cau bao nen trinh doc man
  // hinh doc ca nhan lan loi khi tieu diem nhay vao o.
  function hienLoiO(id, cau) {
    const o = document.getElementById(id);
    if (!o) return;
    let p = document.getElementById(id + '-loi');
    if (!p) {
      p = document.createElement('p');
      p.id = id + '-loi';
      p.className = 'o-loi';
      (o.closest('.o-ngay') || o).insertAdjacentElement('afterend', p);
    }
    p.textContent = cau;
    o.setAttribute('aria-invalid', 'true');
    const ds = (o.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
    if (!ds.includes(p.id)) o.setAttribute('aria-describedby', [...ds, p.id].join(' '));
  }
  function xoaLoiO(o) {
    if (!o || o.getAttribute('aria-invalid') !== 'true') return;
    o.removeAttribute('aria-invalid');
    const p = document.getElementById(o.id + '-loi');
    if (p) p.textContent = '';
    const ds = (o.getAttribute('aria-describedby') || '').split(/\s+/).filter((x) => x && x !== o.id + '-loi');
    if (ds.length) o.setAttribute('aria-describedby', ds.join(' ')); else o.removeAttribute('aria-describedby');
  }

  // Kho phiên của form. Trình duyệt chặn lưu dữ liệu (tắt cookie, webview khoá) thì mọi lệnh sessionStorage NÉM lỗi: trước
  // 29-12-2026 khách bấm gửi mà không có gì xảy ra. Bị chặn thì nhớ tạm trong trang, đơn vẫn đi.
  const khoPhien = (() => {
    try {
      const that = window.sessionStorage;
      that.setItem('xomleo_thu', '1');
      that.removeItem('xomleo_thu');
      return that;
    } catch (e) {
      const nho = new Map();
      return {
        getItem: (k) => (nho.has(k) ? nho.get(k) : null),
        setItem: (k, v) => { nho.set(k, String(v)); },
        removeItem: (k) => { nho.delete(k); },
      };
    }
  })();

  // --- Rate Limiting (30s cooldown) ---
  function canSubmitForm() {
    const lastSubmit = khoPhien.getItem('xomleo_last_booking');
    if (lastSubmit) {
      const elapsed = Date.now() - parseInt(lastSubmit);
      if (elapsed < 30000) return Math.ceil((30000 - elapsed) / 1000);
    }
    return 0;
  }
  function markFormSubmitted() {
    khoPhien.setItem('xomleo_last_booking', Date.now().toString());
  }

  // --- Gửi đơn vào app quản lý đặt bàn của quán (12-12-2026) ---
  // 29-12-2026: app là đường CHÍNH. App trả 200 = đơn đã nằm trong kho, và app tự báo nhóm nhân viên + nhắn Zalo OA chào
  // khách ⇒ báo khách "đã gửi" ngay, khỏi chờ Apps Script. Apps Script vẫn chạy SONG SONG để ghi Sheet + Telegram, và là
  // đường DỰ PHÒNG: app lỗi / mất mạng / chậm thì kết quả theo Apps Script (choKetQuaGui). Trước đó ngược lại: khách phải
  // chờ Apps Script, mà Apps Script còn gọi một máy nhắn tin bên ngoài — máy đó đứng là khách ngồi chờ theo.
  //  - Thân text/plain = "simple request": không có preflight OPTIONS. App đọc JSON bất kể kiểu thân,
  //    nhận quán qua brand + Origin xomleo.vn, cùng SĐT + ngày + giờ là một đơn: gửi lại y hệt thì bỏ, khác số khách thì báo quán số mới.
  //  - keepalive: khách rời trang (bấm nút Zalo trong webview) thì lệnh gửi vẫn đi tiếp.
  //  - connect-src của CSP phải có https://app.tramdungchill.vn (sửa ở index.html rồi csp-hash --write).
  //  - source để rỗng: app ghi nguồn "xomleo.vn" như đơn nhân viên vẫn tạo tay; nhãn nguồn chi tiết
  //    đi ở first_source (app lưu trong attribution), Sheet vẫn có cột nguồn như cũ.
  //  - App KHÔNG báo pixel Meta/TikTok cho đơn Xóm Lèo (pixel đó là của Trạm Dừng Chill).
  const APP_DAT_BAN = 'https://app.tramdungchill.vn/api/webhook/booking';
  function guiDonVaoApp(don) {
    return new Promise((xong) => {
      let daXong = false;
      const ket = (kq) => { if (!daXong) { daXong = true; xong(kq); } };
      const hen = setTimeout(() => ket('loi'), 12000); // app treo: thôi chờ lượt này
      try {
        fetch(APP_DAT_BAN, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: JSON.stringify(don),
          keepalive: true
        }).then((res) => {
          if (!res.ok) console.warn('App đặt bàn trả mã lỗi:', res.status);
          ket(res.ok ? 'ok' : 'loi');
        }).catch((err) => {
          console.warn('App đặt bàn không nhận đơn:', err);
          ket('loi');
        }).finally(() => clearTimeout(hen));
      } catch (err) {
        clearTimeout(hen);
        console.warn('App đặt bàn không gửi được:', err);
        ket('loi');
      }
    });
  }

  // Hỏng thì nghỉ một nhịp rồi gửi lại MỘT lần: điện thoại đổi từ wifi sang 4G đúng lúc bấm thì cả hai đường cùng đứt, mà
  // chừng một giây sau mạng đã thông. Gửi lại không ra hai đơn: với app, cùng SĐT + ngày + giờ là một đơn.
  function guiDonVaoAppHaiLan(don) {
    return guiDonVaoApp(don).then((kq) => (kq === 'ok' ? kq
      : new Promise((xong) => setTimeout(xong, 1500)).then(() => guiDonVaoApp(don))));
  }

  // Kết quả chung của hai đường gửi:
  //  'xac_nhan'  app nhận đơn (báo khách ngay); hoặc app hỏng cả hai lần / quá 4 giây chưa trả lời mà Apps Script đã xác nhận.
  //  'loi'       không nơi nào xác nhận, hoặc quá 25 giây — không để khách nhìn vòng quay mãi.
  function choKetQuaGui(donApp, bangTinh) {
    return new Promise((xong) => {
      donApp.then((kq) => { if (kq === 'ok') xong('xac_nhan'); else bangTinh.then(xong); });
      setTimeout(() => bangTinh.then((kq) => { if (kq === 'xac_nhan') xong(kq); }), 4000);
      setTimeout(() => xong('loi'), 25000);
    });
  }

  // --- Chống trùng đơn (26-10-2026) ---
  // Khoá 30 s ở trên chỉ chặn bấm liên tay trong MỘT tab. Khách sốt ruột gửi lại sau vài
  // phút, hoặc mở tab khác gửi lần nữa, thì quán nhận 2 đơn và GA4 đếm 2 lead. Nhớ vân tay
  // (SHA-256, KHÔNG lưu số điện thoại thô) của đơn ĐÃ ĐƯỢC WEBHOOK XÁC NHẬN trong 24 giờ:
  //  - y hệt đơn cũ (SĐT + ngày + giờ + số khách) -> không gửi lại, báo đã gửi lúc mấy giờ;
  //  - cùng SĐT + ngày nhưng đổi giờ/số khách -> vẫn gửi (quán cần biết), không tính thêm lead.
  // Chỉ ghi khi app hoặc Apps Script xác nhận: đơn chưa chắc tới mà chặn gửi lại là mất đơn.
  const KHOA_DON = 'xomleo_don_da_gui';
  const HAN_DON = 24 * 3600 * 1000;
  async function vanTayDon(chuoi) {
    try {
      const bam = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(chuoi));
      return Array.from(new Uint8Array(bam).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      // crypto.subtle chỉ có trên https/localhost — dự phòng djb2.
      let h = 5381;
      for (let i = 0; i < chuoi.length; i++) h = ((h << 5) + h + chuoi.charCodeAt(i)) | 0;
      return 'd' + (h >>> 0).toString(16);
    }
  }
  function docDonDaGui() {
    try {
      const ds = JSON.parse(localStorage.getItem(KHOA_DON) || '{}');
      const bay = Date.now();
      for (const k in ds) if (!(bay - ds[k] < HAN_DON)) delete ds[k];
      return ds;
    } catch (e) { return {}; }
  }
  function ghiDonDaGui(ds) {
    try { localStorage.setItem(KHOA_DON, JSON.stringify(ds)); } catch (e) { /* localStorage bị tắt — bỏ qua */ }
  }

  // Gửi đặt bàn thất bại: nói thật là quán CHƯA nhận được, đưa hai đường giữ bàn
  // ngay. Không tự ẩn như thông báo thành công — khách phải kịp đọc số điện thoại.
  function hienLoiDatBan(isEnglish) {
    const cu = document.getElementById('booking-error-toast');
    if (cu) cu.remove();
    const toast = document.createElement('div');
    toast.id = 'booking-error-toast';
    toast.className = 'fixed top-10 left-1/2 -translate-x-1/2 bg-surface border border-primary/30 p-6 rounded-lg shadow-[0_10px_40px_rgba(160,63,0,0.15)] z-[9999] flex flex-col items-center text-center animate-fade-in max-w-sm w-11/12';
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
      <button type="button" data-toast-close class="absolute top-2 right-2 p-2 text-foreground/50 hover:text-foreground transition-colors" aria-label="${isEnglish ? dichJs('Close notification') : 'Đóng thông báo'}">
        <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
      <h4 class="text-lg font-serif text-primary mb-2">${isEnglish ? dichJs('Your booking was not sent') : 'Chưa gửi được thông tin đặt bàn'}</h4>
      <p class="text-sm text-foreground/80 font-light mb-4 leading-relaxed">${isEnglish
        ? dichJs('The connection failed, so the restaurant has not received your request. Your details are still in the form — try again, or call or Zalo us to hold a table right away.')
        : 'Đường truyền trục trặc nên quán chưa nhận được yêu cầu của bạn. Thông tin bạn nhập vẫn còn nguyên — bạn thử gửi lại, hoặc gọi/nhắn Zalo để quán giữ bàn ngay nhé.'}</p>
      <div class="flex flex-wrap justify-center gap-3">
        <a href="tel:0764527336" class="inline-flex items-center gap-2 bg-primary text-white px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider">${isEnglish ? dichJs('Call +84 76 452 7336') : 'Gọi 076 452 7336'}</a>
        <a href="https://zalo.me/2088563665550091969" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 bg-[#0068FF] hover:bg-[#0055DD] text-white px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider">${isEnglish ? dichJs('Chat via Zalo') : 'Nhắn qua Zalo'}</a>
      </div>
    `;
    document.body.appendChild(toast);
    const dong = () => { document.removeEventListener('keydown', bamEsc); toast.remove(); };
    const bamEsc = (e) => { if (e.key === 'Escape') dong(); };
    toast.querySelector('[data-toast-close]').addEventListener('click', dong);
    document.addEventListener('keydown', bamEsc);
  }

  // --- Zalo Booking Form Submit ---
  // Zalo OA "Tiệm Nướng & Chill Xóm Lèo" — lời dặn SAU KHI GỬI FORM (17-12-2026, chủ quán chốt): quán tự
  // gửi tin cho khách đặt web từ OA này, khách nhắn vào cùng khung chat thì nhân viên thấy đủ đơn. Các nút Zalo
  // khác trên site cũng dẫn về OA này từ 19-12-2026 (chủ quán chốt): nút nổi, chân trang, báo lỗi gửi form, link
  // "Zalo" trong bài. Số 076 452 7336 vẫn là hotline gọi điện.
  const ZALO_OA = 'https://zalo.me/2088563665550091969';
  const zaloForm = document.getElementById('zaloBookingForm');
  const KHOA_NHAP = 'xomleo_nhap_dat_ban';
  const O_NHAP = ['book_name', 'book_phone', 'book_date', 'book_time', 'book_guests', 'book_occasion', 'book_note'];
  if (zaloForm) {
    // Luu ban nhap moi lan go (xem khoi khoi phuc ben duoi) va go loi cua o vua sua.
    const luuNhap = () => {
      try {
        const nhap = {};
        O_NHAP.forEach((id) => { const o = document.getElementById(id); if (o) nhap[id] = o.value; });
        khoPhien.setItem(KHOA_NHAP, JSON.stringify(nhap));
      } catch (e) { /* bo qua */ }
    };
    // Ve tau (js/ve-tau.js) nap LUC CAN: khach cham vao form la bat dau tai (~4 KB), toi luc gui
    // xong thi da san. URL co hash nam o data-ve-tau (cache-bust.js cap nhat).
    let henVeTau = null;
    const napVeTau = () => {
      if (window.XL_VE) return Promise.resolve(window.XL_VE);
      if (henVeTau) return henVeTau;
      henVeTau = new Promise((xong, hong) => {
        const src = zaloForm.dataset.veTau;
        if (!src) { hong(new Error('thieu data-ve-tau')); return; }
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = () => (window.XL_VE ? xong(window.XL_VE) : hong(new Error('ve-tau rong')));
        s.onerror = () => { henVeTau = null; hong(new Error('khong tai duoc ve-tau')); };
        document.head.appendChild(s);
      });
      return henVeTau;
    };
    zaloForm.addEventListener('focusin', () => { napVeTau().catch(() => {}); }, { once: true });

    zaloForm.addEventListener('input', (e) => { xoaLoiO(e.target); luuNhap(); });
    zaloForm.addEventListener('change', (e) => { xoaLoiO(e.target); if (e.target.id === 'book_date') xoaLoiO(document.getElementById('book_time')); luuNhap(); });

    // Dong trang thai chung duoi nut gui (cho cho "doi 30 giay" truoc day la alert()).
    const submitBtn0 = zaloForm.querySelector('button[type="submit"]');
    let trangThai = null;
    // xong = bao don DA DI (dau tich, khong mau do); mac dinh la cau can khach sua/doi.
    const baoTrangThai = (cau, xong = false) => {
      // Chi tao khi co cau can bao: mot vung role="status" rong cung bi tools/kiem-do-luong.mjs
      // (va trinh doc man hinh) coi la "co thong bao".
      if (!trangThai && !cau) return;
      if (!trangThai) {
        trangThai = document.createElement('p');
        trangThai.id = 'booking-trang-thai';
        trangThai.className = 'o-loi';
        trangThai.setAttribute('role', 'status');
        if (submitBtn0) submitBtn0.insertAdjacentElement('afterend', trangThai);
        else zaloForm.appendChild(trangThai);
      }
      trangThai.classList.toggle('o-xong', xong);
      // Cau "da gui" co link Zalo nen chen HTML (bien duy nhat la gio gui); boc span vi .o-loi la flex.
      if (xong) trangThai.innerHTML = `<span>${cau}</span>`;
      else trangThai.textContent = cau;
    };
    // Dung chung cho don y het da gui (chong trung don) va cho dong con lai sau khi thong bao
    // "Da gui" dong: cung mot cau da dich san trong js/ngon-ngu.js. Tu 17-12-2026 dan khach nhan Zalo
    // (truoc do: "quan se goi xac nhan") — dong thong bao roi thi day la cho duy nhat con loi dan.
    const moLinkZalo = `<a href="${ZALO_OA}" target="_blank" rel="noopener noreferrer" class="underline font-bold">`;
    const baoDaGui = (luc, isEnglish) => baoTrangThai(isEnglish
      ? dichJs('This booking was sent at {0} but is not confirmed yet — {1}message us on Zalo{2} with your phone number so our staff can check your table. To change it, call +84 76 452 7336.', luc, moLinkZalo, '</a>')
      : `Đơn này đã gửi lúc ${luc} nhưng bàn chưa được xác nhận — ${moLinkZalo}nhắn Zalo cho quán</a> kèm số điện thoại để nhân viên kiểm tra bàn. Muốn đổi thông tin thì gọi 076 452 7336.`, true);
    const gioGui = (ms, isEnglish) => new Date(ms).toLocaleTimeString(isEnglish ? 'en-GB' : 'vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' });

    // Chặn chọn ngày quá khứ ở native date picker
    const dateInput = document.getElementById('book_date');
    if (dateInput) {
      // Ngày theo giờ MÁY, khớp validateBookingInput. toISOString() là giờ UTC:
      // từ 0h tới 7h sáng giờ VN nó ra ngày hôm qua.
      const nay = new Date();
      const todayISO = `${nay.getFullYear()}-${String(nay.getMonth() + 1).padStart(2, '0')}-${String(nay.getDate()).padStart(2, '0')}`;
      dateInput.min = todayISO;
      if (!dateInput.value) dateInput.value = todayISO; // default là hôm nay

      // Ban nhap form (05-10-2026): khach go ten + so roi bam sang Menu xem mon, quay lai thi
      // form trong tron. Luu tung o vao sessionStorage — chi tab nay doc duoc, dong tab la mat —
      // va dien lai khi quay ve. Gui thanh cong thi xoa. Ngay da qua thi bo, giu mac dinh hom nay.
      try {
        const nhap = JSON.parse(khoPhien.getItem(KHOA_NHAP) || 'null');
        if (nhap && typeof nhap === 'object') {
          O_NHAP.forEach((id) => {
            const o = document.getElementById(id);
            const v = nhap[id];
            if (!o || typeof v !== 'string' || v === '') return;
            if (id === 'book_date' && v < todayISO) return;
            if (o.tagName === 'SELECT' && ![...o.options].some((op) => op.value === v)) return;
            o.value = v;
          });
        }
      } catch (e) { /* sessionStorage bi tat hoac du lieu hong — bo qua */ }

      // Chữ ngày gọn cho điện thoại: iOS tự hiện "ngày 2 thg 10, 2026" và giãn ô
      // tràn sang ô Thời gian. CSS chỉ ẩn chữ gốc khi có .co-chu (xem style.css).
      const chuNgay = dateInput.parentElement.querySelector('.o-ngay-hien');
      if (chuNgay) {
        const enNgay = !XL_LA_VI;
        const hienNgay = () => {
          const [y, m, d] = dateInput.value.split('-');
          chuNgay.toggleAttribute('data-trong', !d);
          if (!d) { chuNgay.textContent = enNgay ? dichJs('Choose a date') : 'Chọn ngày'; return; }
          chuNgay.textContent = enNgay
            ? new Date(+y, m - 1, +d).toLocaleDateString(XL_NN === 'en' ? 'en-GB' : document.documentElement.lang, { day: 'numeric', month: 'short', year: 'numeric' })
            : `${d}/${m}/${y}`;
        };
        dateInput.addEventListener('input', hienNgay);
        dateInput.addEventListener('change', hienNgay);
        // reset() không bắn input/change. Ô ngày trong HTML không có value nên reset làm trống —
        // đặt lại hôm nay như lúc mới mở trang.
        zaloForm.addEventListener('reset', () => setTimeout(() => { if (!dateInput.value) dateInput.value = todayISO; hienNgay(); }));
        hienNgay();
        chuNgay.parentElement.classList.add('co-chu');
      }

      // Goi y gio theo hoang hon cua DUNG ngay khach chon (05-10-2026): khach hay dat 19:30 (gio
      // mac dinh) roi toi noi moi biet da lo hoang hon. Bao gio lan + gio vang cua ngay do, va noi
      // gio dang chon co kip khong; neu khong thi goi y hai khung gio kip giờ vang.
      const timeSel = document.getElementById('book_time');
      if (timeSel) {
        const enHH = !XL_LA_VI;
        const goiY = document.createElement('p');
        goiY.className = 'goi-y-hh';
        (dateInput.closest('.grid') || dateInput.parentElement).insertAdjacentElement('afterend', goiY);
        const phutCua = (v) => { const [h, m] = String(v).split(':').map(Number); return h * 60 + (m || 0); };
        const capNhatGoiY = () => {
          const [y, m, d] = (dateInput.value || '').split('-').map(Number);
          if (!d) { goiY.textContent = ''; return; }
          const r = XL_HOANG_HON.tinh(y, m, d);
          const lan = XL_HOANG_HON.hm(r.lan), vang = XL_HOANG_HON.hm(r.vang);
          const gio = timeSel.value;
          const chon = phutCua(gio);
          const kip = [...timeSel.options].map((o) => o.value).filter((v) => phutCua(v) <= r.lan - 30).slice(-2).join(enHH ? dichJs(' or ') : ' hoặc ');
          const la = (a) => a[0] === y && a[1] === m && a[2] === d;
          const ngayChu = la(XL_HOANG_HON.bayGio()) ? (enHH ? dichJs('Today') : 'Hôm nay')
            : la(XL_HOANG_HON.bayGio(1)) ? (enHH ? dichJs('Tomorrow') : 'Ngày mai')
            : (enHH ? dichJs('On {0}/{1}', d, m) : `Ngày ${d}/${m}`);
          if (chon <= r.lan - 30) {
            goiY.textContent = enHH
              ? dichJs('{0} the sun sets around {1} — arriving at {2} you’ll catch golden hour (from {3}).', ngayChu, lan, gio, vang)
              : `${ngayChu} mặt trời lặn khoảng ${lan} — đến lúc ${gio} là kịp giờ vàng (từ ${vang}).`;
          } else if (chon < r.lan + 45) {
            goiY.textContent = enHH
              ? dichJs('{0} the sun sets around {1} — {2} is cutting it close; pick {3} to get a good table before golden hour.', ngayChu, lan, gio, kip)
              : `${ngayChu} mặt trời lặn khoảng ${lan} — ${gio} hơi sát giờ lặn, chọn ${kip} để có bàn đẹp trước giờ vàng.`;
          } else {
            goiY.textContent = enHH
              ? dichJs('{0} the sun sets around {1} — by {2} it’s dark and the valley lights are on; for the sunset, pick {3}.', ngayChu, lan, gio, kip)
              : `${ngayChu} mặt trời lặn khoảng ${lan} — lúc ${gio} trời đã tối, hợp ngắm thung lũng lên đèn; muốn ngắm hoàng hôn thì chọn ${kip}.`;
          }
        };
        dateInput.addEventListener('change', capNhatGoiY);
        dateInput.addEventListener('input', capNhatGoiY);
        timeSel.addEventListener('change', capNhatGoiY);
        zaloForm.addEventListener('reset', () => setTimeout(capNhatGoiY));
        capNhatGoiY();
        // Gan aria-live SAU cau dau tien: khong doc to luc vua tai trang, chi doc khi khach doi ngay/gio.
        goiY.setAttribute('aria-live', 'polite');
      }
    }

    zaloForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Anti-spam honeypot check
      const honeypot = document.getElementById('book_honeypot');
      if (honeypot && honeypot.value) {
        // Bot detected — silently ignore
        return;
      }

      // Theo <html lang> (21-10-2026): truoc day doan theo duong dan '/en/' nen trang /zh/… hien loi tieng Viet.
      const isEnglish = !XL_LA_VI;

      const nameVal = document.getElementById('book_name').value;
      const phoneVal = document.getElementById('book_phone').value;
      const guestsVal = document.getElementById('book_guests').value;
      const noteVal = document.getElementById('book_note').value;
      const dateVal = document.getElementById('book_date').value;
      const timeVal = document.getElementById('book_time').value;

      // Input validation: loi hien ngay duoi tung o, tieu diem nhay ve o sai dau tien.
      O_NHAP.forEach((id) => xoaLoiO(document.getElementById(id)));
      baoTrangThai('');
      const validationErrors = validateBookingInput(nameVal, phoneVal, guestsVal, noteVal, dateVal, timeVal, isEnglish);
      if (validationErrors.length > 0) {
        validationErrors.forEach((x) => hienLoiO(x.o, x.loi));
        const dau = document.getElementById(validationErrors[0].o);
        if (dau) dau.focus();
        return;
      }

      // Rate limiting check (sau khi nhap dung: bao doi ma o nhap dang sai thi vo ich)
      const cooldown = canSubmitForm();
      if (cooldown > 0) {
        baoTrangThai(isEnglish
          ? dichJs('Your request was just sent — please wait {0} seconds before sending again.', cooldown)
          : `Bạn vừa gửi xong — vui lòng đợi ${cooldown} giây rồi hãy gửi lại.`);
        return;
      }

      // Đơn y hệt đã được xác nhận trong 24 giờ (kể cả ở tab khác) thì không gửi lại.
      const soSach = phoneVal.replace(/\D/g, '');
      const ngayDat = document.getElementById('book_date').value;
      const khoaDon = 'o:' + await vanTayDon([soSach, ngayDat, document.getElementById('book_time').value, guestsVal].join('|'));
      const khoaLead = 'l:' + await vanTayDon([soSach, ngayDat].join('|'));
      const donDaGui = docDonDaGui();
      if (donDaGui[khoaDon]) {
        baoDaGui(gioGui(donDaGui[khoaDon], isEnglish), isEnglish);
        return;
      }

      // Nut giu nguyen cho toi luc THAT SU gui; luc gui thi khoa + vong quay + "Dang gui…".
      const submitBtn = zaloForm.querySelector('button[type="submit"]');
      const originalHTML = submitBtn.innerHTML;
      submitBtn.innerHTML = '<span class="quay-vong" aria-hidden="true"></span>' + (isEnglish ? dichJs('Sending…') : 'Đang gửi…');
      submitBtn.setAttribute('aria-busy', 'true');
      submitBtn.disabled = true;
      // Gửi lại sau khi lỗi: gỡ bảng "Chưa gửi được" của lần trước, để đó thì gửi xong khách vẫn tưởng đơn hỏng.
      const bangLoiCu = document.getElementById('booking-error-toast');
      if (bangLoiCu) bangLoiCu.remove();

      // Mark rate limit
      markFormSubmitted();

      const name = nameVal;
      const phone = phoneVal;
      const date = document.getElementById('book_date').value;
      const time = document.getElementById('book_time').value;
      const guests = guestsVal;
      const occasion = document.getElementById('book_occasion') ? document.getElementById('book_occasion').value : (isEnglish ? 'None' : 'Không có');
      const note = noteVal;
      const source = khoPhien.getItem('xomleo_traffic_source') || 'Không rõ';
      const medium = khoPhien.getItem('xomleo_utm_medium') || '';
      const campaign = khoPhien.getItem('xomleo_utm_campaign') || '';
      const term = khoPhien.getItem('xomleo_utm_term') || '';
      const content = khoPhien.getItem('xomleo_utm_content') || '';

      // Google Apps Script (obfuscated endpoint) — từ 29-12-2026 là đường dự phòng + ghi Sheet, xem guiDonVaoApp.
      // 20-10-2026 đổi sang bản triển khai AKfycbwkak…: bản cũ AKfycbzvcBVM… chạy code cũ còn
      // token bot Telegram đã revoke 07-10 (token là hằng số trong code), nên từ 07-10 mọi tin
      // báo đơn Telegram đều rớt dù đơn vẫn vào Sheet. Đổi token/code Apps Script thì phải
      // triển khai lại, rồi mới đổi URL ở đây.
      const _0x = 'aHR0cHM6Ly9zY3JpcHQuZ29vZ2xlLmNvbS9tYWNyb3Mvcy9BS2Z5Y2J3a2FrS2VoR0x3Z3ZYek5jMjBMVkFWaXoxXzctS2hiX1Z0cGlvSFNGUExUd29pQzBxTm03amVWQ0tOTnBfZGZacF81Zy9leGVj';
      const scriptURL = atob(_0x);

      const formData = new URLSearchParams({
        name, phone, date, time, guests, occasion, note,
        source, medium, campaign, term, content,
        landing_page:     khoPhien.getItem('xomleo_landing_page')     || window.location.pathname,
        landing_referrer: khoPhien.getItem('xomleo_landing_referrer') || document.referrer || '',
        submit_page:      window.location.pathname,
        brand: 'xomleo'
      });

      // Kết quả gửi (mục 279 — chỉ tính lead khi hệ thống XÁC NHẬN): xem choKetQuaGui.
      // Trước 19-09-2026 fetch dùng `mode:'no-cors'`, không đọc được gì: Apps Script
      // trả 500 hay bị gỡ triển khai thì khách VẪN thấy "Đã gửi" và event VẪN bắn;
      // mất mạng thì event không bắn nhưng khách cũng VẪN thấy "Đã gửi" → mất đơn
      // mà không ai hay.
      // 19-09 → 29-12-2026 còn nhánh 'khong_ro' (gửi hỏng nhưng hỏi lại Apps Script thì thông → báo đã gửi): mạng đứt
      // đúng lúc bấm rồi thông lại là khách thấy "Đã gửi" mà đơn không nằm ở đâu. Nay không nơi nào xác nhận là báo lỗi;
      // khách gửi lại thì app gộp đơn trùng, chỉ dư nhiều nhất một dòng Sheet.
      // Đọc được trả lời vì webhook trả JSON kèm `Access-Control-Allow-Origin: *` (doGet trả
      // {"status":"ok",...}, kiểm 19-09-2026). Body URLSearchParams là "simple
      // request" nên không có preflight OPTIONS — thứ Apps Script không xử lý được.
      // Đường chính: app quản lý đặt bàn (xem guiDonVaoApp) — chạy song song với Apps Script.
      const trangVaoApp = khoPhien.getItem('xomleo_landing_page') || (window.location.pathname + window.location.search);
      const donApp = guiDonVaoAppHaiLan({
        brand: 'xom_leo',
        name, phone, date, time,
        guests: parseInt(guests, 10) || 2,
        occasion: (occasion === 'Không có' || occasion === 'None') ? '' : occasion,
        note,
        source: '',
        medium, campaign, content,
        first_source: source,
        referrer: khoPhien.getItem('xomleo_landing_referrer') || document.referrer || '',
        landing_url: window.location.origin + trangVaoApp
      });
      // Đường dự phòng: Apps Script (Sheet + Telegram).
      const guiBangTinh = async () => {
        try {
          // keepalive: app nhận đơn là hiện phiếu ngay, khách bấm nút Zalo rời trang thì bản ghi Sheet vẫn đi tiếp.
          const res = await fetch(scriptURL, { method: 'POST', body: formData, keepalive: true });
          const data = JSON.parse(await res.text());
          const hong = !res.ok || !data || typeof data !== 'object' || /err|fail|invalid/i.test(String(data.status || data.result || ''));
          return hong ? 'loi' : 'xac_nhan';
        } catch (err) { // mất mạng, hoặc trả lời không phải JSON (trang lỗi của Google)
          console.warn('Apps Script không xác nhận đơn:', err);
          return 'loi';
        }
      };
      const ketQua = await choKetQuaGui(donApp, guiBangTinh());

      if (ketQua === 'loi') {
        hienLoiDatBan(isEnglish);
        // Mở khoá để khách gửi lại được ngay: đơn này chưa tới quán.
        try { khoPhien.removeItem('xomleo_last_booking'); } catch (e) { /* bỏ qua */ }
        submitBtn.innerHTML = originalHTML;
        submitBtn.removeAttribute('aria-busy');
        submitBtn.disabled = false;
        return;
      }
      // Don da di: bo ban nhap de lan sau mo trang khong dien lai don cu.
      try { khoPhien.removeItem(KHOA_NHAP); } catch (e) { /* bo qua */ }

      // Honeypot, rate limit và lỗi nhập liệu đều đã `return` phía trên nên không
      // lọt vào đây. KHÔNG gửi tên/số điện thoại/ghi chú của khách vào GA4.
      // Lead tính theo SĐT + ngày đặt: khách gửi lại để đổi giờ/số khách là cùng một lead.
      const tinhLead = !donDaGui[khoaLead];
      donDaGui[khoaDon] = Date.now();
      if (tinhLead) donDaGui[khoaLead] = Date.now();
      ghiDonDaGui(donDaGui);
      if (tinhLead) {
        const DIP = {
          'Không có': 'none', 'None': 'none',
          'Sinh nhật': 'birthday', 'Birthday': 'birthday',
          'Kỉ niệm': 'anniversary', 'Anniversary': 'anniversary',
          'Cầu Hôn': 'proposal', 'Proposal': 'proposal',
        };
        XL_DO.gui('generate_lead', {
          form_id: 'zaloBookingForm',
          lead_type: 'booking_form',
          cta_position: 'booking_form',
          guests: Number(guests) || undefined,
          occasion: DIP[occasion] || 'other',
        });
      }

      // Format ngày (từ YYYY-MM-DD sang DD/MM)
      let formattedDate = date;
      if (date && date.includes('-')) {
        const parts = date.split('-');
        formattedDate = `${parts[2]}/${parts[1]}`;
      }

      // Xây dựng tin nhắn theo văn phong giao tiếp tự nhiên
      let message = isEnglish
        ? `Hello Tiệm Nướng & Chill Xóm Lèo, I am ${name} (${phone}).\nI want to book a table on ${formattedDate} for ${guests} people at ${time}.`
        : `Chào Tiệm Nướng & Chill Xóm Lèo, mình là ${name} (${phone}).\nMình muốn đặt bàn ngày ${formattedDate} cho ${guests} người lúc ${time}.`;

      if (occasion && occasion !== 'Không có' && occasion !== 'None') {
        message += isEnglish ? ` Occasion: ${occasion}.` : ` tiệc ${occasion.toLowerCase()}.`;
      }
      if (note) {
        message += isEnglish ? ` Note: ${note}` : ` ghi chú: ${note}`;
      }

      // Tạo popup thông báo cảm ơn sang trọng
      // Sanitize user input to prevent XSS
      const safeName = escapeHTML(name);
      const safePhone = escapeHTML(phone);
      const safeGuests = escapeHTML(guests);

      // Hẹn thời điểm trả lời theo giờ Việt Nam (UTC+7), không theo múi giờ máy khách:
      // trong giờ mở cửa 15:00–23:00 thì "trong ít phút", ngoài giờ thì "khi quán mở cửa".
      const vnHour = new Date(Date.now() + 7 * 3600 * 1000).getUTCHours();
      const trongGio = vnHour >= 15 && vnHour < 23;
      const henTraLoi = isEnglish
        ? (trongGio ? dichJs('within a few minutes') : dichJs('once we open at 3pm (Vietnam time)'))
        : (trongGio ? 'trong ít phút' : 'khi quán mở cửa lúc 15:00');
      // 17-12-2026 (chủ quán chốt): dặn khách NHẮN ZALO cho quán, thay câu "nhân viên sẽ liên hệ lại" — khách đọc
      // câu cũ là ngồi chờ, trong khi quán cần trò chuyện để xem bàn và gửi định vị. Trang tiếng nước ngoài thêm
      // câu cho khách không dùng Zalo (form nhận cả số WhatsApp).
      const dam = (chu) => `<strong class="text-primary">${chu}</strong>`;
      const toastTitle = isEnglish ? dichJs('One more step: message us on Zalo') : 'Còn một bước: nhắn quán trên Zalo';
      const toastDesc = (isEnglish
        ? [dichJs('We have your details, {0}, but your table is not confirmed yet.', dam(safeName)),
          dichJs('Tap the button and send us a short message with your number {0} — our staff will check your table and send you our location {1}.', dam(safePhone), henTraLoi),
          dichJs('No Zalo? We will contact you at that number.')].join(/^(zh|ja)$/.test(XL_NN) ? '' : ' ')
        : `Quán đã nhận thông tin của ${dam(safeName)} nhưng bàn ${dam('chưa được xác nhận')}. Bạn bấm nút dưới, nhắn quán một câu kèm số ${dam(safePhone)} để nhân viên kiểm tra bàn và gửi định vị cho bạn ${henTraLoi} nhé.`)
        + `<span class="text-foreground/70 text-xs mt-2 block">📅 ${formattedDate} • 🕐 ${time} • 👥 ${isEnglish ? dichJs('{0} guests', safeGuests) : safeGuests + ' khách'}</span>`;

      const toast = document.createElement('div');
      toast.className = 'toast-dat-ban fixed top-10 left-1/2 -translate-x-1/2 bg-surface border border-primary/30 p-6 rounded-lg shadow-[0_10px_40px_rgba(160,63,0,0.15)] z-[9999] flex flex-col items-center text-center animate-fade-in max-w-sm w-11/12';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      toast.innerHTML = `
        <button type="button" data-toast-close class="absolute top-2 right-2 p-2 text-foreground/50 hover:text-foreground transition-colors" aria-label="${isEnglish ? dichJs('Close notification') : 'Đóng thông báo'}">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>
        <h4 class="text-lg font-serif text-primary mt-4 mb-2">${toastTitle}</h4>
        <p class="text-sm text-foreground/80 font-light mb-4 leading-relaxed">${toastDesc}</p>
        <a href="${ZALO_OA}" target="_blank" rel="noopener noreferrer" class="w-full inline-flex items-center justify-center gap-2 bg-[#0068FF] hover:bg-[#0055DD] text-white px-5 py-4 rounded-full text-sm font-bold uppercase tracking-wider transition-all duration-300 mb-4 shadow-lg hover:shadow-[#0068FF]/30 hover:-translate-y-0.5">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>
          ${isEnglish ? dichJs('Message us on Zalo') : 'Nhắn Zalo cho quán'}
        </a>
      `;
      document.body.appendChild(toast);

      // Cập nhật lại Text nút submit
      submitBtn.textContent = isEnglish ? dichJs('✓ REQUEST SENT') : '✓ ĐÃ GỬI THÔNG TIN';
      submitBtn.removeAttribute('aria-busy');

      // Dong toast bang nut X hoac Esc thi form duoc mo khoa lai (khong de nguoi dung ket o trang
      // thai nut submit disabled) va de lai mot dong co dinh duoi nut (29-10-2026): khach quay lai
      // khong thay form trong tron ma tuong chua gui duoc.
      // Toast KHONG tu tat (17-12-2026; truoc do tu tat sau 8 giay neu phieu khong tai duoc): no co nut
      // khach phai bam (WCAG 2.2.1), tat mat thi khach khong biet phai nhan quan.
      const lucGui = gioGui(Date.now(), isEnglish);
      let daDong = false;
      const bamEsc = (e) => { if (e.key === 'Escape') dongToast(); };
      const dongToast = () => {
        if (daDong) return;
        daDong = true;
        document.removeEventListener('keydown', bamEsc);
        if (document.body.contains(toast)) {
          toast.style.opacity = '0';
          toast.style.transform = 'translate(-50%, -20px)';
          toast.style.transition = 'opacity 0.5s, transform 0.5s';
          setTimeout(() => { if (document.body.contains(toast)) document.body.removeChild(toast); }, 500);
        }
        zaloForm.reset();
        submitBtn.innerHTML = originalHTML;
        submitBtn.disabled = false;
        baoDaGui(lucGui, isEnglish);
      };

      toast.querySelector('[data-toast-close]').addEventListener('click', dongToast);
      document.addEventListener('keydown', bamEsc);

      // Ve tau (js/ve-tau.js): ve xong thi them anh phieu "Yeu cau dat ban" + nut "Luu phieu" (truoc
      // 29-10-2026: "Ve dat ban" / "Luu ve tau" — khach tuong da dat xong). Tu 17-12-2026 phieu nam DUOI nut
      // Zalo: viec can lam truoc la nhan quan, va phieu hien cham khong day nut chay khoi ngon tay khach.
      // Khong tai duoc file ve thi thong bao chi khong co phieu.
      const tenVe = String(name).trim();
      let VE = null;
      // Ve in CHU hien thi cua lua chon dip (trang /zh/… dich chu nhung value van tieng Viet de
      // tin bao don cua quan doc duoc); "Không có"/"None" thi khong in dong dip.
      const oDip = document.getElementById('book_occasion');
      const dipVe = oDip && !/^(không có|none)$/i.test(oDip.value) ? ((oDip.selectedOptions[0] && oDip.selectedOptions[0].textContent.trim()) || occasion) : '';
      napVeTau().then((v) => { VE = v; return v.ve({ ten: tenVe, ngay: date, gio: time, khach: guests, dip: dipVe, en: isEnglish }); }).then((c) => {
        if (daDong) return;
        const anh = document.createElement('img');
        anh.className = 've-xem';
        anh.width = 1080;
        anh.height = 1350;
        anh.alt = isEnglish
          ? dichJs('Booking request from {0}: {1} at {2}, {3} guests — not confirmed yet, message us on Zalo', tenVe, formattedDate, time, guests)
          : `Yêu cầu đặt bàn của ${tenVe}: ngày ${formattedDate} lúc ${time}, ${guests} khách — chưa xác nhận, nhắn Zalo cho quán để xác nhận`;
        anh.src = c.toDataURL('image/jpeg', 0.86);
        const nut = document.createElement('button');
        nut.type = 'button';
        // Nut phu (vien, khong nen): nut chinh cua thong bao la nut Zalo.
        nut.className = 'inline-flex items-center gap-2 border border-primary/30 text-primary px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider';
        nut.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2M13 17v2M13 11v2"/></svg>'
          + (isEnglish ? dichJs('Save request') : 'Lưu phiếu');
        toast.append(anh, nut);
        nut.addEventListener('click', async () => {
          const cach = await VE.luu(c, isEnglish);
          if (cach !== 'cancel') XL_DO.gui('save_ticket', { method: cach });
        });
      }).catch(() => { /* khong ve duoc thi thong bao khong co phieu */ });
    });
  }

  // --- TOC Smooth Scroll without Hash Update ---
  const tocLinks = document.querySelectorAll('.blog-toc a[href^="#"]');
  if (tocLinks.length > 0) {
    tocLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        const targetId = decodeURIComponent(link.getAttribute('href').substring(1));
        const targetElement = document.getElementById(targetId);

        // Không có phần tử đích thì để nguyên hành vi mặc định của trình duyệt.
        // Nếu preventDefault ở đây, link hỏng sẽ im lặng hoàn toàn và khách tưởng
        // trang bị lỗi — đúng cái đã xảy ra với 613 link mục lục trên bản EN.
        if (!targetElement) return;

        // Ngăn trình duyệt tự động append #id vào URL
        e.preventDefault();

        // Tính toán vị trí cuộn có trừ hao cho fixed navbar
        const yOffset = -100;
        const y = targetElement.getBoundingClientRect().top + window.pageYOffset + yOffset;
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        window.scrollTo({
          top: y,
          behavior: reduce ? 'auto' : 'smooth'
        });
      });
    });
  }

  // --- Neo trong trang khi có content-visibility:auto (trang chủ) ---
  // Các section dưới màn hình của trang chủ để content-visibility:auto với chiều cao
  // tạm đo ở 412px (style.css, khối "BO QUA DUNG BO CUC"). Bấm #booking thì trình
  // duyệt tính đích theo chiều cao tạm, rồi các section vừa cuộn qua vẽ ra chiều cao
  // thật → dừng lệch. Đo 04-10-2026: "Giữ chỗ ngay" lố qua form 1.155–1.203px ở máy
  // tính, 106px ở điện thoại; vào thẳng /#booking từ nút "Đặt bàn" trang khác cũng
  // vậy. Cho các khối từ đầu trang tới đích vẽ thật NGAY trong lúc click — cuộn mặc
  // định của trình duyệt chạy sau đó nên tính đúng, vẫn giữ cuộn mượt + hash + tiêu điểm.
  const khoiHoan = [...document.querySelectorAll('section, footer')]
    .filter((el) => getComputedStyle(el).contentVisibility === 'auto');
  if (khoiHoan.length) {
    const veThatToi = (dich) => {
      khoiHoan.forEach((el) => {
        if (el.contains(dich) || (el.compareDocumentPosition(dich) & Node.DOCUMENT_POSITION_FOLLOWING)) {
          el.style.contentVisibility = 'visible';
        }
      });
    };
    const dichCua = (hash) => {
      try { return hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null; }
      catch (e) { return null; }
    };
    document.addEventListener('click', (e) => {
      const a = e.target && typeof e.target.closest === 'function' ? e.target.closest('a[href*="#"]') : null;
      if (!a) return;
      const u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname !== location.pathname) return;
      const dich = dichCua(u.hash);
      if (dich) veThatToi(dich);
    });
    // Vào trang bằng địa chỉ có #: trình duyệt đã cuộn theo chiều cao tạm → cuộn lại.
    const dichDau = dichCua(location.hash);
    if (dichDau) {
      veThatToi(dichDau);
      let yDaCuon = null;
      requestAnimationFrame(() => { dichDau.scrollIntoView({ behavior: 'auto' }); yDaCuon = window.scrollY; });
      // Lúc load ảnh đã có kích thước thật; chỉ chỉnh lại nếu khách chưa tự cuộn đi.
      window.addEventListener('load', () => {
        if (yDaCuon !== null && Math.abs(window.scrollY - yDaCuon) < 2) dichDau.scrollIntoView({ behavior: 'auto' });
      }, { once: true });
    }
  }

  // --- Floating Contact Buttons Injection ---
  if (!document.querySelector('.floating-contact')) {
    // Khoi nay truoc day hard-code tieng Viet nen tren ban EN nguoi dung tro nang
    // nghe nhan tieng Viet. Doc thang <html lang> chu KHONG dung cach
    // `pathname.includes('/en/')` nhu khoi dat ban: bai viet ban EN nam o duong
    // dan dang `/thien-vien-truc-lam-en/`, khong co '/en/' nen se doan sai.
    const nhan = !XL_LA_VI
      ? { vung: dichJs('Quick contact'), goi: dichJs('Call'), goiDay: dichJs('Call 076 452 7336'), zalo: dichJs('Chat on Zalo'), zaloDay: dichJs('Message the Xóm Lèo Zalo OA'), len: dichJs('Back to top') }
      : { vung: 'Liên hệ nhanh', goi: 'Gọi ngay', goiDay: 'Gọi điện 076 452 7336', zalo: 'Chat Zalo', zaloDay: 'Nhắn Zalo OA Xóm Lèo', len: 'Cuộn lên đầu trang' };
    const floatingHTML = `
      <div class="floating-contact" role="complementary" aria-label="${nhan.vung}">
                <a href="tel:0764527336" class="floating-btn btn-call" data-tooltip="${nhan.goi}" aria-label="${nhan.goiDay}">
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/>
          </svg>
        </a>
        <a href="https://zalo.me/2088563665550091969" target="_blank" rel="noopener noreferrer" class="floating-btn btn-zalo" data-tooltip="${nhan.zalo}" aria-label="${nhan.zaloDay}">
          <svg viewBox="0 7.4 24 9.2" fill="currentColor" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg"><path d="M12.49 10.2722v-.4496h1.3467v6.3218h-.7704a.576.576 0 01-.5763-.5729l-.0006.0005a3.273 3.273 0 01-1.9372.6321c-1.8138 0-3.2844-1.4697-3.2844-3.2823 0-1.8125 1.4706-3.2822 3.2844-3.2822a3.273 3.273 0 011.9372.6321l.0006.0005zM6.9188 7.7896v.205c0 .3823-.051.6944-.2995 1.0605l-.03.0343c-.0542.0615-.1815.206-.2421.2843L2.024 14.8h4.8948v.7682a.5764.5764 0 01-.5767.5761H0v-.3622c0-.4436.1102-.6414.2495-.8476L4.8582 9.23H.1922V7.7896h6.7266zm8.5513 8.3548a.4805.4805 0 01-.4803-.4798v-7.875h1.4416v8.3548H15.47zM20.6934 9.6C22.52 9.6 24 11.0807 24 12.9044c0 1.8252-1.4801 3.306-3.3066 3.306-1.8264 0-3.3066-1.4808-3.3066-3.306 0-1.8237 1.4802-3.3044 3.3066-3.3044zm-10.1412 5.253c1.0675 0 1.9324-.8645 1.9324-1.9312 0-1.065-.865-1.9295-1.9324-1.9295s-1.9324.8644-1.9324 1.9295c0 1.0667.865 1.9312 1.9324 1.9312zm10.1412-.0033c1.0737 0 1.945-.8707 1.945-1.9453 0-1.073-.8713-1.9436-1.945-1.9436-1.0753 0-1.945.8706-1.945 1.9436 0 1.0746.8697 1.9453 1.945 1.9453z"/></svg>
        </a>
      </div>
      
      <!-- Scroll to Top (Positioned dynamically) -->
      <button id="scrollToTopBtn" type="button" aria-label="${nhan.len}"
        class="fixed left-[16px] md:left-[24px] bottom-[24px] md:bottom-[24px] w-[42.5px] h-[42.5px] md:w-14 md:h-14 bg-foreground text-background rounded-full flex items-center justify-center shadow-2xl hover:bg-primary transition-all duration-500 group z-50 opacity-0 pointer-events-none translate-y-10">
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"
          class="group-hover:-translate-y-1 transition-transform" aria-hidden="true" focusable="false">
          <path d="m18 15-6-6-6 6"></path>
        </svg>
      </button>
    `;
    document.body.insertAdjacentHTML('beforeend', floatingHTML);
  }

  // --- Scroll to Top Button Visibility (optimized with rAF to prevent forced reflow) ---
  const scrollToTopBtn = document.getElementById('scrollToTopBtn');
  if (scrollToTopBtn) {
    // Truoc day nut dung onclick="..." noi tuyen. CSP cua site (script-src khong co
    // 'unsafe-hashes') CHAN moi handler noi tuyen nen bam khong cuon — do tren live
    // 14-09-2026: console bao vi pham CSP, scrollY dung yen. Gan qua addEventListener.
    scrollToTopBtn.addEventListener('click', () => {
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
    let scrollTicking = false;
    window.addEventListener('scroll', () => {
      if (!scrollTicking) {
        requestAnimationFrame(() => {
          if (window.scrollY > 300) {
            scrollToTopBtn.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-10');
            scrollToTopBtn.classList.add('opacity-100', 'pointer-events-auto', 'translate-y-0');
          } else {
            scrollToTopBtn.classList.add('opacity-0', 'pointer-events-none', 'translate-y-10');
            scrollToTopBtn.classList.remove('opacity-100', 'pointer-events-auto', 'translate-y-0');
          }
          scrollTicking = false;
        });
        scrollTicking = true;
      }
    }, { passive: true });
  }

  // --- Nhung iframe ben thu ba khi BAM (ban do chan trang, video trang Duong di) ---
  // Truoc day la <iframe loading="lazy">: ban do Google o chan trang tai 470–560 KB /
  // 26–29 request moi khi khach cuon toi, con /duong-di/ tai 1,24 MB ngay luc vao vi video
  // va ban do nam trong nguong lazy (do 14-09-2026). Nay HTML chi co the <a> tro sang
  // Google Maps / YouTube — tat JS van mo duoc — va bam vao thi thay bang iframe tai cho.
  document.querySelectorAll('a[data-nhung-iframe]').forEach((a) => {
    a.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; // mo tab moi thi de nguyen
      e.preventDefault();
      const f = document.createElement('iframe');
      f.src = a.dataset.nhungIframe;
      f.title = a.dataset.nhungTitle || '';
      f.setAttribute('allowfullscreen', '');
      if (a.dataset.nhungAllow) f.setAttribute('allow', a.dataset.nhungAllow);
      if (a.dataset.nhungReferrer) f.setAttribute('referrerpolicy', a.dataset.nhungReferrer);
      if (a.dataset.nhungClass) f.className = a.dataset.nhungClass;
      f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
      a.replaceWith(f);
      f.focus();
    });
  });

  // --- Video tu chay: nut dung / phat (05-10-2026) ---
  // Video nen trang chu (tu 768px) va 5 video TikTok trang Trai nghiem lap vo han, truoc day
  // khong co cach nao dung — WCAG 2.2.2: chuyen dong tu chay qua 5 giay ben canh noi dung
  // khac phai dung duoc. Script noi tuyen o tung trang van lo viec gan nguon + tu phat (va
  // KHONG tu phat khi may bat giam chuyen dong / tiet kiem du lieu); khoi nay chi them nut.
  // Bam "phat" khi video chua co nguon (bi bo qua vi giam chuyen dong) thi gan nguon tai cho.
  document.querySelectorAll('video[data-src]').forEach((v) => {
    const laNen = v.id === 'hero-video';
    const khung = laNen ? v.closest('.hero-cinematic') : v.parentElement;
    if (!khung) return;
    const nhan = !XL_LA_VI
      ? { dung: dichJs(laNen ? 'Pause background video' : 'Pause video'), phat: dichJs(laNen ? 'Play background video' : 'Play video') }
      : { dung: laNen ? 'Tạm dừng video nền' : 'Tạm dừng video', phat: laNen ? 'Phát video nền' : 'Phát video' };
    const ICON_DUNG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg>';
    const ICON_PHAT = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.2v13.6L19 12z"/></svg>';
    const nut = document.createElement('button');
    nut.type = 'button';
    nut.className = 'nut-video' + (laNen ? ' nut-video--hero' : '');
    const capNhat = () => {
      const dangPhat = !v.paused;
      nut.innerHTML = dangPhat ? ICON_DUNG : ICON_PHAT;
      nut.setAttribute('aria-label', dangPhat ? nhan.dung : nhan.phat);
      if (laNen) khung.classList.toggle('da-dung', !dangPhat);
    };
    nut.addEventListener('click', () => {
      if (!v.paused) { v.pause(); return; }
      if (!v.getAttribute('src') && !v.querySelector('source')) {
        v.dataset.loaded = '1'; // de script noi tuyen (IntersectionObserver) khong gan lan nua
        v.src = v.dataset.src;
        v.load();
      }
      const p = v.play();
      if (p && p.catch) p.catch(() => {});
    });
    v.addEventListener('play', capNhat);
    v.addEventListener('pause', capNhat);
    khung.appendChild(nut);
    capNhat();
  });

  // --- Đoàn tàu chạy viền form (từng toa riêng + dây xích) ---
  const trainTrack = document.getElementById('train-track');
  if (trainTrack) {
    const loco = trainTrack.querySelector('.bt-loco');
    const wagons = Array.from(trainTrack.querySelectorAll('.bt-wagon'));
    wagons.sort((a, b) => Number(a.dataset.car) - Number(b.dataset.car));
    const allCars = [loco, ...wagons].filter(Boolean);
    const chains = Array.from(trainTrack.querySelectorAll('.bt-chain'));
    chains.sort((a, b) => Number(a.dataset.chain) - Number(b.dataset.chain));

    if (allCars.length > 0) {
      const SPEED = 80;
      const CORNER_R = 64;        // khớp CSS border-radius 64px
      const GAP = 6;              // khe giữa hai toa, thanh nối .bt-chain (8px) phủ qua
      // Kích thước khớp SVG trong #train-track (css .bt-loco / .bt-wagon).
      // off = khoảng từ viền form tới tâm toa: bánh xe vừa chạm viền như chạy trên ray.
      const SIZE = (car) => car === loco ? { w: 60, h: 34, off: 16 } : { w: 46, h: 30, off: 15 };
      const sizes = allCars.map(SIZE);
      // Quãng đường lùi của từng toa so với đầu tàu: nửa toa trước + khe + nửa toa sau
      const lag = [0];
      for (let i = 1; i < sizes.length; i++) lag.push(lag[i - 1] + sizes[i - 1].w / 2 + GAP + sizes[i].w / 2);
      const CHAIN_OFF = 7.5;      // thanh nối nằm ngang tầm khung gầm, không phải giữa thân toa

      let headDist = 0;
      let lastTime = null;

      function getRoundedPerimeter(w, h, r) {
        return 2 * (w - 2 * r) + 2 * (h - 2 * r) + 2 * Math.PI * r;
      }

      function perimeterToPos(dist, w, h, r, OFFSET) {
        const sW = w - 2 * r;
        const sH = h - 2 * r;
        const arcLen = Math.PI * r / 2;
        const perimeter = 2 * sW + 2 * sH + 4 * arcLen;
        let d = ((dist % perimeter) + perimeter) % perimeter;

        if (d <= sW) return { x: r + d, y: -OFFSET, a: 0 };
        d -= sW;
        if (d <= arcLen) {
          const t = -Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
          return { x: (w - r) + (r + OFFSET) * Math.cos(t), y: r + (r + OFFSET) * Math.sin(t), a: (t + Math.PI / 2) * 180 / Math.PI };
        }
        d -= arcLen;
        if (d <= sH) return { x: w + OFFSET, y: r + d, a: 90 };
        d -= sH;
        if (d <= arcLen) {
          const t = (d / arcLen) * (Math.PI / 2);
          return { x: (w - r) + (r + OFFSET) * Math.cos(t), y: (h - r) + (r + OFFSET) * Math.sin(t), a: (t + Math.PI / 2) * 180 / Math.PI };
        }
        d -= arcLen;
        if (d <= sW) return { x: (w - r) - d, y: h + OFFSET, a: 180 };
        d -= sW;
        if (d <= arcLen) {
          const t = Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
          return { x: r + (r + OFFSET) * Math.cos(t), y: (h - r) + (r + OFFSET) * Math.sin(t), a: (t + Math.PI / 2) * 180 / Math.PI };
        }
        d -= arcLen;
        if (d <= sH) return { x: -OFFSET, y: (h - r) - d, a: 270 };
        d -= sH;
        const t = Math.PI + (d / arcLen) * (Math.PI / 2);
        return { x: r + (r + OFFSET) * Math.cos(t), y: r + (r + OFFSET) * Math.sin(t), a: (t + Math.PI / 2) * 180 / Math.PI };
      }

      // Tau DUNG O GA (05-10-2026) khi: may bat giam chuyen dong (truoc day CSS chi tat banh xe
      // + khoi, con ca doan tau van chay vong vinh vien), hoac khach dang thao tac form — re
      // chuot len form hay tieu diem dang o trong form. Hinh chay vong quanh o dang go la thu
      // gay xao nhang nhat trang; dung lai thi tau van nam dung cho tren ray.
      const giamChuyenDong = window.matchMedia('(prefers-reduced-motion: reduce)');
      const theForm = trainTrack.parentElement;
      let dangThaoTac = false;
      let reChuot = false;
      const duocChay = () => trainVisible && !dangThaoTac && !reChuot && !giamChuyenDong.matches;

      // Moi luc chi co TOI DA MOT khung dang cho ve (rafId): dung/chay lai nhieu lan lien tiep
      // khong de sinh hai vong lap song song, moi vong ton mot lan doc bo cuc moi khung.
      let rafId = 0;
      const henVe = () => { if (!rafId) rafId = requestAnimationFrame(tick); };

      function tick(ts) {
        rafId = 0;
        if (!lastTime) lastTime = ts;
        const dt = (ts - lastTime) / 1000;
        lastTime = ts;

        const rect = trainTrack.getBoundingClientRect();
        const w = rect.width, h = rect.height, r = CORNER_R;
        const peri = getRoundedPerimeter(w, h, r);

        if (duocChay()) headDist = (headDist + SPEED * dt) % peri;

        // Tính vị trí từng toa
        allCars.forEach((car, i) => {
          const pos = perimeterToPos(headDist - lag[i], w, h, r, sizes[i].off);
          const cw = sizes[i].w;
          const ch = sizes[i].h;
          // Chay bang transform chu KHONG phai left/top. left/top la thuoc tinh bo cuc
          // nen moi khung hinh Chrome ghi mot layout shift; Cloudflare Web Analytics
          // 29-08-2026 chi dich danh #train-track>div.bt-loco la nguon CLS lon nhat trang
          // chu (3 lan/6 gio). Probe tu dong khong bat duoc vi tau nam cuoi trang, ngoai
          // khung nhin — CLS chi dem phan tu TRONG khung nhin, ma khach thi cuon xuong.
          car.style.transform = 'translate(' + (pos.x - cw / 2) + 'px,' + (pos.y - ch / 2) + 'px) rotate(' + pos.a + 'deg)';
        });

        // Thanh nối đặt ở giữa khe hai toa liền kề, bám theo đường ray (kể cả ở góc bo)
        chains.forEach((chain, i) => {
          if (i < allCars.length - 1) {
            const mid = headDist - (lag[i] + sizes[i].w / 2 + GAP / 2);
            const p = perimeterToPos(mid, w, h, r, CHAIN_OFF);
            chain.style.transform = 'translate(' + (p.x - 4) + 'px,' + (p.y - 1) + 'px) rotate(' + p.a + 'deg)';
          }
        });

        if (duocChay()) henVe();
        else lastTime = null; // chay lai thi buoc dau tien dt = 0, tau khong giat toi
      }
      let trainVisible = false;
      // Goi moi khi mot dieu kien doi: bat/tat banh xe + khoi (CSS .dang-chay) roi hen mot khung.
      // Duoc chay thi khung do noi tiep thanh vong lap; dang dung thi chi ve MOT khung de tau
      // nam dung cho tren ray (lan dau hien khi giam chuyen dong, hoac sau khi doi kich thuoc).
      const capNhatTau = () => {
        trainTrack.classList.toggle('dang-chay', duocChay());
        if (trainVisible) henVe();
      };
      if (theForm) {
        theForm.addEventListener('focusin', () => { dangThaoTac = true; capNhatTau(); });
        theForm.addEventListener('focusout', (e) => {
          if (theForm.contains(e.relatedTarget)) return;
          dangThaoTac = false; capNhatTau();
        });
        theForm.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { reChuot = true; capNhatTau(); } });
        theForm.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { reChuot = false; capNhatTau(); } });
      }
      if (giamChuyenDong.addEventListener) giamChuyenDong.addEventListener('change', capNhatTau);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
          trainVisible = entries[0].isIntersecting;
          // bánh xe quay + khói (CSS) chỉ chạy khi tàu đang hiện trên màn hình
          capNhatTau();
        }, { threshold: 0.1 }).observe(trainTrack);
      } else {
        trainVisible = true;
        capNhatTau();
      }
      window.addEventListener('resize', () => { if (trainVisible) henVe(); }, { passive: true });
    }
  }

  // --- Giao dien 3D "sach dung noi" (26-12-2026, css/style.css NANG CAP 10) ---
  // (a) Hero may tinh: tach svg tranh vom thanh 5 lop + thanh khung day, de HTML 7 trang chu khong phai doi.
  // (b) Nghieng theo chuot: chi chuot that, tat khi giam chuyen dong; vong rAF tu dung khi da ve yen.
  const tranhVom = document.querySelector('.canh-co-tich');
  const manRong = window.matchMedia('(min-width: 1024px)');
  const dungHop = () => {
    const svg = tranhVom.querySelector('.cs-nen');
    const canh = svg && svg.querySelector('g[clip-path]');
    const ray = tranhVom.querySelector('.cs-ray');
    if (!canh || !ray || canh.children.length !== 17) return; // tranh doi cau truc -> giu ban phang
    const NS = 'http://www.w3.org/2000/svg';
    const khungSvg = (lop) => {
      const s = document.createElementNS(NS, 'svg');
      s.setAttribute('viewBox', '0 0 440 470');
      s.setAttribute('focusable', 'false');
      if (lop) s.setAttribute('class', lop);
      return s;
    };
    const con = Array.from(canh.children);
    const hop = document.createElement('div');
    hop.className = 'cs-hop';
    // troi trang sao | rung xa | rung giua + nha kinh | cau (tau chay o day) | rung gan + nha go
    [[0, 4], [4, 5], [5, 8], [8, 9], [9, 17]].forEach(([tu, den], i) => {
      const lop = document.createElement('div');
      lop.className = 'cs-lop cs-lop' + (i + 1);
      const s = khungSvg();
      con.slice(tu, den).forEach((n) => s.appendChild(n));
      lop.appendChild(s);
      if (i === 0) tranhVom.querySelectorAll('.cs-lap').forEach((n) => lop.appendChild(n));
      if (i === 3) lop.appendChild(ray);
      hop.appendChild(lop);
    });
    const vom = svg.querySelector(':scope > path');
    const thanh = document.createDocumentFragment();
    for (let z = 8; z >= 1; z--) {
      const v = khungSvg('cs-vanh');
      const p = vom.cloneNode();
      p.setAttribute('stroke', z % 4 === 0 ? '#8E6B36' : '#4A3518');
      p.setAttribute('stroke-width', '5');
      v.appendChild(p);
      v.style.transform = 'translateZ(' + (-4 * z) + 'px)';
      thanh.appendChild(v);
    }
    vom.setAttribute('stroke-width', '5');
    canh.remove();
    svg.classList.add('cs-khung');
    tranhVom.insertBefore(hop, svg);
    tranhVom.insertBefore(thanh, svg);
    tranhVom.classList.add('co-3d');
  };
  if (tranhVom) {
    if (manRong.matches) dungHop();
    else manRong.addEventListener('change', dungHop, { once: true });
  }

  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const itDong = window.matchMedia('(prefers-reduced-motion: reduce)');
    // Mot vat: gia tri hien tai (x, y) duoi theo dich (dx, dy), ghi ra bien CSS qua ham ve
    const taoVat = (ve, xong) => {
      const v = { x: 0, y: 0, dx: 0, dy: 0, chay: false };
      const buoc = () => {
        v.x += (v.dx - v.x) * 0.12;
        v.y += (v.dy - v.y) * 0.12;
        if (Math.abs(v.dx - v.x) + Math.abs(v.dy - v.y) < 0.004) { v.x = v.dx; v.y = v.dy; v.chay = false; }
        ve(v.x, v.y);
        if (v.chay) requestAnimationFrame(buoc);
        else if (xong && !v.dx && !v.dy) xong();
      };
      v.toi = (dx, dy) => {
        v.dx = dx; v.dy = dy;
        if (!v.chay) { v.chay = true; requestAnimationFrame(buoc); }
      };
      return v;
    };
    const viTri = (e, el) => {
      const r = el.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1];
    };

    const hero = document.querySelector('.hero-go');
    const phai = hero && hero.querySelector('.hero-go-phai');
    if (phai) {
      const vat = taoVat((x, y) => {
        phai.style.setProperty('--mx', x.toFixed(3));
        phai.style.setProperty('--my', y.toFixed(3));
      });
      hero.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'mouse' && manRong.matches && !itDong.matches) vat.toi(...viTri(e, hero));
      }, { passive: true });
      hero.addEventListener('pointerleave', () => vat.toi(0, 0));
    }

    // The: vung nhan chuot (host) dung yen, vat nghieng la con neu co
    document.querySelectorAll('.the-mon-luoi > li, .review-card, .blog-item').forEach((host) => {
      const el = host.querySelector(':scope > .the-mon') || host;
      const goc = el === host ? 5 : 11;
      const vat = taoVat((x, y) => {
        el.style.setProperty('--rx', (-y * goc).toFixed(2) + 'deg');
        el.style.setProperty('--ry', (x * goc).toFixed(2) + 'deg');
      }, () => el.classList.remove('n3d'));
      host.addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse' || itDong.matches) return;
        el.classList.add('n3d');
        vat.toi(...viTri(e, host));
      }, { passive: true });
      host.addEventListener('pointerleave', () => vat.toi(0, 0));
    });
  }

  // --- Sao danh gia bai viet (27-10-2026) ---
  // Khoi <section class="sao-bai"> cuoi bai do tools/sao-bai.mjs chen va ghi so: diem + so luot chi
  // hien (va chi khai schema) khi bai co tu 5 phieu that. Khoi nay chi lo phan BAM: hien 5 nut sao,
  // gui phieu toi Apps Script (tools/sao/Code.gs), nho phieu cua may trong localStorage. Chu tren khoi
  // (cau hoi, cam on, bao loi) nam san trong HTML theo thu tieng cua trang — JS chi bat/tat hidden.
  // Diem tren trang KHONG doi ngay sau khi bam: so moi vao trang qua lan --keo --write hang ngay.
  // Dia chi Apps Script nam o data-sao-url (tools/sao-bai.mjs ghi tu "nguon" trong tools/sao/diem.json);
  // khoi chua co thuoc tinh do = chua trien khai Apps Script: khong hien nut nao.
  const khoiSao = document.querySelector('.sao-bai[data-sao][data-sao-url]');
  if (khoiSao) {
    const XL_SAO_URL = khoiSao.dataset.saoUrl;
    const trang = khoiSao.dataset.sao;   // duong dan ban Viet: moi thu tieng cua bai chung mot tong
    const nutSao = Array.from(khoiSao.querySelectorAll('.sao-bai-nut button'));
    const camOn = khoiSao.querySelector('[data-sao-cam-on]');
    const baoLoi = khoiSao.querySelector('[data-sao-loi]');
    const KHOA_SAO = 'xomleo_sao';
    const docSao = () => { try { return JSON.parse(localStorage.getItem(KHOA_SAO) || '{}'); } catch (e) { return {}; } };
    const ghiSao = (ds) => { try { localStorage.setItem(KHOA_SAO, JSON.stringify(ds)); } catch (e) { /* localStorage bị tắt — bỏ qua */ } };
    // Ma may ngau nhien: chi de Apps Script lay phieu MOI NHAT khi cung may cham lai, khong gan voi ai.
    function maMay(ds) {
      if (!/^[a-z0-9]{16,40}$/.test(ds.may || '')) {
        const b = new Uint8Array(12);
        crypto.getRandomValues(b);
        ds.may = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
      }
      return ds.may;
    }
    let khoa = false;
    const to = (n) => nutSao.forEach((b, i) => b.classList.toggle('sang', i < n));
    function daCham(n) {
      khoa = true;
      to(n);
      nutSao.forEach((b) => { b.disabled = true; b.setAttribute('aria-pressed', String(Number(b.value) === n)); });
      camOn.hidden = false;
    }

    khoiSao.hidden = false;
    khoiSao.querySelector('[data-sao-chon]').hidden = false;
    const cu = docSao()[trang];
    if (cu >= 1 && cu <= 5) daCham(cu);
    nutSao.forEach((b) => {
      const n = Number(b.value);
      b.addEventListener('pointerenter', () => { if (!khoa) to(n); });
      b.addEventListener('focus', () => { if (!khoa) to(n); });
      b.addEventListener('pointerleave', () => { if (!khoa) to(0); });
      b.addEventListener('blur', () => { if (!khoa) to(0); });
      b.addEventListener('click', async () => {
        if (khoa) return;
        khoa = true;
        to(n);
        nutSao.forEach((x) => { x.disabled = true; });
        baoLoi.hidden = true;
        const ds = docSao();
        let ok = false;
        try {
          // URLSearchParams = "simple request", khong co preflight OPTIONS (Apps Script khong xu ly
          // duoc) — giong form dat ban.
          const res = await fetch(XL_SAO_URL, { method: 'POST', body: new URLSearchParams({ trang, sao: String(n), may: maMay(ds) }) });
          ok = res.ok && (await res.json()).status === 'ok';
        } catch (e) { /* mất mạng, hoặc Apps Script không trả JSON */ }
        if (!ok) {
          khoa = false;
          to(0);
          nutSao.forEach((x) => { x.disabled = false; });
          baoLoi.hidden = false;
          return;
        }
        ds[trang] = n;
        ghiSao(ds);
        daCham(n);
        // Chi ban khi Apps Script xac nhan, va moi may chi mot lan moi bai (phieu nho trong
        // localStorage, nut khoa lai) — giong generate_lead. Tin hieu "khach da tim duoc thong tin"
        // de doc diem dung trong Path exploration (do-luong.md muc 3, 8). KHONG phai Key Event.
        XL_DO.gui('rate_page', { rating: n });
      });
    });
  }
});
