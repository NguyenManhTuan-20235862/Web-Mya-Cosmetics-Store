export const payrollOptions = [
  { key: 'bonus', name: 'Thưởng', hint: 'Theo mốc doanh thu', addLabel: 'Thêm thưởng' },
  { key: 'commission', name: 'Hoa hồng', hint: 'Theo sản phẩm hoặc dịch vụ', addLabel: 'Thêm hoa hồng' },
  { key: 'allowance', name: 'Phụ cấp', hint: 'Ăn trưa, đi lại hoặc điện thoại', addLabel: 'Thêm phụ cấp' },
  { key: 'deduction', name: 'Giảm trừ', hint: 'Đi muộn, về sớm hoặc vi phạm nội quy', addLabel: 'Thêm giảm trừ' },
] as const;

export type PayrollKind = typeof payrollOptions[number]['key'];

const payrollRowFields = {
  bonus: ['threshold', 'rate'],
  commission: ['threshold', 'table'],
  allowance: ['name', 'basis', 'amount'],
  deduction: ['name', 'reason', 'basis', 'amount'],
} as const satisfies Record<PayrollKind, readonly string[]>;

export function payrollInputName(kind: PayrollKind, id: string | number, field: string) {
  return ['payroll', kind, id, field].join('.');
}

function collectPayrollRows<Kind extends PayrollKind>(data: FormData, kind: Kind) {
  const name = 'payroll.' + kind;
  const rows = data.getAll(name + '.rows').map(id => Object.fromEntries(
    payrollRowFields[kind].map(field => [field, String(data.get(payrollInputName(kind, String(id), field)) ?? '')]),
  ) as Record<typeof payrollRowFields[Kind][number], string>);
  return { enabled: data.has(name), rows };
}

function collectPayroll(data: FormData) {
  return {
    bonus: {
      ...collectPayrollRows(data, 'bonus'),
      type: String(data.get('payroll.bonus.type') ?? ''),
      mode: String(data.get('payroll.bonus.mode') ?? ''),
    },
    commission: collectPayrollRows(data, 'commission'),
    allowance: collectPayrollRows(data, 'allowance'),
    deduction: collectPayrollRows(data, 'deduction'),
  };
}

const employeeTextFields = [
  'code', 'name', 'phone', 'department', 'position', 'startDate', 'login', 'note',
  'bankAccount', 'bank', 'accountHolder', 'identityNumber', 'birthDate', 'gender', 'address', 'city', 'ward',
  'email', 'facebook', 'salaryType', 'salaryTemplate',
] as const;

export type EmployeeFields = Record<typeof employeeTextFields[number], string> & {
  photo: File | null;
  payroll: ReturnType<typeof collectPayroll>;
};
export type EmployeeRecord = EmployeeFields & { status: 'active' | 'inactive'; timekeepingCode: string; outstanding: number };
export type EmployeeLookup = 'department' | 'position';

export const initialLookups: Record<EmployeeLookup, string[]> = {
  department: ['Kho vận', 'Bán hàng', 'Kế toán'],
  position: ['Nhân viên kho', 'Nhân viên bán hàng', 'Kế toán'],
};

export const employeeLookupLabels = { department: 'Phòng ban', position: 'Chức danh' } as const;

export function collectEmployee(form: HTMLFormElement, photo: File | null): EmployeeFields {
  const data = new FormData(form);
  const fields = Object.fromEntries(employeeTextFields.map(key => [key, String(data.get(key) ?? '').trim()])) as Record<
    typeof employeeTextFields[number], string
  >;
  return { ...fields, photo, payroll: collectPayroll(data) };
}

type SampleEmployee = Pick<EmployeeRecord, 'name' | 'department' | 'position' | 'outstanding' | 'note' | 'status'>;

const sampleProfiles: SampleEmployee[] = [
  { name: 'Nguyễn Minh Anh', department: 'Kho vận', position: 'Nhân viên kho', outstanding: 0, note: 'Phụ trách nhập hàng', status: 'active' },
  { name: 'Trần Hoàng Nam', department: 'Kho vận', position: 'Nhân viên kho', outstanding: 350_000, note: 'Soạn hàng và kiểm tồn', status: 'active' },
  { name: 'Lê Thu Hà', department: 'Bán hàng', position: 'Nhân viên bán hàng', outstanding: 0, note: 'Tư vấn tại cửa hàng', status: 'active' },
  { name: 'Phạm Gia Hân', department: 'Bán hàng', position: 'Nhân viên bán hàng', outstanding: 500_000, note: 'Theo dõi đơn online', status: 'active' },
  { name: 'Võ Bảo Linh', department: 'Kế toán', position: 'Kế toán', outstanding: 0, note: 'Đối soát hóa đơn', status: 'active' },
  { name: 'Đỗ Quỳnh Mai', department: 'Bán hàng', position: 'Nhân viên bán hàng', outstanding: 0, note: '', status: 'active' },
  { name: 'Bùi Thanh Tùng', department: 'Kho vận', position: 'Nhân viên kho', outstanding: 0, note: 'Đã bàn giao kho', status: 'inactive' },
  { name: 'Đặng Thảo Vy', department: 'Bán hàng', position: 'Nhân viên bán hàng', outstanding: 0, note: 'Đã bàn giao ca', status: 'inactive' },
];

export const sampleEmployees: EmployeeRecord[] = sampleProfiles.map((profile, index) => {
  const suffix = String(index + 1).padStart(3, '0');
  return {
    startDate: '', login: '', bankAccount: '', bank: '', accountHolder: '', birthDate: '', gender: '',
    address: '', city: '', ward: '', email: '', facebook: '', salaryType: '', salaryTemplate: '',
    photo: null, payroll: collectPayroll(new FormData()),
    ...profile, code: 'NV000' + suffix, timekeepingCode: 'CC' + suffix,
    phone: '000 000 ' + String(101 + index).padStart(4, '0'),
    identityNumber: index % 3 === 0 ? '' : 'MẪU-' + suffix,
  };
});

export function employeeSearchKey(value: string) {
  return value.trim().toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/đ/g, 'd');
}

