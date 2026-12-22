# Chặng 63 · Kiểm phân quyền và thu hồi quyền

**Đã hoàn thành kiểm thử kỹ thuật chặng 62–63 ngày 18/12/2026.** [PR #10](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/pull/10) đã merge vào `main` tại `cd26f95`. Chủ shop đã nghiệm thu FE-27 ngày 22/12/2026 tại [chặng 141](../stages-123-143/stage-141-schedule-checklist.md), gồm cấp và thu hồi quyền trong phiên Staff đang mở. Chưa deploy.

- [CI trên 7521490](https://github.com/NguyenManhTuan-20235862/Web-Mya-Cosmetics-Store/actions/runs/50207279229) đạt lint, kiểm tra kiểu, build, unit, tích hợp, 139 UI và hai bản dựng Docker. E2E chung đạt 17, bỏ qua 16. Ca cấp và thu hồi quyền chạy riêng đạt 1/1 trên DB trống. CI báo lỗi nếu bước này thiếu cấu hình.
- Trên máy, 40/40 unit, 214/214 tích hợp chạy tuần tự với PostgreSQL dùng ICU, 4/4 UI phân quyền và 1/1 E2E thật đã đạt. Khi chạy song song có một lần lỗi dựng schema Kiểm kho.
- Khi kiểm tra phiên trả 503, màn hình khóa cả hộp thoại, Escape không mở khóa. Thử lại thành công giữ lựa chọn chưa lưu. Nếu trả 401, form bị gỡ và không gửi lệnh lưu. Xem `tests/ui/staff-permission-matrix.spec.ts`.

- PostgreSQL tách biệt, NestJS API thật: Staff mới bị chặn; Admin cấp `product.view` rồi thu hồi ngay trên cùng cookie; giữ riêng quyền giá vốn. Từ chối nguồn ngoài, Staff tự cấp, sửa Admin, quyền ngoài danh mục, quyền trùng/thiếu điều kiện, và ghi đè phiên bản khác. Nhật ký chỉ ghi chênh lệch một lần khi thực sự thay đổi.
- Phiếu nhập: xem được phiếu do mình tạo hoặc được giao; ID không thuộc phạm vi bị trả 404. Quyền xem của người khác không cho hoàn thành nếu thiếu quyền thao tác theo phạm vi. Thu hồi về phạm vi của mình có hiệu lực ở yêu cầu tiếp theo.
- Chromium + API thật + PostgreSQL thử: Admin lưu qua màn Phân quyền; Staff thấy hàng sau khi cấp, mất quyền ở API ngay khi thu hồi và màn tự bỏ dữ liệu cũ khi phiên làm mới, không đăng xuất. Admin vẫn xem được hàng. Không cần Keycloak thật để kiểm vòng đời quyền Store.
- Kiểm hồi quy Staff lifecycle, RBAC, danh sách người dùng và luồng Quản lý người dùng. Không thay đổi Chặng 61, quyền Settings, cờ phát hành hoặc dữ liệu thật. Phần Báo cáo của X10 không thuộc phạm vi.

## Chạy lại

- `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:unit`.
- Với `TEST_DATABASE_URL` trỏ PostgreSQL thử ở `127.0.0.1`, tên DB có hậu tố `_test`: `pnpm test:integration staff-permissions-http staff-accounts rbac user-directory`.
- `pnpm test:ui 'staff-permission-matrix|user-lifecycle|permissions.spec|goods-settings'`.
- Chromium thật: tạo mới và chạy migration cho DB trống `mya_permissions_test` trên loopback; chạy API và web khi `DATABASE_URL` và `MYA_PERMISSION_E2E_DB` trỏ cùng DB thử, web tại `http://localhost:5173`. Chạy `pnpm test:e2e staff-permissions.spec.ts`. Ca này không dùng DB của dự án đang chạy hoặc realm Keycloak thật.
