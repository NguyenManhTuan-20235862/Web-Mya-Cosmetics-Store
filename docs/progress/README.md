# Tiến độ Store

Sau nghiệm thu chặng 143 ngày 22/12/2026, chủ shop đã nghiệm thu **55/170 việc**. BE-05 chờ nghiệm thu, 80 việc đang làm và 34 việc chưa bắt đầu. Sáu việc trễ theo hạn gốc nằm trong [kế hoạch chặng 144–147](backend-checklist.md). Xem Schedule Store.xlsx ở thư mục tổng để theo dõi trạng thái từng mã.

## Checklist theo nghiệp vụ

| Trang hoặc nhóm | Nội dung cần tra |
|---|---|
| [Danh sách hàng hóa](product-list-checklist.md) | HH01–HH44, các điều kiện còn mở sau giai đoạn 1 |
| [Thiết lập hàng hóa](goods-settings-checklist.md) | SGO001–105 và các ca liên phân hệ |
| [Mua hàng và kho](purchasing-checklist.md) | Nhà cung cấp, nhập hàng, trả hàng nhập, kiểm kho và thiết lập mua hàng |
| [Bán hàng và Sổ quỹ](sales-checklist.md) | Phiếu đặt, giá, POS, hóa đơn, giao hàng, trả hàng bán và dòng tiền |
| [Khách hàng](customers-checklist.md) | Hồ sơ, địa chỉ, xuất tệp, lịch sử và công nợ |
| [Nhân viên và tài khoản](employees-checklist.md) | Quản lý người dùng, quyền Staff và vòng đời tài khoản |
| [Tổng quan và báo cáo](reports-checklist.md) | Dashboard, nền báo cáo và Báo cáo cuối ngày |
| [Backend và vận hành](backend-checklist.md) | API, kiểm thử, bảo mật, hiệu năng, staging và kiểm kê nguồn |

## Thiết lập cửa hàng và tích hợp

- [x] [Thông tin cửa hàng và logo](../archive/stages-64-122/stage-73-store-profile-acceptance.md) · Chặng 70–73 đã nghiệm thu trên bản thử.
- [x] [Quản lý tiền tệ](../archive/stages-64-122/stage-76-currency-verification.md) · Chặng 74–76 đã nghiệm thu trên bản thử.
- [ ] [ARC-07 · Store và Origin](arc-07-origin-draft.md) · Bản nháp kỹ thuật chờ PM-18. [ADR 0016](../adr/0016-store-origin-integration-business.md) quy định nghiệp vụ.

## Tra cứu bằng chứng

| Chặng | Hồ sơ lưu trữ |
|---|---|
| [01–34](../archive/stages-01-34/) | [PM-06](../archive/stages-01-34/pm-06-acceptance.md), [đối chiếu hàng hóa](../archive/stages-01-34/hang-hoa-acceptance-readiness.md), sổ kho và quyền |
| [35–63](../archive/stages-35-63/) | Thiết lập hàng hóa, mua hàng, kiểm kho và người dùng |
| [64–122](../archive/stages-64-122/) | Thiết lập cửa hàng, khách hàng, bán hàng, Sổ quỹ và nhân viên |
| [123–143](../archive/stages-123-143/) | Tổng quan, báo cáo, rà soát Schedule và nền backend |

Từ chặng 144, cập nhật mục tương ứng trong checklist, kèm mã task, phạm vi đã kiểm, kết quả và phần còn mở. Ghi ngày chủ shop xác nhận khi nghiệm thu. Dùng báo cáo riêng cho thay đổi kiến trúc lớn hoặc đợt nghiệm thu cần bằng chứng chi tiết. Hồ sơ lưu trữ ghi nhận trạng thái ở thời điểm lập, có thể khác trạng thái hiện tại.
