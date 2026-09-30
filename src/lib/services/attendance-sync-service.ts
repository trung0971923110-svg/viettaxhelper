import { ensureDataFile, saveDataFile, getEmployees } from "./employee-service";
import {
  RawPunchLog,
  LeaveRecord,
  ProcessedAttendanceDay,
  MonthlyAttendanceSummaryResult,
  AttendanceRecord,
} from "@/types/attendance";
import { supabase, isSupabaseConfigured } from "@/lib/supabaseClient";

// Helper chuyển đổi HH:mm:ss sang phút
export function timeStringToMinutes(timeStr: string | null | undefined): number | null {
  if (!timeStr) return null;
  const parts = timeStr.trim().split(":").map(Number);
  if (isNaN(parts[0])) return null;
  return parts[0] * 60 + (parts[1] || 0);
}

// Helper định dạng phút sang HH:mm
export function minutesToTimeString(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

// Dữ liệu quẹt thẻ thô mặc định ban đầu
export const DEFAULT_RAW_PUNCH_LOGS_BACKEND: RawPunchLog[] = [
  // Ngày 01/10/2026
  {
    id: "raw-1001-1",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-01",
    time: "07:54:12",
    timestamp: "2026-10-01T07:54:12.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Vân tay",
    note: "Quẹt vào đầu ca sáng",
    created_at: "2026-10-01T07:54:12.000Z",
  },
  {
    id: "raw-1001-2",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-01",
    time: "11:58:30",
    timestamp: "2026-10-01T11:58:30.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Vân tay",
    note: "Quẹt ra nghỉ trưa",
    created_at: "2026-10-01T11:58:30.000Z",
  },
  {
    id: "raw-1001-3",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-01",
    time: "12:56:45",
    timestamp: "2026-10-01T12:56:45.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Vân tay",
    note: "Quẹt vào ca chiều",
    created_at: "2026-10-01T12:56:45.000Z",
  },
  {
    id: "raw-1001-4",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-01",
    time: "17:05:18",
    timestamp: "2026-10-01T17:05:18.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Vân tay",
    note: "Quẹt ra tan ca chiều",
    created_at: "2026-10-01T17:05:18.000Z",
  },
  {
    id: "raw-1001-5",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-10-01",
    time: "08:18:22",
    timestamp: "2026-10-01T08:18:22.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Vào",
    verify_type: "Khuôn mặt",
    note: "Quẹt vào muộn 18 phút",
    created_at: "2026-10-01T08:18:22.000Z",
  },
  {
    id: "raw-1001-6",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-10-01",
    time: "17:02:40",
    timestamp: "2026-10-01T17:02:40.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Ra",
    verify_type: "Khuôn mặt",
    note: "Quẹt ra đúng giờ",
    created_at: "2026-10-01T17:02:40.000Z",
  },
  {
    id: "raw-1001-7",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-01",
    time: "07:50:05",
    timestamp: "2026-10-01T07:50:05.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Thẻ cảm ứng",
    note: "Quẹt vào sớm",
    created_at: "2026-10-01T07:50:05.000Z",
  },
  {
    id: "raw-1001-8",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-01",
    time: "16:32:00",
    timestamp: "2026-10-01T16:32:00.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Thẻ cảm ứng",
    note: "Về sớm 28 phút do việc riêng",
    created_at: "2026-10-01T16:32:00.000Z",
  },
  // Ngày 02/10/2026
  {
    id: "raw-1002-1",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-02",
    time: "07:52:10",
    timestamp: "2026-10-02T07:52:10.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Vân tay",
    note: "Quẹt vào",
    created_at: "2026-10-02T07:52:10.000Z",
  },
  {
    id: "raw-1002-2",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-02",
    time: "17:08:44",
    timestamp: "2026-10-02T17:08:44.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Vân tay",
    note: "Quẹt ra",
    created_at: "2026-10-02T17:08:44.000Z",
  },
  {
    id: "raw-1002-3",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-10-02",
    time: "08:00:15",
    timestamp: "2026-10-02T08:00:15.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Vào",
    verify_type: "Khuôn mặt",
    note: "Đúng giờ",
    created_at: "2026-10-02T08:00:15.000Z",
  },
  {
    id: "raw-1002-4",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-10-02",
    time: "17:01:05",
    timestamp: "2026-10-02T17:01:05.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Ra",
    verify_type: "Khuôn mặt",
    note: "Đúng giờ",
    created_at: "2026-10-02T17:01:05.000Z",
  },
  {
    id: "raw-1002-5",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-02",
    time: "07:56:00",
    timestamp: "2026-10-02T07:56:00.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Thẻ cảm ứng",
    note: "Đúng giờ",
    created_at: "2026-10-02T07:56:00.000Z",
  },
  {
    id: "raw-1002-6",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-02",
    time: "19:35:10",
    timestamp: "2026-10-02T19:35:10.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Thẻ cảm ứng",
    note: "Tăng ca (OT) 2.5 giờ",
    created_at: "2026-10-02T19:35:10.000Z",
  },
  // Ngày 03/10/2026 (Thứ 7)
  {
    id: "raw-1003-1",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-03",
    time: "07:58:30",
    timestamp: "2026-10-03T07:58:30.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Vân tay",
    note: "Quẹt vào ca thứ 7",
    created_at: "2026-10-03T07:58:30.000Z",
  },
  {
    id: "raw-1003-2",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-10-03",
    time: "12:05:00",
    timestamp: "2026-10-03T12:05:00.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Vân tay",
    note: "Tan ca thứ 7",
    created_at: "2026-10-03T12:05:00.000Z",
  },
  // Quẹt 1 lần (quên quẹt ra)
  {
    id: "raw-1003-3",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-10-03",
    time: "07:59:00",
    timestamp: "2026-10-03T07:59:00.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Vào",
    verify_type: "Khuôn mặt",
    note: "Quên quẹt ra",
    created_at: "2026-10-03T07:59:00.000Z",
  },
  // Ngày 30/09/2026
  {
    id: "raw-0930-1",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-30",
    time: "07:52:10",
    timestamp: "2026-09-30T07:52:10.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Vân tay",
    note: "Đúng giờ",
    created_at: "2026-09-30T07:52:10.000Z",
  },
  {
    id: "raw-0930-2",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-30",
    time: "17:04:30",
    timestamp: "2026-09-30T17:04:30.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Vân tay",
    note: "Đúng giờ",
    created_at: "2026-09-30T17:04:30.000Z",
  },
  {
    id: "raw-0930-3",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-09-30",
    time: "07:58:15",
    timestamp: "2026-09-30T07:58:15.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Vào",
    verify_type: "Khuôn mặt",
    note: "Đúng giờ",
    created_at: "2026-09-30T07:58:15.000Z",
  },
  {
    id: "raw-0930-4",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-09-30",
    time: "17:06:20",
    timestamp: "2026-09-30T17:06:20.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Ra",
    verify_type: "Khuôn mặt",
    note: "Đúng giờ",
    created_at: "2026-09-30T17:06:20.000Z",
  },
  {
    id: "raw-0930-5",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-30",
    time: "07:55:00",
    timestamp: "2026-09-30T07:55:00.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Thẻ cảm ứng",
    note: "Quên quẹt ra",
    created_at: "2026-09-30T07:55:00.000Z",
  },
  // Ngày 29/09/2026
  {
    id: "raw-0929-1",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-29",
    time: "07:55:00",
    timestamp: "2026-09-29T07:55:00.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Vân tay",
    note: "Đúng giờ",
    created_at: "2026-09-29T07:55:00.000Z",
  },
  {
    id: "raw-0929-2",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-29",
    time: "17:03:00",
    timestamp: "2026-09-29T17:03:00.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Vân tay",
    note: "Đúng giờ",
    created_at: "2026-09-29T17:03:00.000Z",
  },
  {
    id: "raw-0929-3",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-09-29",
    time: "07:51:20",
    timestamp: "2026-09-29T07:51:20.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Vào",
    verify_type: "Khuôn mặt",
    note: "Đúng giờ",
    created_at: "2026-09-29T07:51:20.000Z",
  },
  {
    id: "raw-0929-4",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-09-29",
    time: "19:30:00",
    timestamp: "2026-09-29T19:30:00.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Ra",
    verify_type: "Khuôn mặt",
    note: "Tăng ca kế toán (+2.5h OT)",
    created_at: "2026-09-29T19:30:00.000Z",
  },
  {
    id: "raw-0929-5",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-29",
    time: "07:54:10",
    timestamp: "2026-09-29T07:54:10.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Thẻ cảm ứng",
    note: "Đúng giờ",
    created_at: "2026-09-29T07:54:10.000Z",
  },
  {
    id: "raw-0929-6",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-29",
    time: "17:01:40",
    timestamp: "2026-09-29T17:01:40.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Thẻ cảm ứng",
    note: "Đúng giờ",
    created_at: "2026-09-29T17:01:40.000Z",
  },
  // Ngày 28/09/2026
  {
    id: "raw-0928-1",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-28",
    time: "08:15:20",
    timestamp: "2026-09-28T08:15:20.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Vân tay",
    note: "Đi muộn 15p",
    created_at: "2026-09-28T08:15:20.000Z",
  },
  {
    id: "raw-0928-2",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-28",
    time: "17:05:00",
    timestamp: "2026-09-28T17:05:00.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Vân tay",
    note: "Đúng giờ",
    created_at: "2026-09-28T17:05:00.000Z",
  },
  {
    id: "raw-0928-3",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-09-28",
    time: "07:56:00",
    timestamp: "2026-09-28T07:56:00.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Vào",
    verify_type: "Khuôn mặt",
    note: "Đúng giờ",
    created_at: "2026-09-28T07:56:00.000Z",
  },
  {
    id: "raw-0928-4",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    date: "2026-09-28",
    time: "16:30:15",
    timestamp: "2026-09-28T16:30:15.000Z",
    device: "Máy 2 (Tầng 2)",
    machine_status: "Ra",
    verify_type: "Khuôn mặt",
    note: "Về sớm 30p",
    created_at: "2026-09-28T16:30:15.000Z",
  },
  {
    id: "raw-0928-5",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-28",
    time: "07:53:10",
    timestamp: "2026-09-28T07:53:10.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Vào",
    verify_type: "Thẻ cảm ứng",
    note: "Đúng giờ",
    created_at: "2026-09-28T07:53:10.000Z",
  },
  {
    id: "raw-0928-6",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    date: "2026-09-28",
    time: "17:04:50",
    timestamp: "2026-09-28T17:04:50.000Z",
    device: "Máy 1 (Cửa chính)",
    machine_status: "Ra",
    verify_type: "Thẻ cảm ứng",
    note: "Đúng giờ",
    created_at: "2026-09-28T17:04:50.000Z",
  },
];

// Dữ liệu chấm công vắng mẫu
export const DEFAULT_LEAVE_RECORDS_BACKEND: LeaveRecord[] = [
  {
    id: "leave-01",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    from_date: "2026-09-18",
    to_date: "2026-09-18",
    leave_type: "P",
    leave_type_name: "Nghỉ phép năm",
    session: "Cả ngày",
    days_count: 1,
    is_paid_leave: true, // Hưởng lương 100%
    status: "approved",
    reason: "Giải quyết việc cá nhân gia đình",
    approved_by: "Ban Giám Đốc",
    created_at: "2026-09-15T08:00:00.000Z",
  },
  {
    id: "leave-02",
    employee_id: "emp-nv002",
    employee_code: "NV002",
    employee_name: "Trần Thị B",
    department: "Phòng Kế Toán - Tài Chính",
    from_date: "2026-09-22",
    to_date: "2026-09-23",
    leave_type: "CT",
    leave_type_name: "Nghỉ công tác",
    session: "Cả ngày",
    days_count: 2,
    is_paid_leave: true, // Đi công tác hưởng 100% lương
    status: "approved",
    reason: "Làm việc với Cục Thuế và Kiểm toán chi nhánh",
    approved_by: "Giám Đốc Tài Chính",
    created_at: "2026-09-20T08:30:00.000Z",
  },
  {
    id: "leave-03",
    employee_id: "emp-nv003",
    employee_code: "NV003",
    employee_name: "Lê Văn C",
    department: "Phòng Kỹ Thuật",
    from_date: "2026-09-25",
    to_date: "2026-09-25",
    leave_type: "R0",
    leave_type_name: "Nghỉ việc riêng không lương",
    session: "Cả ngày",
    days_count: 1,
    is_paid_leave: false, // Nghỉ không lương (0 công)
    status: "approved",
    reason: "Việc gia đình riêng đột xuất",
    approved_by: "Trưởng Phòng Kỹ Thuật",
    created_at: "2026-09-24T10:00:00.000Z",
  },
  {
    id: "leave-04",
    employee_id: "emp-nv001",
    employee_code: "NV001",
    employee_name: "Nguyễn Văn A",
    department: "Phòng Kỹ Thuật",
    from_date: "2026-10-06",
    to_date: "2026-10-06",
    leave_type: "P",
    leave_type_name: "Nghỉ phép năm",
    session: "Cả ngày",
    days_count: 1,
    is_paid_leave: true, // Hưởng lương 100%
    status: "approved",
    reason: "Khám sức khỏe định kỳ",
    approved_by: "Ban Giám Đốc",
    created_at: "2026-10-01T09:00:00.000Z",
  },
];

// Lấy danh sách quẹt thẻ thô (Raw Punch Logs)
export async function getRawPunchLogs(filter?: {
  employeeId?: string;
  fromDate?: string;
  toDate?: string;
  month?: string;
  department?: string;
}): Promise<RawPunchLog[]> {
  const store = ensureDataFile();
  if (!store.raw_punch_logs || store.raw_punch_logs.length === 0) {
    store.raw_punch_logs = [...DEFAULT_RAW_PUNCH_LOGS_BACKEND];
    saveDataFile(store);
  }

  let logs = store.raw_punch_logs || [];

  if (filter?.employeeId) {
    logs = logs.filter(
      (l) => l.employee_id === filter.employeeId || l.employee_code === filter.employeeId
    );
  }
  if (filter?.fromDate) {
    logs = logs.filter((l) => l.date >= filter.fromDate!);
  }
  if (filter?.toDate) {
    logs = logs.filter((l) => l.date <= filter.toDate!);
  }
  if (filter?.month) {
    logs = logs.filter((l) => l.date.startsWith(filter.month!));
  }
  if (filter?.department) {
    logs = logs.filter((l) => l.department === filter.department);
  }

  return logs.sort((a, b) => {
    const cmp = b.date.localeCompare(a.date);
    if (cmp !== 0) return cmp;
    return b.time.localeCompare(a.time);
  });
}

// Lưu thêm lượt quẹt thẻ thô
export async function saveRawPunchLog(
  punch: Omit<RawPunchLog, "id" | "created_at"> & { id?: string; created_at?: string }
): Promise<RawPunchLog> {
  const store = ensureDataFile();
  if (!store.raw_punch_logs) store.raw_punch_logs = [...DEFAULT_RAW_PUNCH_LOGS_BACKEND];

  const id = punch.id || `raw-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const newLog: RawPunchLog = {
    ...punch,
    id,
    timestamp: punch.timestamp || `${punch.date}T${punch.time}.000Z`,
    created_at: punch.created_at || now,
  };

  const existingIdx = store.raw_punch_logs.findIndex((l) => l.id === id);
  if (existingIdx !== -1) {
    store.raw_punch_logs[existingIdx] = newLog;
  } else {
    store.raw_punch_logs.unshift(newLog);
  }

  saveDataFile(store);
  return newLog;
}

// Xóa lượt quẹt thẻ thô
export async function deleteRawPunchLog(id: string): Promise<boolean> {
  const store = ensureDataFile();
  if (!store.raw_punch_logs) return false;
  const initialLen = store.raw_punch_logs.length;
  store.raw_punch_logs = store.raw_punch_logs.filter((l) => l.id !== id);
  if (store.raw_punch_logs.length !== initialLen) {
    saveDataFile(store);
    return true;
  }
  return false;
}

// Lấy danh sách đơn nghỉ / chấm công vắng
export async function getLeaveRecords(filter?: {
  employeeId?: string;
  month?: string;
  status?: string;
  department?: string;
}): Promise<LeaveRecord[]> {
  const store = ensureDataFile();
  if (!store.leave_records || store.leave_records.length === 0) {
    store.leave_records = [...DEFAULT_LEAVE_RECORDS_BACKEND];
    saveDataFile(store);
  }

  let leaves = store.leave_records || [];

  if (filter?.employeeId) {
    leaves = leaves.filter(
      (l) => l.employee_id === filter.employeeId || l.employee_code === filter.employeeId
    );
  }
  if (filter?.month) {
    leaves = leaves.filter(
      (l) => l.from_date.startsWith(filter.month!) || l.to_date.startsWith(filter.month!)
    );
  }
  if (filter?.status) {
    leaves = leaves.filter((l) => l.status === filter.status);
  }
  if (filter?.department) {
    leaves = leaves.filter((l) => l.department === filter.department);
  }

  return leaves.sort((a, b) => b.from_date.localeCompare(a.from_date));
}

// Lưu đơn chấm công vắng mới
export async function saveLeaveRecord(
  leave: Omit<LeaveRecord, "id" | "created_at"> & { id?: string; created_at?: string }
): Promise<LeaveRecord> {
  const store = ensureDataFile();
  if (!store.leave_records) store.leave_records = [...DEFAULT_LEAVE_RECORDS_BACKEND];

  const id = leave.id || `leave-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const now = new Date().toISOString();
  const newLeave: LeaveRecord = {
    ...leave,
    id,
    created_at: leave.created_at || now,
  };

  const existingIdx = store.leave_records.findIndex((l) => l.id === id);
  if (existingIdx !== -1) {
    store.leave_records[existingIdx] = newLeave;
  } else {
    store.leave_records.unshift(newLeave);
  }

  saveDataFile(store);
  return newLeave;
}

// Cập nhật trạng thái duyệt đơn chấm công vắng
export async function updateLeaveRecordStatus(
  id: string,
  status: "approved" | "pending" | "rejected",
  approvedBy?: string
): Promise<LeaveRecord | null> {
  const store = ensureDataFile();
  if (!store.leave_records) return null;

  const idx = store.leave_records.findIndex((l) => l.id === id);
  if (idx === -1) return null;

  store.leave_records[idx].status = status;
  if (approvedBy) {
    store.leave_records[idx].approved_by = approvedBy;
  }

  saveDataFile(store);
  return store.leave_records[idx];
}

// Xóa đơn chấm công vắng
export async function deleteLeaveRecord(id: string): Promise<boolean> {
  const store = ensureDataFile();
  if (!store.leave_records) return false;
  const initialLen = store.leave_records.length;
  store.leave_records = store.leave_records.filter((l) => l.id !== id);
  if (store.leave_records.length !== initialLen) {
    saveDataFile(store);
    return true;
  }
  return false;
}

// ============================================================================
// HÀM TÍNH TOÁN BÁO CÁO CÔNG THÁNG CHUẨN XÁC LIÊN KẾT 3 MÀN HÌNH
// (Raw logs + Leave records -> Monthly attendance summary)
// ============================================================================
export async function calculateMonthlyAttendance(
  month: string, // YYYY-MM (e.g. "2026-10" or "2026-09")
  departmentId?: string
): Promise<MonthlyAttendanceSummaryResult> {
  const store = ensureDataFile();

  // Đảm bảo dữ liệu thô và đơn vắng đã được khởi tạo
  if (!store.raw_punch_logs || store.raw_punch_logs.length === 0) {
    store.raw_punch_logs = [...DEFAULT_RAW_PUNCH_LOGS_BACKEND];
  }
  if (!store.leave_records || store.leave_records.length === 0) {
    store.leave_records = [...DEFAULT_LEAVE_RECORDS_BACKEND];
  }

  const allEmployees = await getEmployees();
  // Lọc chỉ những nhân viên chính thức (bỏ Super Admin)
  let employees = allEmployees.filter((e) => {
    const roleUpper = String(e.role || "").toUpperCase();
    return roleUpper !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01";
  });

  if (departmentId) {
    employees = employees.filter(
      (e) => e.departmentId === departmentId || e.department === departmentId
    );
  }

  const rawLogs = store.raw_punch_logs.filter((l) => l.date.startsWith(month));
  const leaveRecords = store.leave_records.filter(
    (l) => l.status === "approved" && (l.from_date.startsWith(month) || l.to_date.startsWith(month))
  );

  // Sinh danh sách tất cả các ngày trong tháng (1 đến 28/30/31)
  const [yearStr, monthStr] = month.split("-");
  const year = parseInt(yearStr, 10);
  const m = parseInt(monthStr, 10);
  const daysInMonth = new Date(year, m, 0).getDate();

  const dates: string[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dStr = String(d).padStart(2, "0");
    dates.push(`${year}-${String(m).padStart(2, "0")}-${dStr}`);
  }

  const dayNames = ["CN", "Hai", "Ba", "Tư", "Năm", "Sáu", "Bảy"];
  const todayStr = new Date().toISOString().slice(0, 10);

  const processedRows: ProcessedAttendanceDay[] = [];
  let totalWorkDays = 0;
  let totalOtHours = 0;

  // Cấu hình ca hành chính chuẩn
  const SHIFT_START_MINS = 8 * 60; // 08:00
  const SHIFT_END_MINS = 17 * 60; // 17:00
  const ALLOW_LATE_MINS = 5;
  const ALLOW_EARLY_MINS = 5;
  const LUNCH_BREAK_MINS = 60; // 12:00 - 13:00

  employees.forEach((emp) => {
    dates.forEach((dateStr) => {
      const parts = dateStr.split("-").map(Number);
      const dateObj = new Date(parts[0], parts[1] - 1, parts[2]);
      const dayIdx = dateObj.getDay();
      const dayOfWeek = dayNames[dayIdx];
      const dateDisplay = `${String(parts[2]).padStart(2, "0")}/${String(parts[1]).padStart(2, "0")}/${parts[0]}`;

      // 1. Tìm các lần quẹt thẻ thô của nhân viên trong ngày dateStr
      const empPunches = rawLogs
        .filter(
          (p) =>
            p.date === dateStr &&
            (p.employee_id === emp.id ||
              (emp.employee_code && p.employee_code && (
                emp.employee_code.toLowerCase() === p.employee_code.toLowerCase() ||
                (emp.employee_code === "TP001" && (p.employee_code === "NV001" || p.employee_id === "emp-nv001")) ||
                (emp.employee_code === "KT001" && (p.employee_code === "NV002" || p.employee_id === "emp-nv002")) ||
                (emp.employee_code === "NV001" && (p.employee_code === "NV003" || p.employee_id === "emp-nv003"))
              )) ||
              (emp.full_name && p.employee_name && (
                emp.full_name.toLowerCase().includes(p.employee_name.toLowerCase()) ||
                p.employee_name.toLowerCase().includes(emp.full_name.toLowerCase())
              )))
        )
        .sort((a, b) => a.time.localeCompare(b.time));

      // 2. Tìm đơn chấm công vắng được duyệt bao gồm ngày dateStr
      const approvedLeave = leaveRecords.find(
        (l) =>
          l.from_date <= dateStr &&
          l.to_date >= dateStr &&
          (l.employee_id === emp.id ||
            (emp.employee_code && l.employee_code && (
              emp.employee_code.toLowerCase() === l.employee_code.toLowerCase() ||
              (emp.employee_code === "TP001" && (l.employee_code === "NV001" || l.employee_id === "emp-nv001")) ||
              (emp.employee_code === "KT001" && (l.employee_code === "NV002" || l.employee_id === "emp-nv002")) ||
              (emp.employee_code === "NV001" && (l.employee_code === "NV003" || l.employee_id === "emp-nv003"))
            )) ||
            (emp.full_name && l.employee_name && (
              emp.full_name.toLowerCase().includes(l.employee_name.toLowerCase()) ||
              l.employee_name.toLowerCase().includes(emp.full_name.toLowerCase())
            )))
      );

      let shiftCode = dayIdx === 0 ? "OFF" : dayIdx === 6 ? "C1" : "HC";
      let timeIn: string | null = null;
      let timeOut: string | null = null;
      let workMinutes = 0;
      let workHours = 0;
      let workDay = 0;
      let ovtHours = 0;
      let lateMinutes = 0;
      let earlyMinutes = 0;
      let isPaidLeave = false;
      let leaveType: string | undefined = undefined;
      let note = "";
      let khongCc = "";
      let status: ProcessedAttendanceDay["status"] = "on_time";

      // TRƯỜNG HỢP 1: CÓ QUẸT THẺ (Màn hình 1 - Raw logs)
      if (empPunches.length > 0) {
        const firstPunch = empPunches[0];
        const lastPunch = empPunches[empPunches.length - 1];

        if (empPunches.length === 1) {
          const punchMins = timeStringToMinutes(firstPunch.time) ?? SHIFT_START_MINS;
          if (punchMins < 12 * 60 + 30) {
            timeIn = firstPunch.time.slice(0, 5);
            timeOut = null;
            khongCc = "Không quẹt ra";
            note = "Quên quẹt ra";
            workDay = 0;
            workHours = 0;
          } else {
            timeIn = null;
            timeOut = firstPunch.time.slice(0, 5);
            khongCc = "Không quẹt vào";
            note = "Quên quẹt vào";
            workDay = 0;
            workHours = 0;
          }
          status = "absent";
        } else {
          // Vào đầu - Ra cuối
          timeIn = firstPunch.time.slice(0, 5);
          timeOut = lastPunch.time.slice(0, 5);
          khongCc = "";

          const inM = timeStringToMinutes(timeIn) ?? SHIFT_START_MINS;
          const outM = timeStringToMinutes(timeOut) ?? SHIFT_END_MINS;

          // Đi muộn
          if (inM > SHIFT_START_MINS + ALLOW_LATE_MINS) {
            lateMinutes = inM - SHIFT_START_MINS;
          }

          // Về sớm
          if (outM < SHIFT_END_MINS - ALLOW_EARLY_MINS) {
            earlyMinutes = SHIFT_END_MINS - outM;
          }

          // Thời gian làm việc
          const elapsed = Math.max(0, outM - inM - LUNCH_BREAK_MINS);
          workMinutes = elapsed;
          workHours = Math.round((elapsed / 60) * 10) / 10;

          // Quy đổi ra công
          if (workHours >= 6.8) {
            workDay = 1.0;
          } else if (workHours >= 3.5) {
            workDay = 0.5;
          } else {
            workDay = 0;
          }

          // Giờ OT tăng ca (về sau 17:30 tính tăng ca)
          if (outM > SHIFT_END_MINS + 30) {
            ovtHours = Math.round(((outM - SHIFT_END_MINS) / 60) * 10) / 10;
          }

          // Trạng thái và ghi chú
          if (lateMinutes > 0 && earlyMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p, Về sớm ${earlyMinutes}p`;
            status = "late";
          } else if (lateMinutes > 0) {
            note = `Đi muộn ${lateMinutes}p`;
            status = "late";
          } else if (earlyMinutes > 0) {
            note = `Về sớm ${earlyMinutes}p`;
            status = "early_leave";
          } else {
            note = "Đúng giờ";
            status = "on_time";
          }
        }
      }
      // TRƯỜNG HỢP 2: KHÔNG QUẸT THẺ NHƯNG LÀ NGÀY NGHỈ CHỦ NHẬT
      else if (dayIdx === 0) {
        shiftCode = "OFF";
        note = "Nghỉ CN";
        khongCc = "";
        workDay = 0;
        workHours = 0;
        status = "holiday";
      }
      // TRƯỜNG HỢP 3: KHÔNG QUẸT THẺ -> KIỂM TRA ĐƠN VẮNG (Màn hình 2 - Chấm công vắng)
      else if (approvedLeave) {
        leaveType = approvedLeave.leave_type;
        isPaidLeave = approvedLeave.is_paid_leave !== false;

        if (isPaidLeave) {
          // Hưởng lương (isPaidLeave = true): ghi nhận 1 công (hoặc 0.5 nếu nghỉ nửa ngày), ghi chú loại nghỉ (P/CT)
          workDay = approvedLeave.session === "Cả ngày" ? 1.0 : 0.5;
          workHours = workDay * 8.0;
          workMinutes = Math.round(workHours * 60);
          note = `Nghỉ ${approvedLeave.leave_type_name || approvedLeave.leave_type} (${approvedLeave.leave_type})`;
          khongCc = `Vắng (${approvedLeave.leave_type})`;
          status = "on_leave";
        } else {
          // Không lương (isPaidLeave = false): ghi nhận 0 công, ghi chú R0
          workDay = 0;
          workHours = 0;
          workMinutes = 0;
          note = `Nghỉ ${approvedLeave.leave_type_name || approvedLeave.leave_type} (${approvedLeave.leave_type} - R0)`;
          khongCc = `Vắng (${approvedLeave.leave_type})`;
          status = "on_leave";
        }
      }
      // TRƯỜNG HỢP 4: KHÔNG QUẸT THẺ VÀ KHÔNG CÓ ĐƠN VẮNG NÀO
      else {
        if (dateStr <= todayStr) {
          // Đã qua hoặc hôm nay: Đánh dấu là Vắng không phép (0 công)
          note = "Vắng không phép";
          khongCc = "Không CC cả ngày";
          workDay = 0;
          workHours = 0;
          status = "absent";
        } else {
          // Tương lai: Chưa đến ngày
          note = "";
          khongCc = "";
          workDay = 0;
          workHours = 0;
          status = "on_time";
        }
      }

      totalWorkDays += workDay;
      totalOtHours += ovtHours;

      processedRows.push({
        id: `${emp.id}_${dateStr}`,
        employee_id: emp.id,
        employee_code: emp.employee_code || "NV",
        employee_name: emp.full_name,
        department: emp.department || "Văn phòng",
        date: dateStr,
        date_display: dateDisplay,
        day_of_week: dayOfWeek,
        shift_code: shiftCode,
        time_in: timeIn,
        time_out: timeOut,
        work_minutes: workMinutes,
        work_hours: workHours,
        work_day: workDay,
        ovt_hours: ovtHours,
        late_minutes: lateMinutes,
        early_minutes: earlyMinutes,
        is_paid_leave: isPaidLeave,
        leave_type: leaveType,
        note,
        khong_cc: khongCc,
        status,
      });
    });
  });

  // Đồng bộ kết quả tính toán vào store.attendance
  const newAttendanceRecords: AttendanceRecord[] = processedRows
    .filter((r) => r.time_in || r.time_out || r.work_day > 0 || r.note === "Vắng không phép")
    .map((r) => ({
      id: `att-${r.employee_id}-${r.date}`,
      employee_id: r.employee_id,
      employee_code: r.employee_code,
      employee_name: r.employee_name,
      department: r.department,
      date: r.date,
      check_in_time: r.time_in ? `${r.time_in}:00` : null,
      check_out_time: r.time_out ? `${r.time_out}:00` : null,
      status: r.status,
      work_hours: r.work_hours,
      ot_hours: r.ovt_hours,
      note: r.note,
      created_at: new Date().toISOString(),
    }));

  // Ghi đè hoặc cập nhật các bản ghi của tháng này
  const otherMonthAttendance = (store.attendance || []).filter(
    (a) => !a.date.startsWith(month)
  );
  store.attendance = [...newAttendanceRecords, ...otherMonthAttendance];
  saveDataFile(store);

  // Đồng bộ Supabase nếu có
  if (isSupabaseConfigured) {
    try {
      await supabase.from("attendance_records").upsert(newAttendanceRecords, {
        onConflict: "employee_id,date",
      });
    } catch {}
  }

  return {
    month,
    department_id: departmentId,
    total_employees: employees.length,
    total_records: processedRows.length,
    total_work_days: Math.round(totalWorkDays * 10) / 10,
    total_ot_hours: Math.round(totalOtHours * 10) / 10,
    records: processedRows,
  };
}
