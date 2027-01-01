import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, TextInput, View } from 'react-native';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  useAudioPlayer,
  useAudioRecorder,
  useAudioRecorderState,
} from 'expo-audio';

import type {
  ChatMessageView,
  ConversationView,
  VoiceMessageView,
} from '@maramaralu/supabase';
import {
  createAndUploadVoiceMessage,
  createCallSession,
  configureTranslatedCall,
  createVoiceSignedUrl,
  getConversationMessages,
  getCallSessions,
  getVoiceMessages,
  issueLiveKitToken,
  listMyConversations,
  markConversationRead,
  openSupportConversation,
  sendConversationMessage,
  updateCallSession,
} from '@maramaralu/supabase';

import { useAuth } from '../src/auth/auth-provider';
import { useLanguage } from '../src/i18n/language-provider';
import { useShopSelection } from '../src/shop/shop-selection-provider';
import { registerGlobals } from '@livekit/react-native';
import { Room, RoomEvent } from 'livekit-client';

registerGlobals();

function VoicePlayer({ url }: { url: string }) {
  const player = useAudioPlayer(url);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => player.playing ? player.pause() : player.play()}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      <Text style={{ color: '#176b45', fontWeight: '800' }}>
        {player.playing ? 'Pause original voice' : 'Play original voice'}
      </Text>
    </Pressable>
  );
}

