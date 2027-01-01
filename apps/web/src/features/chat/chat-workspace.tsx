'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { ChatMessageView, ConversationView } from '@maramaralu/supabase';
import type { VoiceMessageView } from '@maramaralu/supabase';
import {
  createAndUploadVoiceMessage,
  createVoiceSignedUrl,
  getConversationMessages,
  getVoiceMessages,
  listMyConversations,
  markConversationRead,
  openSupportConversation,
  sendConversationMessage,
  createCallSession,
  configureTranslatedCall,
  getCallSessions,
  getTranslatedCallStatus,
  issueLiveKitToken,
  updateCallSession,
} from '@maramaralu/supabase';
import { Room, RoomEvent } from 'livekit-client';

import { useAuth } from '../../auth/auth-provider';
import { useLanguage } from '../../i18n/language-provider';
import { Button } from '../../components/ui/button';
import { useShopSelection } from '../../shop/shop-selection-provider';
import styles from './chat.module.css';

export function ChatWorkspace({
  allowOpenConversation = false,
  conversationId,
}: {
  allowOpenConversation?: boolean;
  conversationId?: string;
}) {
  const { t } = useTranslation();
  const { locale } = useLanguage();
  const { client, user } = useAuth();
  const { selectedShopId } = useShopSelection();
  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(conversationId ?? null);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [draft, setDraft] = useState('');
  const [openDraft, setOpenDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [showOriginalFor, setShowOriginalFor] = useState<Set<string>>(new Set());
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessageView[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceUrls, setVoiceUrls] = useState<Record<string, string>>({});
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingStartedRef = useRef<number>(0);
  const roomRef = useRef<Room | null>(null);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [callStatus, setCallStatus] = useState<'idle' | 'ringing' | 'accepted' | 'reconnecting' | 'ended' | 'error'>('idle');
  const [spokenLocale, setSpokenLocale] = useState<'te-IN' | 'en-US' | 'hi-IN'>('te-IN');
  const [listeningLocale, setListeningLocale] = useState<'te-IN' | 'en-US' | 'hi-IN'>('en-US');
  const [audioMode, setAudioMode] = useState<'original' | 'translated'>('translated');
  const [captionsEnabled, setCaptionsEnabled] = useState(true);
  const [translatedStatus, setTranslatedStatus] = useState<string>('not-configured');

  const loadConversations = useCallback(async () => {
    if (!client) return;
    setIsLoading(true);
    setError(null);
    try {
      const next = await listMyConversations(client);
      setConversations(next);
      if (!selectedId && next.length > 0) setSelectedId(next[0].id);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsLoading(false);
    }
  }, [client, selectedId, t]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!client) return;
    try {
      setMessages(await getConversationMessages(client, conversationId));
      const nextVoices = await getVoiceMessages(client, conversationId);
      setVoiceMessages(nextVoices);
      const nextUrls: Record<string, string> = {};
      for (const voice of nextVoices) {
        try {
          nextUrls[voice.id] = await createVoiceSignedUrl(client, voice.originalAudioPath);
        } catch {
          // A missing signed URL leaves the processing/error state visible.
        }
      }
      setVoiceUrls(nextUrls);
      await markConversationRead(client, conversationId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    }
  }, [client]);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    if (!selectedId || !client) return;
    void loadMessages(selectedId);
    const refreshCalls = async () => {
      try {
        const calls = await getCallSessions(client, selectedId);
        const active = calls.find((call) =>
          call.status === 'ringing'
          || call.status === 'accepted',
        );
        const latest = calls[0] ?? null;
        const terminal = latest
          && (
            latest.status === 'rejected'
            || latest.status === 'missed'
            || latest.status === 'ended'
            || latest.status === 'cancelled'
          );
        if (terminal && roomRef.current) {
          await roomRef.current.disconnect();
          roomRef.current = null;
          setActiveCallId(null);
          setCallStatus('ended');
        }
        if (active) {
          setActiveCallId(active.id);
          setCallStatus(active.status === 'accepted' ? 'accepted' : 'ringing');
          const translated = await getTranslatedCallStatus(client, active.id);
          setTranslatedStatus(translated?.status ?? 'not-configured');
        }
      } catch {
        // Call polling retries without replacing chat state.
      }
    };
    void refreshCalls();
    const interval = window.setInterval(() => void refreshCalls(), 5000);
    const channel = client
      .channel(`chat:${selectedId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `conversation_id=eq.${selectedId}`,
        },
        () => void loadMessages(selectedId),
      )
      .subscribe();
    return () => {
      window.clearInterval(interval);
      void client.removeChannel(channel);
    };
  }, [client, loadMessages, selectedId]);

  async function startCall(kind: 'audio' | 'video') {
    if (!client || !selectedId) return;
    setVoiceError(null);
    setCallStatus('ringing');
    try {
      const callId = await createCallSession(client, selectedId, kind);
      setActiveCallId(callId);
    } catch (issue) {
      setCallStatus('error');
      setError(issue instanceof Error ? issue.message : 'Call could not be started.');
    }
  }

  async function acceptCall(callId: string) {
    if (!client || !selectedId) return;
    setCallStatus('accepted');
    try {
      await updateCallSession(client, callId, 'accept');
      await configureTranslatedCall(client, {
        callId,
        spokenLanguage: spokenLocale,
        listeningLanguage: listeningLocale,
        audioMode,
        captionsEnabled,
      });
      const credentials = await issueLiveKitToken(client, selectedId, callId);
      const room = new Room();
      roomRef.current = room;
      room.on(RoomEvent.Reconnecting, () => setCallStatus('reconnecting'));
      room.on(RoomEvent.Reconnected, () => setCallStatus('accepted'));
      room.on(RoomEvent.Disconnected, () => setCallStatus('ended'));
      await room.connect(credentials.url, credentials.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      setActiveCallId(callId);
    } catch (issue) {
      setCallStatus('error');
      setError(issue instanceof Error ? issue.message : 'Call could not be connected.');
    }
  }

  async function endCall() {
    if (!client || !activeCallId) return;
    await roomRef.current?.disconnect();
    await updateCallSession(client, activeCallId, 'end');
    setCallStatus('ended');
  }

  async function toggleMicrophone() {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.setMicrophoneEnabled(
      !room.localParticipant.isMicrophoneEnabled,
    );
  }

  async function toggleCamera() {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.setCameraEnabled(
      !room.localParticipant.isCameraEnabled,
    );
  }

  async function startVoiceRecording() {
    if (locale !== 'te' && locale !== 'en' && locale !== 'hi') {
      setVoiceError('Voice recording is currently available in Telugu, English, and Hindi.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError('Audio recording is not supported in this browser.');
      return;
    }
    setVoiceError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      const mimeType = ['audio/webm', 'audio/mp4'].find((type) =>
        MediaRecorder.isTypeSupported(type),
      );
      if (!mimeType) throw new Error('A supported audio format is unavailable.');
      streamRef.current = stream;
      chunksRef.current = [];
      recordingStartedRef.current = performance.now();
      const recorder = new MediaRecorder(stream, { mimeType });
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        const durationMs = Math.round(performance.now() - recordingStartedRef.current);
        const blob = new Blob(chunksRef.current, { type: mimeType });
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        if (!client || !selectedId) return;
        if (durationMs > 120000) {
          setVoiceError('Voice messages must be 120 seconds or shorter.');
          return;
        }
        try {
          await createAndUploadVoiceMessage(client, {
            conversationId: selectedId,
            originalLanguage: locale,
            mimeType: mimeType as 'audio/webm' | 'audio/mp4',
            sizeBytes: blob.size,
            durationMs,
            file: blob,
          });
          await loadMessages(selectedId);
        } catch (issue) {
          setVoiceError(issue instanceof Error ? issue.message : 'Voice upload failed.');
        }
      };
      recorder.start();
      setIsRecording(true);
    } catch (issue) {
      setVoiceError(issue instanceof Error ? issue.message : 'Microphone permission was denied.');
    }
  }

  function stopVoiceRecording() {
    recorderRef.current?.stop();
    setIsRecording(false);
  }

  async function openConversation() {
    if (!client) return;
    setIsSending(true);
    setError(null);
    try {
      if (!selectedShopId) throw new Error(t('catalog.shopNotConfigured'));
      const conversationId = await openSupportConversation(client, {
        shopId: selectedShopId,
        originalText: openDraft,
        originalLanguage: locale,
      });
      setOpenDraft('');
      setSelectedId(conversationId);
      await loadConversations();
      await loadMessages(conversationId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsSending(false);
    }
  }

  async function sendMessage() {
    if (!client || !selectedId) return;
    setIsSending(true);
    setError(null);
    try {
      await sendConversationMessage(
        client,
        selectedId,
        draft,
        locale,
      );
      setDraft('');
      await loadMessages(selectedId);
      await loadConversations();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t('validation.generic'));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <main className="ds-page">
      <h1>{t('auth.staffSignIn') === t('auth.staffSignIn') ? 'మరమరాలు Connect' : 'Maramaralu Connect'}</h1>
      {error ? <p className="ds-error" role="alert">{error}</p> : null}
      {allowOpenConversation ? (
        <div className="ds-field">
          <label className="ds-label" htmlFor="open-chat">{t('orderRequest.title')}</label>
          <textarea
            id="open-chat"
            className="ds-input"
            value={openDraft}
            onChange={(event) => setOpenDraft(event.target.value)}
            maxLength={10000}
          />
          <Button type="button" onClick={() => void openConversation()} disabled={isSending || openDraft.trim() === ''}>
            {t('catalog.title')}
          </Button>
        </div>
      ) : null}
      {isLoading ? <p role="status">{t('auth.loading')}</p> : null}
      <div className={styles.workspace}>
        <aside className={styles.sidebar}>
          <ul className={styles.conversationList}>
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <button
                  type="button"
                  className={styles.conversationButton}
                  aria-current={selectedId === conversation.id}
                  onClick={() => setSelectedId(conversation.id)}
                >
                  {conversation.subject ?? conversation.id.slice(0, 8)}
                  {conversation.unreadCount > 0 ? ` (${conversation.unreadCount})` : ''}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <section className={styles.chat} aria-live="polite">
          <ul className={styles.messages}>
            {messages.map((message) => {
              const own = message.senderId === user?.id;
              const showOriginal = showOriginalFor.has(message.id);
              const translation = message.translations.find(
                (item) => item.targetLanguage === locale,
              );
              return (
                <li
                  key={message.id}
                  className={`${styles.message} ${own ? styles.messageOwn : ''}`}
                >
                  {translation?.status === 'completed' && !showOriginal ? (
                    <p className={styles.translation}>{translation.translatedText}</p>
                  ) : translation?.status === 'pending' ? (
                    <p className="ds-muted">{t('auth.loading')}</p>
                  ) : translation?.status === 'failed' ? (
                    <>
                      <p>{message.originalText}</p>
                      <p className="ds-muted">{t('dashboard.translationUnavailable')}</p>
                    </>
                  ) : (
                    <p>{message.originalText}</p>
                  )}
                  <button
                    type="button"
                    className="ds-button ds-button--secondary ds-button--small"
                    onClick={() =>
                      setShowOriginalFor((current) => {
                        const next = new Set(current);
                        if (next.has(message.id)) next.delete(message.id);
                        else next.add(message.id);
                        return next;
                      })
                    }
                  >
                    {showOriginal ? 'Hide original' : 'Show original'}
                  </button>
                </li>
              );
            })}
          </ul>
          {voiceError ? <p className="ds-error" role="alert">{voiceError}</p> : null}
          {selectedId ? (
            <section className="ds-section" aria-label="Live call">
              <p role="status">Call status: {callStatus}</p>
              <p role="status">
                {translatedStatus === 'active'
                  ? 'Translation active'
                  : translatedStatus === 'delayed'
                    ? 'Translation delayed'
                    : translatedStatus === 'unavailable'
                      ? 'Translation unavailable'
                      : 'Translation not configured'}
              </p>
              <div className="catalogue-categories">
                <label>
                  Spoken language
                  <select value={spokenLocale} onChange={(event) => setSpokenLocale(event.target.value as 'te-IN' | 'en-US' | 'hi-IN')}>
                    <option value="te-IN">Telugu</option>
                    <option value="en-US">English</option>
                    <option value="hi-IN">Hindi</option>
                  </select>
                </label>
                <label>
                  Listening language
                  <select value={listeningLocale} onChange={(event) => setListeningLocale(event.target.value as 'te-IN' | 'en-US' | 'hi-IN')}>
                    <option value="te-IN">Telugu</option>
                    <option value="en-US">English</option>
                    <option value="hi-IN">Hindi</option>
                  </select>
                </label>
                <label>
                  <input type="checkbox" checked={captionsEnabled} onChange={(event) => setCaptionsEnabled(event.target.checked)} />
                  Captions
                </label>
                <label>
                  Audio
                  <select value={audioMode} onChange={(event) => setAudioMode(event.target.value as 'original' | 'translated')}>
                    <option value="translated">Translated</option>
                    <option value="original">Original</option>
                  </select>
                </label>
              </div>
              <div className="catalogue-categories">
                <Button type="button" variant="secondary" onClick={() => void startCall('audio')}>Start audio call</Button>
                <Button type="button" variant="secondary" onClick={() => void startCall('video')}>Start video call</Button>
                {activeCallId ? (
                  <>
                    <Button type="button" onClick={() => void acceptCall(activeCallId)}>Accept call</Button>
                    <Button type="button" variant="danger" onClick={() => void endCall()}>End call</Button>
                    <Button type="button" variant="secondary" onClick={() => void toggleMicrophone()}>Toggle microphone</Button>
                    <Button type="button" variant="secondary" onClick={() => void toggleCamera()}>Toggle camera</Button>
                  </>
                ) : null}
              </div>
            </section>
          ) : null}
          {voiceMessages.map((voice) => (
            <section className="ds-section" key={voice.id}>
              {voiceUrls[voice.id] ? (
                <audio controls src={voiceUrls[voice.id]}>
                  <track kind="captions" />
                </audio>
              ) : null}
              {voice.originalTranscript ? <p>{voice.originalTranscript}</p> : <p className="ds-muted">Voice processing…</p>}
              {voice.transcripts.map((transcript) => (
                <p key={transcript.targetLanguage}>
                  {transcript.status === 'ready'
                    ? transcript.translatedText
                    : transcript.status === 'failed'
                      ? 'Translation unavailable'
                      : 'Translation pending'}
                </p>
              ))}
              {voice.status === 'failed' ? <p className="ds-error">{voice.errorCode ?? 'Voice processing failed'}</p> : null}
            </section>
          ))}
          {selectedId ? (
            <div className={styles.composer}>
              <Button
                type="button"
                variant="secondary"
                onClick={() => isRecording ? stopVoiceRecording() : void startVoiceRecording()}
              >
                {isRecording ? 'Stop recording' : 'Record voice'}
              </Button>
              <textarea
                className="ds-input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={10000}
                aria-label="Message"
              />
              <Button type="button" onClick={() => void sendMessage()} disabled={isSending || draft.trim() === ''}>
                {t('catalog.title')}
              </Button>
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
