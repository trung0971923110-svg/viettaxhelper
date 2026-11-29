"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Buildings,
  Folder,
  FolderOpen,
  User,
  UserFocus,
  CaretRight,
  CaretDown,
  MagnifyingGlass,
  ArrowsClockwise,
  X,
  UsersThree,
  CaretDoubleLeft,
  CaretDoubleRight,
} from "@phosphor-icons/react";
import { CompanyEmployee } from "@/types/cham-cong";
import { formatFullName } from "@/lib/tien-ich/dinh-dang-ho-ten";

export interface AttendanceDepartmentItem {
  id: string;
  name: string;
  code?: string;
}

export interface AttendanceEmployeeTreeProps {
  employees: CompanyEmployee[];
  departments?: AttendanceDepartmentItem[];
  selectedEmployeeId: string | null;
  selectedDept: string | null;
  onSelectEmployee: (emp: CompanyEmployee) => void;
  onSelectDepartment: (deptName: string) => void;
  onSelectAll: () => void;
  onRefresh?: () => void | Promise<void>;
  isRefreshing?: boolean;
  className?: string;
  title?: string;
  isAdmin?: boolean;
  searchPlaceholder?: string;
  employeeAlertMap?: Record<string, { status: "error" | "warning" | "ok"; text?: string }>;
  isCollapsible?: boolean;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

// 4 phòng ban tiêu chuẩn doanh nghiệp
const DEFAULT_ERP_DEPARTMENTS: AttendanceDepartmentItem[] = [
  { id: "dept-tech", name: "Phòng Kỹ Thuật", code: "TECH" },
  { id: "dept-sales", name: "Phòng Kinh Doanh", code: "KD" },
  { id: "dept-acc", name: "Phòng Kế Toán - Tài Chính", code: "KT" },
  { id: "dept-hr", name: "Phòng Hành Chính - Nhân Sự", code: "HC" },
];

export default function AttendanceEmployeeTree({
  employees,
  departments,
  selectedEmployeeId,
  selectedDept,
  onSelectEmployee,
  onSelectDepartment,
  onSelectAll,
  onRefresh,
  isRefreshing = false,
  className = "",
  title = "Cơ Cấu Nhân Sự",
  isAdmin = true,
  searchPlaceholder = "Lọc phòng ban...",
  employeeAlertMap,
  isCollapsible = false,
  isCollapsed = false,
  onToggleCollapse,
}: AttendanceEmployeeTreeProps) {
  const [treeSearch, setTreeSearch] = useState("");
  const [expandedNodes, setExpandedNodes] = useState<Record<string, boolean>>({
    root: true,
    "dept-tech": true,
    "dept-sales": true,
    "dept-acc": true,
    "dept-hr": true,
  });

  // Lọc bỏ Super Admin và tài khoản hệ thống
  const validEmployees = useMemo(() => {
    return employees.filter((e) => {
      const r = String(e.role || "").toUpperCase();
      return r !== "SUPER_ADMIN" && e.username !== "admin" && e.employee_code !== "ADMIN01";
    });
  }, [employees]);

  // Gom danh sách phòng ban: mặc định + từ DB + các phòng ban thực tế từ nhân viên
  const allDepartments = useMemo(() => {
    const list: AttendanceDepartmentItem[] = [];
    const addedNames = new Set<string>();

    if (!isAdmin) {
      const userDepts: AttendanceDepartmentItem[] = [];
      validEmployees.forEach((e) => {
        if (e.department) {
          const norm = e.department.trim().toLowerCase();
          if (!addedNames.has(norm)) {
            addedNames.add(norm);
            userDepts.push({
              id: `dept-${norm.replace(/[^a-z0-9]/gi, "-")}`,
              name: e.department.trim(),
              code: e.department.trim().slice(0, 3).toUpperCase(),
            });
          }
        }
      });
      return userDepts.length > 0 ? userDepts : DEFAULT_ERP_DEPARTMENTS.slice(0, 1);
    }

    const baseList = departments && departments.length > 0 ? departments : DEFAULT_ERP_DEPARTMENTS;
    baseList.forEach((d) => {
      const norm = d.name.trim().toLowerCase();
      if (!addedNames.has(norm)) {
        addedNames.add(norm);
        list.push(d);
      }
    });

    // Thêm các phòng ban khác nếu nhân viên có gán phòng ban ngoài danh mục
    validEmployees.forEach((e) => {
      if (e.department) {
        const norm = e.department.trim().toLowerCase();
        if (!addedNames.has(norm)) {
          addedNames.add(norm);
          list.push({
            id: `dept-${norm.replace(/[^a-z0-9]/gi, "-")}`,
            name: e.department.trim(),
            code: e.department.trim().slice(0, 3).toUpperCase(),
          });
        }
      }
    });

    return list;
  }, [departments, validEmployees, isAdmin]);

  // Tự động mở các nhánh phòng ban khi lọc phòng ban
  useEffect(() => {
    if (treeSearch.trim()) {
      const q = treeSearch.toLowerCase().trim();
      const newExpanded: Record<string, boolean> = { root: true };
      allDepartments.forEach((dept) => {
        const deptMatches =
          dept.name.toLowerCase().includes(q) ||
          (dept.code || "").toLowerCase().includes(q);
        if (deptMatches) {
          newExpanded[dept.id] = true;
        }
      });
      setExpandedNodes((prev) => ({ ...prev, ...newExpanded }));
    }
  }, [treeSearch, allDepartments]);

  // Nhánh Chưa phân bổ (nhân viên không có phòng ban)
  const unassignedEmps = useMemo(() => {
    return validEmployees.filter((e) => {
      if (!e.department || !e.department.trim()) return true;
      const norm = e.department.trim().toLowerCase();
      return !allDepartments.some((d) => d.name.trim().toLowerCase() === norm);
    });
  }, [validEmployees, allDepartments]);

  const isAllSelected = selectedEmployeeId === null && selectedDept === null;

  if (!isAdmin) {
    return null;
  }

  // TRẠNG THÁI THU GỌN: THANH ĐỨNG SLIM (W-12) GIẢI PHÓNG CHIỀU NGANG CHO BẢNG LƯƠNG
  if (isCollapsible && isCollapsed) {
    return (
      <div
        className={`bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs py-3 px-1.5 flex flex-col items-center gap-3 w-12 shrink-0 transition-all ${className}`}
      >
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label="Mở rộng Cây cơ cấu phòng ban & nhân sự"
          title="Mở rộng Cây cơ cấu phòng ban & nhân sự"
          className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-all cursor-pointer shadow-2xs active:scale-95 shrink-0"
        >
          <CaretDoubleRight size={16} weight="bold" />
        </button>
        <div className="w-5 h-px bg-slate-200 dark:bg-slate-700" />
        <button
          type="button"
          onClick={onSelectAll}
          aria-label={`Toàn bộ nhân sự (${validEmployees.length})`}
          title={`Toàn bộ nhân sự (${validEmployees.length})`}
          className={`p-2 rounded-xl transition-all cursor-pointer ${
            isAllSelected
              ? "bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold"
              : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          }`}
        >
          <Buildings size={16} weight="duotone" />
        </button>
        <div
          className="text-[10px] font-bold text-slate-400 dark:text-slate-500 select-none tracking-widest uppercase my-auto"
          style={{ writingMode: "vertical-rl" }}
        >
          Cơ cấu ({validEmployees.length})
        </div>
      </div>
    );
  }

  return (
    <div
      className={`bg-white dark:bg-slate-850 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-2xs flex flex-col overflow-hidden ${className}`}
    >
      {/* Ô tìm kiếm & Refresh trên đầu cây danh mục */}
      <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 bg-slate-50/70 dark:bg-slate-850/60 shrink-0">
        <div className="relative flex-1">
          <MagnifyingGlass
            size={14}
            weight="duotone"
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            placeholder={searchPlaceholder}
            value={treeSearch}
            onChange={(e) => setTreeSearch(e.target.value)}
            className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
          />
          {treeSearch && (
            <button
              type="button"
              onClick={() => setTreeSearch("")}
              aria-label="Xóa nội dung tìm kiếm"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5 rounded-full"
            >
              <X size={12} />
            </button>
          )}
        </div>
        <button
          type="button"
          aria-label="Làm mới hiển thị cây cơ cấu tổ chức"
          title="Làm mới hiển thị cây cơ cấu tổ chức (Refresh)"
          onClick={() => {
            if (onRefresh) onRefresh();
          }}
          disabled={isRefreshing}
          className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-xs active:scale-95 disabled:opacity-60 shrink-0"
        >
          <ArrowsClockwise
            size={15}
            weight="duotone"
            className={`transition-transform duration-500 ${
              isRefreshing ? "animate-spin text-blue-600 dark:text-blue-400" : "text-slate-600 dark:text-slate-300"
            }`}
          />
        </button>
        {isCollapsible && onToggleCollapse && (
          <button
            type="button"
            aria-label="Thu gọn Cây danh mục"
            title="Thu gọn Cây danh mục (Mở rộng toàn màn hình bảng lương)"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-750 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 transition-all cursor-pointer shadow-xs active:scale-95 shrink-0"
          >
            <CaretDoubleLeft size={15} weight="bold" />
          </button>
        )}
      </div>

      {/* Cây danh mục (Tree View) */}
      <div className="flex-1 p-2.5 overflow-y-auto text-xs space-y-1 select-none font-sans scrollbar-thin max-h-[680px] 2xl:max-h-[780px] 3xl:max-h-[880px]">
        {/* Gốc: Toàn bộ nhân sự */}
        <div>
          <div
            onClick={() => {
              setExpandedNodes((prev) => ({ ...prev, root: !prev.root }));
              onSelectAll();
            }}
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
              isAllSelected && !treeSearch
                ? "bg-blue-50 dark:bg-blue-900/30 font-semibold text-blue-700 dark:text-blue-300 shadow-xs"
                : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200 font-medium"
            }`}
          >
            <span
              onClick={(e) => {
                e.stopPropagation();
                setExpandedNodes((prev) => ({ ...prev, root: !prev.root }));
              }}
              className="p-0.5 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 rounded"
            >
              {expandedNodes["root"] ? (
                <CaretDown size={12} weight="bold" />
              ) : (
                <CaretRight size={12} weight="bold" />
              )}
            </span>
            <Buildings size={16} weight="duotone" className="text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="truncate">{isAdmin ? "Toàn bộ nhân sự" : "Hồ sơ của tôi"}</span>
            <span className="ml-auto text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
              {validEmployees.length}
            </span>
          </div>

          {/* Các nhánh phòng ban con */}
          {expandedNodes["root"] && (
            <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800 space-y-1 mt-1">
              {allDepartments.map((dept) => {
                const deptEmps = validEmployees.filter(
                  (e) => (e.department || "").trim().toLowerCase() === dept.name.trim().toLowerCase()
                );

                // Lọc theo từ khóa phòng ban hoặc tên / mã nhân viên bên trong
                const searchQ = treeSearch.toLowerCase().trim();
                const deptOwnMatches =
                  !searchQ ||
                  dept.name.toLowerCase().includes(searchQ) ||
                  (dept.code || "").toLowerCase().includes(searchQ);
                const matchingEmps = searchQ
                  ? deptEmps.filter(
                      (e) =>
                        (e.full_name || "").toLowerCase().includes(searchQ) ||
                        (e.employee_code || "").toLowerCase().includes(searchQ) ||
                        (e.attendance_code || "").toLowerCase().includes(searchQ)
                    )
                  : deptEmps;
                const deptMatches = deptOwnMatches || matchingEmps.length > 0;
                const visibleDeptEmps = searchQ && !deptOwnMatches ? matchingEmps : deptEmps;

                // Nếu có tìm kiếm mà phòng ban lẫn nhân viên đều không khớp thì ẩn
                if (!deptMatches) {
                  return null;
                }

                const isDeptExpanded = searchQ ? true : (expandedNodes[dept.id] ?? true);
                const isDeptSelected =
                  selectedDept?.trim().toLowerCase() === dept.name.trim().toLowerCase() &&
                  selectedEmployeeId === null;

                return (
                  <div key={dept.id}>
                    {/* Header Phòng ban */}
                    <div
                      onClick={() => {
                        onSelectDepartment(dept.name);
                      }}
                      className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer transition-all ${
                        isDeptSelected
                          ? "bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 font-semibold border-l-2 border-blue-600 rounded-l-none"
                          : deptEmps.length === 0
                          ? "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-400 dark:text-slate-500 opacity-60 hover:opacity-100"
                          : "hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300"
                      }`}
                    >
                      <span
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedNodes((prev) => ({ ...prev, [dept.id]: !prev[dept.id] }));
                        }}
                        className="p-0.5 hover:bg-slate-200/50 dark:hover:bg-slate-700/50 rounded"
                      >
                        {isDeptExpanded ? (
                          <CaretDown size={11} weight="bold" />
                        ) : (
                          <CaretRight size={11} weight="bold" />
                        )}
                      </span>
                      <Buildings size={15} weight={isDeptSelected ? "fill" : "duotone"} className={isDeptSelected ? "text-blue-600 dark:text-blue-400 shrink-0" : "text-slate-400 dark:text-slate-500 shrink-0"} />
                      <span className="truncate">{dept.name}</span>
                      <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {deptEmps.length}
                      </span>
                    </div>

                    {/* Danh sách nhân viên trong phòng */}
                    {isDeptExpanded && (
                      <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800/80 space-y-0.5 mt-0.5">
                        {visibleDeptEmps.length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic py-1 px-2">Chưa có nhân viên</p>
                        ) : (
                          visibleDeptEmps.map((emp) => {
                            const isEmpActive =
                              selectedEmployeeId === emp.id ||
                              (emp.employee_code &&
                                selectedEmployeeId?.toLowerCase() === emp.employee_code.toLowerCase());
                            return (
                              <div
                                key={emp.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onSelectEmployee(emp);
                                }}
                                className={`flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer transition-all ${
                                  isEmpActive
                                    ? "bg-blue-600 text-white font-medium shadow-xs"
                                    : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                }`}
                              >
                                <User
                                  size={13}
                                  weight="duotone"
                                  className={isEmpActive ? "text-white shrink-0" : "text-slate-400 shrink-0"}
                                />
                                <span className="truncate flex-1">
                                  {emp.employee_code || "NV"} - {formatFullName(emp.full_name)}
                                </span>
                                {emp.face_data && (
                                  <span title="Đã đăng ký FaceID chính chủ" className="shrink-0 flex items-center">
                                    <UserFocus
                                      size={13}
                                      weight="bold"
                                      className={isEmpActive ? "text-emerald-200" : "text-emerald-600 dark:text-emerald-400"}
                                    />
                                  </span>
                                )}
                                {(() => {
                                  const alert =
                                    employeeAlertMap?.[emp.id] ||
                                    (emp.employee_code ? employeeAlertMap?.[emp.employee_code] : undefined) ||
                                    { status: "ok" as const, text: "Chấm công đầy đủ" };
                                  return (
                                    <span
                                      className={`w-2 h-2 rounded-full shrink-0 ${
                                        alert.status === "error"
                                          ? "bg-rose-500 ring-2 ring-rose-200 dark:ring-rose-950"
                                          : alert.status === "warning"
                                          ? "bg-amber-400 ring-2 ring-amber-200 dark:ring-amber-950"
                                          : isEmpActive
                                          ? "bg-emerald-300 ring-2 ring-white shadow-xs"
                                          : "bg-emerald-500"
                                      }`}
                                      title={alert.text}
                                    />
                                  );
                                })()}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Nhân sự chưa phân bổ phòng ban (nếu có) */}
              {(() => {
                const searchQ = treeSearch.toLowerCase().trim();
                const unassignedMatchesGroup =
                  !searchQ || "chưa phân bổ".includes(searchQ) || "khác".includes(searchQ);
                const visibleUnassignedEmps = searchQ && !unassignedMatchesGroup
                  ? unassignedEmps.filter(
                      (e) =>
                        (e.full_name || "").toLowerCase().includes(searchQ) ||
                        (e.employee_code || "").toLowerCase().includes(searchQ) ||
                        (e.attendance_code || "").toLowerCase().includes(searchQ)
                    )
                  : unassignedEmps;
                if (visibleUnassignedEmps.length === 0) return null;
                return (
                <div>
                  <div
                    onClick={() => {
                      onSelectDepartment("Chưa phân bổ");
                    }}
                    className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-400"
                  >
                    <UsersThree size={15} weight="duotone" className="text-slate-400 shrink-0" />
                    <span className="truncate italic">Chưa phân bổ / Khác</span>
                    <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">
                      {visibleUnassignedEmps.length}
                    </span>
                  </div>
                  <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800/80 space-y-0.5 mt-0.5">
                    {visibleUnassignedEmps.map((emp) => {
                      const isEmpActive = selectedEmployeeId === emp.id;
                      return (
                        <div
                          key={emp.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEmployee(emp);
                          }}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer transition-all ${
                            isEmpActive
                              ? "bg-blue-600 text-white font-medium shadow-xs"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          <User
                            size={13}
                            weight="duotone"
                            className={isEmpActive ? "text-white shrink-0" : "text-slate-400 shrink-0"}
                          />
                          <span className="truncate flex-1">
                            {emp.employee_code || "NV"} - {formatFullName(emp.full_name)}
                          </span>
                          {emp.face_data && (
                            <span title="Đã đăng ký FaceID chính chủ" className="shrink-0 flex items-center">
                              <UserFocus
                                size={13}
                                weight="bold"
                                className={isEmpActive ? "text-emerald-200" : "text-emerald-600 dark:text-emerald-400"}
                              />
                            </span>
                          )}
                          {(() => {
                            const alert =
                              employeeAlertMap?.[emp.id] ||
                              (emp.employee_code ? employeeAlertMap?.[emp.employee_code] : undefined) ||
                              { status: "ok" as const, text: "Chấm công đầy đủ" };
                            return (
                              <span
                                className={`w-2 h-2 rounded-full shrink-0 ${
                                  alert.status === "error"
                                    ? "bg-rose-500 ring-2 ring-rose-200 dark:ring-rose-950"
                                    : alert.status === "warning"
                                    ? "bg-amber-400 ring-2 ring-amber-200 dark:ring-amber-950"
                                    : isEmpActive
                                    ? "bg-emerald-300 ring-2 ring-white shadow-xs"
                                    : "bg-emerald-500"
                                }`}
                                title={alert.text}
                              />
                            );
                          })()}
                        </div>
                      );
                    })}
                  </div>
                </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* Footer nhỏ tóm tắt bộ lọc đang chọn */}
      <div className="py-2.5 px-3 border-t border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 text-[11px] flex items-center justify-between rounded-b-2xl shrink-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0"></span>
          <span className="text-slate-500 dark:text-slate-400 font-normal">Đang xem:</span>
          {selectedEmployeeId ? (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-blue-100/80 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold text-[10px] truncate">
              1 nhân viên
            </span>
          ) : selectedDept ? (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-100/80 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-semibold text-[10px] truncate">
              {selectedDept}
            </span>
          ) : (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-[10px] shadow-2xs">
              Toàn bộ nhân sự ({validEmployees.length})
            </span>
          )}
        </div>
        {(!isAllSelected || treeSearch) && (
          <button
            type="button"
            onClick={() => {
              setTreeSearch("");
              onSelectAll();
            }}
            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer font-medium ml-1.5 shrink-0 px-1.5 py-0.5 rounded hover:bg-blue-50 dark:hover:bg-blue-950/50"
          >
            Đặt lại
          </button>
        )}
      </div>
    </div>
  );
}
