/* Dựng header và footer dùng chung. Trang gọi bằng thẻ script có data-role (patient | doctor | admin), data-active và data-title. */
(function () {
  const script = document.currentScript;
  const active = script.dataset.active || '';
  const title = script.dataset.title || ''; if (title && CLINIC.name) document.title = title + ' - ' + CLINIC.name;
  const role = script.dataset.role || 'patient';
  const MENUS = {
    patient: { label: 'Bệnh nhân', def: '', profile: 'thong-tin-ca-nhan.html', items: [
      { id: 'home', label: 'Trang chủ', href: 'trang-chu.html', icon: 'home' },
      { id: 'doctors', label: 'Đội ngũ bác sĩ', href: 'doi-ngu-bac-si.html', icon: 'users' },
      { id: 'services', label: 'Dịch vụ nha khoa', href: 'dich-vu.html', icon: 'tooth' },
      { id: 'book', perm: 'dat_lich', label: 'Đặt lịch khám', href: 'dat-lich.html', icon: 'cal' },
      { id: 'appts', label: 'Lịch hẹn của tôi', href: 'lich-hen.html', icon: 'clock' },
      { id: 'records', perm: 'xem_ho_so', label: 'Hồ sơ khám bệnh', href: 'ho-so-kham.html', icon: 'record' },
      { id: 'profile', label: 'Thông tin cá nhân', href: 'thong-tin-ca-nhan.html', icon: 'user' },
      { id: 'chat', perm: 'chat', label: 'Chat Box hỗ trợ', href: 'chat-box.html', icon: 'chat' },
      { id: 'notif', label: 'Thông báo', href: 'thong-bao.html', icon: 'bell', badge: true }] },
    doctor: { label: 'Bác sĩ', def: '', profile: 'thong-tin.html', items: [
      { id: 'home', label: 'Tổng quan', href: 'trang-chu.html', icon: 'home' },
      { id: 'schedule', perm: 'lich_lam_viec', label: 'Lịch làm việc', href: 'lich-lam-viec.html', icon: 'clock' },
      { id: 'today', perm: 'lich_kham', label: 'Lịch khám hôm nay', href: 'hom-nay.html', icon: 'cal' },
      { id: 'records', perm: 'ghi_ho_so', label: 'Hồ sơ khám và kết quả chẩn đoán', href: 'ho-so.html', icon: 'record' },
      { id: 'appts', perm: 'lich_kham', label: 'Danh sách lịch hẹn', href: 'lich-kham.html', icon: 'list' },
      { id: 'notif', label: 'Thông báo', href: 'thong-bao.html', icon: 'bell', badge: true },
      { id: 'profile', label: 'Thông tin cá nhân', href: 'thong-tin.html', icon: 'user' }] },
    admin: { label: 'Quản trị', def: '', profile: 'tong-quan.html', items: [
      { id: 'home', label: 'Tổng quan', href: 'tong-quan.html', icon: 'home' },
      { id: 'appts', perm: 'appointments', label: 'Quản lý lịch hẹn', href: 'lich-hen.html', icon: 'cal' },
      { id: 'patients', perm: 'patients', label: 'Quản lý bệnh nhân', href: 'benh-nhan.html', icon: 'user' },
      { id: 'doctors', perm: 'doctors', label: 'Quản lý bác sĩ', href: 'bac-si.html', icon: 'users' },
      { id: 'schedule', perm: 'schedules', label: 'Quản lý lịch làm việc', href: 'lich-lam-viec.html', icon: 'clock' },
      { id: 'services', perm: 'services', label: 'Quản lý dịch vụ nha khoa', href: 'dich-vu.html', icon: 'tooth' },
      { id: 'pay', perm: 'payments', label: 'Thanh toán', href: 'thanh-toan.html', icon: 'money' },
      { id: 'chat', perm: 'chat', label: 'Quản lý Chat Box', href: 'chat-box.html', icon: 'chat', badge: true },
      { id: 'report', perm: 'reports', label: 'Báo cáo thống kê', href: 'bao-cao.html', icon: 'chart' },
      { id: 'accounts', perm: 'accounts', label: 'Quản lý tài khoản', href: 'tai-khoan.html', icon: 'shield' },
      { id: 'roles', perm: 'roles', label: 'Phân quyền', href: 'phan-quyen.html', icon: 'shield' }] }
  };
  const CFG = MENUS[role];
  /* Phân quyền: trang admin nào người dùng chưa được cấp quyền thì đưa về Tổng quan; menu chỉ hiện chức năng được cấp */
  let redirecting = false;
  {
    const cur = CFG.items.find((m) => m.id === active);
    if (cur && cur.perm && !Perm.has(cur.perm)) {
      redirecting = true;
      sessionStorage.setItem('flash', role === 'admin' ? 'Bạn chưa được cấp quyền "' + cur.label + '". Liên hệ quản trị tối cao để được cấp.' : 'Chức năng "' + cur.label + '" hiện đang tắt. Vui lòng liên hệ phòng khám.');
      location.replace(role === 'admin' ? 'tong-quan.html' : 'trang-chu.html');
    }
  }
  const MENU = CFG.items.filter((m) => Perm.has(m.perm));
  if (role !== 'admin' && !redirecting) { try { const f = sessionStorage.getItem('flash'); if (f) { sessionStorage.removeItem('flash'); window.addEventListener('DOMContentLoaded', () => { const d = document.createElement('div'); d.className = 'alert err'; d.textContent = f; const m = document.querySelector('main'); if (m) m.insertBefore(d, m.firstChild); }); } } catch (e) {} }
  const user = (() => { try { return JSON.parse(sessionStorage.getItem('user')) || { name: CFG.def }; } catch (e) { return { name: CFG.def }; } })();
  const badgeOf2 = (m) => {
    if (!m.badge || typeof Notif === 'undefined') return '';
    const n = role === 'doctor' ? Notif.unread(user.name) : role === 'patient' ? Notif.unreadPatient(user.name) : Object.values(Chat.all()).filter((c) => c.unread).length;
    return n ? `<span style="margin-left:auto;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#6d4fe0;color:#fff;font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center">${n}</span>` : '';
  };
  const initials = user.name.split(' ').slice(-2).map((w) => w[0]).join('').toUpperCase();

  const header = document.getElementById('site-header');
  header.className = 'site-header';
  header.innerHTML = `
    <button type="button" class="brand-btn" id="navBtn" aria-label="Mở menu chức năng" aria-expanded="false">
      <span class="brand-logo">${svg(ICONS.tooth, 28, 'stroke="#fff"')}</span>
      <span style="display:flex;flex-direction:column;line-height:1.1">
        <span class="brand-name">${brandHTML()}</span>
        <span class="brand-slogan">${CLINIC.slogan}</span>
      </span>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2f6bd9" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"></path></svg>
    </button>
    <span class="page-pill">${title}</span>
    <div class="spacer"></div>
    <div class="user-box">
      <div class="avatar" aria-hidden="true">${initials}</div>
      <div style="line-height:1.2"><div style="font-weight:600;font-size:14px">${user.name}</div><div style="font-size:12px;color:#55638a">${CFG.label}</div></div>
      <button type="button" class="dots" id="userBtn" aria-label="Mở menu tài khoản" aria-expanded="false">•••</button>
      <div class="dropdown user-panel" id="userPanel" hidden>
        <a class="menu-item" href="${CFG.profile}"><span class="tile">${svg(ICONS.user, 18)}</span>${role === 'admin' ? 'Tổng quan' : 'Thông tin cá nhân'}</a>
        <div class="sep"></div>
        <a class="menu-item logout" href="../dang-nhap.html" id="logoutLink"><span class="tile">${svg(ICONS.logout, 18)}</span>Đăng xuất</a>
      </div>
    </div>
    <nav class="dropdown menu-panel" id="navPanel" aria-label="Menu chức năng" hidden>
      <div class="menu-title">Menu ${CFG.label.toLowerCase()}</div>
      ${MENU.map((m) => `<a class="menu-item ${m.id === active ? 'active' : ''}" href="${m.href}"><span class="tile">${svg(ICONS[m.icon], 18)}</span>${m.label}${badgeOf2(m)}</a>`).join('')}
      <div class="sep"></div>
      <a class="menu-item logout" href="../dang-nhap.html"><span class="tile">${svg(ICONS.logout, 18)}</span>Đăng xuất</a>
    </nav>`;

  const toggle = (btn, panel, other) => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = panel.hidden;
    panel.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    if (open && other) { other.panel.hidden = true; other.btn.setAttribute('aria-expanded', 'false'); }
  });
  const nb = document.getElementById('navBtn'), np = document.getElementById('navPanel');
  const ub = document.getElementById('userBtn'), up = document.getElementById('userPanel');
  toggle(nb, np, { btn: ub, panel: up }); toggle(ub, up, { btn: nb, panel: np });
  document.addEventListener('click', () => { np.hidden = true; up.hidden = true; });
  document.getElementById('logoutLink').addEventListener('click', () => API.logout());

  const footer = document.getElementById('site-footer');
  footer.className = 'site-footer';
  footer.innerHTML = `
    <div class="foot-grid">
      <div><div class="foot-brand">${brandHTML()}</div>
        <p>${CLINIC.slogan}. Chăm sóc răng miệng toàn diện, an toàn và hiệu quả.</p></div>
      <div><div class="foot-title">Liên kết nhanh</div>
        <div class="foot-links">${MENU.slice(0, 4).map((m) => `<a href="${m.href}">${m.label}</a>`).join('')}</div></div>
      <div><div class="foot-title">Liên hệ</div>
        <div class="contact">
          <div>${svg(ICONS.pin, 18, 'style="color:#a9c4ff"')}<span>${CLINIC.address}</span></div>
          <div>${svg(ICONS.phone, 18, 'style="color:#a9c4ff"')}<span>${CLINIC.phone}</span></div>
          <div>${svg(ICONS.mail, 18, 'style="color:#a9c4ff"')}<span>${CLINIC.email}</span></div>
        </div></div>
      <div><div class="foot-title">Giờ làm việc</div>
        <div class="foot-links">${CLINIC.hours.join('<br>')}</div></div>
    </div>
    <div class="copyright">© ${new Date().getFullYear()} ${CLINIC.name}</div>`;
})();
