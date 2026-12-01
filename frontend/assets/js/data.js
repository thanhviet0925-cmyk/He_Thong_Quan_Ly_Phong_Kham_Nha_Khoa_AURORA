/* Phần dùng chung của giao diện: biểu tượng + các mảng DOCTORS / SERVICES / WHYS / CLINIC.
   Các mảng này BAN ĐẦU RỖNG — toàn bộ nội dung (thông tin phòng khám, dịch vụ, giá, bác sĩ, lịch làm việc, ý nổi bật) lấy từ cơ sở dữ liệu
   qua GET /api/snapshot rồi được đổ vào bằng applyCatalog() (gọi trong store.js). Muốn đổi nội dung: sửa trong database, không sửa file này. */
const ICONS = {
  tooth: 'M12 5.2C10.6 4 8.2 3.6 6.6 4.9 4.9 6.3 4.9 9 5.7 11.4c.7 2 .8 4 1.2 6.2.3 1.6 1.2 2.8 2.2 2.8 1.1 0 1.5-1.6 2-3.2.2-.7.5-1 .9-1s.7.3.9 1c.5 1.6.9 3.2 2 3.2 1 0 1.9-1.2 2.2-2.8.4-2.2.5-4.2 1.2-6.2.8-2.4.8-5.1-.9-6.5-1.6-1.3-4-.9-5.4.3z',
  sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  drop: 'M12 3s6 6.5 6 11a6 6 0 01-12 0c0-4.5 6-11 6-11z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  clock: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
  users: 'M16 11a4 4 0 10-8 0 4 4 0 008 0zM4 21c0-4 4-6 8-6s8 2 8 6',
  cal: 'M5 5h14a1 1 0 011 1v13a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
  home: 'M3 11l9-8 9 8M5 10v10h14V10',
  record: 'M7 3h7l5 5v12a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1zM14 3v5h5M9 13h6M9 17h6',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zM5 21a7 7 0 0114 0',
  chat: 'M4 5h16a1 1 0 011 1v10a1 1 0 01-1 1h-9l-5 4v-4H4a1 1 0 01-1-1V6a1 1 0 011-1z',
  logout: 'M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M16 8l4 4-4 4M20 12H9',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0114 0C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z',
  mail: 'M4 6h16a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V7a1 1 0 011-1zM3 7l9 6 9-6',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  send: 'M22 2L11 13M22 2l-7 20-4-9-9-4z',
  check: 'M5 12l5 5L20 7',
  x: 'M6 6l12 12M18 6L6 18',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  money: 'M12 3v18M16 7.5C16 6 14.2 5 12 5S8 6 8 7.5 9.8 10 12 10.5s4 1.5 4 3S14.2 17 12 17s-4-1-4-2.5',
  bell: 'M6 17h12l-1.5-2v-4a4.5 4.5 0 00-9 0v4zM10 20a2 2 0 004 0',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',
  key: 'M14 10a4 4 0 11-3.5 2L4 18.5V21h3v-2h2v-2h2l1.5-1.5',
  pencil: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4'
};
const svg = (d, size = 24, extra = '') =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}><path d="${d}"></path></svg>`;



const SPEC_ICON = { 'Tổng quát': 'heart', 'Phục hồi': 'tooth', 'Nội nha': 'drop', 'Nha khoa trẻ em': 'users', 'Tiểu phẫu': 'shield', 'Thẩm mỹ': 'sparkle', 'Phục hình': 'tooth', 'Phẫu thuật Implant': 'shield', 'Chỉnh nha': 'sparkle' };
const GRADS = ['linear-gradient(135deg,#7b8cf2,#2f6bd9)', 'linear-gradient(135deg,#a78bfa,#6d4fe0)', 'linear-gradient(135deg,#5aa0f5,#2556b8)', 'linear-gradient(135deg,#6a5bd0,#14215f)'];
const clip = (t, n) => { if (t.length <= n) return t; const c = t.slice(0, n); return c.slice(0, c.lastIndexOf(' ')) + '...'; };

const SERVICES = [], SERVICE_BY_CODE = {}, DOCTORS = [], WHYS = [];
const CLINIC = { name: '', slogan: '', address: '', phone: '', email: '', hours: [] };
/* Tên phòng khám lấy từ CLINIC.name (database): "Nha Khoa AURORA" -> "Nha Khoa <span>AURORA</span>"; chữ viết tắt cho ảnh đại diện chat: "SU" */
const brandHTML = () => { const m = String(CLINIC.name).match(/^(Nha Khoa)\s+(.+)$/i); return m ? m[1] + ' <span>' + m[2] + '</span>' : '<span>' + CLINIC.name + '</span>'; };
const brandInitials = () => String(CLINIC.name).replace(/^Nha Khoa\s+/i, '').slice(0, 2).toUpperCase() || '?';
const SHIFT_TEXT = { m: 'Sáng 07:00 - 11:30', a: 'Chiều 13:00 - 17:30' };

/* Đổ danh mục từ máy chủ vào các mảng toàn cục (sửa tại chỗ để mọi trang đang giữ tham chiếu vẫn thấy dữ liệu mới) */
function applyCatalog(c) {
  if (!c || !c.doctors) return;
  const days6 = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  SERVICES.length = 0; Object.keys(SERVICE_BY_CODE).forEach((k) => delete SERVICE_BY_CODE[k]);
  c.services.forEach((s) => { const o = { ...s }; SERVICES.push(o); SERVICE_BY_CODE[o.code] = o; });
  DOCTORS.length = 0;
  c.doctors.forEach((r, i) => {
    const full = r.name.replace(/^BS\.\s*/, ''), w = full.split(' ');
    const services = (r.svcCodes || []).map((k) => SERVICE_BY_CODE[k]).filter(Boolean);
    const byDay = {}; (r.shifts || []).forEach(([wd, ses]) => { (byDay[wd] = byDay[wd] || {})[ses] = true; });
    const days = days6.filter((_, k) => byDay[k + 1]);
    DOCTORS.push({
      id: r.id, name: r.name, fullName: full, major: r.major, photo: r.photo || '',
      initials: (w[0][0] + w[w.length - 1][0]).toUpperCase(), grad: GRADS[i % 4],
      gender: r.gender, age: r.age, genderAge: (r.gender || '') + (r.age ? ' · ' + r.age + ' tuổi' : ''), years: r.years,
      exp: r.years + ' năm kinh nghiệm · ' + services.length + ' dịch vụ đảm nhận',
      days, services, svcCodes: r.svcCodes || [],
      schedule: days.map((d, k) => { const m = byDay[days6.indexOf(d) + 1]; return { day: d, shift: [m.m && SHIFT_TEXT.m, m.a && SHIFT_TEXT.a].filter(Boolean).join(' · ') }; }),
      introShort: r.introShort || clip(r.intro || '', 150), intro: r.intro || '', active: r.active !== false
    });
  });
  WHYS.length = 0; (c.highlights || []).forEach((h) => WHYS.push(h));
  if (c.clinic) Object.assign(CLINIC, c.clinic);
}
