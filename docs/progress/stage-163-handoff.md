# Chặng 163 — Handoff API nghiệp vụ bán hàng

Base Store: `082264a` (PR 77 chặng 160 đã merge). Origin 160 cũng đã merge; không sửa Origin đợt này. Phạm vi API, quyền, dữ liệu và test; giao diện mới ở nhánh khác. Module sales vẫn theo allowlist 160. Không deploy hoặc dùng dữ liệu khách thật.

| Việc | Kết quả trong phạm vi API | Bằng chứng |
|---|---|---|
| 163.1 | Shared columns/stars riêng theo user cho sáu directory; tối thiểu một cột, default/reset, scope và quyền nhạy cảm; xuất CSV/XLSX tập lọc/tập chọn; tổng toàn tập | sales-list-preferences.test.ts, booking-directory-163.test.ts, stage-163-sales-directories.test.ts, stage-163-delivery-directory.test.ts, stage-163-cash-customers.test.ts |
| 163.2 | Booking, invoice/return POS + delivery, shipment, cashbook, customers: lọc thực, người tạo/người bán lịch sử, tiền/nợ chính xác, không dựa địa chỉ hồ sơ hiện tại; Staff scope và revoke | Các suite trên; invoice sourceKind rõ ràng. UI cũ vẫn yêu cầu POS để không mở action không hỗ trợ. Nợ chưa xác minh không là 0. KPI Sổ quỹ độc lập bộ lọc mới. |
| 163.3 | Metadata CAS, audit before/after, source lock, hạn chế sau pickup, copy DRAFT seed chỉ đọc, kiểm cap lượng trả; không thay tiền/kho/nợ | sales-document-metadata.test.ts: 3 ca HTTP/Postgres, các snapshot không đổi cùng seller hồi quy. Copy không ghi nháp tự động, chỉ cho editor gửi lệnh tạo sau quyết định của người dùng. |
| 163.4 | POS category cây/multi attr OR-AND, phân trang, ảnh, tồn và open demand theo base unit (null nếu thiếu quyền); note dòng immutable, in A4/K80; đóng trước trả tiền không ghi | pos-163.test.ts: 3 ca thực; booking-deposit-version.spec.ts Chromium; stage-163-delivery-directory.test.ts note delivery + print. |
| 163.5 | Hoãn | Ảnh khách, doanh số kỳ hồ sơ, import khách, quick add; CASH-024/025 và thao tác ẩn DEC-PND-007 theo plan. |
| 163.6 | Đối chiếu đủ 88 dòng | stage-152-sales-acceptance-matrix.md: 42 Đạt API, 28 Chờ màn mới, 18 Hoãn/phần ngoài phạm vi. Không coi UI hay owner acceptance đã qua. |

Migration mới 104–109: preferences, snapshot khu vực/bảng giá giao (không suy diễn legacy), metadata, line notes/print capture, grant mặc định từ chối export, indexes. Không chỉnh migration lịch sử. OpenAPI và generated client đồng bộ.

Kiểm thử local trên PostgreSQL 18 cô lập, schema/DB synthetic: sáu suite 163 mới **20/20**, 12 suite integration gồm invoice/return mới và hồi quy tiền/nợ/kho, cashbook, prints, module flags **99/99**; các lượt này trên nhánh hợp nhất trước chỉnh nhỏ cuối giá lịch sử/validate mã khu vực. Lượt kiểm lại invoice/returns được ghi riêng. Build production thành công, preview guard hoạt động. Customer filtered debt chỉ tắt JIT trong transaction read/export: EXPLAIN mẫu cùng fixture JIT ON execution 1492.774 ms (1395.035 ms compilation) vs OFF 6.450 ms, planning riêng 94.959/55.739 ms; không suy rộng thành SLO/dữ liệu quy mô 10k.

Ngoài phạm vi: UI mới, hidden DEC-PND-007, các mục 163.5, data thật, production, 159/161/162/164. Tiêu chí giao dự kiến như bộ lọc riêng, mapping trạng thái giao của phiếu trả, kiện hàng và danh bạ đối tượng thu chi riêng không thuộc plan 163 hoặc còn Pending, được ghi rõ ở ma trận, không giả hoàn tất. User review/fix/merge; không tự merge.

## Kết quả cuối nhánh

Sau sửa vòng phụ thuộc module (đưa financial proof và metadata store xuống module nền) và nhãn audit, lượt cuối "43 files / 184 tests" đạt toàn bộ, gồm unit và 10 suite integration (bảy suite mới + hồi quy invoice/delivery/seller). 10/10 Chromium UI mock hồi quy đạt; lượt đầu fail mock sellers sai dạng, sửa fixture về mảng đúng contract. Lint, typecheck 3 workspace và build production đạt sau sửa cuối. Cảnh báo Vite chunk lớn vẫn có (không phải lỗi build). Không có chứng nhận nghiệm thu hay chạy production.
