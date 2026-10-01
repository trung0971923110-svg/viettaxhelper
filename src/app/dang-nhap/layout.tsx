import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Đăng nhập & Đăng ký | VietTaxHelper",
  description:
    "Đăng nhập hoặc đăng ký tài khoản VietTaxHelper để đồng bộ đám mây dữ liệu tính thuế TNCN, bảng lương và kế hoạch tài chính cá nhân.",
};

export default function DangNhapLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
