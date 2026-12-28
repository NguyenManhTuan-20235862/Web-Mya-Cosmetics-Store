# Đối chiếu Pending trong Screen Spec với ADR — v1.0

**Ngày:** 12/12/2026 · **Phạm vi:** 695 dòng chứa "Pending" trong 44 Screen Spec Markdown (`02-screen-specs/`). Bản HTML cùng tên có cùng nội dung.

**Thứ tự ưu tiên:**

1. [ADR](../../docs/adr/).
2. Tài liệu này.
3. [System Functional Baseline v1.0](System_Functional_Baseline_v1.0.md) và [Decision Log](../07-management/decision-log.md).
4. Thân Screen Spec.

Tài liệu này không sửa dòng gốc nào; chữ "Pending" trong thân đặc tả được đọc theo các quy tắc dưới đây.

## 1. Cách đọc một mục Pending

Xét lần lượt, gặp trường hợp nào thì dừng ở đó.

| # | Trường hợp | Xử lý |
|---|---|---|
| 1 | Màn thuộc nhóm C (ORD-RET-002, REPORT-003/005/006/007, SETTINGS-SECURITY, SETTINGS-LOCK) | Hoãn cả màn (DEC-SCOPE-001). |
| 2 | Có ADR/DEC tương ứng (bảng mục 2) | Làm theo ADR/DEC; ADR thắng nội dung đặc tả. |
| 3 | Mục ở trang Thiết lập | Theo bảng của [ADR 0015](../../docs/adr/0015-settings-pending-disposition.md). |
| 4 | Thuộc Q1–Q7 (mục 4) | Theo DEC-PND-001–007 ([ADR 0018](../../docs/adr/0018-pending-resolution.md)). |
| 5 | Thao tác, cột, bộ lọc hay luồng nghiệp vụ chưa có quyết định và không thuộc mục 4 | **Ẩn ở go-live**: không có trên UI, không có endpoint (ADR 0006). |
| 6 | Chỉ thiếu ảnh, chi tiết giao diện, validation, xử lý xung đột, phân trang, responsive hoặc chi tiết kỹ thuật | Agent tự quyết theo mẫu dùng chung (DEC-SET-001) và rule theo phần code trong `AGENTS.md`; ghi lựa chọn trong mô tả PR. Áp dụng các mặc định ở mục 3. |

## 2. Chủ đề đã có quyết định

| Chủ đề trong Pending | Quyết định |
|---|---|
| Lô, HSD, FEFO | DEC-LOT-001–003 (không quản lý) |
| Kênh bán | SFB-08, DEC-WEB-002 (bỏ) |
| Giá vốn, tồn âm, tồn đầu kỳ, chi phí nhập | DEC-COST-001–005 |
| Đơn vị, quy đổi, độ chính xác số lượng | DEC-UOM-001–004 |
| Mã tự sinh, mã trùng, đồng thời | DEC-CODE-001–004 |
| Phương thức thanh toán, trả thiếu, công nợ khách, phiếu thu/chi | DEC-PAY-001, 005; DEC-SET-003 |
| Cọc, trả trước | DEC-PAY-002 |
| COD | DEC-PAY-003 |
| Phí giao hàng, bên trả phí | DEC-PAY-004 |
| Hủy, đảo chứng từ | DEC-CXL-001–005 |
| Chuyển hoàn, hàng hỏng/thiếu, giá nhập lại khi trả | DEC-SET-004, DEC-COST-001 |
| Thu khác, báo giá, hạn trả hàng | DEC-SET-002 |
| Mẫu in, QR | DEC-OUT-001–002 |
| Xuất file | DEC-OUT-003–004 |
| Import, in tem, thao tác hàng loạt | DEC-PACT-003–004 |
| Ngừng kinh doanh, xóa hàng | DEC-PACT-001–002 |
| Loại hàng, trường bắt buộc hàng hóa | DEC-PINFO-001–004 |
| Quyền, vai trò, dữ liệu nhạy cảm | DEC-RBAC-001–004, DEC-RPT-003 |
| Lịch sử thao tác, in lại chứng từ cũ | DEC-SET-005 |
| Tiền tệ, làm tròn, độ chính xác tiền | DEC-SET-006, IMP2-D15 |
| Đơn website, KH đặt, tồn khả dụng | DEC-WEB-001–004, DEC-INT-006–009 |
| Xuất kho đơn giao hàng, POS | DEC-WEB-001 (xuất khi Đã lấy hàng); ADR 0013 (bán tại quầy xuất ngay) |
| Xử lý đơn từng phần | ADR 0005: mỗi lần xử lý chuyển toàn bộ phần chưa xử lý |
| Mối quan tâm báo cáo, cơ sở ngày | DEC-RPT-001–003 |
| Ảnh tham chiếu còn thiếu | DEC-SET-001, G10 không chặn go-live |

