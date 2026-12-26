/** Tên thường gọi của các mã trong danh mục VietQR của máy chủ; mã lạ vẫn hiện nguyên mã. */
const names: Readonly<Record<string, string>> = {
  ACB: 'Á Châu', AGRIBANK: 'Nông nghiệp và Phát triển Nông thôn', BIDV: 'Đầu tư và Phát triển Việt Nam',
  MB: 'MB Bank (Quân đội)', SACOMBANK: 'Sài Gòn Thương Tín', TECHCOMBANK: 'Kỹ thương', TPBANK: 'Tiên Phong',
  VCB: 'Vietcombank (Ngoại thương)', VIETINBANK: 'Công thương', VPBANK: 'Việt Nam Thịnh Vượng',
};
const fold = (text: string) => text.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');

export const bankLabel = (code: string) => Object.hasOwn(names, code) ? `${code} – ${names[code]}` : code;
export const bankMatches = (code: string, search: string) => fold(bankLabel(code)).includes(fold(search));
