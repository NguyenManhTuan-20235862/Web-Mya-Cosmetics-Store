# 155.2 — Mẫu in mặc định

ADR 0012: 9 nhóm chứng từ, Hóa đơn và Trả hàng bán có A4/K80, nhóm còn lại chỉ A4. Trang Admin `/settings/print`, tìm từ sidebar Thiết lập, chỉ xem mẫu cố định; không tạo/sửa/xóa/đổi mặc định. Hóa đơn giao/trả giao dùng cùng quy cách với loại bán/tra tại quầy.

API GET `/api/v1/settings/print-templates` và PDF thử dùng đúng renderer của chứng từ thực với dữ liệu cố định minh họa, không query dữ liệu khách, kho hay ngân hàng, không có QR giao dịch, có watermark “Bản in thử — Không phải chứng từ”, kích thước giấy đúng, mở PDF để in qua trình duyệt. Không lưu PDF thử thành `print_documents`, không ghi tiền/tồn/chứng từ. Admin-only, giới hạn render đồng thời; không bật công tắc production.

Kiểm cục bộ: `print-templates.test.ts` 1/1 và module boundaries 1/1; `print-settings.spec.ts` 1/1 Chromium Admin/Staff mobile, phạm vi khổ giấy và không có ghi; codegen/typecheck/lint đạt. `print-snapshots.test.ts` thêm ca HTTP 401/403, 9 mẫu, PDF A4/K80 thật, đếm giao dịch trước/sau; đã chạy đạt chung với migration 097 ở 155 hợp nhất (6 suite integration 23/23). Máy in thật và mọi thao tác editor của đặc tả cũ Hoãn theo ADR 0012, chưa nghiệm thu owner.