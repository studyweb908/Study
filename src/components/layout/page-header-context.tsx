"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { isSameHeaderElement } from "@/components/layout/header-equality";

type PageHeaderContextValue = {
  pageHeader: ReactNode;
  setPageHeader: (node: ReactNode) => void;
};

const PageHeaderValueContext = createContext<ReactNode | undefined>(undefined);
const PageHeaderSetterContext = createContext<((node: ReactNode) => void) | null>(null);

export function PageHeaderProvider({ children }: { children: ReactNode }) {
  const [pageHeader, setPageHeaderState] = useState<ReactNode>(null);

  const setPageHeader = useCallback((node: ReactNode) => {
    setPageHeaderState((prev) => (isSameHeaderElement(prev, node) ? prev : node));
  }, []);

  return (
    <PageHeaderSetterContext.Provider value={setPageHeader}>
      <PageHeaderValueContext.Provider value={pageHeader}>
        {children}
      </PageHeaderValueContext.Provider>
    </PageHeaderSetterContext.Provider>
  );
}

export function useSetPageHeader() {
  const setter = useContext(PageHeaderSetterContext);
  if (!setter) {
    throw new Error("useSetPageHeader must be used within PageHeaderProvider");
  }
  return setter;
}

export function usePageHeader(): PageHeaderContextValue {
  const pageHeader = useContext(PageHeaderValueContext);
  const setPageHeader = useContext(PageHeaderSetterContext);
  if (pageHeader === undefined || !setPageHeader) {
    throw new Error("usePageHeader must be used within PageHeaderProvider");
  }
  return { pageHeader, setPageHeader };
}

export function useOptionalPageHeader(): PageHeaderContextValue | null {
  const pageHeader = useContext(PageHeaderValueContext);
  const setPageHeader = useContext(PageHeaderSetterContext);
  if (pageHeader === undefined || !setPageHeader) return null;
  return { pageHeader, setPageHeader };
}
