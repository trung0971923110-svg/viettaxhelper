"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react";

export default function MobileBackHeader() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Không hiển thị trên trang chủ (Cổng tiện ích di động) hoặc trang đăng nhập
  if (
    !pathname ||
    pathname === "/" ||
    pathname === "/dang-nhap" ||
    pathname === "/login"
  ) {
    return null;
  }

  // Xác định tiêu đề động theo đường dẫn & query param
  let title = "VietTaxHelper";
  const tab = searchParams.get("tab");

  if (
    pathname.startsWith("/bang-luong") ||
    pathname.startsWith("/phieu-luong") ||
    pathname.startsWith("/payroll")
  ) {
    title = "Bảng Lương";
  } else if (pathname.startsWith("/cham-cong")) {
    if (tab === "cham-cong-vang" || tab === "don-tu") {
      title = "Đơn Xin Nghỉ & Giải Trình";
    } else if (tab === "tong-hop-bao-cao") {
      title = "Tổng Hợp Báo Cáo Công";
    } else if (tab === "sap-xep-lich-trinh") {
      title = "Lịch Trình Làm Việc";
    } else {
      title = "Chấm Công (Vào/Ra)";
    }
  } else if (pathname.startsWith("/tam-ung-luong")) {
    title = "Tạm Ứng Lương (EWA)";
  } else if (pathname.startsWith("/tinh-thue-tncn")) {
    title = "Tính Gross ⇄ Net";
  } else if (pathname.startsWith("/quan-ly-nhan-su") || pathname.startsWith("/quan-ly")) {
    title = "Thông Tin Cá Nhân";
  } else if (pathname.startsWith("/nhat-ky-thu-nhap")) {
    title = "Nhật Ký Thu Nhập";
  } else if (pathname.startsWith("/toi-uu-thue")) {
    if (tab === "dependents") {
      title = "Người Phụ Thuộc (NPT)";
    } else if (tab === "restructure") {
      title = "Thu Nhập Miễn Thuế";
    } else if (tab === "family") {
      title = "Thuế Gia Đình (Vợ/Chồng)";
    } else if (tab === "equalizer") {
      title = "Cân Bằng Thuế Năm";
    } else {
      title = "Tối Ưu Thuế TNCN";
    }
  } else if (pathname.startsWith("/du-phong-thue")) {
    title = "Dự Phòng Thuế";
  } else if (pathname.startsWith("/huong-dan/quyet-toan")) {
    title = "Quyết Toán & Hoàn Thuế";
  } else if (pathname.startsWith("/tro-ly-ai")) {
    title = "Trợ Lý Thuế AI 2026";
  } else if (pathname.startsWith("/thong-bao")) {
    title = "Bảng Tin & Thông Báo";
  } else if (pathname.startsWith("/huong-dan")) {
    title = "Khám Phá & Hướng Dẫn";
  } else if (pathname.startsWith("/cai-dat") || pathname.startsWith("/settings")) {
    title = "Cài Đặt Hệ Thống";
  } else if (pathname.startsWith("/thue-vang-lai")) {
    title = "Thuế Vãng Lai & Thời Vụ";
  } else if (pathname.startsWith("/he-thong")) {
    title = "Cấu Hình Hệ Thống";
  }

  return (
    <div className="block lg:hidden w-full pb-2.5 mb-3 border-b border-slate-200/90 dark:border-slate-800 select-none">
      <div className="flex items-center justify-between gap-2.5">
        {/* Nút Quay Lại dạng Icon Squircle tinh giản - Bỏ chữ "Trang chủ" theo yêu cầu người dùng */}
        <Link
          href="/"
          className="size-9 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-all active:scale-90 shrink-0"
          title="Quay lại"
          aria-label="Quay lại"
        >
          <ArrowLeft size={18} weight="bold" />
        </Link>

        {/* Tiêu đề trang căn giữa rõ ràng */}
        <div className="text-center flex-1 min-w-0 px-1">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
            {title}
          </h1>
        </div>

        {/* Spacer giữ cân xứng hai bên */}
        <div className="size-9 shrink-0" />
      </div>
    </div>
  );
}
