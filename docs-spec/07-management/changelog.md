# Changelog

> **Bản hiện hành v1.8 — 06/12/2026:** Thiết lập 13/13 trang; 955/955 quyết định có văn bản chi tiết theo số câu. 44 Screen Spec Markdown (43 baseline giới hạn, RET-002 Draft). [Báo cáo v1.8](../08-system-review/recovery/Settings_Recovery_Final_Two_Pages_v1.8.md) · [Truy vết hiện hành](traceability/settings-decision-trace-v1.8.md) · [Pending hiện hành](pending-settings-register-v1.8.md) · [Danh mục tài liệu](../08-system-review/System_Traceability_Catalog_v1.8.md). Các số liệu, mục thiếu nguồn và các nhãn hiện hành trong snapshot cũ chỉ có giá trị lịch sử. Chưa xác nhận production-ready.

| Ngày | Tài liệu | Thay đổi |
|---|---|---|
| 01/12/2026 | SCR-IC-001 v1.0 | Đồng bộ bản baseline đã chốt trong chat; giữ 18 feature, 82 AC, 48 TC, 48 EC, 20 dependency |
| 01/12/2026 | SCR-IC-002 v0.1 | Tạo Draft từ 9 ảnh phân tích và các quy tắc kế thừa; chưa chốt |
| 01/12/2026 | Tài liệu chung | Cập nhật danh mục, BR-IC, BR-INV, BR-ACT, FT-COMMON-001/002/003, Decision Log, Dependency Register, luồng, README |
| 01/12/2026 | Dashboard v1.0 | Khôi phục chi tiết đã chốt về 4 nhóm KPI, 5 kỳ, mặc định Top SKU, SKU còn hàng và sự kiện kiểm kho; không thay đổi quyết định gốc |

Bản cập nhật trên bản sao ZIP; không chỉnh mã nguồn, không thay file trên ổ D.


## Hợp nhất sau xác nhận IC-DEC-21–25 (01/12/2026)

Đối chiếu cả hai ZIP review. Khôi phục bộ gốc đầy đủ hơn (36 Markdown), hợp nhất 18 quyết định lập phiếu và 5 quyết định mới; giữ đường dẫn, mã gốc, bổ sung FT-IC-019 và AC/TC-ICC để tránh đụng mã danh sách. Sửa bảng quyết định 4 cột, cập nhật BR, AC/TC, flow, dependencies, README. Hai màn hình Functional Baseline v1.0; chưa production-ready. Không sửa code, không chạy test ứng dụng.


## Product Functional Baseline v1.0

01/12/2026: hợp nhất SCR-PRODUCT-001 v0.5 và 7 quyết định 60–66; 64/66 xác nhận, 37 BR, 53 AC/TC. Bổ sung chỉ mục chức năng, tham chiếu nghiệp vụ, luồng, kiểm thử, quyết định và dependency. Các file cũ được giữ; không thay đổi code; chức năng Deferred/Pending không bật. Không xác nhận deploy.

## Thiết lập giá — tích hợp Draft v0.2 (02/12/2026)

Khôi phục Product baseline 46 file, hợp nhất addendum v0.2, ghi nhận 40 quyết định và 18 ảnh, bổ sung câu 41–55 ở trạng thái Pending, chỉ mục nghiệp vụ/flow/AC-TC. Không thay đổi đặc tả Dashboard, Kiểm kho và Product v1.0. Chưa chạy kiểm thử ứng dụng.

## Thiết lập giá — Functional Baseline v1.0 (02/12/2026)

Xác nhận D41–55, cập nhật 55 quyết định, 25 BR, 25 AC/TC, giữ 11 mã feature và các AC/TC v0.2; quản lý bảng đã tạo Deferred. Đồng bộ tài liệu chung, thêm Final Review Hàng hóa. Không sửa code; không nghiệm thu production.

## Nhà cung cấp — Functional Baseline v1.0 (02/12/2026)

Hợp nhất phần NCC từ hai MD và ZIP supplier Draft v0.2 vào baseline Hàng hóa 54 file (không dùng nền Price Draft). Giữ 17 mã quy tắc/22 AC-TC cũ, cập nhật D36/D37 và bổ sung D38–62. Tạo 13 feature, 33 BR, 42 cặp AC/TC đặc tả. Phần tài chính chưa sẵn sàng production. Không sửa code, không chạy test ứng dụng.

## Nhập hàng danh sách — Functional Baseline v1.0 giới hạn (02/12/2026)

