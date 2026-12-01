/* NẠP DỮ LIỆU DEMO cho giống thật: thêm ~45 bệnh nhân, ~5 tháng lịch hẹn đã khám (có chẩn đoán, điều trị, dặn dò, chi phí,
   thanh toán), vài lịch bị hủy, lịch sắp tới, vài đơn xin nghỉ của bác sĩ, để các trang báo cáo / hồ sơ / thanh toán có số liệu.
   Chạy SAU `npm run seed`:   npm run seed:demo        (chỉ chạy được 1 lần; muốn nạp lại thì chạy lại schema.sql + seed.js trước)
   Mật khẩu mọi tài khoản bệnh nhân demo: 123456. Dữ liệu sinh ngẫu nhiên nhưng cố định (chạy lại ra kết quả như nhau). */
require('dotenv').config();
const bcrypt = require('bcryptjs'), db = require('./db');
const { taoBenhNhan } = require('./lib/benhnhan');
const { services: SERVICES, doctors: DOCTORS } = require('./seed-data');
const SESS = { m: [420, 690], a: [780, 1050] };

let seedN = 20260101;                                                        // bộ sinh số ngẫu nhiên cố định
const rnd = () => { seedN |= 0; seedN = (seedN + 0x6D2B79F5) | 0; let t = Math.imul(seedN ^ (seedN >>> 15), 1 | seedN); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)], chance = (p) => rnd() < p;
const noTone = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const hhmm = (m) => pad(Math.floor(m / 60)) + ':' + pad(m % 60);

const HO = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Trương', 'Đinh', 'Mai'];
const NAM = ['Văn Hùng', 'Quốc Bảo', 'Minh Khang', 'Đức Anh', 'Hoàng Long', 'Thanh Tùng', 'Gia Huy', 'Anh Tuấn', 'Công Minh', 'Trọng Nghĩa', 'Hữu Phước', 'Duy Khánh', 'Ngọc Sơn', 'Thế Vinh', 'Bảo Nam', 'Tuấn Kiệt'];
const NU = ['Thị Lan', 'Thu Hà', 'Ngọc Mai', 'Phương Linh', 'Thảo Nhi', 'Khánh Vy', 'Bích Ngọc', 'Hồng Nhung', 'Thùy Dung', 'Mỹ Linh', 'Diễm My', 'Thanh Trúc', 'Kim Ngân', 'Cẩm Tú', 'Yến Nhi', 'Hải Yến'];
const DIACHI = ['Hòa Khánh, Đà Nẵng', 'Liên Chiểu, Đà Nẵng', 'Thanh Khê, Đà Nẵng', 'Hải Châu, Đà Nẵng', 'Cẩm Lệ, Đà Nẵng', 'Sơn Trà, Đà Nẵng', 'Ngũ Hành Sơn, Đà Nẵng', 'Hòa Vang, Đà Nẵng', 'Điện Bàn, Quảng Nam'];
const MAU = ['O', 'A', 'B', 'AB'], DI_UNG = ['Không có', 'Không có', 'Không có', 'Penicillin', 'Hải sản', 'Thuốc tê (lidocaine) nhẹ', 'Phấn hoa'];
const LYDO_HUY = ['Bận việc đột xuất', 'Đổi lịch công tác', 'Đã sắp xếp khám ở nơi khác', 'Sức khỏe không đảm bảo', 'Con nhỏ ốm', 'Hẹn lại tuần sau'];

