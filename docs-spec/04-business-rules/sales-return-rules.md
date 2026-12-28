# BR-SRET — Trả hàng bán (RET-001 v1.0 giới hạn)

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


| ID | Nhóm | Quy tắc | SRET-D |
|---|---|---|---|
| BR-SRET-01 | Danh sách | Mới tạo trước; lọc tháng này theo ngày trả; 20 dòng mặc định; không trộn ngày tạo với ngày trả. | 02–03,25 |
| BR-SRET-02 | Cá nhân hóa | Sao, cột lưu theo tài khoản; ít nhất một cột; lựa chọn qua trang và xóa khi đổi lọc/tìm; chỉ một inline. | 04–10 |
| BR-SRET-03 | Filter/search | OR trong nhóm; AND giữa nhóm; bỏ hết không hạn chế; giữ điều kiện ẩn; không lọc kênh/đối tác; chỉ dữ liệu hợp lệ quyền xem. | 13–32 |
| BR-SRET-04 | Trạng thái | Loại và trạng thái phiếu độc lập tình trạng thanh toán/nhận kho; không tự suy diễn sơ đồ chuyển trạng thái. | 13–22,45 |
| BR-SRET-05 | Snapshot & trace | Giữ nguồn hóa đơn, từng dòng gốc, khách, đơn vị và hệ số lịch sử, giá và giảm giá; liên kết quyền. | 38–42,46–52 |
| BR-SRET-06 | Giới hạn lượng | Lượng trả lũy kế theo dòng bán đủ điều kiện không vượt lượng nguồn; kiểm tra lại lúc ghi nhận; không đồng nhất SKU khi các dòng khác giá. | 46–49,70 |
| BR-SRET-07 | Giá trị trả | Giá ròng gốc sau giảm giá phân bổ; không lấy giá hiện hành; giá 0 hợp lệ. Công thức lũy kế bảo toàn tổng nguồn. | 50–53 |
| BR-SRET-08 | Điều kiện restock | Chỉ thực nhận đủ điều kiện và đã xuất kho; nháp/chưa nhận không tăng; hàng lỗi/hỏng không vào tồn có thể bán, cách quản lý riêng Pending. | 54–56 |
| BR-SRET-09 | Cost | Giá vốn lịch sử tại sự kiện xuất thực tế; Inventory bình quân theo quy tắc hiện hành, không sửa lịch sử, không đổi giá bán/giá nhập cuối; thiếu cost/tồn âm là cổng chặn chưa chốt. | 57–59 |
| BR-SRET-10 | Cấn trừ | Giảm công nợ chưa thanh toán của hóa đơn gốc trước; không cấn trừ hóa đơn khác; không tạo cash event. | 60–61,67 |
| BR-SRET-11 | Hoàn tiền | Hoàn trong giới hạn nghĩa vụ còn lại và thực thu còn hoàn được; chỉ chi thực tế mới phát sinh chứng từ, chưa hoàn theo dõi riêng; cash/bank. | 61–65 |
| BR-SRET-12 | Doanh thu | Dashboard giảm đúng phần tiền hàng thực chi hoàn đủ điều kiện, một lần; không trừ cấn nợ chưa thu; không gộp ship thu hộ; COD/fee/tax Pending. | 66–69 |
| BR-SRET-13 | Tổng danh sách | Tổng toàn tập lọc hợp lệ, không cộng phiếu hủy tài chính; không đồng nhất tổng giá trị hàng trả với tiền thực hoàn hoặc doanh thu. | 11 |
| BR-SRET-14 | Quyền & bất biến | Kiểm quyền UI/API, người tạo bất biến, lịch sử chứng từ chỉ đọc, ghi chú audit, trường sửa theo trạng thái; hủy hoàn thành Pending. | 33–45,72–77 |
| BR-SRET-15 | Idempotency | Kiểm nguồn và chống lặp theo sự kiện ghi nhận lượng, restock, cấn nợ và hoàn tiền; không làm hai lần; thiết kế transaction/concurrency còn phụ thuộc. | 70 |
| BR-SRET-16 | Gate | RET-002 đã có ảnh và luồng chính nhưng hợp đồng còn mở: không bật hành động phát sinh tài chính/kho nếu chưa có hợp đồng; Trả nhanh, Chuyển hoàn, Hoàn tiền riêng, thuế/phí, hủy hoàn thành và mẫu in Pending. | 12–17,68–77 |

