"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { TopBar } from "@/components/layout/top-bar";
import { PageShell } from "@/components/layout/page-shell";
import { FeatureErrorBoundary } from "@/components/ui/error-boundary";
import { VoiceTutorPane } from "@/components/voice-tutor/voice-tutor-pane";

function VoiceTutorContent() {
  const searchParams = useSearchParams();
  const queryWorkspaceId = searchParams.get("workspace") || "";

  return (
    <PageShell
      inset
      header={
        <TopBar
          title="Voice Tutor"
          subtitle="Spoken Q&A grounded in your workspaces with voice playback"
        />
      }
    >
      <FeatureErrorBoundary
        title="Voice Tutor encountered a display issue"
        description="Your other StudyWeb tools remain unaffected. Reload Voice Tutor to continue."
        resetLabel="Reload Voice Tutor"
      >
        <VoiceTutorPane queryWorkspaceId={queryWorkspaceId} />
      </FeatureErrorBoundary>
    </PageShell>
  );
}

export default function VoiceTutorPage() {
  return (
    <Suspense fallback={null}>
      <VoiceTutorContent />
    </Suspense>
  );
}
