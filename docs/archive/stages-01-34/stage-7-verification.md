# Chặng 7 · API danh mục hàng hóa · 16/12/2026

**Chủ shop đã nghiệm thu BE-04 ngày 22/12/2026.** API-02 còn mở để đối chiếu hợp đồng. Xem [chặng 141](../stages-123-143/stage-141-schedule-checklist.md). Chưa deploy.

- [API Thiết lập Hàng hóa](../../openapi.yaml) đọc, tạo, sửa, xóa nhóm hàng, thương hiệu, vị trí. Nhóm có thể đổi cha và đổi thứ tự cùng cấp; bộ lọc hàng hóa dùng thứ tự mới. Số SKU là số được gán trực tiếp, theo quyền xem hàng đang/ngừng bán.
- Staff có quyền tạo hoặc sửa hàng được tạo nhanh; Admin sửa, chuyển cha, sắp xếp và xóa. Lệnh ghi kiểm Origin và ghi nhật ký trước/sau trong cùng transaction. Dùng schema DB-03, không có migration mới và không thay đổi tồn hoặc chứng từ.
- [Kiểm thử HTTP](../../../tests/integration/catalog-settings-http.test.ts): xác thực/quyền và Origin; tên trùng, cha không tồn tại, chặn chu trình khi ghi đồng thời; thứ tự trong bộ lọc; đếm trực tiếp, chặn xóa mục đang dùng và audit.
- Client sinh lại từ OpenAPI; lint, typecheck server/API client/web, build server/web, unit 25/25 và integration {count}/{count} trên PostgreSQL cô lập đều đạt. Chạy integration tuần tự để tránh các suite cũ dùng chung database thử xung đột khi thao tác schema song song.
- Chưa nối UI HH20/FE-03; chưa làm thiết lập giá vốn/tồn kho của BE-04, API nhà cung cấp và thẻ kho đa nguồn của API-02. Không chạy migration trên dữ liệu thật.
