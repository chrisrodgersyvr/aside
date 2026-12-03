import { serverEnv } from "@cap/env";
import { isLocalWhisperConfigured } from "@/lib/whisper-local";

// Batch transcription (captions, edit transcript, search) runs when either
// AssemblyAI or the local whisper.cpp engine is configured.
export const isBatchTranscriptionConfigured = () =>
	isLocalWhisperConfigured() || Boolean(serverEnv().ASSEMBLY_API_KEY);
