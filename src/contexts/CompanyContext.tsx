import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { COMPANY_ID, COMPANY_NAME } from '@/lib/companyConfig';

interface CompanyContextValue {
  activeCompanyId: string;
  activeCompanyName: string;
  liveConnected: boolean;
  setLiveConnected: (connected: boolean) => void;
}

const CompanyContext = createContext<CompanyContextValue | undefined>(undefined);

export function CompanyProvider({ children }: { children: ReactNode }) {
  const [liveConnected, setLiveConnected] = useState(false);

  const value = useMemo<CompanyContextValue>(
    () => ({
      activeCompanyId: COMPANY_ID,
      activeCompanyName: COMPANY_NAME,
      liveConnected,
      setLiveConnected,
    }),
    [liveConnected]
  );

  return <CompanyContext.Provider value={value}>{children}</CompanyContext.Provider>;
}

export function useCompany() {
  const ctx = useContext(CompanyContext);
  if (!ctx) {
    throw new Error('useCompany must be used within a CompanyProvider');
  }
  return ctx;
}
