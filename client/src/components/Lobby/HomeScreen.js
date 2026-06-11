import React, { useState, useEffect } from 'react';
import { useSocket } from '../../contexts/SocketContext';
import { useSounds } from '../../hooks/useSounds';

const AVATARS = ['🎮','🦊','🐱','🦁','🐯','🐻','🐼','🐸','🦋','🐙','🎃','🤖','👾','🎯','🔥'];

export default function HomeScreen() {
  const { createRoom, joinRoom, addNotification, darkMode, setDarkMode, connected } = useSocket();
  const sounds = useSounds();

  const [tab, setTab] = useState('create'); // create | join
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('uno-name') || '');
  const [roomCode, setRoomCode] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState(() => localStorage.getItem('uno-avatar') || '🎮');
  const [loading, setLoading] = useState(false);
  const [soundOn, setSoundOn] = useState(() => localStorage.getItem('uno-sounds') !== 'false');

  // Pre-fill room code from URL ?room=XXXX
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setRoomCode(code.toUpperCase());
      setTab('join');
    }
  }, []);

  const saveName = (name) => {
    setPlayerName(name);
    localStorage.setItem('uno-name', name);
  };

  const saveAvatar = (av) => {
    setSelectedAvatar(av);
    localStorage.setItem('uno-avatar', av);
  };

  const handleCreate = async () => {
    if (!playerName.trim()) {
      addNotification('Enter your name first!', 'error');
      return;
    }
    setLoading(true);
    try {
      await createRoom(playerName.trim(), selectedAvatar);
      sounds.join();
    } catch (err) {
      addNotification(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async () => {
    if (!playerName.trim()) { addNotification('Enter your name!', 'error'); return; }
    if (!roomCode.trim()) { addNotification('Enter room code!', 'error'); return; }
    setLoading(true);
    try {
      await joinRoom(roomCode.trim().toUpperCase(), playerName.trim(), selectedAvatar);
      sounds.join();
    } catch (err) {
      addNotification(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    sounds.toggle(next);
  };

  return (
    <div className="screen-center" style={{ maxWidth: 440, margin: '0 auto', width: '100%' }}>
      {/* Top bar */}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
        <button className="btn btn-secondary btn-icon" onClick={toggleSound} title="Toggle sound">
          {soundOn ? '🔊' : '🔇'}
        </button>
        <button className="btn btn-secondary btn-icon" onClick={() => setDarkMode(d => !d)} title="Toggle dark mode">
          {darkMode ? '☀️' : '🌙'}
        </button>
      </div>

      {/* Logo */}
      <div className="home-hero">
        <span className="uno-logo">UNO</span>
        <div className="uno-tagline">Online Multiplayer</div>
      </div>

      {/* Connection status */}
      {!connected && (
        <div style={{
          background: 'rgba(229,62,62,0.1)',
          border: '1.5px solid var(--red)',
          borderRadius: 'var(--r-md)',
          padding: '8px 16px',
          fontSize: '0.85rem',
          fontWeight: 700,
          color: 'var(--red)',
        }}>
          ⚠️ Connecting to server…
        </div>
      )}

      {/* Main card */}
      <div className="card" style={{ width: '100%' }}>
        {/* Name */}
        <div className="input-group" style={{ marginBottom: 16 }}>
          <label className="input-label">Your Name</label>
          <input
            className="input"
            placeholder="Enter your name"
            value={playerName}
            onChange={e => saveName(e.target.value)}
            maxLength={20}
            onKeyDown={e => e.key === 'Enter' && (tab === 'create' ? handleCreate() : handleJoin())}
          />
        </div>

        {/* Avatar picker */}
        <div className="input-group" style={{ marginBottom: 20 }}>
          <label className="input-label">Avatar</label>
          <div className="avatar-grid">
            {AVATARS.map(av => (
              <button
                key={av}
                className={`avatar-option ${selectedAvatar === av ? 'selected' : ''}`}
                onClick={() => saveAvatar(av)}
              >
                {av}
              </button>
            ))}
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            className={`btn btn-full ${tab === 'create' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('create')}
          >
            ➕ Create Room
          </button>
          <button
            className={`btn btn-full ${tab === 'join' ? 'btn-blue' : 'btn-secondary'}`}
            onClick={() => setTab('join')}
          >
            🚪 Join Room
          </button>
        </div>

        {tab === 'create' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', fontWeight: 600, textAlign: 'center' }}>
              Create a new room and invite friends with a room code.
            </p>
            <button
              className="btn btn-primary btn-lg btn-full"
              onClick={handleCreate}
              disabled={loading || !connected}
            >
              {loading ? 'Creating…' : '🃏 Create Game'}
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="input-group">
              <label className="input-label">Room Code</label>
              <input
                className="input"
                placeholder="e.g. ABC123"
                value={roomCode}
                onChange={e => setRoomCode(e.target.value.toUpperCase())}
                maxLength={8}
                style={{ letterSpacing: '0.2em', fontWeight: 900, textTransform: 'uppercase' }}
                onKeyDown={e => e.key === 'Enter' && handleJoin()}
              />
            </div>
            <button
              className="btn btn-blue btn-lg btn-full"
              onClick={handleJoin}
              disabled={loading || !connected}
            >
              {loading ? 'Joining…' : '🚀 Join Game'}
            </button>
          </div>
        )}
      </div>

      <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center', fontWeight: 600 }}>
        2–6 players · Mobile friendly · No account needed
      </div>
    </div>
  );
}
