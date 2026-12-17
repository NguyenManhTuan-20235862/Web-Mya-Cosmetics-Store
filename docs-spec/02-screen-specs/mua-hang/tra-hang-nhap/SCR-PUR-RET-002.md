# SCR-PUR-RET-002 — Lập phiếu trả hàng nhập

> **Đối chiếu Pending 12/12/2026:** Chữ "Pending" trong đặc tả này được đọc theo [Đối chiếu Pending với ADR v1.0](../../../08-system-review/System_Pending_Resolution_v1.0.md) và [ADR](../../../../docs/adr/): mục đã có ADR/DEC thì làm theo, mục không có quyết định thì ẩn ở go-live, mục chỉ thiếu ảnh/chi tiết giao diện thì agent tự thiết kế. ADR thắng nội dung bên dưới.

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


**Trạng thái:** Functional Baseline v1.0 giới hạn · 02/12/2026. 68 quyết định đã xác nhận, kể cả các quyết định hoãn; không phải đặc tả hành vi KiotViet đã kiểm chứng hoặc nghiệm thu production. Một shop, một kho. Không triển khai nhánh Pending.

## 1. Điểm vào, nguồn và bố cục
Hai luồng: (a) + Trả hàng nhập → chọn một phiếu nhập RECEIVED còn lượng được trả; (b) từ chi tiết phiếu nhập → tự truyền ID, kiểm tra trạng thái và lượng. Bước chọn nguồn là thiết kế đã duyệt, không xuất hiện trong ảnh 6. Không trộn nhiều phiếu nhập trong một phiếu trả. Nếu nguồn bị mất quyền/không hợp lệ, chặn và giữ ngữ cảnh. Không cho đổi NCC; dấu + tạo NCC ẩn trong luồng linked, dùng modal SUP-002 khi có luồng hợp lệ khác. Không tạo NCC mới để thay thế NCC nguồn. Nếu NCC ngừng hoạt động, quyền tiếp tục trả chưa xác nhận; không âm thầm đổi NCC.

Trái: F3 search, bảng STT, mã, tên, ĐVT, lượng, ghi chú dòng, xóa; thêm Đơn giá trả, Thành tiền chỉ đọc theo D41; import khi rỗng. Phải: người trả, ngày, NCC khóa, mã tự động, trạng thái tạm, tổng tiền hàng, ghi chú, Lưu tạm/Hoàn thành. Bổ sung khối cấn công nợ và nhận hoàn tiền để đáp ứng D47–50; bố cục các trường tiền là thiết kế, không có bằng chứng UI KiotViet. Không có chi nhánh. Mã chưa sinh trước lần lưu thành công.

## 2. Dữ liệu và validation
| Trường | Điều kiện |
|---|---|
| sourceReceiptId | Một phiếu RECEIVED; immutable sau posting |
| sourceReceiptLineId | Khóa dòng gốc, không dùng SKU code làm khóa; một dòng trả mỗi dòng nguồn |
| skuId / sellUnitId / factor | Snapshot dòng nhập gốc; factor >0, không lấy hệ số mới |
| qty | Dương, precision đơn vị gốc, không vượt lượng gốc còn trả và tồn vật lý lúc post |
| returner / returnedAt | Nhân viên active khi chọn; ngày không tương lai; hồi tố Pending |
| supplierId | Từ nguồn; không đổi |
| originalNetVnd / originalQty | Snapshot sau mọi giảm giá nhập; zero hợp lệ, missing chặn post |
| returnValueVnd | Server tính, không editable |
| offsetVnd / cashRefundVnd | Theo hợp đồng bên dưới; không tạo phiếu thu khi chưa nhận tiền |
| note / lineNote | Tùy chọn; sanitize; audit khi sửa note phiếu đã hoàn thành |

