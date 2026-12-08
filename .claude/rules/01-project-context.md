# Bối cảnh dự án

- Bắt đầu từ `docs/kiotviet-inventory-spec.md` và `docs/inventory-system-architecture.md` ở phần liên quan. Kiểm tra route, controller, migration và test để biết chức năng nào đã chạy.
- Dự án ưu tiên một kho và luồng vận hành nội bộ. Bản hiện tại có danh mục, nhập kho, thẻ kho và PDF nội bộ. Kiểm kho, đơn ngoài và HĐĐT phải được xác nhận theo mã nguồn trước khi trình bày là đã triển khai.
- Khi làm UI mới, dùng luồng nghiệp vụ tham chiếu KiotViet và nhận diện Mya. Gọi skill `mya-inventory-ui` nếu công việc chạm màn hình nghiệp vụ.
