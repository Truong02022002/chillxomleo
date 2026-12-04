// about -> #restaurant cho trang ma CHU THE la chinh quan (04-12-2026, soi theo bai "Primary Keyword /
// Search Intent / Entity": moi URL phai xac lap thuc the no cung co). Truoc do chi trang chu + /duong-di/ khai;
// /about/ la WebPage tron, ba bai lay quan lam de tai (8 mon nen goi o quan, goc check-in Noel o quan, quan
// nuong view tau) khai Article khong co about.
//
// Tham chieu tran {"@id": ".../#restaurant"} nhu /duong-di/ va /menu/ (node Restaurant day du o trang chu +
// /duong-di/). Khong co chu nao can dich -> tools/dich/dung.mjs dung lai 5 ban dich tu ban VI, khong them doan.
// Khong doi chu hien thi -> khong nang dateModified.
// Bai cam nang ve diem tham quan: about = diem do (tools/them-about-cam-nang.mjs), khong phai quan.
//
// Chay:  node tools/them-about-quan.mjs            chi kiem
//        node tools/them-about-quan.mjs --write    ghi VI/EN (+ ban luu hang-doi neu co tren may)
//        roi: node tools/dich/dung.mjs -> cache-bust --write -> csp-hash --write -> kiem-schema -> kiem-sitemap --sua
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const GHI = process.argv.includes('--write');
const QUAN = { '@id': 'https://xomleo.vn/#restaurant' };

// [thu muc, @type khoi can chen, khoa cap ngoai cung dung TRUOC cho chen]
const TRANG = [
  ['about', 'WebPage', 'inLanguage'],
  ['about-en', 'WebPage', 'inLanguage'],
  ...['tiem-nuong-da-lat-duoc-yeu-thich', 'quan-nuong-da-lat-view-xe-lua', 'check-in-noel-da-lat-xom-leo']
    .flatMap((s) => [s, `${s}-en`]).map((s) => [s, 'Article', 'author']),
];
// Ban luu hang-doi (nhanh noi-dung) cua bai dang qua hang doi — co tren may thi sua kem
const LUU = ['hang-doi/check-in-noel-da-lat-xom-leo', 'hang-doi/check-in-noel-da-lat-xom-leo-en'];

const RE_LD = /(<script[^>]*type="application\/ld\+json"[^>]*>)([\s\S]*?)(<\/script>)/g;
let loi = 0;
const bao = (s) => { console.log(`  ! ${s}`); loi++; };

function them(thuMuc, loai, truocKhoa, batBuoc = true) {
  const f = path.join(ROOT, thuMuc, 'index.html');
  if (!fs.existsSync(f)) { if (batBuoc) bao(`${thuMuc}: khong co file`); return; }
  const s = fs.readFileSync(f, 'utf8');
  const eol = s.includes('\r\n') ? '\r\n' : '\n';
  let gap = 0, daCo = false;
  const moi = s.replace(RE_LD, (all, mo, body, dong) => {
    let j; try { j = JSON.parse(body); } catch { return all; }
    if (j['@type'] !== loai) return all;
    gap++;
    if (j.about) { daCo = true; return all; }
    // thut le cap ngoai cung = thut le dong "@type"
    const ind = (body.match(/\n( +)"@type":/) || [])[1];
    if (!ind) { bao(`${thuMuc}: khong do duoc thut le`); return all; }
    const moc = `${eol}${ind}"${truocKhoa}": `;
    if (body.split(moc).length !== 2) { bao(`${thuMuc}: khong thay dung mot "${truocKhoa}" cap ngoai cung`); return all; }
    const chen = `${eol}${ind}"about": {${eol}${ind}${ind}"@id": "${QUAN['@id']}"${eol}${ind}},`;
    const body2 = body.replace(moc, `${chen}${moc}`);
    let j2; try { j2 = JSON.parse(body2); } catch (e) { bao(`${thuMuc}: JSON hong sau khi chen: ${e.message}`); return all; }
    if (JSON.stringify(j2.about) !== JSON.stringify(QUAN) || j2[truocKhoa] === undefined) { bao(`${thuMuc}: kiem lai lech`); return all; }
    return mo + body2 + dong;
  });
  if (gap !== 1) return bao(`${thuMuc}: ${gap} khoi ${loai} (can dung 1)`);
  if (daCo) return console.log(`  = ${thuMuc}: da co about, bo qua`);
  console.log(`  + ${thuMuc}: ${loai}.about -> #restaurant`);
  if (GHI && moi !== s) fs.writeFileSync(f, moi);
}

for (const [t, loai, khoa] of TRANG) them(t, loai, khoa);
for (const t of LUU) them(t, 'Article', 'author', false);
console.log(loi ? `\nLOI: ${loi} — kiem lai truoc khi ghi` : GHI ? '\nDa ghi.' : '\nChua ghi gi (them --write).');
if (loi) process.exitCode = 1;
