import { redirect } from "next/navigation";

export default function DonXinNghiRedirectPage() {
  redirect("/cham-cong?tab=cham-cong-vang");
}
