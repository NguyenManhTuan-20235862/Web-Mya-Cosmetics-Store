# Bàn giao chặng 174 — ORD-RET-002

Nhánh: feature/stage-174-exchange-quick-return, base 51a3189 (PR 105 đã merge). Không tự nghiệm thu, không merge/deploy, không dữ liệu thật hay thiết bị in/quét thật.

## Quyết định và phạm vi

- ADR 0024 / DEC-174-001: hai chứng từ đổi hàng một transaction; cấn nợ nguồn trước, phần bù không tạo tiền, chỉ thu phần thiếu hoặc hoàn phần dư thực tế, Staff chờ Admin.
- DEC-174-002: Trả nhanh Admin không hóa đơn; giá hoàn/lý do bắt buộc; cost hiện tại; không tự cấn nợ; không kèm hàng đổi.
- DEC-174-003 (chủ dự án xác nhận riêng): hóa đơn sinh từ đổi có thể trả/đổi tiếp, nguồn tiền thật truyền theo phân bổ không tạo phiếu thu giả và không hoàn trùng; hàng hỏng vẫn tài chính có lý do, không tăng tồn bán và không đảo giá vốn gốc.
- Migration 123–125; 126 chưa dùng. Migration rollback từ chối khi có lịch sử đã ghi. Giữ API quyền/Pending khác, không sửa migration cũ.

## Bằng chứng kiểm thử và giới hạn

- `tests/integration/stage-174-exchange.test.ts` gồm bốn ca tiền bắt buộc (hóa đơn 500k, trả 300k): 350k đã thu/nợ 150k/đổi 200k → cấn 150k, bù 150k, 1 PT 50k; đã thu 500k/đổi 200k → bù 200k, 1 PC 100k; đổi 300k → bù 300k, 0 thu/chi; chưa thu/đổi 200k → giảm nợ 300k còn 200k, PT 200k.
- Cùng file: concurrent request khác khóa cùng nguồn chỉ một thành công; không đủ tồn rollback cả hai chứng từ; retry cùng requestId trả cặp cũ, sai nội dung 409; chuỗi đổi–đổi–trả tiếp có truy vết nguồn thu thật. Hàng trả hỏng không nhập kho và cost reversal = 0. Quỹ mẫu và công nợ không giả số.
- Cùng file: Staff đúng phạm vi; Staff thiếu quyền/ngoài phạm vi bị từ chối; dư tiền chờ Admin, hoàn đủ một PC; khách trả thêm một PT đúng số, không tạo nợ mới; nguồn giao trước COD bị từ chối, sau COD được đổi; nhiều phiếu thu gốc vẫn một PC với nhiều phân bổ thực thu; Trả nhanh Admin kiểm giá/lý do; kiểm lịch sử DB bất biến và rollback từ chối dữ liệu.
- Đối chiếu mẫu gộp bốn ca + chuỗi + Trả nhanh: doanh thu ngày bán 1.880.000 ở Bán hàng, Lợi nhuận, Cuối ngày Bán hàng/Hàng hóa và Hàng hóa Bán hàng; quỹ/Tổng quan thực thu ròng 1.680.000; nợ khách 200.000; giá vốn ròng 19.000; `reconcileCashbook` không lỗi. Các số này thuộc fixture trước các ca bổ sung, không phải số cửa hàng.
- Snapshot A4/K80 hai chứng từ đổi có mã nguồn/mã hóa đơn mới, phần bù tách riêng; Trả nhanh có bản in từ chứng từ, không in máy thật.
- `tests/ui/stage-174-exchange.spec.ts`: Staff ở 390/768/1440, quote tiền, chờ Admin, retry giữ request; Admin Trả nhanh thiếu giá bị chặn; F7 giữ nguồn/SL nháp.
- `tests/e2e/stage-174-exchange.spec.ts`: Chromium/API/PG fixture thật, F7 lập đổi hàng, quỹ chỉ tăng 50k, lập Trả nhanh chi 40k, link hai chứng từ và bản in.
- Các test 172 gate cũ cập nhật đúng quyết định mới: request đổi theo payload cũ vẫn 422 và không đổi dữ liệu; báo cáo không suy diễn đổi từ các chứng từ độc lập.
- PG đầy đủ: 541 đạt/2 skip có điều kiện, 110 suite đạt/1 skip, exit 0 (458,69 giây). `stage-174-exchange.test.ts` 14/14, gồm `174.6 prints actual A4/K80 exchange pair and quick return with separated credit and real cash`: render sáu PDF thật, xác nhận mã liên kết và nhãn phần bù. `stage-163-sales-directories.test.ts` >1.000 hóa đơn, customer-debt và hai ca rollback migration đều pass; nhóm chính xác 26/26 trước khi bổ sung PDF.
- `api:generate`, lint, typecheck 3 workspace, build, unit 175/175 (40 suite) exit 0; cảnh báo kích thước chunk hiện hữu vẫn còn. Bản cuối bổ sung test in và tài liệu, không sửa nghiệp vụ sau bc8b362.
- Sales/Return Chromium + API + PG: 11/11 (37,8 giây), gồm `174: F7 actual exchange, explicit partial collection, quick return and exact cash vouchers`. Ca UI thực ghi cấn 150k, bù 150k, PT 50k; Trả nhanh một PC 40k; hai chứng từ có snapshot A4/K80.
- Delivery Chromium/API/PG: 3/3 (22,2 giây), gồm Staff nhận trả/Admin hoàn tiền và AC-DEL-36. Full UI 538/538 (13,6 phút), JSON `expected=538, skipped=0, unexpected=0, flaky=0`, exit 0, 2 worker; năm test stage174 đều pass (F7 Staff 390/768/1440, Admin Trả nhanh, F7 giữ nguồn/SL/lý do).
- Kết luận kỹ thuật đề nghị nghiệm thu ORD-RET-002, SYS-AC-09, AC-SRET-51/52/53 theo scope và quyết định mới; chưa tự nghiệm thu khách, chưa cập nhật tổng Schedule/ma trận lịch sử, không merge/deploy. Giữ PR riêng để chủ dự án review. Các cảnh báo console do fixture mock lỗi/unavailable API trong test hồi quy vẫn hiển thị các trạng thái lỗi có chủ đích; không có test fail/flaky.

## Phần chờ việc 175 và nghiệm thu

Báo cáo hiện có đã đọc sự kiện trả/đổi/Trả nhanh, không tính phần bù như tiền mặt. Báo cáo mới chặng 173 và các mode 175 cần đối chiếu lại trên main đã hợp nhất, đặc biệt nhóm khách lẻ/nhân viên chưa ghi nhận và giá vốn hàng hỏng. Không tự đóng toàn bộ mã Schedule hoặc user acceptance. Đo hiệu năng tháng dữ liệu lớn thuộc 175.6. Không có deploy, máy in/thật hay UAT khách.

## Sửa sau review — 28/12/2026

- Đã gộp `main` có chặng 173. Trả nhanh vào nhóm Khách lẻ và người bán "Chưa xác định"; phần bù đổi hàng không tính là tiền thu. Có test đối chiếu 11 báo cáo doanh thu.
- Staff đổi sang hàng dưới giá vốn được như khi bán tại quầy. Bỏ câu chặn vì chưa có quyết định và làm lộ giá vốn.
- Danh sách và file xuất Trả hàng tắt JIT: 20.000 phiếu trả mẫu từ khoảng 6–11 giây còn khoảng 0,4 giây trên máy.
- File xuất ghi nguồn "Trả nhanh" như trên màn hình.
