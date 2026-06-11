import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSocket } from '../../contexts/SocketContext';
import { useSounds } from '../../hooks/useSounds';
import UnoCard from './UnoCard';
import ColorPicker from './ColorPicker';
import ChatPanel from '../Chat/ChatPanel';

const AVATARS = ['🎮','🦊','🐱','🦁','🐯','🐻','🐼','🦊','🐸','🦋','🐙','🎃'];

export default function GameScreen() {
  const {
    gameState, myPlayer, isMyTurn,
    playCard, drawCard, callUno, challengeUno,
    unoFlash, challengeFlash, lastCardPlayed,
    playerId,
    addNotification,
  } = useSocket();

  const sounds = useSounds();

  const [pendingWildCard, setPendingWildCard] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const prevTopCardRef = useRef(null);

  // ─── Sound effects on card events ──────────────────────────────────────
  useEffect(() => {
    if (!lastCardPlayed) return;
    const { cardValue } = lastCardPlayed;
    if (cardValue === 'wild' || cardValue === 'wild4') sounds.wildCard();
    else if (cardValue === 'skip') sounds.skipCard();
    else if (cardValue === 'reverse') sounds.reverseCard();
    else if (cardValue === 'draw2') sounds.draw2();
    else sounds.playCard();
  }, [lastCardPlayed, sounds]);

  useEffect(() => {
    if (unoFlash) sounds.unoCall();
  }, [unoFlash, sounds]);

  // ─── Card validity check ────────────────────────────────────────────────
  const isCardPlayable = useCallback((card) => {
    if (!gameState || !isMyTurn) return false;
    const { topCard, currentColor, drawPending } = gameState;

    // During draw stack, only matching draw cards can be played
    if (drawPending > 0) {
      return (topCard.value === 'draw2' && card.value === 'draw2') ||
             (topCard.value === 'wild4' && card.value === 'wild4');
    }

    if (card.value === 'wild' || card.value === 'wild4') return true;
    if (card.color === currentColor) return true;
    if (card.value === topCard.value) return true;
    return false;
  }, [gameState, isMyTurn]);

  // ─── Play card handler ──────────────────────────────────────────────────
  const handleCardClick = useCallback(async (card) => {
    if (!isMyTurn || isLoading) return;
    if (!isCardPlayable(card)) {
      addNotification("Can't play that card right now", 'error');
      sounds.error();
      return;
    }

    if (card.value === 'wild' || card.value === 'wild4') {
      setPendingWildCard(card);
      return;
    }

    setIsLoading(true);
    try {
      await playCard(card.id);
    } catch (err) {
      addNotification(err.message, 'error');
      sounds.error();
    } finally {
      setIsLoading(false);
    }
  }, [isMyTurn, isLoading, isCardPlayable, playCard, addNotification, sounds]);

  // ─── Wild color chosen ──────────────────────────────────────────────────
  const handleColorPick = useCallback(async (color) => {
    if (!pendingWildCard) return;
    const card = pendingWildCard;
    setPendingWildCard(null);
    setIsLoading(true);
    try {
      await playCard(card.id, color);
    } catch (err) {
      addNotification(err.message, 'error');
      sounds.error();
    } finally {
      setIsLoading(false);
    }
  }, [pendingWildCard, playCard, addNotification, sounds]);

  // ─── Draw card ──────────────────────────────────────────────────────────
  const handleDraw = useCallback(async () => {
    if (!isMyTurn || isLoading) return;
    setIsLoading(true);
    try {
      const res = await drawCard();
      sounds.drawCard();
      if (res?.drawnCards?.length > 1) {
        addNotification(`Drew ${res.drawnCards.length} cards!`, 'info');
      }
    } catch (err) {
      addNotification(err.message, 'error');
    } finally {
      setIsLoading(false);
    }
  }, [isMyTurn, isLoading, drawCard, sounds, addNotification]);

  // ─── Call UNO ───────────────────────────────────────────────────────────
  const handleCallUno = useCallback(async () => {
    try {
      await callUno();
      sounds.unoCall();
    } catch (err) {
      addNotification(err.message, 'error');
    }
  }, [callUno, sounds, addNotification]);

  // ─── Challenge UNO ──────────────────────────────────────────────────────
  const handleChallenge = useCallback(async (targetId) => {
    try {
      await challengeUno(targetId);
    } catch (err) {
      addNotification(err.message, 'error');
    }
  }, [challengeUno, addNotification]);

  if (!gameState) return (
    <div className="screen-center">
      <div className="uno-logo">UNO</div>
      <p>Loading game…</p>
    </div>
  );

  const {
    players, currentPlayerId, currentColor,
    topCard, deckCount, drawPending, direction,
  } = gameState;

  const myHand = myPlayer?.hand || [];
  const opponents = players.filter(p => p.id !== playerId);
  const currentPlayerName = players.find(p => p.id === currentPlayerId)?.name;

  const hasOneCard = myPlayer?.handCount === 1;
  const unoCallNeeded = myPlayer?.unoCallNeeded;

  return (
    <div className="game-screen">
      {/* ── Header ──────────────────────────────────────────────────── */}
      <div className="game-header">
        <div className="direction-arrow" style={{ transition: 'transform 0.4s' }}>
          {direction === 1 ? '🔄' : '🔃'}
        </div>

        <div className={`turn-indicator ${isMyTurn ? 'my-turn' : ''}`}>
          {isMyTurn ? '✨ Your Turn' : `${currentPlayerName}'s turn`}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {drawPending > 0 && (
            <span style={{
              background: 'var(--red)',
              color: 'white',
              padding: '3px 10px',
              borderRadius: 100,
              fontSize: '0.75rem',
              fontWeight: 800,
            }}>
              +{drawPending}
            </span>
          )}
          <div className="current-color-indicator">
            <div className={`color-dot ${currentColor}`} />
            <span style={{ textTransform: 'capitalize', fontSize: '0.75rem' }}>{currentColor}</span>
          </div>
        </div>
      </div>

      {/* ── Opponents ────────────────────────────────────────────────── */}
      <div className="opponents-strip">
        {opponents.map(player => (
          <div
            key={player.id}
            className={[
              'opponent-chip',
              player.id === currentPlayerId && 'active',
              player.unoCallNeeded && 'uno-warning',
            ].filter(Boolean).join(' ')}
          >
            <span className="opponent-emoji">{player.avatar || '🎮'}</span>
            <span className="opponent-name">{player.name}</span>
            <span className="opponent-cards">
              🃏 {player.handCount}
            </span>
            {/* Challenge UNO button */}
            {player.unoCallNeeded && (
              <button
                className="btn btn-danger btn-sm"
                style={{ padding: '2px 8px', fontSize: '0.65rem', marginTop: 2 }}
                onClick={() => handleChallenge(player.id)}
              >
                Challenge!
              </button>
            )}
          </div>
        ))}
      </div>

      {/* ── Play Area ────────────────────────────────────────────────── */}
      <div className="play-area">
        <div className="pile-row">
          {/* Draw deck */}
          <div className="deck-pile">
            <div className="top-card-label">Draw Pile</div>
            <UnoCard
              card={{ id: 'deck', color: 'red', value: 'UNO', type: 'deck' }}
              size="lg"
              faceDown
              onClick={isMyTurn ? handleDraw : undefined}
              disabled={!isMyTurn || isLoading}
              style={{ cursor: isMyTurn ? 'pointer' : 'default' }}
            />
            <span className="deck-count">{deckCount} left</span>
          </div>

          {/* Top card */}
          <div className="top-card-wrapper">
            <div className="top-card-label">Discard Pile</div>
            <UnoCard
              card={topCard}
              size="lg"
              disabled
            />
          </div>
        </div>

        {/* Draw pending notice */}
        {drawPending > 0 && isMyTurn && (
          <div style={{
            background: 'rgba(229,62,62,0.12)',
            border: '2px solid var(--red)',
            borderRadius: 'var(--r-md)',
            padding: '8px 16px',
            fontSize: '0.85rem',
            fontWeight: 700,
            color: 'var(--red)',
            textAlign: 'center',
          }}>
            Must draw {drawPending} cards or stack a matching card!
          </div>
        )}
      </div>

      {/* ── My Hand ──────────────────────────────────────────────────── */}
      <div className="my-hand-area">
        {/* UNO & Draw buttons */}
        <div className="hand-actions">
          {/* UNO call button - show when hand count is 1 */}
          {hasOneCard && (
            <button
              className={`btn btn-danger ${unoCallNeeded ? 'btn-sm' : 'btn-sm btn-secondary'}`}
              onClick={handleCallUno}
              style={{ animation: unoCallNeeded ? 'pulse 0.8s infinite' : 'none' }}
            >
              {unoCallNeeded ? '🚨 UNO!' : '✅ Called UNO'}
            </button>
          )}

          {isMyTurn && !hasOneCard && (
            <button
              className="btn btn-blue btn-sm"
              onClick={handleDraw}
              disabled={isLoading}
            >
              Draw Card
            </button>
          )}
        </div>

        {/* Hand */}
        <div className="hand-container">
          {myHand.map((card, i) => (
            <div key={card.id} className="hand-card-wrapper">
              <UnoCard
                card={card}
                size="md"
                playable={isCardPlayable(card)}
                disabled={!isMyTurn || isLoading}
                onClick={handleCardClick}
              />
            </div>
          ))}
          {myHand.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontWeight: 700, padding: 16 }}>
              No cards remaining!
            </div>
          )}
        </div>
      </div>

      {/* ── Color Picker ────────────────────────────────────────────── */}
      {pendingWildCard && (
        <ColorPicker
          onSelect={handleColorPick}
          onCancel={() => setPendingWildCard(null)}
        />
      )}

      {/* ── UNO Flash ───────────────────────────────────────────────── */}
      {unoFlash && (
        <div className="uno-flash-banner">
          {unoFlash.avatar} UNO! {unoFlash.playerName}
        </div>
      )}

      {/* ── Challenge Flash ──────────────────────────────────────────── */}
      {challengeFlash && (
        <div className="uno-flash-banner" style={{ background: 'var(--blue)', fontSize: '1.2rem' }}>
          {challengeFlash.challengerName} challenged {challengeFlash.penalizedName}!<br />
          +2 cards penalty 😬
        </div>
      )}

      {/* ── Chat ─────────────────────────────────────────────────────── */}
      <ChatPanel />
    </div>
  );
}