Từ Supplier Baseline 65 file; thêm SCR-PUR-IMP-001 MD/HTML, 9 ảnh tham chiếu dạng phân tích, 46 quyết định, 11 feature, 24 BR, 26 AC/TC, flow/review và dependency. Giữ nguyên các đặc tả trước. IMP-002 và Trả hàng nhập chưa chốt; không chạy test ứng dụng.

## Lập phiếu nhập hàng — Draft v0.1 (02/12/2026)

Từ ZIP 73 file, thêm 4 ảnh dưới dạng phân tích, 42 đề xuất mới chưa xác nhận, 9 feature, 42 BR ứng viên, 29 AC/TC. Giữ nguyên baseline các màn trước, chưa nghiệm thu production.

## Lập phiếu nhập hàng — Functional Baseline v1.0 giới hạn (02/12/2026)

Từ ZIP 81 file, xác nhận IMP2-D01–42. Giữ 9 feature, 42 BR, 29 AC/TC thiết kế. Đồng bộ nguồn tổng danh sách D39, nguồn giá nhập cuối/giá vốn không âm và công nợ. Thêm Final Review hai màn Nhập hàng. Không đổi nội dung các màn Dashboard/Hàng hóa/NCC; không chạy ứng dụng hoặc xác nhận production readiness.

## 02/12/2026 — Mua hàng v1.0 giới hạn
- Từ ZIP Purchase Receipt Baseline 82 file: bổ sung 2 screen Trả hàng, HTML, reference/feature/BR/flow/AC-TC và Final Review.
- Chốt 68 quyết định; cập nhật inventory, decision/dependency log, README và addendum liên module. Giữ nguyên các file screen trước.
- Chưa kiểm thử app, không production-ready; không sửa code.


## 02/12/2026 — Hóa đơn chính v1.0 giới hạn

Từ baseline Mua hàng 93 file, thêm SCR-ORD-INV-001, 16 ảnh phân tích, 60 quyết định, 9 feature, 26 AC/TC, review và các mục nhắc lại. Chưa chốt tạo hóa đơn, Đặt hàng, thanh toán/chiết khấu, giao hàng hoặc toàn module. Không sửa code, chưa kiểm thử ứng dụng.


## 02/12/2026 — Tạo hóa đơn Draft v0.1

Từ ZIP 101 file, thêm 13 ảnh dạng phân tích, 42 quyết định được xác nhận, 9 feature, 18 AC/TC thiết kế. Giữ nguyên các spec baseline cũ. Chưa chốt hai mode và nghiệp vụ tài chính; không production-ready.

## 02/12/2026 — Tạo hóa đơn Draft v0.2 / Hóa đơn danh sách v1.0.1

Thêm 10 ảnh dạng phân tích, 37 quyết định xác nhận; 4 feature và 14 cặp AC/TC. Cập nhật phạm vi danh sách chỉ 2 tab, đóng REM-ORD-002/003; giữ dữ liệu tài chính. Không chốt Bán nhanh hoặc checkout; chưa test ứng dụng.

## 03/12/2026 — Hóa đơn tạo mới Functional Baseline v1.0 giới hạn

Từ ZIP 109 file: thêm 8 ảnh dạng phân tích, 52 quyết định, 6 nhóm feature, 13 cặp AC/TC và Final Review Hóa đơn. Giữ SCR-ORD-INV-001 v1.0.1 hai tab; đồng bộ dependency, không nghiệm thu production hoặc chạy test.

## 03/12/2026 — BOOK-001 v1.0 giới hạn

Bổ sung đặc tả danh sách/chi tiết Đặt hàng, 63 quyết định, 10 ảnh, 9 feature, 12 BR và 30 AC/TC. Cập nhật hẹp Hóa đơn về KH đặt/khả dụng và reminder; bổ sung hợp đồng kho và doanh thu. Không chốt BOOK-002/003, không sửa ứng dụng, không nghiệm thu production.

## 03/12/2026 — Đặt hàng v1.0 giới hạn
- Thêm BOOK-002/003 Markdown + HTML, 5 ảnh phân tích, 52 quyết định, 24 cặp AC/TC và Final Review.
- BOOK-001 v1.0.1 cập nhật tham chiếu, chỉ số nghĩa vụ/còn phải trả; không thay scope danh sách.
- Đồng bộ hợp đồng Đặt hàng/Hóa đơn/Revenue, trạng thái nhắc ảnh, feature và screen inventory. Chưa chạy ứng dụng, chưa sửa code.