## Hợp đồng nghiệp vụ và biên an toàn
- `q_sold`: lượng đủ điều kiện trên từng dòng bán nguồn; `q_returned`: lượng đã ghi nhận trả hợp lệ (không gồm phiếu hủy/nháp chưa ghi nhận); `q_max = q_sold − q_returned`. Định nghĩa sự kiện ghi nhận và chuyển trạng thái cụ thể vẫn Pending trong RET-002. Không dùng tồn hiện tại để giới hạn hàng khách trả; tồn chỉ dùng để kiểm soát nghiệp vụ Inventory phù hợp.
- `V_src`: tổng tiền hàng ròng của dòng bán nguồn sau toàn bộ phân bổ giảm giá; `Q_src`: số lượng nguồn của dòng. Diễn giải kỹ thuật của D51: giá trị lũy kế mục tiêu `round(V_src × Q_cum / Q_src)`, lần trả mới = giá trị lũy kế mục tiêu − tổng giá trị đã ghi nhận trước; lần cuối bằng đúng phần dư V_src. Dùng số thập phân/đồng nguyên; thứ tự làm tròn chi tiết, độ chính xác UOM và phân bổ phí còn Pending. Không chia cho 0; dữ liệu nguồn thiếu hoặc sai không thay bằng 0.
- Giá trị tiền hoàn và giá vốn nhập lại là hai đại lượng khác nhau. Ví dụ bán giá 300.000 giảm 50.000 → giá trị trả 250.000; cost xuất 150.000 → cost nhập lại 150.000 nếu thực nhận đủ điều kiện. Nếu nguồn xuất theo nhiều sự kiện/giá vốn, cách chọn và phân bổ cost cần chốt trước khi ghi kho; không dùng giá bán để thay cost. Công thức bình quân thông thường khi tồn không âm/mẫu số dương theo BR-INV; giá vốn tồn âm vẫn Pending.
- Kiểm tra tồn theo SKU vật lý và hệ số nguồn; mỗi lượng restock không vượt lượng đã thực xuất và chưa restock; không tự cộng hàng chưa xuất (đặc biệt giao hàng). Hàng hỏng/đã mở/không đủ điều kiện không nhập vào tồn bán được; cách ghi nhận vật lý riêng chưa chốt, không tự tiêu hủy hoặc bỏ qua audit.
- Tách giá trị phiếu trả `R`, công nợ gốc còn lại hợp lệ `D`, khoản thực thu còn có thể hoàn `P`, khoản cấn trừ `O`, nghĩa vụ hoàn `F`, số đã thực chi hoàn `A`. Ví dụ không phí/COD: `O=min(R,D)`, `F=R−O`. Chỉ cho chi số mới không vượt `F−A` và P còn khả dụng; mọi giá trị không âm. P đã tính các khoản hoàn trước, liên kết đúng nguồn và không tái sử dụng cọc đã phân bổ. Nếu dữ liệu không đủ/chênh, không giả định đã thu/đã hoàn; giữ chờ xử lý theo RET-002/Sổ quỹ. F chưa chi là nghĩa vụ trả khách, không phải phiếu chi. Không cấn trừ ngoài hóa đơn gốc.
- Ví dụ hóa đơn 1.000.000, đã thu 700.000, nợ 300.000, trả hàng 400.000: giảm nợ 300.000, nghĩa vụ hoàn 100.000; chỉ khi thực chi mới tạo chứng từ và giảm doanh thu tiền hàng đủ điều kiện 100.000. Không giảm doanh thu thêm 300.000. Không áp dụng ví dụ cho phí/COD, hoàn trước, thuế hoặc giao hàng chưa xuất.
- Đề xuất kỹ thuật chưa xác nhận riêng: dùng khóa/kiểm tra phiên bản dòng nguồn tại commit, khóa định danh sự kiện restock/offset/refund; kiểm tra số lượng, khoản tiền và snapshot trong transaction phù hợp với từng sự kiện; retry không sinh bản ghi thứ hai. Nếu hoàn tiền diễn ra sau nhập kho, không giả định tất cả sự kiện có cùng thời điểm; chỉ ghi sự kiện thực tế, giữ nghĩa vụ chưa thanh toán. Cơ chế đồng bộ ngoài hệ thống, reversal, phân bổ tiền thực thu/phí và trạng thái hoàn tất còn Pending.

