export const HANDS_FREE_SILENCE_MS = 1600;
export const HANDS_FREE_MIN_ELAPSED_MS = 1500;
export const HANDS_FREE_RESUME_DELAY_MS = 350;

export function shouldAutoSubmitSpeech(input: {
  continuousMode: boolean;
  isListening: boolean;
  isAsking: boolean;
  elapsedMs: number;
  silentMs: number;
  hasSpeechActivity: boolean;
  liveTranscript: string;
}): boolean {
  if (!input.continuousMode || !input.isListening || input.isAsking) return false;
  if (input.elapsedMs < HANDS_FREE_MIN_ELAPSED_MS) return false;
  if (input.silentMs < HANDS_FREE_SILENCE_MS) return false;
  const cleaned = input.liveTranscript.trim();
  return input.hasSpeechActivity || cleaned.split(/\s+/).filter(Boolean).length >= 2;
}

export function canResumeHandsFreeListening(input: {
  continuousMode: boolean;
  mounted: boolean;
  isAsking: boolean;
  isListening: boolean;
  hasError: boolean;
}): boolean {
  return (
    input.continuousMode &&
    input.mounted &&
    !input.isAsking &&
    !input.isListening &&
    !input.hasError
  );
}
