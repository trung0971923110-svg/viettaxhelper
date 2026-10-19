import { supabase, saveSalaryRecord, getSalaryHistory } from "../src/lib/ket-noi-supabase";

console.log("==========================================");
console.log("   KIỂM THỬ KHỞI TẠO SUPABASE CLIENT      ");
console.log("==========================================\n");

console.log("1. Kiểm tra instance client Supabase:");
if (supabase) {
  console.log("✅ Supabase client đã được khởi tạo thành công!");
} else {
  console.error("❌ Không thể khởi tạo Supabase client.");
}

console.log("\n2. Kiểm tra type và hàm tiện ích:");
console.log("- Hàm saveSalaryRecord:", typeof saveSalaryRecord === "function" ? "✅ Sẵn sàng" : "❌ Thiếu");
console.log("- Hàm getSalaryHistory:", typeof getSalaryHistory === "function" ? "✅ Sẵn sàng" : "❌ Thiếu");

console.log("\n==========================================");
console.log("   HOÀN TẤT KIỂM THỬ CLIENT               ");
console.log("==========================================");
