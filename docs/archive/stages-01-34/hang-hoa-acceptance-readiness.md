# Danh sách hàng hóa · Bảng đối chiếu nghiệm thu chung

**Chủ shop đã chốt giai đoạn 1 trên bản local ngày 17/12/2026.** Đã nghiệm thu đủ 34/44 HH. Với 10 mục dưới đây, chủ shop xác nhận phần Danh sách hàng hóa đã kiểm ở chặng 26–34. Các điều kiện còn thiếu vẫn mở. Chưa duyệt phát hành hoặc nghiệm thu toàn bộ các phân hệ liên quan.

| HH còn mở | Đã kiểm trên bản thử | Điều kiện chưa đạt để chốt cả mục |
|---|---|---|
| 11, 35 | Khách đặt chỉ tính phiếu mở, nhóm SKU và tổng theo đơn vị đúng; chuyển tại quầy giảm lượng chưa xử lý đúng một lần. | Đối chiếu đơn website/giao hàng và trạng thái chứng từ thực theo hợp đồng Origin. |
| 12, 32, 36 | Hình ảnh, Khách đặt, tồn/định mức và giá vốn theo quyền; đã kiểm công thức và bộ đọc POS tiền mặt. | Có nguồn Sales **và** Returns đủ 30 ngày lịch đã kết thúc theo giờ Việt Nam; không dùng dữ liệu POS tiền mặt thử thay cho toàn kênh. Sau đó mới bật cột/tab/các bộ lọc và chạy AC. |
| 30 | Bàn phím, chỉ một chi tiết mở, quyền dữ liệu và chứng từ hiện có. | Đối chiếu các phần phụ thuộc dự báo hoặc thao tác chưa bật trên bản đủ nguồn. |
| 33 | Nguồn phiếu nhập/kiểm; Admin fixture xem dòng hóa đơn và trả tại quầy, đối chiếu phiếu tiền, SKU, tồn, đơn vị và mã chứng từ; file giữ cùng phạm vi. Không tạo mã khi không có bằng chứng. | Nguồn chứng từ chưa triển khai. Biến động 0 do điều chỉnh giá vốn độc lập chỉ xem xét khi có nghiệp vụ được duyệt theo ADR 0019; không mô phỏng. |
| 38 | Ngừng SKU không đổi tồn, không cho bán mới hoặc đưa ra tồn web; trả tại quầy vẫn được nếu thuộc hóa đơn gốc, có phiếu chi trên fixture. | Đối chiếu trên website thật, các luồng bán/trả chưa bật và cảnh báo trên giao diện người dùng tương ứng. |
| 42 | Hồi quy quyền và hiển thị trên local; thử truy cập Admin/Staff phạm vi chứng từ và export. | Chạy AC/TC và smoke test các luồng chưa bật sau khi có điều kiện staging. |
| 44 | Phục hồi PostgreSQL đến 023 với liên kết phiếu đặt–hóa đơn, stock ledger bán/trả, phiếu thu/chi, PDF đúng byte và SHA-256; đã có diễn tập PITR fixture riêng. | Đích staging riêng, PITR và kho đối tượng thật, thời gian và đối chiếu dữ liệu đại diện. Xem [runbook](../../runbooks/local-and-release.md). |

**Kiểm cuối chặng 33–34:** 178 ca unit/tích hợp trên 34 bộ, 95 ca Chromium và 2 ca đầu-cuối; RBAC và CSV đã kiểm qua API thực. Client OpenAPI, lint, TypeScript, build và diff đạt. Một lượt thử đầu gặp schema test cũ thiếu bảng POS; đã bổ sung cờ fixture riêng và chạy lại đủ bộ thành công.

## Cách kiểm phần mới

1. Trên bản thử đã bật `LOCAL_POS_FIXTURE=1`, ghi hóa đơn tiền mặt của Phiếu đặt đang mở. Trong **Hàng hóa → Thẻ kho**, Admin mở mã hóa đơn và kiểm đúng dòng SKU, số lượng, đơn giá và phiếu thu. Với giao dịch trả nội bộ đã ghi sổ, mã trả mở dòng SKU, số lượng, hóa đơn gốc và phiếu chi.
2. Tải CSV hoặc Excel. Chứng từ dùng cùng cột và cùng quyền như Thẻ kho. Staff có quyền xem Thẻ kho không thấy mã/dòng chứng từ POS và không thấy giá vốn. Nếu chứng từ không khớp biến động hoặc thiếu bằng chứng phiếu tiền, không dựng chi tiết thay thế.
3. Trong phạm vi HH38, ngừng SKU đã bán rồi đối chiếu: tồn chỉ đổi khi ghi trả đúng hóa đơn, không đổi vì bấm ngừng; không còn trong những SKU đủ điều kiện cho web. Bản thử chưa mở luồng trả công khai.
4. Đối chiếu bằng chứng khôi phục theo migration 023: phiếu ở trạng thái đã lập hóa đơn, liên kết dòng còn đúng, số dư 5 → 3 → 4, phiếu thu/chi có nguồn và PDF tải lại nguyên byte. Không dùng kết quả này để ký staging.

## Các phụ thuộc cần chốt một lượt

- **Origin/giao hàng:** duyệt nốt hợp đồng ARC-07/PM-18; không suy diễn rằng bộ tính tồn nội bộ đã được nối với web.
- **Nguồn bán/trả · BE-21/PM-19:** Lịch PM-01 và ADR 0002/0006 đang ghi cutover dự kiến **17/01/2027**; chưa có Go/No-go ở PM-21. Nếu giữ ngày này, muốn bật Dự kiến hết hàng ngay hôm đó phải xác minh đủ dữ liệu bán **và** trả từ **18/12/2026 đến hết 16/01/2027**, theo giờ Việt Nam. DATA-02 hiện mô tả tồn đầu kỳ và dữ liệu danh mục/đối tác, chưa chứng minh chuyển lịch sử bán/trả đủ điều kiện. Nguồn POS tiền mặt bản thử không thay cho độ phủ này.
  - **Phương án A:** Kiểm độ phủ trước cutover. Bước đầu chỉ cần bảng tổng số chứng từ bán đã hoàn tất và trả đã ghi nhận theo ngày/kênh, xác nhận riêng ngày thật sự không giao dịch với ngày thiếu dữ liệu, và đối chiếu cách ghi nhận, ánh xạ SKU/đơn vị. Không cần gửi dữ liệu khách. Bảng đếm chỉ là bước sàng lọc; muốn bật còn cần dữ liệu lượng theo SKU đủ điều kiện và đối soát.
  - **Phương án B:** Nếu không chứng minh được lịch sử, đề xuất giữ dự báo tắt lúc ra mắt và mở lại HH12/HH32/HH36 sau khi có bằng chứng. Nếu bắt đầu đủ mọi kênh từ 00:00 ngày **17/01/2027**, mốc sớm nhất để có 30 ngày đã kết thúc là **16/02/2027**; nếu ngày đầu không đủ hoặc có khoảng trống thì lùi theo dữ liệu. Đây không phải lịch bật hay thay đổi phạm vi đã được duyệt.
- **OPS-03:** điểm khôi phục và đối tượng staging được phép dùng, kèm mục tiêu RPO/RTO; không gửi mật khẩu qua chat. Không deploy hay dùng dữ liệu khách thật ở các lượt thử này.
