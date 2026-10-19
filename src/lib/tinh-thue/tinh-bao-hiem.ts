import { Region, Period, InsuranceBreakdown } from '../../types/tien-luong';
import { getConfig } from './hang-so-thue';

export function calculateEmployeeInsurance(grossSalary: number, region: Region, period: Period): InsuranceBreakdown {
  const { insuranceConfig } = getConfig(period);
  
  const bhxhCap = insuranceConfig.insuranceCap;
  const bhytCap = insuranceConfig.insuranceCap;
  const bhtnCap = insuranceConfig.bhtnCap[region];
  
  const bhxhBase = Math.min(grossSalary, bhxhCap);
  const bhytBase = Math.min(grossSalary, bhytCap);
  const bhtnBase = Math.min(grossSalary, bhtnCap);
  
  const bhxh = Math.round(bhxhBase * insuranceConfig.employeeRates.bhxh);
  const bhyt = Math.round(bhytBase * insuranceConfig.employeeRates.bhyt);
  const bhtn = Math.round(bhtnBase * insuranceConfig.employeeRates.bhtn);
  
  return {
    bhxh,
    bhyt,
    bhtn,
    total: bhxh + bhyt + bhtn,
    baseSalaryForInsurance: bhxhBase // usually BHXH base is referenced
  };
}

export function calculateEmployerInsurance(grossSalary: number, region: Region, period: Period): InsuranceBreakdown {
  const { insuranceConfig } = getConfig(period);
  
  const bhxhCap = insuranceConfig.insuranceCap;
  const bhytCap = insuranceConfig.insuranceCap;
  const bhtnCap = insuranceConfig.bhtnCap[region];
  
  const bhxhBase = Math.min(grossSalary, bhxhCap);
  const bhytBase = Math.min(grossSalary, bhytCap);
  const bhtnBase = Math.min(grossSalary, bhtnCap);
  
  const bhxh = Math.round(bhxhBase * insuranceConfig.employerRates.bhxh);
  const bhyt = Math.round(bhytBase * insuranceConfig.employerRates.bhyt);
  const bhtn = Math.round(bhtnBase * insuranceConfig.employerRates.bhtn);
  
  return {
    bhxh,
    bhyt,
    bhtn,
    total: bhxh + bhyt + bhtn,
    baseSalaryForInsurance: bhxhBase
  };
}
