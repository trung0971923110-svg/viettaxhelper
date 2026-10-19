"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/dung-xac-thuc";
import { CircleNotch } from "@phosphor-icons/react";
import SettingsCenterModal, { SettingsTabId } from "@/components/cai-dat/hop-thoai-trung-tam-cai-dat";

export default function SettingsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [modalOpen, setModalOpen] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/dang-nhap");
    }
  }, [authLoading, user, router]);

  const handleClose = () => {
    setModalOpen(false);
    router.back();
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center space-y-3 px-4">
        <CircleNotch size={32} weight="bold" className="text-blue-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Đang tải cài đặt tài khoản...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4">
      <SettingsCenterModal
        isOpen={modalOpen}
        onClose={handleClose}
        initialTab="general"
      />
    </div>
  );
}
