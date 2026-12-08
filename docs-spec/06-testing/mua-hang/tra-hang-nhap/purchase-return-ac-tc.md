# Acceptance criteria và test cases — Trả hàng nhập

Các ca dưới là đặc tả, chưa chạy ứng dụng. Với API, quyền, Sổ quỹ và Pending phải nghiệm thu kỹ thuật trước bật.

| AC / TC | RET-D | Given / When | Then |
|---|---|---|---|
| RET-AC01 / RET-TC01 | 1–2 | Tạo nhiều phiếu, trùng ngày tạo, đổi page size | Mới nhất trước, thứ tự ổn định, 20 mặc định, 10/20/50/100. |
| RET-AC02 / RET-TC02 | 3–5 | Hai tài khoản sao khác nhau; chọn qua 2 trang, đổi lọc | Sao cá nhân, header lọc, selection giữ qua trang và reset khi đổi lọc. |
| RET-AC03 / RET-TC03 | 6–7 | Click 2 dòng; đổi cột đến 1 và reset | Chỉ 1 inline; ít nhất 1 cột; reset mặc định. Layout thực tế Pending. |
| RET-AC04 / RET-TC04 | 8–9 | Mở cấu hình cột | 13 cột, không chi nhánh, 4 mặc định; mã NCC/giá trị ẩn. |
| RET-AC05 / RET-TC05 | 10–12 | Tắt mọi trạng thái, chọn thời gian tùy chỉnh, lọc 2 người | Tất cả trạng thái; theo ngày trả; nhóm người độc lập; lịch sử inactive. |
| RET-AC06 / RET-TC06 | 13 | Tìm 6 điều kiện có dấu/không dấu rồi thu gọn | AND trường, OR mã/tên, giữ điều kiện, không lặp phiếu. |
| RET-AC07 / RET-TC07 | 14 | Xuất có chọn và không chọn, mã có zero đầu | Đúng tập ID hoặc toàn tập lọc; Excel/CSV; quyền và an toàn dữ liệu. |
| RET-AC08 / RET-TC08 | 15–16 | List rỗng, load lỗi, gear/help | Empty khác lỗi; bố cục inline và nút chưa xác minh không bật. |
| RET-AC09 / RET-TC09 | 17–20 | Tạo từ menu hoặc từ phiếu nhập, thử nguồn draft/cancelled | Chỉ một RECEIVED hợp lệ; từ nguồn tự liên kết; không có nguồn bị chặn. |
| RET-AC10 / RET-TC10 | 21–22 | Thử đổi NCC hoặc tạo NCC trong luồng linked | NCC khóa, dấu + ẩn; không đổi nguồn ngầm. |
| RET-AC11 / RET-TC11 | 23–26 | Lưu lần đầu; sửa mã, ngày tương lai, người tạo | Mã tự sinh duy nhất; ngày tương lai và actor/mã sửa bị chặn. |
| RET-AC12 / RET-TC12 | 27–29 | Tìm mã ngoài nguồn, thêm lại một dòng, sửa note | Ngoài nguồn không trả; cùng dòng gốc tăng lượng; note dòng/phiếu giữ. |
| RET-AC13 / RET-TC13 | 30–32 | SKU inactive, đơn vị thùng factor 6, lượng còn <1 | Dùng factor snapshot; inactive hợp lệ nếu đủ; không mặc định 1 vượt biên. |
| RET-AC14 / RET-TC14 | 33–35 | Nhập 10, đã trả 4, tồn 3, trả 4 | Chặn post; tối đa 3; thử nhiều dòng cùng SKU kiểm tổng physical. |
| RET-AC15 / RET-TC15 | 36–38,41 | Nguồn 100k sau giảm, thử sửa giá hoặc giảm mới | Giá ròng gốc, readonly, không giảm mới, có cột giá/tiền. |
| RET-AC16 / RET-TC16 | 39 | Nguồn 100000/3, trả 1+1+1 | 33333,33334,33333; tổng đúng 100000. |
| RET-AC17 / RET-TC17 | 40 | Dòng tặng giá 0 và dòng thiếu giá | 0 hợp lệ, xuất tồn; thiếu nguồn chặn post. |
| RET-AC18 / RET-TC18 | 42–43 | Giá gốc 80k, cost hiện tại 75k, trả 1 | R=80k, K=75k, chênh +5k; không hồi tố. |
| RET-AC19 / RET-TC19 | 44–45 | Đọc giá nhập cuối và giá bán trước/sau | Không đổi cả hai. |
| RET-AC20 / RET-TC20 | 46–47 | R=4m, D=10m | O=4m, F=0; nợ 6m, không phiếu thu. |
| RET-AC21 / RET-TC21 | 48–50 | R=4m, D=2m; nhận 2m hoặc 1m | Đủ 2m: nợ cuối 0, một phiếu thu 2m; thiếu thì chặn. |
| RET-AC22 / RET-TC22 | 49 | R>0, D=0, hoàn đủ cash/bank; retry | Một phiếu thu đúng F, ledger đúng dấu, không duplicate. |
| RET-AC23 / RET-TC23 | 51–52 | Trả completed và draft khác kỳ | Gross purchase không đổi, net giảm R kỳ trả completed; Dashboard không thêm doanh thu. |
| RET-AC24 / RET-TC24 | 53 | Lưu draft nguồn hợp lệ, ít nhất 1 dòng, thiếu tồn | Không post kho/cost/ledger/quỹ; thông báo trạng thái. |
| RET-AC25 / RET-TC25 | 54–56 | 2 phiếu đồng thời vượt nguồn/tồn, lỗi giữa kho và ledger | Một kết quả hợp lệ hoặc rollback toàn bộ; retry không ghi trùng; recheck nợ. |
| RET-AC26 / RET-TC26 | 57–59 | Sửa hàng completed; sửa note có quyền; hủy draft/completed | Chặn sửa nghiệp vụ, note audit; draft canceled lưu lịch sử; completed hủy khóa. |
| RET-AC27 / RET-TC27 | 60 | Copy sau khi lượng nguồn đã giảm | Nháp mới, kiểm lại, không copy tài chính, không cắt lượng ngầm. |
| RET-AC28 / RET-TC28 | 61–62 | Import dòng nguồn sai/giá tùy ý/1 dòng lỗi | Reject hoặc báo lỗi; không apply cả file; import hợp lệ chỉ draft. |
| RET-AC29 / RET-TC29 | 63 | Auto print off/on, copies 0/11, lỗi máy in | Default off, 1–10; chỉ in sau post; không rollback hoặc re-post. |
| RET-AC30 / RET-TC30 | 64–65 | Filter ảnh/sắp xếp, toggle giảm giá | Chỉ thay hiển thị; tổng giữ; giảm giá không bật, Thêm dòng Pending. |
| RET-AC31 / RET-TC31 | 66–67 | Icon chưa rõ, dirty exit, lỗi lưu | Không bật icon chưa xác minh; cảnh báo rời; giữ form. |
| RET-AC32 / RET-TC32 | 68 | Thiếu quyền nhận tiền hoặc xem cost | API chặn thao tác và dữ liệu, không chỉ ẩn UI. |

Nguồn: [BR-RET](../../../04-business-rules/purchase-return-rules.md).
