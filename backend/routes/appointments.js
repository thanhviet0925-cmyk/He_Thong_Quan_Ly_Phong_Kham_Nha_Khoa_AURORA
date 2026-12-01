const router = require('express').Router();
const db = require('../db');
const { auth, wrap, HttpError, can, allow } = require('../middleware/auth');
const { buildSlots, fits, fmtDate } = require('../lib/slots');
const { shiftsOn } = require('../lib/schedule');
const { timHoacTao } = require('../lib/benhnhan');

const HOLD = "('Đã xác nhận','Chờ duyệt hủy')";                 // trạng thái đang giữ chỗ
const CANCEL_HOURS = Number(process.env.CANCEL_HOURS || 12);
const SEL = `SELECT a.ma AS id, a.benh_nhan_id AS patientId, a.ten_benh_nhan AS patient, a.so_dien_thoai, a.bac_si_id AS doctorId, d.ten AS doctor,
  a.dich_vu_ma AS svc, s.ten AS svcName, a.ngay_hen AS date, a.phut_bat_dau AS start, a.phut_ket_thuc AS end, a.trang_thai, a.nguon, a.ghi_chu,
  a.ly_do_huy AS reason, a.nguoi_huy AS cancelBy, a.tu_choi_huy AS cancelDenied, a.so_lan_doi AS movedCount,
  a.chan_doan, a.dieu_tri, a.dan_do, a.tai_kham, a.phi_kham, a.da_thanh_toan, a.hinh_thuc_tt AS payMethod, a.thanh_toan_luc AS paidAt, a.ngay_tao AS created
  FROM lich_hen a JOIN bac_si d ON d.id=a.bac_si_id JOIN dich_vu s ON s.ma=a.dich_vu_ma`;

const todayISO = () => fmtDate(new Date());
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
const hoursUntil = (a) => (new Date(a.ngay_hen + 'T00:00:00').getTime() + a.phut_bat_dau * 60000 - Date.now()) / 36e5;
const getByCode = async (code, conn = db) => { const [[a]] = await conn.query('SELECT * FROM lich_hen WHERE ma=?', [code]); if (!a) throw new HttpError(404, 'Không tìm thấy lịch hẹn.'); return a; };

/* ---- Giờ trống: GET /api/appointments/slots?doctor=BS05&date=2026-11-10&service=DV03[&ignore=LH-1002] ---- */
router.get('/slots', auth(), wrap(async (req, res) => {
  const { doctor, date, service, ignore } = req.query;
  const [[svc]] = await db.query('SELECT thoi_luong_phut FROM dich_vu WHERE ma=?', [service]);
  if (!svc) throw new HttpError(400, 'Dịch vụ không tồn tại.');
  const shifts = await shiftsOn(doctor, date);
  const [busy] = await db.query(`SELECT phut_bat_dau, phut_ket_thuc FROM lich_hen WHERE bac_si_id=? AND ngay_hen=? AND trang_thai IN ${HOLD} AND ma <> ?`, [doctor, date, ignore || '']);
  res.json({ slots: buildSlots(shifts, busy.map((b) => [b.phut_bat_dau, b.phut_ket_thuc]), svc.thoi_luong_phut, date === todayISO() ? nowMin() : null), works: shifts.length > 0 });
}));

/* Dùng chung cho đặt mới và đổi lịch. PHẢI gọi trong transaction đã khóa dòng bác sĩ (FOR UPDATE):
   hai người bấm đặt cùng giờ sẽ xếp hàng, người đến sau thấy giờ đã có lịch và bị từ chối. */
async function assertSlotFree(conn, doctorId, date, start, end, ignoreCode) {
  if (date < todayISO() || (date === todayISO() && start <= nowMin())) throw new HttpError(400, 'Không thể đặt vào thời điểm đã qua.');
  if (!fits(await shiftsOn(doctorId, date, conn), start, end)) throw new HttpError(409, 'Bác sĩ không làm việc trong khung giờ này.');
  const [clash] = await conn.query(`SELECT id FROM lich_hen WHERE bac_si_id=? AND ngay_hen=? AND trang_thai IN ${HOLD} AND ma <> ? AND phut_bat_dau < ? AND phut_ket_thuc > ? LIMIT 1`, [doctorId, date, ignoreCode || '', end, start]);
  if (clash.length) throw new HttpError(409, 'Khung giờ này vừa có người đặt trước. Vui lòng chọn giờ khác.');
}
async function inTransaction(doctorId, fn) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('SELECT id FROM bac_si WHERE id=? FOR UPDATE', [doctorId]);
    const out = await fn(conn);
    await conn.commit();
    return out;
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}

