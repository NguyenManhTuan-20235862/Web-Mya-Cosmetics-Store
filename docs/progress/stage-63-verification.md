# Chặng 63 · Kiểm phân quyền và thu hồi quyền

**Đã kiểm cục bộ bằng dữ liệu thử: 40 unit, 16 integration, 18 UI và 1 E2E với API/DB thật. Chờ review và nghiệm thu; chưa deploy.**

- PostgreSQL tách biệt, NestJS API thật: Staff mới bị chặn; Admin cấp `product.view` rồi thu hồi ngay trên cùng cookie; giữ riêng quyền giá vốn. Từ chối nguồn ngoài, Staff tự cấp, sửa Admin, quyền ngoài danh mục, quyền trùng/thiếu điều kiện, và ghi đè phiên bản khác. Nhật ký chỉ ghi chênh lệch một lần khi thực sự thay đổi.
- Phiếu nhập: xem được phiếu do mình tạo hoặc được giao; ID không thuộc phạm vi bị trả 404. Quyền xem của người khác không cho hoàn thành nếu thiếu quyền thao tác theo phạm vi. Thu hồi về phạm vi của mình có hiệu lực ở yêu cầu tiếp theo.
- Chromium + API thật + PostgreSQL thử: Admin lưu qua màn Phân quyền; Staff thấy hàng sau khi cấp, mất quyền ở API ngay khi thu hồi và màn tự bỏ dữ liệu cũ khi phiên làm mới, không đăng xuất. Admin vẫn xem được hàng. Không cần Keycloak thật để kiểm vòng đời quyền Store.
- Kiểm hồi quy Staff lifecycle, RBAC, danh sách người dùng và luồng Quản lý người dùng. Không thay đổi Chặng 61, quyền Settings, cờ phát hành hoặc dữ liệu thật. Phần Báo cáo của X10 không thuộc phạm vi.

## Chạy lại

- `pnpm lint`, `pnpm typecheck`, `pnpm build`, `pnpm test:unit`.
- Với `TEST_DATABASE_URL` trỏ PostgreSQL thử ở `127.0.0.1`, tên DB có hậu tố `_test`: `pnpm test:integration staff-permissions-http staff-accounts rbac user-directory`.
- `pnpm test:ui 'staff-permission-matrix|user-lifecycle|permissions.spec|goods-settings'`.
- Chromium thật: tạo mới và chạy migration cho DB trống `mya_permissions_test` trên loopback; chạy API và web khi `DATABASE_URL` và `MYA_PERMISSION_E2E_DB` trỏ cùng DB thử, web tại `http://localhost:5173`. Chạy `pnpm test:e2e staff-permissions.spec.ts`. Ca này không dùng DB của dự án đang chạy hoặc realm Keycloak thật.
