# Phân loại Pending — v1.1

Đây là lớp triage độc lập, không đổi trạng thái bất kỳ mục gốc nào. Không phải đếm dependency duy nhất: dòng trích có thể lặp, chứa lịch sử hoặc trộn nhiều vấn đề. Phân loại bảo thủ theo dòng: B chặn **phạm vi có liên quan** (không chặn mọi phát triển); N không chặn phần đã đủ nguồn, nhưng không bật UI/nhánh chưa đủ bằng chứng; H lịch sử/ngoài phạm vi theo trạng thái gốc, không tự mở. Dòng thiếu căn cứ hoặc mixed được đưa B để xác minh; phân loại không là tuyên bố tất cả dòng còn mở. G01–G10 vẫn Pending.

Nguồn: [trích xuất lịch sử](System_Pending_Register_v1.0.md), [Hàng hóa](../../07-management/traceability/settings-goods-pending-v1.0.md), [Mẫu in](../../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md), [G01–G10](../System_Functional_Baseline_v1.0.md), [thiếu nguồn](../../07-management/traceability/settings-source-recovery-v1.1.md).

- B — chặn bật phạm vi liên quan; không tự đóng: 291 lượt dòng
- H — lịch sử/ngoài phạm vi; không tự mở: 6 lượt dòng
- N — không chặn phần đã đủ nguồn; chặn UI/nhánh tương ứng nếu cần: 142 lượt dòng

Mỗi mục bên dưới giữ nội dung trích, gồm các trạng thái gốc. Các mục ngoài register hoặc trong 11 nguồn thiếu chưa thể kiểm kê đầy đủ. Việc triage ở đây không đóng bất kỳ mục nào.

## B — chặn bật phạm vi liên quan; không tự đóng


**Nguồn:** [07-management/dependency-register.md](../../07-management/dependency-register.md)

