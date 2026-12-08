---
paths:
  - "apps/server/src/**/*"
  - "infra/**/*"
  - "docs/runbooks/**/*"
---

# Quan sát và vận hành backend

- Log luồng quan trọng bằng mã tác vụ, request ID hoặc mã chứng từ đủ để truy vết. Giữ bí mật, PII, cookie, header xác thực và URL ký ngoài log.
- Audit ghi người thao tác và thay đổi nghiệp vụ. Worker ghi job thất bại và trạng thái cần xử lý. Đối chiếu readiness, retry và runbook khi đổi luồng vận hành.
- Trước verdict production, kiểm chứng restore/rollback và tín hiệu cảnh báo cho luồng mới theo phạm vi triển khai.
