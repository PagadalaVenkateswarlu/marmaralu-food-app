import assert from 'node:assert/strict';
import test from 'node:test';

import {
  MockVoiceSpeechProvider,
  validateVoiceUpload,
} from './voice-adapter.ts';

test('voice uploads reject unsupported formats, oversized files and duration', () => {
  assert.throws(
    () => validateVoiceUpload({ mimeType: 'text/plain', sizeBytes: 100, durationMs: 1000 }),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'unsupported_format',
  );
  assert.throws(
    () => validateVoiceUpload({ mimeType: 'audio/webm', sizeBytes: 10485761, durationMs: 1000 }),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'oversized',
  );
  assert.throws(
    () => validateVoiceUpload({ mimeType: 'audio/webm', sizeBytes: 100, durationMs: 120001 }),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'oversized',
  );
});

test('mock speech provider exposes transcription and provider translation failures', async () => {
  const provider = new MockVoiceSpeechProvider(async () => {
    throw Object.assign(new Error('translation unavailable'), { code: 'translation_failed' });
  });
  await assert.rejects(
    provider.transcribe({
      audioBytes: new Uint8Array([1, 2, 3]),
      mimeType: 'audio/webm',
      language: 'te',
    }),
    (error: unknown) => error instanceof Error && 'code' in error && error.code === 'translation_failed',
  );
});
