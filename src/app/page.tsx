import { redirect } from "next/navigation";

/**
 * Trang chủ hệ thống VietTaxHelper & ERP 2026:
 * Tự động chuyển hướng người dùng thẳng vào Trung tâm Bảng lương (/bang-luong-hang-loat).
 */
export default function HomePage() {
  redirect("/bang-luong-hang-loat");
}