- SCR-ORD-INV-002 v1.0.2: cập nhật trạng thái nguồn Đặt hàng và hợp đồng chuyển hóa đơn; không thay nghiệp vụ Hóa đơn trực tiếp.

## RET-001 v1.0 giới hạn — 04/12/2026

9 ảnh; 77 quyết định; 11 feature, 16 BR, 45 AC/TC. Thêm đặc tả/HTML, reference, feature, BR, flow, AC/TC, review. Cập nhật chỉ mục, dependency, decision, BR Inventory/Invoice/Customer/Revenue và ca kiểm thử Dashboard. Không thay các màn hình baseline cũ. RET-002 chờ ảnh; không chạy test ứng dụng, không sửa code.

## 04/12/2026 — Trả hàng bán, tổng hợp Review v0.1

Từ ZIP 134 file, bổ sung RET-002 Draft v0.1 MD/HTML, phân tích 6 ảnh, Review tổng hợp MD/HTML, 12 cặp AC/TC thiết kế, cập nhật chỉ mục và các tài liệu Trả hàng. Bảo toàn 77 quyết định và RET-001 baseline; thêm 5 nhóm xác nhận trực tiếp. Hàng đổi và posting còn gate; in/hủy in không hủy phiếu hoàn tất. Không chạy ứng dụng, không sửa code.

## 04/12/2026 — Trả hàng bán, đính chính Review v0.2

Người dùng xác nhận ảnh 5 (hàng đổi, chênh 720.000) và ảnh 6 (in phiếu 759.000) thuộc hai giao dịch khác nhau. Đóng vấn đề đối chiếu ảnh, giữ riêng các dependency nghiệp vụ chưa chốt. Nâng RET-002 và Review lên v0.2; giữ RET-001 v1.0 và 77 quyết định ban đầu, bổ sung xác nhận RET2-C06. Hoàn thành rà soát phạm vi ảnh để chuyển sang Vận đơn; không tuyên bố toàn bộ Trả hàng đạt v1.0 hoặc production-ready. Không chạy test ứng dụng, không sửa code.

## 04/12/2026 — Vận đơn v1.0 giới hạn

Từ ZIP Trả hàng v0.2 139 file, thêm 10 ảnh phân tích, 83 quyết định, 12 feature, 15 BR, 38 cặp AC/TC, review và addendum liên module. Giữ nguyên các đặc tả màn hình trước đó; không kiểm thử ứng dụng, không sửa code. Quản lý giao hàng tiếp theo.


## 04/12/2026 — DEL và Final Review Đơn hàng
- Thêm DEL-001/002 v1.0 giới hạn, 77 quyết định, BR-DEL, reference, feature, flow, AC/TC và review.
- Cập nhật INV-001 v1.0.2, INV-002 v1.0.3, SHIP-001 v1.0.1 và ghi chú liên module về xuất kho tại Đã lấy hàng, mapping hóa đơn, COD và hoàn tồn. Các dòng quyết định cũ giữ lịch sử, BR-DEL ưu tiên cho mốc đã chốt.
- Giữ RET-002 Draft v0.2; không mở các tính năng Pending. Final Review 5 mục, chưa production-ready, không chạy test ứng dụng.


## 2026-12-04 — Customer Baseline v1.0

Thêm SCR-CUS-001, 12 nhóm tính năng, reference/flow/AC-TC, 132 quyết định và review. D112–114 thay thế; D02–04 loại nhóm. Hiệu chỉnh giá v1.0.1 về phạm vi nhóm; bổ sung hợp đồng Customer liên Hóa đơn, Đặt hàng, Trả hàng, Vận đơn, Revenue. Giữ baseline trước và trạng thái RET-002 Draft v0.2; chưa deploy.

## Nhân viên v1.0 — 04/12/2026

Bổ sung SCR-EMP-001, quyết định, feature, BR, selector chung, flow, AC/TC, review, catalog quyền sơ bộ. Cập nhật danh mục, README, dependency/decision log và liên kết BR liên module. Không xóa file nguồn; không đổi trạng thái nghiệp vụ ngoài phạm vi nhân viên. Không sửa code, không chạy test ứng dụng.

## Sổ quỹ v1.0 — 04/12/2026

