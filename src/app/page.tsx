import { redirect } from "next/navigation";

/**
 * Trang chủ hệ thống VietTaxHelper & ERP 2026:
 * Tự động chuyển hướng người dùng thẳng vào Trung tâm Quản trị Chấm công (/cham-cong).
 */
export default function HomePage() {
  redirect("/cham-cong");
}