/* Nội dung hồ sơ theo dịch vụ: [chẩn đoán, điều trị, dặn dò, tái khám] */
const HOSO = {
  DV01: [['Răng khỏe, có vài điểm sâu men răng nhỏ', 'Khám tổng quát, chụp phim toàn cảnh, tư vấn kế hoạch chăm sóc', 'Chải răng 2 lần/ngày, dùng chỉ nha khoa, hạn chế đồ ngọt', '6 tháng'], ['Viêm nướu nhẹ, có mảng bám', 'Khám, chụp phim, hướng dẫn vệ sinh răng miệng', 'Dùng nước súc miệng không cồn, chải răng nhẹ nhàng vùng nướu', '3 tháng'], ['Sâu răng hàm số 6 hàm dưới trái', 'Khám, chụp phim, lập kế hoạch trám răng', 'Hạn chế nhai bên răng sâu cho đến khi trám', '2 tuần']],
  DV02: [['Vôi răng độ 2, viêm nướu nhẹ', 'Cạo vôi siêu âm, đánh bóng', 'Dùng chỉ nha khoa hằng ngày, tái khám sau 6 tháng', '6 tháng'], ['Vôi răng nhiều mặt trong răng cửa dưới', 'Cạo vôi siêu âm, đánh bóng, làm sạch mảng bám', 'Có thể ê nhẹ 1 đến 2 ngày, tránh đồ quá nóng lạnh', '6 tháng'], ['Mảng bám và ố vàng do trà cà phê', 'Cạo vôi, đánh bóng, phun cát làm sạch', 'Hạn chế trà, cà phê, thuốc lá trong 48 giờ đầu', '6 tháng']],
  DV03: [['Sâu răng độ 2 mặt nhai răng 36', 'Trám răng Composite thẩm mỹ', 'Không ăn đồ cứng, dai bên răng vừa trám trong 24 giờ', '6 tháng'], ['Mẻ góc răng cửa 21', 'Trám đắp Composite phục hồi hình thể', 'Tránh cắn trực tiếp đồ cứng bằng răng cửa', '6 tháng'], ['Sâu răng kẽ giữa răng 45 và 46', 'Trám Composite mặt bên', 'Dùng chỉ nha khoa, tránh dắt thức ăn vào kẽ răng', '6 tháng']],
  DV04: [['Viêm tủy không hồi phục răng 46', 'Điều trị tủy (nội nha), hàn ống tủy', 'Uống thuốc theo toa, nên bọc sứ bảo vệ răng sau điều trị', '2 tuần'], ['Tủy hoại tử răng 11 sau chấn thương', 'Nội nha một ống tủy, đặt thuốc sát khuẩn', 'Có thể đau nhẹ 2 ngày, uống giảm đau khi cần', '1 tuần'], ['Viêm quanh chóp răng 36', 'Điều trị tủy 3 ống, hàn tạm', 'Hạn chế nhai bên này cho đến khi bọc sứ', '2 tuần']],
  DV05: [['Răng sữa 74 lung lay, sắp thay', 'Nhổ răng sữa, gây tê tại chỗ', 'Cắn gạc 30 phút, ăn đồ mềm nguội trong ngày', 'Không cần'], ['Răng sữa 85 sâu nhiều, không thể trám', 'Nhổ răng sữa, cầm máu', 'Không súc miệng mạnh trong 24 giờ', 'Không cần']],
  DV06: [['Răng 47 sâu vỡ lớn không thể phục hồi', 'Nhổ răng, gây tê, khâu cầm máu', 'Cắn gạc 30 phút, ăn đồ mềm nguội, uống thuốc theo toa', '1 tuần'], ['Răng 16 lung lay do viêm nha chu', 'Nhổ răng, nạo sạch ổ răng', 'Không dùng ống hút, không khạc nhổ mạnh 24 giờ', '1 tuần']],
  DV07: [['Răng khôn 48 mọc lệch gây viêm lợi trùm', 'Tiểu phẫu nhổ răng khôn, khâu 2 mũi', 'Chườm lạnh 24 giờ đầu, ăn lỏng, cắt chỉ sau 7 ngày', '7 ngày'], ['Răng khôn 38 mọc ngầm, đau tái diễn', 'Tiểu phẫu bộc lộ và nhổ răng khôn', 'Uống kháng sinh đủ liều, súc miệng nước muối ấm sau 24 giờ', '7 ngày']],
  DV08: [['Răng nhiễm màu nhẹ do trà, cà phê', 'Tẩy trắng răng công nghệ Laser 1 ca', 'Kiêng thức ăn màu đậm trong 48 giờ', '6 tháng'], ['Răng ố vàng theo tuổi', 'Tẩy trắng Laser, làm dịu ê buốt bằng gel', 'Dùng kem đánh răng giảm ê buốt trong 1 tuần', '6 tháng']],
  DV09: [['Răng cửa 11, 21 xỉn màu sau điều trị tủy', 'Mài cùi, lấy dấu, gắn răng sứ tạm', 'Tránh nhai đồ dai cứng, giữ vệ sinh vùng cổ răng', '2 tuần'], ['Răng 26 vỡ lớn sau điều trị tủy', 'Bọc răng sứ Ceramic, gắn sứ vĩnh viễn', 'Tái khám sau 1 tháng để kiểm tra khớp cắn', '1 tháng']],
  DV10: [['Mất răng 36, xương hàm đủ thể tích', 'Cấy ghép trụ Implant, đặt trụ và khâu kín', 'Ăn mềm nguội, không dùng lực lên vùng cấy, uống thuốc theo toa', '2 tuần'], ['Mất răng 46 lâu năm, tiêu xương nhẹ', 'Cấy trụ Implant kết hợp ghép xương nhẹ', 'Chườm lạnh, súc miệng sát khuẩn, tái khám cắt chỉ', '10 ngày']],
  DV11: [['Răng thưa và lệch lạc nhẹ hàm trên', 'Gắn mắc cài kim loại, lắp dây cung đầu tiên', 'Có thể ê ba ngày đầu, dùng sáp nha khoa khi cộm', '4 tuần'], ['Răng chen chúc độ 2', 'Niềng răng mắc cài, thay dây cung', 'Vệ sinh kỹ quanh mắc cài, hạn chế đồ dai dính', '4 tuần']],
  DV12: [['Khớp cắn sâu nhẹ, răng chen chúc', 'Niềng trong suốt, giao bộ khay đầu tiên', 'Đeo khay 20 đến 22 giờ mỗi ngày, tháo khi ăn', '6 tuần'], ['Răng thưa vùng cửa', 'Niềng trong suốt, kiểm tra độ khít khay', 'Vệ sinh khay hằng ngày, chỉ uống nước lọc khi đeo', '6 tuần']]
};
/* độ phổ biến của từng dịch vụ (khám, cạo vôi, trám hay gặp; Implant, niềng răng hiếm) để doanh thu giống thật */
const WEIGHT = { DV01: 5, DV02: 4, DV03: 4, DV04: 2, DV05: 1, DV06: 2, DV07: 1.5, DV08: 1, DV09: 1, DV10: 0.25, DV11: 0.3, DV12: 0.15 };
const pickSvc = (list) => { const tot = list.reduce((t, x) => t + (WEIGHT[x.code] || 1), 0); let r = rnd() * tot; for (const x of list) { r -= WEIGHT[x.code] || 1; if (r <= 0) return x; } return list[0]; };
const priceRange = (p) => { const n = (p.match(/[\d.]+/g) || []).map((x) => parseInt(x.replace(/\./g, ''), 10)).filter((x) => x >= 1000); return [n[0] || 200000, n[1] || n[0] || 300000]; };
const fee = (sv) => { const [lo, hi] = priceRange(sv.price), step = lo >= 10000000 ? 500000 : lo >= 1000000 ? 100000 : 10000; return Math.round((lo + rnd() * (hi - lo)) / step) * step; };