Thêm SCR-CASH-001, 115 quyết định + 8 phương án, 16 ảnh phân tích, 13 ảnh thiếu, 12 FT, 17 BR, 56 cặp AC/TC thiết kế, review và hợp đồng liên module. Cập nhật danh mục, quyền sơ bộ và BR liên quan. Không xóa file nguồn, không mở gate RET-002, không sửa code, không chạy test ứng dụng.

## 05/12/2026 — Báo cáo cuối ngày v1.0 giới hạn

Thêm SCR-REPORT-001 MD/HTML, FT-COMMON-005, features, BR, flow, AC/TC, reference, decisions, integration, review. 82 quyết định; 9 ảnh Pending. Loại Báo cáo Kênh bán và Tài chính khỏi scope UI; giữ dữ liệu nguồn. Cập nhật index, quyền và hợp đồng nguồn, không sửa app.

## 05/12/2026 — Báo cáo bán hàng v1.0 giới hạn

100 quyết định; 4 ảnh, 13 Pending; 10 FT riêng + common chart, 12 BR, 43 cặp AC/TC thiết kế. Bổ sung spec MD/HTML, review, reference, flow, integration, decisions, common chart; cập nhật catalog/index, không thay đổi ứng dụng.

## 05/12/2026 — Báo cáo đặt hàng v1.0 giới hạn

100 quyết định, 5 ảnh, 11 Pending, 10 FT, 12 BR, 42 cặp AC/TC thiết kế. Thêm spec, reference, feature, BR, flow, AC/TC, decisions, integration, review và cập nhật index. Không sửa ứng dụng.

## 05/12/2026 — Báo cáo hàng hóa

Bổ sung SCR-REPORT-004 v1.0 giới hạn: 125+6 xác nhận, 7 ảnh, 16 Pending, 13 feature, 14 BR, 43 cặp AC/TC chưa chạy. 11 file mới, cập nhật 8 file index/common; không xóa hoặc sửa spec nguồn. [Review](reviews/reports/report-goods-final-review-v1.0.md).

## 05/12/2026 — Báo cáo khách hàng

Thêm SCR-REPORT-005 v1.0 giới hạn: 115+6 xác nhận, 3 ảnh, 15 Pending, 11 FT, 12 BR, 30 cặp AC/TC thiết kế. 11 file mới và 7 file danh mục/management cập nhật. Không sửa spec nguồn, không chạy test app. [Review](reviews/reports/report-customer-final-review-v1.0.md).

## 05/12/2026 — Báo cáo nhà cung cấp

Thêm SCR-REPORT-006 v1.0 giới hạn, 72 xác nhận, 3 ảnh, 11 Pending, 9 FT, 11 BR, 30 AC/TC thiết kế. 11 file mới, 7 file danh mục/management cập nhật. Không sửa code hoặc spec nguồn. [Review](reviews/reports/report-supplier-final-review-v1.0.md).

## 05/12/2026 — Báo cáo nhân viên và tổng hợp MOD-REPORT

SCR-REPORT-007 v1.0 giới hạn: 76 quyết định, 3 ảnh, 10 REM Pending, 9 FT, 11 BR, 26 AC/TC thiết kế, 6 dependency Pending. Thêm 13 file (11 màn hình và 2 review tổng hợp), cập nhật 7 file danh mục/management; giữ nguyên tất cả spec cũ. 7/7 màn baseline giới hạn; không sửa code, không chạy test ứng dụng hoặc deploy.

## 05/12/2026 — System Functional Baseline v1.0

Chốt SFB-01–10; thêm baseline MD/HTML, index override, AC hệ thống; gắn chỉ dẫn ưu tiên vào tài liệu hiện hành. Không xóa lịch sử, không promote RET-002, không code/deploy. [Chi tiết](../08-system-review/System_Functional_Baseline_v1.0.md).

## 05/12/2026 — Thiết lập Hàng hóa v1.0

Bổ sung SCR-SETTINGS-GOODS-001, 105 quyết định, 14 ảnh quan sát, 10 Pending, 105 AC/TC truy vết và 10 kịch bản liên module (chưa chạy). Giữ SFB-01–10 và các snapshot lịch sử; không sửa code.

## 05/12/2026 — Consolidation candidate v1.1

Ghép 3 file Mẫu in; sửa 17 lượt đường dẫn ở System Pending Register; cập nhật 3 inventory, decision/dependency/changelog và README; thêm lớp nguồn/triage/cross-module. Giữ nguyên nội dung quyết định, các gate và màn Draft. 11 nguồn Thiết lập chưa tìm thấy; không phải baseline tổng đầy đủ. Không sửa ứng dụng.


