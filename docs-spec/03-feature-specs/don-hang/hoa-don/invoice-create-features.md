# Feature index — SCR-ORD-INV-002

> **Quy tắc hiện hành 05/12/2026:** Áp dụng [System Functional Baseline v1.0](../../../08-system-review/System_Functional_Baseline_v1.0.md). Khi mâu thuẫn, SFB-01–10 ưu tiên. SFB-01 cấm bán/xuất vượt tồn (không cấm lập phiếu đặt vượt tồn, không sửa dấu tồn âm lịch sử); SFB-08 bỏ Kênh bán toàn hệ thống. Các mô tả/AC cũ trái hai quy tắc này chỉ còn giá trị lịch sử. Các rule và Pending không mâu thuẫn giữ nguyên; không phải xác nhận đã triển khai.


Functional Baseline v1.0 giới hạn, 131 quyết định cả ba chế độ.

| ID | Chức năng | INV2-D |
|---|---|---|
| FT-INV-010 | Khung POS, chuyển mode và tab giao dịch | 01–05, 09–11 |
| FT-INV-011 | Tìm/thêm hàng hóa | 06–08 |
| FT-INV-012 | Người bán và kênh bán | 12–16 |
| FT-INV-013 | Tìm khách và modal khách hàng | 17–22 |
| FT-INV-014 | Địa chỉ giao nhận, kiện, ghi chú | 23–29 |
| FT-INV-015 | COD | 30–32 |
| FT-INV-016 | Panel đối tác không chức năng | 33–36 |
| FT-INV-017 | Tổng tiền, giảm giá | 37–40 |
| FT-INV-018 | Thanh toán và kết thúc giao dịch | 41–42 |
| FT-INV-019 | Danh mục Bán thường và chế độ hiển thị | 43–51 |
| FT-INV-020 | Lọc nhóm và thuộc tính | 52–61 |
| FT-INV-021 | Dòng hàng, dòng phụ, số lượng, giá và tồn | 62–73 |
| FT-INV-022 | Ghi chú, chi tiết hàng và tổng tiền Bán thường | 74–79 |

Nguồn chuẩn: [SCR-ORD-INV-002](../../../02-screen-specs/don-hang/hoa-don/SCR-ORD-INV-002.md). Không bật thao tác Pending.

## Feature bổ sung

| ID | Chức năng | INV2-D |
|---|---|---|
| FT-INV-023 | Bán nhanh, bố cục và thao tác | 80–88 |
| FT-INV-024 | Popup tồn kho dùng chung | 89–96 |
| FT-INV-025 | Tài khoản ngân hàng | 97–101 |
| FT-INV-026 | Vòng đời tab, draft và mode | 102–110 |
| FT-INV-027 | Bảng giá, giảm giá, snapshot | 111–119 |
| FT-INV-028 | Thanh toán, COD, posting theo trạng thái | 120–131 |

**Cập nhật FT-INV-024 theo BOOK-D43–45:** KH đặt là nhu cầu riêng, không giữ hàng; Có thể bán không trừ KH đặt, lấy tồn thực tế quy đổi tối thiểu 0 khi tồn đã biết. Công thức nhu cầu vẫn Pending.

**Chặng 176:** DEC-176-001/002 mở dòng SKU riêng, sửa giá Admin có audit và thêm hàng ngay tại POS qua quy tắc danh mục, tồn 0 không bán; Admin dưới giá vốn cảnh báo, Staff không sửa giá. Xem ADR 0025.
