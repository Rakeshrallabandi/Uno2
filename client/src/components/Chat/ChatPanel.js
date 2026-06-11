import React, { useState, useRef, useEffect } from 'react';
import { useSocket } from '../../contexts/SocketContext';

export default function ChatPanel() {
  const { chatMessages, sendChat } = useSocket();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [unread, setUnread] = useState(0);
  const messagesEndRef = useRef(null);
  const prevLengthRef = useRef(chatMessages.length);

  // Track unread messages
  useEffect(() => {
    if (!open && chatMessages.length > prevLengthRef.current) {
      setUnread(u => u + (chatMessages.length - prevLengthRef.current));
    }
    prevLengthRef.current = chatMessages.length;
  }, [chatMessages, open]);

  // Auto-scroll
  useEffect(() => {
    if (open) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, open]);

  const openChat = () => {
    setOpen(true);
    setUnread(0);
  };

  const handleSend = async () => {
    const msg = input.trim();
    if (!msg) return;
    setInput('');
    try {
      await sendChat(msg);
    } catch (_) {}
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      {/* Toggle button */}
      <button
        className={`chat-toggle ${!open && unread > 0 ? 'has-unread' : ''}`}
        onClick={open ? () => setOpen(false) : openChat}
        title="Toggle chat"
        style={{ position: 'fixed' }}
      >
        {open ? '✕' : '💬'}
        {!open && unread > 0 && (
          <span style={{
            position: 'absolute',
            top: -4, right: -4,
            background: 'var(--red)',
            color: 'white',
            borderRadius: '50%',
            width: 18, height: 18,
            fontSize: '0.65rem',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '2px solid var(--bg)',
          }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Panel */}
      <div className={`chat-panel ${open ? 'open' : ''}`}>
        <div className="chat-header">
          <span>💬 Chat</span>
          <button
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: '1rem' }}
            onClick={() => setOpen(false)}
          >
            ✕
          </button>
        </div>

        <div className="chat-messages">
          {chatMessages.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center', padding: 16 }}>
              No messages yet. Say hello! 👋
            </div>
          )}
          {chatMessages.map(msg => (
            <div key={msg.id} className="chat-message">
              <span className="chat-msg-avatar">{msg.avatar}</span>
              <div className="chat-msg-body">
                <div className="chat-msg-name">{msg.playerName}</div>
                <div className="chat-msg-text">{msg.message}</div>
              </div>
            </div>
          ))}
          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-row">
          <input
            className="chat-input"
            placeholder="Type a message…"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            maxLength={200}
          />
          <button
            className="btn btn-blue btn-sm"
            onClick={handleSend}
            disabled={!input.trim()}
          >
            Send
          </button>
        </div>
      </div>
    </>
  );
}
