"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Buildings,
  Folder,
  FolderOpen,
  User,
  CaretRight,
  CaretDown,
  MagnifyingGlass,
  ArrowsClockwise,
  X,
  UsersThree,
} from "@phosphor-icons/react";
import { CompanyEmployee } from "@/types/attendance";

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

  // Tự động mở các nhánh phòng ban khi tìm kiếm
  useEffect(() => {
    if (treeSearch.trim()) {
      const q = treeSearch.toLowerCase();
      const newExpanded: Record<string, boolean> = { root: true };
      allDepartments.forEach((dept) => {
        const deptMatches = dept.name.toLowerCase().includes(q);
        const hasMatchingEmp = validEmployees.some(
          (e) =>
            (e.department || "").trim().toLowerCase() === dept.name.trim().toLowerCase() &&
            ((e.full_name || "").toLowerCase().includes(q) ||
              (e.employee_code || "").toLowerCase().includes(q) ||
              (e.position || "").toLowerCase().includes(q))
        );
        if (deptMatches || hasMatchingEmp) {
          newExpanded[dept.id] = true;
        }
      });
      setExpandedNodes((prev) => ({ ...prev, ...newExpanded }));
    }
  }, [treeSearch, allDepartments, validEmployees]);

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
            placeholder="Tìm nhân viên, bộ phận..."
            value={treeSearch}
            onChange={(e) => setTreeSearch(e.target.value)}
            className="w-full text-xs pl-8 pr-7 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-xs"
          />
          {treeSearch && (
            <button
              type="button"
              onClick={() => setTreeSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer p-0.5 rounded-full"
            >
              <X size={12} />
            </button>
          )}
        </div>
        <button
          type="button"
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
      </div>

      {/* Cây danh mục (Tree View) */}
      <div className="flex-1 p-2.5 overflow-y-auto text-xs space-y-1 select-none font-sans scrollbar-thin max-h-[680px]">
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

                // Lọc theo từ khóa tìm kiếm
                const searchQ = treeSearch.toLowerCase();
                const filteredEmps = deptEmps.filter((emp) => {
                  if (!searchQ) return true;
                  return (
                    (emp.full_name || "").toLowerCase().includes(searchQ) ||
                    (emp.employee_code || "").toLowerCase().includes(searchQ) ||
                    (emp.position || "").toLowerCase().includes(searchQ) ||
                    dept.name.toLowerCase().includes(searchQ)
                  );
                });

                // Nếu có tìm kiếm mà cả phòng và nhân viên đều không khớp thì ẩn
                if (searchQ && filteredEmps.length === 0 && !dept.name.toLowerCase().includes(searchQ)) {
                  return null;
                }

                const isDeptExpanded = expandedNodes[dept.id] ?? true;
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
                          ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-semibold border-l-2 border-amber-500 rounded-l-none"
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
                      {isDeptExpanded ? (
                        <FolderOpen size={15} weight="duotone" className="text-amber-500 shrink-0" />
                      ) : (
                        <Folder size={15} weight="duotone" className="text-amber-500 shrink-0" />
                      )}
                      <span className="truncate">{dept.name}</span>
                      <span className="ml-auto text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                        {deptEmps.length}
                      </span>
                    </div>

                    {/* Danh sách nhân viên trong phòng */}
                    {isDeptExpanded && (
                      <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800/80 space-y-0.5 mt-0.5">
                        {deptEmps.length === 0 ? (
                          <p className="text-[10px] text-slate-400 italic py-1 px-2">Chưa có nhân viên</p>
                        ) : (
                          filteredEmps.map((emp) => {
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
                                <span className="truncate">
                                  {emp.employee_code || "NV"} - {emp.full_name}
                                </span>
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
              {unassignedEmps.length > 0 && (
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
                      {unassignedEmps.length}
                    </span>
                  </div>
                  <div className="ml-3 pl-2 border-l border-slate-200 dark:border-slate-800/80 space-y-0.5 mt-0.5">
                    {unassignedEmps.map((emp) => {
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
                          <span className="truncate">
                            {emp.employee_code || "NV"} - {emp.full_name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer nhỏ tóm tắt bộ lọc đang chọn */}
      <div className="p-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
        <span className="truncate">
          {selectedEmployeeId ? (
            <span className="text-blue-600 dark:text-blue-400 font-medium">Đang chọn: 1 NV</span>
          ) : selectedDept ? (
            <span className="text-amber-600 dark:text-amber-400 font-medium">Lọc: {selectedDept}</span>
          ) : (
            <span>Tất cả nhân sự</span>
          )}
        </span>
        {(!isAllSelected || treeSearch) && (
          <button
            type="button"
            onClick={() => {
              setTreeSearch("");
              onSelectAll();
            }}
            className="text-[10px] text-blue-600 hover:underline cursor-pointer font-medium ml-1 shrink-0"
          >
            Đặt lại
          </button>
        )}
      </div>
    </div>
  );
}
