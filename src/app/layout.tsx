import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/bo-cuc/dau-trang";
import Footer from "@/components/bo-cuc/chan-trang";
import MainContainer from "@/components/bo-cuc/khung-chua-chinh";
import PWARegister from "@/components/dung-chung/dang-ky-pwa";
import AIChatBox from "@/components/dung-chung/hop-chat-ai";
import MobileBottomNav from "@/components/di-dong/thanh-dieu-huong-duoi";

const inter = Inter({ subsets: ["latin", "vietnamese"], display: "swap" });

export const viewport: Viewport = {
  themeColor: "#f8fafc",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "VietTaxHelper - Trợ lý Thuế TNCN & Lương Chuẩn 2026",
  description:
    "Tính lương Gross sang Net, Net sang Gross chuẩn xác nhất theo Luật Thuế 2026. Dự phòng thuế thu nhập cá nhân, tối ưu giảm trừ và quản lý tạm ứng lương an toàn.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "VietTaxHelper",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        {/* Khóa cố định chế độ sáng toàn hệ thống */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  localStorage.removeItem('theme');
                  localStorage.setItem('theme', 'light');
                  document.documentElement.classList.remove('dark');
                  document.documentElement.style.colorScheme = 'light';
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body
        className={`${inter.className} min-h-screen flex flex-col bg-slate-50 text-slate-900 transition-colors selection:bg-emerald-500 selection:text-white`}
      >
        <PWARegister />
        <Header />
        <MainContainer>{children}</MainContainer>
        <Footer />
        <AIChatBox />
        <MobileBottomNav />
      </body>
    </html>
  );
}
