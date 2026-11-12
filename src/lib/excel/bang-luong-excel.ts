import ExcelJS from 'exceljs';
import Decimal from 'decimal.js';
import {
  RawEmployeeRow,
  ValidationError,
  CalculatedEmployeePayroll,
  PayrollBatchSummary,
} from '@/types/bang-luong-hang-loat';
import { Region } from '@/types/tien-luong';

/**
 * Dữ liệu mẫu thực tế cho file Excel mẫu
 */
export const SAMPLE_EMPLOYEES_DATA: Omit<RawEmployeeRow, 'rowNumber'>[] = [
  {
    employeeCode: 'NV001',
    fullName: 'Nguyễn Thành Trung',
    department: 'Ban Giám Đốc',
    position: 'Tổng Giám Đốc',
    contractType: 'OFFICIAL',
    region: 'I',
    baseSalary: 45000000,
    taxableAllowances: 10000000,
    nonTaxableAllowances: 1500000,
    bonusAmount: 10000000,
    otNormalHours: 0,
    otWeekendHours: 0,
    otHolidayHours: 0,
    dependents: 2,
    advanceAmount: 0,
    bankAccountNumber: '0011001234567',
    bankName: 'Vietcombank',
    note: 'Tổng Giám đốc - HĐLĐ không thời hạn',
  },
  {
    employeeCode: 'NV002',
    fullName: 'Kế Toán 1',
    department: 'Phòng Kế Toán',
    position: 'Kế toán trưởng',
    contractType: 'OFFICIAL',
    region: 'I',
    baseSalary: 28000000,
    taxableAllowances: 3000000,
    nonTaxableAllowances: 1000000,
    bonusAmount: 3000000,
    otNormalHours: 12,
    otWeekendHours: 0,
    otHolidayHours: 0,
    dependents: 1,
    advanceAmount: 5000000,
    bankAccountNumber: '12010001234567',
    bankName: 'BIDV',
    note: 'Kế toán trưởng (tạm ứng giữa kỳ)',
  },
  {
    employeeCode: 'NV003',
    fullName: 'NV kĩ thuật 1',
    department: 'Phòng Kỹ Thuật (IT)',
    position: 'Dev Lead',
    contractType: 'OFFICIAL',
    region: 'I',
    baseSalary: 32000000,
    taxableAllowances: 4000000,
    nonTaxableAllowances: 1200000,
    bonusAmount: 5000000,
    otNormalHours: 20,
    otWeekendHours: 8,
    otHolidayHours: 0,
    dependents: 0,
    advanceAmount: 0,
    bankAccountNumber: '19020001234567',
    bankName: 'Techcombank',
    note: 'Dev Lead - On-call cuối tuần & Thưởng dự án',
  },
  {
    employeeCode: 'NV004',
    fullName: 'Trần Minh Đức',
    department: 'Phòng Kinh Doanh',
    position: 'Chuyên viên Sale (Thử việc)',
    contractType: 'PROBATION',
    region: 'I',
    baseSalary: 12000000,
    taxableAllowances: 1000000,
    nonTaxableAllowances: 730000,
    bonusAmount: 2000000,
    standardWorkDays: 26,
    actualWorkDays: 26,
    paidLeaveDays: 0,
    otNormalHours: 0,
    otWeekendHours: 0,
    otHolidayHours: 0,
    dependents: 0,
    advanceAmount: 0,
    bankAccountNumber: '06801001234567',
    bankName: 'MB Bank',
    note: 'Thử việc - Khấu trừ 10% TNCN tại nguồn (Đ.25 TT 111), miễn trích BHXH',
  },
  {
    employeeCode: 'NV005',
    fullName: 'Vũ Thị Hoa',
    department: 'Xưởng May 1',
    position: 'Công nhân may chuyền',
    contractType: 'OFFICIAL',
    region: 'II',
    baseSalary: 8500000,
    taxableAllowances: 1000000,
    nonTaxableAllowances: 730000,
    standardWorkDays: 26,
    actualWorkDays: 10,
    paidLeaveDays: 1,
    otNormalHours: 0,
    otWeekendHours: 0,
    otHolidayHours: 0,
    dependents: 1,
    advanceAmount: 1500000,
    bankAccountNumber: '15002001234567',
    bankName: 'Agribank',
    note: 'Nghỉ việc riêng không lương 15 ngày - Miễn đóng BHXH (Khoản 3 Đ.85 Luật BHXH)',
  },
  {
    employeeCode: 'NV006',
    fullName: 'Đỗ Quang Huy',
    department: 'Phòng Kinh Doanh',
    position: 'Nhân viên kinh doanh',
    contractType: 'OFFICIAL',
    region: 'I',
    baseSalary: 15000000,
    taxableAllowances: 2000000,
    nonTaxableAllowances: 1000000,
    bonusAmount: 0,
    otNormalHours: 5,
    otWeekendHours: 0,
    otHolidayHours: 0,
    dependents: 1,
    advanceAmount: 22000000,
    bankAccountNumber: '1010001234567',
    bankName: 'VietinBank',
    note: 'Tạm ứng đột xuất 22tr vượt lương Net - Nợ lương kỳ sau (Clawback)',
  },
  {
    employeeCode: 'NV007',
    fullName: 'Hoàng Mai Linh',
    department: 'Nhân Sự (HR)',
    position: 'C&B Specialist',
    contractType: 'OFFICIAL',
    region: 'I',
    baseSalary: 16000000,
    taxableAllowances: 1500000,
    nonTaxableAllowances: 900000,
    otNormalHours: 8,
    otWeekendHours: 0,
    otHolidayHours: 0,
    dependents: 0,
    advanceAmount: 2000000,
    bankAccountNumber: '03301001234567',
    bankName: 'TPBank',
    note: 'C&B Specialist - Quản trị tiền lương & phúc lợi',
  },
  {
    employeeCode: 'NV008',
    fullName: 'Ngô Thanh Tùng',
    department: 'Kho Vận (Logistics)',
    position: 'Thủ kho chi nhánh',
    contractType: 'OFFICIAL',
    region: 'III',
    baseSalary: 9000000,
    taxableAllowances: 1200000,
    nonTaxableAllowances: 730000,
    otNormalHours: 25,
    otWeekendHours: 8,
    otHolidayHours: 0,
    dependents: 2,
    advanceAmount: 0,
    bankAccountNumber: '15801001234567',
    bankName: 'VPBank',
    note: 'Thủ kho chi nhánh Vùng 3',
  },
];

