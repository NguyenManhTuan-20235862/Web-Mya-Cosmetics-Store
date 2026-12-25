# Chặng 149.5 — Đối chiếu Trả hàng nhập và bút toán kho

> **Chặng 166:** Ma trận RET-AC/TC hiện hành chỉ duy trì tại [Trả hàng nhập — ma trận 150](stage-150-acceptance-matrix.md#trả-hàng-nhập). Bảng 32 dòng trùng tại đây đã chuyển sang bản 150; các kết luận và hồ sơ trước chặng 166 vẫn có trong lịch sử Git. Phần kiểm xuyên suốt bên dưới là bằng chứng lịch sử của 149.5, không phải nghiệm thu chủ shop.

## Kiểm xuyên suốt mới

`tests/integration/purchase-return-post.test.ts`, ca “stage 149 reconciles receipt, partial supplier return and balanced stocktake with one cash posting”:

| Bước | Tồn | Giá vốn/đơn vị | Nợ NCC của phiếu | Thay đổi quỹ so với đầu ca |
|---|---:|---:|---:|---:|
| Nhập 10, giá 10, trả 40 | 10 | 10 | 60 | +960 (gồm 1.000 thu fixture, -40 chi nhập) |
| Trả 3 | 7 | 10 | 30 | +960 |
| Kiểm kho đếm 6 | 6 | 10 | 30 | +960 |

Kiểm replay của phiếu trả/cân bằng; ba biến động kho và một bút toán chi, mỗi hành động có audit đúng một lần. Ca 9/9 trong suite, lint tệp sửa đạt. Hồi quy 13 suite mua/kho: 47 ca qua lần đầu, 7 ca chưa chạy do hook migration timeout 10 giây; chạy lại đúng hai suite với hookTimeout 60 giây, 7/7 đạt. Tổng lịch sử 149.5 là 54/54 (không tính lặp), trước khi ghép các thay đổi 149.1–149.4.

**Còn mở 152.3:** các tiêu chí Chưa đạt nêu từng dòng, đối soát phiếu nhập cũ/số dư đầu kỳ DATA-01 ngoài đợt. Không sửa lịch thành nghiệm thu.
