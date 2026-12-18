import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  Volume2, Mic, Copy, RotateCcw, Edit3, BookmarkPlus, Paperclip,
  Send, Square, MoreVertical, Pin, Archive, Trash2, Download, Search,
} from 'lucide-react';
import { api, getStoredToken } from '../api.js';

const Scene3D = lazy(() => import('./Scene3D.jsx'));

const WELCOME_CARDS = [
  ['I just want to talk.', 'I just want to talk.', 'lonely'],
  ['Help me plan something special.', 'Help me plan something special.', 'hype'],
  ["I'm feeling a little low.", "I'm feeling a little low.", 'breakup'],
  ['Find somewhere beautiful.', 'Find somewhere beautiful.', 'overthink'],
  ['Help me make someone smile.', 'Help me make someone smile.', 'hype'],
  ["Let's plan something together.", "Let's plan something together.", 'hype'],
];

function renderSafeMarkdown(text) {
  const lines = String(text || '').split('\n');
  return lines.map((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('### ')) return <h4 key={i} style={{ margin: '6px 0 2px', fontFamily: 'var(--serif)' }}>{trimmed.slice(4)}</h4>;
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) return <div key={i} style={{ paddingLeft: 12 }}>• {trimmed.slice(2)}</div>;
    // Inline bold & code
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <p key={i} style={{ margin: '3px 0' }}>
        {parts.map((part, j) => {
          if (part.startsWith('**') && part.endsWith('**')) return <strong key={j}>{part.slice(2, -2)}</strong>;
          if (part.startsWith('`') && part.endsWith('`')) return <code key={j} style={{ background: 'rgba(36,20,26,0.08)', padding: '1px 5px', borderRadius: 5, fontSize: '0.84em' }}>{part.slice(1, -1)}</code>;
          return part;
        })}
      </p>
    );
  });
}

