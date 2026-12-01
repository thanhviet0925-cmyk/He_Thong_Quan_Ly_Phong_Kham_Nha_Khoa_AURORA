/* Phần tính toán thuần (không đụng database) để dễ kiểm thử. Đơn vị: phút trong ngày (07:00 = 420). */
const SESSIONS = { m: [420, 690], a: [780, 1050] };     // sáng 07:00-11:30, chiều 13:00-17:30
const overlaps = (aS, aE, bS, bE) => aS < bE && bS < aE;  // [aS,aE) giao [bS,bE)

/* shifts: [[bắt đầu, kết thúc], ...]  busy: [[bắt đầu, kết thúc], ...] các lịch đang giữ chỗ
   nowMin: số phút hiện tại nếu ngày xem là hôm nay, ngược lại null.
   Khung giờ xếp liền nhau theo thời lượng dịch vụ (40 phút: 07:00-07:40, 07:40-08:20 ...);
   đoạn đã có lịch được trả về là khung "đã kín" (free:false). */
function buildSlots(shifts, busy, minutes, nowMin) {
  const b = [...busy].sort((x, y) => x[0] - y[0]), out = [];
  for (const [s, e] of shifts) {
    const session = s < 720 ? 'sang' : 'chieu';
    let t = s;
    while (t + minutes <= e) {
      const hit = b.find(([bs, be]) => overlaps(t, t + minutes, bs, be));
      if (hit) {
        const end = Math.min(Math.max(...b.filter(([x, y]) => x <= hit[1] && y >= hit[0]).map((z) => z[1])), e);
        out.push({ start: Math.max(hit[0], s), end, free: false, session });
        t = Math.max(t + 1, end);
        continue;
      }
      out.push({ start: t, end: t + minutes, free: !(nowMin !== null && t <= nowMin), session });
      t += minutes;
    }
  }
  return out;
}
const fits = (shifts, start, end) => shifts.some(([s, e]) => start >= s && end <= e);
const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const fmtDate = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const mondayOf = (iso) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return fmtDate(d); };
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return fmtDate(d); };
module.exports = { SESSIONS, overlaps, buildSlots, fits, hhmm, fmtDate, mondayOf, addDays };
