# ADR 0001 · S3 tương thích trên môi trường local

**Trạng thái** · Áp dụng cho scaffold

Kiến trúc đề xuất MinIO để mô phỏng bucket S3. Scaffold dùng RustFS 1.0.6 làm dịch vụ local vì image MinIO Community có thay đổi về kênh phát hành và bản vá. Worker và API vẫn sử dụng giao diện AWS SDK S3. Kết nối local lưu dữ liệu trong Docker volume và chỉ lắng nghe loopback. Production tự chọn dịch vụ S3 được vận hành và thông tin xác thực riêng.

Nguồn rà soát [RustFS release](https://github.com/rustfs/rustfs/releases/tag/1.0.6), [tài liệu container](https://docs.rustfs.com/en/installation/container).
