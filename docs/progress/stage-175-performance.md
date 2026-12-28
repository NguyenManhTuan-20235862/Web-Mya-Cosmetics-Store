# Chặng 175.6 — Bằng chứng benchmark local 28/12/2026

Fixture riêng PostgreSQL 18.4, 10.000 SKU, 5.000 khách, 30.000 POS + 10.000 hóa đơn giao, 2.000 phiếu đặt, 2.000 phiếu trả POS, 100 phiếu nhập, 52.000 biến động, tồn 162.000 = ledger, công nợ khách 20 triệu và quỹ 470 triệu. Kiểm chuỗi kho và tổng sổ quỹ bằng script gốc. Dữ liệu mẫu SQL lịch sử, không phải dữ liệu thật; tất cả request qua Nest/Fastify app.inject, quyền Admin và PostgreSQL. Mỗi case 30 mẫu sau warm-up 1 lần. Mốc tham khảo p95 500ms; không nới cap report hay timeout. Không suy diễn VPS/production.

- Baseline main 76d728d trước sửa: 9 case; run sau code ban đầu: 26 case, cả 9 hash/count baseline khớp, không CASE_ERROR. Khi đó CPU máy chủ Windows 85–93%, nhiều report không đổi code chậm gấp 3–5 lần; không coi so p95 giữa các thời điểm là A/B kiểm soát.
- Sau tối ưu nhóm theo ID bỏ settlement không dùng (4f99c71), nợ kiểm cùng nguồn full-history bỏ đọc lặp ledger (1c174c7): đo 29 case, trong đó 26 case cũ hash và count khớp tuyệt đối, 3 case NCC bổ sung có dữ liệu tháng 12/2025. Exit 0. Tối ưu NCC expand snapshot theo receipt/line một lần, đo lại case NCC và 3 kiểm soát cũ + nợ trên chính fixture, hash/count vẫn khớp. Fast-path tiền nguyên của snapshot được giữ, đo lại Daily Sales.
- 6 mode mới đạt 6/6 p95 <500ms trong vòng 29 case; cao nhất Giá trị kho 406ms. Những report vượt mốc ở vòng đó đều được giữ nguyên số đo và đo đối chứng thêm.
- Các case không có baseline ở vòng đầu đánh dấu —; thời gian ms, p95; không chọn số thấp nhất để thay thế vòng đo. Bảng dưới ghi từng vòng đầy đủ.

| Báo cáo | Số dòng | main ban đầu p95 | Trước tối ưu (tải cao) | Sau tối ưu nhóm/nợ | SHA-256 payload sau tối ưu |
|---|---:|---:|---:|---:|---|
| report DAILY_SALES | 3452 | 811.3 | 2846.14 | 921.66 | e15518d98b9d1ba613f7e362fda1db0b1e44a11e92612667ece6524239d1373b |
| report DAILY_GOODS | 805 | 66.78 | 230.05 | 67.25 | 4bd606524aff5146e1c4376181bedca5e4d9eac7718ec1ae945145ef17a366ca |
| report DAILY_CASH | 4109 | 150.61 | 712.24 | 145.22 | 989f3a82835d8aa8445863f37c77f8ed42b1d930308dcd2c134e294f7967da5f |
| report SALES_TIME | 3452 | 393.73 | 2019.29 | 899.59 | 529e78a608ee33e8c211e6ffe6e69c07761c23daa7893f395e2b8c881b811a40 |
| report SALES_GROSS_PROFIT | 3452 | 385.12 | 1739.8 | 875.42 | f15c72300301e2a42c8f231e09b81f4ae32d4fe331928125fb7da1d385f070b1 |
| report SALES_RETURNS | 164 | 334.77 | 934.99 | 287.13 | fccf88856f9e0805e272ed952f9bc569a720bb3b9051ded6830f9fb76526bf8c |
| report GOODS_SALES | 3288 | 135.57 | 446.38 | 321.44 | 2b51c5dfe6e13961f327ede5ccf1c50bedd8e818e1f4c77cc251fd087865fe4c |
| report BOOKING_GOODS | 164 | — | 68.82 | 22.93 | 722bb7fcea992a3f003470553185ec10fdae8b23a102cd77ce733d2516dd9aff |
| report CUSTOMER_SALES | 3288 | — | 2001.76 | 97.27 | c26d739264d4a5c26db05718c5069605a0b41fac91803faeaaace96e2a1754d7 |
| report CUSTOMER_PROFIT | 3288 | — | 2185.56 | 218.86 | d195faaa32eb2d022d6c6ccd41072430fb7cde4d276ae02177ead37e7c4aba43 |
| report CUSTOMER_DEBT | 3373 | — | 1640.38 | 595.72 | 45cac00ee7f050a845d0582401dff0bc368ad0dfb715de42931fee5ee7663148 |
| report CUSTOMER_GOODS | 3288 | — | 218.01 | 163.48 | 3b8b37bbdd232d97d9552aed17fe59104f0352a5b87e1a181427148ca6585d5c |
| report SUPPLIER_PURCHASES | 0 | — | 19.46 | 24.29 | 5eeeb0f78427d503c764ce181e2d31af00e9ad46fc6077af3e4b339d9b91220f |
| report SUPPLIER_DEBT | 0 | — | 26.97 | 15.37 | fc453b4aab5b4b97a112290dbcd8d7912c70021b7055ab5600f7f9aa1e38a791 |
| report SUPPLIER_GOODS | 0 | — | 21.21 | 13.93 | 70c9d0de2af7ac621fe61313b757f29d1f2c53fa8c68c71ffda07edb958d88e7 |
| report EMPLOYEE_SALES | 2 | — | 1066.32 | 38.67 | b95b7fd54770b1ae77c1fa6cd3920c2786a5c13fd34a3652da1f5cc42d9f68b5 |
| report EMPLOYEE_PROFIT | 2 | — | 653.4 | 90.98 | 7ab60ada23d99221acdf992d01a8d4003228b6176fc9616816624340736cad26 |
| report EMPLOYEE_GOODS | 3288 | — | 296.89 | 101.01 | e2f67e3a8efe4669cf4d2beeb2f6b7a0a7ab9c55ea1b3600a77bca9215a8b5ce |
| report SALES_DISCOUNTS | 3288 | — | 142.61 | 101.87 | c61ba0d7c0272e2979aa592ed77c7a711179fa3f4d2d7980ae569a36170a875c |
| report SALES_EMPLOYEES | 2 | — | 955.94 | 43.3 | 698b6cf0e8907039b2a99deb9fbec99b17d9c61551ba3060e84e4adb3db62d8c |
| report GOODS_PROFIT | 3288 | — | 301.49 | 146.48 | 1418908fe33039d3ac63ea85c063b487eafed9a37374fa629e3f87277d7f28a1 |
| report GOODS_STOCK_VALUE | 10000 | — | 447.94 | 406 | e3e92f5092ab198daa92ff849b19f86fa3d1d5097d73e8ee81d35bffcb5ce17f |
| report GOODS_STOCK_MOVEMENT | 10000 | — | 501.29 | 313.17 | e76bcb05f733f47d8a48ac93ee842f76598625da64acbec48ff24675a4526382 |
| report GOODS_STOCK_DETAIL | 3452 | — | 581.05 | 304.1 | 9b78f4a76958d1c8737a5a86b644016e50fb675a3696d894118508690cc71ea1 |
| report SUPPLIER_PURCHASES purchase month | 1 | — | — | 15.17 | 23229809564ed5f620d62399a153b17dbbc4114c39fab6540847e1fff70c36a3 |
| report SUPPLIER_DEBT purchase month | 1 | — | — | 10.39 | 9109f2feb4cdc45c85d5a5f3091d2604647bf8da9735ea824d5ffd1a558d76e6 |
| report SUPPLIER_GOODS purchase month | 10000 | — | — | 704.42 | b7bba7b5c4f4645c2d1a3b96693244eb26bdb3495a037cadbe6063cab25c0c8d |
| report SALES_TIME 7d | 805 | 204.43 | 453.58 | 237.35 | e05441c820dab6ea0127b09a4aafc2bb4839357cbbbaca9a139c9c38d651420e |
| report SALES_GROSS_PROFIT 7d | 805 | 152.96 | 453.43 | 207.22 | 2ad87a24492a7571d960a9f31fa8e74494e0deaf38e8377855c067881990848f |