- L5: Tất cả mục dưới đây đang **Pending**.
- L9: | DEP-DASH-001 | Đơn hàng | Vòng đời, bán hoàn tất, phân bổ giảm giá và làm tròn |
- L10: | DEP-DASH-002 | Thanh toán | COD, cọc, công nợ, thanh toán một phần và giao dịch đủ điều kiện |
- L11: | DEP-DASH-003 | Trả hàng | Hoàn tiền, giảm nghĩa vụ, lượng trả, chống giảm trừ trùng |
- L12: | DEP-DASH-004 | Kho | Giá vốn khi tồn âm, nhập bù và điều chỉnh giá vốn |
- L13: | DEP-DASH-005 | Kho | Trừ kho, hoàn kho, điều chỉnh và đơn vị tính |
- L14: | DEP-DASH-006 | Hàng hóa | SKU, phân loại, đơn vị cơ sở, ngừng kinh doanh |
- L15: | DEP-DASH-007 | Khách hàng | Định danh và gán lại giao dịch khách lẻ |
- L16: | DEP-DASH-008 | Nhân viên | Màn hình chi tiết nhân viên |
- L17: | DEP-DASH-009 | RBAC | Ma trận quyền và lọc dữ liệu nhạy cảm trong feed |
- L18: | DEP-DASH-010 | Activity System | Danh mục, thời điểm tạo, sự kiện hệ thống và định dạng thời gian |
- L19: | DEP-DASH-011 | Báo cáo | Cuối kỳ, cùng kỳ tháng trước, kỳ trước âm |
- L21: | DEP-DASH-013 | Technical Design | API, cache, auto refresh và thời gian phản hồi |
- L22: | DEP-DASH-014 | Báo cáo | Xếp hạng giá trị 0, âm và đồng hạng |
- L23: | DEP-DASH-015 | Kho | Phạm vi bộ đếm SKU ngừng kinh doanh, tổng lượng tồn có dấu và thiếu giá vốn |
- L29: | DEP-IC-001 | SCR-IC-002 | Snapshot tồn đối chiếu/phiên bản khi chọn, kiểm lại nếu đổi; thiết kế lưu phiên bản | Baseline logic; kỹ thuật pending |
- L30: | DEP-IC-002 | SCR-IC-002 | Ít nhất một SKU, kiểm hết, hợp lệ, xác nhận; quyền/định giá/commit phụ thuộc | Baseline logic; tích hợp pending |
- L31: | DEP-IC-003 | Inventory | Giá vốn khi tồn âm | Pending |
- L33: | DEP-IC-005 | Inventory | Cảnh báo, kiểm lại, xác nhận phiên bản mới; kiểm tra nguyên tử tại commit | Baseline logic; kỹ thuật pending |
- L34: | DEP-IC-006 | Hàng hóa | Tạo phiếu khi chỉnh tồn | Pending |
- L35: | DEP-IC-007 | Hàng hóa | Chứng từ và giá vốn tồn đầu | Pending |
- L36: | DEP-IC-008 | Hàng hóa | Điều hướng chi tiết SKU | Pending |
- L37: | DEP-IC-009 | Nhân viên | Người tạo/cân bằng | Pending |
- L38: | DEP-IC-010 | RBAC | Permission Code và ma trận | Pending |
- L39: | DEP-IC-011 | Activity | Danh mục và nội dung sự kiện | Pending |
- L43: | DEP-IC-015 | Technical Design | Nguyên tử, đồng thời, chống trùng | Pending |
- L45: | DEP-IC-017 | Stocktake Calculation | Tổng giá trị lệch có dấu = Σ ΔQ × giá vốn Inventory | Closed công thức — IC-DEC-22; định giá DEP-IC-003 |
- L47: | DEP-IC-019 | SCR-IC-002 | Cho kiểm SKU ngừng kinh doanh còn tồn, cảnh báo; SKU không còn tồn chưa chốt | Partial |
- L48: | DEP-IC-020 | Audit History | Truy xuất audit ghi chú | Pending |
- L50: DEP-IC-003 ↔ DEP-DASH-004; DEP-IC-001/002/005 ↔ DEP-DASH-005; DEP-IC-008 ↔ DEP-DASH-006; DEP-IC-010 ↔ DEP-DASH-009; DEP-IC-011 ↔ DEP-DASH-010; DEP-IC-014 ↔ DEP-DASH-012; DEP-IC-015 ↔ DEP-DASH-013. Không đánh dấu đóng chỉ vì đã chốt danh sách.
- L51: Các quyết định IC-DEC-01–25 thay thế câu hỏi OQ-ICC dự thảo. Không đóng dependency tích hợp chỉ vì chốt hành vi.
- L58: | DEP-IC-021 | Đơn hàng | Khách đặt trong gợi ý | Pending |
- L60: | DEP-IC-023 | Import XLSX | Contract hai cột và validation đã chốt; mẫu gốc, sheet/mapping, giới hạn, dòng trắng | Partial — kiểm chứng mẫu pending |
- L61: | DEP-IC-024 | Product | Form tạo SKU, ĐVT và độ chính xác, quy đổi | Pending |
- L64: Crosswalk mã tạm trong ZIP dựng lại: DEP-IC-01→021; 02→022; 03→023; 04→003/017; 05→004; 06→010; 07→016; 08→012/013/023/025. Giữ mã 3 chữ số của baseline gốc. Mẫu xuất (012) khác mẫu nhập (023).
- L69: Nguồn: \[SCR-PRODUCT-001\] (../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) mục 18.1; giữ các ID Product đã có. DEP-DASH-005/006 và DEP-IC-006/007/008/024 chỉ Partial về hợp đồng Product, chưa đóng tích hợp.
- L73: | PRD-DEP-01 | Partial | Đã đối chiếu baseline; chứng từ tồn đầu tương lai, SKU nhiều biến thể từ Kiểm kho, nguồn tồn/giá vốn, định giá tồn âm, tính nguyên tử |
- L74: | PRD-DEP-02 | Partial | Mô hình và công thức đã chốt; nhận diện đơn vị, barcode/mã, độ chính xác, giới hạn, tổng không tương thích, cách đếm mã hàng |
- L75: | PRD-DEP-03 | Partial | Thuật toán dự báo đã chốt; nguồn Sales/Return, đủ dữ liệu, phạm vi cha, preset và KPI |
- L76: | PRD-DEP-04 | Pending | RBAC, mở chứng từ, mẫu/encoding/phạm vi export |
- L77: | PRD-DEP-05 | Closed phạm vi màn hình | Bỏ âm lịch/loyalty trong màn này; không kết luận thay module khác |
- L78: | PRD-DEP-06 | Pending từng chức năng | Ảnh/hành vi UI còn thiếu; không bắt buộc người dùng thử dữ liệu thật |
- L79: | PRD-DEP-10 | Deferred | Xóa, quyết định 52–53 |
- L80: | PRD-DEP-11 | Deferred | Ngừng/kích hoạt thực tế; giữ nguyên tắc lịch sử DEC-21/22 |
- L81: | PRD-DEP-12 | Deferred | In tem mã |
- L82: | PRD-DEP-13 | Partial | Đích copy đã chốt; chi tiết kế thừa và atomic multi-SKU chưa chốt |
- L83: | PRD-DEP-14 | Partial | Quy đổi/tổ hợp/tồn đầu đã chốt; giới hạn, độ chính xác, mã đơn vị và integration |
- L84: | PRD-DEP-15 | Partial | Whitelist chốt; quyền/phạm vi đích, xem trước, xung đột/rollback |
- L85: | PRD-DEP-16 | Pending | Master data nhóm/brand/vị trí, Pricing, nguồn NCC, validation |
- L86: | PRD-DEP-17 | Partial / Deferred mutation | Chọn qua trang chốt; parent/child selection chi tiết, bulk action chưa bật |
- L87: | PRD-DEP-18 | Deferred | Icon, dropdown và các ảnh/hành vi không đủ dữ liệu |
- L93: | DEP-PRICE-001 | Product | Dòng bán được và đơn vị đã chốt; định danh API, độ chính xác, hiển thị tồn theo đơn vị, PRD-DEP-02/14 | Partial |
- L94: | DEP-PRICE-002 | Inventory/Nhập hàng | D52 quy đổi đã chốt; nguồn giá vốn/nhập cuối, tồn âm, tính hợp lệ nguồn còn mở | Partial |
- L95: | DEP-PRICE-003 | Pricing | D41–44 thành viên, giá khởi tạo, bảng rỗng đã chốt; gỡ membership, atomicity thêm thành viên và nguồn giá chưa có cần thiết kế | Partial |
- L96: | DEP-PRICE-004 | Technical | D45–46 scope mọi trang và không ghi khi lỗi đã chốt; transaction, retry, concurrency, idempotency còn mở | Partial |
- L98: | DEP-PRICE-006 | Pricing/Product | D49–50/53 snapshot và nguồn chung form đã chốt; contract form/save, schema và quyền giá còn mở | Partial |
- L99: | DEP-PRICE-007 | Bán hàng | D51 preview/confirm đã chốt; giỏ có hàng ngoài membership, tái kiểm tra hiệu lực và người tạo (không nhóm khách), snapshot dòng đơn | Partial |
- L100: | DEP-PRICE-008 | RBAC/Audit | Ma trận quyền, xem giá vốn/nhập cuối, lưu và truy xuất audit, bulk | Pending |
- L102: | DEP-PRICE-010 | Product | D55 nguyên tắc inactive đã chốt; không bật thao tác đổi trạng thái Product | Partial / Deferred mutation |
- L103: | DEP-PRICE-011 | Technical/UI | Esc, lỗi/xung đột inline, timezone/biên thời gian, schema/API, Figma, kiểm thử tích hợp | Pending |
- L111: | DEP-SUP-001 | Nhập hàng | Nguồn giá trị phải trả/hoàn thành, ngày ghi nhận, lịch sử, thanh toán ngay và chống trùng. | Partial |
- L112: | DEP-SUP-002 | Trả hàng nhập | Giá trị trả, ngày ghi nhận, nợ/hoàn tiền, lịch sử. | Partial |
- L113: | DEP-SUP-003 | Sổ quỹ | Phiếu chi liên kết thanh toán, quỹ/tài khoản, đối soát, hủy. | Blocked |
- L114: | DEP-SUP-004 | Ledger công nợ | Số dư đầu kỳ, replay, thứ tự, giao dịch hợp lệ, reversal/hủy, audit. | Pending |
- L115: | DEP-SUP-005 | Công nợ âm | Ứng trước/hoàn tiền, giảm nợ vượt số dư, hiển thị/lọc. | Deferred/Pending |
- L116: | DEP-SUP-006 | Chiết khấu | Cap/điều kiện, phân bổ phiếu và hạch toán. | Pending |
- L117: | DEP-SUP-007 | RBAC | Quyền trường nhạy cảm, xem nợ, nhập/xuất, ba thao tác tài chính. | Pending |
- L118: | DEP-SUP-008 | Import | File mẫu chính thức, mapping/identity/duplicate, lỗi ghi, giới hạn. | Partial |
- L119: | DEP-SUP-009 | Export | Hai mẫu xuất công nợ, phạm vi dữ liệu, xuất lịch sử phiếu. | Pending |
- L120: | DEP-SUP-010 | Nhóm NCC | Normalization tên, sửa/xóa nhóm, hành vi sau tạo. | Partial |
- L121: | DEP-SUP-011 | UI/Technical | Mã tự sinh, validation cụ thể, responsive, concurrency/idempotency/atomicity, thời gian và timezone. | Pending |
- L123: | DEP-SUP-013 | Nhập hàng/Product | Hợp đồng modal chọn NCC, định danh và nguồn liên kết nhà cung cấp. | Partial |
- L125: D36/37 và công thức logic D59–62 đã chốt; không đánh dấu nguồn mua/trả, Sổ quỹ, RBAC hoặc Technical Design đã hoàn thành. Liên kết \[BR NCC\] (../04-business-rules/supplier-rules.md); DEP-PRICE-002 và DEP-DASH-004/DEP-IC-003 vẫn mở, NCC không chốt giá nhập cuối hoặc định giá tồn âm.
- L131: | DEP-IMP-001 | IMP-002 | Form lập phiếu, trạng thái draft/receive, ngày nhập/ghi sổ, mã, snapshot, copy trường, SKU/NCC inactive. | Pending |
- L132: | DEP-IMP-002 | Inventory/Product | Quy đổi đơn vị cơ sở, precision, giá vốn nhập, zero cost, tồn âm/backdate; DEP-DASH-004/DEP-IC-003. | Pending |
- L133: | DEP-IMP-003 | Pricing | Giá nhập cuối, nguồn valid và quy đổi; DEP-PRICE-002. | Pending |
- L134: | DEP-IMP-004 | NCC/Sổ quỹ | Giá phải trả phiếu, tiền trả/chiết khấu, giảm giá, chi phí, tax nếu scope; sổ nợ có dấu, phiếu chi không trùng; SUP-R30–32. | Pending |
- L135: | DEP-IMP-005 | Trả hàng nhập | Lượng đủ điều kiện, link phiếu trả, trả nhiều lần, hoàn tồn/cost/nợ/refund. | Pending |
- L136: | DEP-IMP-006 | List totals | Cần trả NCC và hàng tổng, phân biệt phiếu và nợ toàn NCC, trạng thái được cộng; quy tắc count/tổng lượng. | Pending |
- L137: | DEP-IMP-007 | UI ảnh chưa có | Export dropdown, Thiết lập giá, icon thẻ, detail draft/cancelled; gear/help. | Pending — không bật phần chưa chốt |
- L139: | DEP-IMP-009 | Export/Print | Loại file, mẫu cột/sheet, mẫu chứng từ, in tem. | Partial — XLSX/CSV chốt, mẫu/tem pending |
- L140: | DEP-IMP-010 | RBAC/Audit | Permission codes, quyền xem tiền, ghi chú, thao tác, kiểm đích NCC/SKU. | Pending |
- L141: | DEP-IMP-011 | Technical Design | Atomicity, chống gửi trùng, concurrent updates, ID/snapshot/queries, audit. | Pending |
- L142: | DEP-IMP-012 | Search/UI | Matching cùng dòng hay khác dòng, debounce, cỡ trang selection, collapse sidebar, responsive và navigation. | Pending |
- L150: | DEP-IMP-013 | Công thức và 42 quyết định IMP2-D, liên quan DEP-IMP-001–006 | Confirmed chức năng; tích hợp chưa nghiệm thu |
- L151: | DEP-IMP-014 | Tồn âm/hồi tố, độ chính xác, giá trị nhập và nguồn giá cuối | Pending; không đóng DEP-PRICE-002, DEP-IC-003 |
- L152: | DEP-IMP-015 | Ledger, phiếu chi, quỹ, posting atomic, RBAC | Pending; không đóng DEP-SUP-003/004 |
- L153: | DEP-IMP-016 | Ảnh popup, icon, import mẫu, chi phí/thuế, trả/hủy | Pending / Deferred |
- L162: | DEP-IMP-001 | Form, DRAFT/RECEIVED, mã, ngày, snapshot và yêu cầu NCC/SKU hợp lệ | Hành vi copy chi tiết, lịch hồi tố, API |
- L163: | DEP-IMP-002 / DEP-IMP-014 / DEP-IC-003 / DEP-DASH-004 | Lượng cơ bản, giá vốn bình quân gia quyền tồn không âm, giá ròng, hàng tặng; chặn post tồn âm | Định giá tồn âm, nhập bù, precision/giới hạn số, replay, kiểm thử |
- L164: | DEP-IMP-003 / DEP-PRICE-002 | Giá nhập cuối ròng theo SKU cơ bản, zero khác null, quy đổi; giá bán không tự đổi | Hợp đồng nguồn API, invalid/reversal, Trả hàng nhập và định giá tồn âm |
- L165: | DEP-IMP-004 / DEP-IMP-015 / DEP-SUP-003/004 | P, M, P−M; ledger có dấu; một phiếu chi nếu M>0; atomicity | Sổ quỹ, đối soát, ngày ghi sổ, số dư đầu kỳ, hủy/refund, RBAC, API |
- L166: | DEP-IMP-006 | P trước trả, hàng tổng chỉ RECEIVED trong toàn bộ tập lọc | Kiểm thử truy vấn/hiệu năng; allocation thanh toán riêng phiếu |
- L167: | DEP-IMP-005/007/008/009/010/011/012/016 | Các quyết định giữ Pending được bảo toàn | Trả hàng nhập, ảnh thiếu, in/export mẫu, hủy RECEIVED, phân quyền, kỹ thuật |
- L175: | DEP-RET-001 | Nguồn RECEIVED, snapshot, lũy kế, giá trị, giới hạn tồn | Chốt chức năng; API và test Pending |
- L176: | DEP-RET-002 | Xuất cost hiện tại, variance, tồn âm, hồi tố | Chốt nguyên tắc; tồn âm/hồi tố/variance accounting Pending |
- L177: | DEP-RET-003 | Cấn NCC, refund thực tế, signed ledger, Sổ quỹ | Chốt phạm vi D≥0 và nhận đủ; receivable, reversal, quỹ, opening balance Pending |
- L178: | DEP-RET-004 | Hủy hoàn thành, trả không nguồn, NCC inactive | Pending, không bật |
- L179: | DEP-RET-005 | Inline, popup, mẫu import/export/in, icon, options | Pending các chi tiết chưa xác minh |
- L180: | DEP-RET-006 | RBAC, transaction, idempotency, concurrency, audit, precision | Pending kỹ thuật, release gate |
- L181: | DEP-RET-007 | Dashboard activity mapping, search matching và reporting | Pending tích hợp |
- L183: Nguồn: \[SCR-PUR-RET-002\] (../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md); \[Final Review\] (../07-management/purchase-final-review-v1.0.md). DEP-IMP-005/016 và DEP-SUP/PRICE/IC/DASH liên quan đã có nguồn chức năng trả hàng; các nhánh mở và ticket kỹ thuật không đóng tự động.
- L190: | DEP-INV-001 | Tạo hóa đơn, trạng thái, giá, thuế/phí, stock posting, số liệu tổng | Cơ sở tạo hóa đơn D80–131 chốt; thuế/phí, posting và tổng chi tiết còn mở |
- L191: | DEP-INV-002 | Thanh toán, chiết khấu, COD, cọc, công nợ, Sổ quỹ, Dashboard | Cơ sở D120–131 chốt; phân bổ và tích hợp còn mở, giữ BR-REV |
- L192: | DEP-INV-003 | Vận đơn, quản lý giao hàng, thời gian/địa chỉ/mã đối soát | Vòng đời chính và mốc xuất DEL đã chốt; nguồn địa chỉ, deadline, đối soát và nghiệm thu Pending |
- L193: | DEP-INV-004 | Đặt hàng, mã đặt hàng | BOOK-001/002/003 chốt giới hạn; liên kết nguồn/hóa đơn xác nhận D101–112; tích hợp API và giao hàng Pending |
- L194: | DEP-INV-005 | Trả hàng bán, hủy/hoàn tiền/hoàn tồn | Pending |
- L195: | DEP-INV-006 | RBAC, API, audit, concurrent updates, test | Pending |
- L196: | DEP-INV-007 | Menu ba chấm, bánh răng, trợ giúp, QR, mẫu xuất/in | Pending |
- L197: | DEP-INV-008 | Khách hàng và địa chỉ, SKU, bảng giá snapshot | Nguồn phụ thuộc; kiểm thử Pending |
- L215: | DEP-INV2-001 | Bán nhanh | Đóng phân tích, D80–101; checkout UI còn mở |
- L216: | DEP-INV2-002 | Icon, thêm mới hàng, KH đặt, lưu/khôi phục draft | Pending; vòng đời tab D102–110 đã xác nhận |
- L217: | DEP-INV2-003 | Customer, kênh, nhân viên, thời gian, quyền | Pending hợp đồng nguồn/RBAC; khách lẻ/công nợ cơ sở đã chốt |
- L218: | DEP-INV2-004 | Địa chỉ lấy/giao, kiện, vận đơn nội bộ | Đã chốt mốc xuất kho DEL-D54 và nguyên tắc chuyển hoàn DEL-D60–63; địa chỉ/kiện, ngoại lệ và integration Pending |
- L219: | DEP-INV2-005 | Giá, giảm giá, phí, COD, thanh toán, công nợ, posting | Cơ sở D111–131 đã xác nhận; allocation thực thu/phí, COD, cọc, nhiều phương thức, tiền thừa, sổ quỹ và tích hợp vẫn mở |
- L220: | DEP-INV2-006 | Phạm vi danh mục, chọn dòng trùng | D114 chốt matching; tie-break tương đương, giá mặc định dòng phụ, phạm vi danh mục còn mở |
- L221: | DEP-INV2-007 | Quyền/audit, precision, rounding, popup chi tiết, giảm dòng | Pending kỹ thuật; D119 làm tròn VND đã xác nhận |
- L222: | DEP-INV2-008 | Ngân hàng, QR, xác nhận tiền chuyển khoản | Pending form và tích hợp; quyền và cash không cần ngân hàng đã chốt |
- L223: | DEP-INV2-009 | Inventory posting, giá vốn tồn âm, atomicity/idempotency | Pending kỹ thuật, release gate; không tự post hai lần |
- L231: | DEP-BOOK-001 | BOOK-002 tạo phiếu | Đã có baseline giới hạn; form thanh toán, ngày đặt, phí giao và tích hợp còn Pending |
- L232: | DEP-BOOK-002 | BOOK-003 xử lý đơn, vòng đời và trạng thái đầy đủ, x/y, kết thúc | Luồng chuyển toàn bộ chốt; vòng đời đầy đủ, x/y, Kết thúc và chuyển từng phần Pending |
- L233: | DEP-BOOK-003 | Gộp/hủy, phiếu đã nhận tiền/hóa đơn liên kết, hoàn tiền | Pending; không bật |
- L234: | DEP-BOOK-004 | Cọc, thực thu, phân bổ vào hóa đơn, Sổ quỹ, Dashboard | Hợp đồng D82–112 chốt giới hạn; hoàn cọc, cọc dư, chuyển từng phần, cutoff và nghiệm thu cọc qua kỳ, phân bổ phí/COD và tích hợp Pending |
- L235: | DEP-BOOK-005 | KH đặt theo trạng thái, đơn vị, nguồn dữ liệu | Pending; không giữ hàng, khả dụng không trừ KH đặt |
- L236: | DEP-BOOK-006 | Ngày giao, khu vực, mã vận đơn/hóa đơn, số ngày chờ | Pending nguồn |
- L237: | DEP-BOOK-007 | RBAC, concurrency, audit, API, nghiệm thu | Pending |
- L238: | DEP-BOOK-008 | Mẫu in/export, gear/help | Pending |
- L243: - DEP-BOOK-009: chính sách sửa chưa lưu khi chuyển, thay đổi dữ liệu hóa đơn liên kết, xử lý nhiều tab cạnh tranh nguồn/cọc, idempotency — thiết kế/kiểm thử Pending.
- L244: - DEP-BOOK-010: mốc xuất Đã lấy hàng và mapping hóa đơn đã chốt DEL; mapping phiếu đặt/ngoại lệ còn Pending; phiếu đặt không phát sinh kho.
- L245: - DEP-BOOK-011: tiền thừa tiền mặt đã xác nhận riêng cho Đặt hàng; chuyển khoản dư, split tender, xác nhận tiền, UI checkout và hoàn tiền chưa chốt. Không tự mở rộng sang hóa đơn trực tiếp.
- L251: | DEP-SRET-001 | RET-002 + Trả hàng, date edit, Giá nhập lại UI, chọn nguồn và thao tác | Đã có 6 ảnh, xác nhận luồng chính; hợp đồng ghi nhận, date edit, Giá nhập lại, eligibility và validation chi tiết Pending |
- L252: | DEP-SRET-002 | Trả nhanh, Hoàn tiền riêng | Pending; không bật |
- L253: | DEP-SRET-003 | Chuyển hoàn, vận đơn, mapping trạng thái, COD và phí ship | DEL chốt mapping hóa đơn và điều kiện hoàn tồn; tài chính, ghi nhận RET/chuyển hoàn, phí/COD Pending |
- L254: | DEP-SRET-004 | Lượng nguồn, cost xuất nhiều sự kiện, tồn âm, UOM, hàng hỏng | Quy tắc cơ sở đã chốt; xử lý chi tiết và nghiệm thu Inventory Pending |
- L255: | DEP-SRET-005 | Công nợ hóa đơn gốc, hoàn tiền còn lại, liability, thực chi, cọc phân bổ, cutoff | D60–67 chốt giới hạn; Sổ quỹ/Customer/Revenue integration Pending |
- L256: | DEP-SRET-006 | Phí trả, VAT, thu khác, phân bổ và làm tròn | Pending công thức chi tiết |
- L257: | DEP-SRET-007 | Vòng đời nhận hàng/hoàn tiền, hủy phiếu đã trả, sửa và sao chép | Pending state machine/reversal; không bật hành vi chưa chốt |
- L258: | DEP-SRET-008 | RBAC, audit, API, transaction, concurrency, idempotency | Pending kỹ thuật và nghiệm thu |
- L259: | DEP-SRET-009 | Export/in mẫu, gear/help | Pending |
- L261: DEP-DASH-003 và DEP-INV-005: đã có hợp đồng giới hạn về lượng, giá trị, restock, cấn nợ gốc, hoàn thực chi một lần theo SRET-D46–70; chưa đóng triển khai/nguồn, RET-002 đã có ảnh; posting, hủy và giao hàng vẫn Pending.
- L265: - DEP-SRET-010: hàng đổi F7, thứ tự cấn nợ/đối soát mua mới, chênh hai chiều, hóa đơn mua mới/phiếu trả và chứng từ tài chính, allocation doanh thu, tồn kho hai vế, atomicity và lỗi một vế — Pending vì hợp đồng nghiệp vụ chưa xác nhận, không bật commit; không phụ thuộc vấn đề đính chính ảnh.
- L266: - DEP-SRET-011: in sau ghi nhận; Print/Cancel không đổi hoàn tất đã xác nhận; template, reprint và lỗi kỹ thuật Pending theo DEP-SRET-009. Ảnh 6 là giao dịch khác, chỉ minh họa in; không phải bản in của giao dịch đổi hàng ảnh 5. Đính chính bằng chứng ảnh đã đóng; không mở dependency về sai lệch số tiền.
- L273: | DEP-SHIP-01 | Vòng đời trạng thái, Khác, điều kiện chuyển/hủy, mapping hóa đơn và đơn đặt; mốc hoàn thành | DEL-D41–53 đã chốt vòng đời chính; hủy, guard ngoại lệ, mapping BOOK còn Pending |
- L274: | DEP-SHIP-02 | Thời điểm xuất kho, hoàn tồn khi chuyển hoàn, cost/negative inventory, chống trùng RET | DEL-D54–64 đã chốt mốc xuất/hoàn và chống trùng; cost thiếu/tồn âm/ngoại lệ/kiểm thử Pending |
- L275: | DEP-SHIP-03 | COD dự kiến, xác nhận thực thu, bàn giao tiền, đối soát nội bộ, phân bổ hàng/ship và cọc | DEL-D65–74 chốt nguyên tắc; custody/đối soát/phân bổ/kiểm thử Pending |
- L276: | DEP-SHIP-04 | Mã đối soát, tiền bồi hoàn, GTB Thu tiền; chỉ giữ Pending, không hiện cột hoạt động | Sổ quỹ — Pending |
- L277: | DEP-SHIP-05 | Cài đặt tab; dropdown Khác và trạng thái; thời gian giao và hoàn thành | Quản lý giao hàng/UI — Pending |
- L278: | DEP-SHIP-06 | Mẫu in, xác nhận đã in, menu export và mẫu file | Thiết lập/UI — Pending |
- L279: | DEP-SHIP-07 | Ma trận field/state/role, phân công nhân viên, API, audit, retry/concurrency | RBAC/Technical Design — Pending |
- L280: | DEP-SHIP-08 | Nguồn số kiện, đơn vị và tính chỉnh sửa thông tin kiện; dữ liệu phí người gửi/nhận, địa chỉ | Hóa đơn/Khách hàng — Pending |
- L282: Liên kết DEP-BOOK-010, DEP-SRET-003/004/005/007 và các dependency Hóa đơn/Inventory/COD. Mốc xuất kho và vòng đời chính đã chốt theo DEL; đối soát nội bộ vẫn Pending. \[Review\] (../07-management/shipment-final-review-v1.0.md).
- L288: | DEP-DEL-01 | Guard chuyển trạng thái, hủy trước xuất, mapping hủy và BOOK, lịch sử ngoại lệ | Pending; luồng chính chốt |
- L289: | DEP-DEL-02 | Giữ hàng hóa đơn trước xuất, cost thiếu/tồn âm, lượng nhận thiếu/hỏng/mất, migration movement cũ | Inventory/Technical Design; mốc xuất đã chốt |
- L290: | DEP-DEL-03 | Thu COD từng phần, xác nhận thực thu, custody/bàn giao, đối soát, phân bổ fee/cọc, cutoff | Sổ quỹ; không tự phát sinh chứng từ chưa có hợp đồng |
- L291: | DEP-DEL-04 | Chuyển hoàn có tiền đã nhận, hoàn phí, cấn nợ, hàng đổi | Sổ quỹ/RET-002; Pending |
- L292: | DEP-DEL-05 | Deadline và điều kiện đóng cảnh báo thất bại, dropdown Khác, tab config, mẫu in/export | UI/SHIP; Pending chi tiết |
- L293: | DEP-DEL-06 | Quyền lượng/tiền/export, audit, concurrency/idempotency, API và nghiệm thu | RBAC/Technical Design; Pending |
- L294: | DEP-DEL-07 | GTB Thu tiền | Pending, không bật; carrier bồi hoàn đã loại khỏi báo cáo |
- L301: | DEP-CUS-01 | Thu vượt nợ, credit, phân bổ chưa phân bổ, cấn trừ, net vs chi tiết | Pending Sổ quỹ |
- L302: | DEP-CUS-02 | Chứng từ thu/chi, hủy/đảo, kỳ, cutoff, COD/cọc, hoàn tiền/hàng đổi | Pending Sổ quỹ/RET; signed ledger/FIFO/target đã chốt |
- L303: | DEP-CUS-03 | Import template, export, in, trạng thái và xóa UI | Pending; không xóa thật hoặc import nợ |
- L304: | DEP-CUS-04 | Địa chỉ, địa chỉ mặc định UI, ngày sinh ngoại lệ, loại doanh nghiệp, MST | Pending chi tiết; snapshot đã chốt |
- L305: | DEP-CUS-05 | RBAC, privacy/retention, audit, API, idempotency và concurrency | Pending Technical Design |
- L306: | DEP-CUS-06 | Migration bảng giá/phạm vi nhóm cũ, quick-create, liên module | Không nhóm đã chốt; migration Pending |
- L309: DEP-PRICE-007 không còn phụ thuộc nhóm khách. DEP-INV2-003, DEP-SRET-005, DEP-SHIP-08: nguồn Customer ID, nguyên tắc ledger, snapshot đã chốt; tích hợp, phân quyền và các trường hợp tài chính còn Pending.
- L315: | DEP-EMP-01 | Auth, hash tham số, MFA, session, reset/recovery, rate-limit | Pending Technical Design; nguyên tắc D20–24,43–48 đã chốt |
- L316: | DEP-EMP-02 | Ma trận RBAC action/field/state/endpoint và catalog toàn dự án | Pending; Admin/Staff và deny-by-default đã chốt |
- L317: | DEP-EMP-03 | Migration profile/account/username, Employee ID lịch sử, snapshot, actor hệ thống | Pending; hợp đồng dùng chung đã chốt |
- L318: | DEP-EMP-04 | Last Admin atomic, invalidation, review gate khi kích hoạt, audit | Pending triển khai và kiểm thử |
- L319: | DEP-EMP-05 | PII/retention, UI chi tiết self-account, validation optional | Pending chi tiết |
- L321: DEP-DASH-008: đã xác định màn nhân viên; tích hợp chưa chạy. DEP-DASH-009, DEP-SHIP-07, DEP-DEL-06, DEP-CUS-05 và các dependency RBAC khác: nguyên tắc quyền nền đã chốt, mapping chi tiết vẫn Pending. \[BR-EMP\] (../04-business-rules/employee-rules.md).
- L325: \[DEP-CASH-01–11 và cập nhật các dependency liên module\] (../07-management/cashbook-integration-register.md). Các ghi chú “chờ Sổ quỹ” trước đây đã có hợp đồng chức năng cơ sở (CASH-D068–097), nhưng không tự động đóng DEP-BOOK-004, DEP-SRET-005/010, DEP-SHIP-03, DEP-DEL-03/04, DEP-CUS-01/02, DEP-INV2-005, DEP-SUP/IMP/RET khi còn thiếu triển khai, cutoff, credit, custody hoặc reversal. RET-002 vẫn Draft v0.2.

