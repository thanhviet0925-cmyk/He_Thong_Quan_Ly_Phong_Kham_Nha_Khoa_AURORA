/* Trợ lý trả lời theo luật (không dùng AI). Trả về chuỗi, hoặc null nếu không trả lời được => chuyển nhân viên. */
const noTone = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

/* Chủ đề luôn do nhân viên xử lý thực sự: khiếu nại, tiền, y khoa, triệu chứng đau đớn */
const STAFF_RE = /gap nhan vien|nhan vien|tu van vien|nguoi that|thanh toan|hoa don|hoan tien|chuyen khoan|ket qua kham|ket qua|don thuoc|khieu nai|phan nan|gop y|bao hiem|ho so benh|chay mau|nhuc|di ung|bien chung|\bsung rang\b|\bdau rang\b|\bbi dau\b|\bdang dau\b/i;
const PAIN_RE = /(?<![\p{L}])(đau|sưng|thuốc)(?![\p{L}])/u;
const needStaff = (text) => STAFF_RE.test(noTone(text)) || PAIN_RE.test(String(text).toLowerCase().normalize('NFC'));

function answer(text, ctx) {
  const t = noTone(text);
  const STOP = ['rang', 'dieu', 'nguoi', 'thuong', 'tong', 'quat', 'chup', 'phim', 'dich', 'vu', 'gia', 'bao', 'nhieu', 'cong', 'nghe', 'thong'];
  const tok = new Set(t.split(/[^a-z0-9]+/));
  let svc = null, best = 0;
  ctx.services.forEach((s) => {
    const sc = noTone(s.name).split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.includes(w) && tok.has(w)).reduce((n, w) => n + w.length, 0);
    if (sc > best) { best = sc; svc = s; }
  });
  if (best < 3) svc = null;

  // 1. Chào hỏi
  if (/chao|hello|^hi$|xin chao/.test(t)) return 'Chào bạn! Mình là trợ lý của ' + ctx.clinic.name + '. Bạn muốn hỏi về dịch vụ, giá, bác sĩ hay đặt lịch?';
  
  const askDoctor = /\b(bac si|bs)\b/.test(t);   // chỉ nhận là hỏi về bác sĩ khi có chữ "bác sĩ"/"BS" (tránh nhầm "phòng khám" với bác sĩ Phong)

  // 2. Giờ làm việc chung của phòng khám (lấy từ database)
  if (/gio|mo cua|lam viec|may gio|thu may|ngay nao/.test(t) && !askDoctor) {
    return 'Giờ làm việc của ' + ctx.clinic.name + ':\n' + ctx.clinic.hours + '\nChủ nhật nghỉ.';
  }

  // 3. Hỏi lịch làm việc của một bác sĩ cụ thể (ví dụ: "bác sĩ Tuyết làm việc thứ mấy") — lấy từ database
  if (askDoctor) {
    const doctors = ctx.doctors || [];
    const found = doctors.find((d) => noTone(d.name).replace(/^bs\.?\s*/, '').split(/[^a-z0-9]+/).filter(Boolean).slice(-1).some((w) => tok.has(w)));
    if (found) {
      const DAYS = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'], SES = { m: 'sáng', a: 'chiều' };
      const byDay = {}; (found.shifts || []).forEach(([wd, ses]) => { (byDay[wd] = byDay[wd] || []).push(SES[ses]); });
      const lines = Object.keys(byDay).sort().map((wd) => '- ' + DAYS[wd - 1] + ': ' + byDay[wd].join(' + '));
      return found.name + ' làm việc:\n' + (lines.join('\n') || '(chưa có lịch)') + '\nBạn chọn đúng khung giờ còn trống ở mục "Đặt lịch khám".';
    }
    return 'Các bác sĩ có lịch làm việc luân phiên Thứ 2 - Thứ 7. Bạn cho mình biết tên bác sĩ (ví dụ "bác sĩ Tuyết") hoặc xem mục "Đội ngũ bác sĩ".';
  }

  // 4. Dịch vụ này do bác sĩ nào phụ trách (lấy từ database)
  if (svc || /nho rang|rang khon|tieu phu|tre em|bac si nao|ai kham/.test(t)) {
    if (svc) {
      const names = (ctx.doctors || []).filter((d) => (d.svcCodes || []).includes(svc.code)).map((d) => d.name);
      return svc.name + '\nGiá tham khảo: ' + svc.price_text + '\nThời gian: ' + svc.duration_text + (names.length ? '\nBác sĩ phụ trách: ' + names.join(', ') : '') + '\nBạn chọn dịch vụ và bác sĩ ở mục "Đặt lịch khám".';
    }
    return 'Bạn cho mình biết tên dịch vụ cụ thể (ví dụ "nhổ răng khôn", "tẩy trắng") để mình báo giá và bác sĩ phụ trách nhé.';
  }

  // 5. Địa chỉ & Liên hệ
  if (/dia chi|o dau|duong|ban do/.test(t)) return 'Địa chỉ: ' + ctx.clinic.address + '.';
  if (/so dien thoai|hotline|lien he|goi|email/.test(t)) return 'Hotline: ' + ctx.clinic.phone + '\nEmail: ' + ctx.clinic.email;
  
  // 6. Đặt lịch & Hủy lịch
  if (/dat lich|hen|dang ky kham|booking|doi lich|huy lich/.test(t)) return 'Để đặt lịch: vào mục "Đặt lịch khám", chọn dịch vụ, bác sĩ, ngày và giờ còn trống rồi bấm Xác nhận. Để hủy lịch, vào mục "Lịch hẹn của tôi".';
  
  // 7. Giá & Danh sách dịch vụ
  if (/gia|bang gia|chi phi|bao nhieu/.test(t)) return 'Một số giá tham khảo:\n' + ctx.services.slice(0, 5).map((s) => '- ' + s.name + ': ' + s.price_text).join('\n') + '\nXem đầy đủ ở mục "Dịch vụ nha khoa".';
  if (/dich vu|co gi|gom nhung gi/.test(t)) return 'Chúng tôi có ' + ctx.services.length + ' dịch vụ chính: ' + ctx.services.map((s) => s.name).join('; ') + '.';
  
  return null;
}

module.exports = { needStaff, answer, noTone };