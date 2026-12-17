# Báo cáo phục hồi và hợp nhất tham chiếu Thiết lập v1.2

**Kết quả:** hợp nhất được 11/11 tài liệu tham chiếu phục hồi (Markdown + HTML), không tìm được nguyên văn 765 quyết định đã duyệt. Không phải Functional Baseline đầy đủ.

## Kiểm tra nguồn

- Gói đầu vào: `Mya_docs-spec_consolidation_candidate_v1.1.zip`, 300 file. Đã tìm theo tên trong nguồn hội thoại/thư viện và kiểm tra tên mục các ZIP đang có; không thấy tài liệu chi tiết riêng của 11 trang.
- Căn cứ phục hồi: ảnh và lời xác nhận của chủ shop, baseline nguồn hiện hành. Không tái lập số thứ tự hay nội dung 765 đề xuất bằng suy đoán.
- Không truy cập thư mục ổ D; không sửa code, không thao tác dữ liệu shop.

## 11 trang

| Trang | Số đề xuất đã duyệt | Trạng thái |
|---|---:|---|
| Mua hàng | 35 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Đơn hàng | 85 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Khách hàng | 66 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Sổ quỹ | 68 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Giao hàng | 52 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Thông tin cửa hàng | 64 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Quản lý tiền tệ | 60 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Quản lý người dùng | 90 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Bảo mật | 70 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Khóa sổ | 70 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| Lịch sử thao tác | 105 | Có tài liệu tham chiếu, thiếu văn bản quyết định |
| **Tổng** | **765** | **Chưa đủ nguồn để chốt baseline** |

## Kết quả tích hợp

- Thêm 22 file nội dung (11 Markdown, 11 HTML), 2 file chỉ mục (Markdown/HTML), 1 báo cáo QA Markdown và bản HTML kèm theo trong ZIP.
- 5 tài liệu danh mục/quản lý được nối thêm ghi chú; không xóa file cũ. Không thay đổi System Functional Baseline, Cross-module Contracts, Pending Triage hay nội dung quy tắc gốc.
- Giữ nguyên cảnh báo công nợ chi tiết và quản lý chi phí nhập hàng ở Pending, các ảnh/chức năng thiếu cũng Pending. Các điểm chưa xác minh thêm chỉ là kiểm kê phục hồi, không phải quyết định mới.
- Tiếp theo: cần văn bản gốc 11 trang hoặc xuất hội thoại chứa nguyên văn đề xuất; không cần người dùng duyệt lại.

## Kiểm tra kỹ thuật

- Tổng file: 326; kiểm tra 1642 lượt liên kết Markdown nội bộ theo đường dẫn, 0 đích thiếu. Không kiểm tra anchor hoặc nội dung URL bên ngoài.
- Đầu vào SHA-256: `a6261798dc1a06514fdab4a89119bf4783f133bc619259d245a28a3f8cca6b32`.
- Kiểm tra CRC ZIP sau khi tạo. Không chạy ứng dụng hay UAT.
