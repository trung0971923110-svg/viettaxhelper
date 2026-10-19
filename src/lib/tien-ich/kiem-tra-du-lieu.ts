import { z } from 'zod';

export const SalaryInputSchema = z.object({
  amount: z.number().min(0, "Amount must be positive"),
  direction: z.enum(['gross-to-net', 'net-to-gross']),
  region: z.enum(['I', 'II', 'III', 'IV']),
  dependents: z.number().min(0).int(),
  period: z.enum(['H1_2026', 'H2_2026']).optional()
});
