/**
 * REST API Routes
 * Used for room validation and status checks
 */

const { Router } = require('express');

function gameRoutes(gameStore) {
  const router = Router();

  // Check if a room exists and is joinable
  router.get('/room/:code', (req, res) => {
    const room = gameStore.getRoomByCode(req.params.code);

    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }

    res.json({
      code: room.code,
      status: room.status,
      playerCount: room.players.length,
      maxPlayers: 6,
      canJoin: room.status === 'lobby' && room.players.length < 6,
      players: room.players.map(p => ({
        name: p.name,
        avatar: p.avatar,
        connected: p.connected,
      })),
    });
  });

  // Get leaderboard for a room
  router.get('/room/:code/leaderboard', (req, res) => {
    const room = gameStore.getRoomByCode(req.params.code);
    if (!room) return res.status(404).json({ error: 'Room not found' });

    const leaderboard = room.players
      .map(p => ({ name: p.name, avatar: p.avatar, wins: p.wins }))
      .sort((a, b) => b.wins - a.wins);

    res.json({ leaderboard, gameHistory: room.gameHistory });
  });

  // Server stats
  router.get('/stats', (req, res) => {
    res.json({
      activeRooms: gameStore.getRoomCount(),
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}

module.exports = gameRoutes;
