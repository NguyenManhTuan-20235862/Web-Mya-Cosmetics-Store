# Final Review — Báo cáo đặt hàng v1.0 giới hạn

05/12/2026. 100/100 đề xuất đã duyệt; 5 ảnh, 11 ảnh thiếu Pending. 10 feature, 12 BR, 42 cặp AC/TC thiết kế chưa chạy. 3/7 màn hình Báo cáo có functional baseline.

- Giữ hai chế độ, Top10 theo lượng đặt, bảng toàn tập, hai cách gộp, drill-down, xuất PDF/Excel và in theo quyền.
- Giá trị đặt trước giảm toàn phiếu, sau giảm từng dòng; snapshot; không đồng nhất với doanh thu. Phiếu tạm lưu và hoàn thành được tính, hủy xem riêng. Không ảnh hưởng kho hoặc sổ quỹ.
- Pending: mối quan tâm khác, Loại hàng, nhóm đại diện, đơn vị không tương thích, status/as-of, rounding, mẫu xuất, quyền và hợp đồng kỹ thuật. Không xác nhận UI chưa có ảnh. Không mở nghiệp vụ nguồn Pending.
- Không có Kênh bán, Đối tác, Chi nhánh, Nhóm khách hàng, chart export riêng. Không có code change hay test execution. Tiếp theo Báo cáo hàng hóa.

- [SCR-REPORT-003](../../../02-screen-specs/bao-cao/dat-hang/SCR-REPORT-003.md)
- [report-booking-decisions-v1.0](../../decisions/report-booking-decisions-v1.0.md)
- [reference-notes](../../../01-reference-analysis/bao-cao/dat-hang/reference-notes.md)
- [report-booking-features](../../../03-feature-specs/bao-cao/report-booking-features.md)
- [report-booking-rules](../../../04-business-rules/report-booking-rules.md)
- [report-booking-flow](../../../05-user-flows/bao-cao/report-booking-flow.md)
- [report-booking-ac-tc](../../../06-testing/bao-cao/report-booking-ac-tc.md)
- [report-booking-integration-register](../../integrations/report-booking-integration-register.md)
