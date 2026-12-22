# Danh sách hàng hóa · Phiếu nghiệm thu PM-06

**Chủ shop đã xác nhận nghiệm thu FS-01–07 trong chat ngày 12/12/2026** · Bản Store `af59cd3`. Phạm vi là các chức năng đã có trong PM-06. Nghiệm thu phát hành HH44 vẫn mở.

Mở [Danh sách hàng hóa](http://localhost:5173/products) bằng tài khoản thử của chủ shop. Chỉ dùng dữ liệu mẫu. Nếu không thấy A1, A2 và phiếu PN1 như bảng dưới, dừng các thao tác ghi và kiểm tra lại môi trường. Không ghi mật khẩu hoặc thông tin khách thật vào phiếu.

| Dữ liệu ban đầu ngày 12/12/2026 | Kết quả để đối chiếu |
|---|---|
| Son thử Mya | A1 đỏ, mã vạch `0012MYA`, giá 0 ₫, tồn 12 thỏi. A2 hồng, giá 120.000 ₫, tồn 0. |
| Phiếu nhập PN1 | Đã hoàn thành. Một lần tăng 12 thỏi cho A1. PDF sẵn sàng. |
| Hàng đơn | 21 mã `PM06-P01` đến `PM06-P21` và một mã cũ `PM06-CU` chưa gán đơn vị. |
| Tổng ban đầu | 23 hàng hóa, 24 SKU. Dùng cỡ trang 10 để thử chọn qua trang. |

Bảng dưới ghi nhận xác nhận chung của chủ shop. Các bước bên dưới dùng để thử lại khi cần. Nếu gặp lỗi, ghi bước, mã hàng hoặc mã phiếu, kết quả thực tế và điều mong đợi.

| Gói | Kết quả chủ shop | Mã thử và ghi chú |
|---|---|---|
| FS-01 · Danh sách và tìm kiếm | Đã nghiệm thu | |
| FS-02 · Ngày tạo, sao và chọn nhiều | Đã nghiệm thu | |
| FS-03 · Đơn vị và hàng đơn | Đã nghiệm thu | |
| FS-04 · Biến thể và sao chép | Đã nghiệm thu | |
| FS-05 · Ghi chú và hồi quy | Đã nghiệm thu | |
| FS-06 · Phần đã làm của các mục còn mở | Đã nghiệm thu | Còn thấy Loại hàng, xem bên dưới. |
| FS-07 · Nhập hàng và PDF | Đã nghiệm thu | |

## FS-01 · Danh sách và tìm kiếm

HH01–06 · PRD-AC-02/03/34/35

1. Mở danh sách. Cỡ trang mặc định là 20. Chuyển qua 10, 50, 100 rồi chọn 10. Bung nhóm Son thử Mya. Hai SKU con không chiếm thêm suất phân trang.
2. Từ trang 2, tìm `son thu mya` không dấu. Kết quả về trang 1. Tìm `A1` rồi `0012MYA`. Cả hai lần chỉ thấy đúng SKU con A1. Tìm `0012mya` và kiểm tra không khớp mã vạch.
3. Trong tìm nâng cao, ghép mã A1 với ghi chú đặt hàng “Túi giấy”. Có kết quả. Đổi mã thành A2, kết quả rỗng. Tìm “Mã nội bộ PM06” trong ô mô tả hoặc ghi chú đặt hàng cũng phải rỗng vì đó là ghi chú hóa đơn.

## FS-02 · Ngày tạo, sao và chọn nhiều

HH09, HH13–14 · PRD-AC-38

1. Lọc ngày tạo từ 12/12/2026 đến 12/12/2026 theo giờ Việt Nam. A1 và A2 cùng xuất hiện. Thử mốc không chứa ngày tạo rồi xóa lọc.
2. Đánh sao riêng A1. Tải lại và lọc sao, chỉ A1 được chọn. Đăng nhập tài khoản thử khác để kiểm tra sao độc lập, sau đó quay lại tài khoản ban đầu.
3. Xóa lọc, chọn cỡ trang 10. Checkbox đầu bảng chỉ chọn trang hiện tại. Sang trang 2, chọn thêm một SKU rồi quay lại. Lựa chọn được giữ và không đếm trùng. Đổi từ khóa hoặc bộ lọc thì lựa chọn được xóa.

## FS-03 · Đơn vị và hàng đơn

HH15–19 · PRD-AC-29/33

1. Trong Thiết lập, tạo đơn vị “Lọ thử”, đổi tên thành “Lọ PM06”. Tạo thêm một đơn vị nháp rồi xóa khi chưa dùng.
2. Tạo hàng đơn `PM06-MOI`. Thử bỏ trống đơn vị rồi chọn “Lọ PM06” và lưu. SKU mới phải có tồn 0. Tạo lại cùng mã phải báo trùng. Đơn vị đang dùng không xóa được.
3. Với quyền Admin, lọc **Chưa gán đơn vị**. Gán “Hộp” cho `PM06-CU`. Mã biến mất khỏi bộ lọc và vẫn tìm được trong danh sách với tồn 0. Ca bảo toàn ID, số dư và chứng từ cũ được kiểm riêng trong test tích hợp.

## FS-04 · Biến thể, thêm cùng loại và sao chép

HH24, HH26–28 · PRD-AC-08/40/42/43/47/48

1. Tạo nhóm mới, chọn 2 màu × 3 dung tích. Sinh 6 tổ hợp rồi bỏ 1. Cho một dòng dùng mã A1 đã có và thử lưu. Cả lượt phải bị từ chối, form giữ nháp. Đổi sang 5 mã mới khác nhau, lưu được 5 SKU, mỗi SKU có tồn 0.
2. Thêm một tổ hợp mới cho nhóm vừa tạo. Nhóm có 6 SKU. Thử chuyển một hàng đơn mẫu thành nhóm, xác nhận tổ hợp của SKU gốc và kiểm tra mã gốc được giữ.
3. Sao chép nhóm Son thử Mya. Nhập mã mới cho cả hai SKU. Mã vạch bản sao ban đầu trống, tồn đều bằng 0. A1 gốc vẫn còn 12 thỏi.
4. **Lưu & Tạo thêm** mở form hàng đơn trống. **Lưu & Thêm cùng loại** giữ nhóm, thuộc tính, đơn vị và giá, để trống mã mới. Sửa nháp rồi bấm Escape, chọn tiếp tục sửa và kiểm tra dữ liệu vẫn còn.

## FS-05 · Ghi chú và hồi quy

HH31, HH43 · PRD-AC-13

1. Mở A1 và ghi lại mô tả, ghi chú đặt hàng, ghi chú hóa đơn. Sửa riêng ba trường, lưu rồi tải lại. A1 giữ nội dung đã sửa và A2 không thay đổi.
2. Kiểm tra ghi chú đặt hàng mới bằng tìm nâng cao. Ghi chú hóa đơn không được dùng để tìm. Khôi phục nội dung mẫu nếu muốn lặp lại FS-01.
3. Đối chiếu kết quả kiểm thử ở cuối phiếu. Nếu mã nguồn thay đổi trước buổi nghiệm thu, chạy lại bộ hồi quy trên bản dùng để thử.

## FS-06 · Lọc, tổng, cột và chi tiết đã triển khai

HH08, HH11–12, HH21, HH25, HH30, HH32–35

1. Tìm “Son thử Mya”. Tổng là 12 thỏi và giá nhóm từ 0 đến 120.000 ₫. Tìm riêng A2 thì tồn còn 0 và giá 120.000 ₫. Xóa tìm kiếm, đổi trang và kiểm tra tổng toàn bộ kết quả giữ nguyên.
2. Trong **Hiển thị cột**, kiểm tra 9 cột dùng được gồm mã hàng, tên hàng, tồn thực tế, trạng thái tồn, thời gian tạo, mã vạch, giá bán và hai định mức. Giữ ít nhất một cột. Tải lại và đổi tài khoản để kiểm tra cấu hình riêng.
3. Sửa định mức A1 thành 12–12. Với tồn 12, A1 phải nằm trong “Dưới định mức” và không thuộc “Vượt định mức”. Đổi thành 4–4, A1 phải vượt định mức. A2 vẫn dùng mặc định. Kiểm tra tab Tồn kho và trả A1 về 5–999.999.999.
4. Sửa tên của một SKU thử rồi tìm lại. Kiểm tra mã, tồn và SKU cùng loại. Mở Thẻ kho A1 và xem PN1, đối chiếu mức tăng 12, tồn trước 0 và sau 12. A2 không có biến động này.
5. **Phạm vi bản PM-06** — Theo [ADR 0008](../../adr/0008-product-info-tab.md), phải ẩn Loại hàng. Bản PM-06 còn hiển thị ở menu cột và chi tiết. Chặng 3 đã ẩn cả hai và kiểm kéo thả. Xem [checklist](../../progress/product-list-checklist.md) để theo dõi các cột thiếu nguồn, Khách đặt, dự báo và xuất file.

## FS-07 · Phiếu nhập rút gọn và PDF

1. Mở [Nhập hàng](http://localhost:5173/warehouse/receipts). Chọn `PM06-P21`, ghi tồn trước, nhập 3 hộp với đơn giá 10.000 ₫. Bấm **Lưu tạm**. Ghi mã phiếu. Tồn và thẻ kho chưa thay đổi.
2. **Hoàn thành** đúng phiếu vừa ghi một lần. Tồn tăng đúng 3 hộp, thẻ kho có một biến động. Phần gửi lặp đã được kiểm bằng kỹ thuật, không cần tạo phiếu mới để thử lại.
3. Mở phiếu từ thẻ kho, đợi **Mở PDF** rồi đối chiếu mã phiếu, SKU, số lượng và tổng 30.000 ₫. Nếu có tài khoản thử không có quyền, kiểm tra tài khoản đó không thể hoàn thành phiếu hoặc tải PDF.

## Bằng chứng kỹ thuật ngày 12/12/2026

| Commit | Nội dung | Unit | Integration |
|---|---|---:|---:|
| `163e0af` | Phân trang, lưu cột | 10/10 | 16/16 |
| `e651ac3` | Thuộc tính, biến thể | 19/19 | 25/25 |
| `5de3dc2` | Tìm, sửa, sao chép, thêm SKU | 19/19 | 61/61 |
| `af59cd3` | Lọc, tổng, ghi chú và thẻ kho | 21/21 | 78/78 |

Từng bản đã qua kiểm tra client sinh từ OpenAPI, lint, kiểm tra kiểu và build. Bộ UI đạt 76/76. E2E trên DB riêng đạt 8/8. Trong kho thử của chủ shop, hai lần hoàn thành cùng PN1 trả cùng mã tài liệu, một biến động và tồn 12. Các kết quả này không thay cho xác nhận của chủ shop hay nghiệm thu phát hành HH44.