/**
 * 1. Tạo và tải về File Excel Mẫu Chuẩn (.xlsx)
 */
export async function downloadPayrollTemplate(): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'VietTaxHelper';
  workbook.created = new Date();

  // Sheet 1: Danh sách nhân viên
  const sheet = workbook.addWorksheet('Bang_Luong_Mau', {
    views: [{ state: 'frozen', ySplit: 2 }],
  });

  // Dòng 1: Header Nhóm Lớn
  sheet.addRow([
    'THÔNG TIN NHÂN SỰ',
    '',
    '',
    '',
    '',
    'MỨC LƯƠNG & PHỤ CẤP',
    '',
    '',
    'GIỜ LÀM THÊM (OT)',
    '',
    '',
    'GIẢM TRỪ & TẠM ỨNG',
    '',
    'GHI CHÚ',
  ]);

  sheet.mergeCells('A1:E1');
  sheet.mergeCells('F1:H1');
  sheet.mergeCells('I1:K1');
  sheet.mergeCells('L1:M1');

  // Dòng 2: Header Từng Cột Chi Tiết
  sheet.addRow([
    'STT',
    'Mã Nhân Viên (*)',
    'Họ và Tên (*)',
    'Phòng Ban / Tổ Đội',
    'Vùng Lương (I, II, III, IV)',
    'Lương Cơ Bản / Đóng BH (*)',
    'Phụ Cấp Chịu Thuế',
    'Phụ Cấp Miễn Thuế',
    'OT Thường (Giờ)',
    'OT Cuối Tuần (Giờ)',
    'OT Lễ/Tết (Giờ)',
    'Số Người Phụ Thuộc',
    'Tạm Ứng Trong Kỳ (VND)',
    'Ghi Chú Công Việc',
  ]);

  // Cấu hình độ rộng các cột
  sheet.columns = [
    { key: 'stt', width: 6 },
    { key: 'empCode', width: 16 },
    { key: 'fullName', width: 24 },
    { key: 'dept', width: 22 },
    { key: 'region', width: 14 },
    { key: 'baseSalary', width: 24 },
    { key: 'taxableAllowances', width: 20 },
    { key: 'nonTaxableAllowances', width: 20 },
    { key: 'otNormal', width: 16 },
    { key: 'otWeekend', width: 18 },
    { key: 'otHoliday', width: 16 },
    { key: 'dependents', width: 18 },
    { key: 'advance', width: 22 },
    { key: 'note', width: 28 },
  ];

  // Tô màu và format Dòng 1 (Header Nhóm)
  const groupRow = sheet.getRow(1);
  groupRow.height = 26;
  groupRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11, name: 'Segoe UI' };
  groupRow.alignment = { vertical: 'middle', horizontal: 'center' };

  const groupColors: { [key: string]: string } = {
    A1: 'FF1E3A8A', // Xanh navy
    F1: 'FF065F46', // Xanh lục
    I1: 'FF92400E', // Nâu vàng
    L1: 'FF6B21A8', // Tím
    N1: 'FF374151', // Xám đậm
  };

  for (const [cellKey, color] of Object.entries(groupColors)) {
    const cell = sheet.getCell(cellKey);
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: color },
    };
  }

  // Tô màu và format Dòng 2 (Header Chi Tiết)
  const headerRow = sheet.getRow(2);
  headerRow.height = 28;
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10, name: 'Segoe UI' };
  headerRow.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };

  headerRow.eachCell((cell, colNumber) => {
    let bgColor = 'FF2563EB'; // Mặc định xanh dương
    if (colNumber >= 6 && colNumber <= 8) bgColor = 'FF059669'; // Xanh lá
    else if (colNumber >= 9 && colNumber <= 11) bgColor = 'FFD97706'; // Cam
    else if (colNumber >= 12 && colNumber <= 13) bgColor = 'FF7C3AED'; // Tím
    else if (colNumber === 14) bgColor = 'FF4B5563'; // Xám

    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: bgColor },
    };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      bottom: { style: 'medium', color: { argb: 'FF111827' } },
      right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
    };
  });

  // Điền dữ liệu mẫu
  SAMPLE_EMPLOYEES_DATA.forEach((emp, idx) => {
    const row = sheet.addRow([
      idx + 1,
      emp.employeeCode,
      emp.fullName,
      emp.department,
      emp.region,
      emp.baseSalary,
      emp.taxableAllowances,
      emp.nonTaxableAllowances,
      emp.otNormalHours,
      emp.otWeekendHours,
      emp.otHolidayHours,
      emp.dependents,
      emp.advanceAmount,
      emp.note,
    ]);

    row.height = 22;
    row.font = { name: 'Segoe UI', size: 10 };
    row.alignment = { vertical: 'middle' };

    // Format số tiền & căn lề
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(5).alignment = { horizontal: 'center' };
    row.getCell(6).numFmt = '#,##0';
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).numFmt = '#,##0';
    row.getCell(9).alignment = { horizontal: 'right' };
    row.getCell(10).alignment = { horizontal: 'right' };
    row.getCell(11).alignment = { horizontal: 'right' };
    row.getCell(12).alignment = { horizontal: 'center' };
    row.getCell(13).numFmt = '#,##0';

    // Viền mỏng
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      };
    });
  });

  // Sheet 2: Hướng dẫn điền thông tin
  const guideSheet = workbook.addWorksheet('Huong_Dan_Su_Dung');
  guideSheet.columns = [
    { header: 'Cột', key: 'col', width: 22 },
    { header: 'Bắt buộc', key: 'req', width: 14 },
    { header: 'Quy cách & Quy định pháp lý', key: 'desc', width: 60 },
  ];

  const guideData = [
    { col: 'Mã Nhân Viên', req: 'Có', desc: 'Mã định danh duy nhất (VD: NV001, EMP-2026-01)' },
    { col: 'Họ và Tên', req: 'Có', desc: 'Họ tên đầy đủ của người lao động' },
    { col: 'Vùng Lương', req: 'Có', desc: 'Nhập I, II, III hoặc IV (Dùng tính trần BHTN theo Nghị định)' },
    { col: 'Lương Cơ Bản', req: 'Có', desc: 'Mức lương thỏa thuận làm căn cứ đóng BHXH/BHYT/BHTN' },
    { col: 'Phụ Cấp Chịu Thuế', req: 'Không', desc: 'Phụ cấp chức vụ, trách nhiệm, thâm niên... (Tính vào thu nhập chịu thuế)' },
    { col: 'Phụ Cấp Miễn Thuế', req: 'Không', desc: 'Tiền ăn trưa (tối đa 730k/tháng), điện thoại, trang phục, xăng xe theo quy chế' },
    { col: 'Giờ OT Thường', req: 'Không', desc: 'Làm thêm ngày thường (150% lương) -> 50% chênh lệch được MIỄN THUẾ' },
    { col: 'Giờ OT Cuối Tuần', req: 'Không', desc: 'Làm thêm ngày nghỉ hàng tuần (200% lương) -> 100% chênh lệch được MIỄN THUẾ' },
    { col: 'Giờ OT Lễ/Tết', req: 'Không', desc: 'Làm thêm ngày lễ, tết (300% lương) -> 200% chênh lệch được MIỄN THUẾ' },
    { col: 'Số Người Phụ Thuộc', req: 'Không', desc: 'Số NPT đã đăng ký có MST hợp lệ (Mỗi người được giảm trừ 4.400.000 đ/tháng)' },
    { col: 'Tạm Ứng Trong Kỳ', req: 'Không', desc: 'Số tiền người lao động đã tạm ứng trước trong tháng (Sẽ khấu trừ vào Thực Lĩnh)' },
  ];

  const guideHeader = guideSheet.getRow(1);
  guideHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  guideHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };

  guideData.forEach((item) => guideSheet.addRow(item));

  // Tải file về máy người dùng
  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, 'VietTaxHelper_Mau_Bang_Luong_Chuan.xlsx');
}

