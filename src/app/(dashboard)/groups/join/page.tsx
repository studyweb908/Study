"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { GlassCard } from "@/components/ui/glass-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import { groupsApi } from "@/lib/api";
import { PageShell } from "@/components/layout/page-shell";
import { TopBar } from "@/components/layout/top-bar";

function JoinForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const inviteCodeParam = params.get("code") ?? "";
  const [code, setCode] = useState(inviteCodeParam.toUpperCase());
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const autoJoinStarted = useRef(false);

  useEffect(() => {
    if (inviteCodeParam) setCode(inviteCodeParam.toUpperCase());
  }, [inviteCodeParam]);

  const joinWithCode = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim().toUpperCase();
      if (!trimmed) return;
      setLoading(true);
      setError("");
      try {
        const { group } = await groupsApi.join(trimmed);
        router.push(`/groups/${group._id}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not join");
        setLoading(false);
      }
    },
    [router]
  );

  const userId = user?.id;

  useEffect(() => {
    const fromLink = inviteCodeParam.trim();
    if (authLoading || !userId || !fromLink || autoJoinStarted.current) return;
    autoJoinStarted.current = true;
    void joinWithCode(fromLink);
  }, [authLoading, userId, inviteCodeParam, joinWithCode]);

  return (
    <GlassCard className="mx-auto w-full max-w-md p-5 sm:p-6">
      <h1 className="text-lg font-semibold text-foreground">Join study group</h1>
      <p className="mt-1 text-sm text-muted">
        {params.get("code")
          ? "Confirm the invite code below or wait while we add you to the group."
          : "Enter the invite code shared by your group admin."}
      </p>
      <Input
        className="mt-4 h-11 font-mono text-base uppercase tracking-widest sm:h-10 sm:text-sm"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        placeholder="INVITE CODE"
      />
      {error ? <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p> : null}
      <Button
        className="mt-4 h-11 w-full sm:h-10"
        disabled={loading || !code.trim()}
        onClick={() => void joinWithCode(code)}
      >
        {loading ? "Joining…" : "Join group"}
      </Button>
      <Link
        href="/groups"
        prefetch={false}
        className="mt-2 inline-flex min-h-10 w-full items-center justify-center text-sm font-medium text-muted underline-offset-4 transition hover:text-foreground hover:underline"
      >
        Back to groups
      </Link>
    </GlassCard>
  );
}

export default function JoinGroupPage() {
  return (
    <Suspense
      fallback={
        <PageShell inset>
          <p className="text-sm text-muted">Loading…</p>
        </PageShell>
      }
    >
      <PageShell
        inset
        header={
          <TopBar title="Join group" subtitle="Enter an invite code from your study group" />
        }
      >
        <div className="flex justify-center py-2 sm:py-4">
          <JoinForm />
        </div>
      </PageShell>
    </Suspense>
  );
}