**Nguồn:** [07-management/integrations/cashbook-integration-register.md](../../07-management/integrations/cashbook-integration-register.md)

- L8: | \[Đặt hàng\] (../04-business-rules/booking-rules.md) | Cọc thật ghi thu một lần; chuyển hóa đơn chỉ phân bổ; hoàn cọc thật mới ghi chi | Hủy đơn đã cọc, dư cọc, partial conversion và cutoff còn mở; không đổi kho |
- L13: | \[Nhà cung cấp\] (../04-business-rules/supplier-rules.md) | Thanh toán thật ghi chi, thu hoàn thật ghi thu; chung nguồn Sổ quỹ | Không xóa chiết khấu NCC chỉ vì khách đã bỏ; hợp đồng riêng cap/đảo vẫn Pending |
- L17: | Báo cáo | Dòng tiền và hạch toán bổ sung tách nguồn, chuyển nội bộ loại khỏi dòng tiền bên ngoài | P&L, COGS, cutoff/report reconciliation chưa chốt |
- L23: | DEP-CASH-01 | Số dư khởi tạo/cutover; không double count với lịch sử nhập; quy tắc sửa ngày/âm | Pending triển khai |
- L24: | DEP-CASH-02 | Hủy/đảo và hiệu lực hồi tố, as-of vs restated, backdate, số dư các kỳ, khóa đồng thời | Pending |
- L25: | DEP-CASH-03 | Nợ âm/credit, tổng vs chi tiết sau điều chỉnh, khoản chưa phân bổ, cap nhất quán; trả trước ngoài đơn đặt | Pending chi tiết; nguyên tắc cap/FIFO đã chốt |
- L26: | DEP-CASH-04 | Bàn giao COD, custody, đối soát nội bộ, phân bổ thu từng phần cho hàng/ship, cọc và cutoff | Pending chi tiết; Q07 và thời điểm thực nhận đã chốt |
- L27: | DEP-CASH-05 | RET-002 hàng đổi, phí/tax/refund; hủy nguồn hoặc hoàn cọc; NCC receivable | Pending, giữ gate nguồn |
- L28: | DEP-CASH-06 | Quỹ âm ngoại lệ tự động, dữ liệu lịch sử, phí transfer/tiền đang chuyển, chuyển quỹ/cancel chưa đủ hai vế | Pending |
- L29: | DEP-CASH-07 | Bank account setting, chuyển khoản thủ công, thẻ/mapping lịch sử, không ví mới; không tự remap | Pending UI/hợp đồng cũ |
- L30: | DEP-CASH-08 | P&L, doanh thu đủ điều kiện, kỳ, phân bổ chưa xác định, đối chiếu giữa report và BR-REV | Pending Báo cáo |
- L31: | DEP-CASH-09 | Quyền, API, idempotency, transaction isolation, PII, rounding, mã, hiệu lực timestamp, export | Pending Technical Design |
- L32: | DEP-CASH-10 | 13 ảnh thiếu, đặc biệt UI ngân hàng/tổng, loại, hủy, print/export, tooltip | Pending tham chiếu |
- L33: | DEP-CASH-11 | Semantics ba trạng thái lọc công nợ, bộ lọc rỗng, custom loại và scope operator | Pending UI/edge |

