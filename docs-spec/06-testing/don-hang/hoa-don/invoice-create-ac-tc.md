# Acceptance Criteria / Test Cases — Draft

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Các mục sau là thiết kế kiểm thử, chưa chạy. Partial/Blocked không phải đạt nghiệm thu.

| ID | AC | TC dự kiến | Phạm vi |
|---|---|---|---|
| AC-INV2-01 / TC-INV2-01 | Ba chế độ, Bán giao hàng có bố cục đã chốt | Mở màn, kiểm 3 chế độ và vùng; Bán thường theo AC19+, Bán nhanh theo AC33+ | Scope |
| AC-INV2-02 / TC-INV2-02 | Tab hóa đơn và điều khiển x | Kiểm nhãn và điều khiển; đóng khi có dữ liệu theo D105 | Partial |
| AC-INV2-03 / TC-INV2-03 | Menu lối tắt không mở nghiệp vụ ngoài phạm vi | Kiểm Đặt hàng/Sửa chữa không được bật khi chưa chốt | Scope |
| AC-INV2-04 / TC-INV2-04 | F3 vào tìm hàng | Kiểm focus và kết quả tên/mã/ảnh/tồn/KH đặt | UI |
| AC-INV2-05 / TC-INV2-05 | Giá xanh theo bảng giá; thêm hàng theo D49–50 | Kiểm giá và giỏ Bán thường, không post tồn; form thêm hàng Pending | Partial |
| AC-INV2-06 / TC-INV2-06 | Người bán lấy danh mục | Kiểm hiển thị nhiều lựa chọn không hardcode danh sách ảnh | UI |
| AC-INV2-07 / TC-INV2-07 | Kênh bán giữ ở create | Kiểm create có trường nhưng list không có cột/lọc/edit kênh | UI |
| AC-INV2-08 / TC-INV2-08 | Tìm khách F4 và nút + | Kiểm ô tìm, tên/mã, mở modal | UI |
| AC-INV2-09 / TC-INV2-09 | Hai tab modal khách | Kiểm đủ trường và tên được đánh dấu bắt buộc | UI |
| AC-INV2-10 / TC-INV2-10 | Tra cứu MST không mặc định tích hợp | Kiểm không gọi ngoài nếu chưa có hợp đồng | Blocked |
| AC-INV2-11 / TC-INV2-11 | Thông tin giao nhận | Kiểm các trường, cảnh báo thiếu địa chỉ lấy | Partial |
| AC-INV2-12 / TC-INV2-12 | Kiện hàng và ghi chú | Kiểm biểu tượng và trường; không hardcode giá trị mẫu | Partial |
| AC-INV2-13 / TC-INV2-13 | COD có bật/tắt và số tiền | Kiểm hiển thị; không mặc định công thức hoặc post doanh thu | Partial |
| AC-INV2-14 / TC-INV2-14 | Đối tác không chức năng | Kiểm không tra cước/chọn hãng/gọi API; ẩn panel không mất nút thanh toán | Scope |
| AC-INV2-15 / TC-INV2-15 | Popup giảm giá có VND/% | Kiểm hai lựa chọn; quy tắc D116–119, chưa chạy test | Partial |
| AC-INV2-16 / TC-INV2-16 | Thanh toán là action chính | Kiểm hiển thị; posting phải bị chặn cho tới khi đủ hợp đồng | Blocked |
| AC-INV2-17 / TC-INV2-17 | Kế thừa giá và doanh thu | Kiểm thiết kế không thay snapshot/không coi COD chưa thu là doanh thu | Design |
| AC-INV2-18 / TC-INV2-18 | Dữ liệu cá nhân và quyền | Kiểm mẫu không có PII, quyền dữ liệu chi tiết Pending RBAC | Design |
| AC-INV2-19 / TC-INV2-19 | Bố cục Bán thường | D43–44: Mở Bán thường; giỏ trái, danh mục/khách/thanh toán phải, F3/F4 và tab chung; không có panel giao nhận. | UI |
| AC-INV2-20 / TC-INV2-20 | Danh mục và cỡ trang | D45–48,51: Đổi hai chế độ, kiểm 24/12 ở desktop tham chiếu, thiếu ảnh có placeholder; reload hai tài khoản không lẫn tùy chọn. | UI |
| AC-INV2-21 / TC-INV2-21 | Giá theo bảng áp dụng và thêm hàng | D49–50: Giá hợp lệ 68.000 hoặc 0 hiển thị là giá, click tạo dòng trong tab hiện hành, không posting; xử lý thiếu nguồn giá chờ checkout. | Partial |
| AC-INV2-22 / TC-INV2-22 | Drawer nhóm | D52–55: Mở drawer, tìm không dấu, chọn cha gồm nhóm con; chọn nhiều nhóm theo common. | UI |
| AC-INV2-23 / TC-INV2-23 | Commit lọc | D56–57: Chọn nhóm, Bỏ qua không đổi; Xóa chọn tất cả rồi Xong bỏ lọc; reset trang hợp lệ. | UI |
| AC-INV2-24 / TC-INV2-24 | Thuộc tính | D58–60: Hai giá trị cùng thuộc tính OR, khác thuộc tính AND, kết hợp nhóm; không dữ liệu có empty rõ. | UI |
| AC-INV2-25 / TC-INV2-25 | Không mất giỏ | D61: Thêm hàng rồi đổi bộ lọc/đổi chế độ danh mục, các dòng hóa đơn vẫn còn. | UI |
| AC-INV2-26 / TC-INV2-26 | Thêm và sửa lượng | D62–65: Hàng mới lên đầu, mặc định 1; nhập và +/-; thêm cùng SKU/đơn vị tăng dòng phù hợp; D114 chọn phù hợp giá/ghi chú; tie-break nếu nhiều ứng viên tương đương Pending. | Partial |
| AC-INV2-27 / TC-INV2-27 | Dòng phụ độc lập | D66–69: Tạo dòng phụ giá/ghi chú khác, sửa lượng; xóa phụ không xóa dòng còn lại; xóa cả khối nhiều dòng xác nhận. | UI |
| AC-INV2-28 / TC-INV2-28 | Giá và thành tiền | D70–71: Thử quyền cho phép/từ chối sửa, giữ giá gốc/giá thực tế, tính lượng × giá; độ chính xác/giảm giá dòng chờ hợp đồng. | Partial |
| AC-INV2-29 / TC-INV2-29 | Kiểm tra tồn tổng hợp | D72–73: Cùng SKU 2 dòng và 1 đơn vị quy đổi; so tổng về đơn vị cơ bản với tồn; vượt tồn cảnh báo đỏ, không nhân tồn. | Design |
| AC-INV2-30 / TC-INV2-30 | Menu dòng | D74–75: Ghi chú chỉ ảnh hưởng dòng đích; mở chi tiết sản phẩm có quyền rồi quay lại không mất giỏ. | Partial |
| AC-INV2-31 / TC-INV2-31 | Tổng tiền và ghi chú | D76–77: Tách ghi chú theo hóa đơn; tổng tất cả dòng kể cả dòng phụ, không bị ảnh hưởng bởi lọc danh mục. | UI |
| AC-INV2-32 / TC-INV2-32 | Chặn nghiệp vụ chưa chốt | D78–79: Draft không post; giảm giá theo D116–119; checkout UI và posting production chờ hợp đồng. | Blocked |

