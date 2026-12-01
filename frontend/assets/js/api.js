/* Bộ gọi API dùng chung. Nạp SAU config.js và TRƯỚC data.js/store.js.
   - API.call  : bất đồng bộ (fetch), dùng cho trang đăng nhập/đăng ký và làm mới nền.
   - API.sync  : đồng bộ (XMLHttpRequest chặn), chỉ dùng trong lớp tương thích store.js để các trang cũ
                 (viết theo kiểu "Store.book(...)" trả kết quả ngay) chạy nguyên vẹn. Trang mới nên dùng API.call + async/await. */
const API = {
  base: String(window.API_BASE || '').replace(/\/$/, ''),
  token() { try { return sessionStorage.getItem('token'); } catch (e) { return null; } },
  logout() { try { sessionStorage.removeItem('token'); sessionStorage.removeItem('user'); } catch (e) {} },
  loginUrl() { return (/\/(benh-nhan|bac-si|admin)\//.test(location.pathname) ? '../' : '') + 'dang-nhap.html'; },
  expired() { this.logout(); if (!/dang-nhap\.html$/.test(location.pathname)) location.replace(this.loginUrl()); },
  sync(method, url, body) {
    const x = new XMLHttpRequest();
    try {
      x.open(method, this.base + '/api' + url, false);
      x.setRequestHeader('Content-Type', 'application/json');
      if (this.token()) x.setRequestHeader('Authorization', 'Bearer ' + this.token());
      x.send(body === undefined ? null : JSON.stringify(body));
    } catch (e) { return { ok: false, status: 0, error: 'Không kết nối được máy chủ. Hãy kiểm tra máy chủ đã chạy chưa.' }; }
    let data = {}; try { data = JSON.parse(x.responseText || '{}'); } catch (e) {}
    if (x.status === 401 && !url.startsWith('/auth/')) { this.expired(); return { ok: false, status: 401, error: 'Phiên đăng nhập đã hết hạn.' }; }
    return x.status >= 200 && x.status < 300 ? { ok: true, status: x.status, data } : { ok: false, status: x.status, data, error: data.error || 'Có lỗi xảy ra, vui lòng thử lại.' };
  },
  async call(method, url, body) {
    const headers = { 'Content-Type': 'application/json' };
    if (this.token()) headers.Authorization = 'Bearer ' + this.token();
    let r;
    try { r = await fetch(this.base + '/api' + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }); }
    catch (e) { throw new Error('Không kết nối được máy chủ. Hãy kiểm tra máy chủ đã chạy chưa.'); }
    const data = await r.json().catch(() => ({}));
    if (r.status === 401 && !url.startsWith('/auth/')) { this.expired(); throw new Error('Phiên đăng nhập đã hết hạn.'); }
    if (!r.ok) throw new Error(data.error || 'Có lỗi xảy ra, vui lòng thử lại.');
    return data;
  }
};
