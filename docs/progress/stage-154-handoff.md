# Chặng 154 — Bàn giao ba báo cáo

Theo yêu cầu mới chủ dự án tự review, sửa và merge. Nhánh 154 lấy bản 153 đã push `b07ff75` (#68 chưa merge); không chứa thay đổi local của chủ dự án. PR base tạm thời là nhánh 153. Không bật production, không sửa migration cũ hoặc dữ liệu thật.

| Việc | Kết quả phạm vi local | Bằng chứng / còn mở |
|---|---|---|
| 154.1 ARC-06, FE-19, SEC-04 | Viewer/snapshot/filter/order/paging, nguồn, Top10, Excel/PDF/print dùng chung. Admin-only báo cáo Bán hàng/Hàng hóa; Staff Cuối ngày theo quyền và người tạo; quyền xem tiền trước tổng và export. | `report-common.test.ts`, `report-workspace.spec.ts`, `report-snapshots` unit. Quyền và mã nguồn được kiểm trên fixture, không phải UAT. |
| 154.2 BE-23, FE-20 | Cuối ngày lọc khách, người bán ID, người tạo, phương thức; COD gross, tiền hàng, phí ship, phí hãng riêng theo DEC-153-002. | [AC và test Daily](stage-154-2-daily.md), integrated HTTP từ delivery-workspace, report-basis, invoice-pos; các tổ hợp chưa đủ nêu trong bảng. |
| 154.3 BE-24, FE-21 | Bán hàng theo thời gian; lợi nhuận gộp từ `unit_cost` lần xuất, thiếu nguồn N/A; Trả hàng; Đã thu/Còn phải thu as-of. | `sales-reports.test.ts`, `report-common.test.ts`, `report-reconciliation154.test.ts`, E2E report. Không bật Giảm giá HĐ, Nhân viên, thanh toán đủ điều kiện hoặc bảng giá. |
| 154.4 BE-26, FE-23 | Hàng hóa Bán hàng, Admin, nhóm cha/con, quy đổi hệ số tại thời điểm bán; tách đơn vị không cộng sai. | [AC-RGOODS](../../docs-spec/06-testing/stage-154-goods-sales.md), `goods-sales-report.test.ts`, `goods-sales-report.test.ts` unit, report-workspace. Nhóm hiện tại không có snapshot nhóm lịch sử, ghi rõ. |
| 154.5 TEST-06, API-05 | Fixture hai ngày thực giao dịch, so 3 báo cáo + Dashboard, Sổ quỹ: doanh thu ngày bán 52.000, Dashboard thực thu hàng 43.000, Sổ quỹ 44.000, chênh 1.000 do phí giao thu trừ phí hãng; lợi nhuận gộp 22.000. | [Chi tiết đối soát](stage-154-5-reconciliation.md), `report-reconciliation154.test.ts` 1/1 (7 PT/PC kiểm chính xác theo ngày). API-05 chờ 155.1,155.2. |

## Cổng local trên code hợp nhất

- API sinh lại khớp, typecheck/lint/build đạt; 102/102 unit (28 file). Build cảnh báo bundle >500 kB, không lỗi.
- 7 suite tích hợp: 51/52 lượt đầu; ca reconcile fixture dùng thời điểm PostgreSQL thật cho PC, điều chỉnh fixture không sửa nghiệp vụ, chạy lại 1/1. Tổng 52 ca đạt qua các lượt; không coi là một lượt 52/52. Các DB tạo riêng và được dọn đúng tên.
- E2E report + trả hàng 5/5, TEST-05 1/1, không skip; cập nhật locator theo nhãn doanh thu ngày bán, vẫn kiểm đúng trị số. System fixture tồn 9, nợ NCC 150.000, quỹ 25.000, COD trả/hoàn 27.000. CI toàn bộ chưa chạy trên PR.

Không tự nghiệm thu hoặc coi test là toàn bộ tiêu chí; chủ dự án review PR. Các trang 155, dữ liệu thật, Origin và các module hoãn ngoài phạm vi 154.