/**
 * 2. Đọc và parse dữ liệu từ file Excel tải lên
 */
export async function parsePayrollExcel(file: File): Promise<RawEmployeeRow[]> {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw new Error('File Excel không có sheet nào hợp lệ.');
  }

  const rows: RawEmployeeRow[] = [];
  let startRowIndex = 3; // Mặc định dòng dữ liệu bắt đầu từ dòng 3 (sau 2 dòng header)

  // Tự động tìm dòng bắt đầu nếu người dùng dùng file có 1 dòng header
  const row1Values = worksheet.getRow(1).values as unknown[];
  const row2Values = worksheet.getRow(2).values as unknown[];

  const isRow1Header = row1Values && row1Values.some((v) => typeof v === 'string' && /mã|tên|stt|họ/i.test(v));
  const isRow2Header = row2Values && row2Values.some((v) => typeof v === 'string' && /mã|tên|lương|phụ/i.test(v));

  if (isRow1Header && !isRow2Header) {
    startRowIndex = 2;
  }

  worksheet.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber < startRowIndex) return;

    // Lấy giá trị từng ô
    const getVal = (col: number) => {
      const cell = row.getCell(col);
      if (!cell || cell.value === null || cell.value === undefined) return '';
      if (typeof cell.value === 'object' && 'result' in cell.value) {
        return (cell.value as { result?: unknown }).result ?? '';
      }
      return cell.value;
    };

    const getNum = (col: number): number => {
      const val = getVal(col);
      if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
      if (typeof val === 'string') {
        const trimmed = val.trim().replace(/\s+/g, '');
        if (!trimmed) return 0;
        // Xử lý định dạng số Việt Nam có dấu chấm/phẩy phân cách hàng nghìn (vd "15.000.000" hoặc "15,000,000")
        let normalized = trimmed.replace(/[^\d.,-]/g, '');
        if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(normalized)) {
          normalized = normalized.replace(/\./g, '').replace(',', '.');
        } else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(normalized)) {
          normalized = normalized.replace(/,/g, '');
        } else if (normalized.includes(',') && !normalized.includes('.')) {
          normalized = normalized.replace(',', '.');
        }
        const parsed = parseFloat(normalized);
        return Number.isFinite(parsed) ? parsed : 0;
      }
      return 0;
    };

    const empCode = String(getVal(2) || '').trim();
    const fullName = String(getVal(3) || '').trim();

    // Bỏ qua dòng trống hoàn toàn
    if (!empCode && !fullName && getNum(6) === 0) return;

    let regionRaw = String(getVal(5) || '').toUpperCase().trim();
    if (regionRaw === '1') regionRaw = 'I';
    if (regionRaw === '2') regionRaw = 'II';
    if (regionRaw === '3') regionRaw = 'III';
    if (regionRaw === '4') regionRaw = 'IV';

    const validRegion: Region = ['I', 'II', 'III', 'IV'].includes(regionRaw)
      ? (regionRaw as Region)
      : 'I';

    rows.push({
      rowNumber,
      employeeCode: empCode || `NV${String(rowNumber).padStart(3, '0')}`,
      fullName: fullName || `Nhân viên dòng ${rowNumber}`,
      department: String(getVal(4) || 'Chung').trim(),
      region: validRegion,
      baseSalary: Math.max(0, getNum(6)),
      taxableAllowances: Math.max(0, getNum(7)),
      nonTaxableAllowances: Math.max(0, getNum(8)),
      otNormalHours: Math.max(0, getNum(9)),
      otWeekendHours: Math.max(0, getNum(10)),
      otHolidayHours: Math.max(0, getNum(11)),
      dependents: Math.max(0, Math.floor(getNum(12))),
      advanceAmount: Math.max(0, getNum(13)),
      note: String(getVal(14) || '').trim(),
    });
  });

  return rows;
}

