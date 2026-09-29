import { redirect } from "next/navigation";

export default async function QuanLyRedirectPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const tab = params?.tab || "nhan-su";
  redirect(`/quan-ly-nhan-su?tab=${tab}`);
}
