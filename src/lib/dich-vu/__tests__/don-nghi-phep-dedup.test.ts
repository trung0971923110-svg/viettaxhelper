import { describe, it, expect, vi, beforeEach } from "vitest";
import type { LeaveRecord } from "@/types/cham-cong";

const mockGetLeaveRecords = vi.fn<() => Promise<LeaveRecord[]>>();
const mockSaveLeaveRecord = vi.fn<(leave: Omit<LeaveRecord, "id" | "created_at"> & { id?: string; created_at?: string }) => Promise<LeaveRecord>>();

vi.mock("@/lib/xac-thuc/phan-quyen", () => ({
  extractUserFromRequest: vi.fn(async () => ({
    id: "admin-1",
    username: "admin",
    full_name: "Admin Test",
    role: "SUPER_ADMIN",
    employee_code: "ADMIN01",
    department: "Ban Giám Đốc",
  })),
  normalizeRole: vi.fn((role?: string | null) => (role || "EMPLOYEE").toUpperCase()),
}));

vi.mock("@/lib/dich-vu/dich-vu-dong-bo-cham-cong", () => ({
  getLeaveRecords: (...args: []) => mockGetLeaveRecords(...args),
  saveLeaveRecord: (leave: Omit<LeaveRecord, "id" | "created_at"> & { id?: string; created_at?: string }) => mockSaveLeaveRecord(leave),
  deleteLeaveRecord: vi.fn(async () => true),
  updateLeaveRecordStatus: vi.fn(async () => null),
  calculateMonthlyAttendance: vi.fn(async () => []),
}));

vi.mock("@/lib/dich-vu/dich-vu-dong-bo-sqlserver", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/dich-vu/dich-vu-dong-bo-sqlserver")>();
  return {
    ...actual,
    isPeriodLockedInSql: vi.fn(async () => ({ locked: false })),
    isDateRangeLockedInSql: vi.fn(async () => ({ locked: false })),
    saveAttendanceAuditLogInSql: vi.fn(async () => undefined),
    getCompanyHolidaysFromSql: vi.fn(async () => []),
  };
});

vi.mock("@/lib/dich-vu/dich-vu-nhan-vien", () => ({
  getEmployees: vi.fn(async () => [
    {
      id: "emp-nv010",
      employee_code: "NV010",
      full_name: "Ngô Quang Huy",
      department: "Phòng Hành Chính - Nhân Sự",
      join_date: "2020-01-01",
      role: "DEPARTMENT_HEAD",
    },
  ]),
  getCompanyShifts: vi.fn(async () => []),
  getCompanySchedules: vi.fn(async () => []),
  getCompanyAssignments: vi.fn(async () => []),
  getSupplementalShifts: vi.fn(async () => []),
}));

import { POST } from "@/app/api/cham-cong/don-nghi-phep/route";

function makePostRequest(payload: Record<string, unknown>): Request {
  return new Request("http://localhost:3000/api/cham-cong/don-nghi-phep", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

describe("Leave Request Duplicate & Session Overlap Guard (POST /api/cham-cong/don-nghi-phep)", () => {
  const existingMorningLeave: LeaveRecord = {
    id: "leave-existing-1",
    employee_id: "emp-nv010",
    employee_code: "NV010",
    employee_name: "Ngô Quang Huy",
    department: "Phòng Kỹ Thuật",
    from_date: "2026-12-02",
    to_date: "2026-12-02",
    leave_type: "P",
    leave_type_name: "Nghỉ phép năm",
    session: "Buổi sáng",
    days_count: 0.5,
    is_paid_leave: true,
    status: "approved",
    reason: "Nghỉ bệnh",
    created_at: "2026-12-01T08:00:00.000Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetLeaveRecords.mockResolvedValue([existingMorningLeave]);
    mockSaveLeaveRecord.mockImplementation(async (leave) => ({
      ...leave,
      id: leave.id || "leave-new-1",
      created_at: leave.created_at || "2026-12-04T00:00:00.000Z",
    }));
  });

  it("should reject duplicate leave with HTTP 409 for same employee, date, and session (Buổi sáng)", async () => {
    const res = await POST(
      makePostRequest({
        employee_id: "emp-nv010",
        employee_code: "NV010",
        employee_name: "Ngô Quang Huy",
        from_date: "2026-12-02",
        to_date: "2026-12-02",
        leave_type: "P",
        session: "Buổi sáng",
        reason: "Trùng buổi sáng",
      })
    );
    expect(res.status).toBe(409);
    expect(mockSaveLeaveRecord).not.toHaveBeenCalled();
  });

  it("should reject full-day (Cả ngày) leave with HTTP 409 when morning leave already exists on that date", async () => {
    const res = await POST(
      makePostRequest({
        employee_id: "emp-nv010",
        employee_code: "NV010",
        from_date: "2026-12-02",
        to_date: "2026-12-02",
        leave_type: "P",
        session: "Cả ngày",
        reason: "Nghỉ cả ngày",
      })
    );
    expect(res.status).toBe(409);
    expect(mockSaveLeaveRecord).not.toHaveBeenCalled();
  });

  it("should allow afternoon (Buổi chiều) leave on the same day when only morning (Buổi sáng) exists", async () => {
    const res = await POST(
      makePostRequest({
        employee_id: "emp-nv010",
        employee_code: "NV010",
        from_date: "2026-12-02",
        to_date: "2026-12-02",
        leave_type: "P",
        session: "Buổi chiều",
        reason: "Nghỉ thêm buổi chiều",
      })
    );
    expect(res.status).toBe(200);
    expect(mockSaveLeaveRecord).toHaveBeenCalledTimes(1);
  });

  it("should allow updating the existing leave record when matching id is passed", async () => {
    const res = await POST(
      makePostRequest({
        id: "leave-existing-1",
        employee_id: "emp-nv010",
        employee_code: "NV010",
        from_date: "2026-12-02",
        to_date: "2026-12-02",
        leave_type: "P",
        session: "Buổi sáng",
        reason: "Cập nhật lý do",
      })
    );
    expect(res.status).toBe(200);
    expect(mockSaveLeaveRecord).toHaveBeenCalledTimes(1);
  });

  it("should allow new leave if previous leave on same slot was rejected", async () => {
    mockGetLeaveRecords.mockResolvedValue([{ ...existingMorningLeave, status: "rejected" }]);
    const res = await POST(
      makePostRequest({
        employee_id: "emp-nv010",
        employee_code: "NV010",
        from_date: "2026-12-02",
        to_date: "2026-12-02",
        leave_type: "P",
        session: "Buổi sáng",
        reason: "Gửi lại đơn mới",
      })
    );
    expect(res.status).toBe(200);
    expect(mockSaveLeaveRecord).toHaveBeenCalledTimes(1);
  });
});