/**
 * 3. Kiểm tra tính hợp lệ của dữ liệu (Data Validation)
 */
export function validatePayrollData(rows: RawEmployeeRow[]): ValidationError[] {
  const errors: ValidationError[] = [];
  const seenCodes = new Set<string>();

  rows.forEach((row) => {
    const codeUpper = (row.employeeCode || '').trim().toUpperCase();
    if (codeUpper && seenCodes.has(codeUpper)) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Mã Nhân Viên',
        message: `Mã nhân viên "${row.employeeCode}" bị trùng lặp trong bảng tính`,
        severity: 'error',
      });
    }
    if (codeUpper) seenCodes.add(codeUpper);

    // Lỗi: Tên nhân viên trống
    if (!row.fullName || row.fullName.startsWith('Nhân viên dòng')) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Họ và Tên',
        message: 'Họ và tên nhân viên chưa được nhập',
        severity: 'error',
      });
    }

    // Lỗi: Lương cơ bản <= 0 hoặc số âm ở phụ cấp/OT/tạm ứng
    if (row.baseSalary <= 0) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Lương Cơ Bản',
        message: 'Lương cơ bản phải lớn hơn 0',
        severity: 'error',
      });
    }
    if (row.taxableAllowances < 0 || row.nonTaxableAllowances < 0 || row.advanceAmount < 0) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Phụ cấp / Tạm ứng',
        message: 'Không được nhập giá trị âm cho phụ cấp hoặc tạm ứng',
        severity: 'error',
      });
    }
    if (row.otNormalHours < 0 || row.otWeekendHours < 0 || row.otHolidayHours < 0) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Giờ Tăng Ca (OT)',
        message: 'Số giờ tăng ca không được âm',
        severity: 'error',
      });
    }

    // Cảnh báo: Tạm ứng vượt quá lương cơ bản
    if (row.advanceAmount > row.baseSalary) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Tạm Ứng',
        message: 'Tạm ứng lớn hơn lương cơ bản (Nguy cơ âm lương thực lĩnh)',
        severity: 'warning',
      });
    }

    // Cảnh báo: Giờ OT quá cao (> 40h/tháng theo luật lao động)
    const totalOT = new Decimal(row.otNormalHours).plus(row.otWeekendHours).plus(row.otHolidayHours).toNumber();
    if (totalOT > 40) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Giờ Tăng Ca (OT)',
        message: `Tổng OT ${totalOT}h vượt khung tối đa 40h/tháng theo Bộ Luật Lao Động`,
        severity: 'warning',
      });
    }

    // Cảnh báo: Người phụ thuộc > 5 người
    if (row.dependents > 5) {
      errors.push({
        rowNumber: row.rowNumber,
        field: 'Người Phụ Thuộc',
        message: `Đăng ký ${row.dependents} người phụ thuộc (Cần lưu giữ hồ sơ chứng minh)`,
        severity: 'warning',
      });
    }
  });

  return errors;
}

/**
 * 4. Xuất Báo Cáo Bảng Lương Chi Tiết Định Dạng Đẹp (.xlsx)
 */
