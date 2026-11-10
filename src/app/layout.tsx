import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/bo-cuc/dau-trang";
import Footer from "@/components/bo-cuc/chan-trang";
import MainContainer from "@/components/bo-cuc/khung-chua-chinh";
import PWARegister from "@/components/dung-chung/dang-ky-pwa";
import AIChatBox from "@/components/dung-chung/hop-chat-ai";
import MobileBottomNav from "@/components/di-dong/thanh-dieu-huong-duoi";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam-pro",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#f8fafc",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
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
        {/* Khởi tạo Theme tức thời chống giật sáng (Anti-FOUC Theme Initializer) */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('theme');
                  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
                  if (saved === 'dark' || (!saved && prefersDark) || (saved === 'system' && prefersDark)) {
                    document.documentElement.classList.add('dark');
                    document.documentElement.style.colorScheme = 'dark';
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.style.colorScheme = 'light';
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body
        className={`${beVietnamPro.variable} ${jetbrainsMono.variable} font-sans min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors selection:bg-emerald-500 selection:text-white`}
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