## v1.2 — Phục hồi tham chiếu Thiết lập

05/12/2026: [11 trang Thiết lập phục hồi](../01-reference-analysis/thiet-lap/recovered-v1.2/README.md); 765 đề xuất có xác nhận theo nhóm, chưa có văn bản từng đề xuất. Trạng thái SOURCE MISSING giữ nguyên; không thêm vào số màn baseline, không cấp mã mới, không đóng Pending.

## v1.5 — đồng bộ chỉ mục và kiểm kê Pending

05/12/2026: [08-system-review/pending/System_Sync_Pending_Report_v1.5.md](../08-system-review/pending/System_Sync_Pending_Report_v1.5.md). Bảo toàn nguồn và quyết định; bổ sung truy vết, test design, chỉ mục BR, Pending và quét nguồn. Không đóng Pending; không chạy ứng dụng.

## v1.6 — phục hồi nguyên văn ba trang Thiết lập

06/12/2026: 186 câu (35+85+66) và 21 Pending gốc (7+9+5); lưu 3 TXT byte-for-byte, thêm 3 spec Markdown/HTML, cập nhật chỉ mục; giữ lịch sử, không đóng gate, không chạy test. [Báo cáo](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.6.md).

## Snapshot lịch sử v1.7 — 06/12/2026

42 Screen Spec Markdown (41 baseline giới hạn, RET-002 Draft); Thiết lập 11/13 có đặc tả chi tiết; 955/955 đã duyệt, 805 chi tiết, 90 tóm lược, 60 thiếu từng câu. 150 thiếu nguyên văn. Các số liệu trước v1.7 là snapshot lịch sử. [Báo cáo v1.7](../08-system-review/recovery/Settings_Recovery_Three_Pages_v1.7.md) · [Truy vết hiện hành](../09-archive/previous-versions/settings-decision-trace-v1.7.md) · [Pending hiện hành](../09-archive/previous-versions/pending-settings-register-v1.7.md) · [Danh mục tài liệu](../09-archive/previous-versions/System_Traceability_Catalog_v1.7.md).

| Trang | Spec hiện hành | Số câu | Pending gốc |
|---|---|---:|---:|
| Sổ quỹ | [SCR-SETTINGS-CASH-001](../02-screen-specs/thiet-lap/so-quy/SCR-SETTINGS-CASH-001.md) | 68 | 8 |
| Giao hàng | [SCR-SETTINGS-DELIVERY-001](../02-screen-specs/thiet-lap/giao-hang/SCR-SETTINGS-DELIVERY-001.md) | 52 | 6 |
| Thông tin cửa hàng | [SCR-SETTINGS-STORE-001](../02-screen-specs/thiet-lap/thong-tin-cua-hang/SCR-SETTINGS-STORE-001.md) | 64 | 4 |

## Bổ sung v1.8 — 06/12/2026

| Trang | Spec hiện hành | Quyết định | Pending gốc |
|---|---|---:|---:|
| Quản lý tiền tệ | [SCR-SETTINGS-CURRENCY-001](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md) | 60 | 5 |
| Quản lý người dùng | [SCR-SETTINGS-USER-001](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md) | 90 | 10 |

- [Quản lý tiền tệ](../02-screen-specs/thiet-lap/quan-ly-tien-te/SCR-SETTINGS-CURRENCY-001.md): Câu 02–10: chỉ VND. Câu 11–22: định dạng hiển thị 0–4 chữ số, mặc định 0. Câu 23–36: Decimal/Numeric, giá bán và thực thu/chi/công nợ/thanh toán VND nguyên; giá vốn nội bộ tối thiểu 6 chữ số thập phân, HALF_UP, bảo toàn tổng phân bổ. Precision/Scale chính xác, điểm làm tròn theo nghiệp vụ, cách định dạng mẫu in và tồn âm lịch sử vẫn cần giải quyết theo nguồn; không suy ra hợp đồng kỹ thuật hoàn chỉnh. Câu 48: không áp dụng cho số lượng, tỷ lệ, hệ số UOM.
- [Quản lý người dùng](../02-screen-specs/thiet-lap/quan-ly-nguoi-dung/SCR-SETTINGS-USER-001.md): Câu 01–09, 26–48: một nguồn hồ sơ nhân viên/tài khoản, vòng đời tài khoản và thu hồi phiên; câu 49–60: chỉ Admin/Staff, không tạo vai trò tùy chỉnh, Admin bổ sung Pending (54/P09). Không mở rộng quyền chủ shop cho Admin bổ sung khi chưa giải quyết gate. Câu 63 giữ giới hạn Admin-only về giá. Câu 61–90: quyền nghiệp vụ, dữ liệu nhạy cảm, export độc lập, quyền own/others, backend enforcement và log; không vượt khóa sổ. Ma trận quyền kỹ thuật/mapping API P10 vẫn Pending.