## Bổ sung v1.0 — AC/TC 33–45

Thiết kế kiểm thử, chưa chạy; case cần tích hợp là release gate.

| ID | D | AC | TC dự kiến |
|---|---|---|---|
| AC-INV2-33 / TC-INV2-33 | 80–88 | Bán nhanh | Mở mode; không có danh mục, có F3/F4, panel tổng/giảm/thu và ghi chú; tách dòng dùng chung. |
| AC-INV2-34 / TC-INV2-34 | 89–92 | Popup tồn | Click ⓘ; popup chỉ đọc, một kho, tổng không đếm trùng; đóng giữ giỏ. |
| AC-INV2-35 / TC-INV2-35 | 93–96 | Tồn khả dụng | Tồn 92, KH đặt 12 → có thể bán 92; thiếu nguồn KH đặt chỉ đánh dấu nhu cầu chưa có dữ liệu, không trừ tồn. Nếu tồn chưa biết thì khả dụng chưa có dữ liệu; quy đổi và cảnh báo đúng. |
| AC-INV2-36 / TC-INV2-36 | 97–101 | Ngân hàng | Không tài khoản vẫn bán tiền mặt; người thiếu quyền không thêm/sửa; QR và xác nhận ngân hàng blocked. |
| AC-INV2-37 / TC-INV2-37 | 102–106 | Tab | Thêm hai tab, đổi không mất giỏ/khách/giá/ghi chú; đóng có dữ liệu yêu cầu xác nhận, đóng cuối mở tab trống. |
| AC-INV2-38 / TC-INV2-38 | 107–110 | Chuyển mode/draft | Chuyển giữ hàng/giá/khách, cảnh báo dữ liệu không tương thích; draft không posting/mã chính thức; reload Pending. |
| AC-INV2-39 / TC-INV2-39 | 111–113 | Chọn bảng giá | Mặc định chung, bảng phụ ngoài hiệu lực không áp dụng; có hàng thì preview, hủy giữ giá cũ; xác nhận cập nhật. |
| AC-INV2-40 / TC-INV2-40 | 114–115 | Merge và giá 0 | Dòng khác giá/note không gộp; thiếu giá không thành 0; giá 0 hợp lệ hoặc xác nhận có quyền. |
| AC-INV2-41 / TC-INV2-41 | 116–119 | Giảm giá và snapshot | T=1m D=100k → 900k; thử D âm/vượt trần; phân bổ đúng tổng, all-zero không chia 0, giá cũ không tự đổi. |
| AC-INV2-42 / TC-INV2-42 | 120–123 | Khách và phương thức | Khách lẻ trả đủ Nhanh/Thường hợp lệ; thiếu khách khi còn nợ không ghi nhận; tiền mặt/chuyển khoản; trả phần có khách cụ thể. |
| AC-INV2-43 / TC-INV2-43 | 124–125,129 | COD và doanh thu | P=930k, paid=500k, còn 430k; COD không là thực thu, phí thu hộ loại doanh thu, phân bổ chi tiết blocked. |
| AC-INV2-44 / TC-INV2-44 | 126–128 | Posting và trạng thái | Bán tại shop Hoàn thành khi ghi nhận; giao hàng Đang xử lý, không trừ tồn khi tạo; xuất một lần tại Đã lấy hàng (DEL-D54); retry không ghi trùng; integration blocked. |
| AC-INV2-45 / TC-INV2-45 | 130–131 | Lỗi/checkout | Giả lập lỗi xác nhận; giữ dữ liệu, không tạo chứng từ trùng; popup, nhiều phương thức, tiền thừa Pending. |

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](../../../04-business-rules/delivery-rules.md).