**Nguồn:** [07-management/integrations/report-booking-integration-register.md](../../07-management/integrations/report-booking-integration-register.md)

- L14: | ID | Pending / điều kiện đóng |
- L16: | DEP-RBOOK-001 | Dropdown mối quan tâm và Loại hàng; giữ chưa kích hoạt. |
- L17: | DEP-RBOOK-002 | Nguồn canonical trạng thái, lịch sử hủy/chỉnh sửa as-of, snapshot SL đặt sau xử lý; mapping theo BOOK, không tự định nghĩa lifecycle. |
- L18: | DEP-RBOOK-003 | Mapping ngày dự kiến giao, biên thời gian/validation, snapshot vùng giờ; không nhầm thời gian giao thực tế. |
- L19: | DEP-RBOOK-004 | Product/variant/unit mapping lịch sử, factor và quy tắc so sánh Top10 khác đơn vị; không giả quy đổi. |
- L20: | DEP-RBOOK-005 | Nhóm đại diện nếu đa nhóm, nhóm đổi theo thời gian, quy tắc lọc vs phân nhóm; không nhân tiền/SL; chưa chốt cách chọn. |
- L21: | DEP-RBOOK-006 | Price net line, rounding, giá thiếu; quy tắc sửa giá/SL lịch sử và conversion từng phần/gộp phiếu còn mở. |
- L22: | DEP-RBOOK-007 | Drill-down thật, layout file mẫu, snapshot/export audit, RBAC chi tiết, API, performance/accessibility. |

