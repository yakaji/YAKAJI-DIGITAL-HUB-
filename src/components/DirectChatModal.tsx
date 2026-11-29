import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  FileAudio,
  ImagePlus,
  Loader2,
  MessageSquare,
  Mic,
  Send,
  Square,
  Trash2,
  Video,
  Volume2,
  X,
} from 'lucide-react';
import {
  CHAT_MEDIA_LIMITS,
  classifyChatMediaMime,
  formatAudioDuration,
  type ChatAttachment,
} from '../utils/notificationAndChat';
import { useSpeechDictation } from '../hooks/useSpeechDictation';
import { DictateComposerButton, DictationStatusBar } from './DictateComposerButton';

export interface ChatConversationItem {
  id: string;
  customerId?: string;
  customerName?: string;
  vendorId?: string;
  vendorName?: string;
  productId?: string;
  productName?: string;
  lastMessage?: string;
  updatedAt?: string;
}

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  senderId: string;
  senderRole?: string;
  senderName?: string;
  message?: string;
  attachments?: ChatAttachment[];
  createdAt: string;
}

interface DirectChatModalProps {
  open: boolean;
  currentUserId?: string;
  conversations: ChatConversationItem[];
  activeChatId: string;
  messages: ChatMessageItem[];
  draft: string;
  busy: boolean;
  onClose: () => void;
  onSelectChat: (conversationId: string) => void;
  onChangeDraft: (next: string) => void;
  onUploadMedia: (payload: {
    conversationId: string;
    fileName: string;
    contentType: string;
    base64: string;
    durationSec?: number;
  }) => Promise<ChatAttachment>;
  onSendMessage: (payload: {
    conversationId: string;
    message: string;
    attachments: ChatAttachment[];
  }) => Promise<void>;
  onError: (msg: string) => void;
}

async function fileOrBlobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.split(',')[1] || '');
    };
    reader.onerror = () => reject(new Error('Could not read the selected media file.'));
    reader.readAsDataURL(blob);
  });
}

function getAudioDurationFromFile(file: Blob): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    const finish = (dur?: number) => {
      URL.revokeObjectURL(url);
      resolve(dur && Number.isFinite(dur) && dur > 0 ? Math.round(dur) : undefined);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(undefined);
    audio.src = url;
  });
}

