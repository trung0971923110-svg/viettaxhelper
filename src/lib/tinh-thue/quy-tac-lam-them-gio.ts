import { OvertimeHours } from '../../types/tien-luong';

export function calculateOvertimeIncome(hourlyRate: number, otHours: OvertimeHours) {
  // Normal day OT: 150% pay
  const normalOT = otHours.normalDay * hourlyRate * 1.5;
  // Weekend OT: 200% pay
  const weekendOT = otHours.weekend * hourlyRate * 2.0;
  // Holiday OT: 300% pay
  const holidayOT = otHours.holiday * hourlyRate * 3.0;

  const totalOT = normalOT + weekendOT + holidayOT;

  // In 2026, 100% of overtime/night work income is fully exempt from PIT
  return {
    totalOT: Math.round(totalOT),
    exemptAmount: Math.round(totalOT),
    taxableAmount: 0
  };
}
