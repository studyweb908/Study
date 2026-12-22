"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { PageShell } from "@/components/layout/page-shell";
import { GroupDashboard } from "@/components/groups/group-dashboard";

export default function GroupDetailPage() {
  const params = useParams();
  const id = params.id as string;

  return (
    <PageShell
      inset
      scrollBody
      header={
        <Link
          href="/groups"
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-1.5 text-xs font-medium text-muted transition hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
          All study groups
        </Link>
      }
    >
      <GroupDashboard groupId={id} />
    </PageShell>
  );
}