**Nguồn:** [07-management/integrations/report-customer-integration-register.md](../../07-management/integrations/report-customer-integration-register.md)

- L5: | ID | Pending / điều kiện đóng |
- L7: | DEP-RCUST-001 | UI ba mục, dropdown, hover, drilldown, export mẫu REM-050–064; không kích hoạt chưa chốt. |
- L8: | DEP-RCUST-002 | Sự kiện bán/trả hợp lệ, cutoff ngày, cancellation/as-of, đối chiếu BR-RSALES/RGOODS và BR-REV thực thu; không đổi basis nguồn. |
- L9: | DEP-RCUST-003 | Snapshot giảm giá, phân bổ/rounding, phí thu hộ, đổi hàng và RET-002 Draft; không đóng posting gate. |
- L10: | DEP-RCUST-004 | Customer ID, Khách lẻ, liên kết/merge lịch sử, PII và quyền hồ sơ; không tự sửa nguồn. |
- L11: | DEP-RCUST-005 | Cost lịch sử, hoàn nhập hợp lệ, cost thiếu/âm, thời điểm cost posting khác sale; giữ Inventory gate. |
- L12: | DEP-RCUST-006 | Customer Debt Ledger, Cashbook, invoice allocations, cọc/credit, adjustment/reversal và kỳ chốt; không đếm trùng. |
- L13: | DEP-RCUST-007 | SKU, đơn vị và factor lịch sử, quy đổi không tương thích, đối soát theo khách. |
- L14: | DEP-RCUST-008 | Ma trận quyền/field-level, audit, snapshot, API, hiệu năng, export mẫu, accessibility và nghiệm thu thật. |

**Nguồn:** [07-management/integrations/report-daily-integration-register.md](../../07-management/integrations/report-daily-integration-register.md)

- L20: | DEP-REPORT-001 | Định nghĩa chính xác grain dòng báo cáo theo sale vs recognition event; mapping date header, nhiều lần thanh toán, phân bổ theo phương thức; phân biệt ngày nhận cọc và ngày đủ điều kiện; event ID, cutoff | Không chốt số liệu production trước đối chiếu BR-REV và Sổ quỹ |
- L21: | DEP-REPORT-002 | Định nghĩa cột Doanh thu/Thực thu/Thu khác/Phí trả hàng, thu hộ, VAT, phí giữ lại, rounding allocation; kiểm chứng báo cáo có dữ liệu | Không gán số 0 cho nguồn thiếu, VAT không bật |
- L22: | DEP-REPORT-003 | RET-002 hàng đổi, hoàn một phần, cấn nợ, COD custody/fee, cancellation reversal/as-of và kỳ lịch sử; không đóng các gate cũ | Chỉ dùng sự kiện nguồn đủ điều kiện |
- L23: | DEP-REPORT-004 | Mốc tính số lượng theo nguồn, trả/chuyển hoàn không đúp, SKU/đơn vị, quy đổi và tổng hỗn hợp | Không thống kê lượng sai hoặc lặp payment |
- L24: | DEP-REPORT-005 | Mẫu Hàng hóa/Thu chi, bộ lọc áp dụng theo mode; thanh toán thẻ/ví lịch sử, mapping actor/seller/cashier; lọc khu vực không thêm nếu chưa duyệt | Không tự remap phương thức hoặc bỏ dữ liệu lịch sử |
- L25: | DEP-REPORT-006 | Thu chi: xác định phạm vi quỹ, trình bày transfer và subtotal có lọc so với KPI; số dư đầu kỳ, cutoff/hủy hồi tố từ CASH | Không biến subtotal thành tồn quỹ |
- L26: | DEP-REPORT-007 | RBAC role/field/row/export, audit schema, quyền truy xuất snapshot, API, độ chính xác và biên ngày/giờ, hiệu năng, limit, print/Excel template | Technical Design và test thật Pending |
- L27: | DEP-REPORT-008 | Sáu màn hình còn lại và các dropdown/ảnh chưa xác minh | Không coi toàn module đã chốt |
- L29: 9 ảnh Pending tại \[reference\] (../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md). Việc loại bỏ Báo cáo tài chính chỉ áp dụng UI/route; giữ accounting flag và ledger. Form Sổ quỹ không có liên kết Xem báo cáo nếu đích là màn hình tài chính bị loại; không tự điều hướng sang Cuối ngày. Danh mục thu chi và hạch toán vẫn giữ. Các ghi chú cũ về Báo cáo tài chính chỉ được hiểu như dependency dữ liệu, không cho mở menu bị loại.
- L33: SCR-REPORT-002 đã baseline giới hạn; DEP-REPORT-008 còn 5 màn chưa phân tích và ảnh Pending. Xem \[integration bán hàng\] (../07-management/report-sales-integration-register.md). Không đóng các gate nguồn khác.

**Nguồn:** [07-management/integrations/report-employee-integration-register.md](../../07-management/integrations/report-employee-integration-register.md)

- L8: - Không mở các dependency nghiệp vụ tồn kho/trả hàng đang Pending.
- L12: | DEP-REMP-001 | Sự kiện bán/trả, cutoff và cancellation as-of theo DEP-RSALES-002/DEP-REPORT; không đồng nhất cash. |
- L13: | DEP-REMP-002 | Seller snapshot, thiếu ID, reassign và liên kết return với seller gốc; DEP-RSALES-006. |
- L14: | DEP-REMP-003 | Cost lịch sử, timing xuất/hoàn nhập, cost âm/thiếu; DEP-RSALES-003 và kho. |
- L15: | DEP-REMP-004 | Giảm giá phân bổ, rounding, factor đơn vị, hàng đổi và RET-002; không đóng gate nguồn. |
- L16: | DEP-REMP-005 | RBAC chi tiết scope, quyền trường và export, lịch sử nhân viên; DEP-EMP và DEP-RSALES-007. |
- L17: | DEP-REMP-006 | Report Viewer, file mẫu, UI còn thiếu, snapshot API, hiệu năng và kiểm thử thật. |
- L19: Tất cả 6 dependency Pending. \[Spec\] (../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md). Không thay thế BR-REV hoặc đóng RET-002; chart, bảng và file cùng basis/scope.

**Nguồn:** [07-management/integrations/report-goods-integration-register.md](../../07-management/integrations/report-goods-integration-register.md)

- L13: | ID | Pending / điều kiện đóng |
- L16: | DEP-RGOODS-002 | Ngày giao dịch canonical, cutoff, trạng thái hợp lệ, hủy/as-of, date range; không thay BR-REV thực thu hoặc tự định nghĩa sale posting. |
- L17: | DEP-RGOODS-003 | Snapshot giá/giảm giá, rounding, phân bổ toàn phiếu và hàng trả, zero denominator; tie-break rounding còn mở nếu chưa có nguồn. |
- L18: | DEP-RGOODS-004 | RET-002 Draft, hàng đổi, phí, cấn nợ, hoàn nhập hàng hỏng, giao hàng/COD; giữ gate nguồn; không tạo posting. |
- L19: | DEP-RGOODS-005 | Factor lịch sử, đơn vị không tương thích, xếp hạng khác đơn vị; mapping nhóm đại diện đa nhóm và lịch sử phân loại. |
- L20: | DEP-RGOODS-006 | Lợi nhuận match sale/return với cost xuất/hoàn lịch sử; cost thiếu, giá trị âm, thời điểm xuất khác bán, dữ liệu hồi tố; không mặc định 0. |
- L21: | DEP-RGOODS-007 | Giá trị kho as-of, tồn âm, cost thiếu, opening balance, event cutoff, lịch sử/đảo ledger; phương pháp giá vốn theo Inventory. |
- L22: | DEP-RGOODS-008 | Xuất file mẫu, hành vi click mã hàng, quyền chi tiết, audit, snapshot, API, hiệu năng, accessibility, nghiệm thu thật. |

**Nguồn:** [07-management/integrations/report-sales-integration-register.md](../../07-management/integrations/report-sales-integration-register.md)

- L17: | \[Thiết lập giá\] (../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md) | Filter Bảng giá Pending; snapshot giá ưu đãi không mặc nhiên là giảm giá |
- L21: | DEP-RSALES-001 | Bảng giá: dropdown, mapping price list theo chứng từ lịch sử, scope, null; chưa bật |
- L22: | DEP-RSALES-002 | Basis sự kiện sale/payment, cutoff, time grouping threshold, date label, cancellation as-of; BR-REV/DEP-REPORT-001,003; không đoán |
- L23: | DEP-RSALES-003 | Lợi nhuận: mốc giao dịch matched cost khác ngày xuất, âm/thiếu cost, hoàn nhập hàng hỏng, chuyển hoàn, đồng bộ inventory; không gán 0 |
- L24: | DEP-RSALES-004 | Giảm giá snapshot, phân bổ, rounding và quy tắc hợp lệ; không cộng trùng |
- L25: | DEP-RSALES-005 | Trả hàng/hàng đổi/refund, phí, cấn nợ, trả không hóa đơn, COD custody/fee, quantity mapping, cancellation; RET-002 Draft giữ nguyên |
- L26: | DEP-RSALES-006 | Staff attribution khi thiếu seller gốc, đếm invoice theo basis, scope và lịch sử đổi người bán; không gán tùy tiện |
- L27: | DEP-RSALES-007 | Xuất tất cả, mẫu PDF/Excel, drill-down thật, quyền chi tiết, audit, snapshot/version, API, hiệu năng, accessibility |
- L28: | DEP-RSALES-008 | 13 ảnh thiếu và bốn mối quan tâm chưa quan sát UI; Technical Design và kiểm thử thật |
- L30: Không đóng DEP-REPORT-001–007 hoặc gate CASH/DEL/RET do baseline này. DEP-REPORT-008 cập nhật tiến độ: 5 màn hình còn chờ, không phải đóng toàn bộ. \[Reference\] (../01-reference-analysis/bao-cao/ban-hang/reference-notes.md).

**Nguồn:** [07-management/integrations/report-supplier-integration-register.md](../../07-management/integrations/report-supplier-integration-register.md)

