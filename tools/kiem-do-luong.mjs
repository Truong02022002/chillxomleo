#!/usr/bin/env node
/**
 * Kiem cac su kien GA4 cua site van ban DUNG va DU (muc 247-250 cua cam nang).
 *
 * Ly do ton tai: su kien do luong hong am tham. Doi mot class, doi cau truc khoi
 * CTA hay doi id `#navbar` la `cta_position` sai het ma khong co loi nao hien ra —
 * chi vai tuan sau moi phat hien bao cao GA4 rong. Do cung la lop loi "tham chieu
 * chet sau refactor" da tai dien nhieu lan o repo nay.
 *
 * Cach dung:
 *   node tools/kiem-do-luong.mjs           # chay het cac phep thu, exit 1 neu co cai hong
 *   node tools/kiem-do-luong.mjs --giu     # giu Chrome lai de tu xem
 *
 * KHONG lam ban du lieu that: moi request toi Google (gtag/js, /g/collect,
 * google-analytics.com...) deu bi chan o tang CDP, con endpoint Apps Script cua
 * form dat ban duoc tra loi gia theo 4 kich ban (xem bien `appsScript`) — khong co
 * don dat ban nao duoc tao that.
 * Cach do: hook `dataLayer.push` roi doc lenh gtag, khong can gtag.js chay.
 *
 * Yeu cau: Chrome tren may (khong can cai npm package nao).
 *
 * Hop dong du lieu (ten su kien, tham so, gia tri hop le, viec con lai trong GA4 admin):
 * xem tools/do-luong.md. Sua khoi do luong thi sua ca file do.
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GIU_CHROME = process.argv.includes('--giu');
const CHROME = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
].find((p) => fs.existsSync(p));
if (!CHROME) { console.error('Khong tim thay Chrome.'); process.exit(2); }

// Profile PHAI o duong dan ngan: duong dan dai vuot MAX_PATH 260 lam service
// worker cua site chet gia (da vap 15-09-2026).
const TAM_NGAN = 'C:/Users/PHANDU~1/AppData/Local/Temp/'; // may khac thi dung thu muc tam cua may do
const PROFILE = (process.platform === 'win32' ? (fs.existsSync(TAM_NGAN) ? TAM_NGAN : os.tmpdir().replace(/\\/g, '/') + '/') : '/tmp/') + 'xl-do-' + Date.now();
const CDP_PORT = 9470 + (Date.now() % 90);
const WEB_PORT = 8850 + (Date.now() % 90);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };

const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const fp = path.join(ROOT, p);
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); return res.end('404'); }
  // no-store: khong thi Chrome dung ban main.min.js cu trong cache va phep thu
  // bao sai (da vap 16-09-2026).
  res.writeHead(200, { 'Content-Type': MIME[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(fs.readFileSync(fp));
});
await new Promise((r) => server.listen(WEB_PORT, '127.0.0.1', r));

// Tren runner ubuntu-24.04 cua GitHub, AppArmor chan user namespace khong dac quyen
// nen sandbox cua Chrome khong khoi dong duoc (loi 'Operation not permitted'). Chi tat
// sandbox khi bien CI co mat; may lap trinh chay binh thuong van giu nguyen sandbox.
const TREN_CI = !!process.env.CI;
const chrome = spawn(CHROME, [
  '--headless=new', '--remote-debugging-port=' + CDP_PORT, '--user-data-dir=' + PROFILE,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--window-size=1280,900',
  ...(TREN_CI ? ['--no-sandbox', '--disable-dev-shm-usage'] : []),
  'about:blank',
], { stdio: ['ignore', 'ignore', 'pipe'] });
// Giu 2 KB cuoi stderr cua Chrome de in ra khi khong ket noi duoc (doc het luong de Chrome khong bi nghen).
let chromeLoi = '';
chrome.stderr.on('data', (b) => { chromeLoi = (chromeLoi + b.toString()).slice(-2048); });
let chromeThoat = null;
chrome.on('exit', (code, sig) => { chromeThoat = code ?? sig; });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Cho toi ~45 s: 12-10-2026 runner GitHub khoi dong Chrome cham hon 18 s (moc cu) -> exit 2 ma
// chua phep thu nao chay (11 lan truoc deu xanh). Log job chi admin repo doc duoc, nen loi in
// thanh annotation (::error::) — doc duoc cong khai qua API check-runs/<job>/annotations.
let target;
for (let i = 0; i < 150 && !target && chromeThoat === null; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:' + CDP_PORT + '/json/list')).json();
    // Loc 'chrome': target chrome://omnibox-popup cung co type 'page'.
    target = list.find((x) => x.type === 'page' && !x.url.startsWith('chrome') && !x.url.startsWith('devtools'));
  } catch (e) { /* Chrome chua len */ }
  if (!target) await sleep(300);
}
if (!target) {
  const lyDo = chromeThoat !== null ? 'Chrome thoat som (' + chromeThoat + ')' : 'het 45 s cho';
  const duoi = chromeLoi.replace(/\s+/g, ' ').trim().slice(-600);
  console.error('Khong ket noi duoc Chrome: ' + lyDo + '. stderr: ' + duoi);
  if (TREN_CI) console.log('::error title=Khong ket noi duoc Chrome::' + lyDo + ' | ' + duoi.replace(/[\r\n%]/g, ' '));
  process.exit(2);
}

