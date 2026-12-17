# Danh sách phụ thuộc hệ thống

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/recovery/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](traceability/settings-decision-trace-v1.8.md) · [Pending hiện hành](pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

## Dashboard

Tất cả mục dưới đây đang **Pending**.

| Mã | Module | Nội dung cần chốt |
|---|---|---|
| DEP-DASH-001 | Đơn hàng | Vòng đời, bán hoàn tất, phân bổ giảm giá và làm tròn |
| DEP-DASH-002 | Thanh toán | COD, cọc, công nợ, thanh toán một phần và giao dịch đủ điều kiện |
| DEP-DASH-003 | Trả hàng | Hoàn tiền, giảm nghĩa vụ, lượng trả, chống giảm trừ trùng |
| DEP-DASH-004 | Kho | Giá vốn khi tồn âm, nhập bù và điều chỉnh giá vốn |
| DEP-DASH-005 | Kho | Trừ kho, hoàn kho, điều chỉnh và đơn vị tính |
| DEP-DASH-006 | Hàng hóa | SKU, phân loại, đơn vị cơ sở, ngừng kinh doanh |
| DEP-DASH-007 | Khách hàng | Định danh và gán lại giao dịch khách lẻ |
| DEP-DASH-008 | Nhân viên | Màn hình chi tiết nhân viên |
| DEP-DASH-009 | RBAC | Ma trận quyền và lọc dữ liệu nhạy cảm trong feed |
| DEP-DASH-010 | Activity System | Danh mục, thời điểm tạo, sự kiện hệ thống và định dạng thời gian |
| DEP-DASH-011 | Báo cáo | Cuối kỳ, cùng kỳ tháng trước, kỳ trước âm |
| DEP-DASH-012 | Global Layout | Header, navigation và viewport chuẩn cho 14 hoạt động |
| DEP-DASH-013 | Technical Design | API, cache, auto refresh và thời gian phản hồi |
| DEP-DASH-014 | Báo cáo | Xếp hạng giá trị 0, âm và đồng hạng |
| DEP-DASH-015 | Kho | Phạm vi bộ đếm SKU ngừng kinh doanh, tổng lượng tồn có dấu và thiếu giá vốn |

## Kiểm kho

| Mã | Module | Nội dung | Trạng thái |
| --- | --- | --- | --- |
| DEP-IC-001 | SCR-IC-002 | Snapshot tồn đối chiếu/phiên bản khi chọn, kiểm lại nếu đổi; thiết kế lưu phiên bản | Baseline logic; kỹ thuật pending |
| DEP-IC-002 | SCR-IC-002 | Ít nhất một SKU, kiểm hết, hợp lệ, xác nhận; quyền/định giá/commit phụ thuộc | Baseline logic; tích hợp pending |
| DEP-IC-003 | Inventory | Giá vốn khi tồn âm | Pending |
| DEP-IC-004 | Inventory | Cấm hủy BALANCED hiện tại; quy tắc đảo giao dịch chỉ khi mở phạm vi tương lai | Deferred — không bật |
| DEP-IC-005 | Inventory | Cảnh báo, kiểm lại, xác nhận phiên bản mới; kiểm tra nguyên tử tại commit | Baseline logic; kỹ thuật pending |
| DEP-IC-006 | Hàng hóa | Tạo phiếu khi chỉnh tồn | Pending |
| DEP-IC-007 | Hàng hóa | Chứng từ và giá vốn tồn đầu | Pending |
| DEP-IC-008 | Hàng hóa | Điều hướng chi tiết SKU | Pending |
| DEP-IC-009 | Nhân viên | Người tạo/cân bằng | Pending |
| DEP-IC-010 | RBAC | Permission Code và ma trận | Pending |
| DEP-IC-011 | Activity | Danh mục và nội dung sự kiện | Pending |
| DEP-IC-012 | Common Export | Mẫu XLSX/CSV | Pending |
| DEP-IC-013 | Printing | Mẫu in | Pending |
| DEP-IC-014 | Global Layout | Responsive chi tiết | Pending |
| DEP-IC-015 | Technical Design | Nguyên tử, đồng thời, chống trùng | Pending |
| DEP-IC-016 | Stocktake Calculation | Tổng chênh lệch ròng = tăng − giảm | Closed — IC-DEC-21 |
| DEP-IC-017 | Stocktake Calculation | Tổng giá trị lệch có dấu = Σ ΔQ × giá vốn Inventory | Closed công thức — IC-DEC-22; định giá DEP-IC-003 |
| DEP-IC-018 | Search | Icon cạnh thanh tìm kiếm danh sách | Pending |
| DEP-IC-019 | SCR-IC-002 | Cho kiểm SKU ngừng kinh doanh còn tồn, cảnh báo; SKU không còn tồn chưa chốt | Partial |
| DEP-IC-020 | Audit History | Truy xuất audit ghi chú | Pending |

DEP-IC-003 ↔ DEP-DASH-004; DEP-IC-001/002/005 ↔ DEP-DASH-005; DEP-IC-008 ↔ DEP-DASH-006; DEP-IC-010 ↔ DEP-DASH-009; DEP-IC-011 ↔ DEP-DASH-010; DEP-IC-014 ↔ DEP-DASH-012; DEP-IC-015 ↔ DEP-DASH-013. Không đánh dấu đóng chỉ vì đã chốt danh sách.
Các quyết định IC-DEC-01–25 thay thế câu hỏi OQ-ICC dự thảo. Không đóng dependency tích hợp chỉ vì chốt hành vi.


## Phụ thuộc bổ sung từ lập phiếu

| ID | Module | Nội dung | Trạng thái |
|---|---|---|---|
| DEP-IC-021 | Đơn hàng | Khách đặt trong gợi ý | Pending |
| DEP-IC-022 | UI | Bốn icon thanh công cụ, icon cuối dòng; chi tiết nút xóa/F3 | Pending |
| DEP-IC-023 | Import XLSX | Contract hai cột và validation đã chốt; mẫu gốc, sheet/mapping, giới hạn, dòng trắng | Partial — kiểm chứng mẫu pending |
| DEP-IC-024 | Product | Form tạo SKU, ĐVT và độ chính xác, quy đổi | Pending |
| DEP-IC-025 | UI | Kiểm gần đây: số dòng, thứ tự chi tiết, thời gian lưu; dialog ghi đè và xác nhận hoàn thành | Pending chi tiết |

Crosswalk mã tạm trong ZIP dựng lại: DEP-IC-01→021; 02→022; 03→023; 04→003/017; 05→004; 06→010; 07→016; 08→012/013/023/025. Giữ mã 3 chữ số của baseline gốc. Mẫu xuất (012) khác mẫu nhập (023).


## Danh sách hàng hóa

Nguồn: [SCR-PRODUCT-001](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) mục 18.1; giữ các ID Product đã có. DEP-DASH-005/006 và DEP-IC-006/007/008/024 chỉ Partial về hợp đồng Product, chưa đóng tích hợp.

| ID | Trạng thái v1.0 | Phần còn mở / ranh giới |
|---|---|---|
| PRD-DEP-01 | Partial | Đã đối chiếu baseline; chứng từ tồn đầu tương lai, SKU nhiều biến thể từ Kiểm kho, nguồn tồn/giá vốn, định giá tồn âm, tính nguyên tử |
| PRD-DEP-02 | Partial | Mô hình và công thức đã chốt; nhận diện đơn vị, barcode/mã, độ chính xác, giới hạn, tổng không tương thích, cách đếm mã hàng |
| PRD-DEP-03 | Partial | Thuật toán dự báo đã chốt; nguồn Sales/Return, đủ dữ liệu, phạm vi cha, preset và KPI |
| PRD-DEP-04 | Pending | RBAC, mở chứng từ, mẫu/encoding/phạm vi export |
| PRD-DEP-05 | Closed phạm vi màn hình | Bỏ âm lịch/loyalty trong màn này; không kết luận thay module khác |
| PRD-DEP-06 | Pending từng chức năng | Ảnh/hành vi UI còn thiếu; không bắt buộc người dùng thử dữ liệu thật |
| PRD-DEP-10 | Deferred | Xóa, quyết định 52–53 |
| PRD-DEP-11 | Deferred | Ngừng/kích hoạt thực tế; giữ nguyên tắc lịch sử DEC-21/22 |
| PRD-DEP-12 | Deferred | In tem mã |
| PRD-DEP-13 | Partial | Đích copy đã chốt; chi tiết kế thừa và atomic multi-SKU chưa chốt |
| PRD-DEP-14 | Partial | Quy đổi/tổ hợp/tồn đầu đã chốt; giới hạn, độ chính xác, mã đơn vị và integration |
| PRD-DEP-15 | Partial | Whitelist chốt; quyền/phạm vi đích, xem trước, xung đột/rollback |
| PRD-DEP-16 | Pending | Master data nhóm/brand/vị trí, Pricing, nguồn NCC, validation |
| PRD-DEP-17 | Partial / Deferred mutation | Chọn qua trang chốt; parent/child selection chi tiết, bulk action chưa bật |
| PRD-DEP-18 | Deferred | Icon, dropdown và các ảnh/hành vi không đủ dữ liệu |

## Thiết lập giá — Functional Baseline v1.0 giới hạn

| ID | Module | Nội dung còn mở | Trạng thái |
|---|---|---|---|
| DEP-PRICE-001 | Product | Dòng bán được và đơn vị đã chốt; định danh API, độ chính xác, hiển thị tồn theo đơn vị, PRD-DEP-02/14 | Partial |
| DEP-PRICE-002 | Inventory/Nhập hàng | D52 quy đổi đã chốt; nguồn giá vốn/nhập cuối, tồn âm, tính hợp lệ nguồn còn mở | Partial |
| DEP-PRICE-003 | Pricing | D41–44 thành viên, giá khởi tạo, bảng rỗng đã chốt; gỡ membership, atomicity thêm thành viên và nguồn giá chưa có cần thiết kế | Partial |
| DEP-PRICE-004 | Technical | D45–46 scope mọi trang và không ghi khi lỗi đã chốt; transaction, retry, concurrency, idempotency còn mở | Partial |
| DEP-PRICE-005 | UI | D47–48 đã chốt; cột giá động, giới hạn ẩn cột, phối hợp các ô tìm kiếm còn mở | Partial |
| DEP-PRICE-006 | Pricing/Product | D49–50/53 snapshot và nguồn chung form đã chốt; contract form/save, schema và quyền giá còn mở | Partial |
| DEP-PRICE-007 | Bán hàng | D51 preview/confirm đã chốt; giỏ có hàng ngoài membership, tái kiểm tra hiệu lực và người tạo (không nhóm khách), snapshot dòng đơn | Partial |
| DEP-PRICE-008 | RBAC/Audit | Ma trận quyền, xem giá vốn/nhập cuối, lưu và truy xuất audit, bulk | Pending |
| DEP-PRICE-009 | Pricing | D54 hoãn quản lý bảng đã tạo: sửa/xóa/sao chép/chuyển trạng thái; chưa có hành vi | Deferred |
| DEP-PRICE-010 | Product | D55 nguyên tắc inactive đã chốt; không bật thao tác đổi trạng thái Product | Partial / Deferred mutation |
| DEP-PRICE-011 | Technical/UI | Esc, lỗi/xung đột inline, timezone/biên thời gian, schema/API, Figma, kiểm thử tích hợp | Pending |

Nguồn: [SCR-PRICE-001](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md). Không đóng dependency module khác vì chỉ chốt nghiệp vụ Pricing.

## Nhà cung cấp — Functional Baseline v1.0 giới hạn

| ID | Module | Còn mở | Trạng thái |
|---|---|---|---|
| DEP-SUP-001 | Nhập hàng | Nguồn giá trị phải trả/hoàn thành, ngày ghi nhận, lịch sử, thanh toán ngay và chống trùng. | Partial |
| DEP-SUP-002 | Trả hàng nhập | Giá trị trả, ngày ghi nhận, nợ/hoàn tiền, lịch sử. | Partial |
| DEP-SUP-003 | Sổ quỹ | Phiếu chi liên kết thanh toán, quỹ/tài khoản, đối soát, hủy. | Blocked |
| DEP-SUP-004 | Ledger công nợ | Số dư đầu kỳ, replay, thứ tự, giao dịch hợp lệ, reversal/hủy, audit. | Pending |
| DEP-SUP-005 | Công nợ âm | Ứng trước/hoàn tiền, giảm nợ vượt số dư, hiển thị/lọc. | Deferred/Pending |
| DEP-SUP-006 | Chiết khấu | Cap/điều kiện, phân bổ phiếu và hạch toán. | Pending |
| DEP-SUP-007 | RBAC | Quyền trường nhạy cảm, xem nợ, nhập/xuất, ba thao tác tài chính. | Pending |
| DEP-SUP-008 | Import | File mẫu chính thức, mapping/identity/duplicate, lỗi ghi, giới hạn. | Partial |
| DEP-SUP-009 | Export | Hai mẫu xuất công nợ, phạm vi dữ liệu, xuất lịch sử phiếu. | Pending |
| DEP-SUP-010 | Nhóm NCC | Normalization tên, sửa/xóa nhóm, hành vi sau tạo. | Partial |
| DEP-SUP-011 | UI/Technical | Mã tự sinh, validation cụ thể, responsive, concurrency/idempotency/atomicity, thời gian và timezone. | Pending |
| DEP-SUP-012 | Trạng thái | Xóa, ngừng/kích hoạt; icon bánh răng/dấu hỏi. | Deferred |
| DEP-SUP-013 | Nhập hàng/Product | Hợp đồng modal chọn NCC, định danh và nguồn liên kết nhà cung cấp. | Partial |

D36/37 và công thức logic D59–62 đã chốt; không đánh dấu nguồn mua/trả, Sổ quỹ, RBAC hoặc Technical Design đã hoàn thành. Liên kết [BR NCC](../04-business-rules/supplier-rules.md); DEP-PRICE-002 và DEP-DASH-004/DEP-IC-003 vẫn mở, NCC không chốt giá nhập cuối hoặc định giá tồn âm.

## Nhập hàng — SCR-PUR-IMP-001

| ID | Nguồn | Nội dung | Trạng thái |
|---|---|---|---|
| DEP-IMP-001 | IMP-002 | Form lập phiếu, trạng thái draft/receive, ngày nhập/ghi sổ, mã, snapshot, copy trường, SKU/NCC inactive. | Pending |
| DEP-IMP-002 | Inventory/Product | Quy đổi đơn vị cơ sở, precision, giá vốn nhập, zero cost, tồn âm/backdate; DEP-DASH-004/DEP-IC-003. | Pending |
| DEP-IMP-003 | Pricing | Giá nhập cuối, nguồn valid và quy đổi; DEP-PRICE-002. | Pending |
| DEP-IMP-004 | NCC/Sổ quỹ | Giá phải trả phiếu, tiền trả/chiết khấu, giảm giá, chi phí, tax nếu scope; sổ nợ có dấu, phiếu chi không trùng; SUP-R30–32. | Pending |
| DEP-IMP-005 | Trả hàng nhập | Lượng đủ điều kiện, link phiếu trả, trả nhiều lần, hoàn tồn/cost/nợ/refund. | Pending |
| DEP-IMP-006 | List totals | Cần trả NCC và hàng tổng, phân biệt phiếu và nợ toàn NCC, trạng thái được cộng; quy tắc count/tổng lượng. | Pending |
| DEP-IMP-007 | UI ảnh chưa có | Export dropdown, Thiết lập giá, icon thẻ, detail draft/cancelled; gear/help. | Pending — không bật phần chưa chốt |
| DEP-IMP-008 | Hủy completed | Reversal tồn, giá vốn, nợ và Sổ quỹ. | Deferred — không bật |
| DEP-IMP-009 | Export/Print | Loại file, mẫu cột/sheet, mẫu chứng từ, in tem. | Partial — XLSX/CSV chốt, mẫu/tem pending |
| DEP-IMP-010 | RBAC/Audit | Permission codes, quyền xem tiền, ghi chú, thao tác, kiểm đích NCC/SKU. | Pending |
| DEP-IMP-011 | Technical Design | Atomicity, chống gửi trùng, concurrent updates, ID/snapshot/queries, audit. | Pending |
| DEP-IMP-012 | Search/UI | Matching cùng dòng hay khác dòng, debounce, cỡ trang selection, collapse sidebar, responsive và navigation. | Pending |

Nguồn: [SCR-PUR-IMP-001](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md). D34/39 của danh sách là nguyên tắc; IMP2-D đã bổ sung hợp đồng chức năng tại mục tiếp theo, chưa đóng tích hợp kỹ thuật.

## Lập phiếu nhập hàng — Functional Baseline v1.0 giới hạn

| ID | Phụ thuộc | Trạng thái |
|---|---|---|
| DEP-IMP-013 | Công thức và 42 quyết định IMP2-D, liên quan DEP-IMP-001–006 | Confirmed chức năng; tích hợp chưa nghiệm thu |
| DEP-IMP-014 | Tồn âm/hồi tố, độ chính xác, giá trị nhập và nguồn giá cuối | Pending; không đóng DEP-PRICE-002, DEP-IC-003 |
| DEP-IMP-015 | Ledger, phiếu chi, quỹ, posting atomic, RBAC | Pending; không đóng DEP-SUP-003/004 |
| DEP-IMP-016 | Ảnh popup, icon, import mẫu, chi phí/thuế, trả/hủy | Pending / Deferred |

[Baseline](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md). Không đóng dependency kỹ thuật cũ.


### Cập nhật phạm vi đã giải quyết bằng IMP2-D01–42

| ID nguồn | Phần đã chốt | Còn mở / điều kiện nghiệm thu |
|---|---|---|
| DEP-IMP-001 | Form, DRAFT/RECEIVED, mã, ngày, snapshot và yêu cầu NCC/SKU hợp lệ | Hành vi copy chi tiết, lịch hồi tố, API |
| DEP-IMP-002 / DEP-IMP-014 / DEP-IC-003 / DEP-DASH-004 | Lượng cơ bản, giá vốn bình quân gia quyền tồn không âm, giá ròng, hàng tặng; chặn post tồn âm | Định giá tồn âm, nhập bù, precision/giới hạn số, replay, kiểm thử |
| DEP-IMP-003 / DEP-PRICE-002 | Giá nhập cuối ròng theo SKU cơ bản, zero khác null, quy đổi; giá bán không tự đổi | Hợp đồng nguồn API, invalid/reversal, Trả hàng nhập và định giá tồn âm |
| DEP-IMP-004 / DEP-IMP-015 / DEP-SUP-003/004 | P, M, P−M; ledger có dấu; một phiếu chi nếu M>0; atomicity | Sổ quỹ, đối soát, ngày ghi sổ, số dư đầu kỳ, hủy/refund, RBAC, API |
| DEP-IMP-006 | P trước trả, hàng tổng chỉ RECEIVED trong toàn bộ tập lọc | Kiểm thử truy vấn/hiệu năng; allocation thanh toán riêng phiếu |
| DEP-IMP-005/007/008/009/010/011/012/016 | Các quyết định giữ Pending được bảo toàn | Trả hàng nhập, ảnh thiếu, in/export mẫu, hủy RECEIVED, phân quyền, kỹ thuật |

Các mục trên là tiến độ **functional**, không đóng ticket kỹ thuật hay xác nhận đã triển khai.

## Trả hàng nhập — Functional Baseline v1.0 giới hạn

| ID | Hợp đồng / phụ thuộc | Trạng thái |
|---|---|---|
| DEP-RET-001 | Nguồn RECEIVED, snapshot, lũy kế, giá trị, giới hạn tồn | Chốt chức năng; API và test Pending |
| DEP-RET-002 | Xuất cost hiện tại, variance, tồn âm, hồi tố | Chốt nguyên tắc; tồn âm/hồi tố/variance accounting Pending |
| DEP-RET-003 | Cấn NCC, refund thực tế, signed ledger, Sổ quỹ | Chốt phạm vi D≥0 và nhận đủ; receivable, reversal, quỹ, opening balance Pending |
| DEP-RET-004 | Hủy hoàn thành, trả không nguồn, NCC inactive | Pending, không bật |
| DEP-RET-005 | Inline, popup, mẫu import/export/in, icon, options | Pending các chi tiết chưa xác minh |
| DEP-RET-006 | RBAC, transaction, idempotency, concurrency, audit, precision | Pending kỹ thuật, release gate |
| DEP-RET-007 | Dashboard activity mapping, search matching và reporting | Pending tích hợp |

Nguồn: [SCR-PUR-RET-002](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md); [Final Review](reviews/purchase-final-review-v1.0.md). DEP-IMP-005/016 và DEP-SUP/PRICE/IC/DASH liên quan đã có nguồn chức năng trả hàng; các nhánh mở và ticket kỹ thuật không đóng tự động.


## Hóa đơn chính — Functional Baseline v1.0 giới hạn

| ID | Phụ thuộc | Trạng thái |
|---|---|---|
| DEP-INV-001 | Tạo hóa đơn, trạng thái, giá, thuế/phí, stock posting, số liệu tổng | Cơ sở tạo hóa đơn D80–131 chốt; thuế/phí, posting và tổng chi tiết còn mở |
| DEP-INV-002 | Thanh toán, chiết khấu, COD, cọc, công nợ, Sổ quỹ, Dashboard | Cơ sở D120–131 chốt; phân bổ và tích hợp còn mở, giữ BR-REV |
| DEP-INV-003 | Vận đơn, quản lý giao hàng, thời gian/địa chỉ/mã đối soát | Vòng đời chính và mốc xuất DEL đã chốt; nguồn địa chỉ, deadline, đối soát và nghiệm thu Pending |
| DEP-INV-004 | Đặt hàng, mã đặt hàng | BOOK-001/002/003 chốt giới hạn; liên kết nguồn/hóa đơn xác nhận D101–112; tích hợp API và giao hàng Pending |
| DEP-INV-005 | Trả hàng bán, hủy/hoàn tiền/hoàn tồn | Pending |
| DEP-INV-006 | RBAC, API, audit, concurrent updates, test | Pending |
| DEP-INV-007 | Menu ba chấm, bánh răng, trợ giúp, QR, mẫu xuất/in | Pending |
| DEP-INV-008 | Khách hàng và địa chỉ, SKU, bảng giá snapshot | Nguồn phụ thuộc; kiểm thử Pending |

| ID | Nội dung nhắc lại |
|---|---|
| REM-ORD-001 | Đặt hàng: cả 3 màn đã phân tích; REM-ORD-001 đóng việc chờ ảnh, dependency nghiệp vụ còn mở. |
| REM-ORD-002 | Đóng — Lịch sử thanh toán ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
| REM-ORD-003 | Đóng — Lịch sử chiết khấu ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
| REM-ORD-004 | + Tạo mới: đã phân tích cả ba mode; checkout UI và posting chi tiết Pending. |
| REM-ORD-005 | Menu ba chấm toolbar chưa có ảnh. |
| REM-ORD-006 | Khối giao hàng mở rộng chưa có ảnh. |

[Review](reviews/invoice-list-review-v1.0.md).


## Tạo hóa đơn — Functional Baseline v1.0 giới hạn

| ID | Phạm vi | Trạng thái |
|---|---|---|
| DEP-INV2-001 | Bán nhanh | Đóng phân tích, D80–101; checkout UI còn mở |
| DEP-INV2-002 | Icon, thêm mới hàng, KH đặt, lưu/khôi phục draft | Pending; vòng đời tab D102–110 đã xác nhận |
| DEP-INV2-003 | Customer, kênh, nhân viên, thời gian, quyền | Pending hợp đồng nguồn/RBAC; khách lẻ/công nợ cơ sở đã chốt |
| DEP-INV2-004 | Địa chỉ lấy/giao, kiện, vận đơn nội bộ | Đã chốt mốc xuất kho DEL-D54 và nguyên tắc chuyển hoàn DEL-D60–63; địa chỉ/kiện, ngoại lệ và integration Pending |
| DEP-INV2-005 | Giá, giảm giá, phí, COD, thanh toán, công nợ, posting | Cơ sở D111–131 đã xác nhận; allocation thực thu/phí, COD, cọc, nhiều phương thức, tiền thừa, sổ quỹ và tích hợp vẫn mở |
| DEP-INV2-006 | Phạm vi danh mục, chọn dòng trùng | D114 chốt matching; tie-break tương đương, giá mặc định dòng phụ, phạm vi danh mục còn mở |
| DEP-INV2-007 | Quyền/audit, precision, rounding, popup chi tiết, giảm dòng | Pending kỹ thuật; D119 làm tròn VND đã xác nhận |
| DEP-INV2-008 | Ngân hàng, QR, xác nhận tiền chuyển khoản | Pending form và tích hợp; quyền và cash không cần ngân hàng đã chốt |
| DEP-INV2-009 | Inventory posting, giá vốn tồn âm, atomicity/idempotency | Pending kỹ thuật, release gate; không tự post hai lần |

REM-ORD-004: hoàn thành phân tích ba mode; giữ checkout UI và nghiệp vụ chưa chốt trong DEP-INV2-005/008/009. REM-ORD-002/003 đóng do loại UI; REM-ORD-001 đã đóng chờ ảnh, xem DEP-BOOK còn mở; REM-ORD-005/006 vẫn Pending. [Spec](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) · [Final Review Hóa đơn](reviews/invoice-final-review-v1.0.md).

## Đặt hàng — BOOK-001 giới hạn

| ID | Phụ thuộc | Trạng thái |
|---|---|---|
| DEP-BOOK-001 | BOOK-002 tạo phiếu | Đã có baseline giới hạn; form thanh toán, ngày đặt, phí giao và tích hợp còn Pending |
| DEP-BOOK-002 | BOOK-003 xử lý đơn, vòng đời và trạng thái đầy đủ, x/y, kết thúc | Luồng chuyển toàn bộ chốt; vòng đời đầy đủ, x/y, Kết thúc và chuyển từng phần Pending |
| DEP-BOOK-003 | Gộp/hủy, phiếu đã nhận tiền/hóa đơn liên kết, hoàn tiền | Pending; không bật |
| DEP-BOOK-004 | Cọc, thực thu, phân bổ vào hóa đơn, Sổ quỹ, Dashboard | Hợp đồng D82–112 chốt giới hạn; hoàn cọc, cọc dư, chuyển từng phần, cutoff và nghiệm thu cọc qua kỳ, phân bổ phí/COD và tích hợp Pending |
| DEP-BOOK-005 | KH đặt theo trạng thái, đơn vị, nguồn dữ liệu | Pending; không giữ hàng, khả dụng không trừ KH đặt |
| DEP-BOOK-006 | Ngày giao, khu vực, mã vận đơn/hóa đơn, số ngày chờ | Pending nguồn |
| DEP-BOOK-007 | RBAC, concurrency, audit, API, nghiệm thu | Pending |
| DEP-BOOK-008 | Mẫu in/export, gear/help | Pending |

REM-ORD-001 cập nhật: cả ba màn đã phân tích; đóng nhắc chờ ảnh. Rà soát DEP-BOOK-001–008 trước Final Review Đơn hàng. REM-ORD-002/003 (hai tab Hóa đơn) vẫn đóng. [Review](reviews/booking-list-review-v1.0.md).

## Bổ sung sau Final Review Đặt hàng
- DEP-BOOK-009: chính sách sửa chưa lưu khi chuyển, thay đổi dữ liệu hóa đơn liên kết, xử lý nhiều tab cạnh tranh nguồn/cọc, idempotency — thiết kế/kiểm thử Pending.
- DEP-BOOK-010: mốc xuất Đã lấy hàng và mapping hóa đơn đã chốt DEL; mapping phiếu đặt/ngoại lệ còn Pending; phiếu đặt không phát sinh kho.
- DEP-BOOK-011: tiền thừa tiền mặt đã xác nhận riêng cho Đặt hàng; chuyển khoản dư, split tender, xác nhận tiền, UI checkout và hoàn tiền chưa chốt. Không tự mở rộng sang hóa đơn trực tiếp.
[Xem Final Review](reviews/booking-final-review-v1.0.md).

## Trả hàng bán — RET-001 v1.0 giới hạn
| ID | Phạm vi | Trạng thái |
|---|---|---|
| DEP-SRET-001 | RET-002 + Trả hàng, date edit, Giá nhập lại UI, chọn nguồn và thao tác | Đã có 6 ảnh, xác nhận luồng chính; hợp đồng ghi nhận, date edit, Giá nhập lại, eligibility và validation chi tiết Pending |
| DEP-SRET-002 | Trả nhanh, Hoàn tiền riêng | Pending; không bật |
| DEP-SRET-003 | Chuyển hoàn, vận đơn, mapping trạng thái, COD và phí ship | DEL chốt mapping hóa đơn và điều kiện hoàn tồn; tài chính, ghi nhận RET/chuyển hoàn, phí/COD Pending |
| DEP-SRET-004 | Lượng nguồn, cost xuất nhiều sự kiện, tồn âm, UOM, hàng hỏng | Quy tắc cơ sở đã chốt; xử lý chi tiết và nghiệm thu Inventory Pending |
| DEP-SRET-005 | Công nợ hóa đơn gốc, hoàn tiền còn lại, liability, thực chi, cọc phân bổ, cutoff | D60–67 chốt giới hạn; Sổ quỹ/Customer/Revenue integration Pending |
| DEP-SRET-006 | Phí trả, VAT, thu khác, phân bổ và làm tròn | Pending công thức chi tiết |
| DEP-SRET-007 | Vòng đời nhận hàng/hoàn tiền, hủy phiếu đã trả, sửa và sao chép | Pending state machine/reversal; không bật hành vi chưa chốt |
| DEP-SRET-008 | RBAC, audit, API, transaction, concurrency, idempotency | Pending kỹ thuật và nghiệm thu |
| DEP-SRET-009 | Export/in mẫu, gear/help | Pending |

DEP-DASH-003 và DEP-INV-005: đã có hợp đồng giới hạn về lượng, giá trị, restock, cấn nợ gốc, hoàn thực chi một lần theo SRET-D46–70; chưa đóng triển khai/nguồn, RET-002 đã có ảnh; posting, hủy và giao hàng vẫn Pending.
[Spec RET-001](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [Review](reviews/sales-return-list-review-v1.0.md)

## Bổ sung RET-002
- DEP-SRET-010: hàng đổi F7, thứ tự cấn nợ/đối soát mua mới, chênh hai chiều, hóa đơn mua mới/phiếu trả và chứng từ tài chính, allocation doanh thu, tồn kho hai vế, atomicity và lỗi một vế — Pending vì hợp đồng nghiệp vụ chưa xác nhận, không bật commit; không phụ thuộc vấn đề đính chính ảnh.
- DEP-SRET-011: in sau ghi nhận; Print/Cancel không đổi hoàn tất đã xác nhận; template, reprint và lỗi kỹ thuật Pending theo DEP-SRET-009. Ảnh 6 là giao dịch khác, chỉ minh họa in; không phải bản in của giao dịch đổi hàng ảnh 5. Đính chính bằng chứng ảnh đã đóng; không mở dependency về sai lệch số tiền.
- [Review tổng hợp](reviews/sales-return-consolidated-review-v0.2.md).

## Vận đơn — SHIP-001 v1.0 giới hạn

| ID | Phạm vi còn mở | Phụ thuộc |
|---|---|---|
| DEP-SHIP-01 | Vòng đời trạng thái, Khác, điều kiện chuyển/hủy, mapping hóa đơn và đơn đặt; mốc hoàn thành | DEL-D41–53 đã chốt vòng đời chính; hủy, guard ngoại lệ, mapping BOOK còn Pending |
| DEP-SHIP-02 | Thời điểm xuất kho, hoàn tồn khi chuyển hoàn, cost/negative inventory, chống trùng RET | DEL-D54–64 đã chốt mốc xuất/hoàn và chống trùng; cost thiếu/tồn âm/ngoại lệ/kiểm thử Pending |
| DEP-SHIP-03 | COD dự kiến, xác nhận thực thu, bàn giao tiền, đối soát nội bộ, phân bổ hàng/ship và cọc | DEL-D65–74 chốt nguyên tắc; custody/đối soát/phân bổ/kiểm thử Pending |
| DEP-SHIP-04 | Mã đối soát, tiền bồi hoàn, GTB Thu tiền; chỉ giữ Pending, không hiện cột hoạt động | Sổ quỹ — Pending |
| DEP-SHIP-05 | Cài đặt tab; dropdown Khác và trạng thái; thời gian giao và hoàn thành | Quản lý giao hàng/UI — Pending |
| DEP-SHIP-06 | Mẫu in, xác nhận đã in, menu export và mẫu file | Thiết lập/UI — Pending |
| DEP-SHIP-07 | Ma trận field/state/role, phân công nhân viên, API, audit, retry/concurrency | RBAC/Technical Design — Pending |
| DEP-SHIP-08 | Nguồn số kiện, đơn vị và tính chỉnh sửa thông tin kiện; dữ liệu phí người gửi/nhận, địa chỉ | Hóa đơn/Khách hàng — Pending |

Liên kết DEP-BOOK-010, DEP-SRET-003/004/005/007 và các dependency Hóa đơn/Inventory/COD. Mốc xuất kho và vòng đời chính đã chốt theo DEL; đối soát nội bộ vẫn Pending. [Review](reviews/shipment-final-review-v1.0.md).


## Quản lý giao hàng — DEL v1.0 giới hạn
| ID | Phụ thuộc còn mở | Trạng thái |
|---|---|---|
| DEP-DEL-01 | Guard chuyển trạng thái, hủy trước xuất, mapping hủy và BOOK, lịch sử ngoại lệ | Pending; luồng chính chốt |
| DEP-DEL-02 | Giữ hàng hóa đơn trước xuất, cost thiếu/tồn âm, lượng nhận thiếu/hỏng/mất, migration movement cũ | Inventory/Technical Design; mốc xuất đã chốt |
| DEP-DEL-03 | Thu COD từng phần, xác nhận thực thu, custody/bàn giao, đối soát, phân bổ fee/cọc, cutoff | Sổ quỹ; không tự phát sinh chứng từ chưa có hợp đồng |
| DEP-DEL-04 | Chuyển hoàn có tiền đã nhận, hoàn phí, cấn nợ, hàng đổi | Sổ quỹ/RET-002; Pending |
| DEP-DEL-05 | Deadline và điều kiện đóng cảnh báo thất bại, dropdown Khác, tab config, mẫu in/export | UI/SHIP; Pending chi tiết |
| DEP-DEL-06 | Quyền lượng/tiền/export, audit, concurrency/idempotency, API và nghiệm thu | RBAC/Technical Design; Pending |
| DEP-DEL-07 | GTB Thu tiền | Pending, không bật; carrier bồi hoàn đã loại khỏi báo cáo |
[BR-DEL](../04-business-rules/delivery-rules.md) · [Final Review Đơn hàng](reviews/orders-final-review-v1.0.md).


## Khách hàng — CUS v1.0 giới hạn
| ID | Phạm vi | Trạng thái |
|---|---|---|
| DEP-CUS-01 | Thu vượt nợ, credit, phân bổ chưa phân bổ, cấn trừ, net vs chi tiết | Pending Sổ quỹ |
| DEP-CUS-02 | Chứng từ thu/chi, hủy/đảo, kỳ, cutoff, COD/cọc, hoàn tiền/hàng đổi | Pending Sổ quỹ/RET; signed ledger/FIFO/target đã chốt |
| DEP-CUS-03 | Import template, export, in, trạng thái và xóa UI | Pending; không xóa thật hoặc import nợ |
| DEP-CUS-04 | Địa chỉ, địa chỉ mặc định UI, ngày sinh ngoại lệ, loại doanh nghiệp, MST | Pending chi tiết; snapshot đã chốt |
| DEP-CUS-05 | RBAC, privacy/retention, audit, API, idempotency và concurrency | Pending Technical Design |
| DEP-CUS-06 | Migration bảng giá/phạm vi nhóm cũ, quick-create, liên module | Không nhóm đã chốt; migration Pending |
| DEP-CUS-07 | Chiết khấu thanh toán và QR khách | EXCLUDED; không yêu cầu ảnh hoặc hợp đồng mới |

DEP-PRICE-007 không còn phụ thuộc nhóm khách. DEP-INV2-003, DEP-SRET-005, DEP-SHIP-08: nguồn Customer ID, nguyên tắc ledger, snapshot đã chốt; tích hợp, phân quyền và các trường hợp tài chính còn Pending.

## Nhân viên — EMP v1.0 giới hạn (cập nhật ưu tiên đối với các dependency nhân viên/RBAC cũ)

| ID | Nội dung | Trạng thái |
|---|---|---|
| DEP-EMP-01 | Auth, hash tham số, MFA, session, reset/recovery, rate-limit | Pending Technical Design; nguyên tắc D20–24,43–48 đã chốt |
| DEP-EMP-02 | Ma trận RBAC action/field/state/endpoint và catalog toàn dự án | Pending; Admin/Staff và deny-by-default đã chốt |
| DEP-EMP-03 | Migration profile/account/username, Employee ID lịch sử, snapshot, actor hệ thống | Pending; hợp đồng dùng chung đã chốt |
| DEP-EMP-04 | Last Admin atomic, invalidation, review gate khi kích hoạt, audit | Pending triển khai và kiểm thử |
| DEP-EMP-05 | PII/retention, UI chi tiết self-account, validation optional | Pending chi tiết |

DEP-DASH-008: đã xác định màn nhân viên; tích hợp chưa chạy. DEP-DASH-009, DEP-SHIP-07, DEP-DEL-06, DEP-CUS-05 và các dependency RBAC khác: nguyên tắc quyền nền đã chốt, mapping chi tiết vẫn Pending. [BR-EMP](../04-business-rules/employee-rules.md).

## Sổ quỹ — cập nhật 04/12/2026

[DEP-CASH-01–11 và cập nhật các dependency liên module](integrations/cashbook-integration-register.md). Các ghi chú “chờ Sổ quỹ” trước đây đã có hợp đồng chức năng cơ sở (CASH-D068–097), nhưng không tự động đóng DEP-BOOK-004, DEP-SRET-005/010, DEP-SHIP-03, DEP-DEL-03/04, DEP-CUS-01/02, DEP-INV2-005, DEP-SUP/IMP/RET khi còn thiếu triển khai, cutoff, credit, custody hoặc reversal. RET-002 vẫn Draft v0.2.

## Báo cáo cuối ngày

DEP-REPORT-001–008 và REM-REPORT-001–009 Pending theo [hợp đồng tích hợp](integrations/report-daily-integration-register.md) và [reference](../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md). BR-REV/BR-CASH không bị thay thế; các dependency nguồn chưa tự đóng.

## Báo cáo bán hàng — 05/12/2026

[DEP-RSALES-001–008](integrations/report-sales-integration-register.md), [REM-REPORT-010–022](../01-reference-analysis/bao-cao/ban-hang/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 5 màn chưa phân tích. Không đóng các gate cũ.

## Báo cáo đặt hàng — 05/12/2026

[DEP-RBOOK-001–008](integrations/report-booking-integration-register.md) · [REM-REPORT-023–033](../01-reference-analysis/bao-cao/dat-hang/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 4 màn chưa phân tích; không đóng các gate nguồn.

## Báo cáo hàng hóa — 05/12/2026

[DEP-RGOODS-001–008](integrations/report-goods-integration-register.md) · [REM-REPORT-034–049](../01-reference-analysis/bao-cao/hang-hoa/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 3 màn hình chưa phân tích; bốn UI trong Hàng hóa vẫn Pending. Không đóng các gate nguồn.

## Báo cáo khách hàng — 05/12/2026

[DEP-RCUST-001–008](integrations/report-customer-integration-register.md) · [REM-REPORT-050–064](../01-reference-analysis/bao-cao/khach-hang/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 2 màn chưa phân tích; không đóng gate nguồn.

## Báo cáo nhà cung cấp — 05/12/2026

[DEP-RSUP-001–008](integrations/report-supplier-integration-register.md) · [REM-REPORT-065–075](../01-reference-analysis/bao-cao/nha-cung-cap/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 1 màn chưa phân tích (Nhân viên). Không đóng các gate nguồn.

## Báo cáo nhân viên / MOD-REPORT — 05/12/2026

[DEP-REMP-001–006](integrations/report-employee-integration-register.md) và [REM-REPORT-076–085](../01-reference-analysis/bao-cao/nhan-vien/reference-notes.md) Pending. DEP-REPORT-008: coverage 7/7 hoàn tất; hạng mục ảnh/UI REM-REPORT-001–085 và dependency nguồn, RBAC, kỹ thuật vẫn mở. Các mốc coverage phía trên là lịch sử, không phải số màn còn thiếu hiện tại. [Final Review](reviews/reports/report-module-final-review-v1.0.md).

## System gate update — 05/12/2026

[System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md) mục 5: G01–G10 tiếp tục Pending theo phạm vi. Chốt cấm xuất âm không đóng DEP-DASH-004/DEP-IC-003/DEP-IMP-014 cho dữ liệu âm lịch sử. RET-002, allocation, COD, reversal, RBAC, cutoff và precision chưa đóng. Ảnh thiếu giữ Pending.

## Thiết lập Hàng hóa — 05/12/2026

[SGO-P01–10 và SGO-DEP-01–07](traceability/settings-goods-pending-v1.0.md). Không đóng gate hệ thống hoặc ảnh chưa cung cấp.

## Hợp nhất v1.1

- [Mẫu in — P01–P12 và phụ thuộc nguồn](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) vẫn Pending. Có mẫu không cấp quyền bật nghiệp vụ chứng từ.
- [11 nguồn Thiết lập cần thu hồi](traceability/settings-source-recovery-v1.1.md); đây là blocker hợp nhất và kiểm chứng, không thay trạng thái nghiệp vụ gốc.
- [Triage Pending hiện hành](../08-system-review/pending/System_Pending_Triage_v1.1.md): lớp phân loại, không thay đổi trạng thái gốc.
- [Hợp đồng liên module hiện hành](../08-system-review/System_Cross_Module_Contracts_v1.1.md), giữ nguyên G01–G10.


## Nguồn quyết định Thiết lập — vẫn mở

05/12/2026: [11 trang Thiết lập phục hồi](../01-reference-analysis/thiet-lap/recovered-v1.2/README.md); 765 đề xuất có xác nhận theo nhóm, chưa có văn bản từng đề xuất. Trạng thái SOURCE MISSING giữ nguyên; không thêm vào số màn baseline, không cấp mã mới, không đóng Pending.

## Chỉ mục v1.5 (snapshot lịch sử)

[07-management/pending-settings-register-v1.5.md](../09-archive/previous-versions/pending-settings-register-v1.5.md) · [08-system-review/reviews/System_Decision_Reconciliation_v1.4.md](../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md) · [08-system-review/recovery/Settings_Exact_Recovery_v1.3.md](../08-system-review/recovery/Settings_Exact_Recovery_v1.3.md). 8 trang thiếu nguyên văn (520 câu); 3 trang phục hồi nguyên văn. G01–G10 giữ nguyên. Các dòng v1.1/v1.2 nói 11 trang thiếu nguồn là lịch sử. Không đóng dependency chỉ vì bổ sung test hoặc mẫu in.

## Snapshot lịch sử v1.6 — 06/12/2026

39 Screen Spec Markdown (38 baseline giới hạn, 1 Draft RET-002); Thiết lập 8/13 có đặc tả chi tiết; 955/955 đã duyệt, 621 chi tiết, 90 tóm lược, 244 thiếu từng câu. 334 thiếu nguyên văn. [Báo cáo](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.6.md) · [Truy vết v1.6](../09-archive/previous-versions/settings-decision-trace-v1.6.md) · [Pending v1.6](../09-archive/previous-versions/pending-settings-register-v1.6.md) · [Danh mục tài liệu v1.6](../09-archive/previous-versions/System_Traceability_Catalog_v1.6.md). Các số liệu v1.5 trở về trước là snapshot lịch sử.

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Mua hàng | [SCR-SETTINGS-PURCHASE-001](../02-screen-specs/thiet-lap/mua-hang/SCR-SETTINGS-PURCHASE-001.md) | 35 | 7 |
| Đơn hàng | [SCR-SET-ORDER-001](../02-screen-specs/thiet-lap/don-hang/SCR-SET-ORDER-001.md) | 85 | 9 |
| Khách hàng | [SCR-SETTINGS-CUSTOMER-001](../02-screen-specs/thiet-lap/khach-hang/SCR-SETTINGS-CUSTOMER-001.md) | 66 | 5 |

## Snapshot lịch sử v1.7 — 06/12/2026

42 Screen Spec Markdown (41 baseline giới hạn, RET-002 Draft); Thiết lập 11/13 có đặc tả chi tiết; 955/955 đã duyệt, 805 chi tiết, 90 tóm lược, 60 thiếu từng câu. 150 thiếu nguyên văn. Các số liệu trước v1.7 là snapshot lịch sử. [Báo cáo v1.7](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.7.md) · [Truy vết hiện hành](../09-archive/previous-versions/settings-decision-trace-v1.7.md) · [Pending hiện hành](../09-archive/previous-versions/pending-settings-register-v1.7.md) · [Danh mục tài liệu](../09-archive/previous-versions/System_Traceability_Catalog_v1.7.md).

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Sổ quỹ | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | 68 | 8 |
| Giao hàng | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) | 52 | 6 |
| Thông tin cửa hàng | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) | 64 | 4 |

### Phạm vi áp dụng

- [Sổ quỹ](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md): Câu 06 và 57: không có ví điện tử mới; tổng quỹ = tiền mặt + số dư theo sổ của các tài khoản ngân hàng, gồm tài khoản ngừng hoạt động nếu còn dữ liệu. Quy tắc mapping thẻ và dữ liệu lịch sử P08 vẫn Pending; không tự xóa hoặc chuyển lịch sử. Câu 49: bắt buộc chọn tài khoản khi xác nhận thu/chi chuyển khoản mới. Câu 01/51 không mở rộng quyền cho Admin bổ sung khi gate owner/Admin chưa giải quyết.
- [Giao hàng](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md): Câu 05: luôn bật giao hàng; câu 10–19: mặc định Bán giao hàng tắt, chỉ tác động giao dịch mới. Câu 28–39: xác nhận thực nhận, hoàn tồn theo SKU đã xuất đủ điều kiện, không tự thu COD/hoàn tiền. Mốc xuất kho SFB và state machine Vận đơn vẫn áp dụng; PENDING-01–06 và G01/G04/G05 không đóng.
- [Thông tin cửa hàng](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md): Câu 47–56: một nguồn thông tin cửa hàng; không hồi tố người gửi vận đơn, không tự đồng bộ storefront. PENDING-03/04 về cách hiện logo và thông tin cửa hàng khi in lại giữ nguyên; quy tắc Mẫu in về dữ liệu chứng từ lịch sử không tự giải quyết snapshot nhận diện cửa hàng. Câu 05 địa chỉ truy cập chỉ đọc, không đổi tên miền.

## Bổ sung v1.8 — 06/12/2026

| Trang | Spec hiện hành | Quyết định | Pending gốc |
|---|---|---:|---:|
| Quản lý tiền tệ | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | 60 | 5 |
| Quản lý người dùng | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | 90 | 10 |

- [Quản lý tiền tệ](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md): Câu 02–10: chỉ VND. Câu 11–22: định dạng hiển thị 0–4 chữ số, mặc định 0. Câu 23–36: Decimal/Numeric, giá bán và thực thu/chi/công nợ/thanh toán VND nguyên; giá vốn nội bộ tối thiểu 6 chữ số thập phân, HALF_UP, bảo toàn tổng phân bổ. Precision/Scale chính xác, điểm làm tròn theo nghiệp vụ, cách định dạng mẫu in và tồn âm lịch sử vẫn cần giải quyết theo nguồn; không suy ra hợp đồng kỹ thuật hoàn chỉnh. Câu 48: không áp dụng cho số lượng, tỷ lệ, hệ số UOM.
- [Quản lý người dùng](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md): Câu 01–09, 26–48: một nguồn hồ sơ nhân viên/tài khoản, vòng đời tài khoản và thu hồi phiên; câu 49–60: chỉ Admin/Staff, không tạo vai trò tùy chỉnh, Admin bổ sung Pending (54/P09). Không mở rộng quyền chủ shop cho Admin bổ sung khi chưa giải quyết gate. Câu 63 giữ giới hạn Admin-only về giá. Câu 61–90: quyền nghiệp vụ, dữ liệu nhạy cảm, export độc lập, quyền own/others, backend enforcement và log; không vượt khóa sổ. Ma trận quyền kỹ thuật/mapping API P10 vẫn Pending.

Đóng thiếu văn bản nguồn của 2 trang (không phải đóng Pending nghiệp vụ); G01/G06/G07/G08 và các PENDING/Pxx liên quan giữ nguyên.