[RET-001](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-001.md) · [Inventory](inventory-rules.md) · [Doanh thu](revenue-rules.md) · [Tạo hóa đơn](invoice-create-rules.md)

## Bổ sung 04/12/2026 — RET-002 v0.2

- Mở popup chọn hóa đơn, chọn dòng nguồn rồi nhập số lượng; giới hạn mua được xác nhận và vẫn áp dụng D47–48 cho lượng còn được trả. Hàng đổi F7 đã quan sát và được người dùng xác nhận ở mức UI, chưa chốt công thức chứng từ và netting.
- Xác nhận: Print hoặc Cancel sau khi trả thành công đều không hủy phiếu đã hoàn tất; in không tạo thêm sự kiện tài chính/kho. Trả nhanh vẫn Pending.
- Không thay các BR-SRET-01–15. Ví dụ hàng đổi (ảnh 5) 759.000 − 39.000 = 720.000. Ảnh 6 là giao dịch khác, chỉ minh họa in phiếu 759.000; người dùng đã xác nhận, không có sai lệch giữa hai ảnh. Không xác nhận đã chi 720.000, không tự hạch toán cả hai vế hoặc tự cộng/trừ kho ròng. Gate hàng đổi chờ DEP-SRET-010 do hợp đồng chứng từ và quyết toán chưa được xác nhận, độc lập với đính chính ảnh.
- [RET-002](../02-screen-specs/don-hang/tra-hang/SCR-ORD-RET-002.md).

## Vận đơn — SHIP-D75–77

Chuyển hoàn chỉ nhập lại lượng đã xuất và thực nhận đủ điều kiện, đối chiếu nguồn để không nhập/hoàn tiền trùng với phiếu trả. Vòng đời, hủy, phí, COD và chi tiết chuyển hoàn tiếp tục Pending; không coi việc phân tích Vận đơn là chốt hạch toán hàng đổi. [BR-SHIP](shipment-rules.md).

## Cập nhật DEL-D41–74 (04/12/2026) — quy tắc hiện hành
Hóa đơn giao hàng đã ghi nhận tự sinh vận đơn Chờ xử lý; không trừ tồn khi lập hóa đơn/tạo vận đơn. Xuất kho một lần khi xác nhận **Đã lấy hàng** (bàn giao vật lý), cost hợp lệ tại thời điểm xuất; giao lại/giao thành công không xuất thêm. Chuyển hoàn chỉ nhập thực nhận đủ điều kiện từng xuất, cost lịch sử, không trùng RET. Giao thành công → Hóa đơn Hoàn thành, Đã chuyển hoàn → Không giao được; thanh toán độc lập. Hủy trước xuất chỉ xem xét, tài chính hủy/custody COD/đối soát/ngoại lệ kho Pending. Phiếu đặt vẫn không giữ/trừ tồn. Các dòng lịch sử ghi “chờ Quản lý giao hàng” về mốc xuất kho/vòng đời chính được thay thế bởi DEL; không đóng các dependency triển khai. [BR-DEL](delivery-rules.md).