- L3: | ID | Nguồn | Pending / điều kiện đóng |
- L6: | DEP-RSUP-002 | Nhập hàng | BR-IMP2-19/20/21/27/28/30/31/33; cutoff, snapshot, hủy/reversal. |
- L7: | DEP-RSUP-003 | Trả hàng nhập | BR-RET-36/39/46–52/55/59; tiền thực hoàn, cấn nợ, hoàn thiếu và âm. |
- L8: | DEP-RSUP-004 | NCC và ledger | SUP-R18–24/30–33; số dư đầu kỳ, lịch sử, adjustment, credit. |
- L9: | DEP-RSUP-005 | Sổ quỹ | BR-CASH-008/009/014; allocation và reversal, không ghi tiền giả. |
- L10: | DEP-RSUP-006 | Product/Inventory | SKU/ĐVT/factor snapshot; đối soát phân bổ và không thay đổi kho. |
- L11: | DEP-RSUP-007 | Viewer và Chart | FT-COMMON-005/006; mẫu export, snapshot, quyền, trạng thái. |
- L12: | DEP-RSUP-008 | Technical/RBAC | Mã quyền, API/schema, hiệu năng, audit, test triển khai chưa chốt. |

**Nguồn:** [01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md](../../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md)

- L12: | Mã | Ảnh cần bổ sung | Trạng thái |

**Nguồn:** [01-reference-analysis/bao-cao/nhan-vien/reference-notes.md](../../01-reference-analysis/bao-cao/nhan-vien/reference-notes.md)

- L21: | REM-REPORT | Ảnh/điều chưa quan sát |

**Nguồn:** [01-reference-analysis/don-hang/hoa-don/create-reference-notes.md](../../01-reference-analysis/don-hang/hoa-don/create-reference-notes.md)

- L8: | 02 | image(20261202-112626).png | Dropdown tìm hàng: ảnh, tên, mã, Tồn, KH đặt, số xanh 0; cuối có + Thêm mới hàng hóa; vòng 1 chưa xác minh số xanh; D49 xác nhận giá bán cho hệ thống đề xuất. |

**Nguồn:** [01-reference-analysis/don-hang/hoa-don/reference-notes.md](../../01-reference-analysis/don-hang/hoa-don/reference-notes.md)

- L12: | 08 | Dropdown khu vực: các tỉnh/thành; cấp dưới chưa xác minh. |

**Nguồn:** [01-reference-analysis/don-hang/tra-hang/create-reference-notes.md](../../01-reference-analysis/don-hang/tra-hang/create-reference-notes.md)

- L14: Người dùng xác nhận ảnh 5 và 6 là hai giao dịch khác nhau; không có sai lệch số tiền giữa hai ảnh. Print hay Cancel thì phiếu đã hoàn tất; nút Trả nhanh giữ Pending. \[Spec\] (../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md).

**Nguồn:** [01-reference-analysis/hang-hoa/kiem-kho/danh-sach-phieu.md](../../01-reference-analysis/hang-hoa/kiem-kho/danh-sach-phieu.md)

- L3: > **Lưu ý:** Đây là tài liệu quan sát ban đầu. Các đề xuất chưa chốt trong file này (chọn một người tạo, giữ mã phiếu, chỉ XLSX...) không còn là yêu cầu triển khai. Xem \[SCR-IC-001 v1.0\] (../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md).

**Nguồn:** [01-reference-analysis/khach-hang/reference-notes.md](../../01-reference-analysis/khach-hang/reference-notes.md)

- L16: | 12–13 | Popup điều chỉnh và tooltip: điều chỉnh nợ tổng không thay đổi chi tiết từng hóa đơn/phiếu trả; chưa xác minh trường nhập là delta hay target |

**Nguồn:** [01-reference-analysis/mua-hang/nha-cung-cap/reference-notes.md](../../01-reference-analysis/mua-hang/nha-cung-cap/reference-notes.md)

- L17: D38–62 là nghiệp vụ đề xuất được người dùng xác nhận, không phải quan sát popup thực tế. Xóa/ngừng và xuất công nợ giữ Pending. Xem \[quyết định\] (../07-management/supplier-decisions-dependencies.md).

**Nguồn:** [01-reference-analysis/mua-hang/nhap-hang/create-reference-notes.md](../../01-reference-analysis/mua-hang/nhap-hang/create-reference-notes.md)

- L7: | 03 | Gợi ý tìm hàng: ảnh, mã, tên, Giá 211,649.24, Tồn 0, Khách đặt 0; nguồn giá, số lượng kết quả và thao tác keyboard chưa xác minh. |
- L10: Thiếu ảnh giữ Pending theo yêu cầu. Chỉ mô tả bằng chứng, không khẳng định nguồn giá hoặc thao tác icon. Không nhúng hình dữ liệu shop vào ZIP.

**Nguồn:** [01-reference-analysis/mua-hang/nhap-hang/reference-notes.md](../../01-reference-analysis/mua-hang/nhap-hang/reference-notes.md)

- L17: Ảnh chưa có: dropdown Xuất file, Thiết lập giá, icon thẻ, chi tiết DRAFT/CANCELLED. Người dùng yêu cầu Pending, không yêu cầu bổ sung ngay. Hành vi Hủy/Lưu thực tế chưa kiểm chứng. Số liệu mẫu không hardcode.

**Nguồn:** [01-reference-analysis/mua-hang/tra-hang-nhap/reference-notes.md](../../01-reference-analysis/mua-hang/tra-hang-nhap/reference-notes.md)

- L20: Các quyết định bắt buộc nguồn, khóa NCC, giá trả, cấn nợ/hoàn tiền, giới hạn số bản và thêm cột tài chính là thiết kế đã được chủ dự án xác nhận, không phải quan sát KiotViet. Inline và trạng thái completed/canceled thực tế Pending.

**Nguồn:** [07-management/traceability/settings-goods-pending-v1.0.md](../../07-management/traceability/settings-goods-pending-v1.0.md)

- L14: | SGO-P10 | Thiết lập chi tiết quản lý lô, hạn sử dụng | Pending |
- L18: - SGO-DEP-01: Product / danh mục, ID, quy ước đếm và quan hệ lịch sử, API dùng chung; hợp đồng kỹ thuật Pending.
- L19: - SGO-DEP-02: Inventory / Purchase / Returns / Invoice / Stocktake; SFB-01 và phương pháp WAC đã chốt, G01 và các gate giá vốn/tồn âm/đồng thời vẫn Pending.
- L20: - SGO-DEP-03: RBAC / Audit; mã quyền, endpoint, định danh actor, đồng bộ cache, giao dịch và test phân quyền còn Pending; không cho staff tự cấp quyền.
- L21: - SGO-DEP-04: Thiết lập Đơn hàng, chính sách sửa thời gian và đường dẫn đích; chờ màn tương ứng, không bật cấu hình tạm.
- L22: - SGO-DEP-05: Lô/HSD xuyên Nhập, Trả nhập, Hóa đơn, Trả bán, Kiểm kho, Báo cáo, Thẻ kho; Pending, không kích hoạt.
- L23: - SGO-DEP-06: Bảng giá, bộ lọc, báo cáo và tìm kiếm; thứ tự nhóm dùng chung; chi tiết gắn danh mục lịch sử và cập nhật cache chưa chốt.
- L24: - SGO-DEP-07: 10 hạng mục ảnh P01–P10, không yêu cầu thử thao tác xóa trên dữ liệu thật. Hình thức populated list/confirm chưa quan sát; yêu cầu chức năng đã được chốt, không đồng nghĩa mẫu UI thật đã xác minh.

**Nguồn:** [02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md](../../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md)

