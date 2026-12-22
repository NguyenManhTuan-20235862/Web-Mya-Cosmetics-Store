# Chặng 71 · Hồ sơ Thông tin cửa hàng

## Phạm vi

- Migration cộng thêm 038 tạo một hồ sơ `Mya Cosmetics` mặc định. Quốc gia VN cố định, URL đọc từ `APP_ORIGIN`. Không có API tạo/xóa hồ sơ; chỉ Admin đọc/sửa, lệnh sửa kiểm Origin.
- Lưu so phiên bản trong transaction và ghi `store_profile.updated` với giá trị trước/sau, actor và thời điểm. Lệnh không đổi sau chuẩn hóa không ghi audit hay tăng phiên bản. Backend kiểm quan hệ tỉnh/phường. UI giữ nháp khi lỗi lưu, xung đột hoặc chưa xác nhận bỏ.
- OpenAPI và client sinh đã cập nhật cho ba thao tác: đọc, PATCH hồ sơ và đọc danh mục. Chưa có thao tác logo, mẫu in, snapshot nhận diện hay đồng bộ Origin.
- Danh mục dùng chung trong module `administrative-areas`; Chặng 71 mới nối hồ sơ cửa hàng, không thay dữ liệu/địa chỉ của các module khác.

## Nguồn danh mục

Dùng mốc hiệu lực **01/07/2025** của Quyết định 19/2025/QĐ-TTg, [phụ lục I/II ở Công báo điện tử](https://congbao.chinhphu.vn/van-ban/quyet-dinh-so-19-2025-qd-ttg-45430/57438.htm), phần 919+920 và 921+922. Đây là bản có phiên bản cố định (không theo dõi cập nhật tự động). File sinh có SHA-256 của hai PDF nguồn. Công cụ kiểm đủ 34 tỉnh/thành, 3.321 đơn vị cấp xã, tổng theo từng tỉnh, mã duy nhất và quan hệ cha–con; giữ các số 0 đầu mã. Không gọi website Công báo trong runtime.

Tái tạo: tải hai bản PDF Công báo từ nguồn trên theo đúng thứ tự, cài `pypdf` trong môi trường làm việc riêng, rồi chạy `python scripts/import-administrative-areas.py <919+920.pdf> <921+922.pdf> apps/server/src/modules/administrative-areas/vn-2025-07-01.ts` và kiểm diff.

## Kiểm thử cục bộ

- `pnpm api:generate`, `pnpm lint`, `pnpm typecheck`, `pnpm build`, `git diff --check`. Build có cảnh báo kích thước bundle nhưng thành công.
- **10 integration** gồm hồ sơ trực tiếp qua Fastify/PostgreSQL và hồi quy danh sách tài khoản. Đã kiểm 401/403, Origin, đầy đủ danh mục, mã có số 0 đầu, địa chỉ sai tỉnh, nhật ký, không ghi khi không đổi, hai phiên cạnh tranh, rollback nếu audit lỗi và từ chối rollback migration khi đã có dữ liệu.
- **17 UI** gồm 3 ca hồ sơ mới và 14 ca Thiết lập Hàng hóa/Mua hàng. Kiểm bộ lọc có/không dấu, đổi tỉnh xóa phường, Staff không vào URL, popup giữ nháp qua lỗi/và xung đột và bố cục 390 px.
- **1 E2E thật** Chromium → NestJS → PostgreSQL 18 riêng: chỉnh tên, tải lại giữ giá trị mới và từ chối phiên bản cũ. Migration chạy trên cơ sở dữ liệu thử, không sửa hồ sơ thật.
- Chạy lại: `pnpm exec vitest run tests/integration/store-profile.test.ts tests/integration/user-directory.test.ts --testTimeout 30000` với `TEST_DATABASE_URL` là PostgreSQL loopback hậu tố `_test`; `pnpm test:ui store-profile.spec.ts goods-settings.spec.ts purchase-settings.spec.ts`; `pnpm test:e2e store-profile-settings.spec.ts` trên môi trường local E2E đủ fixture.

Chưa UAT, chưa deploy. Kiểm thay/xóa logo, lưu bản in cũ, chứng từ legacy và kiểm nghiệp vụ kho/tiền đầy đủ vẫn thuộc Chặng 72–73.