export default function RuhStudio({
  user,
  theme,
  aiLang,
  setAiLang,
  aiMood,
  setAiMood,
  ruhStyle,
  setRuhStyle,
  ruhQuietMode,
  setRuhQuietMode,
  ruhSpeed,
  setRuhSpeed,
  ruhState,
  setRuhState,
  voiceOn,
  setVoiceOn,
  ruhMemories,
  setRuhMemories,
  ruhConversations,
  activeConversationId,
  aiMessages,
  setAiMessages,
  aiInput,
  setAiInput,
  startFreshRuhChat,
  openRuhConversation,
  loadRuhSidebarAndMemories,
  setAuthModalOpen,
  notify,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [searchQ, setSearchQ] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [menuConvId, setMenuConvId] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [attachmentName, setAttachmentName] = useState('');
  const [memInput, setMemInput] = useState('');
  const abortRef = useRef(null);
  const endRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages, streaming]);

  function stopVoice() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setRuhState(ruhQuietMode ? 'quiet' : 'idle');
  }

  function speakText(text) {
    if (!voiceOn || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = ruhSpeed;
      utter.pitch = 1.04;
      setRuhState('speaking');
      utter.onend = () => setRuhState(ruhQuietMode ? 'quiet' : 'idle');
      utter.onerror = () => setRuhState(ruhQuietMode ? 'quiet' : 'idle');
      window.speechSynthesis.speak(utter);
    } catch {}
  }

  async function streamMessage({ messageText = aiInput, regenerate = false, editFromIndex = null } = {}) {
    if (!user) { setAuthModalOpen(true); return; }
    const text = String(messageText || '').trim();
    if (!text && !regenerate) return;

    stopVoice();
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const fullUserContent = attachmentName && !regenerate ? `${text}\n[Attached: ${attachmentName}]` : text;
    if (!regenerate) {
      setAiInput('');
      setAttachmentName('');
      setAiMessages((prev) => {
        const base = typeof editFromIndex === 'number' ? prev.slice(0, editFromIndex) : prev;
        return [
          ...base,
          { sender: 'user', content: fullUserContent, created_at: new Date().toISOString() },
          { sender: 'ai', content: '', created_at: new Date().toISOString() },
        ];
      });
    } else {
      setAiMessages((prev) => {
        const base = prev.length && prev[prev.length - 1].sender === 'ai' ? prev.slice(0, -1) : prev;
        return [...base, { sender: 'ai', content: '', created_at: new Date().toISOString() }];
      });
    }

    setStreaming(true);
    setRuhState('thinking');

    try {
      const token = getStoredToken();
      const resp = await fetch('/api/ai/stream', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          message: fullUserContent,
          mood: aiMood,
          lang: aiLang,
          style: ruhStyle,
          quiet_mode: ruhQuietMode,
          conversation_id: activeConversationId || undefined,
          regenerate,
          edit_from_index: editFromIndex,
        }),
        signal: controller.signal,
      });

      if (!resp.ok || !resp.body) {
        throw new Error('Could not stream response.');
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let accumulated = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const ln of lines) {
          if (!ln.startsWith('data: ')) continue;
          try {
            const payload = JSON.parse(ln.slice(6));
            if (payload.delta) {
              accumulated += payload.delta;
              setRuhState('speaking');
              setAiMessages((prev) => {
                const copy = [...prev];
                if (copy.length) copy[copy.length - 1] = { ...copy[copy.length - 1], content: accumulated };
                return copy;
              });
            }
            if (payload.done) {
              if (payload.conversation_id) {
                sessionStorage.setItem('heart_ruh_active_conv', payload.conversation_id);
                await loadRuhSidebarAndMemories();
              }
            }
          } catch {}
        }
      }

      setRuhState(ruhQuietMode ? 'calm' : 'happy');
      setTimeout(() => setRuhState(ruhQuietMode ? 'calm' : 'idle'), 1400);
      if (accumulated && voiceOn) speakText(accumulated);
    } catch (err) {
      if (err.name !== 'AbortError') {
        setRuhState('error');
        notify(err.message || 'Connection interrupted.');
        setTimeout(() => setRuhState('idle'), 1500);
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  }

  function stopGenerating() {
    if (abortRef.current) abortRef.current.abort();
    setStreaming(false);
    setRuhState('idle');
  }

  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYesterday = startToday - 86400000;
  const start7d = startToday - 7 * 86400000;
  const filteredConvs = ruhConversations.filter((c) => c.title.toLowerCase().includes(searchQ.toLowerCase()));
  const activeConvs = filteredConvs.filter((c) => !c.archived);
  const archivedConvs = filteredConvs.filter((c) => c.archived);
  const pinnedConvs = activeConvs.filter((c) => c.pinned);
  const unpinnedConvs = activeConvs.filter((c) => !c.pinned);

  const groupedConvs = [
    ['Pinned', pinnedConvs],
    ['Today', unpinnedConvs.filter((c) => new Date(c.updated_at).getTime() >= startToday)],
    ['Yesterday', unpinnedConvs.filter((c) => { const t = new Date(c.updated_at).getTime(); return t >= startYesterday && t < startToday; })],
    ['Previous 7 Days', unpinnedConvs.filter((c) => { const t = new Date(c.updated_at).getTime(); return t >= start7d && t < startYesterday; })],
    ['Older Conversations', unpinnedConvs.filter((c) => new Date(c.updated_at).getTime() < start7d)],
  ];

  return (
    <div className="ai-layout" style={{ gridTemplateColumns: sidebarOpen ? '285px 1fr' : '1fr' }}>
      {/* LEFT SIDEBAR: CONVERSATION HISTORY & MEMORY */}
      {sidebarOpen && (
        <aside className="ai-sidebar card-panel" style={{ gap: 12 }}>
          <div style={{ display: 'flex', gap: 6 }}>
            <button className="btn-primary btn-sm" style={{ flex: 1 }} type="button" onClick={startFreshRuhChat}>+ New Chat</button>
            {ruhConversations.length > 0 && (
              <button
                className="btn-ghost btn-sm"
                type="button"
                title="Clear All Conversations"
                onClick={async () => {
                  if (!window.confirm('Permanently delete ALL saved conversations? Long-term memories will stay safe.')) return;
                  await api('/api/ai/conversations', { method: 'DELETE' });
                  startFreshRuhChat();
                  notify('All conversations cleared.');
                }}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>

          <div style={{ position: 'relative' }}>
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search history..."
              style={{ minHeight: 36, padding: '6px 10px', fontSize: '0.8rem' }}
            />
          </div>

          <div style={{ flex: 1, overflowY: 'auto', maxHeight: 290, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {groupedConvs.map(([lbl, items]) => items.length > 0 && (
              <div key={lbl} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <small style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--gold)', textTransform: 'uppercase' }}>{lbl}</small>
                {items.map((c) => (
                  <div key={c.id} style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 4 }}>
                    <button
                      type="button"
                      className={`mood-btn ${activeConversationId === c.id ? 'active' : ''}`}
                      style={{ flex: 1, minHeight: 34, padding: '6px 8px', fontSize: '0.76rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                      onClick={() => openRuhConversation(c.id)}
                    >
                      {c.pinned ? '📌 ' : ''}{c.title}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      style={{ minHeight: 30, padding: '4px 6px' }}
                      onClick={() => setMenuConvId(menuConvId === c.id ? '' : c.id)}
                    >
                      <MoreVertical size={13} />
                    </button>

                    {menuConvId === c.id && (
                      <div className="card-panel" style={{ position: 'absolute', right: 0, top: 36, zIndex: 40, padding: 6, display: 'flex', flexDirection: 'column', gap: 3, minWidth: 145 }}>
                        <button type="button" className="btn-ghost btn-sm" onClick={async () => {
                          setMenuConvId('');
                          const title = window.prompt('Rename conversation:', c.title);
                          if (!title) return;
                          await api(`/api/ai/conversations/${c.id}`, { method: 'PATCH', body: { title } });
                          loadRuhSidebarAndMemories();
                        }}><Edit3 size={12} /> Rename</button>
                        <button type="button" className="btn-ghost btn-sm" onClick={async () => {
                          setMenuConvId('');
                          await api(`/api/ai/conversations/${c.id}`, { method: 'PATCH', body: { pinned: !c.pinned } });
                          loadRuhSidebarAndMemories();
                        }}><Pin size={12} /> {c.pinned ? 'Unpin' : 'Pin'}</button>
                        <button type="button" className="btn-ghost btn-sm" onClick={async () => {
                          setMenuConvId('');
                          await api(`/api/ai/conversations/${c.id}`, { method: 'PATCH', body: { archived: !c.archived } });
                          loadRuhSidebarAndMemories();
                        }}><Archive size={12} /> {c.archived ? 'Restore' : 'Archive'}</button>
                        <button type="button" className="btn-ghost btn-sm" onClick={async () => {
                          setMenuConvId('');
                          const exp = await api(`/api/ai/conversations/${c.id}/export`);
                          const blob = new Blob([exp.markdown], { type: 'text/markdown' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = exp.filename;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}><Download size={12} /> Export</button>
                        <button type="button" className="btn-danger btn-sm" onClick={async () => {
                          setMenuConvId('');
                          if (!window.confirm(`Permanently delete "${c.title}"?`)) return;
                          await api(`/api/ai/conversations/${c.id}`, { method: 'DELETE' });
                          if (activeConversationId === c.id) startFreshRuhChat();
                          else loadRuhSidebarAndMemories();
                        }}><Trash2 size={12} /> Delete</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}

            {archivedConvs.length > 0 && (
              <div>
                <button type="button" className="chip" style={{ width: '100%', minHeight: 30, fontSize: '0.72rem' }} onClick={() => setShowArchived((s) => !s)}>
                  {showArchived ? 'Hide' : 'Show'} Archived ({archivedConvs.length})
                </button>
                {showArchived && archivedConvs.map((c) => (
                  <div key={c.id} style={{ display: 'flex', gap: 4, marginTop: 4 }}>
                    <button type="button" className="mood-btn" style={{ flex: 1, minHeight: 32, fontSize: '0.73rem' }} onClick={() => openRuhConversation(c.id)}>{c.title}</button>
                    <button type="button" className="btn-soft btn-sm" style={{ minHeight: 30, padding: '2px 8px' }} onClick={async () => {
                      await api(`/api/ai/conversations/${c.id}`, { method: 'PATCH', body: { archived: false } });
                      loadRuhSidebarAndMemories();
                    }}>Restore</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Personality, Language & Memory Brain */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="toggle-row">
              {['Warm', 'Playful', 'Mentor', 'Calm'].map((st) => (
                <button key={st} type="button" className={`mini-toggle ${ruhStyle === st ? 'active' : ''}`} style={{ minHeight: 32, padding: '4px 6px', fontSize: '0.75rem' }} onClick={() => setRuhStyle(st)}>{st}</button>
              ))}
            </div>
            <div className="toggle-row">
              <button type="button" className={`mini-toggle ${aiLang === 'en' ? 'active' : ''}`} style={{ minHeight: 32 }} onClick={() => setAiLang('en')}>English</button>
              <button type="button" className={`mini-toggle ${aiLang === 'hinglish' ? 'active' : ''}`} style={{ minHeight: 32 }} onClick={() => setAiLang('hinglish')}>Hinglish</button>
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              <input type="text" value={memInput} onChange={(e) => setMemInput(e.target.value)} placeholder="Save long-term memory..." style={{ minHeight: 32, padding: '4px 8px', fontSize: '0.76rem' }} />
              <button type="button" className="btn-soft btn-sm" style={{ minHeight: 32 }} onClick={async () => {
                if (!user) { setAuthModalOpen(true); return; }
                if (!memInput.trim()) return;
                const res = await api('/api/ruh/memories', { method: 'POST', body: { category: 'Personal Preferences', fact: memInput } });
                setRuhMemories((m) => [res.memory, ...m]);
                setMemInput('');
                notify('Saved to RUH Memory!');
              }}>+</button>
            </div>
            {ruhMemories.slice(0, 3).map((rm) => (
              <div key={rm.id} className="fee-line" style={{ fontSize: '0.72rem' }}>
                <span>🧠 {rm.fact}</span>
                <button type="button" style={{ border: 'none', background: 'none', color: 'var(--danger)', cursor: 'pointer' }} onClick={async () => {
                  await api(`/api/ruh/memories/${rm.id}`, { method: 'DELETE' });
                  setRuhMemories((prev) => prev.filter((x) => x.id !== rm.id));
                }}>✕</button>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* CENTRAL CHAT AREA */}
      <div className="ai-chat-panel card-panel">
        <div className="chat-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="btn-ghost btn-sm" type="button" onClick={() => setSidebarOpen((s) => !s)}>
              <Search size={13} /> {sidebarOpen ? 'Hide Sidebar' : 'History'}
            </button>
            <div>
              <strong>Ruh · {ruhStyle}</strong>
              <small style={{ display: 'block', color: 'var(--text-muted)', fontSize: '0.73rem' }}>
                {streaming ? 'Streaming response...' : `Crystal Heart State: ${ruhState} · Memory & History separate`}
              </small>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button type="button" className={`mini-toggle ${voiceOn ? 'active' : ''}`} style={{ minHeight: 32, padding: '4px 10px' }} onClick={() => {
              const next = !voiceOn;
              setVoiceOn(next);
              if (!next) stopVoice();
            }}>
              <Volume2 size={13} /> {voiceOn ? 'Voice On' : 'Muted'}
            </button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.75rem', margin: 0, cursor: 'pointer' }}>
              <input type="checkbox" style={{ width: 'auto', minHeight: 'auto' }} checked={ruhQuietMode} onChange={(e) => {
                setRuhQuietMode(e.target.checked);
                setRuhState(e.target.checked ? 'calm' : 'idle');
              }} />
              Quiet
            </label>
          </div>
        </div>

        <div className="chat-messages">
          {aiMessages.length === 0 ? (
            <div style={{ textAlign: 'center', margin: 'auto', maxWidth: 560, padding: '12px' }}>
              <div style={{ width: 170, height: 150, margin: '0 auto 6px' }}>
                <Suspense fallback={<div style={{ fontSize: '2.4rem', paddingTop: 40 }}>❤️</div>}>
                  <Scene3D mood={aiMood} theme={theme} ruhState={ruhState} />
                </Suspense>
              </div>
              <h3 style={{ fontFamily: 'var(--serif)', fontSize: '1.9rem', marginBottom: 4 }}>Hey, I&apos;m Ruh. ❤️</h3>
              <p className="helper-note" style={{ marginBottom: 14 }}>What&apos;s on your mind today?</p>
              <div className="addon-grid">
                {WELCOME_CARDS.map(([title, prompt, m]) => (
                  <button key={title} type="button" className="addon-card" onClick={() => { setAiMood(m); setAiInput(prompt); }}>
                    <strong>{title}</strong>
                  </button>
                ))}
              </div>
            </div>
          ) : aiMessages.map((m, idx) => (
            <div key={idx} className={`msg-row ${m.sender}`}>
              <div className="msg-bubble">
                {m.sender === 'ai' ? (m.content ? renderSafeMarkdown(m.content) : <em>Thinking...</em>) : m.content}
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 3, alignItems: 'center' }}>
                {m.created_at && <span className="msg-time">{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>}
                {m.content && (
                  <button type="button" style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.72rem' }} onClick={() => { navigator.clipboard?.writeText(m.content); notify('Copied!'); }}>
                    <Copy size={11} />
                  </button>
                )}
                {m.sender === 'user' && !streaming && (
                  <button type="button" style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.72rem' }} onClick={() => {
                    const edited = window.prompt('Edit and resend message:', m.content);
                    if (edited && edited.trim()) streamMessage({ messageText: edited.trim(), editFromIndex: idx });
                  }}>
                    <Edit3 size={11} /> Edit
                  </button>
                )}
                {m.sender === 'ai' && m.content && !streaming && (
                  <>
                    {idx === aiMessages.length - 1 && (
                      <button type="button" style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.72rem' }} onClick={() => streamMessage({ regenerate: true })}>
                        <RotateCcw size={11} /> Regenerate
                      </button>
                    )}
                    <button type="button" style={{ border: 'none', background: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.72rem' }} onClick={() => speakText(m.content)}>
                      <Volume2 size={11} /> Read
                    </button>
                    <button type="button" style={{ border: 'none', background: 'none', color: 'var(--gold)', cursor: 'pointer', fontSize: '0.72rem' }} onClick={async () => {
                      const res = await api('/api/ruh/memories', { method: 'POST', body: { category: 'Important Moments', fact: m.content.slice(0, 120) } });
                      setRuhMemories((prev) => [res.memory, ...prev]);
                      notify('Saved to RUH Memory!');
                    }}>
                      <BookmarkPlus size={11} /> Save Memory
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>

        {/* FLOATING GLASS CHAT COMPOSER */}
        <form className="chat-input-bar" style={{ alignItems: 'center', flexWrap: 'wrap' }} onSubmit={(e) => { e.preventDefault(); streamMessage(); }}>
          <input ref={fileRef} type="file" style={{ display: 'none' }} onChange={(e) => {
            if (e.target.files?.[0]) setAttachmentName(e.target.files[0].name);
          }} />
          <button className="btn-ghost btn-sm" type="button" title="Attach context file" onClick={() => fileRef.current?.click()}>
            <Paperclip size={15} />
          </button>
          {attachmentName && <span className="tag offer">{attachmentName} <button type="button" style={{ border: 'none', background: 'none', cursor: 'pointer' }} onClick={() => setAttachmentName('')}>✕</button></span>}
          <textarea
            rows={1}
            value={aiInput}
            onChange={(e) => {
              setAiInput(e.target.value);
              if (!streaming) setRuhState(e.target.value.trim() ? 'listening' : (ruhQuietMode ? 'calm' : 'idle'));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!streaming) streamMessage();
              }
            }}
            placeholder="Share whatever is on your mind... (Enter to send, Shift+Enter for new line)"
            style={{ flex: 1, minHeight: 42, resize: 'none' }}
          />
          <button className="btn-ghost btn-sm" type="button" title="Push-to-Talk Voice Input" onClick={() => {
            stopVoice();
            const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SR) { notify('Voice dictation not supported in this browser.'); return; }
            const rec = new SR();
            rec.lang = aiLang === 'hinglish' ? 'en-IN' : 'en-US';
            setRuhState('listening');
            rec.onresult = (ev) => { setAiInput(ev.results[0][0].transcript); setRuhState('idle'); };
            rec.onerror = () => setRuhState('idle');
            rec.start();
            notify('Listening (Push-to-Talk)...');
          }}>
            <Mic size={15} />
          </button>
          {streaming ? (
            <button className="btn-danger btn-sm" type="button" onClick={stopGenerating}><Square size={14} /> Stop</button>
          ) : (
            <button className="btn-primary btn-sm" type="submit"><Send size={14} /> Send</button>
          )}
        </form>
      </div>
    </div>
  );
}
