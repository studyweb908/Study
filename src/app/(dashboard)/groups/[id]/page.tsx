"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { TopBar } from "@/components/layout/top-bar";
import { GroupDashboard } from "@/components/groups/group-dashboard";

export default function GroupDetailPage() {
  const params = useParams();
  const id = params.id as string;

  return (
    <PageShell
      inset
      scrollBody
      header={
        <TopBar
          title="Study Room"
          subtitle="Live group sprint timer, cohort quiz challenges, and shared notes"
          action={
            <Link
              href="/groups"
              prefetch={false}
              className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-muted transition hover:text-foreground sm:min-h-9"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>
                <span className="hidden sm:inline">All </span>Groups
              </span>
            </Link>
          }
        />
      }
    >
      <GroupDashboard groupId={id} />
    </PageShell>
  );
}
