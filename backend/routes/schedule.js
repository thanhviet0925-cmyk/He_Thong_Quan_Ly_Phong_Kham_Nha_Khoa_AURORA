const router = require('express').Router();
const db = require('../db');
const { auth, wrap, HttpError, can, allow } = require('../middleware/auth');
const { fmtDate, mondayOf, addDays } = require('../lib/slots');
const { loadGrid } = require('../lib/schedule');
const todayISO = () => fmtDate(new Date());

/* ---- Lịch làm việc theo tuần ---- */
router.get('/schedule/:doctorId', auth(), wrap(async (req, res) => {
  const week = mondayOf(req.query.week || todayISO());
  const g = await loadGrid(req.params.doctorId, week);
  res.json({ week, ...g, locked: addDays(week, 6) < todayISO() });          // tuần đã qua hoàn toàn => khóa
}));

router.put('/schedule/:doctorId', auth('admin'), can('schedules'), wrap(async (req, res) => {
  const { doctorId } = req.params, week = req.body.week, today = todayISO();
  if (mondayOf(week) !== week) throw new HttpError(400, 'week phải là ngày Thứ 2.');
  if (addDays(week, 6) < today) throw new HttpError(403, 'Tuần đã qua, không thể chỉnh sửa.');
  const old = (await loadGrid(doctorId, week)).grid, grid = req.body.grid;
  // ô của những ngày đã qua giữ nguyên, không cho sửa
  for (let d = 1; d <= 6; d++) if (addDays(week, d - 1) < today) grid[d] = old[d];
  // không được bỏ ca đang có lịch hẹn
  const [appts] = await db.query("SELECT ma, ngay_hen, phut_bat_dau FROM lich_hen WHERE bac_si_id=? AND trang_thai IN ('Đã xác nhận','Chờ duyệt hủy') AND ngay_hen BETWEEN ? AND ? AND ngay_hen >= ?", [doctorId, week, addDays(week, 6), today]);
  const bad = appts.filter((a) => { const wd = new Date(a.ngay_hen + 'T00:00:00').getDay(); return !(grid[wd] && grid[wd][a.phut_bat_dau < 720 ? 'm' : 'a']); });
  if (bad.length) throw new HttpError(409, `Có ${bad.length} lịch hẹn đã đặt nằm ngoài ca mới (${bad.slice(0, 3).map((a) => a.ma).join(', ')}). Hãy đổi hoặc hủy các lịch này trước.`);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM ca_theo_tuan WHERE bac_si_id=? AND tuan_bat_dau=?', [doctorId, week]);
    const rows = []; for (let d = 1; d <= 6; d++) for (const s of ['m', 'a']) rows.push([doctorId, week, d, s, grid[d][s] ? 1 : 0]);
    await conn.query('INSERT INTO ca_theo_tuan (bac_si_id, tuan_bat_dau, thu, buoi, lam_viec) VALUES ?', [rows]);
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  res.json({ ok: true });
}));

router.put('/schedule/:doctorId/default', auth('admin'), can('schedules'), wrap(async (req, res) => {   // lịch mặc định cho các tuần chưa chỉnh riêng
  const { doctorId } = req.params, grid = req.body.grid, conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('DELETE FROM ca_mac_dinh WHERE bac_si_id=?', [doctorId]);
    const rows = []; for (let d = 1; d <= 6; d++) for (const s of ['m', 'a']) if (grid[d][s]) rows.push([doctorId, d, s]);
    if (rows.length) await conn.query('INSERT INTO ca_mac_dinh (bac_si_id, thu, buoi) VALUES ?', [rows]);
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
  res.json({ ok: true });
}));

/* ---- Nghỉ phép / nghỉ đột xuất ---- */
router.post('/leaves', auth('doctor'), allow('lich_lam_viec'), wrap(async (req, res) => {
  const { type, date, shift, reason } = req.body || {}, today = todayISO();
  if (!['Nghỉ phép', 'Nghỉ đột xuất'].includes(type)) throw new HttpError(400, 'Loại nghỉ không hợp lệ.');
  if (!['all', 'm', 'a'].includes(shift || 'all')) throw new HttpError(400, 'Ca nghỉ không hợp lệ.');
  if (!String(reason || '').trim()) throw new HttpError(400, 'Vui lòng ghi lý do.');
  if (type === 'Nghỉ phép' && date < addDays(today, 3)) throw new HttpError(400, 'Nghỉ phép phải gửi trước ít nhất 3 ngày.');
  if (type === 'Nghỉ đột xuất' && (date < today || date > addDays(today, 2))) throw new HttpError(400, 'Nghỉ đột xuất chỉ áp dụng cho hôm nay hoặc 2 ngày tới.');
  const [dup] = await db.query("SELECT id FROM don_nghi WHERE bac_si_id=? AND ngay_nghi=? AND trang_thai<>'Từ chối' AND (ca='all' OR ?='all' OR ca=?)", [req.user.doctorId, date, shift || 'all', shift || 'all']);
  if (dup.length) throw new HttpError(409, 'Bạn đã có đơn nghỉ trùng ngày/ca này.');
  await db.query('INSERT INTO don_nghi (bac_si_id, ngay_nghi, ca, loai, ly_do) VALUES (?,?,?,?,?)', [req.user.doctorId, date, shift || 'all', type, reason.trim()]);
  res.json({ ok: true });
}));
router.get('/leaves', auth('doctor', 'admin'), can('schedules'), wrap(async (req, res) => {
  const sql = 'SELECT l.id, l.bac_si_id AS doctorId, d.ten AS doctor, l.ngay_nghi AS date, l.ca, l.loai, l.ly_do, l.trang_thai, l.ghi_chu_admin AS note FROM don_nghi l JOIN bac_si d ON d.id=l.bac_si_id';
  const [r] = req.user.role === 'doctor' ? await db.query(sql + ' WHERE l.bac_si_id=? ORDER BY l.ngay_nghi DESC', [req.user.doctorId]) : await db.query(sql + ' ORDER BY l.ngay_nghi');
  res.json(r);
}));
/* admin duyệt / từ chối. Khi duyệt, trả về các lịch hẹn bị ảnh hưởng để admin đổi lịch cho bệnh nhân */
router.post('/leaves/:id/decide', auth('admin'), can('schedules'), wrap(async (req, res) => {
  const { status, note } = req.body || {};
  if (!['Đã duyệt', 'Từ chối'].includes(status)) throw new HttpError(400, 'Trạng thái không hợp lệ.');
  const [[l]] = await db.query('SELECT * FROM don_nghi WHERE id=?', [parseInt(String(req.params.id).replace(/\D/g, ''), 10)]);
  if (!l || l.trang_thai !== 'Chờ duyệt') throw new HttpError(400, 'Đơn này đã được xử lý.');
  await db.query('UPDATE don_nghi SET trang_thai=?, ghi_chu_admin=?, ngay_duyet=NOW() WHERE id=?', [status, note || null, l.id]);
  let affected = [];
  if (status === 'Đã duyệt') {
    const cond = l.ca === 'all' ? '' : l.ca === 'm' ? 'AND phut_bat_dau < 720' : 'AND phut_bat_dau >= 720';
    [affected] = await db.query(`SELECT ma, ten_benh_nhan, phut_bat_dau FROM lich_hen WHERE bac_si_id=? AND ngay_hen=? AND trang_thai IN ('Đã xác nhận','Chờ duyệt hủy') ${cond}`, [l.bac_si_id, l.ngay_nghi]);
  }
  res.json({ ok: true, affected });
}));
module.exports = router;
