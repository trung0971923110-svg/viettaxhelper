"use client";

import { usePathname } from "next/navigation";

export default function MainContainer({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isFullScreenPage =
    pathname === "/quan-ly-nhan-su" || pathname.startsWith("/quan-ly-nhan-su");

  if (isFullScreenPage) {
    return (
      <main className="flex-1 flex flex-col w-full h-[calc(100dvh-65px)] sm:h-[calc(100dvh-69px)] overflow-hidden p-0 m-0">
        {children}
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col w-full mx-auto px-2.5 sm:px-4 lg:px-6 2xl:px-8 3xl:px-10 py-3 sm:py-4">
      {children}
    </main>
  );
}
