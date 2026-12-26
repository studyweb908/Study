"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { isSameHeaderElement } from "@/components/layout/header-equality";
import { useSetPageHeader } from "@/components/layout/page-header-context";
import { NotificationPermissionBanner } from "@/components/providers/notification-provider";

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
        "flex h-full min-h-0 w-full min-w-0 flex-col",
        !scrollBody && "pb-[calc(4.35rem+env(safe-area-inset-bottom))] md:pb-0",
        className
      )}
    >
      <div
        className={cn(
          "min-h-0 w-full min-w-0 flex-1",
          scrollBody
            ? "scrollbar-thin overflow-x-hidden overflow-y-auto overscroll-contain scroll-pb-[calc(5rem+env(safe-area-inset-bottom))] md:scroll-pb-6"
            : "flex flex-col overflow-hidden",
          inset && "px-2.5 py-2 sm:px-5 sm:py-3.5",
          bodyClassName,
          scrollBody &&
            (inset
              ? "pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-6"
              : "pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-5")
        )}
      >
        {scrollBody ? <NotificationPermissionBanner /> : null}
        {children}
      </div>
    </div>
  );
}
