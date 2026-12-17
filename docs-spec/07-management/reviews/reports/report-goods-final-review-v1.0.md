# Final Review — Báo cáo hàng hóa v1.0 giới hạn

05/12/2026. 125/125 đề xuất + 6/6 phương án xác nhận. 7 ảnh tham chiếu, 16 Pending; 13 feature, 14 BR, 43 cặp AC/TC thiết kế chưa chạy. 4/7 màn hình Báo cáo có functional baseline (giới hạn). Bán hàng có UI tham chiếu; Lợi nhuận, Giá trị kho, Xuất nhập tồn, Xuất nhập tồn chi tiết chỉ chốt nguyên tắc, chưa đóng UI/hợp đồng.

- Hai Top10, toàn bảng, gộp Product và nhóm, ngày giao dịch bán/trả; phân biệt với thực thu Dashboard. Snapshot giá và giảm giá, không tính trùng.
- Giá vốn lịch sử, tồn as-of, ledger; tồn âm, đơn vị không tương thích, nhóm đại diện, rounding, mapping sale/return, RBAC chi tiết và mẫu export còn Pending. Không mở RET-002, COD hoặc các hợp đồng nguồn đang Pending.
- Không Kênh bán hàng, Tài chính, Đối tác giao hàng, filter Chi nhánh. Không thay mã nguồn, không deploy, không test thực tế. Tiếp theo Báo cáo khách hàng.

- [SCR-REPORT-004](../../../02-screen-specs/bao-cao/hang-hoa/SCR-REPORT-004.md)
- [Quyết định](../../decisions/report-goods-decisions-v1.0.md)
- [Reference](../../../01-reference-analysis/bao-cao/hang-hoa/reference-notes.md)
- [Features](../../../03-feature-specs/bao-cao/report-goods-features.md)
- [BR](../../../04-business-rules/report-goods-rules.md)
- [Flow](../../../05-user-flows/bao-cao/report-goods-flow.md)
- [AC/TC](../../../06-testing/bao-cao/report-goods-ac-tc.md)
- [Integration](../../integrations/report-goods-integration-register.md)
