# Chặng 98 · Nghiệm thu Sổ quỹ trên môi trường thử

**Chủ shop đã nghiệm thu chặng 93–98 ngày 20/12/2026.** Phạm vi gồm thiết kế ARC-05 và luồng Sổ quỹ cho Admin trên dữ liệu thử. Chưa triển khai lên dữ liệu cửa hàng.

- [x] [93 · Thiết kế](stage-93-cashbook-architecture.md), [API và kiểm thử](stage-93-cashbook-api-and-acceptance.md), [94–95 · Thiết lập và danh sách](stage-95-cashbook-directory.md). [PR #21](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/21) đã merge tại `54f28af` sau khi [CI đạt](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50593686783). Migration 049 bổ sung tài khoản quỹ.
- [x] [96–97 · Thu chi, chuyển quỹ và cọc](stage-97-cashbook-workflow.md), 98 · Đối soát và hồi quy. [PR #22](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/22) đã merge tại `cc188f1` sau khi [CI đạt](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50606358276). Migration 050–051 bổ sung giao dịch và phân bổ cọc.
- [x] [PR #23](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/23) đã merge tại `fb135ee` sau khi [CI đạt](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50606537015). Migration 052 kiểm tra mã và tên khách trên hóa đơn có hồ sơ. Mọi phiếu cần phiên bản khi lập hóa đơn, kể cả khách lẻ.
- [x] Bản ghép đạt 62/62 ca đơn vị, 247/247 ca tích hợp gồm PDF phiếu nhập có thanh toán và 4/4 ca Chromium trọng tâm. Kiểm tra sửa phiếu, tải lại sau xung đột, gửi lại an toàn và chặn thu khi thông tin cọc khác phiên bản. Phiếu 30.000 ₫ đã cọc 5.000 ₫ chỉ thu thêm 25.000 ₫.

## Điểm đã kiểm tra

- [x] 43 ca PostgreSQL/API trong 8 suite: migration 049–051 bảo toàn mẫu lịch sử POS/Phiếu nhập, cho rollback khi chưa dùng và chặn rollback khi đã phát sinh; quyền, Origin, gate production; quỹ có phiên bản và tài khoản giữ số 0 đầu.
- [x] Thu/chi dùng request ID, chuyển quỹ hai vế, đảo phiếu gốc thay vì sửa số tiền. Cố ý làm vế thu lỗi: không còn vế chi hay header, cùng request ID vẫn chạy lại được. Hai lệnh chi/chuyển cạnh tranh không cùng tiêu một số dư.
- [x] Cọc 100.000₫ rồi lập hóa đơn 350.000₫ chỉ ghi 250.000₫ tiền mới. Cấn không thêm phiếu tiền, không ghi trùng khi gửi lại. Hoàn cọc cạnh tranh với lập hóa đơn, thao tác thất bại không đụng tồn; thử lỗi sau xuất kho làm rollback cả hóa đơn, tiền, tồn và phân bổ. Hủy phiếu có cọc phải qua thao tác riêng.
- [x] Đối soát đọc nội bộ: hai vế chuyển/đảo, tiền cọc và số thực thu hóa đơn, quỹ ngừng còn dư, cọc giữ lại. Fixture có cặp thiếu được báo lệch mà không tự sửa số.
- [x] 4 ca Chromium trên API thật và DB thử (3 hồi quy Phiếu đặt + luồng thiết lập/quỹ/thu/lọc/đối soát Sổ quỹ). 62 unit tests, ESLint trên tệp thay đổi, typecheck, build và sinh client OpenAPI đạt. Chromium Sổ quỹ bắt buộc phiên fixture, không phải bằng chứng production.

## Chưa bật hoặc chưa nghiệm thu

- [ ] Quyền Staff theo nghiệp vụ Sổ quỹ, tài khoản ngân hàng ngoài danh mục thử, in/xuất, loại thu chi và nhập số dư đầu kỳ thật.
- [ ] Lập hóa đơn thanh toán hỗn hợp, trả thiếu/thu nợ, COD và đơn Origin, cọc chuyển khoản và đối soát ngân hàng. Sổ quỹ thử chỉ Admin; cọc thử chỉ tiền mặt, cùng quỹ, bán tại quầy toàn bộ phiếu.
- [ ] Đối soát dữ liệu cửa hàng, chốt số dư đầu kỳ và triển khai. Kiểm tra trước các hóa đơn có hồ sơ khách thiếu mã hoặc tên trước khi áp dụng 052.

Schedule ghi nhận ARC-05 đã nghiệm thu. DB-11, BE-36, FE-33, BE-18, FE-16, BE-14, FE-12, BE-15 và API-04 tiếp tục theo dõi phần còn lại.