/* ---- Đặt lịch (bệnh nhân tự đặt, hoặc admin đặt hộ khách gọi điện) ---- */
router.post('/', auth('patient', 'admin'), can('appointments'), allow('dat_lich'), wrap(async (req, res) => {
  const { doctorId, serviceCode, date, start, note, patientName, phone } = req.body || {};
  const isAdmin = req.user.role === 'admin';
  if (isAdmin && (!patientName || !/^0\d{9}$/.test(String(phone || '').replace(/\s/g, '')))) throw new HttpError(400, 'Nhập tên và số điện thoại (10 số) của khách.');
  const result = await inTransaction(doctorId, async (conn) => {
    const [[svc]] = await conn.query('SELECT * FROM dich_vu WHERE ma=? AND hoat_dong=1', [serviceCode]);
    const [[doc]] = await conn.query('SELECT id FROM bac_si WHERE id=? AND hoat_dong=1', [doctorId]);
    const [ok] = await conn.query('SELECT 1 FROM bac_si_dich_vu WHERE bac_si_id=? AND dich_vu_ma=?', [doctorId, serviceCode]);
    if (!svc || !doc || !ok.length) throw new HttpError(400, 'Bác sĩ này không thực hiện dịch vụ đã chọn.');
    const end = start + svc.thoi_luong_phut;
    await assertSlotFree(conn, doctorId, date, start, end, null);
    let name = String(patientName || '').trim(), tel = String(phone || '').replace(/\s/g, ''), pid;
    if (!isAdmin) { const [[b]] = await conn.query('SELECT id, ho_ten, so_dien_thoai FROM benh_nhan WHERE id=?', [req.user.patientId]); name = b.ho_ten; tel = b.so_dien_thoai; pid = b.id; }
    else pid = await timHoacTao(conn, name, tel);       // khách gọi điện: dùng lại hồ sơ cũ (cùng tên + số điện thoại) hoặc tạo hồ sơ mới chưa có tài khoản
    const [r] = await conn.query('INSERT INTO lich_hen (benh_nhan_id, ten_benh_nhan, so_dien_thoai, bac_si_id, dich_vu_ma, ngay_hen, phut_bat_dau, phut_ket_thuc, nguon, ghi_chu) VALUES (?,?,?,?,?,?,?,?,?,?)',
      [pid, name, tel, doctorId, serviceCode, date, start, end, isAdmin ? 'phone' : 'online', note || null]);
    const code = 'LH-' + (1000 + r.insertId);
    await conn.query('UPDATE lich_hen SET ma=? WHERE id=?', [code, r.insertId]);
    return code;
  });
  res.json({ ok: true, id: result });
}));

/* ---- Danh sách ---- */
router.get('/mine', auth('patient'), wrap(async (req, res) => { const [r] = await db.query(SEL + ' WHERE a.benh_nhan_id=? ORDER BY a.ngay_hen DESC, a.phut_bat_dau DESC', [req.user.patientId]); res.json(r); }));
router.get('/doctor', auth('doctor'), allow('lich_kham'), wrap(async (req, res) => { const [r] = await db.query(SEL + ' WHERE a.bac_si_id=? ORDER BY a.ngay_hen, a.phut_bat_dau', [req.user.doctorId]); res.json(r); }));
router.get('/', auth('admin'), can('appointments'), wrap(async (req, res) => { const [r] = await db.query(SEL + ' ORDER BY a.ngay_hen DESC, a.phut_bat_dau DESC LIMIT 500'); res.json(r); }));
/* lịch đã đặt nhưng bác sĩ không còn làm ở giờ đó (do đổi ca hoặc nghỉ được duyệt) => admin cần đổi lịch */
router.get('/needs-move', auth('admin'), can('appointments'), wrap(async (req, res) => {
  const [rows] = await db.query(`SELECT ma, bac_si_id, ngay_hen, phut_bat_dau, phut_ket_thuc FROM lich_hen WHERE trang_thai IN ${HOLD} AND ngay_hen >= ?`, [todayISO()]);
  const out = []; for (const a of rows) if (!fits(await shiftsOn(a.bac_si_id, a.ngay_hen), a.phut_bat_dau, a.phut_ket_thuc)) out.push(a.ma);
  res.json(out);
}));