Mô hình trường là hợp đồng logic, không phải API/schema đã triển khai. Search chỉ dòng nguồn, kết quả có ảnh/tên/mã, tồn và lượng còn trả được đề xuất hiển thị để tránh nhầm; “Khách đặt” chưa có nguồn, không mặc định 0 giả. SKU inactive được trả khi còn lượng và tồn. F3 focus; trùng cùng source line tăng lượng nếu hợp lệ; khác dòng gốc không gộp dù cùng SKU. Thêm mặc định 1 nếu hợp lệ; nếu không, yêu cầu nhập lượng hợp lệ, không tự làm tròn vượt. Mã hàng có thể điều hướng theo quyền; cảnh báo unsaved trước khi rời. Xóa dòng chỉ sửa nháp, không xóa chứng từ. Thêm dòng khác nguồn bị từ chối. Có thể lưu tạm khi tồn hiện tại không đủ; không được lưu lượng âm/rỗng hoặc vượt lượng nguồn đã biết. Không giữ chỗ tồn cho draft (diễn giải nhất quán với không side effect). Khi hoàn thành, kiểm lại tồn và phần còn trả trên server, không tin số client.

## 3. Công thức trả hàng và tồn kho
Cho dòng gốc có lượng bán `Q > 0`, hệ số `f > 0`, giá trị ròng VND nguyên `N ≥ 0`. Đã trả lũy kế `q0`, giá trị đã post `r0`; lần này `q`. Yêu cầu `q > 0`, `q0 + q ≤ Q`. Lượng cơ bản xuất `q × f`. Cộng lượng xuất theo SKU vật lý trên mọi dòng trước khi so với tồn; không kiểm từng dòng độc lập rồi cho tổng vượt tồn.

Đơn giá tham khảo `N / Q` theo đơn vị gốc, chỉ đọc. Giá trị lũy kế mục tiêu `round(N × (q0 + q) / Q)`; lần này `R_line = mục tiêu − r0`. Khi trả hết, mục tiêu chính xác bằng N; không vượt N, không âm. Dùng decimal; half-up VND theo convention Nhập hàng (diễn giải kỹ thuật, cần kiểm thử); nếu r0 bất nhất do dữ liệu legacy, chặn và đối soát, không tự sửa. Giá trị mỗi lần có thể khác `round(q × giá hiển thị)` một đồng vì phân bổ lũy kế. Giá 0 hợp lệ, không làm giả dữ liệu thiếu. Không giảm giá thêm, không sửa giá tay. Tổng `R = Σ R_line`.

Ví dụ N=100.000, Q=3: ba lần trả 1 lần lượt 33.333, 33.334, 33.333 VND; tổng 100.000. Nếu một thùng = 6 đơn vị cơ bản, trả 2 thùng xuất 12 đơn vị cơ bản theo factor snapshot. Giá vốn xuất `K = Σ(q_base × C_current)` theo SKU, giá bình quân hiện tại tại thời điểm ghi nhận; tồn sau `Q_current − Σ q_base`. Không tính lại giá nhập gốc hoặc giá bình quân lịch sử, không đổi giá nhập cuối và giá bán. Khi tồn về 0, chính sách lưu cost còn lại theo Inventory, không tự chốt. Giá vốn thiếu hoặc tồn âm chặn posting; chính sách tồn âm đang Pending. Chênh lệch nghiệp vụ `R − K` lưu riêng (định nghĩa dấu để đối soát, không phải bút toán kế toán); precision/valuation journal và accounting Pending. Ví dụ trả giá 80.000, cost hiện tại 75.000: R=80.000, K=75.000, chênh +5.000; không ghi 80.000 vào giá vốn xuất.

## 4. Công nợ, hoàn tiền và Sổ quỹ
Công nợ hiện tại của NCC `D` là tổng ledger hợp lệ theo Supplier, không dùng giá trị phiếu gốc hoặc số tiền đã trả gốc thay D. Trong phạm vi D ≥ 0: `O = min(D,R)`, `F = R − O`; `O` là khoản cấn nợ, `F` phải thực nhận đủ trước post; nếu F>0 phải có phương thức tiền mặt/chuyển khoản. D−O là nợ sau. Trường hợp F chưa nhận đủ, có receivable chưa hỗ trợ: chặn hoàn thành, vẫn giữ draft; nợ âm có sẵn cần nghiệp vụ riêng (Pending, đề xuất khóa để không mở rộng phạm vi). Không tự cấn nợ NCC khác. R=0 không ghi khoản tiền/phiếu thu zero; phiếu và biến động hàng vẫn có.

