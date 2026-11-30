import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  devIndicators: false,
  allowedDevOrigins: [
    "viettaxhelper.website",
    "www.viettaxhelper.website",
    "*.viettaxhelper.website",
  ],
  serverExternalPackages: ["mssql", "tedious"],
  async rewrites() {
    return [
      { source: "/api/departments/:path*", destination: "/api/phong-ban/:path*" },
      { source: "/api/departments", destination: "/api/phong-ban" },
      { source: "/api/employees/:path*", destination: "/api/nhan-vien/:path*" },
      { source: "/api/employees", destination: "/api/nhan-vien" },
      { source: "/api/attendance/:path*", destination: "/api/cham-cong/:path*" },
      { source: "/api/attendance", destination: "/api/cham-cong" },
      { source: "/api/payroll/advances/:path*", destination: "/api/tam-ung/:path*" },
      { source: "/api/payroll/advances", destination: "/api/tam-ung" },
      { source: "/api/payroll/:path*", destination: "/api/bang-luong/:path*" },
      { source: "/api/payroll", destination: "/api/bang-luong" },
      { source: "/api/admin/:path*", destination: "/api/quan-tri/:path*" },
      { source: "/api/ai/:path*", destination: "/api/tri-tue-nhan-tao/:path*" },
      { source: "/api/auth/:path*", destination: "/api/xac-thuc/:path*" },
      { source: "/api/announcements", destination: "/api/thong-bao" },
      { source: "/api/tax-news", destination: "/api/tin-tuc-thue" },
      { source: "/api/user/:path*", destination: "/api/nguoi-dung/:path*" },
      { source: "/admin/:path*", destination: "/quan-tri/:path*" },
      { source: "/bang-luong", destination: "/bang-luong-hang-loat" },
      { source: "/phieu-luong", destination: "/bang-luong-hang-loat" },
      { source: "/settings", destination: "/cai-dat" },
    ];
  },
};

export default nextConfig;
