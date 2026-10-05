import { redirect } from "next/navigation";

export default function ChamCongVangRedirectPage() {
  redirect("/cham-cong?tab=cham-cong-vang");
}