## PM-01 — Nguồn dữ liệu gốc Store–Origin (11/12/2026)

Thêm mục “Tích hợp Store–Origin” vào Decision Log (DEC-INT-001–005) và ADR 0002. Không sửa code, không đổi đặc tả màn hình.

## PM-02 — Lô/HSD (11/12/2026)

Thêm mục “Lô/HSD” vào Decision Log (DEC-LOT-001–003) và ADR 0003. Cập nhật mục rủi ro trong ADR 0002. Không sửa code, không đổi đặc tả màn hình.

## PM-03 — Phân quyền (11/12/2026)

Thêm mục “Phân quyền” vào Decision Log (DEC-RBAC-001–004) và ADR 0004. Không sửa code, không đổi đặc tả màn hình.

## PM-04 — Đơn website (11/12/2026)

Thêm mục “Đơn website” vào Decision Log (DEC-WEB-001–004) và ADR 0005. Không sửa code, không đổi đặc tả màn hình.

## PM-05 — Phạm vi go-live (11/12/2026)

Thêm mục “Phạm vi go-live” vào Decision Log (DEC-SCOPE-001–004) và ADR 0006. Không sửa code, không đổi đặc tả màn hình.

## PM-08, PM-09 — Đơn vị quy đổi và tab Thông tin (11/12/2026)

Thêm Decision Log DEC-UOM-001–004, DEC-PINFO-001–004 và ADR 0007, 0008. Không sửa code, chưa sửa SCR-PRODUCT-001.

## PM-07 — Mã tự sinh (11/12/2026)

Thêm Decision Log DEC-CODE-001–004 và ADR 0009. Không sửa code.

## PM-10 — Giá vốn (12/12/2026)

Thêm Decision Log DEC-COST-001–005 và ADR 0010. Không sửa code.

## PM-11 — Thao tác Hàng hóa đang hoãn (12/12/2026)

Thêm Decision Log DEC-PACT-001–004 và ADR 0011. Không sửa code, chưa sửa SCR-PRODUCT-001.

## PM-12 — Mẫu xuất và mẫu in (12/12/2026)

Thêm Decision Log DEC-OUT-001–004 và ADR 0012. Không sửa code.

## PM-14 — Thanh toán và COD (12/12/2026)

Thêm Decision Log DEC-PAY-001–005 và ADR 0013. Không sửa code.

## PM-23 — Hủy và đảo chứng từ (12/12/2026)

Thêm Decision Log DEC-CXL-001–005 và ADR 0014. Không sửa code.

## PM-16 — Pending trong 11 trang Thiết lập (12/12/2026)

Thêm Decision Log DEC-SET-001–006 và ADR 0015. Không sửa code.

## PM-18 — Tích hợp Store–Origin, phần nghiệp vụ (12/12/2026)

Thêm Decision Log DEC-INT-006–009 và ADR 0016. Phần kỹ thuật chờ ARC-07. Không sửa code.

## PM-22 — Phạm vi 3 báo cáo (12/12/2026)

Thêm Decision Log DEC-RPT-001–003 và ADR 0017. Không sửa code.

## Đối chiếu Pending trong Screen Spec với ADR (12/12/2026)

Thêm [System_Pending_Resolution_v1.0](../08-system-review/System_Pending_Resolution_v1.0.md) và bảng từng dòng (.tsv) cho 695 dòng Pending của 44 Screen Spec: 389 đã có ADR/DEC, 67 thuộc màn hoãn, 82 agent tự quyết, 100 dòng ghi chú, 57 thuộc 7 câu Q1–Q7, đã chốt cùng ngày bằng DEC-PND-001–007 và [ADR 0018](../../docs/adr/0018-pending-resolution.md). Gắn banner "Đối chiếu Pending" dưới tiêu đề 44 Screen Spec Markdown và 39 bản HTML. Không sửa dòng gốc, không sửa code.
