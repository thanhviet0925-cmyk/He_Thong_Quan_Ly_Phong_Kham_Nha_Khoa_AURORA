-- DÀNH CHO DATABASE ĐÃ CÓ DỮ LIỆU (bản cũ tên tiếng Anh): thêm phân quyền + đổi tên bảng/cột sang tiếng Việt, KHÔNG mất dữ liệu.
-- Chạy 1 lần trong pgAdmin (Query Tool). Nếu chưa có dữ liệu quan trọng thì khỏi dùng file này: chạy schema.sql rồi node seed.js là gọn nhất.
BEGIN;
-- Bước 1: thêm phân quyền (tên cũ)
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_super SMALLINT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS admin_permissions (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  perm    VARCHAR(30) NOT NULL,
  PRIMARY KEY (user_id, perm)
);
-- Tài khoản admin hiện có trở thành quản trị tối cao (đủ mọi quyền)
UPDATE users SET is_super = 1 WHERE email = 'admin@gmail.com';

-- Bước 2: đổi tên sang tiếng Việt
ALTER TABLE clinic RENAME COLUMN name TO ten;
ALTER TABLE clinic RENAME COLUMN slogan TO khau_hieu;
ALTER TABLE clinic RENAME COLUMN address TO dia_chi;
ALTER TABLE clinic RENAME COLUMN phone TO so_dien_thoai;
ALTER TABLE clinic RENAME COLUMN hours TO gio_lam_viec;
ALTER TABLE clinic RENAME TO phong_kham;
ALTER TABLE highlights RENAME COLUMN sort TO thu_tu;
ALTER TABLE highlights RENAME COLUMN title TO tieu_de;
ALTER TABLE highlights RENAME COLUMN body TO noi_dung;
ALTER TABLE highlights RENAME COLUMN icon TO bieu_tuong;
ALTER TABLE highlights RENAME TO diem_noi_bat;
ALTER TABLE users RENAME COLUMN password_hash TO mat_khau_ma_hoa;
ALTER TABLE users RENAME COLUMN role TO vai_tro;
ALTER TABLE users RENAME COLUMN full_name TO ho_ten;
ALTER TABLE users RENAME COLUMN phone TO so_dien_thoai;
ALTER TABLE users RENAME COLUMN locked TO bi_khoa;
ALTER TABLE users RENAME COLUMN is_super TO la_toi_cao;
ALTER TABLE users RENAME COLUMN gender TO gioi_tinh;
ALTER TABLE users RENAME COLUMN dob TO ngay_sinh;
ALTER TABLE users RENAME COLUMN address TO dia_chi;
ALTER TABLE users RENAME COLUMN blood TO nhom_mau;
ALTER TABLE users RENAME COLUMN allergy TO di_ung;
ALTER TABLE users RENAME COLUMN created_at TO ngay_tao;
ALTER TABLE users RENAME TO nguoi_dung;
ALTER TABLE admin_permissions RENAME COLUMN user_id TO nguoi_dung_id;
ALTER TABLE admin_permissions RENAME COLUMN perm TO quyen;
ALTER TABLE admin_permissions RENAME TO quyen_quan_tri;
ALTER TABLE services RENAME COLUMN code TO ma;
ALTER TABLE services RENAME COLUMN name TO ten;
ALTER TABLE services RENAME COLUMN specialty TO chuyen_khoa;
ALTER TABLE services RENAME COLUMN duration_min TO thoi_luong_phut;
ALTER TABLE services RENAME COLUMN duration_text TO thoi_luong_chu;
ALTER TABLE services RENAME COLUMN price_text TO gia_chu;
ALTER TABLE services RENAME COLUMN price_from TO gia_tu;
ALTER TABLE services RENAME COLUMN description TO mo_ta;
ALTER TABLE services RENAME COLUMN benefit TO loi_ich;
ALTER TABLE services RENAME COLUMN steps TO quy_trinh;
ALTER TABLE services RENAME COLUMN care TO cham_soc_sau;
ALTER TABLE services RENAME COLUMN suitable TO phu_hop;
ALTER TABLE services RENAME COLUMN active TO hoat_dong;
ALTER TABLE services RENAME TO dich_vu;
ALTER TABLE doctors RENAME COLUMN user_id TO nguoi_dung_id;
ALTER TABLE doctors RENAME COLUMN name TO ten;
ALTER TABLE doctors RENAME COLUMN major TO chuyen_mon;
ALTER TABLE doctors RENAME COLUMN photo TO anh;
ALTER TABLE doctors RENAME COLUMN gender TO gioi_tinh;
ALTER TABLE doctors RENAME COLUMN age TO tuoi;
ALTER TABLE doctors RENAME COLUMN years TO nam_kinh_nghiem;
ALTER TABLE doctors RENAME COLUMN intro TO gioi_thieu;
ALTER TABLE doctors RENAME COLUMN intro_short TO gioi_thieu_ngan;
ALTER TABLE doctors RENAME COLUMN active TO hoat_dong;
ALTER TABLE doctors RENAME TO bac_si;
ALTER TABLE doctor_services RENAME COLUMN doctor_id TO bac_si_id;
ALTER TABLE doctor_services RENAME COLUMN service_code TO dich_vu_ma;
ALTER TABLE doctor_services RENAME TO bac_si_dich_vu;
ALTER TABLE default_shifts RENAME COLUMN doctor_id TO bac_si_id;
ALTER TABLE default_shifts RENAME COLUMN weekday TO thu;
ALTER TABLE default_shifts RENAME COLUMN session TO buoi;
ALTER TABLE default_shifts RENAME TO ca_mac_dinh;
ALTER TABLE week_shifts RENAME COLUMN doctor_id TO bac_si_id;
ALTER TABLE week_shifts RENAME COLUMN week_start TO tuan_bat_dau;
ALTER TABLE week_shifts RENAME COLUMN weekday TO thu;
ALTER TABLE week_shifts RENAME COLUMN session TO buoi;
ALTER TABLE week_shifts RENAME COLUMN working TO lam_viec;
ALTER TABLE week_shifts RENAME TO ca_theo_tuan;
ALTER TABLE leaves RENAME COLUMN doctor_id TO bac_si_id;
ALTER TABLE leaves RENAME COLUMN leave_date TO ngay_nghi;
ALTER TABLE leaves RENAME COLUMN shift TO ca;
ALTER TABLE leaves RENAME COLUMN type TO loai;
ALTER TABLE leaves RENAME COLUMN reason TO ly_do;
ALTER TABLE leaves RENAME COLUMN status TO trang_thai;
ALTER TABLE leaves RENAME COLUMN admin_note TO ghi_chu_admin;
ALTER TABLE leaves RENAME COLUMN created_at TO ngay_tao;
ALTER TABLE leaves RENAME COLUMN decided_at TO ngay_duyet;
ALTER TABLE leaves RENAME TO don_nghi;
ALTER TABLE appointments RENAME COLUMN code TO ma;
ALTER TABLE appointments RENAME COLUMN patient_id TO benh_nhan_id;
ALTER TABLE appointments RENAME COLUMN patient_name TO ten_benh_nhan;
ALTER TABLE appointments RENAME COLUMN phone TO so_dien_thoai;
ALTER TABLE appointments RENAME COLUMN doctor_id TO bac_si_id;
ALTER TABLE appointments RENAME COLUMN service_code TO dich_vu_ma;
ALTER TABLE appointments RENAME COLUMN appt_date TO ngay_hen;
ALTER TABLE appointments RENAME COLUMN start_min TO phut_bat_dau;
ALTER TABLE appointments RENAME COLUMN end_min TO phut_ket_thuc;
ALTER TABLE appointments RENAME COLUMN status TO trang_thai;
ALTER TABLE appointments RENAME COLUMN source TO nguon;
ALTER TABLE appointments RENAME COLUMN note TO ghi_chu;
ALTER TABLE appointments RENAME COLUMN cancel_reason TO ly_do_huy;
ALTER TABLE appointments RENAME COLUMN cancel_by TO nguoi_huy;
ALTER TABLE appointments RENAME COLUMN cancel_denied TO tu_choi_huy;
ALTER TABLE appointments RENAME COLUMN moved_count TO so_lan_doi;
ALTER TABLE appointments RENAME COLUMN moved_from_date TO doi_tu_ngay;
ALTER TABLE appointments RENAME COLUMN moved_from_start TO doi_tu_phut;
ALTER TABLE appointments RENAME COLUMN moved_by TO nguoi_doi;
ALTER TABLE appointments RENAME COLUMN moved_why TO ly_do_doi;
ALTER TABLE appointments RENAME COLUMN moved_at TO thoi_diem_doi;
ALTER TABLE appointments RENAME COLUMN started_at TO bat_dau_kham_luc;
ALTER TABLE appointments RENAME COLUMN diagnosis TO chan_doan;
ALTER TABLE appointments RENAME COLUMN treatment TO dieu_tri;
ALTER TABLE appointments RENAME COLUMN advice TO dan_do;
ALTER TABLE appointments RENAME COLUMN revisit TO tai_kham;
ALTER TABLE appointments RENAME COLUMN fee TO phi_kham;
ALTER TABLE appointments RENAME COLUMN paid TO da_thanh_toan;
ALTER TABLE appointments RENAME COLUMN pay_method TO hinh_thuc_tt;
ALTER TABLE appointments RENAME COLUMN paid_at TO thanh_toan_luc;
ALTER TABLE appointments RENAME COLUMN created_at TO ngay_tao;
ALTER TABLE appointments RENAME COLUMN updated_at TO ngay_cap_nhat;
ALTER TABLE appointments RENAME TO lich_hen;
ALTER TABLE chat_conversations RENAME COLUMN patient_id TO benh_nhan_id;
ALTER TABLE chat_conversations RENAME COLUMN handoff TO chuyen_nhan_vien;
ALTER TABLE chat_conversations RENAME COLUMN unread_admin TO admin_chua_doc;
ALTER TABLE chat_conversations RENAME COLUMN updated_at TO ngay_cap_nhat;
ALTER TABLE chat_conversations RENAME TO hoi_thoai;
ALTER TABLE chat_messages RENAME COLUMN patient_id TO benh_nhan_id;
ALTER TABLE chat_messages RENAME COLUMN sender TO nguoi_gui;
ALTER TABLE chat_messages RENAME COLUMN body TO noi_dung;
ALTER TABLE chat_messages RENAME COLUMN created_at TO ngay_tao;
ALTER TABLE chat_messages RENAME TO tin_nhan;
ALTER TABLE notification_reads RENAME COLUMN user_id TO nguoi_dung_id;
ALTER TABLE notification_reads RENAME COLUMN notif_key TO ma_thong_bao;
ALTER TABLE notification_reads RENAME TO thong_bao_da_doc;

-- Hàm cập nhật ngày sửa: dùng tên cột mới
CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger AS $$
BEGIN NEW.ngay_cap_nhat = NOW(); RETURN NEW; END; $$ LANGUAGE plpgsql;
-- Phân quyền theo vai trò (bệnh nhân / bác sĩ): dòng có mặt = chức năng bị tắt
CREATE TABLE IF NOT EXISTS quyen_bi_tat (vai_tro VARCHAR(10) NOT NULL, quyen VARCHAR(30) NOT NULL, PRIMARY KEY (vai_tro, quyen));
COMMIT;