(async () => {
  const [[ex]] = await db.query("SELECT COUNT(*) AS n FROM nguoi_dung WHERE email LIKE 'bn.%@gmail.com'");
  if (ex.n > 0) { console.log('Dữ liệu demo đã có rồi (không nạp lại). Muốn nạp lại từ đầu: chạy schema.sql, npm run seed, rồi npm run seed:demo.'); process.exit(0); }
  const pw = await bcrypt.hash('123456', 10);

  /* ---- bệnh nhân ---- */
  const pts = []; const usedNames = new Set(); const mail = new Set();
  const [[ma0]] = await db.query("SELECT b.id, b.ho_ten, b.so_dien_thoai FROM benh_nhan b JOIN nguoi_dung u ON u.id=b.nguoi_dung_id WHERE u.email='minhanh@gmail.com'");
  if (ma0) pts.push({ id: ma0.id, name: ma0.ho_ten, phone: ma0.so_dien_thoai, w: 4 });
  for (let i = 0; pts.length < 46 && i < 400; i++) {
    const nu = chance(0.5), name = pick(HO) + ' ' + pick(nu ? NU : NAM);
    if (usedNames.has(name) || name === 'Nguyễn Minh Anh') continue; usedNames.add(name);
    let email = 'bn.' + noTone(name).replace(/ /g, '.') + '@gmail.com'; if (mail.has(email)) continue; mail.add(email);
    const phone = '09' + String(Math.floor(rnd() * 90000000) + 10000000), dob = (1965 + Math.floor(rnd() * 45)) + '-' + pad(1 + Math.floor(rnd() * 12)) + '-' + pad(1 + Math.floor(rnd() * 28));
    const guest = pts.length > 36;                      // 10 người cuối là khách gọi điện: có hồ sơ bệnh nhân nhưng CHƯA có tài khoản
    let uid = null;
    if (!guest) uid = (await db.query('INSERT INTO nguoi_dung (email, mat_khau_ma_hoa, vai_tro, ho_ten, so_dien_thoai) VALUES (?,?,?,?,?)', [email, pw, 'patient', name, phone]))[0].insertId;
    const bn = await taoBenhNhan(db, { nguoiDungId: uid, ten: name, sdt: phone, gioiTinh: nu ? 'Nữ' : 'Nam', ngaySinh: dob, diaChi: pick(DIACHI), nhomMau: pick(MAU), diUng: pick(DI_UNG) });
    pts.push({ id: bn.id, name, phone, guest, w: 1 + Math.floor(rnd() * 2) });
  }
  const pool = pts.flatMap((p) => Array(p.w).fill(p));

  /* ---- lịch làm việc của bác sĩ theo thứ (JS: 1 = Thứ 2 ... 6 = Thứ 7) ---- */
  const dayDoctors = (wd) => DOCTORS.flatMap((d) => d.shifts.filter(([w]) => w === wd).map(([, s]) => ({ d, s })));
  const [[mx]] = await db.query("SELECT COALESCE(MAX(id),0) AS m FROM lich_hen");
  const busyDoc = {}, busyPat = {}, today = iso(new Date()), nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const clash = (map, key, s, e) => (map[key] || []).some(([a, b]) => s < b && e > a), mark = (map, key, s, e) => { (map[key] = map[key] || []).push([s, e]); };
  /* tránh trùng giờ với các lịch ĐÃ CÓ trong database (dữ liệu thật hoặc dữ liệu bạn tự đặt) */
  const [old] = await db.query("SELECT bac_si_id, benh_nhan_id, ngay_hen, phut_bat_dau, phut_ket_thuc FROM lich_hen WHERE trang_thai <> 'Đã hủy'");
  old.forEach((o) => { mark(busyDoc, o.bac_si_id + String(o.ngay_hen).slice(0, 10), o.phut_bat_dau, o.phut_ket_thuc); if (o.benh_nhan_id) mark(busyPat, o.benh_nhan_id + String(o.ngay_hen).slice(0, 10), o.phut_bat_dau, o.phut_ket_thuc); });
  let nDone = 0, nCancel = 0, nFuture = 0, nUnpaid = 0;

  const book = async (date, p, d, s, sv, kind) => {
    const [a, b] = SESS[s], dur = sv.min;
    for (let k = 0; k < 40; k++) {
      const start = a + 15 * Math.floor(rnd() * Math.floor((b - a - dur) / 15 + 1)), end = start + dur;
      if (clash(busyDoc, d.id + date, start, end) || clash(busyPat, p.id + date, start, end)) continue;
      mark(busyDoc, d.id + date, start, end); mark(busyPat, p.id + date, start, end);
      const online = p.guest ? false : chance(0.9), created = addDays(date, -(1 + Math.floor(rnd() * 6))) + ' ' + pad(8 + Math.floor(rnd() * 10)) + ':' + pad(Math.floor(rnd() * 60)) + ':00';
      const [r] = await db.query('INSERT INTO lich_hen (benh_nhan_id, ten_benh_nhan, so_dien_thoai, bac_si_id, dich_vu_ma, ngay_hen, phut_bat_dau, phut_ket_thuc, trang_thai, nguon, ghi_chu, ngay_tao) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        [p.id, p.name, p.phone, d.id, sv.code, date, start, end, 'Đã xác nhận', online ? 'online' : 'phone', chance(0.2) ? pick(['Răng ê buốt khi ăn lạnh', 'Muốn tư vấn kỹ trước khi làm', 'Đi cùng người nhà', 'Có tiền sử dị ứng thuốc tê nhẹ']) : null, created]);
      const id = r.insertId, ma = 'LH-' + (1000 + id);
      if (kind === 'done') {
        const h = pick(HOSO[sv.code] || HOSO.DV01), paid = chance(0.93), t = date + ' ' + hhmm(start) + ':00';
        await db.query("UPDATE lich_hen SET ma=?, trang_thai='Hoàn thành', bat_dau_kham_luc=?, chan_doan=?, dieu_tri=?, dan_do=?, tai_kham=?, phi_kham=?, da_thanh_toan=?, hinh_thuc_tt=?, thanh_toan_luc=? WHERE id=?",
          [ma, t, h[0], h[1], h[2], h[3] === 'Không cần' ? null : h[3], fee(sv), paid ? 1 : 0, paid ? pick(['Tiền mặt', 'Chuyển khoản', 'Chuyển khoản', 'Quẹt thẻ']) : null, paid ? date + ' ' + hhmm(end + 10) + ':00' : null, id]);
        nDone++; if (!paid) nUnpaid++;
      } else if (kind === 'cancel') {
        await db.query("UPDATE lich_hen SET ma=?, trang_thai='Đã hủy', nguoi_huy=?, ly_do_huy=? WHERE id=?", [ma, chance(0.75) ? 'patient' : 'admin', pick(LYDO_HUY), id]); nCancel++;
      } else { await db.query('UPDATE lich_hen SET ma=? WHERE id=?', [ma, id]); nFuture++; }
      return true;
    }
    return false;
  };

  /* ---- 150 ngày quá khứ, hôm nay, 14 ngày tới ---- */
  for (let off = -150; off <= 14; off++) {
    const date = addDays(today, off), wd = new Date(date + 'T00:00:00').getDay(); if (wd === 0) continue;
    const slots = dayDoctors(wd); if (!slots.length) continue;
    const n = off > 0 ? 4 + Math.floor(rnd() * 6) : 9 + Math.floor(rnd() * 9);          // quá khứ đông hơn, tương lai thưa hơn
    for (let i = 0; i < n; i++) {
      const sv = pickSvc(SERVICES), cand = slots.filter((x) => x.d.svcCodes.includes(sv.code));       // chọn dịch vụ trước (theo độ phổ biến), rồi bác sĩ làm dịch vụ đó
      if (!cand.length) continue;
      const { d, s } = pick(cand), p = pick(pool);
      await book(date, p, d, s, sv, off < 0 ? (chance(0.87) ? 'done' : 'cancel') : 'future');
    }
  }
  /* hôm nay: lịch đã qua giờ thì chuyển thành đã khám (cho thật) */
  await db.query("UPDATE lich_hen SET trang_thai='Hoàn thành', bat_dau_kham_luc=NOW(), chan_doan='Khám tổng quát, không có bất thường', dieu_tri='Khám và tư vấn', dan_do='Giữ vệ sinh răng miệng', phi_kham=200000, da_thanh_toan=0 WHERE ngay_hen=? AND phut_ket_thuc < ? AND trang_thai='Đã xác nhận'", [today, nowMin]);
  /* vài yêu cầu hủy đang chờ admin duyệt */
  await db.query("UPDATE lich_hen SET trang_thai='Chờ duyệt hủy', ly_do_huy='Bận việc đột xuất' WHERE id IN (SELECT id FROM lich_hen WHERE ngay_hen > ? AND trang_thai='Đã xác nhận' AND nguon='online' ORDER BY ngay_hen LIMIT 3)", [today]);

  /* ---- vài đơn xin nghỉ của bác sĩ ---- */
  const leave = async (bsIdx, off, ca, loai, lydo, st, note) => { const d = DOCTORS[bsIdx]; if (d) await db.query('INSERT INTO don_nghi (bac_si_id, ngay_nghi, ca, loai, ly_do, trang_thai, ghi_chu_admin, ngay_tao, ngay_duyet) VALUES (?,?,?,?,?,?,?,NOW(),?)', [d.id, addDays(today, off), ca, loai, lydo, st, note || null, st === 'Chờ duyệt' ? null : new Date()]); };
  await leave(2, 9, 'all', 'Nghỉ phép', 'Việc gia đình', 'Chờ duyệt');
  await leave(5, 12, 'a', 'Nghỉ phép', 'Đi khám sức khỏe định kỳ', 'Chờ duyệt');
  await leave(3, -20, 'm', 'Nghỉ đột xuất', 'Con nhỏ ốm', 'Đã duyệt', 'Đồng ý');
  await leave(7, -40, 'all', 'Nghỉ phép', 'Du lịch cùng gia đình', 'Đã duyệt', 'Đồng ý');

  console.log('Đã nạp dữ liệu demo:');
  console.log('  - Bệnh nhân demo:', pts.length - 1, '(', pts.filter((x) => !x.guest).length - 1, 'có tài khoản dạng bn.ten.ho@gmail.com / 123456,', pts.filter((x) => x.guest).length, 'khách gọi điện chưa có tài khoản) + Nguyễn Minh Anh');
  console.log('  - Lịch hẹn: ', nDone, 'đã khám,', nCancel, 'đã hủy,', nFuture, 'sắp tới (', nUnpaid, 'lịch đã khám chưa thu tiền)');
  console.log('Mở Admin > Báo cáo thống kê để xem số liệu.');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
