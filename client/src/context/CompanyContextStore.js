import { createContext, useContext } from 'react';
import { COMPANY_INFO } from '../utils/companyInfo';

export const CompanyContext = createContext({
  company: COMPANY_INFO,
  rawCompany: null,
  refreshCompany: async () => {},
});

export function useCompanyInfo() {
  return useContext(CompanyContext);
}