Ledger theo dấu SUP-R32: return `−R`, khoản tiền NCC thực hoàn `+F` để xóa phần credit; biến động ròng `−O`. Có thể gộp biểu diễn ledger trong technical design nhưng không được ghi giảm công nợ hai lần. Sổ quỹ chỉ ghi một phiếu thu +F (nếu F>0) liên kết return, không tạo phiếu thu cho O. Không ghi doanh thu bán hàng. Ví dụ D=2 triệu, R=4 triệu: O=2 triệu, F=2 triệu đã nhận; ledger −4 +2 triệu, nợ cuối 0; một phiếu thu 2 triệu. Nếu chỉ nhận 1 triệu, chặn hoàn thành. D=10 triệu, R=4 triệu: O=4 triệu, F=0, nợ cuối 6 triệu, không phiếu thu. D=0 và R>0: nhận đủ R hoặc giữ draft. Tổng mua gộp NCC không đổi; Tổng mua trừ trả hàng giảm R theo kỳ ngày trả của phiếu hoàn thành; nợ hiện tại độc lập bộ lọc kỳ. Không sửa trực tiếp lịch sử phiếu nhập. Hợp đồng nghiệp vụ đã chốt; API, quỹ, đối soát, khóa giao dịch, phân quyền nhận tiền chưa nghiệm thu.

## 5. Vòng đời, lưu và hoàn thành
`unsaved → DRAFT → RETURNED` hoặc `DRAFT → CANCELLED`. Lưu tạm có nguồn + ít nhất một dòng, mã tự sinh khi lưu lần đầu; không ghi tồn, giá vốn, giá nhập cuối, công nợ/Sổ quỹ. Hủy tạm sau xác nhận giữ lịch sử. RETURNED bất biến ngoại trừ note có quyền/audit; hủy hoàn thành Pending. Không cho post tương lai; hồi tố trước biến động liên quan/khóa kỳ chưa chốt, đề xuất chặn đến khi có chính sách. Sao chép chỉ nguồn và dữ liệu dòng/ghi chú theo hợp đồng sao chép, không mang mã, ngày cũ hoặc giao dịch tài chính; kiểm lại lượng và không tự cắt lượng vượt. Chi tiết trường copy ngoài quyết định D60 cần xác nhận nếu khác common.

Hoàn thành: client preview → xác nhận → server kiểm quyền, nguồn RECEIVED, NCC, ID dòng, qty/precision/factor/net, tổng tồn SKU, ledger/hoàn tiền, ngày; khóa phiên bản và snapshot liên quan → ghi phiếu, kho, cost, công nợ, phiếu thu (nếu có) nguyên tử; commit một lần; refresh và mở phiếu đã hoàn thành. Idempotency key và unique posting theo ID; retry sau timeout tra trạng thái trước, không ghi thêm. Concurrent hai phiếu trả phải kiểm lại tổng nguồn/tồn và nợ trong transaction; lỗi bất kỳ không ghi một phần. Nếu hệ thống tài chính tách dịch vụ, giải pháp kỹ thuật bảo đảm cùng thành công/thất bại chưa chốt, không cho production chỉ dựa vào UI. Lỗi server giữ form, không báo thành công sai. Popup xác nhận thực tế Pending; thiết kế chức năng phải hiện nguồn, số lượng, R/O/F và nêu không đảo ngược trong phạm vi hiện tại.

## 6. Import, in và tùy chọn
XLSX mẫu riêng: sourceReceiptLineId, qty, note. Giá/discount không được import; không tự tạo SKU/NCC hoặc đổi nguồn. Preview, lỗi theo dòng, có lỗi không áp dụng. Dòng trùng trong file, trùng với draft và mapping cụ thể chưa xác nhận: đề xuất báo lỗi/không ghi đè tự động đến khi chốt; import không ghi tồn. Kiểm tra file, mã dạng text, limit kỹ thuật Pending. In: mặc định auto off; số bản nguyên 1–10, chỉ in sau commit thành công; nếu lỗi in thông báo và không rollback, không re-post để in; mẫu thực tế Pending. Ảnh hàng, filter các dòng đã thêm, sắp xếp riêng theo tài khoản; filter/sort không đổi tổng tiền, quantity, nguồn. Quy tắc chiều sắp xếp và chức năng Thêm dòng chưa xác minh. Giảm giá UI không bật trong luồng này; icon quét mã, ! Pending. Popup in và hiển thị quan sát ở Trả hàng nhập, không tự áp hành vi vào Nhập hàng.

