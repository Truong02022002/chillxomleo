// Ve tau sau khi dat ban — NAP LUC CAN, khong nam trong main.js (05-10-2026).
// main.js nap file nay khi khach bat dau dien form dat ban (doc URL tu data-ve-tau tren
// #zaloBookingForm, cache-bust.js giu hash), nen 99% luot xem trang khong phai tai ~4 KB nay.
// Can XL_HOANG_HON (const toan cuc cua main.js) de in gio mat troi lan cua ngay dat ban.
// --- Ve tau sau khi dat ban (05-10-2026) ---
// Gui form xong, khach nhan mot tam "ve tau" Ga Xom Leo ghi ten, ngay, gio, so khach, gio mat troi
// lan hom do — luu thanh anh hoac chia se thang vao Zalo tren dien thoai. Ve tren may khach
// (canvas), KHONG gui di dau; khong in so dien thoai. Khong co ma dat cho: don chua duoc xac nhan,
// nen ve dong dau "Da gui · cho goi xac nhan" de khong ai tuong da chac cho.
// Tieu de "Yeu cau dat ban" (29-10-2026): truoc la "Ve dat ban" — chu to nhat tren phieu, khach doc
// thanh "da co ve, da dat xong" ma bo qua con dau nho o goc.
// 22-11-2026 (chu site, xem anh khach chup): "Yeu cau dat ban" van bi doc thanh dat xong -> tieu de 2 dong
// "Yeu cau dat ban / da duoc gui", con dau "Da gui · cho goi xac nhan" -> "Chua xac nhan · cho quan lien he lai"
// (chu site chot chu "lien he lai", khong phai "goi lai" — quan co the nhan Zalo chu khong chi goi).
// 17-12-2026 (chu site): dong duoi con dau "Cho quan lien he lai" -> "Nhan Zalo de xac nhan" — quan muon khach
// nhan truoc de xem ban va gui dinh vi, khong de khach ngoi cho.
window.XL_VE = (function () {
  const W = 1080, H = 1350;
  // Theo giao dien 10-10-2026 ("go + giay da", style.css NANG CAP 9) tu 29-10-2026: tieu de + so = Oswald
  // (--font-serif), dong ten quan = chu viet tay (--font-tay), giay = --giay, muc = --muc-giay. Truoc do
  // ve van theo giao dien kem sang 24-09: Playfair, giay #FBF4E8.
  const HOA = 'Oswald, "Oswald Fallback", Arial, sans-serif';
  const TAY = '"Dancing Script Chu", "Dancing Script Fallback", cursive';
  const SANS = 'Signika, "Signika Fallback", "Segoe UI", sans-serif';
  const MAU = { nen: '#1A120C', giay: '#E9D6AF', muc: '#2B1C10', nau: '#574026', dong: '#7A4A1E', dongSang: '#D9A45C', ke: '#B89565', tem: '#9B2C1F' };
  // Dau may hoi nuoc: cung bo net voi icon trang Trai nghiem (24x24)
  // Toa do doc phan dau ve (22-11-2026, tieu de 2 dong): dong "GA XOM LEO", dau may (ti le + dinh),
  // co chu tieu de, duong chan dong 1 + khoang cach 2 dong, dong chu viet tay, vach trang tri
  const YD = { dau: 176, tau: 3.4, tauY: 192, co: 80, td: 356, cach: 98, tay: 520, vach: 552 };
  // Con dau do "Chua xac nhan": tam (x, y) va ti le phong so voi khung goc 256x104
  const DAU = { x: 800, y: 612, to: 1.3 };
  const TAU = ['M3 15.5V7.6h5.5v7.9', 'M2.2 7.6h7.1', 'M4.5 9.2h2.6v2.5H4.5z', 'M8.5 10.6h9.2a1.8 1.8 0 0 1 1.8 1.8v3.1', 'M15.1 10.6V7.4h2.5v3.2', 'M14.5 7.4h3.7', 'M2.4 15.5h18.3l1.3 2.1', 'M17.6 5.2a1.4 1.4 0 0 1 2.4-1.3 1.2 1.2 0 0 1 1.6 1.6'];

  const bo = (x, l, t, w, h, r) => {
    x.beginPath();
    x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r);
    x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath();
  };
  // Chu gian rong: ve tung ky tu (canvas.letterSpacing chua co tren moi trinh duyet)
  const chuGian = (x, s, px, py, gian, canh) => {
    const kt = [...s];
    const rong = kt.reduce((a, k) => a + x.measureText(k).width, 0) + gian * (kt.length - 1);
    const lui = { center: rong / 2, right: rong };
    let cx = px - (lui[canh] || 0);
    x.textAlign = 'left';
    kt.forEach((k) => { x.fillText(k, cx, py); cx += x.measureText(k).width + gian; });
  };
  // Co chu nho dan cho vua be ngang (kieu chua "{c}" la cho dien co chu); van khong vua thi cat
  // va them "…". Tra ve chuoi se ve; x.font de lai dung co da chon.
  const vua = (x, s, kieu, co, toiDa, nhoNhat) => {
    let c = co;
    const dat = (n) => { x.font = kieu.replace('{c}', n); return x.measureText(s).width; };
    while (c > nhoNhat && dat(c) > toiDa) c -= 2;
    if (dat(c) <= toiDa) return s;
    let t = s;
    while (t.length > 1 && x.measureText(t + '…').width > toiDa) t = t.slice(0, -1);
    return t.trimEnd() + '…';
  };

  // Ngoai tieng Viet: chu tieng Anh, hoac ban dich trong window.XL_DICH (js/ngon-ngu.js) neu trang co.
  const t = (s) => (window.XL_DICH && window.XL_DICH[s]) || s;

  async function ve(o) {
    const en = !!o.en;
    try {
      await Promise.all([
        document.fonts.load('600 92px Oswald', 'YÊU CẦU ĐẶT BÀN ĐÃ ĐƯỢC GỬI CHƯA XÁC NHẬN BOOKING REQUEST 0123456789/: 113 Huỳnh Tấn Phát'),
        document.fonts.load('400 44px "Dancing Script Chu"', 'Tiệm Nướng & Chill Xóm Lèo · Đà Lạt'),
        document.fonts.load('700 24px Signika', 'ĐÀ LẠT GA XÓM LÈO'),
        document.fonts.load('600 52px Signika', o.ten || 'a'),
      ]);
    } catch (e) { /* font loi thi ve bang font du phong */ }
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d');
    const [y, m, d] = String(o.ngay || '').split('-').map(Number);
    const hh = d ? XL_HOANG_HON.tinh(y, m, d) : null;

    // Nen go toi + vet sang dong
    x.fillStyle = MAU.nen; x.fillRect(0, 0, W, H);
    x.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < W; i += 9) x.fillRect(i, 0, 2, H);
    const sang = x.createRadialGradient(W / 2, -80, 40, W / 2, -80, 760);
    sang.addColorStop(0, 'rgba(217,164,92,0.30)'); sang.addColorStop(1, 'rgba(217,164,92,0)');
    x.fillStyle = sang; x.fillRect(0, 0, W, H);

    // Tam ve
    const L = 90, T = 96, R = 990, B = 1232, CAT = 968;
    x.save();
    x.shadowColor = 'rgba(0,0,0,0.5)'; x.shadowBlur = 44; x.shadowOffsetY = 20;
    x.fillStyle = MAU.giay; bo(x, L, T, R - L, B - T, 16); x.fill();
    x.restore();
    // Mep giay sam dan vao trong nhu to giay da tren trang chu (--giay-nen: vien chay sem)
    x.save();
    bo(x, L, T, R - L, B - T, 16); x.clip();
    const sem = x.createRadialGradient(W / 2, (T + B) / 2, 260, W / 2, (T + B) / 2, 760);
    sem.addColorStop(0, 'rgba(122,78,30,0)'); sem.addColorStop(1, 'rgba(122,78,30,0.30)');
    x.fillStyle = sem; x.fillRect(L, T, R - L, B - T);
    x.restore();
    x.strokeStyle = MAU.ke; x.lineWidth = 2; bo(x, L + 22, T + 22, R - L - 44, B - T - 44, 8); x.stroke();
    x.strokeStyle = 'rgba(138,100,40,0.5)'; x.lineWidth = 1.2; x.setLineDash([6, 6]);
    bo(x, L + 32, T + 32, R - L - 64, B - T - 64, 5); x.stroke(); x.setLineDash([]);
    // Hai khuyet tron + duong rang cua tach cuong ve
    x.fillStyle = MAU.nen;
    [L, R].forEach((cx) => { x.beginPath(); x.arc(cx, CAT, 34, 0, Math.PI * 2); x.fill(); });
    x.strokeStyle = 'rgba(138,100,40,0.7)'; x.lineWidth = 3; x.setLineDash([16, 12]);
    x.beginPath(); x.moveTo(L + 52, CAT); x.lineTo(R - 52, CAT); x.stroke(); x.setLineDash([]);

    // Dau ve
    x.fillStyle = MAU.dong; x.font = '700 24px ' + SANS;
    // 1922 nhu huy hieu "XOM LEO STATION · DA LAT 1922" cua giao dien (style.css NANG CAP 8, khop menu in)
    chuGian(x, en ? t('XOM LEO STATION · DA LAT 1922') : 'GA XÓM LÈO · ĐÀ LẠT 1922', W / 2, YD.dau, 7, 'center');
    x.save();
    x.translate(W / 2 - 11.9 * YD.tau, YD.tauY); x.scale(YD.tau, YD.tau);
    x.strokeStyle = MAU.muc; x.lineWidth = 1.45; x.lineCap = 'round'; x.lineJoin = 'round';
    TAU.forEach((p) => x.stroke(new Path2D(p)));
    [6, 11.2, 16.4].forEach((cx) => { x.beginPath(); x.arc(cx, 18.1, 1.8, 0, Math.PI * 2); x.stroke(); });
    x.restore();
    // Tieu de 2 dong "YEU CAU DAT BAN / DA DUOC GUI" (chu site 22-11-2026): mot dong "Yeu cau dat ban"
    // khach van doc thanh da dat ban thanh cong. In hoa nhu tieu de tren site; hai dong cung co chu,
    // ban dich dai hon (vd tieng Nga) thi nho dan cho vua khung.
    const hoa = (s) => s.toLocaleUpperCase(document.documentElement.lang || 'vi');
    const dongTD = [hoa(en ? t('Booking Request') : 'Yêu cầu đặt bàn'), hoa(en ? t('has been sent') : 'đã được gửi')];
    let coTD = YD.co;
    const rongTD = (n) => { x.font = '600 ' + n + 'px ' + HOA; return Math.max(...dongTD.map((s) => x.measureText(s).width)); };
    while (coTD > 56 && rongTD(coTD) > 780) coTD -= 2;
    x.fillStyle = MAU.muc; x.textAlign = 'center';
    dongTD.forEach((s, i) => x.fillText(vua(x, s, '600 {c}px ' + HOA, coTD, 780, coTD), W / 2, YD.td + i * YD.cach));
    x.fillStyle = MAU.dong;
    x.fillText(vua(x, en ? t('Xom Leo Grill & Chill · Da Lat') : 'Tiệm Nướng & Chill Xóm Lèo · Đà Lạt', '400 {c}px ' + TAY, 42, 760, 28), W / 2, YD.tay);
    // Vach trang tri: hai vach + mat thoi
    const yv = YD.vach;
    x.strokeStyle = MAU.dong; x.lineWidth = 2;
    x.beginPath(); x.moveTo(W / 2 - 150, yv); x.lineTo(W / 2 - 22, yv); x.moveTo(W / 2 + 22, yv); x.lineTo(W / 2 + 150, yv); x.stroke();
    x.fillStyle = MAU.dong; x.beginPath(); x.moveTo(W / 2, yv - 10); x.lineTo(W / 2 + 10, yv); x.lineTo(W / 2, yv + 10); x.lineTo(W / 2 - 10, yv); x.closePath(); x.fill();

    // Cac truong
    const nhan = (s, px, py) => { x.fillStyle = MAU.dong; x.font = '700 21px ' + SANS; chuGian(x, s, px, py, 5, 'left'); };
    const C1 = 170, C2 = 600;
    nhan(en ? t('GUEST') : 'HÀNH KHÁCH', C1, 600);
    // Toi da 440px: con dau do "Chua xac nhan" (phong to 22-11-2026) nam ben phai tu x ~635 o ngang dong ten
    const ten = vua(x, o.ten || '—', '600 {c}px ' + SANS, 56, 440, 32);
    x.fillStyle = MAU.muc; x.textAlign = 'left'; x.fillText(ten, C1, 664);
    const dip = o.dip && !/^(không có|none)$/i.test(o.dip) ? o.dip : '';
    if (dip) { x.fillStyle = MAU.tem; x.font = '600 26px ' + SANS; x.fillText((en ? t('Occasion: ') : 'Dịp: ') + dip, C1, 708); }

    nhan(en ? t('DATE') : 'NGÀY', C1, 770);
    nhan(en ? t('TIME') : 'GIỜ', C2, 770);
    x.fillStyle = MAU.muc; x.font = '600 62px ' + HOA; x.textAlign = 'left';
    x.fillText(d ? `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}` : '—', C1, 836);
    x.fillText(o.gio || '—', C2, 836);

    nhan(en ? t('GUESTS') : 'SỐ KHÁCH', C1, 892);
    nhan(en ? t('SUNSET THAT DAY') : 'HOÀNG HÔN HÔM ĐÓ', C2, 892);
    x.fillStyle = MAU.muc; x.font = '600 40px ' + SANS;
    x.fillText(String(o.khach || '—') + (en ? t(' guests') : ' người'), C1, 940);
    x.fillText(hh ? (en ? t('about ') : 'khoảng ') + XL_HOANG_HON.hm(hh.lan) : '—', C2, 940);

    // Dau do: chua phai xac nhan. Tu 22-11-2026 ghi thang "CHUA XAC NHAN" (truoc la "DA GUI" — trung voi
    // tieu de moi, va khong noi ro la chua co ban); cung ngay chu site bao "con dau to hon" -> phong
    // DAU.to lan, tam dich sang trai cho goc phai khong lo ra ngoai mep giay.
    x.save();
    x.translate(DAU.x, DAU.y); x.rotate(-0.17); x.scale(DAU.to, DAU.to);
    x.strokeStyle = MAU.tem; x.fillStyle = MAU.tem; x.globalAlpha = 0.86;
    x.lineWidth = 4; bo(x, -128, -52, 256, 104, 10); x.stroke();
    x.lineWidth = 1.5; bo(x, -118, -42, 236, 84, 6); x.stroke();
    x.textAlign = 'center';
    x.fillText(vua(x, en ? t('NOT CONFIRMED') : 'CHƯA XÁC NHẬN', '600 {c}px ' + HOA, 36, 216, 24), 0, 4);
    // Dong duoi: dai qua khung trong (216px) thi bot gian chu roi bot co chu
    const duoi = en ? t('MESSAGE US ON ZALO') : 'NHẮN ZALO ĐỂ XÁC NHẬN';
    let coDuoi = 15, gianDuoi = en ? 1.5 : 3;
    const rongDuoi = () => { x.font = '700 ' + coDuoi + 'px ' + SANS; return [...duoi].reduce((a, k) => a + x.measureText(k).width, 0) + gianDuoi * ([...duoi].length - 1); };
    while (rongDuoi() > 216 && gianDuoi > 1) gianDuoi -= 0.5;
    while (rongDuoi() > 216 && coDuoi > 11) coDuoi -= 1;
    chuGian(x, duoi, 0, 30, gianDuoi, 'center');
    x.restore();

    // Cuong ve
    nhan(en ? t('PLATFORM') : 'SÂN GA', C1, 1036);
    x.fillStyle = MAU.muc; x.font = '600 48px ' + HOA; x.textAlign = 'left';
    x.fillText('113 Huỳnh Tấn Phát', C1, 1094);
    x.fillStyle = MAU.nau; x.font = '400 27px ' + SANS;
    x.fillText(en ? t('Trai Mat, Da Lat · open 15:00–23:00') : 'Trại Mát, Đà Lạt · mở cửa 15:00–23:00', C1, 1140);
    x.fillText(en ? t('Call +84 76 452 7336 · our Zalo OA') : 'Gọi 076 452 7336 · Zalo OA của quán', C1, 1180);

    x.fillStyle = MAU.dongSang; x.font = '600 26px ' + SANS;
    chuGian(x, 'XOMLEO.VN', W / 2, 1300, 9, 'center');
    return c;
  }

  // Dien thoai: mo bang chia se (Zalo, Messenger...) voi tep anh; may tinh hoac khong chia se duoc
  // tep thi tai ve. Tra ve 'share' | 'download' | 'cancel' de do luong.
  async function luu(c, en) {
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (!blob) return 'cancel';
    const tenTep = en ? t('xom-leo-booking-request.png') : 'yeu-cau-dat-ban-xom-leo.png';
    if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare && typeof File === 'function') {
      const tep = new File([blob], tenTep, { type: 'image/png' });
      if (navigator.canShare({ files: [tep] })) {
        try { await navigator.share({ files: [tep], title: en ? t('My Xom Leo booking request') : 'Yêu cầu đặt bàn Xóm Lèo' }); return 'share'; }
        catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = tenTep;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    return 'download';
  }

  return { ve: ve, luu: luu };
})();