export function DirectChatModal({
  open,
  currentUserId,
  conversations,
  activeChatId,
  messages,
  draft,
  busy,
  onClose,
  onSelectChat,
  onChangeDraft,
  onUploadMedia,
  onSendMessage,
  onError,
}: DirectChatModalProps) {
  const [stagedAttachments, setStagedAttachments] = useState<ChatAttachment[]>([]);
  const [uploadingKind, setUploadingKind] = useState<'' | 'image' | 'video' | 'audio'>('');
  const [recording, setRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; fileName: string } | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordStartMsRef = useRef<number>(0);
  const cancelRecordingRef = useRef<boolean>(false);

  const activeConversation = conversations.find((c) => c.id === activeChatId) || null;

  const dictation = useSpeechDictation({
    value: draft,
    onChange: onChangeDraft,
    disabled: !open || !activeChatId || recording || voiceBusy,
    maxLength: 2000,
    onError,
  });

  function cleanupRecordingResources() {
    if (recordTimerRef.current !== null) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    recordChunksRef.current = [];
  }

  useEffect(() => {
    if (!open) {
      dictation.stopListening();
      cancelRecordingRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          /* ignore stop cleanup */
        }
      }
      cleanupRecordingResources();
      setRecording(false);
      setRecordingSec(0);
      setStagedAttachments([]);
      setLightboxImage(null);
    }
  }, [open, dictation.stopListening]);

  useEffect(() => {
    dictation.stopListening();
    setStagedAttachments([]);
  }, [activeChatId, dictation.stopListening]);

  useEffect(() => {
    return () => {
      cancelRecordingRef.current = true;
      cleanupRecordingResources();
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, activeChatId, messages.length]);

  if (!open) return null;

  async function handleFilesSelected(files: FileList | null, expectedKind?: 'image' | 'video' | 'audio') {
    if (!files || !files.length || !activeChatId) return;
    const remainingSlots = Math.max(0, 4 - stagedAttachments.length);
    if (remainingSlots === 0) {
      onError('You can attach up to 4 files in one message.');
      return;
    }
    const chosen = Array.from(files).slice(0, remainingSlots);
    setUploadingKind(expectedKind || 'image');
    try {
      const nextUploaded: ChatAttachment[] = [];
      for (const file of chosen) {
        const inferredKind = classifyChatMediaMime(file.type) || expectedKind || null;
        if (!inferredKind) {
          throw new Error(
            'Unsupported file type. Choose a PNG/JPG/WebP/GIF photo, MP4/WebM/MOV video, or audio file.'
          );
        }
        const limit = CHAT_MEDIA_LIMITS[inferredKind];
        if (file.size > limit.maxBytes) {
          throw new Error(
            `${inferredKind === 'image' ? 'Photos' : inferredKind === 'video' ? 'Videos' : 'Audio files'} must be ${limit.label} or smaller.`
          );
        }
        const [base64, durationSec] = await Promise.all([
          fileOrBlobToBase64(file),
          inferredKind === 'audio' ? getAudioDurationFromFile(file) : Promise.resolve(undefined),
        ]);
        const uploaded = await onUploadMedia({
          conversationId: activeChatId,
          fileName: file.name || `${inferredKind}-attachment`,
          contentType: file.type || (inferredKind === 'image' ? 'image/png' : inferredKind === 'video' ? 'video/mp4' : 'audio/webm'),
          base64,
          ...(durationSec ? { durationSec } : {}),
        });
        nextUploaded.push(uploaded);
      }
      if (nextUploaded.length) {
        setStagedAttachments((prev) => [...prev, ...nextUploaded].slice(0, 4));
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not attach selected file.');
    } finally {
      setUploadingKind('');
    }
  }

  async function startVoiceRecording() {
    if (!activeChatId || recording || voiceBusy) return;
    dictation.stopListening();
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      onError('Live microphone recording is unavailable in this browser. Use the Audio clip button to attach a voice file.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
        'audio/ogg',
      ];
      const chosenType = preferredTypes.find((t) => {
        try {
          return typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(t);
        } catch {
          return false;
        }
      });
      const recorder = chosenType ? new MediaRecorder(stream, { mimeType: chosenType }) : new MediaRecorder(stream);

      cancelRecordingRef.current = false;
      recordChunksRef.current = [];
      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      recordStartMsRef.current = Date.now();
      setRecordingSec(0);
      setRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          recordChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const wasCancelled = cancelRecordingRef.current;
        const chunks = [...recordChunksRef.current];
        const mimeType = recorder.mimeType || chosenType || 'audio/webm';
        const durationSec = Math.max(1, Math.round((Date.now() - recordStartMsRef.current) / 1000));
        cleanupRecordingResources();
        setRecording(false);
        setRecordingSec(0);
        if (wasCancelled || !chunks.length) return;

        const ext = mimeType.includes('mp4') ? 'm4a' : mimeType.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size <= 0) return;

        setVoiceBusy(true);
        try {
          const base64 = await fileOrBlobToBase64(blob);
          const uploaded = await onUploadMedia({
            conversationId: activeChatId,
            fileName: `voice-message-${Date.now()}.${ext}`,
            contentType: mimeType,
            base64,
            durationSec,
          });
          await onSendMessage({
            conversationId: activeChatId,
            message: draft.trim(),
            attachments: [...stagedAttachments, uploaded].slice(0, 4),
          });
          setStagedAttachments([]);
        } catch (err) {
          onError(err instanceof Error ? err.message : 'Could not send voice message.');
        } finally {
          setVoiceBusy(false);
        }
      };

      recorder.start(250);
      recordTimerRef.current = window.setInterval(() => {
        setRecordingSec(Math.max(1, Math.round((Date.now() - recordStartMsRef.current) / 1000)));
      }, 400);
    } catch {
      cleanupRecordingResources();
      setRecording(false);
      onError('Microphone permission denied or unavailable. You can still upload a recorded audio clip using the Audio button.');
    }
  }

  function stopAndSendVoiceRecording() {
    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') return;
    cancelRecordingRef.current = false;
    mediaRecorderRef.current.stop();
  }

  function cancelVoiceRecording() {
    cancelRecordingRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecordingResources();
      setRecording(false);
      setRecordingSec(0);
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeChatId || busy || uploadingKind || voiceBusy) return;
    if (!draft.trim() && stagedAttachments.length === 0) return;
    dictation.stopListening();
    const toSend = [...stagedAttachments];
    setStagedAttachments([]);
    try {
      await onSendMessage({
        conversationId: activeChatId,
        message: draft.trim(),
        attachments: toSend,
      });
    } catch {
      setStagedAttachments(toSend);
    }
  }

  const canSend =
    Boolean(activeChatId) &&
    !busy &&
    !uploadingKind &&
    !voiceBusy &&
    (draft.trim().length > 0 || stagedAttachments.length > 0);

  return (
    <div className="overlay" onClick={onClose}>
      <section
        className="checkout chat-panel"
        aria-label="Customer and vendor live chat"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="checkout-head">
          <div>
            <span className="eyebrow">CUSTOMER ↔ VENDOR LIVE CHAT</span>
            <h2>Messages &amp; Media</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close messages">
            <X />
          </button>
        </div>

        <div className="chat-layout">
          <aside className="chat-conversations" aria-label="Chat conversations">
            {conversations.length ? (
              conversations.map((c) => (
                <button
                  type="button"
                  key={c.id}
                  className={activeChatId === c.id ? 'active' : ''}
                  onClick={() => onSelectChat(c.id)}
                >
                  <b>{currentUserId === c.vendorId ? c.customerName || 'Customer' : c.vendorName || 'Vendor'}</b>
                  <small>{c.productName || 'Product inquiry'}</small>
                  <span>{c.lastMessage || 'Start the conversation'}</span>
                </button>
              ))
            ) : (
              <div className="chat-empty-sidebar">
                <MessageSquare size={22} />
                <p className="muted">
                  No conversations yet. Open any product and choose “Chat” to message the seller directly.
                </p>
              </div>
            )}
          </aside>

          <div className="chat-thread">
            <div className="chat-thread-title">
              <div>
                <strong>{activeConversation?.productName || 'Select a conversation'}</strong>
                <small>
                  {activeConversation
                    ? `Chatting with ${
                        currentUserId === activeConversation.vendorId
                          ? activeConversation.customerName || 'Customer'
                          : activeConversation.vendorName || 'Vendor'
                      } · Photos, videos & voice messages supported`
                    : 'Private live messages between customer and vendor'}
                </small>
              </div>
            </div>

            <div className="chat-message-list">
              {messages.length ? (
                messages.map((m) => {
                  const mine = m.senderId === currentUserId;
                  const atts = Array.isArray(m.attachments) ? m.attachments : [];
                  return (
                    <div key={m.id} className={'chat-bubble ' + (mine ? 'mine' : 'theirs')}>
                      <b>{m.senderName || (mine ? 'You' : 'Participant')}</b>
                      {atts.length > 0 && (
                        <div className="chat-bubble-attachments">
                          {atts.map((att, idx) => {
                            const key = `${m.id}-att-${idx}-${att.path}`;
                            if (att.kind === 'image') {
                              return (
                                <button
                                  type="button"
                                  key={key}
                                  className="chat-att-image-btn"
                                  onClick={() =>
                                    att.url &&
                                    setLightboxImage({
                                      url: att.url,
                                      fileName: att.fileName || 'Shared photo',
                                    })
                                  }
                                  aria-label={`View photo ${att.fileName || ''}`}
                                >
                                  {att.url ? (
                                    <img
                                      className="chat-att-image"
                                      src={att.url}
                                      alt={att.fileName || 'Chat photo'}
                                      loading="lazy"
                                    />
                                  ) : (
                                    <span className="chat-att-missing">Photo unavailable</span>
                                  )}
                                </button>
                              );
                            }
                            if (att.kind === 'video') {
                              return (
                                <div key={key} className="chat-att-video-wrap">
                                  {att.url ? (
                                    <video
                                      className="chat-att-video"
                                      src={att.url}
                                      controls
                                      playsInline
                                      preload="metadata"
                                    />
                                  ) : (
                                    <span className="chat-att-missing">Video unavailable</span>
                                  )}
                                  <span className="chat-att-caption">{att.fileName}</span>
                                </div>
                              );
                            }
                            return (
                              <div key={key} className="chat-att-voice">
                                <div className="chat-att-voice-head">
                                  <Volume2 size={15} />
                                  <span>Voice message</span>
                                  {att.durationSec ? (
                                    <b className="tabular-nums">{formatAudioDuration(att.durationSec)}</b>
                                  ) : null}
                                </div>
                                {att.url ? (
                                  <audio className="chat-att-audio" src={att.url} controls preload="metadata" />
                                ) : (
                                  <span className="chat-att-missing">Audio unavailable</span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                      {m.message && <p>{m.message}</p>}
                      <small>{new Date(m.createdAt).toLocaleString()}</small>
                    </div>
                  );
                })
              ) : (
                <div className="chat-empty-thread">
                  <MessageSquare size={26} />
                  <p>
                    {activeChatId
                      ? 'Send a message, attach product photos or videos, or record a voice note.'
                      : 'Choose a conversation on the left to read and reply.'}
                  </p>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {stagedAttachments.length > 0 && (
              <div className="chat-staged-list" aria-label="Pending attachments">
                {stagedAttachments.map((att, idx) => (
                  <div className="chat-staged-chip" key={`${att.path}-${idx}`}>
                    {att.kind === 'image' && att.url ? (
                      <img src={att.url} alt={att.fileName} className="chat-staged-thumb" />
                    ) : att.kind === 'video' ? (
                      <Video size={16} />
                    ) : (
                      <FileAudio size={16} />
                    )}
                    <span className="chat-staged-name">
                      {att.fileName}
                      {att.durationSec ? ` (${formatAudioDuration(att.durationSec)})` : ''}
                    </span>
                    <button
                      type="button"
                      className="chat-staged-remove"
                      onClick={() =>
                        setStagedAttachments((prev) => prev.filter((_, itemIdx) => itemIdx !== idx))
                      }
                      aria-label={`Remove ${att.fileName}`}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {recording && (
              <div className="chat-recording-bar" role="status" aria-live="polite">
                <div className="chat-recording-indicator">
                  <span className="chat-recording-dot" aria-hidden="true" />
                  <b>Recording voice message</b>
                  <span className="tabular-nums">{formatAudioDuration(recordingSec)}</span>
                </div>
                <div className="chat-recording-actions">
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={cancelVoiceRecording}
                  >
                    <Trash2 size={14} /> Cancel
                  </button>
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={stopAndSendVoiceRecording}
                  >
                    <Square size={13} /> Stop &amp; send voice
                  </button>
                </div>
              </div>
            )}

            <div className="chat-media-toolbar">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/*"
                multiple
                hidden
                onChange={(e) => {
                  const files = e.target.files;
                  void handleFilesSelected(files, 'image').finally(() => {
                    e.target.value = '';
                  });
                }}
              />
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,video/*"
                hidden
                onChange={(e) => {
                  const files = e.target.files;
                  void handleFilesSelected(files, 'video').finally(() => {
                    e.target.value = '';
                  });
                }}
              />
              <input
                ref={audioFileInputRef}
                type="file"
                accept="audio/*"
                hidden
                onChange={(e) => {
                  const files = e.target.files;
                  void handleFilesSelected(files, 'audio').finally(() => {
                    e.target.value = '';
                  });
                }}
              />

              <button
                type="button"
                className="chat-media-btn"
                disabled={!activeChatId || Boolean(uploadingKind) || recording || voiceBusy}
                onClick={() => photoInputRef.current?.click()}
                aria-label="Attach photo"
              >
                {uploadingKind === 'image' ? <Loader2 size={15} className="spin" /> : <ImagePlus size={15} />}
                <span>{uploadingKind === 'image' ? 'Uploading...' : 'Photo'}</span>
              </button>

              <button
                type="button"
                className="chat-media-btn"
                disabled={!activeChatId || Boolean(uploadingKind) || recording || voiceBusy}
                onClick={() => videoInputRef.current?.click()}
                aria-label="Attach video"
              >
                {uploadingKind === 'video' ? <Loader2 size={15} className="spin" /> : <Video size={15} />}
                <span>{uploadingKind === 'video' ? 'Uploading...' : 'Video'}</span>
              </button>

              <button
                type="button"
                className={'chat-media-btn' + (recording ? ' is-recording' : '')}
                disabled={!activeChatId || Boolean(uploadingKind) || voiceBusy}
                onClick={() => {
                  if (recording) stopAndSendVoiceRecording();
                  else void startVoiceRecording();
                }}
                aria-label={recording ? 'Stop and send voice message' : 'Record voice message'}
              >
                {voiceBusy ? <Loader2 size={15} className="spin" /> : <Mic size={15} />}
                <span>{voiceBusy ? 'Sending voice...' : recording ? 'Stop & Send' : 'Record voice'}</span>
              </button>

              <button
                type="button"
                className="chat-media-btn"
                disabled={!activeChatId || Boolean(uploadingKind) || recording || voiceBusy}
                onClick={() => audioFileInputRef.current?.click()}
                aria-label="Attach audio voice file"
              >
                {uploadingKind === 'audio' ? <Loader2 size={15} className="spin" /> : <FileAudio size={15} />}
                <span>{uploadingKind === 'audio' ? 'Uploading...' : 'Audio clip'}</span>
              </button>
            </div>

            <DictationStatusBar
              listening={dictation.listening}
              interimText={dictation.interimText}
              onStop={dictation.stopListening}
            />

            <form className="chat-compose" onSubmit={handleSubmit}>
              <input
                value={draft}
                onChange={(e) => onChangeDraft(e.target.value)}
                placeholder={
                  activeChatId
                    ? dictation.listening
                      ? 'Listening — speak now or keep typing...'
                      : 'Write or dictate a message...'
                    : 'Select a conversation above to start chatting'
                }
                maxLength={2000}
                disabled={!activeChatId || voiceBusy}
                aria-label="Chat message"
              />
              <DictateComposerButton
                supported={dictation.supported}
                listening={dictation.listening}
                disabled={!activeChatId || recording || voiceBusy}
                onToggle={dictation.toggleListening}
              />
              <button
                type="submit"
                className="primary-btn"
                disabled={!canSend}
                aria-label="Send message"
              >
                {busy ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
                <span>Send</span>
              </button>
            </form>
          </div>
        </div>
      </section>

      {lightboxImage && (
        <div
          className="chat-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Shared photo preview"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxImage(null);
          }}
        >
          <div className="chat-lightbox-card" onClick={(e) => e.stopPropagation()}>
            <div className="chat-lightbox-bar">
              <span>{lightboxImage.fileName}</span>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close photo preview"
                onClick={() => setLightboxImage(null)}
              >
                <X size={18} />
              </button>
            </div>
            <img src={lightboxImage.url} alt={lightboxImage.fileName} />
          </div>
        </div>
      )}
    </div>
  );
}