## 3. Mặc định agent áp dụng

Các điểm này không cần hỏi lại; agent làm theo và ghi trong mô tả PR.

| Mã | Chủ đề | Mặc định |
|---|---|---|
| M1 | Danh mục SKU, đếm số cạnh nhóm, tìm kiếm | Theo code hiện có và PRODUCT-001; đếm số SKU đang thỏa bộ lọc khác. |
| M2 | Nguồn "Dự kiến hết hàng" | Lượng bán = lượng xuất kho của hóa đơn trong 30 ngày trừ lượng trả hàng bán, theo đơn vị cơ bản. |
| M3 | Địa chỉ, khu vực giao | Hai cấp Tỉnh/Thành → Phường/Xã theo SCR-CUS-001, dùng danh mục đơn vị hành chính hiện hành; địa chỉ trên chứng từ là snapshot. |
| M4 | Trạng thái giao hàng trên trả hàng bán | Trả hàng tại quầy không có vận đơn; không hiện bộ lọc trạng thái giao hàng ở RET-001. |
| M5 | Tab hóa đơn POS, tải lại trang | Giữ nháp các tab trong trình duyệt (local), không ghi server cho tới khi thanh toán. |
| M6 | Drill-down, mở rộng dòng báo cáo | Điều hướng tới danh sách chứng từ đã lọc sẵn nếu người dùng có quyền xem. |

## 4. Câu nghiệp vụ đã hỏi chủ dự án

Cả 7 câu đã chốt ngày 12/12/2026 theo đề xuất, ghi tại [ADR 0018](../../docs/adr/0018-pending-resolution.md). Các dòng thuộc nhóm CHỜ PM ở mục 5 nay làm theo DEC-PND tương ứng.

