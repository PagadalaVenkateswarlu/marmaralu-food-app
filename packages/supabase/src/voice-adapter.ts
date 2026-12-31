export type VoiceLocale = 'te' | 'en' | 'hi';
export type VoiceMimeType = 'audio/webm' | 'audio/mpeg' | 'audio/mp4' | 'audio/aac' | 'audio/wav' | 'audio/ogg';

export interface VoiceSpeechResult {
  originalTranscript: string;
  provider: 'mock-speech' | 'azure-speech';
  model: string;
  characterCount: number;
}

export interface VoiceSpeechProvider {
  transcribe(input: {
    audioBytes: Uint8Array;
    mimeType: VoiceMimeType;
    language: VoiceLocale;
  }): Promise<VoiceSpeechResult>;
}

const supportedMimeTypes = new Set<VoiceMimeType>([
  'audio/webm',
  'audio/mpeg',
  'audio/mp4',
  'audio/aac',
  'audio/wav',
  'audio/ogg',
]);

export function validateVoiceUpload(input: {
  mimeType: string;
  sizeBytes: number;
  durationMs: number;
}): void {
  if (!supportedMimeTypes.has(input.mimeType as VoiceMimeType)) {
    throw Object.assign(new Error('Unsupported voice audio format.'), {
      code: 'unsupported_format',
    });
  }
  if (input.sizeBytes <= 0 || input.sizeBytes > 10485760) {
    throw Object.assign(new Error('Voice message exceeds the size limit.'), {
      code: 'oversized',
    });
  }
  if (input.durationMs <= 0 || input.durationMs > 120000) {
    throw Object.assign(new Error('Voice message exceeds the duration limit.'), {
      code: 'oversized',
    });
  }
}

export class MockVoiceSpeechProvider implements VoiceSpeechProvider {
  private readonly implementation: (input: {
    audioBytes: Uint8Array;
    mimeType: VoiceMimeType;
    language: VoiceLocale;
  }) => Promise<VoiceSpeechResult>;

  constructor(
    implementation: (input: {
      audioBytes: Uint8Array;
      mimeType: VoiceMimeType;
      language: VoiceLocale;
    }) => Promise<VoiceSpeechResult> = async (input) => ({
      originalTranscript: `[${input.language}] mock transcript`,
      provider: 'mock-speech',
      model: 'mock-speech-v1',
      characterCount: 0,
    }),
  ) {
    this.implementation = implementation;
  }

  async transcribe(input: {
    audioBytes: Uint8Array;
    mimeType: VoiceMimeType;
    language: VoiceLocale;
  }): Promise<VoiceSpeechResult> {
    validateVoiceUpload({
      mimeType: input.mimeType,
      sizeBytes: input.audioBytes.byteLength,
      durationMs: 1000,
    });
    return this.implementation(input);
  }
}