- L190: | P01 | Danh sách đầy đủ trường dữ liệu khi gõ \`/\` |
- L191: | P02 | Danh sách trường dữ liệu từng loại chứng từ |
- L199: | P10 | Giao diện chọn mẫu từ các module |
- L201: | P12 | Mẫu gợi ý chi tiết ngoài hóa đơn |

**Nguồn:** [08-system-review/System_Functional_Baseline_v1.0.md](../System_Functional_Baseline_v1.0.md)

- L71: | G01 – Inventory | Pending implementation contract | Kiểm tra đồng thời, rollback, mốc xuất, phục hồi tồn âm cũ và cost |
- L72: | G02 – Return | Pending functional detail | RET-002, receipt/refund, cap lũy kế, cost lịch sử, hàng đổi |
- L73: | G03 – Payment | Pending integration | ID sự kiện, allocation/cọc/partial, cutoff, giao dịch ngoài |
- L74: | G04 – COD | Pending integration | Custody, phí, partial, chuyển hoàn thiếu/hỏng và đảo tiền |
- L75: | G05 – Cancel/reversal | Pending functional detail | Ma trận theo trạng thái và chứng từ, audit và hiệu lực kỳ |
- L76: | G06 – RBAC | Pending security design | Ma trận quyền chi tiết, enforcement, session và test |
- L77: | G07 – Reporting | Pending contract | Mốc hiệu lực và cutoff; cùng basis, số liệu nguồn, quyền |
- L78: | G08 – Precision/debt | Pending contract | UOM precision, allocation, rounding, credit, reconciliation |
- L79: | G09 – Scope cleanup | Pending implementation | Không Kênh bán toàn hệ thống; xử lý tương thích dữ liệu cũ |

**Nguồn:** [07-management/traceability/settings-source-recovery-v1.1.md](../../07-management/traceability/settings-source-recovery-v1.1.md)

- Mua hàng: 35 đề xuất; Quản lý chi phí nhập hàng và ảnh thiếu Pending; thiếu văn bản nguồn
- Đơn hàng: 85 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn
- Khách hàng: 66 đề xuất; Cảnh báo công nợ chi tiết và ảnh thiếu Pending; thiếu văn bản nguồn
- Sổ quỹ: 68 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn
- Giao hàng: 52 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn
- Thông tin cửa hàng: 64 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn
- Quản lý tiền tệ: 60 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn
- Quản lý người dùng: 90 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn
- Bảo mật: 70 đề xuất; Ảnh và chức năng thiếu Pending; có ảnh popup xác thực thiết bị mới; thiếu văn bản nguồn
- Khóa sổ: 70 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn
- Lịch sử thao tác: 105 đề xuất; Ảnh và chức năng thiếu Pending; thiếu văn bản nguồn

## H — lịch sử/ngoài phạm vi; không tự mở


**Nguồn:** [07-management/dependency-register.md](../../07-management/dependency-register.md)

- L32: | DEP-IC-004 | Inventory | Cấm hủy BALANCED hiện tại; quy tắc đảo giao dịch chỉ khi mở phạm vi tương lai | Deferred — không bật |
- L44: | DEP-IC-016 | Stocktake Calculation | Tổng chênh lệch ròng = tăng − giảm | Closed — IC-DEC-21 |
- L101: | DEP-PRICE-009 | Pricing | D54 hoãn quản lý bảng đã tạo: sửa/xóa/sao chép/chuyển trạng thái; chưa có hành vi | Deferred |
- L122: | DEP-SUP-012 | Trạng thái | Xóa, ngừng/kích hoạt; icon bánh răng/dấu hỏi. | Deferred |
- L138: | DEP-IMP-008 | Hủy completed | Reversal tồn, giá vốn, nợ và Sổ quỹ. | Deferred — không bật |
- L307: | DEP-CUS-07 | Chiết khấu thanh toán và QR khách | EXCLUDED; không yêu cầu ảnh hoặc hợp đồng mới |

## N — không chặn phần đã đủ nguồn; chặn UI/nhánh tương ứng nếu cần


**Nguồn:** [07-management/dependency-register.md](../../07-management/dependency-register.md)

- L20: | DEP-DASH-012 | Global Layout | Header, navigation và viewport chuẩn cho 14 hoạt động |
- L40: | DEP-IC-012 | Common Export | Mẫu XLSX/CSV | Pending |
- L41: | DEP-IC-013 | Printing | Mẫu in | Pending |
- L42: | DEP-IC-014 | Global Layout | Responsive chi tiết | Pending |
- L46: | DEP-IC-018 | Search | Icon cạnh thanh tìm kiếm danh sách | Pending |
- L59: | DEP-IC-022 | UI | Bốn icon thanh công cụ, icon cuối dòng; chi tiết nút xóa/F3 | Pending |
- L62: | DEP-IC-025 | UI | Kiểm gần đây: số dòng, thứ tự chi tiết, thời gian lưu; dialog ghi đè và xác nhận hoàn thành | Pending chi tiết |
- L97: | DEP-PRICE-005 | UI | D47–48 đã chốt; cột giá động, giới hạn ẩn cột, phối hợp các ô tìm kiếm còn mở | Partial |
- L201: | REM-ORD-001 | Đặt hàng: cả 3 màn đã phân tích; REM-ORD-001 đóng việc chờ ảnh, dependency nghiệp vụ còn mở. |
- L202: | REM-ORD-002 | Đóng — Lịch sử thanh toán ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
- L203: | REM-ORD-003 | Đóng — Lịch sử chiết khấu ngoài phạm vi UI theo yêu cầu mới; không cần nhắc lại. |
- L204: | REM-ORD-004 | + Tạo mới: đã phân tích cả ba mode; checkout UI và posting chi tiết Pending. |
- L205: | REM-ORD-005 | Menu ba chấm toolbar chưa có ảnh. |
- L206: | REM-ORD-006 | Khối giao hàng mở rộng chưa có ảnh. |
- L225: REM-ORD-004: hoàn thành phân tích ba mode; giữ checkout UI và nghiệp vụ chưa chốt trong DEP-INV2-005/008/009. REM-ORD-002/003 đóng do loại UI; REM-ORD-001 đã đóng chờ ảnh, xem DEP-BOOK còn mở; REM-ORD-005/006 vẫn Pending. \[Spec\] (../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) · \[Final Review Hóa đơn\] (../07-management/invoice-final-review-v1.0.md).
- L240: REM-ORD-001 cập nhật: cả ba màn đã phân tích; đóng nhắc chờ ảnh. Rà soát DEP-BOOK-001–008 trước Final Review Đơn hàng. REM-ORD-002/003 (hai tab Hóa đơn) vẫn đóng. \[Review\] (../07-management/booking-list-review-v1.0.md).
- L329: DEP-REPORT-001–008 và REM-REPORT-001–009 Pending theo \[hợp đồng tích hợp\] (../07-management/report-daily-integration-register.md) và \[reference\] (../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md). BR-REV/BR-CASH không bị thay thế; các dependency nguồn chưa tự đóng.
- L333: \[DEP-RSALES-001–008\] (../07-management/report-sales-integration-register.md), \[REM-REPORT-010–022\] (../01-reference-analysis/bao-cao/ban-hang/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 5 màn chưa phân tích. Không đóng các gate cũ.
- L337: \[DEP-RBOOK-001–008\] (../07-management/report-booking-integration-register.md) · \[REM-REPORT-023–033\] (../01-reference-analysis/bao-cao/dat-hang/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 4 màn chưa phân tích; không đóng các gate nguồn.
- L341: \[DEP-RGOODS-001–008\] (../07-management/report-goods-integration-register.md) · \[REM-REPORT-034–049\] (../01-reference-analysis/bao-cao/hang-hoa/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 3 màn hình chưa phân tích; bốn UI trong Hàng hóa vẫn Pending. Không đóng các gate nguồn.
- L345: \[DEP-RCUST-001–008\] (../07-management/report-customer-integration-register.md) · \[REM-REPORT-050–064\] (../01-reference-analysis/bao-cao/khach-hang/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 2 màn chưa phân tích; không đóng gate nguồn.
- L349: \[DEP-RSUP-001–008\] (../07-management/report-supplier-integration-register.md) · \[REM-REPORT-065–075\] (../01-reference-analysis/bao-cao/nha-cung-cap/reference-notes.md) Pending. DEP-REPORT-008 hiện còn 1 màn chưa phân tích (Nhân viên). Không đóng các gate nguồn.
- L353: \[DEP-REMP-001–006\] (../07-management/report-employee-integration-register.md) và \[REM-REPORT-076–085\] (../01-reference-analysis/bao-cao/nhan-vien/reference-notes.md) Pending. DEP-REPORT-008: coverage 7/7 hoàn tất; hạng mục ảnh/UI REM-REPORT-001–085 và dependency nguồn, RBAC, kỹ thuật vẫn mở. Các mốc coverage phía trên là lịch sử, không phải số màn còn thiếu hiện tại. \[Final Review\] (../07-management/report-module-final-review-v1.0.md).

**Nguồn:** [07-management/integrations/report-booking-integration-register.md](../../07-management/integrations/report-booking-integration-register.md)

- L23: | DEP-RBOOK-008 | 11 ảnh thiếu REM-REPORT-023–033; technical design/kiểm thử thật. |

**Nguồn:** [07-management/integrations/report-goods-integration-register.md](../../07-management/integrations/report-goods-integration-register.md)

- L15: | DEP-RGOODS-001 | UI bốn mối quan tâm, Loại hàng, dropdown khác, mode và các ảnh REM-REPORT-034–049; chưa kích hoạt phần thiếu. |

**Nguồn:** [07-management/integrations/report-supplier-integration-register.md](../../07-management/integrations/report-supplier-integration-register.md)

- L5: | DEP-RSUP-001 | UI và ảnh | REM-REPORT-065–075; 2 mối quan tâm và drilldown chưa mở. |

**Nguồn:** [01-reference-analysis/bao-cao/ban-hang/reference-notes.md](../../01-reference-analysis/bao-cao/ban-hang/reference-notes.md)

- L27: | REM-REPORT-010 | Dropdown Bảng giá | Pending |
- L28: | REM-REPORT-011 | Dropdown Thời gian | Pending |
- L29: | REM-REPORT-012 | Dropdown Phương thức bán hàng | Pending |
- L30: | REM-REPORT-013 | Chi tiết mở rộng khi nhấn dấu + theo ngày | Pending |
- L31: | REM-REPORT-014 | Biểu đồ Lợi nhuận | Pending |
- L32: | REM-REPORT-015 | Báo cáo Lợi nhuận | Pending |
- L33: | REM-REPORT-016 | Biểu đồ Giảm giá HĐ | Pending |
- L34: | REM-REPORT-017 | Báo cáo Giảm giá HĐ | Pending |
- L35: | REM-REPORT-018 | Biểu đồ Trả hàng | Pending |
- L36: | REM-REPORT-019 | Báo cáo Trả hàng | Pending |
- L37: | REM-REPORT-020 | Biểu đồ Nhân viên | Pending |
- L38: | REM-REPORT-021 | Báo cáo Nhân viên | Pending |
- L39: | REM-REPORT-022 | Hành vi và file mẫu khi nhấn Xuất tất cả | Pending |

**Nguồn:** [01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md](../../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md)

- L14: | REM-REPORT-001 | Dropdown kiểu hiển thị dọc/ngang | Pending |
- L15: | REM-REPORT-002 | Dropdown Mối quan tâm | Pending |
- L16: | REM-REPORT-003 | Dropdown Thời gian | Pending |
- L17: | REM-REPORT-004 | Khi chọn Tùy chỉnh thời gian | Pending |
- L18: | REM-REPORT-005 | Dropdown Phương thức thanh toán | Pending |
- L19: | REM-REPORT-006 | Dropdown Phương thức bán hàng | Pending |
- L20: | REM-REPORT-007 | Menu xuất file trên thanh công cụ | Pending |
- L21: | REM-REPORT-008 | Báo cáo bán hàng có dữ liệu thực tế | Pending |
- L22: | REM-REPORT-009 | Giao diện các lựa chọn Mối quan tâm khác | Pending |

**Nguồn:** [01-reference-analysis/bao-cao/dat-hang/reference-notes.md](../../01-reference-analysis/bao-cao/dat-hang/reference-notes.md)

- L27: | REM-REPORT-023 | Dropdown Mối quan tâm | Pending |
- L28: | REM-REPORT-024 | Dropdown Thời gian đặt hàng | Pending |
- L29: | REM-REPORT-025 | Dropdown Thời gian giao hàng | Pending |
- L30: | REM-REPORT-026 | Dropdown Trạng thái | Pending |
- L31: | REM-REPORT-027 | Dropdown Loại hàng | Pending |
- L32: | REM-REPORT-028 | Dropdown Nhóm hàng | Pending |
- L33: | REM-REPORT-029 | Kết quả Gộp hàng hóa cùng loại | Pending |
- L34: | REM-REPORT-030 | Kết quả Gộp theo nhóm hàng | Pending |
- L35: | REM-REPORT-031 | Kết quả bật cả hai checkbox | Pending |
- L36: | REM-REPORT-032 | Chi tiết khi nhấn dấu + | Pending |
- L37: | REM-REPORT-033 | Hành vi và mẫu file Xuất tất cả | Pending |

**Nguồn:** [01-reference-analysis/bao-cao/hang-hoa/reference-notes.md](../../01-reference-analysis/bao-cao/hang-hoa/reference-notes.md)

- L19: | REM-REPORT-034 | Dropdown Loại hàng | Pending |
- L20: | REM-REPORT-035 | Dropdown Thời gian | Pending |
- L21: | REM-REPORT-036 | Kết quả bật Gộp hàng hóa cùng loại | Pending |
- L22: | REM-REPORT-037 | Kết quả bật Gộp theo nhóm hàng | Pending |
- L23: | REM-REPORT-038 | Kết quả bật đồng thời hai checkbox | Pending |
- L24: | REM-REPORT-039 | Lợi nhuận – Biểu đồ nếu có | Pending |
- L25: | REM-REPORT-040 | Lợi nhuận – Báo cáo | Pending |
- L26: | REM-REPORT-041 | Giá trị kho – Giao diện và bộ lọc | Pending |
- L27: | REM-REPORT-042 | Giá trị kho – Báo cáo | Pending |
- L28: | REM-REPORT-043 | Xuất nhập tồn – Giao diện và bộ lọc | Pending |
- L29: | REM-REPORT-044 | Xuất nhập tồn – Báo cáo | Pending |
- L30: | REM-REPORT-045 | Xuất nhập tồn chi tiết – Giao diện | Pending |
- L31: | REM-REPORT-046 | Xuất nhập tồn chi tiết – Báo cáo | Pending |
- L32: | REM-REPORT-047 | Hành vi khi nhấn mã hàng | Pending |
- L33: | REM-REPORT-048 | Mẫu file Xuất tất cả | Pending |
- L34: | REM-REPORT-049 | Các lựa chọn khác trong Mối quan tâm nếu có | Pending |

**Nguồn:** [01-reference-analysis/bao-cao/khach-hang/reference-notes.md](../../01-reference-analysis/bao-cao/khach-hang/reference-notes.md)

- L15: | REM-REPORT-050 | Dropdown thời gian | PENDING |
- L16: | REM-REPORT-051 | Kết quả tìm kiếm khách hàng | PENDING |
- L17: | REM-REPORT-052 | Hành vi hover biểu đồ | PENDING |
- L18: | REM-REPORT-053 | Lợi nhuận – Biểu đồ nếu có | PENDING |
- L19: | REM-REPORT-054 | Lợi nhuận – Báo cáo | PENDING |
- L20: | REM-REPORT-055 | Lợi nhuận – Bộ lọc | PENDING |
- L21: | REM-REPORT-056 | Công nợ – Biểu đồ nếu có | PENDING |
- L22: | REM-REPORT-057 | Công nợ – Báo cáo | PENDING |
- L23: | REM-REPORT-058 | Công nợ – Bộ lọc | PENDING |
- L24: | REM-REPORT-059 | Hàng bán theo khách – Biểu đồ nếu có | PENDING |
- L25: | REM-REPORT-060 | Hàng bán theo khách – Báo cáo | PENDING |
- L26: | REM-REPORT-061 | Hàng bán theo khách – Bộ lọc | PENDING |
- L27: | REM-REPORT-062 | Hành vi khi nhấn mã KH | PENDING |
- L28: | REM-REPORT-063 | Hành vi khi nhấn dòng Khách lẻ | PENDING |
- L29: | REM-REPORT-064 | Mẫu file Xuất tất cả | PENDING |

**Nguồn:** [01-reference-analysis/bao-cao/nha-cung-cap/reference-notes.md](../../01-reference-analysis/bao-cao/nha-cung-cap/reference-notes.md)

- L27: | REM-REPORT-065 | Dropdown các preset thời gian, tùy chỉnh |
- L28: | REM-REPORT-066 | Kết quả tìm/chọn NCC, chọn nhiều hay một |
- L29: | REM-REPORT-067 | Tooltip biểu đồ Nhập hàng, giá trị trả khác 0/âm |
- L30: | REM-REPORT-068 | Dấu + mở chi tiết NCC và link mã |
- L31: | REM-REPORT-069 | Biểu đồ Công nợ, nếu có |
- L32: | REM-REPORT-070 | Bảng Công nợ và filter |
- L33: | REM-REPORT-071 | Chi tiết công nợ theo NCC |
- L34: | REM-REPORT-072 | Biểu đồ Hàng nhập theo NCC, nếu có |
- L35: | REM-REPORT-073 | Bảng Hàng nhập theo NCC và filter/drilldown |
- L36: | REM-REPORT-074 | Dropdown hướng giấy, định dạng xuất/mẫu in |
- L37: | REM-REPORT-075 | Không có dữ liệu, loading/error và quyền thực tế |

**Nguồn:** [01-reference-analysis/bao-cao/nhan-vien/reference-notes.md](../../01-reference-analysis/bao-cao/nhan-vien/reference-notes.md)

- L23: | REM-REPORT-076 | Dropdown người bán, lựa chọn và nhãn inactive |
- L24: | REM-REPORT-077 | Danh sách preset thời gian và picker tùy chỉnh |
- L25: | REM-REPORT-078 | Mở rộng dấu + của bảng Bán hàng |
- L26: | REM-REPORT-079 | Biểu đồ Lợi nhuận |
- L27: | REM-REPORT-080 | Bảng và chi tiết Lợi nhuận |
- L28: | REM-REPORT-081 | Biểu đồ Hàng bán theo nhân viên |
- L29: | REM-REPORT-082 | Bảng và chi tiết Hàng bán theo nhân viên |
- L30: | REM-REPORT-083 | Menu hướng giấy và toolbar/tìm/zoom viewer |
- L31: | REM-REPORT-084 | Menu xuất và file Excel/PDF thực tế |
- L32: | REM-REPORT-085 | Empty/Error/Forbidden và hành vi quyền Staff thực tế |

**Nguồn:** [01-reference-analysis/so-quy/reference-notes.md](../../01-reference-analysis/so-quy/reference-notes.md)

- L30: | REM-CASH-001 | Giao diện Sổ quỹ Ngân hàng | Pending |
- L31: | REM-CASH-002 | Giao diện Tổng quỹ | Pending |
- L32: | REM-CASH-003 | Dropdown Loại thu | Pending |
- L33: | REM-CASH-004 | Dropdown Loại chi | Pending |
- L34: | REM-CASH-005 | Dropdown Đối tượng nộp/nhận | Pending |
- L35: | REM-CASH-006 | Dropdown bộ lọc Loại thu chi | Pending |
- L36: | REM-CASH-007 | Popup hủy phiếu thu/chi | Pending |
- L37: | REM-CASH-008 | Form tạo phiếu thu khách hàng có công nợ | Pending |
- L38: | REM-CASH-009 | Form tạo phiếu chi NCC có công nợ | Pending |
- L39: | REM-CASH-010 | Giao diện thiết lập tài khoản ngân hàng | Pending |
- L40: | REM-CASH-011 | Mẫu in phiếu thu/chi | Pending |
- L41: | REM-CASH-012 | File Excel xuất từ Sổ quỹ | Pending |
- L42: | REM-CASH-013 | Tooltip Tồn quỹ | Pending |

**Nguồn:** [07-management/traceability/settings-goods-pending-v1.0.md](../../07-management/traceability/settings-goods-pending-v1.0.md)

- L5: | SGO-P01 | Danh sách đơn vị tính khi đã có dữ liệu | Pending |
- L6: | SGO-P02 | Danh sách thuộc tính khi đã có dữ liệu | Pending |
- L7: | SGO-P03 | Popup sửa thuộc tính | Pending |
- L8: | SGO-P04 | Popup xác nhận xóa nhóm hàng | Pending |
- L9: | SGO-P05 | Đổi thứ tự hiển thị nhóm hàng cấp con | Pending |
- L10: | SGO-P06 | Danh sách thương hiệu khi đã có dữ liệu | Pending |
- L11: | SGO-P07 | Popup sửa, xóa thương hiệu | Pending |
- L12: | SGO-P08 | Danh sách vị trí khi đã có dữ liệu | Pending |
- L13: | SGO-P09 | Popup sửa, xóa vị trí | Pending |

**Nguồn:** [02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md](../../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md)

- L192: | P03 | Giao diện Source |
- L193: | P04 | Popup chèn/chỉnh bảng |
- L194: | P05 | Popup chèn ảnh |
- L195: | P06 | Giao diện nhiều mẫu |
- L196: | P07 | Giao diện và luồng xóa, sao chép, chọn mặc định |
- L197: | P08 | Hộp thoại xác nhận Đặt lại |
- L198: | P09 | Giao diện In thử thực tế |
- L200: | P11 | Mẫu tem mã vạch (không thuộc 10 loại đã duyệt) |

**Nguồn:** [08-system-review/System_Functional_Baseline_v1.0.md](../System_Functional_Baseline_v1.0.md)

- L80: | G10 – Reference UI | Pending evidence | Giữ toàn bộ mục ảnh thiếu, không yêu cầu thao tác dữ liệu thật |
