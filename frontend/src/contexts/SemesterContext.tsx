import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { semestersApi } from '../api';
import type { Semester } from '../types';

interface SemesterContextType {
  currentSemester: Semester | null;
  semesterId: number | null;
  semesters: Semester[];
  activateSemester: (id: number) => Promise<void>;
  refreshSemesters: () => void;
}

const SemesterContext = createContext<SemesterContextType | null>(null);

export function useSemester() {
  const ctx = useContext(SemesterContext);
  if (!ctx) throw new Error('useSemester must be used within SemesterProvider');
  return ctx;
}

export function SemesterProvider({ children }: { children: ReactNode }) {
  const [currentSemester, setCurrentSemester] = useState<Semester | null>(null);
  const [semesters, setSemesters] = useState<Semester[]>([]);

  const refreshSemesters = useCallback(() => {
    semestersApi.current().then(setCurrentSemester);
    semestersApi.list().then(setSemesters);
  }, []);

  useEffect(() => {
    refreshSemesters();
  }, [refreshSemesters]);

  const activateSemester = useCallback(async (id: number) => {
    await semestersApi.activate(id);
    refreshSemesters();
  }, [refreshSemesters]);

  return (
    <SemesterContext.Provider
      value={{
        currentSemester,
        semesterId: currentSemester?.id ?? null,
        semesters,
        activateSemester,
        refreshSemesters,
      }}
    >
      {children}
    </SemesterContext.Provider>
  );
}
