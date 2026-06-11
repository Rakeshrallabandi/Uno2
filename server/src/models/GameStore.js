/**
 * GameStore - In-memory storage for all active rooms and games
 * Acts as a simple database for the MVP
 */

const { customAlphabet } = require('nanoid');
const { UnoGame } = require('./UnoGame');

// 6-character room codes: uppercase letters + numbers, no ambiguous chars
const generateRoomCode = customAlphabet('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 6);

const MAX_PLAYERS = 6;
const MIN_PLAYERS = 2;
const ROOM_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours

class GameStore {
  constructor() {
    /** @type {Map<string, Room>} */
    this.rooms = new Map();

    /** @type {Map<string, string>} socketId -> roomCode */
    this.socketToRoom = new Map();

    /** @type {Map<string, string>} socketId -> playerId */
    this.socketToPlayer = new Map();
  }

  // ─── Room Management ───────────────────────────────────────────────────────

  createRoom(hostSocketId, hostName, hostAvatar) {
    const code = generateRoomCode();
    const hostId = `player_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    const room = {
      code,
      hostId,
      status: 'lobby', // lobby | playing | finished
      players: [{
        id: hostId,
        socketId: hostSocketId,
        name: hostName,
        avatar: hostAvatar || '🎮',
        connected: true,
        wins: 0,
      }],
      game: null,
      chat: [],
      gameHistory: [],
      createdAt: Date.now(),
      lastActivityAt: Date.now(),
    };

    this.rooms.set(code, room);
    this.socketToRoom.set(hostSocketId, code);
    this.socketToPlayer.set(hostSocketId, hostId);

    return { room, playerId: hostId };
  }

  joinRoom(code, socketId, playerName, playerAvatar) {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return { error: 'Room not found' };
    if (room.status !== 'lobby') return { error: 'Game already in progress' };
    if (room.players.length >= MAX_PLAYERS) return { error: 'Room is full' };

    // Check for reconnect (same name in room)
    const existingPlayer = room.players.find(
      p => p.name.toLowerCase() === playerName.toLowerCase()
    );

    if (existingPlayer) {
      // Reconnect existing player
      existingPlayer.socketId = socketId;
      existingPlayer.connected = true;
      this.socketToRoom.set(socketId, code);
      this.socketToPlayer.set(socketId, existingPlayer.id);
      return { room, playerId: existingPlayer.id, reconnected: true };
    }

    const playerId = `player_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    room.players.push({
      id: playerId,
      socketId,
      name: playerName,
      avatar: playerAvatar || '🎮',
      connected: true,
      wins: 0,
    });

    room.lastActivityAt = Date.now();
    this.socketToRoom.set(socketId, code);
    this.socketToPlayer.set(socketId, playerId);

    return { room, playerId };
  }

  startGame(code, requestingPlayerId) {
    const room = this.rooms.get(code);
    if (!room) return { error: 'Room not found' };
    if (room.hostId !== requestingPlayerId) return { error: 'Only the host can start the game' };
    if (room.status !== 'lobby') return { error: 'Game already started' };

    const connectedPlayers = room.players.filter(p => p.connected);
    if (connectedPlayers.length < MIN_PLAYERS) {
      return { error: `Need at least ${MIN_PLAYERS} players to start` };
    }

    room.game = new UnoGame(code, connectedPlayers);
    room.status = 'playing';
    room.lastActivityAt = Date.now();

    return { room, game: room.game };
  }

  // ─── Player/Socket Lookup ──────────────────────────────────────────────────

  getRoomBySocket(socketId) {
    const code = this.socketToRoom.get(socketId);
    return code ? this.rooms.get(code) : null;
  }

  getPlayerIdBySocket(socketId) {
    return this.socketToPlayer.get(socketId);
  }

  getRoomByCode(code) {
    return this.rooms.get(code?.toUpperCase());
  }

  // ─── Disconnect Handling ───────────────────────────────────────────────────

  handleDisconnect(socketId) {
    const room = this.getRoomBySocket(socketId);
    const playerId = this.getPlayerIdBySocket(socketId);

    if (room && playerId) {
      const player = room.players.find(p => p.id === playerId);
      if (player) {
        player.connected = false;
      }
      room.lastActivityAt = Date.now();

      // If all players disconnected from lobby, mark for cleanup
      const anyConnected = room.players.some(p => p.connected);
      if (!anyConnected && room.status === 'lobby') {
        room.status = 'empty';
      }
    }

    this.socketToRoom.delete(socketId);
    this.socketToPlayer.delete(socketId);

    return { room, playerId };
  }

  // ─── Chat ──────────────────────────────────────────────────────────────────

  addChatMessage(code, playerId, message) {
    const room = this.rooms.get(code);
    if (!room) return null;

    const player = room.players.find(p => p.id === playerId);
    if (!player) return null;

    // Sanitize
    const sanitized = message.trim().slice(0, 200);
    if (!sanitized) return null;

    const chatMsg = {
      id: `msg_${Date.now()}`,
      playerId,
      playerName: player.name,
      avatar: player.avatar,
      message: sanitized,
      timestamp: new Date().toISOString(),
    };

    room.chat.push(chatMsg);

    // Keep last 100 messages
    if (room.chat.length > 100) {
      room.chat = room.chat.slice(-100);
    }

    room.lastActivityAt = Date.now();
    return chatMsg;
  }

  // ─── Leaderboard ──────────────────────────────────────────────────────────

  recordWin(code, winnerId) {
    const room = this.rooms.get(code);
    if (!room) return;

    const winner = room.players.find(p => p.id === winnerId);
    if (winner) winner.wins++;

    room.gameHistory.push({
      gameId: room.game?.id,
      winnerId,
      winnerName: winner?.name,
      players: room.players.map(p => ({ id: p.id, name: p.name, wins: p.wins })),
      timestamp: new Date().toISOString(),
    });
  }

  resetToLobby(code) {
    const room = this.rooms.get(code);
    if (!room) return null;
    room.game = null;
    room.status = 'lobby';
    // Mark all as connected (they're still in the room)
    room.players.forEach(p => { if (p.connected) p.connected = true; });
    return room;
  }

  // ─── Stats ─────────────────────────────────────────────────────────────────

  getRoomCount() {
    return this.rooms.size;
  }

  cleanupStaleRooms() {
    const now = Date.now();
    let cleaned = 0;

    for (const [code, room] of this.rooms.entries()) {
      const age = now - room.lastActivityAt;
      const isEmpty = !room.players.some(p => p.connected);

      if (age > ROOM_TTL_MS || (isEmpty && age > 30 * 60 * 1000)) {
        // Clean up socket mappings
        room.players.forEach(p => {
          if (p.socketId) {
            this.socketToRoom.delete(p.socketId);
            this.socketToPlayer.delete(p.socketId);
          }
        });
        this.rooms.delete(code);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      console.log(`🧹 Cleaned up ${cleaned} stale rooms`);
    }
  }
}

module.exports = { GameStore };
