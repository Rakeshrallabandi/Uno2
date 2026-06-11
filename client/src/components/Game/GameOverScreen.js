import React, { useEffect } from 'react';
import { useSocket } from '../../contexts/SocketContext';
import { useSounds } from '../../hooks/useSounds';

export default function GameOverScreen() {
  const { winner, lobbyState, playerId, isHost, playAgain, leaveRoom, gameHistory } = useSocket();
  const sounds = useSounds();

  useEffect(() => {
    sounds.win();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const players = lobbyState?.players || [];
  const sorted = [...players].sort((a, b) => b.wins - a.wins);
  const iWon = winner?.id === playerId;

  return (
    <div className="gameover-screen fade-in">
      <div className="winner-trophy">{iWon ? '🏆' : '🎮'}</div>

      <div>
        <div className="winner-name" style={{ color: 'var(--yellow)' }}>
          {winner?.avatar} {winner?.name}
        </div>
        <div style={{ color: 'var(--text-muted)', fontWeight: 600, marginTop: 4 }}>
          {iWon ? 'You won! Amazing! 🎉' : 'wins this round!'}
        </div>
      </div>

      {/* Leaderboard */}
      {sorted.length > 0 && (
        <div className="card" style={{ width: '100%', maxWidth: 400 }}>
          <div style={{ fontWeight: 800, marginBottom: 12 }}>🏅 Leaderboard</div>
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Player</th>
                <th>Wins</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p, i) => (
                <tr key={p.id} className={p.id === winner?.id ? 'winner-row' : ''}>
                  <td className="rank">
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}
                  </td>
                  <td>{p.avatar} {p.name}</td>
                  <td style={{ fontWeight: 800 }}>{p.wins}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Actions */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 400 }}>
        {isHost ? (
          <button className="btn btn-primary btn-lg btn-full" onClick={playAgain}>
            🔄 Play Again
          </button>
        ) : (
          <div style={{
            textAlign: 'center',
            color: 'var(--text-muted)',
            fontWeight: 600,
            padding: 12,
            background: 'var(--surface2)',
            borderRadius: 'var(--r-md)',
          }}>
            Waiting for host to start a new game…
          </div>
        )}
        <button className="btn btn-secondary btn-full" onClick={leaveRoom}>
          Leave Room
        </button>
      </div>
    </div>
  );
}