/* ---- Hủy: bệnh nhân gửi yêu cầu (cần ghi lý do, trước giờ khám >= 12 giờ), admin chấp nhận / từ chối ---- */
router.post('/:code/cancel-request', auth('patient'), allow('doi_huy_lich'), wrap(async (req, res) => {
  const a = await getByCode(req.params.code), reason = String((req.body || {}).reason || '').trim();
  if (a.benh_nhan_id !== req.user.patientId) throw new HttpError(403, 'Đây không phải lịch hẹn của bạn.');
  if (a.trang_thai !== 'Đã xác nhận') throw new HttpError(400, 'Lịch hẹn này không thể hủy.');
  if (!reason) throw new HttpError(400, 'Vui lòng ghi lý do hủy.');
  if (hoursUntil(a) < CANCEL_HOURS) throw new HttpError(400, `Chỉ hủy được trước giờ khám ít nhất ${CANCEL_HOURS} giờ. Vui lòng gọi hotline.`);
  await db.query("UPDATE lich_hen SET trang_thai='Chờ duyệt hủy', ly_do_huy=?, tu_choi_huy=0 WHERE ma=?", [reason, a.ma]);   // vẫn giữ chỗ
  res.json({ ok: true });
}));
router.post('/:code/cancel-approve', auth('admin'), can('appointments'), wrap(async (req, res) => {
  const a = await getByCode(req.params.code); if (a.trang_thai !== 'Chờ duyệt hủy') throw new HttpError(400, 'Lịch này không ở trạng thái chờ duyệt hủy.');
  await db.query("UPDATE lich_hen SET trang_thai='Đã hủy', nguoi_huy='patient' WHERE ma=?", [a.ma]); res.json({ ok: true });
}));
router.post('/:code/cancel-deny', auth('admin'), can('appointments'), wrap(async (req, res) => {
  const a = await getByCode(req.params.code); if (a.trang_thai !== 'Chờ duyệt hủy') throw new HttpError(400, 'Lịch này không ở trạng thái chờ duyệt hủy.');
  await db.query("UPDATE lich_hen SET trang_thai='Đã xác nhận', tu_choi_huy=1 WHERE ma=?", [a.ma]); res.json({ ok: true });
}));
router.post('/:code/cancel', auth('admin'), can('appointments'), wrap(async (req, res) => {      // admin hủy thẳng (bác sĩ nghỉ, khách gọi điện...)
  const a = await getByCode(req.params.code), reason = String((req.body || {}).reason || '').trim();
  if (!['Đã xác nhận', 'Chờ duyệt hủy'].includes(a.trang_thai)) throw new HttpError(400, 'Lịch hẹn này không thể hủy.');
  if (!reason) throw new HttpError(400, 'Vui lòng ghi lý do hủy.');
  await db.query("UPDATE lich_hen SET trang_thai='Đã hủy', nguoi_huy='admin', ly_do_huy=? WHERE ma=?", [reason, a.ma]); res.json({ ok: true });
}));

/* ---- Đổi lịch: giữ nguyên bác sĩ + dịch vụ, chọn lại ngày giờ.
   Bệnh nhân: lịch đã xác nhận, còn >= 12 giờ, tối đa 2 lần. Admin: được đổi, bắt buộc ghi lý do. ---- */
router.post('/:code/reschedule', auth('patient', 'admin'), can('appointments'), allow('doi_huy_lich'), wrap(async (req, res) => {
  const { date, start, why } = req.body || {}, isAdmin = req.user.role === 'admin';
  const a0 = await getByCode(req.params.code);
  if (!isAdmin) {
    if (a0.benh_nhan_id !== req.user.patientId) throw new HttpError(403, 'Đây không phải lịch hẹn của bạn.');
    if (a0.trang_thai !== 'Đã xác nhận') throw new HttpError(400, 'Lịch hẹn này không thể đổi.');
    if (hoursUntil(a0) < CANCEL_HOURS) throw new HttpError(400, `Chỉ đổi được trước giờ khám ít nhất ${CANCEL_HOURS} giờ.`);
    if (a0.so_lan_doi >= 2) throw new HttpError(400, 'Mỗi lịch hẹn chỉ được đổi tối đa 2 lần. Vui lòng gọi hotline.');
  } else if (!String(why || '').trim()) throw new HttpError(400, 'Vui lòng ghi lý do đổi lịch để thông báo cho bệnh nhân.');
  await inTransaction(a0.bac_si_id, async (conn) => {
    const end = start + (a0.phut_ket_thuc - a0.phut_bat_dau);
    await assertSlotFree(conn, a0.bac_si_id, date, start, end, a0.ma);       // bỏ qua chính lịch này khi kiểm tra trùng
    await conn.query('UPDATE lich_hen SET doi_tu_ngay=?, doi_tu_phut=?, nguoi_doi=?, ly_do_doi=?, thoi_diem_doi=NOW(), ngay_hen=?, phut_bat_dau=?, phut_ket_thuc=?, so_lan_doi=so_lan_doi+1 WHERE ma=?',
      [a0.ngay_hen, a0.phut_bat_dau, isAdmin ? 'admin' : 'patient', isAdmin ? String(why).trim() : null, date, start, end, a0.ma]);
  });
  res.json({ ok: true });
}));

