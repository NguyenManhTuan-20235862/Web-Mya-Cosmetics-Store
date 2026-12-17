# Đặc tả quản trị Mya Cosmetics

> **Bản lưu ngày 16/12/2026.** Nội dung dưới đây ghi lại các lần rà soát trước đây. Để xem phạm vi phát hành và quy tắc ưu tiên, mở [mục lục hiện hành](../README.md).

[07 · Quyết định và phụ thuộc](../07-management/README.md) · [08 · Rà soát hệ thống](../08-system-review/README.md)

Xem [kho lưu trữ](../09-archive/README.md) để tra các bản HTML cũ và ba bộ chỉ mục v1.5–v1.7 của mục 07 và 08.

> **Final Review Candidate v1.9:** [Báo cáo rà soát](../08-system-review/Mya_Final_Review_v1.9.md) · [Ma trận truy vết](../07-management/traceability/settings-requirement-br-ac-tc-v1.9.tsv) · [Pending review](../07-management/pending-settings-review-v1.9.md). v1.8 là baseline nguồn, các gate vẫn mở; chưa phải v2.0. Các số liệu v1.8 bên dưới là lịch sử nguồn.

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/recovery/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](../07-management/traceability/settings-decision-trace-v1.8.md) · [Pending hiện hành](../07-management/pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

## Bắt đầu tại đây — quy tắc hệ thống hiện hành

**Từ 12/12/2026:** quyết định trong [ADR](../../docs/adr/) thắng mọi tài liệu ở đây. Chữ "Pending" trong Screen Spec đọc theo [Đối chiếu Pending với ADR v1.0](../08-system-review/System_Pending_Resolution_v1.0.md).

[System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md) ([HTML](../08-system-review/System_Functional_Baseline_v1.0.html)) ưu tiên tại điểm mâu thuẫn. [Chỉ mục override](../08-system-review/System_Override_Index_v1.0.md) · [AC hệ thống](../06-testing/system-acceptance-v1.0.md). 30/31 màn có baseline giới hạn, RET-002 Draft, chưa production-ready.

Các thư mục đánh số phân loại tài liệu theo nội dung. Trong mỗi thư mục, tài liệu riêng của từng menu và màn hình dùng đường dẫn con tương ứng, như `dashboard/` hoặc `hang-hoa/kiem-kho/`. Chỉ tạo thư mục con khi có tài liệu. Các danh mục và bảng phụ thuộc dùng chung đặt ở cấp thư mục đánh số.

## Dashboard

Baseline v1.0 về phạm vi chức năng và UI. Bản Markdown được dựng lại từ nội dung cuộc trao đổi có thể truy xuất. Các chi tiết chưa có đủ căn cứ được ghi trong danh sách phụ thuộc.

- [Đặc tả màn hình](../02-screen-specs/dashboard/SCR-DASHBOARD-001.md)
- [Quy tắc nghiệp vụ](../04-business-rules/revenue-rules.md)
- [Danh sách phụ thuộc](../07-management/dependency-register.md)
- [Tiêu chí nghiệm thu](../06-testing/dashboard-acceptance-criteria.md)

Khi đặc tả module nguồn, cập nhật dependency tương ứng và dùng chung quy tắc với Dashboard. Tài liệu màn hình và tính năng tham chiếu các mã quy tắc tại tài liệu nghiệp vụ.

- [Danh mục tính năng](../00-overview/feature-inventory.md)
- [Ca kiểm thử](../06-testing/dashboard-test-cases.md)

## Hàng hóa → Kiểm kho

- [Phân tích danh sách](../01-reference-analysis/hang-hoa/kiem-kho/danh-sach-phieu.md) và [lập phiếu](../01-reference-analysis/hang-hoa/kiem-kho/lap-phieu.md) (nguồn quan sát).
- [SCR-IC-001 v1.0](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-001-stocktake-list.md) — baseline danh sách.
- [SCR-IC-002 v1.0](../02-screen-specs/hang-hoa/kiem-kho/SCR-IC-002-create-stocktake.md) — Functional Baseline; chưa production-ready.
- [Danh sách, tìm kiếm và lọc](../03-feature-specs/hang-hoa/kiem-kho/list-and-filters.md), [chi tiết và thao tác](../03-feature-specs/hang-hoa/kiem-kho/stocktake-actions.md).
- [BR-IC](../04-business-rules/stocktake-rules.md), [luồng](../05-user-flows/hang-hoa/kiem-kho/stocktake-flow.md), [AC](../06-testing/hang-hoa/kiem-kho/list-acceptance-criteria.md), [TC/EC](../06-testing/hang-hoa/kiem-kho/list-test-cases.md).
- [Final Review](../07-management/reviews/stocktake-final-review.md), [Decision Log](../07-management/decision-log.md), [Dependency Register](../07-management/dependency-register.md), [Changelog](../07-management/changelog.md).

Tài liệu tham chiếu không có quyền ưu tiên hơn baseline. Pending không phải yêu cầu triển khai; không chốt thay chủ shop. Chưa chạy kiểm thử ứng dụng.


## Lập phiếu: tài liệu bổ sung và điều kiện phát hành

- [Feature lập phiếu](../03-feature-specs/hang-hoa/kiem-kho/FT-IC-019-create-stocktake.md), [AC lập phiếu](../06-testing/hang-hoa/kiem-kho/create-acceptance-criteria.md), [TC lập phiếu](../06-testing/hang-hoa/kiem-kho/create-test-cases.md).
- [Báo cáo hợp nhất cuối](../07-management/reviews/stocktake-final-review.md).
- Hai màn hình Functional Baseline v1.0, không đồng nghĩa với sẵn sàng deploy. Công thức tổng ròng, giá trị lệch, contract nhập XLSX và cấm hủy BALANCED đã chốt. Các mục còn chờ gồm giá vốn tồn âm, RBAC, icon, Khách đặt, mẫu thực tế, tích hợp nguồn và kỹ thuật; xem Dependency Register. Không bật các hành vi chưa xác nhận.


## Hàng hóa → Danh sách hàng hóa

- [SCR-PRODUCT-001 v1.0](../02-screen-specs/hang-hoa/danh-sach-hang-hoa/SCR-PRODUCT-001.md) — Functional Baseline giới hạn; không production-ready.
- [Feature index](../03-feature-specs/hang-hoa/danh-sach-hang-hoa/product-features.md), [Business Rules](../04-business-rules/product-rules.md), [Flow](../05-user-flows/hang-hoa/danh-sach-hang-hoa/product-flow.md), [AC/TC](../06-testing/hang-hoa/danh-sach-hang-hoa/product-ac-tc.md).
- [Dependency Register](../07-management/dependency-register.md); Final Review tại mục 18 của spec.

Không bật Xóa, Ngừng/Kích hoạt lại thực tế, In tem mã, bulk mutation và phần chưa có hợp đồng. Bản ZIP này là bản sao tích hợp từ baseline Kiểm kho, không ghi vào ổ D.

## Hàng hóa → Thiết lập giá

- [SCR-PRICE-001 Functional Baseline v1.0 giới hạn](../02-screen-specs/hang-hoa/thiet-lap-gia/SCR-PRICE-001.md)
- [Phân tích tham chiếu](../01-reference-analysis/hang-hoa/thiet-lap-gia/reference-notes.md)
- [Feature index](../03-feature-specs/hang-hoa/thiet-lap-gia/price-features.md)
- [Business Rules](../04-business-rules/pricing-rules.md)
- [User flows](../05-user-flows/hang-hoa/thiet-lap-gia/price-flow.md)
- [AC/TC](../06-testing/hang-hoa/thiet-lap-gia/price-ac-tc.md)
- [Báo cáo tích hợp](../07-management/reviews/price-draft-integration-review.md)

55 quyết định đã xác nhận (D54 xác nhận hoãn). Chốt Functional Baseline giới hạn, chưa production-ready. Các baseline Dashboard, Kiểm kho và Product giữ nguyên. Không sửa code.

## Final Review Hàng hóa

- [Báo cáo Final Review v1.0](../07-management/reviews/goods-final-review-v1.0.md). Bốn màn hình đã có Functional Baseline; không nghiệm thu production. Giữ các mục Deferred và hợp đồng tích hợp mở.

## Mua hàng → Nhà cung cấp

- [Danh sách và chi tiết SCR-PUR-SUP-001](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-001.md), [Tạo/sửa SCR-PUR-SUP-002](../02-screen-specs/mua-hang/nha-cung-cap/SCR-PUR-SUP-002.md) — Functional Baseline v1.0 giới hạn; chưa production-ready.
- [Tham chiếu](../01-reference-analysis/mua-hang/nha-cung-cap/reference-notes.md), [Feature](../03-feature-specs/mua-hang/nha-cung-cap/supplier-features.md), [BR](../04-business-rules/supplier-rules.md), [Flow](../05-user-flows/mua-hang/nha-cung-cap/supplier-flow.md), [AC/TC](../06-testing/mua-hang/nha-cung-cap/supplier-ac-tc.md), [Final Review](../07-management/reviews/supplier-final-review-v1.0.md).
- 62 câu đã xác nhận, gồm các quyết định hoãn. Mua hàng đã có Functional Baseline v1.0 giới hạn cho cả ba mục (xem dưới). Hợp đồng công nợ và Sổ quỹ còn mở. Bản sao ZIP được dựng từ Hàng hóa 54 file, không dùng nền Thiết lập giá Draft cũ.

## Mua hàng → Nhập hàng

- [SCR-PUR-IMP-001 — danh sách/inline](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.md) — Functional Baseline v1.0 giới hạn; 46 quyết định, 9 ảnh. [Bản HTML](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-001.html).
- [Tham chiếu](../01-reference-analysis/mua-hang/nhap-hang/reference-notes.md), [Feature](../03-feature-specs/mua-hang/nhap-hang/purchase-receipt-features.md), [BR](../04-business-rules/purchase-receipt-list-rules.md), [Flow](../05-user-flows/mua-hang/nhap-hang/purchase-receipt-list-flow.md), [AC/TC](../06-testing/mua-hang/nhap-hang/purchase-receipt-list-ac-tc.md), [Review](../07-management/reviews/purchase-receipt-list-review.md).
- SCR-PUR-IMP-002 có Functional Baseline v1.0 giới hạn từ 4 ảnh; Trả hàng nhập có baseline giới hạn (xem dưới). Các ảnh thiếu được giữ Pending, không bật hành vi chưa xác nhận. Chưa nghiệm thu production; không sửa code.

## Mua hàng → Lập phiếu nhập hàng

- [SCR-PUR-IMP-002 Functional Baseline v1.0](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.md) · [HTML](../02-screen-specs/mua-hang/nhap-hang/SCR-PUR-IMP-002.html).
- [Tham chiếu](../01-reference-analysis/mua-hang/nhap-hang/create-reference-notes.md), [Feature](../03-feature-specs/mua-hang/nhap-hang/purchase-receipt-create-features.md), [BR](../04-business-rules/purchase-receipt-create-rules.md), [Flow](../05-user-flows/mua-hang/nhap-hang/purchase-receipt-create-flow.md), [AC/TC](../06-testing/mua-hang/nhap-hang/purchase-receipt-create-ac-tc.md), [Final Review Nhập hàng](../07-management/reviews/purchase-receipt-final-review-v1.0.md) · [Review Draft lịch sử](../07-management/reviews/purchase-receipt-create-draft-review.md).
- 42/42 đề xuất đã xác nhận, gồm quyết định hoãn. Ảnh bổ sung Pending. Không bật posting production trước nghiệm thu kỹ thuật và liên module. Trả hàng nhập có baseline giới hạn (xem dưới).

## Mua hàng → Trả hàng nhập và Final Review

- [SCR-PUR-RET-001](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-001.md)
- [SCR-PUR-RET-002](../02-screen-specs/mua-hang/tra-hang-nhap/SCR-PUR-RET-002.md)
- [12 ảnh tham chiếu](../01-reference-analysis/mua-hang/tra-hang-nhap/reference-notes.md)
- [Feature index](../03-feature-specs/mua-hang/tra-hang-nhap/purchase-return-features.md)
- [68 quyết định / BR](../04-business-rules/purchase-return-rules.md)
- [Flow](../05-user-flows/mua-hang/tra-hang-nhap/purchase-return-flow.md)
- [AC/TC](../06-testing/mua-hang/tra-hang-nhap/purchase-return-ac-tc.md)
- [Final Review Mua hàng v1.0](../07-management/reviews/purchase-final-review-v1.0.md)

Cả ba mục Mua hàng đã có Functional Baseline v1.0 giới hạn; chưa production-ready. Những nguồn phụ thuộc, nghiệp vụ hoãn và kiểm thử kỹ thuật vẫn mở.


## Đơn hàng → Hóa đơn chính

- [SCR-ORD-INV-001 v1.0.1](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.md) · [HTML](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-001.html)
- [Reference](../01-reference-analysis/don-hang/hoa-don/reference-notes.md), [Feature](../03-feature-specs/don-hang/hoa-don/invoice-list-features.md), [BR](../04-business-rules/invoice-list-rules.md), [Flow](../05-user-flows/don-hang/hoa-don/invoice-list-flow.md), [AC/TC](../06-testing/don-hang/hoa-don/invoice-list-ac-tc.md), [Review](../07-management/reviews/invoice-list-review-v1.0.md).
- 60/60 quyết định xác nhận, bao gồm Pending. Chỉ baseline danh sách/chi tiết, chưa production-ready. Đặt hàng có BOOK-001/002/003 baseline giới hạn; + Tạo mới có baseline giới hạn; hai tab Lịch sử thanh toán/chiết khấu đã loại khỏi UI, giữ dữ liệu nghiệp vụ. Không làm bộ lọc Đối tác giao hàng/Kênh bán.


## Đơn hàng → Tạo hóa đơn (Functional Baseline v1.0 giới hạn)

- [SCR-ORD-INV-002](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md) · [HTML](../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.html).
- [Tham chiếu](../01-reference-analysis/don-hang/hoa-don/create-reference-notes.md), [Feature](../03-feature-specs/don-hang/hoa-don/invoice-create-features.md), [BR](../04-business-rules/invoice-create-rules.md), [Flow](../05-user-flows/don-hang/hoa-don/invoice-create-flow.md), [AC/TC](../06-testing/don-hang/hoa-don/invoice-create-ac-tc.md), [Review](../07-management/reviews/invoice-create-draft-review.md).
- 131/131 đề xuất xác nhận cho cả ba chế độ, gồm quyết định hoãn. COD, checkout và posting chi tiết còn mở. Kênh bán giữ ở create; đối tác không chức năng. Chưa production-ready.

[Final Review Hóa đơn v1.0](../07-management/reviews/invoice-final-review-v1.0.md). Đặt hàng BOOK-001/002/003 đã phân tích, Trả hàng còn mở. Hai tab lịch sử tài chính ngoài scope UI.

## Đơn hàng → Đặt hàng (BOOK-001 Functional Baseline v1.0 giới hạn)

- [Danh sách và chi tiết](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md) · [HTML](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.html).
- [Reference](../01-reference-analysis/don-hang/dat-hang/reference-notes.md)
- [Feature](../03-feature-specs/don-hang/dat-hang/booking-features.md)
- [BR](../04-business-rules/booking-rules.md)
- [Flow](../05-user-flows/don-hang/dat-hang/booking-flow.md)
- [AC/TC](../06-testing/don-hang/dat-hang/booking-ac-tc.md)
- [Review](../07-management/reviews/booking-list-review-v1.0.md)
- 63/63 quyết định xác nhận; Đặt hàng không ảnh hưởng kho và không giữ hàng. BOOK-002/003 có baseline giới hạn; không production-ready. Hóa đơn đã cập nhật INV2-D93/94 theo quyết định mới.

## Đơn hàng → Hoàn thiện Đặt hàng v1.0 giới hạn
- [BOOK-001 v1.0.1](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-001.md), [BOOK-002](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.md) · [HTML](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-002.html), [BOOK-003](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.md) · [HTML](../02-screen-specs/don-hang/dat-hang/SCR-ORD-BOOK-003.html).
- [5 ảnh bổ sung](../01-reference-analysis/don-hang/dat-hang/create-process-reference-notes.md), [Feature](../03-feature-specs/don-hang/dat-hang/booking-features.md), [BR](../04-business-rules/booking-rules.md), [Flow](../05-user-flows/don-hang/dat-hang/booking-flow.md), [AC/TC](../06-testing/don-hang/dat-hang/booking-ac-tc.md), [Final Review](../07-management/reviews/booking-final-review-v1.0.md).
- 115 quyết định đã xác nhận, bao gồm hoãn. Không trừ hoặc giữ tồn khi đặt; chuyển cọc không thu trùng; chỉ chuyển toàn bộ phần chưa xử lý. Chưa production-ready; các nghiệp vụ Pending không bật. Tiếp theo Trả hàng, Vận đơn, Quản lý giao hàng.

## Đơn hàng → Trả hàng bán (RET-001 v1.0 giới hạn)

- [Danh sách và chi tiết](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [HTML](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.html)
- [Reference](../01-reference-analysis/don-hang/tra-hang/reference-notes.md) · [Feature](../03-feature-specs/don-hang/tra-hang/sales-return-features.md) · [BR](../04-business-rules/sales-return-rules.md) · [Flow](../05-user-flows/don-hang/tra-hang/sales-return-flow.md) · [AC/TC](../06-testing/don-hang/tra-hang/sales-return-ac-tc.md) · [Review](../07-management/reviews/sales-return-list-review-v1.0.md)
- 77 quyết định xác nhận. RET-001 giữ baseline; RET-002 đã có ảnh, Draft v0.2; chưa production-ready. Giữ hai tab của Trả hàng. Quy tắc cost lịch sử, cấn nợ gốc và thực hoàn tiền một lần được làm rõ trong BR dùng chung.

## Đơn hàng → Trả hàng bán — tổng hợp Review v0.2 (04/12/2026)

[RET-002 Draft v0.2](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md) · [HTML](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.html) · [6 ảnh phân tích](../01-reference-analysis/don-hang/tra-hang/create-reference-notes.md) · [Review tổng hợp](../07-management/reviews/sales-return-consolidated-review-v0.2.md). 15 ảnh cả mục; giữ 77 quyết định cũ, bổ sung 6 nhóm xác nhận trực tiếp (gồm đính chính ảnh 5–6); 57 cặp AC/TC thiết kế chưa chạy. Hàng đổi, giao hàng, hủy, phí, Sổ quỹ và RBAC còn mở; không chốt v1.0 toàn mục.

Đính chính v0.2: ảnh 5 là giao dịch đổi hàng (759.000 − 39.000 = 720.000); ảnh 6 là giao dịch khác, chỉ minh họa in phiếu 759.000. Không có sai lệch giữa hai ảnh. Đã đóng vấn đề đối chiếu ảnh và hoàn thành rà soát tài liệu trong phạm vi hiện có; tiếp theo Vận đơn. RET-001 v1.0 và Review danh sách là baseline lịch sử, các ghi chú chờ ảnh RET-002 trong đó đã được cập nhật bởi RET-002 v0.2 và Review tổng hợp. Các hợp đồng tài chính/kho chưa xác nhận vẫn Pending.

## Đơn hàng → Vận đơn (04/12/2026)

[SCR-ORD-SHIP-001 v1.0](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.md) · [HTML](../02-screen-specs/don-hang/van-don/SCR-ORD-SHIP-001.html) · [Tham chiếu](../01-reference-analysis/don-hang/van-don/reference-notes.md) · [Feature](../03-feature-specs/don-hang/van-don/shipment-features.md) · [BR](../04-business-rules/shipment-rules.md) · [Flow](../05-user-flows/don-hang/van-don/shipment-flow.md) · [AC/TC](../06-testing/don-hang/van-don/shipment-ac-tc.md) · [Review](../07-management/reviews/shipment-final-review-v1.0.md).

83/83 quyết định; 10 ảnh; 12 feature, 15 BR, 38 cặp AC/TC thiết kế. Không đối tác, một vận đơn giao đi/hóa đơn; lifecycle, COD, xuất/hoàn kho là Pending tại thời điểm baseline Vận đơn; hiện xem cập nhật DEL bên dưới. Không production-ready.


## Đơn hàng → Quản lý giao hàng & Final Review (04/12/2026)
[DEL-001](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-001.md) · [DEL-002](../02-screen-specs/don-hang/quan-ly-giao-hang/SCR-ORD-DEL-002.md) · [BR-DEL](../04-business-rules/delivery-rules.md) · [AC/TC](../06-testing/don-hang/quan-ly-giao-hang/delivery-ac-tc.md) · [Review DEL](../07-management/reviews/delivery-final-review-v1.0.md) · [Final Review Đơn hàng](../07-management/reviews/orders-final-review-v1.0.md).
77 quyết định được duyệt; 5/5 mục Đơn hàng đã phân tích. Mốc xuất kho **Đã lấy hàng** thay các ghi chú Pending cũ về mốc này; vòng đời chính, mapping hóa đơn và COD độc lập đã chốt. RET-002 vẫn Draft v0.2, hàng đổi và các dependency còn mở. Không production-ready. Không có Dòng tiền, đối tác hoặc kết nối trong DEL.


## Khách hàng — Functional Baseline v1.0 giới hạn (04/12/2026)

[Đặc tả](../02-screen-specs/khach-hang/SCR-CUS-001.md) · [HTML](../02-screen-specs/khach-hang/SCR-CUS-001.html) · [Final Review](../07-management/reviews/customer-final-review-v1.0.md) · [Quyết định](../07-management/decisions/customer-decisions-v1.0.md) · [AC/TC](../06-testing/khach-hang/customer-ac-tc.md).

Phê duyệt 132 mục với yêu cầu cuối loại nhóm khách, chiết khấu thanh toán và QR khách (D112–114 thay thế). Thiết lập giá không còn phạm vi nhóm khách. Nguyên tắc công nợ đã chốt; hợp đồng Sổ quỹ và triển khai vẫn Pending.

## Nhân viên — Functional Baseline v1.0 giới hạn (04/12/2026)

[Đặc tả](../02-screen-specs/nhan-vien/SCR-EMP-001.md) · [HTML](../02-screen-specs/nhan-vien/SCR-EMP-001.html) · [60 quyết định](../07-management/decisions/employee-decisions-v1.0.md) · [Final Review](../07-management/reviews/employee-final-review-v1.0.md) · [Quyền sơ bộ](../07-management/employee-permission-catalog-v0.1.md) · [Hợp đồng dùng chung](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) · [AC/TC](../06-testing/nhan-vien/employee-ac-tc.md).

Không HR/payroll; Admin và Staff, quyền riêng deny-by-default; hồ sơ có thể không có account. Mã/ID lịch sử bất biến theo hợp đồng, tên snapshot. Mật khẩu password-only tối thiểu 15 ký tự. Ma trận quyền, auth và triển khai Pending. Tiếp theo Sổ quỹ.

## Sổ quỹ — Functional Baseline v1.0 giới hạn (04/12/2026)

[Đặc tả](../02-screen-specs/so-quy/SCR-CASH-001.md) · [HTML](../02-screen-specs/so-quy/SCR-CASH-001.html) · [Review](../07-management/reviews/cashbook-final-review-v1.0.md) · [115 quyết định + 8 phương án](../07-management/decisions/cashbook-decisions-v1.0.md) · [Tích hợp và dependency](../07-management/integrations/cashbook-integration-register.md) · [AC/TC](../06-testing/so-quy/cashbook-ac-tc.md).

16 ảnh, 13 ảnh thiếu Pending. Tiền mặt/Ngân hàng/Tổng quỹ, không ví; actual cash, không double count, FIFO/manual allocation, transfer 2 vế, không sửa trực tiếp tiền. Chỉ chốt nguyên tắc; các gate RET-002, COD custody/fee, cutoff, opening, reversal và ma trận quyền vẫn mở. Không production-ready. Tiếp theo Báo cáo.

## Báo cáo → Cuối ngày — Functional Baseline v1.0 giới hạn (05/12/2026)

[Đặc tả](../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.md) · [HTML](../02-screen-specs/bao-cao/cuoi-ngay/SCR-REPORT-001.html) · [Review](../07-management/reviews/reports/report-daily-final-review-v1.0.md) · [82 quyết định](../07-management/decisions/report-daily-decisions-v1.0.md) · [Reference](../01-reference-analysis/bao-cao/cuoi-ngay/reference-notes.md) · [Features](../03-feature-specs/bao-cao/report-daily-features.md) · [Viewer](../03-feature-specs/common/FT-COMMON-005-report-viewer.md) · [BR](../04-business-rules/report-daily-rules.md) · [Flow](../05-user-flows/bao-cao/report-daily-flow.md) · [AC/TC](../06-testing/bao-cao/report-daily-ac-tc.md) · [Tích hợp](../07-management/integrations/report-daily-integration-register.md).

82/82 xác nhận; 4 ảnh, 9 ảnh thiếu Pending; chỉ 1/7 màn hình có baseline. Không Báo cáo Tài chính/Kênh bán hàng; giữ ledger và hạch toán. BR-REV/BR-CASH canonical. Chưa production-ready; tiếp theo Báo cáo bán hàng.

## Báo cáo → Bán hàng — Functional Baseline v1.0 giới hạn (05/12/2026)

[Spec](../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.md) · [HTML](../02-screen-specs/bao-cao/ban-hang/SCR-REPORT-002.html) · [Review](../07-management/reviews/reports/report-sales-final-review-v1.0.md) · [100 quyết định](../07-management/decisions/report-sales-decisions-v1.0.md) · [Reference](../01-reference-analysis/bao-cao/ban-hang/reference-notes.md) · [Features](../03-feature-specs/bao-cao/report-sales-features.md) · [Chart](../03-feature-specs/common/FT-COMMON-006-report-chart.md) · [BR](../04-business-rules/report-sales-rules.md) · [Flow](../05-user-flows/bao-cao/report-sales-flow.md) · [AC/TC](../06-testing/bao-cao/report-sales-ac-tc.md) · [Integration](../07-management/integrations/report-sales-integration-register.md).

100/100 xác nhận, 13 ảnh Pending; 2/7 màn hình baseline. Bảng giá Pending. Lợi nhuận gộp theo giao dịch, thực thu theo BR-REV; chưa production-ready; tiếp theo Đặt hàng.

## Báo cáo → Đặt hàng — Functional Baseline v1.0 giới hạn (05/12/2026)

[SCR-REPORT-003](../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md) · [SCR-REPORT-003](../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.html) · [report-booking-final-review-v1.0](../07-management/reviews/reports/report-booking-final-review-v1.0.md) · [report-booking-decisions-v1.0](../07-management/decisions/report-booking-decisions-v1.0.md) · [reference-notes](../01-reference-analysis/bao-cao/dat-hang/reference-notes.md) · [report-booking-features](../03-feature-specs/bao-cao/report-booking-features.md) · [report-booking-rules](../04-business-rules/report-booking-rules.md) · [report-booking-flow](../05-user-flows/bao-cao/report-booking-flow.md) · [report-booking-ac-tc](../06-testing/bao-cao/report-booking-ac-tc.md) · [report-booking-integration-register](../07-management/integrations/report-booking-integration-register.md)

100/100 xác nhận; 11 ảnh Pending; 3/7 baseline. Báo cáo nhu cầu, không doanh thu/tồn kho. Tiếp theo Báo cáo hàng hóa.

## Báo cáo → Hàng hóa — Functional Baseline v1.0 giới hạn (05/12/2026)

[SCR-REPORT-004](../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md) · [reference-notes](../01-reference-analysis/bao-cao/hang-hoa/reference-notes.md) · [report-goods-features](../03-feature-specs/bao-cao/report-goods-features.md) · [report-goods-rules](../04-business-rules/report-goods-rules.md) · [report-goods-flow](../05-user-flows/bao-cao/report-goods-flow.md) · [report-goods-ac-tc](../06-testing/bao-cao/report-goods-ac-tc.md) · [report-goods-decisions-v1.0](../07-management/decisions/report-goods-decisions-v1.0.md) · [report-goods-integration-register](../07-management/integrations/report-goods-integration-register.md) · [report-goods-final-review-v1.0](../07-management/reviews/reports/report-goods-final-review-v1.0.md) · [SCR-REPORT-004](../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.html)

125+6 xác nhận; 16 ảnh Pending; 4/7 màn có baseline. Bán hàng chốt UI, 4 mối quan tâm kho/lợi nhuận chỉ nguyên tắc. Không production-ready. Tiếp theo Báo cáo khách hàng.

## Báo cáo → Khách hàng — Functional Baseline v1.0 giới hạn (05/12/2026)

[SCR-REPORT-005](../02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.md) · [HTML](../02-screen-specs/bao-cao/khach-hang/SCR-REPORT-005.html) · [Quyết định](../07-management/decisions/report-customer-decisions-v1.0.md) · [Review](../07-management/reviews/reports/report-customer-final-review-v1.0.md) · [Reference](../01-reference-analysis/bao-cao/khach-hang/reference-notes.md) · [Integration](../07-management/integrations/report-customer-integration-register.md). 115+6 xác nhận; 15 Pending; 5/7 màn. Tiếp theo Nhà cung cấp. Không production-ready.

## Báo cáo → Nhà cung cấp — Functional Baseline v1.0 giới hạn (05/12/2026)

[SCR-REPORT-006](../02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.md) · [HTML](../02-screen-specs/bao-cao/nha-cung-cap/SCR-REPORT-006.html) · [Quyết định](../07-management/decisions/report-supplier-decisions-v1.0.md) · [Feature](../03-feature-specs/bao-cao/report-supplier-features.md) · [Business rules](../04-business-rules/report-supplier-rules.md) · [Flow](../05-user-flows/bao-cao/report-supplier-flow.md) · [AC/TC](../06-testing/bao-cao/report-supplier-ac-tc.md) · [Reference](../01-reference-analysis/bao-cao/nha-cung-cap/reference-notes.md) · [Integration](../07-management/integrations/report-supplier-integration-register.md) · [Final review](../07-management/reviews/reports/report-supplier-final-review-v1.0.md)

72/72 xác nhận; 11 Pending; 6/7 màn. Tiếp theo Nhân viên. Không production-ready.

## Báo cáo → Nhân viên — Functional Baseline v1.0 giới hạn (05/12/2026)

[Spec](../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.md) · [HTML](../02-screen-specs/bao-cao/nhan-vien/SCR-REPORT-007.html) · [Quyết định](../07-management/decisions/report-employee-decisions-v1.0.md) · [Review](../07-management/reviews/reports/report-employee-final-review-v1.0.md) · [AC/TC](../06-testing/bao-cao/report-employee-ac-tc.md) · [Integration](../07-management/integrations/report-employee-integration-register.md).

76/76 xác nhận, 10 ảnh Pending. Bán hàng chốt theo ảnh; Lợi nhuận/Hàng bán theo nhân viên chỉ chốt nguyên tắc.

## MOD-REPORT — 7/7 Functional Baseline v1.0 giới hạn

[Final Review toàn module](../07-management/reviews/reports/report-module-final-review-v1.0.md) · [HTML](../07-management/reviews/reports/report-module-final-review-v1.0.html). 7/7 màn, 682 quyết định/phương án, 85 hạng mục ảnh Pending. Không production-ready. Các mốc 1/7–6/7 phía trên là lịch sử tiến độ.

## Thiết lập → Hàng hóa

[SCR-SETTINGS-GOODS-001 v1.0](../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.md) · [HTML](../02-screen-specs/thiet-lap/hang-hoa/SCR-SETTINGS-GOODS-001.html) · [Review](../07-management/reviews/settings-goods-final-review-v1.0.md). 105/105 xác nhận; 14 ảnh, 10 Pending (lô/HSD chưa bật). [AC/TC](../06-testing/settings-goods-acceptance-test-cases.md). Các số liệu 30/31 màn ở baseline cấp hệ thống là snapshot trước khi thêm phạm vi Thiết lập; chưa hoàn tất toàn bộ Thiết lập.

## Consolidation candidate v1.1 — nguồn hiện hành

Bản hợp nhất có giới hạn: 33 screen spec, 32 baseline giới hạn, RET-002 Draft v0.2; 11 trang Thiết lập đã duyệt nhưng chưa có văn bản nguồn. Không dùng để triển khai production.

[Quản lý mẫu in](../02-screen-specs/thiet-lap/mau-in/SCR-SETTINGS-PRINT-001.md) · [Nguồn cần thu hồi](../07-management/traceability/settings-source-recovery-v1.1.md) · [Hợp đồng liên module](../08-system-review/System_Cross_Module_Contracts_v1.1.md) · [Pending triage](../08-system-review/pending/System_Pending_Triage_v1.1.md) · [Manifest nguồn](../08-system-review/traceability/System_Current_Source_Manifest_v1.1.md) · [Báo cáo hợp nhất](../08-system-review/reviews/System_Consolidation_Report_v1.1.md).

Nguồn ưu tiên vẫn là [SFB v1.0](../08-system-review/System_Functional_Baseline_v1.0.md) ở các override đã chỉ định. Các mốc cũ chỉ là lịch sử. Không tự đóng gate hoặc bật Pending.


## Nguồn Thiết lập phục hồi v1.2

05/12/2026: [11 trang Thiết lập phục hồi](../01-reference-analysis/thiet-lap/recovered-v1.2/README.md); 765 đề xuất có xác nhận theo nhóm, chưa có văn bản từng đề xuất. Trạng thái SOURCE MISSING giữ nguyên; không thêm vào số màn baseline, không cấp mã mới, không đóng Pending.


> Cập nhật phạm vi phục hồi v1.3: xem [báo cáo và danh mục tài liệu mới](../08-system-review/recovery/Settings_Exact_Recovery_v1.3.md). 245 câu nguyên văn, 90 câu tóm lược, 430 câu chưa có văn bản từng câu. Số liệu v1.1/v1.2 ở trên là lịch sử.


## Rà soát quyết định v1.4 — bước 3–4

[Đối chiếu quyết định và chỉ mục ưu tiên mới](../08-system-review/reviews/System_Decision_Reconciliation_v1.4.md): áp dụng quy tắc nguồn đã xác nhận tại điểm mâu thuẫn; giữ nguyên các quyết định lịch sử và gate. Chưa có đầy đủ 520 câu nguyên văn Thiết lập; không coi đây là Final Functional Baseline.

## Điểm vào v1.5 (snapshot lịch sử)

Các số liệu v1.0–v1.4 ở trên là lịch sử. [08-system-review/pending/System_Sync_Pending_Report_v1.5.md](../08-system-review/pending/System_Sync_Pending_Report_v1.5.md) · [08-system-review/System_Traceability_Catalog_v1.5.md](../09-archive/previous-versions/System_Traceability_Catalog_v1.5.md) · [07-management/settings-decision-trace-v1.5.md](../09-archive/previous-versions/settings-decision-trace-v1.5.md) · [04-business-rules/settings-cross-cutting-rules-v1.5.md](../04-business-rules/settings-cross-cutting-rules-v1.5.md) · [06-testing/settings-security-lock-audit-ac-tc-v1.5.md](../06-testing/settings-security-lock-audit-ac-tc-v1.5.md) · [07-management/pending-settings-register-v1.5.md](../09-archive/previous-versions/pending-settings-register-v1.5.md). 36 màn có file đặc tả, 13 trang Thiết lập đã duyệt nhưng 8 thiếu nguyên văn. Chưa Final Baseline; 520 câu thiếu nguyên văn; RET-002 Draft và mọi gate vẫn giữ.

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
