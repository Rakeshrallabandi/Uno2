import React, { useState } from 'react';
import { useSocket } from '../../contexts/SocketContext';
import ChatPanel from '../Chat/ChatPanel';

export default function LobbyScreen() {
  const {
    roomCode, lobbyState, playerId,
    isHost, startGame, leaveRoom,
    addNotification, darkMode, setDarkMode,
  } = useSocket();

  const [starting, setStarting] = useState(false);
  const [copied, setCopied] = useState(false);

  const players = lobbyState?.players || [];
  const canStart = isHost && players.filter(p => p.connected).length >= 2;
  const inviteUrl = `${window.location.origin}?room=${roomCode}`;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addNotification('Copy failed — share code manually', 'error');
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      addNotification('Invite link copied! 🔗', 'info');
    } catch {
      addNotification('Copy failed', 'error');
    }
  };

  const shareLink = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join my UNO game!',
          text: `Join my UNO game with code: ${roomCode}`,
          url: inviteUrl,
        });
      } catch (_) {}
    } else {
      copyLink();
    }
  };

  const handleStart = async () => {
    setStarting(true);
    try {
      await startGame();
    } catch (err) {
      addNotification(err.message, 'error');
      setStarting(false);
    }
  };

  return (
    <div className="screen" style={{ paddingBottom: 80 }}>
      {/* Header */}
      <div className="lobby-header">
        <button className="btn btn-secondary btn-sm" onClick={leaveRoom}>
          ← Leave
        </button>

        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            Room Code
          </div>
          <div className="room-code-badge" onClick={copyCode}>
            {copied ? '✅ Copied!' : roomCode}
          </div>
        </div>

        <button className="btn btn-secondary btn-icon" onClick={() => setDarkMode(d => !d)}>
          {darkMode ? '☀️' : '🌙'}
        </button>
      </div>

      {/* Content */}
      <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {/* Invite section */}
        <div className="card">
          <div style={{ fontWeight: 800, marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
            📨 Invite Friends
          </div>
          <div className="invite-section">
            <span className="invite-link-text">{inviteUrl}</span>
            <button className="btn btn-blue btn-sm" onClick={copyLink}>Copy</button>
          </div>
          <button
            className="btn btn-secondary btn-full"
            style={{ marginTop: 10 }}
            onClick={shareLink}
          >
            📤 Share Invite
          </button>
        </div>

        {/* Players list */}
        <div className="card">
          <div style={{ fontWeight: 800, marginBottom: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span>👥 Players ({players.filter(p => p.connected).length}/6)</span>
            {players.length < 2 && (
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Need 1 more
              </span>
            )}
          </div>
          <div className="player-list">
            {players.map(player => (
              <div
                key={player.id}
                className={[
                  'player-item',
                  player.id === lobbyState?.hostId && 'is-host',
                  !player.connected && 'disconnected',
                ].filter(Boolean).join(' ')}
              >
                <div className="player-avatar">{player.avatar}</div>
                <div className="player-name">
                  {player.name}
                  {player.id === playerId && (
                    <span style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: '0.8rem' }}> (you)</span>
                  )}
                </div>
                {player.id === lobbyState?.hostId && (
                  <span className="host-badge">Host</span>
                )}
                {!player.connected && (
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>disconnected</span>
                )}
                {player.wins > 0 && (
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--yellow)' }}>
                    🏆 {player.wins}
                  </span>
                )}
              </div>
            ))}

            {/* Empty slots */}
            {Array.from({ length: Math.max(0, 2 - players.length) }).map((_, i) => (
              <div key={`empty-${i}`} className="player-item" style={{ opacity: 0.4, border: '1.5px dashed var(--border)' }}>
                <div className="player-avatar" style={{ background: 'none' }}>👤</div>
                <div className="player-name" style={{ color: 'var(--text-muted)' }}>Waiting for player…</div>
              </div>
            ))}
          </div>
        </div>

        {/* Game rules reminder */}
        <div className="card" style={{ background: 'var(--surface2)', border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 800, marginBottom: 8 }}>📋 Quick Rules</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 600, lineHeight: 1.6 }}>
            Match color or value • Draw if you can't play • Press UNO with 1 card left • First to 0 cards wins!
          </div>
        </div>

        {/* Start button */}
        {isHost ? (
          <button
            className="btn btn-primary btn-lg btn-full"
            onClick={handleStart}
            disabled={!canStart || starting}
          >
            {starting ? 'Starting…' : canStart ? '🚀 Start Game' : `Need ${2 - players.filter(p => p.connected).length} more player(s)`}
          </button>
        ) : (
          <div style={{
            textAlign: 'center',
            padding: 16,
            background: 'var(--surface2)',
            borderRadius: 'var(--r-md)',
            color: 'var(--text-muted)',
            fontWeight: 700,
          }}>
            ⏳ Waiting for host to start…
          </div>
        )}
      </div>

      <ChatPanel />
    </div>
  );
}
