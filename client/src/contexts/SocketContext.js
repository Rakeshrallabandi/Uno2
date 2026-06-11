/**
 * Socket Context
 * Provides Socket.IO connection and all game state to the entire app
 */

import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from 'react';
import { io } from 'socket.io-client';

const SERVER_URL = process.env.REACT_APP_SERVER_URL || window.location.origin;

const SocketContext = createContext(null);

export function SocketProvider({ children }) {
  const socketRef = useRef(null);
  const [connected, setConnected] = useState(false);

  // ─── App State ─────────────────────────────────────────────────────────────
  const [screen, setScreen] = useState('home'); // home | lobby | game | gameover
  const [roomCode, setRoomCode] = useState('');
  const [playerId, setPlayerId] = useState('');
  const [lobbyState, setLobbyState] = useState(null);
  const [gameState, setGameState] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [lastCardPlayed, setLastCardPlayed] = useState(null);
  const [unoFlash, setUnoFlash] = useState(null); // playerName who called UNO
  const [challengeFlash, setChallengeFlash] = useState(null);
  const [winner, setWinner] = useState(null);
  const [gameHistory, setGameHistory] = useState([]);
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('uno-dark') === 'true'
  );

  // ─── Socket Setup ──────────────────────────────────────────────────────────
  useEffect(() => {
    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      console.log('✅ Connected to server');
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    // ── Lobby Events ──
    socket.on('lobby:state', (state) => {
      setLobbyState(state);
    });

    // ── Game Events ──
    socket.on('game:started', () => {
      setScreen('game');
      setWinner(null);
    });

    socket.on('game:state', (state) => {
      setGameState(state);
    });

    socket.on('game:cardPlayed', (data) => {
      setLastCardPlayed(data);
      // Clear after animation
      setTimeout(() => setLastCardPlayed(null), 1500);
    });

    socket.on('game:unoCalled', (data) => {
      setUnoFlash(data);
      setTimeout(() => setUnoFlash(null), 2500);
    });

    socket.on('game:unoChallenge', (data) => {
      setChallengeFlash(data);
      setTimeout(() => setChallengeFlash(null), 3000);
    });

    socket.on('game:over', (data) => {
      setWinner(data.winner);
      setGameHistory(data.gameHistory || []);
      setScreen('gameover');
    });

    socket.on('game:backToLobby', () => {
      setScreen('lobby');
      setGameState(null);
      setWinner(null);
    });

    socket.on('game:notification', (data) => {
      addNotification(data.message, data.type);
    });

    // ── Chat Events ──
    socket.on('chat:message', (msg) => {
      setChatMessages(prev => [...prev, msg]);
    });

    return () => {
      socket.disconnect();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─── Dark Mode Persistence ─────────────────────────────────────────────────
  useEffect(() => {
    localStorage.setItem('uno-dark', darkMode);
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // ─── Helpers ───────────────────────────────────────────────────────────────
  const addNotification = useCallback((message, type = 'info') => {
    const id = Date.now();
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  }, []);

  const emit = useCallback((event, data) => {
    return new Promise((resolve, reject) => {
      if (!socketRef.current?.connected) {
        reject(new Error('Not connected'));
        return;
      }
      socketRef.current.emit(event, data, (response) => {
        if (response?.error) {
          reject(new Error(response.error));
        } else {
          resolve(response);
        }
      });
    });
  }, []);

  // ─── Game Actions ──────────────────────────────────────────────────────────
  const createRoom = useCallback(async (playerName, avatar) => {
    const res = await emit('room:create', { playerName, avatar });
    setRoomCode(res.roomCode);
    setPlayerId(res.playerId);
    setLobbyState(res.room);
    setChatMessages([]);
    setScreen('lobby');
    return res;
  }, [emit]);

  const joinRoom = useCallback(async (code, playerName, avatar) => {
    const res = await emit('room:join', { roomCode: code, playerName, avatar });
    setRoomCode(res.roomCode);
    setPlayerId(res.playerId);
    setLobbyState(res.room);
    setChatMessages([]);
    if (res.room?.status === 'playing') {
      setScreen('game');
    } else {
      setScreen('lobby');
    }
    return res;
  }, [emit]);

  const startGame = useCallback(() => emit('game:start', {}), [emit]);

  const playCard = useCallback((cardId, chosenColor) =>
    emit('game:playCard', { cardId, chosenColor }), [emit]);

  const drawCard = useCallback(() => emit('game:drawCard', {}), [emit]);

  const callUno = useCallback(() => emit('game:callUno', {}), [emit]);

  const challengeUno = useCallback((targetPlayerId) =>
    emit('game:challengeUno', { targetPlayerId }), [emit]);

  const sendChat = useCallback((message) => emit('chat:send', { message }), [emit]);

  const playAgain = useCallback(() => emit('game:playAgain', {}), [emit]);

  const leaveRoom = useCallback(() => {
    setScreen('home');
    setRoomCode('');
    setPlayerId('');
    setLobbyState(null);
    setGameState(null);
    setWinner(null);
    setChatMessages([]);
    // Disconnect and reconnect to reset server-side state
    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current.connect();
    }
  }, []);

  // ─── Derived State ─────────────────────────────────────────────────────────
  const isMyTurn = gameState?.currentPlayerId === playerId;
  const isHost = lobbyState?.hostId === playerId;
  const myPlayer = gameState
    ? { hand: gameState.myHand, ...gameState.players?.find(p => p.id === playerId) }
    : null;

  const value = {
    // Connection
    connected,
    // State
    screen, setScreen,
    roomCode,
    playerId,
    lobbyState,
    gameState,
    chatMessages,
    notifications,
    lastCardPlayed,
    unoFlash,
    challengeFlash,
    winner,
    gameHistory,
    darkMode, setDarkMode,
    // Derived
    isMyTurn,
    isHost,
    myPlayer,
    // Actions
    createRoom,
    joinRoom,
    startGame,
    playCard,
    drawCard,
    callUno,
    challengeUno,
    sendChat,
    playAgain,
    leaveRoom,
    addNotification,
  };

  return (
    <SocketContext.Provider value={value}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}
