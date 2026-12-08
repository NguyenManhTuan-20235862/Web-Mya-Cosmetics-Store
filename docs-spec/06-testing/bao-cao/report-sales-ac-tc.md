# Acceptance Criteria / Test Cases — Báo cáo bán hàng

Thiết kế kiểm thử, chưa chạy ứng dụng. Các fixture giả lập ngoại trừ phép cộng từ ảnh. Pending không coi là pass.

| AC / TC | RSALES-D | Kịch bản | Given / When | Then |
|---|---|---|---|---|
| AC-RSALES-001 / TC-RSALES-001 | 001–008,013–015 | Mặc định và scope | Mở màn có quyền | Chart, Thời gian, Tuần này; sidebar thu/mở được; no channel/ads/branch |
| AC-RSALES-002 / TC-RSALES-002 | 002,026 | Bảng giá Pending | Mở lọc, thử gửi filter bảng giá | Không kích hoạt; không áp dụng filter ngoài hợp đồng |
| AC-RSALES-003 / TC-RSALES-003 | 003,009 | Năm mối quan tâm | Đổi từng mode và chart/report | Cả năm thuộc scope; thiếu nguồn cảnh báo, không giả số |
| AC-RSALES-004 / TC-RSALES-004 | 004,083 | Chart không export | Mở chart | Không nút xuất chart riêng |
| AC-RSALES-005 / TC-RSALES-005 | 010–012,087 | Chuyển view | Giữ kỳ và basis; chuyển chart/report | Cùng tập và tổng |
| AC-RSALES-006 / TC-RSALES-006 | 016–022 | Kỳ tuần | Thời điểm 05/12/2026, chọn Tuần này | Bắt đầu 30/11; không tính tương lai; local VN |
| AC-RSALES-007 / TC-RSALES-007 | 018–020 | Preset và custom | Chọn lần lượt preset và khoảng hợp lệ | Đúng kỳ; ngày đầu/cuối rõ |
| AC-RSALES-008 / TC-RSALES-008 | 020–022 | Khoảng sai | Ngày bắt đầu sau ngày cuối | Lỗi validate, không tự đảo |
| AC-RSALES-009 / TC-RSALES-009 | 023–025,027 | Phương thức bán | 3 hóa đơn nhanh/thường/giao; chọn không giao | Chỉ nhanh và thường; chọn cả hai tất cả scope |
| AC-RSALES-010 / TC-RSALES-010 | 028,036 | Hai cơ sở | Hóa đơn 1 triệu thu 300k hôm nay/700k mai | Ngày bán 1 triệu một lần; thực thu 300k/700k nếu đủ điều kiện |
| AC-RSALES-011 / TC-RSALES-011 | 029–031,035–037 | Dấu âm | Fixture ảnh 4 | 13.189.300 - 2.235.000 = 10.954.300; 04/12 âm; tooltip chính xác |
| AC-RSALES-012 / TC-RSALES-012 | 030,097 | Zero và thiếu | Một bucket 0 hợp lệ, một bucket thiếu nguồn | Phân biệt 0 và N/A |
| AC-RSALES-013 / TC-RSALES-013 | 032–033 | Nhóm kỳ | Chọn khoảng dài/ngắn | Nhãn nhóm rõ; bảng mới nhất trước; threshold kỹ thuật chưa chốt |
| AC-RSALES-014 / TC-RSALES-014 | 037,064 | Tổng toàn tập | 30 dòng chia hai trang | Tổng toàn scope, không chỉ trang |
| AC-RSALES-015 / TC-RSALES-015 | 038–039 | Mở rộng | Mở hai nhóm kỳ | Cả hai mở; tổng detail khớp từng nhóm |
| AC-RSALES-016 / TC-RSALES-016 | 040,093 | Link nguồn | Không có quyền chứng từ gốc | Không truy cập chi tiết bị cấm |
| AC-RSALES-017 / TC-RSALES-017 | 041 | Thanh toán lặp | Replay cùng event ID | Không ghi nhận gấp đôi |
| AC-RSALES-018 / TC-RSALES-018 | 042,074 | Thu nợ cũ | A bán, B thu 200k kỳ này | Chỉ phần 200k đủ điều kiện, quy seller A |
| AC-RSALES-019 / TC-RSALES-019 | 043 | Cọc | Thu cọc trước, phân bổ đủ điều kiện sau | Không doanh thu lúc chưa đủ; không thu tiền lần hai |
| AC-RSALES-020 / TC-RSALES-020 | 044–045 | COD | 429k gồm 399k hàng và 30k ship thu hộ; chưa nhận rồi nhận đủ | Trước nhận 0 thực thu đủ điều kiện; sau nhận 399k tiền hàng nếu hợp lệ |
| AC-RSALES-021 / TC-RSALES-021 | 046–050,055–056 | Gross profit | Thuần 10m, vốn lịch sử ròng 6,5m, phiếu chi 1m | Gộp 3,5m; không trừ phiếu chi; chart cùng basis |
| AC-RSALES-022 / TC-RSALES-022 | 047,049 | Match cost và kỳ | Hóa đơn giao hàng xuất ở ngày khác; hợp đồng kỳ chưa đóng | Không tự tính gross từ thực thu và cost ngày xuất khác basis |
| AC-RSALES-023 / TC-RSALES-023 | 051,097 | Thiếu giá vốn | Có giao dịch không có cost hợp lệ | N/A và cảnh báo, không gán 0 hoặc tổng hoàn chỉnh |
| AC-RSALES-024 / TC-RSALES-024 | 052–054 | Tỷ suất | Thuần 0, hoặc -100k, hoặc 100k vốn 150k | N/A hai trường hợp đầu; lợi nhuận -50k trường hợp cuối |
| AC-RSALES-025 / TC-RSALES-025 | 057–059,062–063 | Giảm giá | 5m trước giảm, 200k dòng, 300k đơn | 500k tổng, 4,5m sau giảm, 10%; theo ngày bán |
| AC-RSALES-026 / TC-RSALES-026 | 059 | Mẫu số 0 | Tổng trước giảm 0 | Tỷ lệ N/A |
| AC-RSALES-027 / TC-RSALES-027 | 060–061 | Bảng ưu đãi | Giá ưu đãi 80k, giá chung 100k, không giảm chứng từ | Không tự ghi giảm 20k; không chiết khấu thanh toán |
| AC-RSALES-028 / TC-RSALES-028 | 064–065 | Trả khách | Phiếu trả khách và phiếu trả NCC | Chỉ trả khách; giá trị/phí/hoàn riêng |
| AC-RSALES-029 / TC-RSALES-029 | 066–068 | Trả nhiều lần | Hai phiếu cùng hóa đơn; một phiếu hủy; replay khoản hoàn | Chỉ phiếu hợp lệ, không đúp hoàn |
| AC-RSALES-030 / TC-RSALES-030 | 069,072,098 | Hàng đổi Pending | Phiếu trả 759k và hàng mới 39k nhưng gate chưa đóng | Không tự khẳng định hoàn 720k đã thực hiện; không mở chức năng |
| AC-RSALES-031 / TC-RSALES-031 | 070–071 | Đơn vị và chart | Trả 2 chai, 1 hộp khác SKU | Không cộng thành tổng đơn vị vô nghĩa; chart giá trị có đơn vị |
| AC-RSALES-032 / TC-RSALES-032 | 073–076 | Seller vs receiver | A bán, B nhận trả | Quy giá trị trả về A nếu link hợp lệ; B riêng |
| AC-RSALES-033 / TC-RSALES-033 | 075 | Không có hóa đơn gốc | Phiếu trả không link gốc | Không tự gán cho receiver; attribution Pending |
| AC-RSALES-034 / TC-RSALES-034 | 077–078 | Nhân viên trùng tên | Hai ID trùng tên, một inactive | Hai nhóm riêng, lịch sử inactive không mất |
| AC-RSALES-035 / TC-RSALES-035 | 079 | Đếm hóa đơn | 1 hóa đơn có 2 event thanh toán cùng kỳ | Đếm unique 1 trong tập hợp lệ, không cộng số ngày |
| AC-RSALES-036 / TC-RSALES-036 | 080–082 | Sắp xếp và phạm vi | Thuần A 2m, B -1m | A trước B; chart cùng; không payroll |
| AC-RSALES-037 / TC-RSALES-037 | 084–086 | Xuất tất cả | Hai trang, drill-down chưa mở; Excel/PDF | Excel đủ detail theo scope và numeric; PDF cùng snapshot; mẫu chính xác Pending |
| AC-RSALES-038 / TC-RSALES-038 | 088–089 | Snapshot | Nguồn đổi giữa xem và in | Không đổi ngầm kết quả; nếu hết snapshot yêu cầu refresh; không hồ sơ riêng |
| AC-RSALES-039 / TC-RSALES-039 | 090–093 | Quyền trường và row | Staff có revenue own nhưng không cost/profit/others | Không rò cột, tổng, chart, export và API |
| AC-RSALES-040 / TC-RSALES-040 | 092–094 | Xuất nhạy cảm | Có quyền xem nhưng không export, sau đó có quyền xuất | Chặn lần đầu; lần sau audit đúng actor và scope |
| AC-RSALES-041 / TC-RSALES-041 | 095–096 | Bấm lặp/lỗi | Xuất đang chạy, bấm lại; query lỗi | Không request đúp; cho retry hợp lệ |
| AC-RSALES-042 / TC-RSALES-042 | 096–098 | Empty và unavailable | Kỳ không có dòng; kỳ nguồn thiếu | Empty khác lỗi và khác N/A; không giả số |
| AC-RSALES-043 / TC-RSALES-043 | 014,089,099–100 | Read-only | So sánh chứng từ, kho, công nợ, ledger trước/sau xem/in | Không thay đổi dữ liệu nghiệp vụ |
