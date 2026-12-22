# Chặng 77: Rà soát giai đoạn 3

Mốc đọc mã: main `7635d5e` (PR #14). Mốc Schedule: trang **Chi tiết**, dòng 95 DOC-02, 96 PM-15, 98 REV-02; dòng 97 là DB-09, không thuộc đóng cụm này. CI/merge không thay thế nghiệm thu theo từng tiêu chí.

| Phạm vi | Bằng chứng kỹ thuật và tiến độ | Phần chưa đóng |
|---|---|---|
| Hàng hóa | Route danh mục thật; hàng/đơn vị/quyền có suite chuyên biệt; dùng [checklist](../stages-01-34/hang-hoa-acceptance-readiness.md) làm nguồn từng HH. | TEST-02 chưa đóng; giữ 10 mục HH còn được Schedule liệt kê. Trạng thái bản thử, chạy thật và website không gộp. |
| Nhà cung cấp · BE-07/FE-05 | List, tìm/lọc, modal CRUD trong phạm vi hỗ trợ, nhóm, liên kết nhận/trả và xuất; suite supplier-directory, supplier-receiving, supplier-export. Không còn là Chưa bắt đầu. | **Major/chưa đủ phạm vi:** tiêu chí Schedule yêu cầu sổ công nợ. `Suppliers.tsx:94` vẫn báo chưa nối sổ; bút toán nhập/trả không chứng minh số dư hoặc số đầu kỳ. Giữ Đang làm, không bật tổng nợ giả. |
| Nhập hàng · BE-08/FE-06/DB-08 | API + UI thật cho nháp, giá vốn, trả tiền mặt và chống ghi trùng; test receipt-workspace-post và receipt-directory-export. | Giữ Đang làm: nhập XLSX, chuyển khoản, đối soát dữ liệu/nợ cũ. |
| Trả hàng nhập · BE-09/FE-07 | Gắn phiếu gốc, ghi giảm tồn/nợ, in/xuất, xem trước mẫu XLSX; test purchase-return-post và purchase-return-workspace. | Chưa thực hiện hoàn tiền NCC tự động; rà AC/TC và giới hạn giá trị nguồn. |
| Kiểm kho · DB-07/BE-10/FE-08 | Preview/đếm lại/cân bằng, khóa phiên bản, xuất; stocktake-finalization, stocktake-files. | Giữ Đang làm với phiếu tự động từ Hàng hóa, xác minh cơ chế cấm hủy phiếu đã cân bằng, X10 Báo cáo. |
| Giá · BE-12/FE-09 | PR #11 đã merge; chỉnh giá bảng phụ riêng và giữ giá chung. | Công thức, thêm hàng loạt, gỡ thành viên; chưa xác nhận giá thật trên Origin. |
| Thiết lập | PR #12 `94964cb`, #13 `30efd5a`, #14 `7635d5e` đều đã merge và xanh CI ở PR head. Schedule ghi nghiệm thu từng phần FE-28/29/30, không suy ra nghiệm thu toàn cụm. | BE-31 Hoãn (không bật chi phí nhập); BE-33 còn BIGINT/typmod; TEST-10/API-03 còn ngoài phạm vi. K80/chứng từ bán không được đánh dấu đã chạy. |

## Cổng Chặng 78–79

- REV-02 cần không còn Blocker. Rà điểm vào, quyền, giao dịch, in và xuất theo ma trận; còn thiếu bằng chứng thì ghi chưa kiểm, không gọi đạt. PR #14 có bản sửa B01 số tiền Excel rất lớn ngay trước merge; không sửa lại khi đã có test.
- Chạy một ca xuyên nhận diện và tiền: hai phiếu chốt trước/sau đổi logo, đơn giá có phần lẻ, PDF giữ đúng tên/ảnh lúc chốt; dữ liệu tài chính không đổi khi in lại.
- PM-15 đối chiếu AC/TC theo module, ghi task còn mở cùng lý do. Nghiệm thu kỹ thuật không đồng nghĩa chủ shop nghiệm thu hoặc đã deploy.
- Các ghi chú nghiệm thu trước được chép nguyên bản sang worktree riêng; nguyên bản trên main không bị sửa. DOC-02 bổ sung mốc kiến trúc đang chạy, không xóa phần lịch sử.