## Liên kết Khách hàng — CUS v1.0 (04/12/2026)

BR-CUS-008/013 chốt sổ biến động signed và ưu tiên hóa đơn gốc; không tự cấn hóa đơn khác. Hoàn tiền thực chi + trên ledger sau trả −; RET-002 Draft v0.2 và các hợp đồng hàng đổi/hoàn tiền vẫn Pending.

Nguồn chuẩn: customer-rules.md (BR-CUS).

## Bổ sung hợp đồng Nhân viên — 04/12/2026

Áp dụng [BR-EMP](employee-rules.md) và [FT-COMMON-004](../03-feature-specs/common/FT-COMMON-004-employee-selector.md) đối với trường nhân viên thuộc nghiệp vụ hiện có. Actor/creator thực lấy từ phiên xác thực, không sửa creator; assignee mới active, accountless được phép gán nếu phù hợp; lịch sử giữ ID và snapshot tên, bộ lọc gồm inactive. Quyền nền Admin/Staff và tách tài chính đã xác nhận; catalog chi tiết [sơ bộ](../07-management/employee-permission-catalog-v0.1.md), không mở nghiệp vụ hoặc quyền Pending/EXCLUDED. Không thay đổi guard nghiệp vụ nguồn.

## Hợp đồng Sổ quỹ v1.0 (04/12/2026)

Chỉ chi tiền hoàn thực tế sau cấn nợ hóa đơn gốc và cap. RET-002 Draft v0.2, hàng đổi và refund phí/thuế/COD vẫn gate, không tạo phiếu chi giả. Không thay mốc restock. [BR-CASH](cashbook-rules.md) · [Dependency](../07-management/integrations/cashbook-integration-register.md).


## Bổ sung chặng 165 — 24/12/2026

Theo [ADR 0022](../../docs/adr/0022-stage-165-staff-delivery-returns.md): Staff có `sales_return.view` chỉ xem phiếu trả từ hóa đơn mình có quyền xem; nhận hàng khách trả tại quầy hoặc từ đơn đã giao cần `sales_return.create`. Giữ điều kiện đối soát COD của đơn giao. Ghi nhận trả cập nhật tồn và nghĩa vụ hoàn như Admin, gửi lặp không ghi lần hai. Chưa hoàn hết hiện “Chờ Admin hoàn tiền”, Admin lọc được; hoàn tiền và xuất phiếu trả chỉ Admin. Staff có `invoice.print` in được phiếu đúng phạm vi. Không thêm trả nhanh không hóa đơn.

## Bổ sung chặng 174 — 28/12/2026

[ADR 0024 — DEC-174-001/002](../../docs/adr/0024-stage-174-exchange-quick-return.md) thay phần gate đổi hàng và Trả nhanh. Đổi: O=min(R,D), B=min(R-O,M), tiền khách trả thêm=M-B, nghĩa vụ hoàn=R-O-B. Cấn chỉ nợ nguồn, B không là tiền thật. Không đổi quy tắc số lượng, giá trị trả nguồn lũy kế, nguồn cost, giới hạn tồn, quyền tài chính hay bất biến; hai chứng từ cùng transaction. Trả nhanh không có nguồn hóa đơn, chỉ Admin, nhập giá hoàn/lý do, cost nhận lại là cost hiện tại, không tự giảm nợ. Hàng hỏng không vào tồn bán được. Không mở các Pending khác.

DEC-174-003: Hóa đơn sinh từ đổi được trả/đổi tiếp, tiền bù truy vết nguồn thực thu gốc và được tiêu dùng đúng một lần. Hàng hỏng được ghi nhận tài chính trả, bắt buộc lý do, không nhập tồn bán được và không đảo giá vốn lịch sử.