## 7. Traceability
| ID | Nội dung | Quy tắc đã xác nhận |
|---|---|---|
| BR-RET-17 / RET-D17 | Phiếu nhập gốc | Bắt buộc một phiếu nhập đã hoàn thành. |
| BR-RET-18 / RET-D18 | Điểm vào từ danh sách | + Trả hàng nhập mở bước chọn phiếu nhập gốc trước khi lập. |
| BR-RET-19 / RET-D19 | Điểm vào từ Nhập hàng | Tự liên kết phiếu nhập đang mở nếu đủ điều kiện. |
| BR-RET-20 / RET-D20 | Không có nguồn | Trả không có phiếu nhập gốc Pending, không bật. |
| BR-RET-21 / RET-D21 | NCC | Kế thừa NCC của phiếu gốc, khóa không cho đổi. |
| BR-RET-22 / RET-D22 | Tạo NCC | Dùng modal chung nếu cần ở luồng khác; ẩn dấu + trong luồng trả có phiếu gốc. |
| BR-RET-23 / RET-D23 | Mã phiếu | Tự sinh duy nhất khi lưu lần đầu, bất biến. |
| BR-RET-24 / RET-D24 | Người trả | Mặc định nhân viên hiện tại, cho chọn người đang hoạt động khác. |
| BR-RET-25 / RET-D25 | Ngày trả | Mặc định hiện tại, chỉ sửa khi tạm, không cho ngày tương lai. |
| BR-RET-26 / RET-D26 | Người tạo | Tự động ghi nhận, bất biến. |
| BR-RET-27 / RET-D27 | Tìm hàng | Chỉ tìm dòng thuộc phiếu gốc, mã/tên/barcode, F3. |
| BR-RET-28 / RET-D28 | Trùng dòng | Thêm lại cùng dòng nhập gốc tăng lượng; không gộp khác dòng gốc. |
| BR-RET-29 / RET-D29 | Ghi chú | Có ghi chú dòng và toàn phiếu. |
| BR-RET-30 / RET-D30 | Đơn vị | Giữ đơn vị và hệ số quy đổi snapshot gốc. |
| BR-RET-31 / RET-D31 | SKU ngừng kinh doanh | Vẫn cho trả nếu thuộc nguồn và đủ tồn. |
| BR-RET-32 / RET-D32 | Mặc định lượng | 1 nếu phù hợp precision và lượng còn được trả. |
| BR-RET-33 / RET-D33 | Trả từng phần | Cho phép nhiều phiếu trả, theo dõi lượng đã trả lũy kế. |
| BR-RET-34 / RET-D34 | Giới hạn | Không vượt lượng còn được trả theo nguồn hoặc tồn vật lý thực tế. |
| BR-RET-35 / RET-D35 | Tồn âm | Không cho hoàn thành nếu dẫn đến tồn âm. |
| BR-RET-36 / RET-D36 | Đơn giá trả | Dựa trên giá nhập ròng gốc sau phân bổ giảm giá. |
| BR-RET-37 / RET-D37 | Sửa giá | Không cho sửa tay. |
| BR-RET-38 / RET-D38 | Giảm giá | Không áp dụng giảm giá mới. |
| BR-RET-39 / RET-D39 | Làm tròn | Phân bổ lũy kế, xử lý phần dư ở lần cuối, không vượt giá trị nhập gốc. |
| BR-RET-40 / RET-D40 | Hàng tặng | Cho trả dòng giá 0, giảm tồn nhưng không phát sinh giá trị trả. |
| BR-RET-41 / RET-D41 | Cột tài chính | Bổ sung Đơn giá trả và Thành tiền, chỉ đọc. |
| BR-RET-42 / RET-D42 | Giá vốn xuất | Giá vốn bình quân hiện tại của SKU, không hồi tố. |
| BR-RET-43 / RET-D43 | Chênh lệch | Theo dõi riêng giá trị trả và giá vốn xuất; hạch toán chi tiết Pending. |
| BR-RET-44 / RET-D44 | Giá nhập cuối | Không đổi khi trả hàng. |
| BR-RET-45 / RET-D45 | Giá bán | Không tự đổi bảng giá chung/phụ. |
| BR-RET-46 / RET-D46 | Giá trị trả | Tổng thành tiền các dòng. |
| BR-RET-47 / RET-D47 | Cấn công nợ | Cấn nợ dương hiện tại cùng NCC, tối đa số nợ đang có. |
| BR-RET-48 / RET-D48 | NCC hoàn tiền | Phần còn lại nhận tiền mặt hoặc chuyển khoản. |
| BR-RET-49 / RET-D49 | Phiếu thu | Chỉ tạo khi thực tế nhận tiền, liên kết, chống trùng. |
| BR-RET-50 / RET-D50 | Chưa hoàn đủ | Khoản phải thu NCC Pending; chặn nếu còn phần dư chưa nhận ngoài phạm vi. |
| BR-RET-51 / RET-D51 | Tổng mua NCC | Tổng mua gộp không đổi; Tổng mua trừ trả giảm theo phiếu trả hoàn thành trong kỳ. |
| BR-RET-52 / RET-D52 | Dashboard | Cập nhật tồn, giá trị tồn; tiền hoàn không là doanh thu bán hàng. |
| BR-RET-53 / RET-D53 | Lưu tạm | Có nguồn và ít nhất một dòng; không có side effect tồn/giá vốn/nợ. |
| BR-RET-54 / RET-D54 | Hoàn thành | Kiểm tra lại nguồn, lượng, tồn, nợ; xác nhận trước ghi. |
| BR-RET-55 / RET-D55 | Nhất quán | Chứng từ, tồn, nợ và Sổ quỹ cùng thành công hoặc cùng thất bại. |
| BR-RET-56 / RET-D56 | Chống trùng | Idempotency và kiểm soát trả đồng thời không vượt lượng. |
| BR-RET-57 / RET-D57 | Phiếu hoàn thành | Khóa nghiệp vụ, chỉ sửa ghi chú nếu có quyền và audit. |
| BR-RET-58 / RET-D58 | Hủy tạm | Cho phép sau xác nhận, giữ lịch sử. |
| BR-RET-59 / RET-D59 | Hủy hoàn thành | Pending; không cho thực thi. |
| BR-RET-60 / RET-D60 | Sao chép | Bản nháp mới, kiểm tra lượng còn được trả, không sao chép tài chính. |
| BR-RET-61 / RET-D61 | Import XLSX | Định danh dòng nhập gốc, số lượng, ghi chú; không import giá tùy ý. |
| BR-RET-62 / RET-D62 | Kiểm tra import | Preview toàn file, lỗi từng dòng, có lỗi không áp dụng. |
| BR-RET-63 / RET-D63 | In | Tự in sau hoàn thành, mặc định tắt, 1–10 bản; lỗi in không rollback. |
| BR-RET-64 / RET-D64 | Hiển thị | Ảnh hàng, lọc dòng hiện có, sắp xếp; riêng tài khoản. |
| BR-RET-65 / RET-D65 | Tùy chọn chưa rõ | Thêm dòng/giảm giá Pending hành vi thực tế; không bật giảm giá mới. |
| BR-RET-66 / RET-D66 | Icon chưa rõ | Quét mã và dấu ! Pending. |
| BR-RET-67 / RET-D67 | Rời trang | Cảnh báo thay đổi chưa lưu. |
| BR-RET-68 / RET-D68 | Phân quyền | Tách tạo/lưu tạm/hoàn thành/xem giá vốn/nhận tiền/hủy. |

## Tài liệu liên quan
- [Màn hình liên quan](SCR-PUR-RET-001.md)
- [Business rules đầy đủ](../../../04-business-rules/purchase-return-rules.md)
- [Feature index](../../../03-feature-specs/mua-hang/tra-hang-nhap/purchase-return-features.md)
- [User flows](../../../05-user-flows/mua-hang/tra-hang-nhap/purchase-return-flow.md)
- [Acceptance criteria và test cases](../../../06-testing/mua-hang/tra-hang-nhap/purchase-return-ac-tc.md)
- [12 ảnh tham chiếu](../../../01-reference-analysis/mua-hang/tra-hang-nhap/reference-notes.md)
- [Dependency register](../../../07-management/dependency-register.md)
- [Final Review Mua hàng](../../../07-management/reviews/purchase-final-review-v1.0.md)
