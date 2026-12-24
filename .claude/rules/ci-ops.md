---
paths:
  - ".github/**/*"
  - "package.json"
  - "pnpm-workspace.yaml"
  - "pnpm-lock.yaml"
  - "infra/**/*"
  - "docs/runbooks/**/*"
---

# CI và vận hành

- CI có 5 job chạy song song: `code`, `ui`, `integration`, `e2e`, `images`; `verify` tổng hợp. Không bỏ bước kiểm, không nới ngưỡng để CI xanh.
- Bỏ qua cảnh báo thư viện phải ghi đúng mã cảnh báo, lý do và điều kiện gỡ.
- Thêm hoặc nâng gói: nêu lý do, xem lockfile, ghim phiên bản. Nâng Playwright thì đổi cùng lúc image worker.
- Log CI có thể công khai: không in biến môi trường, token hay dữ liệu.
- Không trộn hai bộ hạ tầng: `infra/compose.yaml` cho dev và CI; `infra/trial` cho khách dùng thử bằng dữ liệu mẫu; `infra/staging` chưa có máy chủ, chưa triển khai.
- Trước khi phát hành thật phải kiểm khôi phục từ bản sao lưu, quay lui phiên bản và cảnh báo. Các bước ở [runbook](../../docs/runbooks/local-and-release.md). Có migration hoặc biến môi trường mới thì cập nhật runbook và `.env.example`.
