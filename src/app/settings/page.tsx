"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/use-auth";
import { CircleNotch } from "@phosphor-icons/react";

export default function SettingsRedirectPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!authLoading) {
      if (!user) {
        router.replace("/dang-nhap");
      } else {
        router.replace("/?open_settings=1");
      }
    }
  }, [authLoading, user, router]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3 px-4">
      <CircleNotch size={32} weight="bold" className="text-emerald-600 animate-spin" />
      <p className="text-xs text-slate-500 font-medium">Đang mở cài đặt tài khoản...</p>
    </div>
  );
}
