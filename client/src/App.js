import React from 'react';
import { SocketProvider, useSocket } from './contexts/SocketContext';
import HomeScreen from './components/Lobby/HomeScreen';
import LobbyScreen from './components/Lobby/LobbyScreen';
import GameScreen from './components/Game/GameScreen';
import GameOverScreen from './components/Game/GameOverScreen';
import NotificationToast from './components/UI/NotificationToast';
import './styles/global.css';

function AppRouter() {
  const { screen, notifications, connected } = useSocket();

  return (
    <div className="app">
      {/* Connection indicator */}
      {!connected && (
        <div className="connection-banner">
          <span className="pulse-dot" /> Reconnecting…
        </div>
      )}

      {/* Screen routing */}
      {screen === 'home' && <HomeScreen />}
      {screen === 'lobby' && <LobbyScreen />}
      {screen === 'game' && <GameScreen />}
      {screen === 'gameover' && <GameOverScreen />}

      {/* Global notifications */}
      <div className="toast-container">
        {notifications.map(n => (
          <NotificationToast key={n.id} notification={n} />
        ))}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <SocketProvider>
      <AppRouter />
    </SocketProvider>
  );
}
