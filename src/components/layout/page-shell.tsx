"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { isSameHeaderElement } from "@/components/layout/header-equality";
import { useSetPageHeader } from "@/components/layout/page-header-context";

type PageShellProps = {
  header?: React.ReactNode;
  children: React.ReactNode;
  scrollBody?: boolean;
  inset?: boolean;
  className?: string;
  bodyClassName?: string;
};

export function PageShell({
  header,
  children,
  scrollBody = true,
  inset = false,
  className,
  bodyClassName,
}: PageShellProps) {
  const setPageHeader = useSetPageHeader();
  const lastHeaderRef = useRef<React.ReactNode>(undefined);

  useEffect(() => {
    const next = header ?? null;
    if (!isSameHeaderElement(lastHeaderRef.current, next)) {
      lastHeaderRef.current = next;
      setPageHeader(next);
    }
  }, [header, setPageHeader]);

  useEffect(() => {
    return () => {
      lastHeaderRef.current = undefined;
      setPageHeader(null);
    };
  }, [setPageHeader]);

  return (
    <div
      className={cn(
        "flex h-full min-h-0 w-full flex-col",
        !scrollBody && "pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0",
        className
      )}
    >
      <div
        className={cn(
          "min-h-0 w-full flex-1",
          scrollBody
            ? "scrollbar-thin overflow-y-auto overscroll-contain"
            : "flex flex-col overflow-hidden",
          inset && "px-3 py-2.5 sm:px-6 sm:py-4",
          bodyClassName,
          scrollBody &&
            (inset
              ? "pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-4"
              : "pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-0")
        )}
      >
        {children}
      </div>
    </div>
  );
}
