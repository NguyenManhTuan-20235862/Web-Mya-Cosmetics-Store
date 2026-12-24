---
name: mya-openapi
description: "Đổi hoặc rà soát hợp đồng REST của Mya Store trong docs/openapi.yaml, sinh lại client TypeScript, kiểm Swagger."
---

1. Đối chiếu hợp đồng với code: đường dẫn và mã trả về ở `apps/server/src/bootstrap/controllers/`, kiểu đầu vào (Zod) và dữ liệu trả về ở `apps/server/src/modules/`, nơi gọi ở `apps/web/src/features`.
2. Sửa `docs/openapi.yaml`. File viết theo kiểu JSON và rất lớn: tìm theo đường dẫn hoặc tên schema rồi sửa đúng chỗ, không định dạng lại cả file.
3. Ghi đủ: quyền cần có, Origin cho lệnh ghi, các mã lỗi, trường bắt buộc, trường có thể `null` và lý do, tiền dạng chuỗi, tệp nhị phân.
4. Chạy lần lượt `pnpm api:generate`, xem diff `generated.ts`, `pnpm typecheck`.
5. Endpoint mới: thêm vào test ma trận quyền `tests/integration/stage-145-security.test.ts` và cập nhật bảng quyền trong `docs/swagger.md`.
6. Không đưa endpoint chưa có code vào hợp đồng. Xem thử bằng Swagger cục bộ theo `docs/swagger.md`; giữ Try it out tắt.