export default function ConnectScreen() {
  const { client, user } = useAuth();
  const { locale } = useLanguage();
  const { selectedShopId } = useShopSelection();
  const [conversations, setConversations] = useState<ConversationView[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [draft, setDraft] = useState('');
  const [openDraft, setOpenDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [voices, setVoices] = useState<VoiceMessageView[]>([]);
  const [voiceUrls, setVoiceUrls] = useState<Record<string, string>>({});
  const roomRef = useRef<Room | null>(null);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [callStatus, setCallStatus] = useState<'idle' | 'ringing' | 'accepted' | 'reconnecting' | 'ended' | 'error'>('idle');
  const [spokenLocale, setSpokenLocale] = useState<'te-IN' | 'en-US' | 'hi-IN'>('te-IN');
  const [listeningLocale, setListeningLocale] = useState<'te-IN' | 'en-US' | 'hi-IN'>('en-US');
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder);
  const voiceLocaleRef = useRef<'te' | 'en' | 'hi' | null>(null);

  const load = useCallback(async () => {
    if (!client) return;
    const next = await listMyConversations(client);
    setConversations(next);
    if (!selectedId && next[0]) setSelectedId(next[0].id);
  }, [client, selectedId]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!client) return;
    setMessages(await getConversationMessages(client, conversationId));
    const nextVoices = await getVoiceMessages(client, conversationId);
    setVoices(nextVoices);
    const nextUrls: Record<string, string> = {};
    for (const voice of nextVoices) {
      try {
        nextUrls[voice.id] = await createVoiceSignedUrl(client, voice.originalAudioPath);
      } catch {
        // Leave playback unavailable while processing or access is retried.
      }
    }
    setVoiceUrls(nextUrls);
    await markConversationRead(client, conversationId);
  }, [client]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!selectedId || !client) return;
    void loadMessages(selectedId);
    const refreshCalls = async () => {
      try {
        const calls = await getCallSessions(client, selectedId);
        const active = calls.find((call) => call.status === 'ringing' || call.status === 'accepted');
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
        }
      } catch {
        // Call polling retries without replacing chat state.
      }
    };
    void refreshCalls();
    const interval = setInterval(() => void refreshCalls(), 5000);
    const channel = client
      .channel(`mobile-chat:${selectedId}`)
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
      clearInterval(interval);
      void client.removeChannel(channel);
    };
  }, [client, loadMessages, selectedId]);

  async function startCall(kind: 'audio' | 'video') {
    if (!client || !selectedId) return;
    try {
      const callId = await createCallSession(client, selectedId, kind);
      setActiveCallId(callId);
      setCallStatus('ringing');
    } catch (issue) {
      setCallStatus('error');
      setError(issue instanceof Error ? issue.message : 'Call could not be started.');
    }
  }

  async function acceptCall() {
    if (!client || !selectedId || !activeCallId) return;
    try {
      await updateCallSession(client, activeCallId, 'accept');
      await configureTranslatedCall(client, {
        callId: activeCallId,
        spokenLanguage: spokenLocale,
        listeningLanguage: listeningLocale,
        audioMode: 'translated',
        captionsEnabled: true,
      });
      const credentials = await issueLiveKitToken(client, selectedId, activeCallId);
      const room = new Room();
      roomRef.current = room;
      room.on(RoomEvent.Reconnecting, () => setCallStatus('reconnecting'));
      room.on(RoomEvent.Reconnected, () => setCallStatus('accepted'));
      room.on(RoomEvent.Disconnected, () => setCallStatus('ended'));
      await room.connect(credentials.url, credentials.token);
      await room.localParticipant.setMicrophoneEnabled(true);
      setCallStatus('accepted');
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

  async function toggleNativeMicrophone() {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.setMicrophoneEnabled(
      !room.localParticipant.isMicrophoneEnabled,
    );
  }

  async function toggleNativeCamera() {
    const room = roomRef.current;
    if (!room) return;
    await room.localParticipant.setCameraEnabled(
      !room.localParticipant.isCameraEnabled,
    );
  }

  async function startVoiceRecording() {
    if (!client || !selectedId) return;
    if (locale !== 'te' && locale !== 'en' && locale !== 'hi') {
      setError('Voice recording is currently available in Telugu, English, and Hindi.');
      return;
    }
    const permission = await requestRecordingPermissionsAsync();
    if (!permission.granted) {
      setError('Microphone permission is required to record a voice message.');
      return;
    }
    voiceLocaleRef.current = locale;
    await recorder.prepareToRecordAsync();
    recorder.record();
  }

  async function stopVoiceRecording() {
    if (!client || !selectedId) return;
    const voiceLocale = voiceLocaleRef.current;
    if (!voiceLocale) {
      setError('Voice recording language is unavailable.');
      return;
    }
    await recorder.stop();
    voiceLocaleRef.current = null;
    const uri = recorder.uri;
    const durationMs = Math.round(recorder.currentTime * 1000);
    if (!uri) {
      setError('The voice recording was unavailable.');
      return;
    }
    if (durationMs > 120000) {
      setError('Voice messages must be 120 seconds or shorter.');
      return;
    }
    try {
      const response = await fetch(uri);
      const file = await response.arrayBuffer();
      await createAndUploadVoiceMessage(client, {
        conversationId: selectedId,
        originalLanguage: voiceLocale,
        mimeType: 'audio/mp4',
        sizeBytes: file.byteLength,
        durationMs,
        file,
      });
      await loadMessages(selectedId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Voice upload failed.');
    }
  }

  async function openConversation() {
    if (!client) return;
    try {
      if (!selectedShopId) throw new Error('Choose a store before contacting support.');
      const conversationId = await openSupportConversation(client, {
        shopId: selectedShopId,
        originalText: openDraft,
        originalLanguage: locale,
      });
      setOpenDraft('');
      setSelectedId(conversationId);
      await load();
      await loadMessages(conversationId);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Chat could not be opened.');
    }
  }

  async function send() {
    if (!client || !selectedId) return;
    try {
      await sendConversationMessage(client, selectedId, draft, locale);
      setDraft('');
      await loadMessages(selectedId);
      await load();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Message could not be sent.');
    }
  }

  return (
    <View style={{ flex: 1, padding: 16, backgroundColor: '#f7f8f2' }}>
      <Text style={{ fontSize: 24, fontWeight: '800', marginBottom: 12 }}>Maramaralu Connect</Text>
      {error ? <Text accessibilityRole="alert" style={{ color: '#9c2c25' }}>{error}</Text> : null}
      {conversations.length === 0 ? (
        <View style={{ gap: 8 }}>
          <TextInput
            value={openDraft}
            onChangeText={setOpenDraft}
            multiline
            maxLength={10000}
            accessibilityLabel="Your support message"
            style={{ minHeight: 96, borderWidth: 1, borderColor: '#7d8b81', borderRadius: 12, padding: 12, backgroundColor: '#fff' }}
          />
          <Pressable accessibilityRole="button" onPress={() => void openConversation()} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#176b45' }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>Start chat</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          horizontal
          style={{ maxHeight: 64 }}
          renderItem={({ item }) => (
            <Pressable
              accessibilityRole="button"
              onPress={() => setSelectedId(item.id)}
              style={{ minHeight: 48, justifyContent: 'center', marginRight: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: item.id === selectedId ? '#176b45' : '#dce4dc', borderRadius: 12, backgroundColor: '#fff' }}
            >
              <Text>{item.subject ?? item.id.slice(0, 8)}{item.unreadCount > 0 ? ` (${item.unreadCount})` : ''}</Text>
            </Pressable>
          )}
        />
      )}
      {selectedId ? (
        <View style={{ gap: 8, marginVertical: 8 }}>
          <Text accessibilityRole="header">Call status: {callStatus}</Text>
          <Text>Spoken: {spokenLocale} · Listening: {listeningLocale}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable accessibilityRole="button" onPress={() => setSpokenLocale((current) => current === 'te-IN' ? 'en-US' : current === 'en-US' ? 'hi-IN' : 'te-IN')} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#e8f4ed' }}>
              <Text>Change spoken language</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => setListeningLocale((current) => current === 'te-IN' ? 'en-US' : current === 'en-US' ? 'hi-IN' : 'te-IN')} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#e8f4ed' }}>
              <Text>Change listening language</Text>
            </Pressable>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void startCall('audio')} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#176b45' }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>Start audio call</Text>
          </Pressable>
          {activeCallId ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable accessibilityRole="button" onPress={() => void acceptCall()} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#176b45' }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>Accept</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void endCall()} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#9c2c25' }}>
                <Text style={{ color: '#fff', fontWeight: '800' }}>End</Text>
              </Pressable>
            </View>
          ) : null}
          {roomRef.current ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable accessibilityRole="button" onPress={() => void toggleNativeMicrophone()} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#e8f4ed' }}>
                <Text>Toggle microphone</Text>
              </Pressable>
              <Pressable accessibilityRole="button" onPress={() => void toggleNativeCamera()} style={{ flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#e8f4ed' }}>
                <Text>Toggle camera</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
      {selectedId ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Microphone access is requested only when you press this button."
          onPress={() => recorderState.isRecording ? void stopVoiceRecording() : void startVoiceRecording()}
          style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', marginVertical: 8, borderRadius: 12, backgroundColor: '#176b45' }}
        >
          <Text style={{ color: '#fff', fontWeight: '800' }}>
            {recorderState.isRecording ? 'Stop recording' : 'Record voice'}
          </Text>
        </Pressable>
      ) : null}
      {voices.map((voice) => (
        <View key={voice.id} style={{ marginBottom: 8, padding: 10, borderRadius: 12, backgroundColor: '#fff' }}>
          {voiceUrls[voice.id] ? <VoicePlayer url={voiceUrls[voice.id]} /> : null}
          <Text>{voice.originalTranscript ?? 'Voice processing…'}</Text>
          {voice.transcripts.map((transcript) => (
            <Text key={transcript.targetLanguage}>
              {transcript.status === 'ready'
                ? transcript.translatedText
                : transcript.status === 'failed'
                  ? 'Translation unavailable'
                  : 'Translation pending'}
            </Text>
          ))}
        </View>
      ))}
      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        style={{ flex: 1, marginVertical: 12 }}
        renderItem={({ item }) => {
          const translation = item.translations.find((entry) => entry.targetLanguage === locale);
          return (
            <View
              style={{
                alignSelf: item.senderId === user?.id ? 'flex-end' : 'flex-start',
                maxWidth: '88%',
                marginBottom: 8,
                padding: 12,
                borderRadius: 12,
                backgroundColor: item.senderId === user?.id ? '#e8f4ed' : '#fff',
              }}
            >
              <Text>{translation?.status === 'completed' ? translation.translatedText : item.originalText}</Text>
              {translation?.status === 'pending' ? <Text style={{ color: '#59665f' }}>Translation pending</Text> : null}
              {translation?.status === 'failed' ? <Text style={{ color: '#59665f' }}>Translation unavailable</Text> : null}
            </View>
          );
        }}
      />
      {selectedId ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            maxLength={10000}
            accessibilityLabel="Message"
            style={{ flex: 1, minHeight: 48, borderWidth: 1, borderColor: '#7d8b81', borderRadius: 12, paddingHorizontal: 12, backgroundColor: '#fff' }}
          />
          <Pressable accessibilityRole="button" onPress={() => void send()} disabled={draft.trim() === ''} style={{ minWidth: 72, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#176b45' }}>
            <Text style={{ color: '#fff', fontWeight: '800' }}>Send</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}
