---
paths:
  - "docs/openapi.yaml"
  - "apps/server/src/bootstrap/controllers/**/*.ts"
  - "packages/api-client/**/*"
---

# Hợp đồng API

- `docs/openapi.yaml` là hợp đồng duy nhất. Đổi route, tham số, quyền, mã lỗi hoặc trường trả về thì sửa hợp đồng trong cùng commit.
- Chạy `pnpm api:generate` rồi commit `generated.ts`; CI so khớp file này. Sau đó `pnpm typecheck` để tìm nơi gọi bị ảnh hưởng.
- Tiền là chuỗi. Trường có thể chưa biết ghi `nullable` kèm mô tả khi nào là `null`. Trường chỉ Admin thấy ghi trong mô tả và không đưa vào `required`.
- Tham số mới nên tùy chọn để web bản cũ vẫn chạy. Thêm giá trị mới vào danh sách trả về thì kiểm mọi màn đang đọc.
- API cho Origin (`/api/v1/integration/origin`) có bên thứ hai sử dụng: chỉ thêm, không đổi nghĩa trường cũ.