/* ---- Bác sĩ bấm "Lượt khám": đánh dấu đang khám (chỉ lịch hôm nay của chính bác sĩ) ---- */
router.post('/:code/start', auth('doctor'), allow('ghi_ho_so'), wrap(async (req, res) => {
  const a = await getByCode(req.params.code);
  if (a.bac_si_id !== req.user.doctorId) throw new HttpError(403, 'Đây không phải lịch khám của bạn.');
  if (a.trang_thai !== 'Đã xác nhận' || String(a.ngay_hen) !== todayISO()) throw new HttpError(400, 'Chỉ bắt đầu được lịch đã xác nhận trong hôm nay.');
  await db.query('UPDATE lich_hen SET bat_dau_kham_luc=COALESCE(bat_dau_kham_luc, NOW()) WHERE ma=?', [a.ma]);
  res.json({ ok: true });
}));

/* ---- Bác sĩ hoàn thành khám: chẩn đoán + chi phí ---- */
router.post('/:code/complete', auth('doctor'), allow('ghi_ho_so'), wrap(async (req, res) => {
  const a = await getByCode(req.params.code), b = req.body || {};
  if (a.bac_si_id !== req.user.doctorId) throw new HttpError(403, 'Đây không phải lịch khám của bạn.');
  if (a.ngay_hen > todayISO()) throw new HttpError(400, 'Chưa đến ngày khám.');
  if (!['Đã xác nhận', 'Hoàn thành'].includes(a.trang_thai)) throw new HttpError(400, 'Lịch hẹn không ở trạng thái khám được.');
  if (!String(b.diagnosis || '').trim()) throw new HttpError(400, 'Vui lòng nhập chẩn đoán.');
  const fee = Math.max(0, parseInt(b.fee, 10) || 0);
  await db.query("UPDATE lich_hen SET trang_thai='Hoàn thành', chan_doan=?, dieu_tri=?, dan_do=?, tai_kham=?, phi_kham=? WHERE ma=?", [b.diagnosis.trim(), b.treatment || null, b.advice || null, b.revisit || null, fee, a.ma]);
  res.json({ ok: true });
}));

/* ---- Thu tiền (admin) ---- */
router.get('/payments', auth('admin'), can('payments'), wrap(async (req, res) => { const [r] = await db.query(SEL + " WHERE a.trang_thai='Hoàn thành' AND a.phi_kham IS NOT NULL ORDER BY a.ngay_hen DESC, a.phut_bat_dau DESC"); res.json(r); }));
router.post('/:code/pay', auth('admin'), can('payments'), wrap(async (req, res) => {
  const a = await getByCode(req.params.code), { method, amount } = req.body || {};
  if (a.trang_thai !== 'Hoàn thành' || a.da_thanh_toan) throw new HttpError(400, 'Lịch hẹn chưa hoàn thành khám hoặc đã thanh toán.');
  if (!['Tiền mặt', 'Chuyển khoản', 'Quẹt thẻ'].includes(method)) throw new HttpError(400, 'Hình thức thanh toán không hợp lệ.');
  const fee = amount === undefined ? a.phi_kham : Math.max(0, parseInt(amount, 10) || 0);
  await db.query('UPDATE lich_hen SET da_thanh_toan=1, hinh_thuc_tt=?, thanh_toan_luc=NOW(), phi_kham=? WHERE ma=?', [method, fee, a.ma]);
  res.json({ ok: true });
}));
module.exports = router;