## Vòng đối chứng ngay sau nhau khi CPU giảm (30 lượt/case)

| Báo cáo | Main đối chứng p95 | Stage175 kiểm lại p95 | Số dòng | Hash đối chiếu |
|---|---:|---:|---:|---|
| report DAILY_SALES | 498.31 | 536.51 | 3452 | e15518d98b9d1ba613f7e362fda1db0b1e44a11e92612667ece6524239d1373b |
| report SALES_TIME | 399.03 | 373.81 | 3452 | 529e78a608ee33e8c211e6ffe6e69c07761c23daa7893f395e2b8c881b811a40 |
| report SALES_GROSS_PROFIT | 363.21 | 374.65 | 3452 | f15c72300301e2a42c8f231e09b81f4ae32d4fe331928125fb7da1d385f070b1 |
| report CUSTOMER_DEBT | — | 365.97 | 3373 | 45cac00ee7f050a845d0582401dff0bc368ad0dfb715de42931fee5ee7663148 |
| report SUPPLIER_GOODS purchase month | — | 254.04 | 10000 | b7bba7b5c4f4645c2d1a3b96693244eb26bdb3495a037cadbe6063cab25c0c8d |

Lần kiểm tra riêng sau giữ fast-path tổng tiền nguyên: Cuối ngày Bán hàng p95 547,31ms, p50 441,91ms, max 611ms, SHA/count vẫn như trước. Main đối chứng p95 498,31ms/p50 446,5ms; main ban đầu 811,3ms. Cuối ngày Bán hàng **chưa xác nhận ổn định dưới 500ms** ở các lần đo này, dù p50 tương đương và reader nghiệp vụ không đổi. Không nới chuẩn hoặc tự ghi Đạt chung. Bán hàng Thời gian 373,81ms/399,03ms main; Lợi nhuận gộp 374,65ms/363,21ms main; công nợ khách 365,97ms; Hàng nhập NCC có 10.000 dòng 254,04ms. Các mode mới 6/6 giữ mốc tham khảo. Giới hạn báo cáo Cuối ngày Hàng hóa vẫn 7 ngày trong fixture lớn (1.000 SKU cap), không đổi hợp đồng 31 ngày cho các report hỗ trợ.

Lệnh: `node --import tsx ../../tests/performance/stage164.mts --group=reports` trên main, `--group=stage175 --compare=before.json` trên nhánh 175, rồi cùng group `--compare=after.json`; các đối chứng dùng `--case=...` và `--compare=...` tương ứng. Mỗi run exit0, 30 mẫu và không dùng profile/EXPLAIN làm p95. Không chạy tải song song với integration/Chromium do RAM máy có lúc dưới 1GB. Chưa có số đo staging hoặc khách thật.
