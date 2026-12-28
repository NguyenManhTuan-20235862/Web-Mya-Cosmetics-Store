# ADR 0026 · Chặng 177: Nhập Excel, Khách hàng, Sổ quỹ

**Quyết định:** theo kế hoạch 176–178 đã giao, bổ sung được chủ dự án xác nhận 28/12/2026. Dữ liệu mẫu, không deploy.

- **DEC-177-001:** Mở nhập Excel khách hàng/NCC, chỉ Admin; mẫu .xlsx tối đa 1.000 dòng, xem trước và xác nhận, revalidate nguyên tử trong transaction, có bất kỳ lỗi nào không ghi dòng nào; báo số dòng/cột, mã/điện thoại trùng không ghi đè. Cột công nợ NCC chỉ bỏ qua, không điều chỉnh số dư; không nhập dữ liệu thật. Thay phần Import NCC DEC-PND-007 và nhập khách DEC-171-001 (CUS-AC043/044), giữ các phần khác.
- **DEC-177-002:** Ảnh hồ sơ khách thêm/thay/xóa, dùng kiểm dung lượng, định dạng và giải mã thật như ảnh hiện hành, quyền xem khách và dữ liệu nhạy cảm, không lộ file (private/no-store). Doanh số theo kỳ tại hồ sơ dùng cùng nguồn sale/return của báo cáo Khách hàng (Vietnam time, signed, chưa lập hóa đơn không tính), không mở quyền tài chính Staff.
- **DEC-177-003:** Danh bạ người nộp/nhận ngoài khách, NCC, nhân viên, chỉ Admin sổ quỹ; thêm/chọn/đổi tên không sinh chứng từ; tên phiếu đã ghi giữ nguyên snapshot; loại quỹ và bút toán không đổi.
- **DEC-177-004:** Mỗi phiếu có cờ hạch toán Có/Không theo loại thu/chi đã chốt (SCR-CASH-001, migration 091). Phiếu tự sinh bán/nhập/trả/nợ, chuyển quỹ, đảo và vốn vào/ra luôn Không; phiếu tay lịch sử thiếu loại mặc định Không. Admin được chọn khi lập và đổi hạch toán trên phiếu tay đã ghi sổ qua metadata riêng, lưu audit trước/sau; không sửa bút toán, số tiền, số dư quỹ, kho/nợ. Danh sách, lọc và file xuất cùng cờ, không làm báo cáo tài chính.
- **DEC-177-005:** Đối chiếu từng tiêu chí bốn báo cáo 173, nội dung 174/175 trên ma trận với tên test thật hoặc quyết định hoãn; còn thiếu bằng chứng ghi Chưa đạt. Không tự nghiệm thu tám mã Schedule.

Các quyết định trước giữ nếu không bị thay rõ. Mỗi phần test PG thật, UI và kiểm quyền; không deploy.
