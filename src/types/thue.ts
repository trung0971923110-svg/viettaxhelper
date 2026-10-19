export interface TaxBracket {
  min: number;
  max: number;
  rate: number;
  quickDeduction: number; // so rut gon
}

export interface TaxConfig {
  brackets: TaxBracket[];
  personalDeduction: number;
  dependentDeduction: number;
}