export async function exportPayrollExcel(
  records: CalculatedEmployeePayroll[],
  summary: PayrollBatchSummary,
  companyName: string = 'CÔNG TY TNHH VIETTAXHELPER'
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'VietTaxHelper Batch Engine';
  workbook.created = new Date();

  // === SHEET 1: BẢNG LƯƠNG CHI TIẾT ===
  const sheet = workbook.addWorksheet('Bang_Thanh_Toan_Luong', {
    views: [{ state: 'frozen', ySplit: 4 }],
  });

  // Dòng 1: Tiêu đề công ty
  sheet.addRow([companyName.toUpperCase()]);
  sheet.mergeCells('A1:AA1');
  const titleRow = sheet.getRow(1);
  titleRow.height = 24;
  titleRow.font = { bold: true, size: 12, color: { argb: 'FF1F2937' }, name: 'Segoe UI' };

  // Dòng 2: Tên bảng thanh toán
  sheet.addRow([
    `BẢNG THANH TOÁN TIỀN LƯƠNG & NGHĨA VỤ THUẾ TNCN (KỲ: ${summary.period === 'H1_2026' ? '6 THÁNG ĐẦU NĂM 2026' : '6 THÁNG CUỐI NĂM 2026'})`,
  ]);
  sheet.mergeCells('A2:AA2');
  const subtitleRow = sheet.getRow(2);
  subtitleRow.height = 28;
  subtitleRow.font = { bold: true, size: 14, color: { argb: 'FF047857' }, name: 'Segoe UI' };
  subtitleRow.alignment = { horizontal: 'center', vertical: 'middle' };

  // Dòng 3: Header Phân Nhóm Cột Lớn (Gross - Net Đầy Đủ)
  sheet.addRow([
    'I. THÔNG TIN NHÂN SỰ',
    '',
    '',
    '',
    '',
    'II. CƠ CẤU THU NHẬP (GROSS)',
    '',
    '',
    '',
    '',
    '',
    '',
    'III. BẢO HIỂM NLĐ ĐÓNG (10.5%)',
    '',
    '',
    '',
    'IV. GIẢM TRỪ & THUẾ TNCN',
    '',
    '',
    '',
    'V. LƯƠNG NET & KHẤU TRỪ',
    '',
    '',
    'VI. THỰC LĨNH CHUYỂN KHOẢN',
    '',
    'VII. CHI PHÍ DOANH NGHIỆP',
    '',
  ]);

  sheet.mergeCells('A3:E3'); // Nhân sự (5 cột)
  sheet.mergeCells('F3:L3'); // Thu nhập Gross (7 cột)
  sheet.mergeCells('M3:P3'); // BH NLĐ (4 cột)
  sheet.mergeCells('Q3:T3'); // Thuế TNCN (4 cột)
  sheet.mergeCells('U3:W3'); // Lương Net & Khấu trừ (3 cột)
  sheet.mergeCells('X3:Y3'); // Thực lĩnh (2 cột)
  sheet.mergeCells('Z3:AA3'); // Chi phí DN (2 cột)

  const groupHeader = sheet.getRow(3);
  groupHeader.height = 26;
  groupHeader.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10, name: 'Segoe UI' };
  groupHeader.alignment = { horizontal: 'center', vertical: 'middle' };

  const groupTheme: { [cell: string]: string } = {
    A3: 'FF1E40AF', // Xanh đậm - Nhân sự
    F3: 'FF065F46', // Xanh lục - Gross
    M3: 'FF92400E', // Nâu cam - BH NLĐ
    Q3: 'FF6B21A8', // Tím - Thuế TNCN
    U3: 'FF1E3A8A', // Xanh navy - Lương Net
    X3: 'FF047857', // Emerald - Thực lĩnh
    Z3: 'FF374151', // Xám - Chi phí DN
  };

  for (const [cellKey, color] of Object.entries(groupTheme)) {
    sheet.getCell(cellKey).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: color },
    };
  }

  // Dòng 4: Tiêu đề từng cột cụ thể chuẩn Gross - Net
  sheet.addRow([
    'STT',
    'Mã NV',
    'Họ và Tên',
    'Bộ Phận',
    'Vùng',
    'Lương Cơ Bản',
    'Phụ Cấp Chịu Thuế',
    'Phụ Cấp Miễn Thuế',
    'Tổng Tiền OT',
    'OT Miễn Thuế',
    'Thưởng / KPI',
    'TỔNG LƯƠNG GROSS',
    'BHXH (8%)',
    'BHYT (1.5%)',
    'BHTN (1%)',
    'Tổng BH NLĐ (10.5%)',
    'Giảm Trừ Bản Thân',
    'Giảm Trừ NPT',
    'Thu Nhập Tính Thuế',
    'THUẾ TNCN PHẢI NỘP',
    'LƯƠNG NET (Gross - BH - Thuế)',
    'Đã Tạm Ứng (EWA)',
    'Khấu Trừ Khác',
    'THỰC LĨNH CHUYỂN KHOẢN',
    'Chữ Ký Người Nhận',
    'Bảo Hiểm DN Đóng (21.5%)',
    'TỔNG CHI PHÍ DOANH NGHIỆP',
  ]);

  const colHeader = sheet.getRow(4);
  colHeader.height = 32;
  colHeader.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9, name: 'Segoe UI' };
  colHeader.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };

  colHeader.eachCell((cell, colNum) => {
    let color = 'FF2563EB';
    if (colNum >= 6 && colNum <= 12) color = 'FF059669'; // Gross
    else if (colNum >= 13 && colNum <= 16) color = 'FFD97706'; // BH NLĐ
    else if (colNum >= 17 && colNum <= 20) color = 'FF7C3AED'; // Thuế
    else if (colNum === 21) color = 'FF1D4ED8'; // Lương Net
    else if (colNum >= 22 && colNum <= 23) color = 'FFDC2626'; // Tạm ứng & Khấu trừ khác
    else if (colNum >= 24 && colNum <= 25) color = 'FF047857'; // Thực lĩnh
    else color = 'FF4B5563'; // Chi phí DN

    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: color } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      bottom: { style: 'medium', color: { argb: 'FF111827' } },
      right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
    };
  });

  // Chiều rộng cột (27 cột đầy đủ Gross - Net + Thưởng + Khấu trừ)
  sheet.columns = [
    { width: 6 }, // 1. STT
    { width: 12 }, // 2. Mã NV
    { width: 22 }, // 3. Họ tên
    { width: 18 }, // 4. Bộ phận
    { width: 8 }, // 5. Vùng
    { width: 16 }, // 6. Lương CB
    { width: 16 }, // 7. PC chịu thuế
    { width: 16 }, // 8. PC miễn thuế
    { width: 16 }, // 9. Tổng OT
    { width: 15 }, // 10. OT miễn thuế
    { width: 16 }, // 11. Thưởng / KPI
    { width: 20 }, // 12. TỔNG GROSS
    { width: 14 }, // 13. BHXH (8%)
    { width: 14 }, // 14. BHYT (1.5%)
    { width: 14 }, // 15. BHTN (1%)
    { width: 16 }, // 16. Tổng BH NLĐ
    { width: 16 }, // 17. GT bản thân
    { width: 16 }, // 18. GT NPT
    { width: 18 }, // 19. TNTT
    { width: 18 }, // 20. THUẾ TNCN
    { width: 22 }, // 21. LƯƠNG NET
    { width: 16 }, // 22. Tạm ứng
    { width: 16 }, // 23. Khấu trừ khác
    { width: 24 }, // 24. THỰC LĨNH CHUYỂN KHOẢN
    { width: 18 }, // 25. Chữ ký
    { width: 18 }, // 26. BH DN (21.5%)
    { width: 22 }, // 27. TỔNG CHI PHÍ DN
  ];

  // Thêm từng dòng dữ liệu
  records.forEach((emp, index) => {
    const isNegativeTakeHome = emp.finalTakeHome < 0;
    const baseToExport = emp.actualBaseSalary !== undefined ? emp.actualBaseSalary : emp.baseSalary;

    const row = sheet.addRow([
      index + 1,
      emp.employeeCode,
      emp.fullName,
      emp.department,
      emp.region,
      baseToExport,
      emp.taxableAllowances,
      emp.nonTaxableAllowances,
      emp.totalOTAmount,
      emp.otExemptAmount,
      emp.bonusAmount || 0,
      emp.grossSalary,
      emp.bhxhEmployee,
      emp.bhytEmployee,
      emp.bhtnEmployee,
      emp.totalInsuranceEmployee,
      emp.personalDeduction,
      emp.dependentDeduction,
      emp.assessableIncome,
      emp.pitAmount,
      emp.netSalary,
      emp.advanceAmount,
      emp.otherDeductions || 0,
      emp.finalTakeHome,
      '', // Chữ ký
      emp.totalInsuranceEmployer,
      emp.totalEmployerCost,
    ]);

    row.height = 22;
    row.font = { name: 'Segoe UI', size: 9.5 };
    row.alignment = { vertical: 'middle' };

    // Format căn lề
    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(5).alignment = { horizontal: 'center' };

    // Format số tiền có phân cách hàng nghìn cho các cột tiền (6 đến 24, 26, 27)
    for (let c = 6; c <= 24; c++) {
      row.getCell(c).numFmt = '#,##0';
    }
    row.getCell(26).numFmt = '#,##0';
    row.getCell(27).numFmt = '#,##0';

    // Highlight cột Quan trọng:
    row.getCell(12).font = { bold: true, name: 'Segoe UI', size: 9.5 }; // Tổng Gross
    row.getCell(20).font = { bold: true, color: { argb: 'FF6B21A8' }, name: 'Segoe UI', size: 9.5 }; // Thuế TNCN
    row.getCell(21).font = { bold: true, color: { argb: 'FF1E40AF' }, name: 'Segoe UI', size: 9.5 }; // Lương Net
    row.getCell(21).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF6FF' } };

    // Cột 24: Thực Lĩnh Chuyển Khoản (Đỏ nếu âm / Nợ lương, Xanh lục nếu dương)
    if (isNegativeTakeHome) {
      row.getCell(24).font = { bold: true, color: { argb: 'FFDC2626' }, name: 'Segoe UI', size: 10 };
      row.getCell(24).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    } else {
      row.getCell(24).font = { bold: true, color: { argb: 'FF047857' }, name: 'Segoe UI', size: 10 };
      row.getCell(24).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F4EA' } };
    }

    // Viền ô
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      };
    });
  });

  const sumDecimal = (picker: (r: CalculatedEmployeePayroll) => number): number =>
    records.reduce((acc, r) => acc.plus(picker(r) || 0), new Decimal(0)).toNumber();

  // Dòng TỔNG CỘNG TOÀN DOANH NGHIỆP (TOTAL ROW)
  const totalRow = sheet.addRow([
    '',
    '',
    'TỔNG CỘNG TOÀN DOANH NGHIỆP',
    '',
    '',
    summary.totalActualBaseSalary ?? summary.totalBaseSalary,
    summary.totalTaxableAllowances,
    summary.totalTaxExemptAllowances,
    summary.totalOTAmount,
    summary.totalOTExempt,
    summary.totalBonus,
    summary.totalGross,
    sumDecimal((r) => r.bhxhEmployee),
    sumDecimal((r) => r.bhytEmployee),
    sumDecimal((r) => r.bhtnEmployee),
    summary.totalEmployeeInsurance,
    sumDecimal((r) => r.personalDeduction),
    sumDecimal((r) => r.dependentDeduction),
    sumDecimal((r) => r.assessableIncome),
    summary.totalPIT,
    summary.totalNet,
    summary.totalAdvance,
    summary.totalOtherDeductions,
    summary.totalFinalTakeHome,
    '',
    summary.totalEmployerInsurance,
    summary.totalEmployerCost,
  ]);

  totalRow.height = 30;
  totalRow.font = { bold: true, size: 10, name: 'Segoe UI' };
  totalRow.alignment = { vertical: 'middle' };

  for (let c = 1; c <= 27; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }; // Vàng nhạt nổi bật
    cell.border = {
      top: { style: 'medium', color: { argb: 'FFD97706' } },
      bottom: { style: 'double', color: { argb: 'FFD97706' } },
      left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
    };
    if (typeof cell.value === 'number') {
      cell.numFmt = '#,##0';
    }
  }

  // === SHEET 2: BÁO CÁO TỔNG QUAN CHI PHÍ (KPI DASHBOARD) ===
  const sumSheet = workbook.addWorksheet('Tong_Hop_Chi_Phi_Doanh_Nghiep');
  sumSheet.columns = [
    { width: 32 },
    { width: 24 },
    { width: 28 },
  ];

  sumSheet.addRow(['BÁO CÁO TỔNG HỢP CHI PHÍ TIỀN LƯƠNG & THUẾ (GROSS - NET)']);
  sumSheet.mergeCells('A1:C1');
  sumSheet.getRow(1).font = { bold: true, size: 14, color: { argb: 'FF065F46' } };
  sumSheet.getRow(1).height = 30;

  sumSheet.addRow(['Chỉ tiêu tài chính', 'Giá trị (VND)', 'Tỷ lệ trên Quỹ Lương Gross']);
  const sumHeader = sumSheet.getRow(2);
  sumHeader.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sumHeader.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };

  const grossD = new Decimal(summary.totalGross || 0);
  const pct = (val: number): string =>
    grossD.greaterThan(0) ? `${new Decimal(val || 0).dividedBy(grossD).times(100).toDecimalPlaces(2).toFixed(2)}%` : '0.00%';
  const kpiItems = [
    ['1. Tổng số lượng nhân viên', `${summary.totalEmployees} người`, '100%'],
    ['2. Tổng quỹ lương Gross', summary.totalGross, grossD.greaterThan(0) ? '100%' : '0.00%'],
    ['3. Tổng bảo hiểm NLĐ đóng (10.5%)', summary.totalEmployeeInsurance, pct(summary.totalEmployeeInsurance)],
    ['4. Tổng Thuế TNCN toàn công ty', summary.totalPIT, pct(summary.totalPIT)],
    ['5. TỔNG QUỸ LƯƠNG NET (Gross - BH - Thuế)', summary.totalNet, pct(summary.totalNet)],
    ['6. Tổng tiền tạm ứng đã chi (EWA)', summary.totalAdvance, pct(summary.totalAdvance)],
    ['7. Tổng thực lĩnh chuyển khoản cho nhân viên (Net - Tạm ứng)', summary.totalFinalTakeHome, pct(summary.totalFinalTakeHome)],
    ['8. Tổng bảo hiểm DN đóng (21.5%)', summary.totalEmployerInsurance, pct(summary.totalEmployerInsurance)],
    ['9. TỔNG CHI PHÍ NHÂN SỰ CỦA DOANH NGHIỆP', summary.totalEmployerCost, pct(summary.totalEmployerCost)],
  ];

  kpiItems.forEach((item) => {
    const row = sumSheet.addRow(item);
    if (typeof item[1] === 'number') {
      row.getCell(2).numFmt = '#,##0';
    }
  });

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `VietTaxHelper_Bang_Luong_${summary.period}_${Date.now()}.xlsx`);
}

