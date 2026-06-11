/**
 * Socket.IO Event Handlers
 * All real-time game events are processed here
 */

/**
 * Emit game state to all players in a room (each sees only their own cards)
 */
function broadcastGameState(io, room) {
  if (!room.game) return;

  room.players.forEach(player => {
    if (!player.socketId) return;
    const playerState = room.game.toPlayerState(player.id);
    io.to(player.socketId).emit('game:state', playerState);
  });
}

/**
 * Emit lobby state to all players in a room
 */
function broadcastLobbyState(io, room) {
  const lobbyState = {
    code: room.code,
    hostId: room.hostId,
    status: room.status,
    players: room.players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      connected: p.connected,
      wins: p.wins,
    })),
    gameHistory: room.gameHistory,
  };
  io.to(room.code).emit('lobby:state', lobbyState);
}

function setupSocketHandlers(io, gameStore) {
  io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    // ─── Room Creation ───────────────────────────────────────────────────────
    socket.on('room:create', ({ playerName, avatar }, callback) => {
      try {
        if (!playerName?.trim()) {
          return callback?.({ error: 'Player name is required' });
        }

        const { room, playerId } = gameStore.createRoom(
          socket.id,
          playerName.trim().slice(0, 20),
          avatar
        );

        socket.join(room.code);

        callback?.({
          success: true,
          roomCode: room.code,
          playerId,
          room: {
            code: room.code,
            hostId: room.hostId,
            players: room.players.map(p => ({
              id: p.id,
              name: p.name,
              avatar: p.avatar,
              connected: p.connected,
              wins: p.wins,
            })),
          },
        });

        broadcastLobbyState(io, room);
        console.log(`🏠 Room ${room.code} created by ${playerName}`);
      } catch (err) {
        console.error('room:create error', err);
        callback?.({ error: 'Failed to create room' });
      }
    });

    // ─── Room Join ───────────────────────────────────────────────────────────
    socket.on('room:join', ({ roomCode, playerName, avatar }, callback) => {
      try {
        if (!playerName?.trim()) {
          return callback?.({ error: 'Player name is required' });
        }
        if (!roomCode?.trim()) {
          return callback?.({ error: 'Room code is required' });
        }

        const result = gameStore.joinRoom(
          roomCode.trim().toUpperCase(),
          socket.id,
          playerName.trim().slice(0, 20),
          avatar
        );

        if (result.error) {
          return callback?.({ error: result.error });
        }

        const { room, playerId, reconnected } = result;
        socket.join(room.code);

        callback?.({
          success: true,
          roomCode: room.code,
          playerId,
          reconnected: !!reconnected,
          room: {
            code: room.code,
            hostId: room.hostId,
            status: room.status,
            players: room.players.map(p => ({
              id: p.id,
              name: p.name,
              avatar: p.avatar,
              connected: p.connected,
              wins: p.wins,
            })),
          },
        });

        broadcastLobbyState(io, room);

        // If game is in progress, send current game state
        if (room.status === 'playing' && room.game) {
          const playerState = room.game.toPlayerState(playerId);
          socket.emit('game:state', playerState);
          // Notify others of reconnect
          socket.to(room.code).emit('game:notification', {
            type: 'reconnect',
            message: `${playerName} reconnected`,
          });
        }

        console.log(`👤 ${playerName} joined room ${room.code}${reconnected ? ' (reconnected)' : ''}`);
      } catch (err) {
        console.error('room:join error', err);
        callback?.({ error: 'Failed to join room' });
      }
    });

    // ─── Start Game ──────────────────────────────────────────────────────────
    socket.on('game:start', (_, callback) => {
      try {
        const room = gameStore.getRoomBySocket(socket.id);
        const playerId = gameStore.getPlayerIdBySocket(socket.id);

        if (!room) return callback?.({ error: 'Not in a room' });

        const result = gameStore.startGame(room.code, playerId);
        if (result.error) {
          return callback?.({ error: result.error });
        }

        // Notify all players game is starting
        io.to(room.code).emit('game:started');

        // Send individual game states
        broadcastGameState(io, room);

        callback?.({ success: true });
        console.log(`🎮 Game started in room ${room.code}`);
      } catch (err) {
        console.error('game:start error', err);
        callback?.({ error: 'Failed to start game' });
      }
    });

    // ─── Play Card ───────────────────────────────────────────────────────────
    socket.on('game:playCard', ({ cardId, chosenColor }, callback) => {
      try {
        const room = gameStore.getRoomBySocket(socket.id);
        const playerId = gameStore.getPlayerIdBySocket(socket.id);

        if (!room?.game) return callback?.({ error: 'No active game' });

        const result = room.game.playCard(playerId, cardId, chosenColor);

        if (!result.success) {
          return callback?.({ error: result.error });
        }

        // Broadcast updated state to all
        broadcastGameState(io, room);

        // Emit sound/animation events
        io.to(room.code).emit('game:cardPlayed', {
          playerId,
          playerName: room.players.find(p => p.id === playerId)?.name,
          cardValue: room.game.topCard.value,
          cardColor: room.game.topCard.color,
          currentColor: room.game.currentColor,
          effects: result.effects,
        });

        // Win condition
        if (result.winner) {
          gameStore.recordWin(room.code, result.winner.id);
          io.to(room.code).emit('game:over', {
            winner: result.winner,
            gameHistory: room.gameHistory,
          });
        }

        callback?.({ success: true, effects: result.effects });
      } catch (err) {
        console.error('game:playCard error', err);
        callback?.({ error: 'Failed to play card' });
      }
    });

    // ─── Draw Card ───────────────────────────────────────────────────────────
    socket.on('game:drawCard', (_, callback) => {
      try {
        const room = gameStore.getRoomBySocket(socket.id);
        const playerId = gameStore.getPlayerIdBySocket(socket.id);

        if (!room?.game) return callback?.({ error: 'No active game' });

        const result = room.game.drawCard(playerId);

        if (!result.success) {
          return callback?.({ error: result.error });
        }

        broadcastGameState(io, room);

        io.to(room.code).emit('game:cardDrawn', {
          playerId,
          playerName: room.players.find(p => p.id === playerId)?.name,
          count: result.drawnCards.length,
        });

        // Send drawn cards only to this player
        callback?.({
          success: true,
          drawnCards: result.drawnCards,
          skippedTurn: result.skippedTurn,
        });
      } catch (err) {
        console.error('game:drawCard error', err);
        callback?.({ error: 'Failed to draw card' });
      }
    });

    // ─── Call UNO ────────────────────────────────────────────────────────────
    socket.on('game:callUno', (_, callback) => {
      try {
        const room = gameStore.getRoomBySocket(socket.id);
        const playerId = gameStore.getPlayerIdBySocket(socket.id);

        if (!room?.game) return callback?.({ error: 'No active game' });

        const result = room.game.callUno(playerId);

        if (!result.success) {
          return callback?.({ error: result.error });
        }

        const player = room.players.find(p => p.id === playerId);
        io.to(room.code).emit('game:unoCalled', {
          playerId,
          playerName: player?.name,
          avatar: player?.avatar,
        });

        broadcastGameState(io, room);
        callback?.({ success: true });
      } catch (err) {
        console.error('game:callUno error', err);
        callback?.({ error: 'Failed to call UNO' });
      }
    });

    // ─── Challenge UNO ───────────────────────────────────────────────────────
    socket.on('game:challengeUno', ({ targetPlayerId }, callback) => {
      try {
        const room = gameStore.getRoomBySocket(socket.id);
        const challengerId = gameStore.getPlayerIdBySocket(socket.id);

        if (!room?.game) return callback?.({ error: 'No active game' });

        const result = room.game.challengeUno(challengerId, targetPlayerId);

        if (!result.success) {
          return callback?.({ error: result.error });
        }

        broadcastGameState(io, room);

        const challenger = room.players.find(p => p.id === challengerId);
        io.to(room.code).emit('game:unoChallenge', {
          challengerName: challenger?.name,
          penalizedName: result.penalized,
        });

        callback?.({ success: true });
      } catch (err) {
        console.error('game:challengeUno error', err);
        callback?.({ error: 'Failed to challenge UNO' });
      }
    });

    // ─── Chat ────────────────────────────────────────────────────────────────
    socket.on('chat:send', ({ message }, callback) => {
      try {
        const room = gameStore.getRoomBySocket(socket.id);
        const playerId = gameStore.getPlayerIdBySocket(socket.id);

        if (!room) return callback?.({ error: 'Not in a room' });

        const chatMsg = gameStore.addChatMessage(room.code, playerId, message);
        if (!chatMsg) return callback?.({ error: 'Failed to send message' });

        io.to(room.code).emit('chat:message', chatMsg);
        callback?.({ success: true });
      } catch (err) {
        console.error('chat:send error', err);
        callback?.({ error: 'Failed to send message' });
      }
    });

    // ─── Play Again ──────────────────────────────────────────────────────────
    socket.on('game:playAgain', (_, callback) => {
      try {
        const room = gameStore.getRoomBySocket(socket.id);
        const playerId = gameStore.getPlayerIdBySocket(socket.id);

        if (!room) return callback?.({ error: 'Not in a room' });
        if (room.hostId !== playerId) {
          return callback?.({ error: 'Only the host can restart' });
        }

        gameStore.resetToLobby(room.code);
        broadcastLobbyState(io, room);
        io.to(room.code).emit('game:backToLobby');
        callback?.({ success: true });
      } catch (err) {
        console.error('game:playAgain error', err);
        callback?.({ error: 'Failed to reset game' });
      }
    });

    // ─── Disconnect ──────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      const { room, playerId } = gameStore.handleDisconnect(socket.id);

      if (room && playerId) {
        const player = room.players.find(p => p.id === playerId);

        if (room.status === 'lobby') {
          broadcastLobbyState(io, room);
        } else if (room.status === 'playing') {
          io.to(room.code).emit('game:notification', {
            type: 'disconnect',
            message: `${player?.name || 'A player'} disconnected`,
          });
          broadcastGameState(io, room);
        }
      }

      console.log(`🔌 Client disconnected: ${socket.id}`);
    });
  });
}

module.exports = { setupSocketHandlers };
