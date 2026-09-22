import { TaxBracketDetail } from '../../types/salary';
import { TAX_BRACKETS } from './constants';

export function calculateProgressiveTax(taxableIncome: number): { totalTax: number, brackets: TaxBracketDetail[] } {
  if (taxableIncome <= 0) {
    return { totalTax: 0, brackets: [] };
  }

  const brackets: TaxBracketDetail[] = [];
  
  // Calculate tax per bracket
  let remainingTaxable = taxableIncome;
  let totalTax = 0;
  
  for (let i = 0; i < TAX_BRACKETS.length; i++) {
    const bracket = TAX_BRACKETS[i];
    const bracketMin = bracket.min;
    const bracketMax = bracket.max;
    
    if (taxableIncome > bracketMin) {
      const taxableInThisBracket = Math.min(taxableIncome, bracketMax) - bracketMin;
      const taxAmount = Math.round(taxableInThisBracket * bracket.rate);
      
      brackets.push({
        bracket: i + 1,
        rate: bracket.rate,
        taxableInBracket: taxableInThisBracket,
        taxAmount: taxAmount
      });
      
      totalTax += taxAmount;
    }
  }

  return { totalTax, brackets };
}