/**
 * 5. Xuất Bảng Kê Chi Trả Lương Chuyển Khoản Qua Ngân Hàng (Internet Banking Batch Transfer)
 * Chuẩn định dạng chi lương hàng loạt cho Doanh nghiệp (Vietcombank, BIDV, Techcombank, MB Bank,...)
 */
export async function exportBankTransferExcel(
  records: CalculatedEmployeePayroll[],
  month: string,
  companyName: string = 'CÔNG TY CỔ PHẦN CÔNG NGHỆ & THƯƠNG MẠI',
  companyEmployees: {
    employee_code?: string | null;
    attendanceCode?: string | null;
    full_name?: string;
    bank_name?: string | null;
    bankName?: string | null;
    bank_account_number?: string | null;
    bankAccountNumber?: string | null;
    bank_account_name?: string | null;
    bankAccountName?: string | null;
  }[] = []
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'VietTaxHelper Banking Gateway';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Bang_Ke_Chuyen_Khoan', {
    views: [{ state: 'frozen', ySplit: 5 }],
  });

  // Dòng 1: Tiêu đề lớn
  sheet.addRow(['BẢNG KÊ CHI TRẢ LƯƠNG QUA TÀI KHOẢN NGÂN HÀNG']);
  sheet.mergeCells('A1:I1');
  const titleRow = sheet.getRow(1);
  titleRow.height = 28;
  titleRow.font = { bold: true, size: 14, color: { argb: 'FF0F766E' }, name: 'Segoe UI' };
  titleRow.alignment = { horizontal: 'center', vertical: 'middle' };

  // Dòng 2: Tên công ty chi trả
  sheet.addRow([`Đơn vị chi trả: ${companyName.toUpperCase()}`]);
  sheet.mergeCells('A2:I2');
  const companyRow = sheet.getRow(2);
  companyRow.height = 20;
  companyRow.font = { bold: true, size: 10.5, color: { argb: 'FF1F2937' }, name: 'Segoe UI' };
  companyRow.alignment = { horizontal: 'center', vertical: 'middle' };

  // Dòng 3: Kỳ lương & Ngày tạo
  const now = new Date();
  const dateFormatted = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  sheet.addRow([`Kỳ chi trả: Tháng ${month}  |  Ngày lập danh sách: ${dateFormatted}  |  Loại tiền: VNĐ`]);
  sheet.mergeCells('A3:I3');
  const metaRow = sheet.getRow(3);
  metaRow.height = 18;
  metaRow.font = { italic: true, size: 9.5, color: { argb: 'FF4B5563' }, name: 'Segoe UI' };
  metaRow.alignment = { horizontal: 'center', vertical: 'middle' };

  // Dòng 4: Dòng trống phân cách
  sheet.addRow([]);
  sheet.getRow(4).height = 8;

  // Dòng 5: Tiêu đề cột
  sheet.addRow([
    'STT',
    'Mã Nhân Viên',
    'Họ và Tên Nhân Viên',
    'Phòng Ban / Bộ Phận',
    'Tên Ngân Hàng',
    'Số Tài Khoản',
    'Tên Chủ Tài Khoản',
    'Số Tiền Thực Lĩnh (VNĐ)',
    'Nội Dung Chuyển Khoản',
  ]);

  const headerRow = sheet.getRow(5);
  headerRow.height = 30;
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 9.5, name: 'Segoe UI' };
  headerRow.alignment = { horizontal: 'center', vertical: 'middle' };

  headerRow.eachCell((cell, colNum) => {
    let bgColor = 'FF0F766E'; // Xanh Teal/Emerald
    if (colNum === 8) bgColor = 'FF047857'; // Thực lĩnh xanh lục đậm
    if (colNum >= 5 && colNum <= 7) bgColor = 'FF1D4ED8'; // Cụm tài khoản ngân hàng màu xanh dương

    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgColor } };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      bottom: { style: 'medium', color: { argb: 'FF111827' } },
      right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
    };
  });

  // Độ rộng các cột
  sheet.columns = [
    { key: 'stt', width: 6 },
    { key: 'empCode', width: 15 },
    { key: 'fullName', width: 25 },
    { key: 'dept', width: 22 },
    { key: 'bankName', width: 22 },
    { key: 'bankAccount', width: 22 },
    { key: 'bankAccountName', width: 25 },
    { key: 'amount', width: 22 },
    { key: 'content', width: 38 },
  ];

  let totalTransferAmountD = new Decimal(0);

  // Điền dữ liệu từng nhân viên
  records.forEach((emp, index) => {
    // Tìm thông tin ngân hàng trong hồ sơ nhân viên (khớp theo mã NV / mã chấm công, chỉ fallback tên khi không có mã)
    const empInfo = companyEmployees.find(
      (ce) =>
        (ce.employee_code && emp.employeeCode && ce.employee_code.trim().toUpperCase() === emp.employeeCode.trim().toUpperCase()) ||
        (ce.attendanceCode && emp.employeeCode && ce.attendanceCode.trim().toUpperCase() === emp.employeeCode.trim().toUpperCase())
    );

    const bankName = emp.bankName || empInfo?.bank_name || empInfo?.bankName || 'Vietcombank';
    const bankAccount = emp.bankAccountNumber || empInfo?.bank_account_number || empInfo?.bankAccountNumber || '';
    const bankAccountName = empInfo?.bank_account_name || empInfo?.bankAccountName || emp.fullName.toUpperCase();
    const isNegative = (emp.finalTakeHome || 0) < 0;
    const finalAmount = isNegative ? 0 : (emp.finalTakeHome || 0);
    totalTransferAmountD = totalTransferAmountD.plus(finalAmount);

    // Nội dung chuyển khoản chuẩn hoặc cảnh báo nợ lương kỳ sau
    const transferNote = isNegative
      ? `[NỢ LƯƠNG KỲ SAU: ${(emp.finalTakeHome || 0).toLocaleString('vi-VN')} đ] - Tạm ngừng chi lương qua ngân hàng`
      : `Chi tra luong thang ${month} - ${emp.employeeCode} ${emp.fullName}`;

    const row = sheet.addRow([
      index + 1,
      emp.employeeCode,
      emp.fullName,
      emp.department,
      bankName,
      bankAccount ? String(bankAccount) : 'Chưa cập nhật',
      bankAccountName,
      finalAmount,
      transferNote,
    ]);

    row.height = 23;
    row.font = { name: 'Segoe UI', size: 9.5 };
    row.alignment = { vertical: 'middle' };

    row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(2).alignment = { horizontal: 'center' };
    row.getCell(6).alignment = { horizontal: 'center' };
    // Số tài khoản định dạng text tránh mất số 0 ở đầu
    row.getCell(6).numFmt = '@';

    // Số tiền thực lĩnh căn phải có phân cách hàng nghìn
    row.getCell(8).alignment = { horizontal: 'right' };
    row.getCell(8).numFmt = '#,##0';
    if (isNegative) {
      row.getCell(8).font = { bold: true, color: { argb: 'FFDC2626' }, name: 'Segoe UI', size: 9.5 };
      row.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEE2E2' } };
    } else {
      row.getCell(8).font = { bold: true, color: { argb: 'FF047857' }, name: 'Segoe UI', size: 9.5 };
      row.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6F4EA' } };
    }

    // Kẻ viền mỏng
    row.eachCell((cell) => {
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
        right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      };
    });
  });

  // Dòng TỔNG CỘNG
  const totalRow = sheet.addRow([
    '',
    '',
    `TỔNG CỘNG (${records.length} NHÂN SỰ)`,
    '',
    '',
    '',
    '',
    totalTransferAmountD.round().toNumber(),
    '',
  ]);

  totalRow.height = 28;
  totalRow.font = { bold: true, size: 10, name: 'Segoe UI' };
  totalRow.alignment = { vertical: 'middle' };

  for (let c = 1; c <= 9; c++) {
    const cell = totalRow.getCell(c);
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }; // Vàng pastel
    cell.border = {
      top: { style: 'medium', color: { argb: 'FFD97706' } },
      bottom: { style: 'double', color: { argb: 'FFD97706' } },
      left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
      right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
    };
  }
  totalRow.getCell(8).numFmt = '#,##0';
  totalRow.getCell(8).alignment = { horizontal: 'right' };

  // Khối chữ ký xác nhận 3 bên kế toán doanh nghiệp
  sheet.addRow([]);
  sheet.addRow([]);

  const sigHeaderRow = sheet.addRow([
    '',
    'NGƯỜI LẬP BIỂU',
    '',
    '',
    'KẾ TOÁN TRƯỞNG',
    '',
    '',
    'GIÁM ĐỐC DUYỆT CHI',
    '',
  ]);
  sigHeaderRow.font = { bold: true, size: 10, name: 'Segoe UI', color: { argb: 'FF1F2937' } };
  sigHeaderRow.getCell(2).alignment = { horizontal: 'center' };
  sigHeaderRow.getCell(5).alignment = { horizontal: 'center' };
  sigHeaderRow.getCell(8).alignment = { horizontal: 'center' };

  const sigNoteRow = sheet.addRow([
    '',
    '(Ký, ghi rõ họ tên)',
    '',
    '',
    '(Ký, ghi rõ họ tên)',
    '',
    '',
    '(Ký, đóng dấu)',
    '',
  ]);
  sigNoteRow.font = { italic: true, size: 9, name: 'Segoe UI', color: { argb: 'FF6B7280' } };
  sigNoteRow.getCell(2).alignment = { horizontal: 'center' };
  sigNoteRow.getCell(5).alignment = { horizontal: 'center' };
  sigNoteRow.getCell(8).alignment = { horizontal: 'center' };

  // Thêm khoảng trống ký tên
  for (let s = 0; s < 3; s++) {
    sheet.addRow([]);
  }

  const buffer = await workbook.xlsx.writeBuffer();
  triggerDownload(buffer, `Bang_Ke_Chuyen_Khoan_Luong_${month.replace('-', '_')}_${Date.now()}.xlsx`);
}


/**
 * Tiện ích tải file về trình duyệt
 */
function triggerDownload(buffer: ExcelJS.Buffer, fileName: string) {
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}