const ws = new WebSocket(target.webSocketDebuggerUrl);
// readyState phai kiem truoc: su kien 'open' co the ban xong truoc khi gan listener.
if (ws.readyState !== 1) await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });

let id = 0;
const cho = new Map();
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && cho.has(m.id)) { cho.get(m.id)(m); cho.delete(m.id); }
});
const goi = (method, params = {}) => new Promise((res, rej) => {
  const i = ++id;
  cho.set(i, (m) => (m.error ? rej(new Error(method + ': ' + JSON.stringify(m.error))) : res(m.result)));
  ws.send(JSON.stringify({ id: i, method, params }));
});

const CHAN = /google-analytics\.com|analytics\.google\.com|googletagmanager\.com|google\.com\/(g|ccm|pagead)\/|doubleclick\.net|googlesyndication\.com|cloudflareinsights\.com|\/cdn-cgi\/rum/;
// Gia lap webhook Apps Script cua form dat ban. Webhook that tra JSON kem
// Access-Control-Allow-Origin: * (kiem 19-09-2026), site doc tra loi do de quyet dinh
// co tinh lead hay khong:
//   'ok'         POST tra {"status":"success"}                -> xac nhan
//   'server_loi' POST tra {"status":"error"}                  -> bao loi cho khach
//   'khong_doc'  POST tra 200 nhung THIEU CORS (site khong doc duoc), GET van thong -> KHONG phai xac nhan, bao loi
//   'loi_mang'   moi request deu that bai                     -> bao loi cho khach
//   'treo'       POST khong bao gio duoc tra loi (GET van thong)
// Tu 29-12-2026 app quan ly la duong CHINH: bon kich ban tren chi quyet ket qua khi app khong nhan duoc don.
let appsScript = 'ok';
let soChan = 0, soAppsScript = 0;
// App quan ly dat ban (12-12-2026: form gui THEM mot ban don vao app.tramdungchill.vn): request ra app KHONG
// bao gio di that — giu lai, ghi than don vao donApp, tra loi gia theo appDatBan
// ('ok' | 'server_loi' | 'loi_mang' | 'cham' = 5,5 giay moi tra ok | 'treo' = khong tra loi
//  | 'loi_lan_dau' = lan gui dau mat mang, lan sau nhan: mang chop dung luc bam).
let appDatBan = 'ok';
const donApp = [];
const b64 = (s) => Buffer.from(s).toString('base64');
const CORS = [{ name: 'Access-Control-Allow-Origin', value: '*' }, { name: 'Content-Type', value: 'application/json; charset=utf-8' }];

await goi('Page.enable');
await goi('Runtime.enable');
await goi('Network.enable');
await goi('Network.setCacheDisabled', { cacheDisabled: true });
await goi('Fetch.enable', { patterns: [{ urlPattern: '*' }] });

