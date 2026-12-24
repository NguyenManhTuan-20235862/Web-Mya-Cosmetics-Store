---
name: mya-verify
description: "Chọn và chạy kiểm tra cho Mya Store trước khi commit, push hoặc bàn giao: lint, typecheck, unit, integration, UI, e2e, build, và dựng môi trường test trên máy."
---

## Chọn kiểm tra theo thay đổi

| Thay đổi | Cần chạy |
|---|---|
| Mọi thay đổi code | `pnpm lint`, `pnpm typecheck`, `pnpm test:unit` |
| `docs/openapi.yaml` | `pnpm api:generate`, commit `generated.ts` |
| API, module, migration | File integration liên quan khi đang sửa; **trọn bộ** trước khi bàn giao |
| Màn hình | File trong `tests/ui` liên quan; trọn bộ khi sửa khung chung, token, route |
| Luồng xuyên web và API | Spec e2e liên quan |
| Cấu hình, gói, build | `pnpm build` |

Chạy vài file liên quan không phát hiện được test cũ bị ảnh hưởng ở chỗ khác, như ma trận quyền và test migration. Vì vậy cần chạy trọn bộ integration trước khi push thay đổi API hoặc migration. Nếu để CI chạy thay thì nói rõ là chưa chạy.

## Môi trường integration

- Dựng dịch vụ: `docker compose -f infra/compose.yaml up -d --wait`. PostgreSQL ở cổng 55432, kho tệp ở 59000.
- Đặt `TEST_DATABASE_URL` theo `.env.test.example`. DB phải ở 127.0.0.1 và có hậu tố `_test`.
- Cần bản build web cho test module: `pnpm --filter @mya/web run build`.
- Muốn tách khỏi dữ liệu dev thì dùng container PostgreSQL tạm trên cổng khác, xong thì tắt. Chỉ dừng container và tiến trình do mình tạo.

## Chạy nhanh mà vẫn đủ

- Integration chia hai nửa, mỗi nửa một database riêng, chạy song song với `--shard=1/2 --maxWorkers 2` và `--shard=2/2 --maxWorkers 2`.
- Unit, lint, typecheck chạy cùng lúc. Bộ `tests/ui` dùng cổng 5174 và 5176; cổng bận thì tìm hiểu ai đang dùng, không tự tắt.
- Máy ít RAM: không chạy integration, UI và e2e cùng lúc.
- e2e dùng các script `tests/fixtures/run-*-e2e.mjs`, mỗi script cần DB trống riêng. Lệnh mẫu ở `.github/workflows/ci.yml`.

## Đo tốc độ

Đổi truy vấn danh sách, tìm kiếm hoặc báo cáo thì đo trước và sau trên cùng dữ liệu giả khoảng 30.000 chứng từ. Đối chiếu thêm kết quả cũ và mới với nhiều bộ lọc và mức quyền. Script đo là file tạm, xóa sau khi dùng.

## Báo kết quả

Ghi lệnh, số test đạt/hỏng/bỏ qua, phần chưa chạy và lý do. Test hỏng do thiếu môi trường phải nói rõ, không tính là đạt.
