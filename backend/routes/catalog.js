const router = require('express').Router();
const db = require('../db');
const { auth, wrap, can } = require('../middleware/auth');

router.get('/services', wrap(async (req, res) => {
  const [rows] = await db.query('SELECT * FROM dich_vu WHERE hoat_dong=1 ORDER BY ma');
  res.json(rows);
}));

router.get('/doctors', wrap(async (req, res) => {
  const [docs] = await db.query('SELECT id, ten, chuyen_mon, anh, gioi_tinh, tuoi, nam_kinh_nghiem, gioi_thieu, hoat_dong FROM bac_si WHERE hoat_dong=1 ORDER BY id');
  const [links] = await db.query('SELECT bac_si_id, dich_vu_ma FROM bac_si_dich_vu');
  const [shifts] = await db.query('SELECT bac_si_id, thu, buoi FROM ca_mac_dinh');
  res.json(docs.map((d) => ({ ...d, serviceCodes: links.filter((l) => l.bac_si_id === d.id).map((l) => l.dich_vu_ma), shifts: shifts.filter((s) => s.bac_si_id === d.id) })));
}));

/* admin: tạm ngưng / mở lại bác sĩ, dịch vụ; sửa giá hiển thị */
router.patch('/admin/doctors/:id', auth('admin'), can('doctors'), wrap(async (req, res) => {
  await db.query('UPDATE bac_si SET hoat_dong=? WHERE id=?', [req.body.active ? 1 : 0, req.params.id]); res.json({ ok: true });
}));
router.patch('/admin/services/:code', auth('admin'), can('services'), wrap(async (req, res) => {
  const { active, priceText, priceFrom } = req.body;
  if (active !== undefined) await db.query('UPDATE dich_vu SET hoat_dong=? WHERE ma=?', [active ? 1 : 0, req.params.code]);
  if (priceText) await db.query('UPDATE dich_vu SET gia_chu=?, gia_tu=? WHERE ma=?', [priceText, parseInt(priceFrom, 10) || 0, req.params.code]);
  res.json({ ok: true });
}));
module.exports = router;