ws.addEventListener('message', async (e) => {
  const m = JSON.parse(e.data);
  if (m.method !== 'Fetch.requestPaused') return;
  const { requestId, request } = m.params;
  try {
    if (CHAN.test(request.url)) { soChan++; await goi('Fetch.failRequest', { requestId, errorReason: 'BlockedByClient' }); }
    else if (request.url.includes('script.google.com')) {
      soAppsScript++;
      const post = request.method === 'POST';
      if (appsScript === 'loi_mang') await goi('Fetch.failRequest', { requestId, errorReason: 'Failed' });
      else if (appsScript === 'treo' && post) return;
      // Phieu cham sao (tools/sao/Code.gs) tra {"status":"ok"}, khac webhook dat ban.
      else if (post && /(^|&)sao=/.test(request.postData || '')) await goi('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: CORS, body: b64(appsScript === 'server_loi' ? '{"status":"error","loi":"ban"}' : '{"status":"ok"}') });
      else if (!post) await goi('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: CORS, body: b64('{"status":"ok"}') });
      else if (appsScript === 'khong_doc') await goi('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'text/html' }], body: b64('<html>ok</html>') });
      else await goi('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: CORS, body: b64(appsScript === 'server_loi' ? '{"status":"error","message":"sheet"}' : '{"status":"success"}') });
    } else if (request.url.startsWith('https://app.tramdungchill.vn/')) {
      if (request.method === 'POST') {
        try { donApp.push(JSON.parse(request.postData || '{}')); } catch (err) { donApp.push({ khongDocDuoc: String(request.postData).slice(0, 200) }); }
      }
      if (appDatBan === 'treo') return;
      if (appDatBan === 'loi_lan_dau') { appDatBan = 'ok'; await goi('Fetch.failRequest', { requestId, errorReason: 'Failed' }); return; }
      if (appDatBan === 'cham') await sleep(5500);
      if (appDatBan === 'loi_mang') await goi('Fetch.failRequest', { requestId, errorReason: 'Failed' });
      else await goi('Fetch.fulfillRequest', { requestId, responseCode: appDatBan === 'server_loi' ? 500 : 200, responseHeaders: CORS, body: b64(appDatBan === 'server_loi' ? '{"error":"Server error"}' : '{"ok":true,"id":"kiem-thu"}') });
    } else await goi('Fetch.continueRequest', { requestId });
  } catch (err) { /* request da bi huy */ }
});

async function ev(expr) {
  const r = await goi('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'loi eval');
  return r.result.value;
}

async function moTrang(duongDan) {
  await goi('Page.navigate', { url: 'http://127.0.0.1:' + WEB_PORT + duongDan });
  for (let i = 0; i < 80; i++) { await sleep(200); if (await ev('document.readyState') === 'complete') break; }
  await sleep(400);
  await ev(`(function(){
    window.__ghi = [];
    window.dataLayer = window.dataLayer || [];
    var push0 = window.dataLayer.push.bind(window.dataLayer);
    window.dataLayer.push = function(){
      for (var i=0;i<arguments.length;i++){
        try { window.__ghi.push(JSON.parse(JSON.stringify(Array.prototype.slice.call(arguments[i])))); } catch(e) { window.__ghi.push(['?']); }
      }
      return push0.apply(null, arguments);
    };
    // Chan dieu huong that (tel:, tab moi) NHUNG listener cua site van chay truoc.
    document.addEventListener('click', function(e){ e.preventDefault(); }, true);
    return true;
  })()`);
}
const docEvent = async () => (await ev('JSON.stringify(window.__ghi)')).length
  ? JSON.parse(await ev('JSON.stringify(window.__ghi)')).filter((x) => x[0] === 'event').map((x) => ({ ten: x[1], tham: x[2] }))
  : [];
const xoaGhi = () => ev('window.__ghi = []');

const kq = [];
function bao(ten, dat, chiTiet) {
  kq.push({ ten, dat });
  console.log((dat ? '  DAT  ' : '  HONG ') + ten + (chiTiet ? ' | ' + chiTiet : ''));
}

async function thuBam(nhan, chon, tenMongDoi, kiem) {
  await xoaGhi();
  const co = await ev(`(function(){ var el = document.querySelector(${JSON.stringify(chon)}); if(!el) return 'KHONG-CO-PHAN-TU'; el.click(); return 'ok'; })()`);
  if (co !== 'ok') return bao(nhan, false, co + ' (' + chon + ')');
  await sleep(250);
  const ev1 = await docEvent();
  if (ev1.length !== 1) return bao(nhan, false, 'ban ' + ev1.length + ' event (phai la 1): ' + JSON.stringify(ev1.map((x) => x.ten)));
  if (ev1[0].ten !== tenMongDoi) return bao(nhan, false, 'ten sai: ' + ev1[0].ten);
  const loi = kiem ? kiem(ev1[0].tham) : null;
  bao(nhan, !loi, loi || JSON.stringify(ev1[0].tham));
}

// giuVanTay: giu van tay don da gui (localStorage) de thu phan chong trung don.
async function thuGuiForm(gia, giuVanTay = false) {
  return await ev(`(function(){
    try { sessionStorage.removeItem('xomleo_last_booking'); } catch(e){}
    ${giuVanTay ? '' : "try { localStorage.removeItem('xomleo_don_da_gui'); } catch(e){}"}
    var d = ${JSON.stringify(gia)};
    for (var k in d) { var el = document.getElementById(k); if (el) el.value = d[k]; }
    var f = document.getElementById('zaloBookingForm');
    if (!f) return 'KHONG-CO-FORM';
    if (!f.checkValidity()) {
      return 'FORM-KHONG-HOP-LE: ' + Array.prototype.filter.call(f.elements, function(el){ return !el.checkValidity(); })
        .map(function(el){ return el.id + ':' + el.validationMessage; }).join(' | ');
    }
    f.requestSubmit();
    return 'ok';
  })()`);
}
// Ngay den: hom nay + 7 ngay theo gio may (trinh duyet thu dung cung gio may). Truoc 03-12-2026 ghi cung
// '2026-12-01' -> qua ngay do form chan "ngay da qua", 10 phep thu form hong ca loat.
const NGAY_THU = (() => { const d = new Date(Date.now() + 7 * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
const GIA_HOP_LE = { book_name: 'Nguyen Van Kiem Thu', book_phone: '0912345678', book_guests: '4', book_note: '', book_date: NGAY_THU, book_time: '19:30', book_occasion: 'Sinh nhật' };

console.log('=== TRANG CHU (/) ===');
await moTrang('/');
bao('Tai trang khong tu ban event nao', (await docEvent()).length === 0);
await thuBam('Thanh dieu huong: so dien thoai -> click_call/navbar', '#navbar a[href^="tel:"]', 'click_call',
  (t) => (t.cta_position === 'navbar' && t.page_type === 'home' && t.contact_method === 'phone' ? null : 'tham so sai: ' + JSON.stringify(t)));
await thuBam('Nut noi: Zalo -> chat_open/zalo/floating', '.floating-contact a[href*="zalo.me"]', 'chat_open',
  (t) => (t.chat_channel === 'zalo' && t.cta_position === 'floating' ? null : 'tham so sai: ' + JSON.stringify(t)));
await thuBam('Nut noi: goi dien -> click_call/floating', '.floating-contact a[href^="tel:"]', 'click_call',
  (t) => (t.cta_position === 'floating' ? null : 'tham so sai: ' + JSON.stringify(t)));
await thuBam('Chan trang: Google Maps -> click_directions/footer', 'footer a[href*="google.com/maps"]', 'click_directions',
  (t) => (t.map_target === 'google_maps' && t.cta_position === 'footer' ? null : 'tham so sai: ' + JSON.stringify(t)));
await thuBam('Thanh dieu huong: Dat ban -> click_booking_cta/navbar', '#navbar a[href$="#booking"]', 'click_booking_cta',
  (t) => (t.cta_position === 'navbar' ? null : 'tham so sai: ' + JSON.stringify(t)));
await thuBam('Hero: Dat ban -> cta_position=hero', '.hero-cinematic a[href$="#booking"]', 'click_booking_cta',
  (t) => (t.cta_position === 'hero' ? null : 'cta_position=' + t.cta_position));

console.log('\n=== FORM DAT BAN ===');
// Trang thai giao dien sau khi gui: thong bao nao dang hien, du lieu khach nhap con
// khong, nut gui mo lai chua, khoa chong gui lap con khong.
const giaoDien = () => ev(`JSON.stringify({
  daGui: !!document.querySelector('[role="status"]'),
  baoLoi: !!document.querySelector('[role="alert"]'),
  tenConGiu: (document.getElementById('book_name') || {}).value === 'Nguyen Van Kiem Thu',
  nutMo: !document.querySelector('#zaloBookingForm button[type="submit"]').disabled,
  khoaGuiLap: (function () { try { return !!sessionStorage.getItem('xomleo_last_booking'); } catch (e) { return false; } })(),
})`).then(JSON.parse);
// Gui don roi doi toi khi khach thay "da gui" hoac "bao loi" (toi da n giay); tra ve ca so giay da doi.
async function guiVaDoi(toiDa, gia = GIA_HOP_LE) {
  const dau = Date.now();
  const gui = await thuGuiForm(gia);
  let gd = await giaoDien();
  while (!gd.daGui && !gd.baoLoi && Date.now() - dau < toiDa * 1000) { await sleep(150); gd = await giaoDien(); }
  const giay = (Date.now() - dau) / 1000;
  await sleep(400);
  const su = await docEvent();
  return { ...(await giaoDien()), gui, giay, lead: su.filter((x) => x.ten === 'generate_lead').length, suKien: su.map((x) => x.ten) };
}

appsScript = 'ok';
await xoaGhi();
const truocApp1 = donApp.length;
const g1 = await thuGuiForm(GIA_HOP_LE);
await sleep(2500);
{
  const e = await docEvent();
  const lead = e.filter((x) => x.ten === 'generate_lead');
  const t = lead[0]?.tham || {};
  const coPII = JSON.stringify(t).includes('0912345678') || JSON.stringify(t).toLowerCase().includes('kiem thu');
  const gd = await giaoDien();
  bao('App + webhook deu nhan don -> DUNG 1 generate_lead + bao da gui', g1 === 'ok' && e.length === 1 && lead.length === 1 && gd.daGui && !gd.baoLoi,
    g1 !== 'ok' ? g1 : 'event: ' + JSON.stringify(e.map((x) => x.ten)) + ' ' + JSON.stringify(gd));
  bao('generate_lead du ngu canh va KHONG co PII',
    !coPII && t.form_id === 'zaloBookingForm' && t.lead_type === 'booking_form' && t.guests === 4 && t.occasion === 'birthday',
    JSON.stringify(t));
  const vanTay = await ev(`localStorage.getItem('xomleo_don_da_gui') || ''`);
  bao('Van tay don KHONG chua SDT/ten tho', vanTay.length > 0 && !vanTay.includes('0912345678') && !/kiem/i.test(vanTay), vanTay.slice(0, 80));
  const d = donApp[donApp.length - 1] || {};
  bao('Gui THEM dung 1 ban don vao app quan ly (brand xom_leo, nguon de trong cho app tu ghi xomleo.vn)',
    donApp.length - truocApp1 === 1 && d.brand === 'xom_leo' && d.name === 'Nguyen Van Kiem Thu' && d.phone === '0912345678'
      && d.date === NGAY_THU && d.time === '19:30' && d.guests === 4 && d.occasion === 'Sinh nhật' && d.source === ''
      && typeof d.first_source === 'string' && d.first_source.length > 0 && /^http:\/\/127\.0\.0\.1:\d+\//.test(d.landing_url || ''),
    'ban gui app: +' + (donApp.length - truocApp1) + ' ' + JSON.stringify(d));
}
// 17-12-2026 (chu quan chot): gui xong thi dan khach NHAN ZALO OA cua quan — cung khung chat voi tin tu dong
// quan gui khach dat web — chu khong dan ngoi cho quan goi lai. Nut Zalo phai la nut DAU TIEN cua thong bao.
const ZALO_OA = 'https://zalo.me/2088563665550091969';
const HUA_GOI_LAI = /liên hệ lại|gọi lại|gọi xác nhận/;
// 19-12-2026 (chu quan chot): MOI nut / link Zalo tren site (nut noi, chan trang, link trong bai) dan Zalo OA
// cua quan — khong con link Zalo ca nhan cua so hotline.
{
  const z = JSON.parse(await ev(`JSON.stringify([].map.call(document.querySelectorAll('a[href*="zalo.me"]'), function (a) { return a.getAttribute('href'); }))`));
  bao('Moi link Zalo tren trang chu -> Zalo OA cua quan (nut noi + chan trang)', z.length >= 2 && z.every((h) => h === ZALO_OA), JSON.stringify(z));
}
{
  const n = JSON.parse(await ev(`JSON.stringify((function(){
    var t = document.querySelector('.toast-dat-ban');
    if (!t) return { co: false };
    var nut = t.querySelector('a[href], button:not([data-toast-close])');
    return { co: true, nutDau: nut ? (nut.getAttribute('href') || nut.textContent) : '', chu: t.textContent.replace(/\\s+/g, ' ').trim(), alt: (t.querySelector('img') || {}).alt || '' };
  })())`));
  bao('Gui xong -> noi ro ban CHUA xac nhan, nut dau tien mo Zalo OA cua quan, khong hua goi lai',
    n.co && n.nutDau === ZALO_OA && /chưa được xác nhận/.test(n.chu) && !HUA_GOI_LAI.test(n.chu + ' ' + n.alt), JSON.stringify(n));
}
await thuBam('Nut Zalo trong thong bao da gui -> chat_open/zalo/toast', '.toast-dat-ban a[href*="zalo.me"]', 'chat_open',
  (t) => (t.chat_channel === 'zalo' && t.cta_position === 'toast' ? null : 'tham so sai: ' + JSON.stringify(t)));
// Dong thong bao "Da gui" (bam X) -> form reset nhung con mot dong co dinh duoi nut kieu "xong"
// (29-10-2026): truoc day dong xong la khong con dau vet don da di. Tu 17-12-2026 dong nay co link Zalo OA.
const dongTrangThai = () => ev(`JSON.stringify((function(){
  var p = document.getElementById('booking-trang-thai');
  var a = p && p.querySelector('a[href]');
  return { cau: p ? p.textContent : '', link: a ? a.getAttribute('href') : '', xong: !!p && p.classList.contains('o-xong'), hien: !!p && getComputedStyle(p).display !== 'none' };
})())`).then(JSON.parse);
{
  await ev(`(function(){ var b = document.querySelector('.toast-dat-ban [data-toast-close]'); if (b) b.click(); return !!b; })()`);
  await sleep(800);
  const s = await dongTrangThai();
  const conToast = await ev(`!!document.querySelector('.toast-dat-ban')`);
  const tenTrong = await ev(`(document.getElementById('book_name') || {}).value === ''`);
  bao('Dong thong bao "Da gui" -> form reset, CON dong "da gui luc" kieu xong duoi nut, co link nhan Zalo OA',
    /đã gửi lúc/.test(s.cau) && s.xong && s.hien && !conToast && tenTrong && s.link === ZALO_OA && !HUA_GOI_LAI.test(s.cau), JSON.stringify({ ...s, conToast, tenTrong }));
}

// Chong trung don (26-10-2026): mo lai trang (nhu tab moi), het khoa 30 s, gui y het don vua
// xac nhan -> khong goi webhook, khong lead, bao da gui. Doi gio cung ngay -> van gui, khong lead.
appsScript = 'ok';
await moTrang('/');
await xoaGhi();
{
  const truoc = soAppsScript, truocApp = donApp.length;
  await thuGuiForm(GIA_HOP_LE, true);
  await sleep(1500);
  const coLead = (await docEvent()).some((x) => x.ten === 'generate_lead');
  const s = await dongTrangThai();
  bao('Gui lai y het don da xac nhan (24 gio, tab khac) -> KHONG goi webhook, KHONG lead, bao da gui',
    soAppsScript === truoc && donApp.length === truocApp && !coLead && /đã gửi lúc/.test(s.cau) && s.xong, 'webhook +' + (soAppsScript - truoc) + ' app +' + (donApp.length - truocApp) + ' | ' + JSON.stringify(s));
}
await moTrang('/');
await xoaGhi();
{
  const truoc = soAppsScript;
  await thuGuiForm({ ...GIA_HOP_LE, book_time: '20:00' }, true);
  await sleep(2500);
  const coLead = (await docEvent()).some((x) => x.ten === 'generate_lead');
  const gd = await giaoDien();
  bao('Doi gio cung SDT + ngay -> van gui don cho quan, KHONG tinh them lead',
    soAppsScript > truoc && !coLead && gd.daGui, 'webhook +' + (soAppsScript - truoc) + ' ' + JSON.stringify(gd));
}

// Bao loi CHI khi ca hai duong cung hong (29-12-2026: app nhan don la xong, xem khoi "App la duong chinh" ben duoi).
for (const [che, nhan] of [['loi_mang', 'Loi mang ca hai duong'], ['server_loi', 'App tra 500 + webhook tra {"status":"error"}']]) {
  appsScript = che;
  appDatBan = che;
  await moTrang('/');
  await xoaGhi();
  const gd = await guiVaDoi(8);
  // Truoc 19-09-2026 truong hop nay van hien "Da gui thong tin dat ban": khach tuong
  // da dat duoc ban ma quan khong nhan duoc gi.
  bao(nhan + ' -> khong generate_lead, BAO LOI, giu du lieu, cho gui lai',
    gd.lead === 0 && gd.baoLoi && !gd.daGui && gd.tenConGiu && gd.nutMo && !gd.khoaGuiLap, JSON.stringify(gd));
}
await thuBam('Nut goi trong thong bao loi -> click_call/toast', '[role="alert"] a[href^="tel:"]', 'click_call',
  (t) => (t.cta_position === 'toast' ? null : 'cta_position=' + t.cta_position));

// Khach bam gui lai tren cung trang, lan nay mang thong: bang "Chua gui duoc" cu phai bien mat, khong nam canh bang "Da gui".
appsScript = 'ok';
appDatBan = 'ok';
await xoaGhi();
{
  const gd = await guiVaDoi(8);
  bao('Gui lai sau khi loi -> da gui, 1 lead, KHONG con bang loi cu', gd.daGui && !gd.baoLoi && gd.lead === 1, JSON.stringify(gd));
}

// Khong noi nao XAC NHAN thi phai bao loi. 19-09 -> 29-12-2026 ca nay bao "da gui" (GET toi webhook van thong nen doan la
// don da toi): mang dut dung luc bam roi thong lai la khach tuong dat duoc ban ma don khong nam o dau.
appsScript = 'khong_doc';
appDatBan = 'server_loi';
await moTrang('/');
await xoaGhi();
{
  const gd = await guiVaDoi(8);
  bao('App loi, webhook khong doc duoc tra loi (GET van thong) -> BAO LOI, khong lead, giu du lieu',
    gd.lead === 0 && gd.baoLoi && !gd.daGui && gd.tenConGiu && gd.nutMo, JSON.stringify(gd));
}

// App quan ly loi / mat mang: Apps Script la duong du phong -> khach van thay da gui, van dung 1 generate_lead,
// khong bao loi (don van vao Sheet + tin bao nhan vien nhu cu).
for (const [che, nhan] of [['server_loi', 'App quan ly tra 500'], ['loi_mang', 'App quan ly mat mang']]) {
  appsScript = 'ok';
  appDatBan = che;
  await moTrang('/');
  await xoaGhi();
  const truocApp = donApp.length;
  const gd = await guiVaDoi(8);
  bao(nhan + ' -> thu lai app MOT lan, khach VAN thay da gui, dung 1 generate_lead, khong bao loi',
    donApp.length === truocApp + 2 && gd.lead === 1 && gd.daGui && !gd.baoLoi, 'app +' + (donApp.length - truocApp) + ' ' + JSON.stringify(gd));
}
appDatBan = 'ok';

// App la duong chinh (29-12-2026): app nhan don la bao khach NGAY, Apps Script treo / loi khach khong phai biet.
// [app, apps script, nhan, giay toi thieu, giay toi da, ket qua mong doi, so lead]
for (const [app, sheet, nhan, tu, den, mong, soLead] of [
  ['ok', 'treo', 'App nhan don, Apps Script TREO', 0, 2, 'da gui', 1],
  ['ok', 'loi_mang', 'App nhan don, Apps Script mat mang', 0, 2, 'da gui', 1],
  ['ok', 'server_loi', 'App nhan don, Apps Script tra loi', 0, 2, 'da gui', 1],
  ['cham', 'ok', 'App cham 5,5 giay, Apps Script nhan roi', 3.5, 5, 'da gui', 1],
  ['cham', 'server_loi', 'App cham 5,5 giay roi nhan, Apps Script loi', 5, 7, 'da gui', 1],
  ['loi_lan_dau', 'loi_mang', 'Mang chop luc bam: ca hai duong dut, app nhan o lan gui lai', 1, 4, 'da gui', 1],
  ['treo', 'loi_mang', 'App treo, Apps Script mat mang', 24, 27, 'bao loi', 0],
  ['server_loi', 'treo', 'App loi, Apps Script treo (mang van thong)', 24, 27, 'bao loi', 0],
]) {
  appsScript = sheet;
  appDatBan = app;
  await moTrang('/');
  await xoaGhi();
  const gd = await guiVaDoi(den + 4);
  const { giay, lead } = gd;
  const ra = gd.daGui ? (gd.baoLoi ? 'CA HAI BANG' : 'da gui') : gd.baoLoi ? 'bao loi' : 'KHONG BAO GI';
  bao(nhan + ' -> ' + mong + ' sau ' + tu + '-' + den + ' giay, ' + soLead + ' lead', ra === mong && giay >= tu && giay <= den && lead === soLead,
    ra + ' sau ' + giay.toFixed(1) + ' giay, lead ' + lead);
}
appsScript = 'ok';
appDatBan = 'ok';

// Trinh duyet chan luu du lieu (tat cookie, webview khoa): moi lenh sessionStorage / localStorage deu NEM loi. Truoc
// 29-12-2026 khach bam gui ma khong co gi xay ra.
{
  const { identifier } = await goi('Page.addScriptToEvaluateOnNewDocument', { source: `for (const k of ['sessionStorage', 'localStorage'])
    Object.defineProperty(window, k, { configurable: true, get() { throw new DOMException('chan luu du lieu', 'SecurityError'); } });` });
  await moTrang('/');
  const chan = await ev(`(function(){ try { window.sessionStorage; return false; } catch (e) { return true; } })()`);
  await xoaGhi();
  const truocApp = donApp.length;
  const gd = await guiVaDoi(8);
  bao('Trinh duyet chan luu du lieu -> don VAN di, bao da gui, 1 lead', chan && donApp.length === truocApp + 1 && gd.daGui && !gd.baoLoi && gd.lead === 1,
    'chan=' + chan + ' app +' + (donApp.length - truocApp) + ' ' + JSON.stringify(gd));
  await goi('Page.removeScriptToEvaluateOnNewDocument', { identifier });
}

console.log('\n=== NGUON TRUY CAP GHI VAO DON DAT BAN ===');
// Co UTM thi nguon = "<trang vao>/<utm_source>" va medium nam o khoa rieng — ghep medium
// vao nguon thi Apps Script noi them lan nua thanh "organic / organic" (vap 19-09-2026).
for (const [duong, mongDoi, medium] of [
  ['/?fbclid=IwAR0kiemthu', 'Facebook'],
  ['/?gclid=kiemthu', 'Google Ads'],
  ['/menu/?utm_source=google_maps&utm_medium=organic&utm_campaign=gbp', 'menu/google_maps', 'organic'],
  ['/?utm_source=facebook&utm_medium=paid_social', 'trang_chu/facebook', 'paid_social'],
  ['/thien-vien-truc-lam/?utm_source=zalo&utm_medium=social', 'bai_viet/zalo', 'social'],
  // ChatGPT tu gan utm_source=chatgpt.com vao link trich dan tu nhien -> nhom AI.
  // medium null: 'social' cua ca Zalo ngay truoc khong duoc dinh sang (truoc 05-10-2026
  // van dinh, nen vao bang quang cao cpc roi vao lai bang link Facebook thanh "Facebook Ads").
  ['/?utm_source=chatgpt.com', 'AI: ChatGPT', null],
  // Quang cao ChatGPT: OpenAI tu gan oppref. Truoc 05-10-2026 ca hai ca duoi bi ghi
  // "AI: ChatGPT" (lan vao trich dan tu nhien).
  ['/?oppref=kiemthu', 'ChatGPT Ads', null],
  ['/menu/?utm_source=chatgpt&utm_medium=cpc&utm_campaign=thu&oppref=kiemthu', 'menu/chatgpt', 'cpc'],
]) {
  await moTrang(duong);
  const nguon = await ev("sessionStorage.getItem('xomleo_traffic_source')");
  const med = await ev("sessionStorage.getItem('xomleo_utm_medium')");
  // fbclid Facebook gan vao MOI link di ra, ke ca bai dang thuong — khong duoc suy ra "Ads".
  // medium undefined = khong kiem; null = phai rong.
  bao('Vao ' + duong + ' -> nguon "' + mongDoi + '"', nguon === mongDoi && (medium === undefined || med === medium), 'nhan: ' + nguon + ' | medium: ' + med);
}

appsScript = 'ok';
await moTrang('/');
await xoaGhi();
await thuGuiForm(Object.assign({}, GIA_HOP_LE, { book_honeypot: 'bot' }));
await sleep(1500);
bao('Bot dien honeypot -> khong ban event nao', (await docEvent()).length === 0);

console.log('\n=== BAI VIET ===');
await moTrang('/thien-vien-truc-lam/');
await thuBam('Bai du lich -> page_type=blog_post, intent_stage=awareness', '#navbar a[href^="tel:"]', 'click_call',
  (t) => (t.page_type === 'blog_post' && t.intent_stage === 'awareness' && t.page_language === 'vi' ? null : 'tham so sai: ' + JSON.stringify(t)));
await thuBam('Khoi phu cuoi bai -> cta_position=article_aside', 'aside a[href$="#booking"]', 'click_booking_cta',
  (t) => (t.cta_position === 'article_aside' ? null : 'cta_position=' + t.cta_position));

await moTrang('/quan-nuong-da-lat-view-xe-lua/');
await thuBam('CTA giua than bai -> cta_position=article_body', 'main article p a[href$="#booking"]', 'click_booking_cta',
  (t) => (t.cta_position === 'article_body' ? null : 'cta_position=' + t.cta_position));
await thuBam('Bai ve quan -> intent_stage=consideration', '#navbar a[href^="tel:"]', 'click_call',
  (t) => (t.intent_stage === 'consideration' ? null : 'intent_stage=' + t.intent_stage));

console.log('\n=== BAN EN / MENU ===');
await moTrang('/en/');
await thuBam('Ban EN -> page_language=en', '#navbar a[href^="tel:"]', 'click_call',
  (t) => (t.page_language === 'en' && t.page_type === 'home' ? null : 'tham so sai: ' + JSON.stringify(t)));
await moTrang('/menu/');
await thuBam('Trang menu -> page_type=menu, intent_stage=action', '#navbar a[href^="tel:"]', 'click_call',
  (t) => (t.page_type === 'menu' && t.intent_stage === 'action' ? null : 'tham so sai: ' + JSON.stringify(t)));

console.log('\n=== BAC DLN -> CONTENT GROUP ===');
// Lenh config phai mang content_group = <html data-dln> (do-luong.md muc 4). Doc thang
// dataLayer chu khong doc __ghi: config co the da vao hang doi truoc luc moTrang cai hook.
for (const [duong, mongDoi] of [['/', '5-act'], ['/en/', '5-act'], ['/menu/', '4-rate'], ['/thien-vien-truc-lam/', '1-orient']]) {
  await moTrang(duong);
  const cfg = JSON.parse(await ev(`(function(){
    window.dispatchEvent(new Event('scroll'));   // nhanh tuong tac cua doan GA: nap ngay
    return JSON.stringify((window.dataLayer || []).filter(function(x){ return x[0] === 'config'; })
      .map(function(x){ return Array.prototype.slice.call(x); }));
  })()`));
  const cg = cfg.length === 1 ? (cfg[0][2] || {}).content_group : undefined;
  bao(duong + ' -> config gui content_group=' + mongDoi, cfg.length === 1 && cg === mongDoi, 'config: ' + JSON.stringify(cfg));
}

console.log('\n=== CHAM SAO -> rate_page ===');
// rate_page chi ban khi Apps Script xac nhan phieu, moi may mot lan moi bai (do-luong.md muc 3).
const bamSao = async (n) => {
  await xoaGhi();
  const co = await ev(`(function(){ var b = document.querySelector('.sao-bai-nut button[value="${n}"]'); if(!b) return 'KHONG-CO-NUT'; if(b.disabled) return 'NUT-KHOA'; b.click(); return 'ok'; })()`);
  await sleep(1500);
  return { co, e: await docEvent() };
};
await moTrang('/thien-vien-truc-lam/');
appsScript = 'server_loi';
{
  const { co, e } = await bamSao(4);
  const loiHien = await ev(`!document.querySelector('[data-sao-loi]').hidden`);
  bao('Phieu sao bi tu choi -> khong ban event, bao loi, mo lai nut', co === 'ok' && e.length === 0 && loiHien, co + ' | ' + JSON.stringify(e.map((x) => x.ten)));
}
appsScript = 'ok';
{
  const { co, e } = await bamSao(5);
  const t = e[0] && e[0].tham;
  const khoaThua = t ? Object.keys(t).filter((k) => !['page_type', 'intent_stage', 'page_language', 'rating'].includes(k)) : [];
  bao('Phieu sao duoc xac nhan -> 1 rate_page, rating=5 (so), chi tham so ngu canh',
    co === 'ok' && e.length === 1 && e[0].ten === 'rate_page' && t.rating === 5 && t.page_type === 'blog_post' && t.page_language === 'vi' && khoaThua.length === 0,
    co + ' | ' + JSON.stringify(e));
}
await moTrang('/thien-vien-truc-lam/');
{
  const { co, e } = await bamSao(3);
  bao('Mo lai bai da cham -> nut khoa, khong ban lan hai', co === 'NUT-KHOA' && e.length === 0, co + ' | ' + JSON.stringify(e.map((x) => x.ten)));
}
await moTrang('/en/');
bao('Trang chu khong co khoi cham sao', await ev(`!document.querySelector('.sao-bai')`));

console.log('\n=== MANG ===');
console.log('  request toi Google bi chan: ' + soChan + ' | request Apps Script bi giu lai: ' + soAppsScript + ' | ban don gui app (gia lap): ' + donApp.length);
if (soChan === 0) bao('Harness co that su chan request ra Google', false, 'khong chan duoc lan nao — hoac trang khong con the GA');
else bao('Khong co request nao ra Google lot luoi', true);

const hong = kq.filter((k) => !k.dat);
console.log('\n' + (kq.length - hong.length) + '/' + kq.length + ' phep thu DAT');
if (hong.length) { console.log('HONG:'); hong.forEach((h) => console.log('  - ' + h.ten)); }

if (!GIU_CHROME) { ws.close(); chrome.kill(); server.close(); }
process.exit(hong.length ? 1 : 0);
