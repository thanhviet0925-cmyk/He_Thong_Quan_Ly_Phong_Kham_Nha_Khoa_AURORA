const db = require('../db');
const { SESSIONS, mondayOf } = require('./slots');

/* Các ca làm việc của bác sĩ trong một ngày: ưu tiên lịch riêng của tuần, không có thì dùng ca mặc định,
   rồi trừ các ca nghỉ đã được duyệt. conn có thể là pool hoặc một connection đang trong transaction. */
async function shiftsOn(doctorId, date, conn = db) {
  const wd = new Date(date + 'T00:00:00').getDay();      // 0 = Chủ nhật
  if (wd === 0) return [];
  let [rows] = await conn.query('SELECT buoi, lam_viec FROM ca_theo_tuan WHERE bac_si_id=? AND tuan_bat_dau=? AND thu=?', [doctorId, mondayOf(date), wd]);
  if (!rows.length) [rows] = await conn.query('SELECT buoi, 1 AS lam_viec FROM ca_mac_dinh WHERE bac_si_id=? AND thu=?', [doctorId, wd]);
  const [leaves] = await conn.query("SELECT ca FROM don_nghi WHERE bac_si_id=? AND ngay_nghi=? AND trang_thai='Đã duyệt'", [doctorId, date]);
  const off = new Set();
  leaves.forEach((l) => { if (l.ca === 'all') { off.add('m'); off.add('a'); } else off.add(l.ca); });
  return rows.filter((r) => r.lam_viec && !off.has(r.buoi)).map((r) => SESSIONS[r.buoi]).sort((a, b) => a[0] - b[0]);
}

/* Lưới ca của một tuần: { 1:{m,a}, ..., 6:{m,a} } và custom=true nếu tuần có chỉnh riêng */
async function loadGrid(doctorId, week, conn = db) {
  let [rows] = await conn.query('SELECT thu, buoi, lam_viec FROM ca_theo_tuan WHERE bac_si_id=? AND tuan_bat_dau=?', [doctorId, week]);
  const custom = rows.length > 0;
  if (!custom) [rows] = await conn.query('SELECT thu, buoi, 1 AS lam_viec FROM ca_mac_dinh WHERE bac_si_id=?', [doctorId]);
  const grid = {}; for (let d = 1; d <= 6; d++) grid[d] = { m: false, a: false };
  rows.forEach((r) => { if (r.lam_viec) grid[r.thu][r.buoi] = true; });
  return { grid, custom };
}
module.exports = { shiftsOn, loadGrid };