| Mã | Câu hỏi | Đề xuất | Trạng thái | Dòng liên quan |
|---|---|---|---|---|
| Q1 | Có cho lùi ngày (hồi tố) chứng từ kho, tiền không? | Không. Ngày chứng từ = lúc hoàn thành/ghi nhận. Ngày trên hóa đơn của NCC lưu ở trường tham chiếu. | **Đã chốt DEC-PND-001** | [ORD-RET-001:72](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md), [ORD-RET-001:148](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md), [PUR-IMP-001:50](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md), [PUR-IMP-002:79](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md), [PUR-IMP-002:132](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md), [PUR-RET-002:20](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md) |
| Q2 | Trả hàng nhập khi NCC chưa hoàn tiền | Giảm công nợ phải trả NCC. Nếu đã trả NCC đủ, phần chênh thành khoản NCC nợ lại, thu bằng phiếu thu tay. | **Đã chốt DEC-PND-002** | [PUR-RET-002:85](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md) |
| Q3 | Mốc thời gian giao, thời gian hoàn thành, Số ngày chờ | Thời gian giao = ngày giao dự kiến nhập trên phiếu đặt/vận đơn. Thời gian hoàn thành = lúc chuyển "Đã giao". Số ngày chờ = số ngày từ ngày đặt tới hôm nay của phiếu đặt chưa hoàn tất/hủy. | **Đã chốt DEC-PND-003** | [ORD-BOOK-001:47](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:48](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:139](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:148](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-INV-001:60](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md), [ORD-INV-001:197](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md), [ORD-SHIP-001:38](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [ORD-SHIP-001:101](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md) |
| Q4 | Ý nghĩa số lượng x/y trên phiếu đặt | x = lượng đã lập hóa đơn, y = lượng đặt. | **Đã chốt DEC-PND-004** | [ORD-BOOK-001:84](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:163](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:220](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-003:24](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md) |
| Q5 | Giảm giá dòng, giảm giá phiếu và làm tròn | Có cả hai. Giảm giá phiếu phân bổ vào dòng theo tỷ lệ thành tiền, làm tròn half-up, phần dư dồn dòng cuối; dùng cho doanh thu/lợi nhuận theo hàng. | **Đã chốt DEC-PND-005** | [ORD-INV-002:235](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md), [ORD-INV-002:316](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md), [ORD-INV-002:351](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) |
| Q6 | Sửa hóa đơn, vận đơn sau khi ghi nhận | Chỉ sửa ghi chú, người bán, thông tin người nhận, ngày giao dự kiến khi chưa lấy hàng. Dòng hàng, giá, tiền không sửa; muốn đổi thì hủy (nếu chưa xuất kho) và lập lại. | **Đã chốt DEC-PND-006** | [ORD-BOOK-003:29](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md), [ORD-BOOK-003:64](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md), [ORD-INV-001:231](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md), [ORD-SHIP-001:110](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md) |
| Q7 | Các thao tác sau ẩn ở go-live | Ẩn: Gộp đơn, Kết thúc phiếu đặt, Trả nhanh, Hoàn tiền riêng, tách nhiều vận đơn trên một hóa đơn, Mã đối soát/tiền bồi hoàn, VAT và giảm thuế, lọc Trạng thái in, dòng phụ cùng SKU ở POS, thêm mới hàng hóa từ POS, Trả hàng nhập không có phiếu nhập gốc, thêm dòng/giảm giá khi trả hàng nhập, tạo nhiều biến thể từ Kiểm kho, Thiết lập giá trong phiếu nhập, Import NCC. Giữ: Sao chép chứng từ (tạo nháp mới, không chép tiền), Đổi khách theo BOOK-D99, Hoàn cọc theo DEC-PAY-002. | **Đã chốt DEC-PND-007** | [ORD-BOOK-001:97](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:99](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:103](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:186](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:194](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-001:198](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [ORD-BOOK-003:63](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md), [ORD-INV-001:149](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md), [ORD-INV-001:217](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md), [ORD-INV-002:146](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md), [ORD-INV-002:233](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md), [ORD-INV-002:315](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md), [ORD-RET-001:80](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md), [ORD-RET-001:126](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md), [ORD-RET-001:128](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md), [ORD-RET-001:179](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md), [ORD-SHIP-001:39](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [ORD-SHIP-001:47](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [ORD-SHIP-001:74](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [ORD-SHIP-001:172](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [ORD-SHIP-001:186](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [ORD-SHIP-001:210](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [ORD-SHIP-001:242](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md), [PRODUCT-001:292](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), [PRODUCT-001:633](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md), [PUR-SUP-001:88](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md), [PUR-IMP-001:90](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md), [PUR-IMP-001:228](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md), [PUR-RET-001:42](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md), [PUR-RET-002:55](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md), [PUR-RET-002:100](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md) |

## 5. Thống kê theo màn

Phân loại theo từ khóa rồi rà tay các dòng chưa khớp. Đây là gợi ý để tra cứu, không thay ADR. Danh sách từng dòng: [System_Pending_Resolution_v1.0.tsv](System_Pending_Resolution_v1.0.tsv).

- **ĐÃ CHỐT** (389): có ADR/DEC.
- **HOÃN** (67): màn nhóm C.
- **AGENT TỰ QUYẾT** (82): giao diện, validation, kỹ thuật, mặc định mục 3.
- **CHỜ PM** (57): thuộc Q1–Q7.
- **GHI CHÚ** (100): tiêu đề, dòng mô tả, AC/TC nhắc lại Pending, không phải mục riêng.

| Screen Spec | ĐÃ CHỐT | HOÃN | AGENT TỰ QUYẾT | CHỜ PM | GHI CHÚ | Tổng |
|---|---:|---:|---:|---:|---:|---:|
| [SCR-REPORT-002](../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md) | 16 | 0 | 5 | 0 | 1 | 22 |
| [SCR-REPORT-001](../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md) | 6 | 0 | 1 | 0 | 1 | 8 |
| [SCR-REPORT-003](../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) | 0 | 7 | 0 | 0 | 0 | 7 |
| [SCR-REPORT-004](../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md) | 11 | 0 | 4 | 0 | 0 | 15 |
| [SCR-REPORT-005](../02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.md) | 0 | 6 | 0 | 0 | 0 | 6 |
| [SCR-REPORT-006](../02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.md) | 0 | 12 | 0 | 0 | 0 | 12 |
| [SCR-REPORT-007](../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md) | 0 | 12 | 0 | 0 | 0 | 12 |
| [SCR-ORD-BOOK-001](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md) | 10 | 0 | 6 | 13 | 1 | 30 |
| [SCR-ORD-BOOK-002](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md) | 7 | 0 | 0 | 0 | 0 | 7 |
| [SCR-ORD-BOOK-003](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md) | 5 | 0 | 0 | 4 | 1 | 10 |
| [SCR-ORD-INV-001](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md) | 16 | 0 | 5 | 5 | 2 | 28 |
| [SCR-ORD-INV-002](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) | 28 | 0 | 8 | 6 | 29 | 71 |
| [SCR-ORD-DEL-001](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-001.md) | 1 | 0 | 0 | 0 | 0 | 1 |
| [SCR-ORD-DEL-002](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-002.md) | 3 | 0 | 0 | 0 | 0 | 3 |
| [SCR-ORD-RET-001](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) | 26 | 0 | 8 | 6 | 0 | 40 |
| [SCR-ORD-RET-002](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md) | 0 | 10 | 0 | 0 | 0 | 10 |
| [SCR-ORD-SHIP-001](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md) | 25 | 0 | 5 | 10 | 16 | 56 |
| [SCR-PRODUCT-001](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) | 47 | 0 | 19 | 2 | 12 | 80 |
| [SCR-IC-001-stocktake-list](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md) | 3 | 0 | 1 | 0 | 0 | 4 |
| [SCR-IC-002-create-stocktake](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md) | 2 | 0 | 1 | 0 | 0 | 3 |
| [SCR-PRICE-001](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) | 6 | 0 | 4 | 0 | 2 | 12 |
| [SCR-CUS-001](../02-screen-specs/khach-hang/SCR-CUS-001.md) | 6 | 0 | 0 | 0 | 0 | 6 |
| [SCR-PUR-SUP-001](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md) | 9 | 0 | 0 | 1 | 0 | 10 |
| [SCR-PUR-SUP-002](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md) | 2 | 0 | 4 | 0 | 0 | 6 |
| [SCR-PUR-IMP-001](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md) | 17 | 0 | 7 | 3 | 5 | 32 |
| [SCR-PUR-IMP-002](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md) | 15 | 0 | 0 | 2 | 2 | 19 |
| [SCR-PUR-RET-001](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md) | 4 | 0 | 3 | 1 | 1 | 9 |
| [SCR-PUR-RET-002](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md) | 7 | 0 | 1 | 4 | 1 | 13 |
| [SCR-EMP-001](../02-screen-specs/nhan-vien/SCR-EMP-001.md) | 5 | 0 | 0 | 0 | 1 | 6 |
| [SCR-CASH-001](../02-screen-specs/so-quy/SCR-CASH-001.md) | 4 | 0 | 0 | 0 | 2 | 6 |
| [SCR-SETTINGS-SECURITY-001](../02-screen-specs/thiet-lap/bao-mat/SCR-SETTINGS-SECURITY-001.md) | 0 | 11 | 0 | 0 | 0 | 11 |
| [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) | 15 | 0 | 0 | 0 | 2 | 17 |
| [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) | 9 | 0 | 0 | 0 | 2 | 11 |
| [SCR-SETTINGS-GOODS-001](../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) | 16 | 0 | 0 | 0 | 2 | 18 |
| [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) | 9 | 0 | 0 | 0 | 3 | 12 |
| [SCR-SETTINGS-LOCK-001](../02-screen-specs/thiet-lap/khoa-so/SCR-SETTINGS-LOCK-001.md) | 0 | 9 | 0 | 0 | 0 | 9 |
| [SCR-SETTINGS-AUDIT-001](../02-screen-specs/thiet-lap/lich-su-thao-tac/SCR-SETTINGS-AUDIT-001.md) | 10 | 0 | 0 | 0 | 1 | 11 |
| [SCR-SETTINGS-PRINT-001](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) | 3 | 0 | 0 | 0 | 3 | 6 |
| [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) | 10 | 0 | 0 | 0 | 2 | 12 |
| [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | 14 | 0 | 0 | 0 | 2 | 16 |
| [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | 6 | 0 | 0 | 0 | 2 | 8 |
| [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | 10 | 0 | 0 | 0 | 2 | 12 |
| [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) | 6 | 0 | 0 | 0 | 2 | 8 |
| **Tổng** | **389** | **67** | **82** | **57** | **100** | **695** |

## Bổ sung 28/12/2026

DEC-173-001/002 mở riêng REPORT-003/005/006/007 theo phạm vi trong ADR 0017; các dòng Hoãn lịch sử tương ứng không còn là cổng toàn màn, các Pending nghiệp vụ khác giữ nguyên. Không coi việc mở phạm vi là nghiệm thu.

## Ngoại lệ đã chốt chặng 174 — 28/12/2026

DEC-PND-007: phần Trả nhanh được thay bằng DEC-174-002; mở đổi hàng theo DEC-174-001, truy vết nguồn thực thu và hàng hỏng theo DEC-174-003. Các thao tác hoãn khác giữ nguyên. [ADR 0024](../../docs/adr/0024-stage-174-exchange-quick-return.md).
