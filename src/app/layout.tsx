import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import Header from "@/components/layout/header";
import Footer from "@/components/layout/footer";
import PWARegister from "@/components/shared/pwa-register";
import AIChatBox from "@/components/shared/ai-chat-box";
import MobileBottomNav from "@/components/mobile/mobile-bottom-nav";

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
        <main className="flex-1 flex flex-col w-full max-w-7xl xl:max-w-[1680px] 2xl:max-w-[1680px] 3xl:max-w-[1680px] mx-auto p-3 sm:p-5 lg:p-6 2xl:px-8">
          {children}
        </main>
        <Footer />
        <AIChatBox />
        <MobileBottomNav />
      </body>
    </html>
  );
}
