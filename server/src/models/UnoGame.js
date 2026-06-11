/**
 * UNO Game Engine
 * All game logic, validation, and state management
 */

const { v4: uuidv4 } = require('uuid');

// ─── Card Constants ────────────────────────────────────────────────────────────
const COLORS = ['red', 'blue', 'green', 'yellow'];
const NUMBER_VALUES = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const ACTION_VALUES = ['skip', 'reverse', 'draw2'];
const WILD_VALUES = ['wild', 'wild4'];

const CARD_TYPES = {
  NUMBER: 'number',
  ACTION: 'action',
  WILD: 'wild',
};

/**
 * Create a full 108-card UNO deck
 */
function createDeck() {
  const deck = [];

  COLORS.forEach(color => {
    // One 0 per color
    deck.push({ id: uuidv4(), color, value: '0', type: CARD_TYPES.NUMBER });

    // Two of each 1-9 per color
    NUMBER_VALUES.slice(1).forEach(value => {
      deck.push({ id: uuidv4(), color, value, type: CARD_TYPES.NUMBER });
      deck.push({ id: uuidv4(), color, value, type: CARD_TYPES.NUMBER });
    });

    // Two of each action per color
    ACTION_VALUES.forEach(value => {
      deck.push({ id: uuidv4(), color, value, type: CARD_TYPES.ACTION });
      deck.push({ id: uuidv4(), color, value, type: CARD_TYPES.ACTION });
    });
  });

  // Four wilds + four wild draw fours
  for (let i = 0; i < 4; i++) {
    deck.push({ id: uuidv4(), color: 'black', value: 'wild', type: CARD_TYPES.WILD });
    deck.push({ id: uuidv4(), color: 'black', value: 'wild4', type: CARD_TYPES.WILD });
  }

  return deck;
}

/**
 * Fisher-Yates shuffle
 */
function shuffleDeck(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Check if a card can be played on the current top card
 */
function isValidPlay(card, topCard, currentColor) {
  // Wilds can always be played
  if (card.type === CARD_TYPES.WILD) return true;

  // Match color (use currentColor for wild cards on top)
  if (card.color === currentColor) return true;

  // Match value/type (number or action)
  if (card.value === topCard.value) return true;

  return false;
}

/**
 * Check if player has any valid card to play
 */
function hasValidPlay(hand, topCard, currentColor) {
  return hand.some(card => isValidPlay(card, topCard, currentColor));
}

/**
 * Core UNO Game State Machine
 */
class UnoGame {
  constructor(roomId, players) {
    this.roomId = roomId;
    this.id = uuidv4();
    this.status = 'playing'; // playing | finished

    // Player setup
    this.players = players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar || '🎮',
      hand: [],
      unoCallNeeded: false, // must press UNO with 1 card
      connected: true,
    }));

    // Deck & pile
    this.deck = shuffleDeck(createDeck());
    this.discardPile = [];
    this.currentColor = null;

    // Turn management
    this.currentPlayerIndex = 0;
    this.direction = 1; // 1 = clockwise, -1 = counter-clockwise
    this.drawPending = 0; // stacked draw cards
    this.skipPending = false;

    // Winner
    this.winner = null;

    // Stats
    this.turnCount = 0;
    this.startedAt = new Date();

    // Deal cards
    this._dealInitialCards();
    this._startFirstCard();
  }

  // ─── Setup ─────────────────────────────────────────────────────────────────

  _dealInitialCards() {
    this.players.forEach(player => {
      player.hand = this.deck.splice(0, 7);
    });
  }

  _startFirstCard() {
    // Draw cards until we get a non-wild starting card
    let startCard;
    do {
      startCard = this.deck.shift();
      if (startCard.type === CARD_TYPES.WILD) {
        this.deck.push(startCard);
        this.deck = shuffleDeck(this.deck);
      }
    } while (startCard.type === CARD_TYPES.WILD);

    this.discardPile.push(startCard);
    this.currentColor = startCard.color;

    // Apply first card effect
    if (startCard.value === 'skip') {
      this.skipPending = true;
    } else if (startCard.value === 'reverse') {
      if (this.players.length === 2) {
        this.skipPending = true;
      } else {
        this.direction = -1;
      }
    } else if (startCard.value === 'draw2') {
      this.drawPending = 2;
    }
  }

  // ─── Accessors ─────────────────────────────────────────────────────────────

  get topCard() {
    return this.discardPile[this.discardPile.length - 1];
  }

  get currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  getPlayerById(playerId) {
    return this.players.find(p => p.id === playerId);
  }

  getPlayerIndex(playerId) {
    return this.players.findIndex(p => p.id === playerId);
  }

  // ─── Public Actions ────────────────────────────────────────────────────────

  /**
   * Play a card from a player's hand
   * Returns { success, error, effects }
   */
  playCard(playerId, cardId, chosenColor = null) {
    if (this.status !== 'playing') {
      return { success: false, error: 'Game is not active' };
    }

    const playerIndex = this.getPlayerIndex(playerId);
    if (playerIndex === -1) {
      return { success: false, error: 'Player not found' };
    }

    if (playerIndex !== this.currentPlayerIndex) {
      return { success: false, error: 'Not your turn' };
    }

    const player = this.players[playerIndex];

    // Handle forced draw (draw2/wild4 stack)
    if (this.drawPending > 0) {
      const card = player.hand.find(c => c.id === cardId);
      if (!card) return { success: false, error: 'Card not found' };

      // Can only play matching draw card to stack
      const canStack = (this.topCard.value === 'draw2' && card.value === 'draw2') ||
                       (this.topCard.value === 'wild4' && card.value === 'wild4');
      if (!canStack) {
        return { success: false, error: 'You must draw or stack a matching draw card' };
      }
    }

    const cardIndex = player.hand.findIndex(c => c.id === cardId);
    if (cardIndex === -1) {
      return { success: false, error: 'Card not in hand' };
    }

    const card = player.hand[cardIndex];

    // Validate the play
    if (!isValidPlay(card, this.topCard, this.currentColor)) {
      return { success: false, error: 'Invalid card play' };
    }

    // Wild cards need a chosen color
    if (card.type === CARD_TYPES.WILD && !chosenColor) {
      return { success: false, error: 'Must choose a color for wild card' };
    }

    // Remove card from hand
    player.hand.splice(cardIndex, 1);

    // Add to discard
    this.discardPile.push(card);

    // Clear UNO warning on valid play (they played their last card differently)
    player.unoCallNeeded = false;

    // Update color
    this.currentColor = card.type === CARD_TYPES.WILD ? chosenColor : card.color;

    // Check for win
    if (player.hand.length === 0) {
      this.status = 'finished';
      this.winner = { id: player.id, name: player.name, avatar: player.avatar };
      return {
        success: true,
        effects: ['win'],
        winner: this.winner,
      };
    }

    // Flag UNO if player has exactly 1 card
    if (player.hand.length === 1) {
      player.unoCallNeeded = true;
    }

    // Apply card effects and advance turn
    const effects = this._applyCardEffect(card, chosenColor);
    this.turnCount++;

    return { success: true, effects };
  }

  /**
   * Draw a card from deck
   */
  drawCard(playerId) {
    if (this.status !== 'playing') {
      return { success: false, error: 'Game is not active' };
    }

    const playerIndex = this.getPlayerIndex(playerId);
    if (playerIndex === -1) return { success: false, error: 'Player not found' };
    if (playerIndex !== this.currentPlayerIndex) {
      return { success: false, error: 'Not your turn' };
    }

    const player = this.players[playerIndex];
    const drawnCards = [];

    const count = this.drawPending > 0 ? this.drawPending : 1;
    this.drawPending = 0;

    for (let i = 0; i < count; i++) {
      this._ensureDeckHasCards();
      if (this.deck.length === 0) break;
      const card = this.deck.shift();
      player.hand.push(card);
      drawnCards.push(card);
    }

    // After drawing a penalty, turn is skipped
    const skipped = count > 1;
    if (skipped) {
      this._advanceTurn(false);
    } else {
      // Drew 1 card - check if playable, if not advance turn
      this._advanceTurn(false);
    }

    this.turnCount++;

    return {
      success: true,
      drawnCards,
      skippedTurn: skipped,
    };
  }

  /**
   * Player calls UNO
   */
  callUno(playerId) {
    const player = this.getPlayerById(playerId);
    if (!player) return { success: false, error: 'Player not found' };
    if (player.hand.length !== 1) {
      return { success: false, error: 'Can only call UNO with exactly 1 card' };
    }
    player.unoCallNeeded = false;
    return { success: true };
  }

  /**
   * Challenge a player who forgot to call UNO
   */
  challengeUno(challengerId, targetId) {
    const target = this.getPlayerById(targetId);
    if (!target) return { success: false, error: 'Target not found' };
    if (!target.unoCallNeeded) {
      return { success: false, error: 'Player already called UNO or has more than 1 card' };
    }

    // Penalize: draw 2 extra cards
    target.unoCallNeeded = false;
    for (let i = 0; i < 2; i++) {
      this._ensureDeckHasCards();
      if (this.deck.length > 0) {
        target.hand.push(this.deck.shift());
      }
    }

    return { success: true, penalized: target.name };
  }

  // ─── Internal Helpers ──────────────────────────────────────────────────────

  _applyCardEffect(card, chosenColor) {
    const effects = [];

    switch (card.value) {
      case 'skip':
        this._advanceTurn(true); // skip next, then advance
        effects.push('skip');
        break;

      case 'reverse':
        if (this.players.length === 2) {
          // In 2-player, reverse acts like skip
          this._advanceTurn(true);
        } else {
          this.direction *= -1;
          this._advanceTurn(false);
        }
        effects.push('reverse');
        break;

      case 'draw2':
        this.drawPending += 2;
        this._advanceTurn(false);
        effects.push('draw2');
        break;

      case 'wild':
        this.currentColor = chosenColor;
        this._advanceTurn(false);
        effects.push('wild');
        break;

      case 'wild4':
        this.currentColor = chosenColor;
        this.drawPending += 4;
        this._advanceTurn(false);
        effects.push('wild4');
        break;

      default:
        this._advanceTurn(false);
        break;
    }

    return effects;
  }

  /**
   * Advance to next player
   * @param {boolean} skipExtra - skip an additional player (for skip card)
   */
  _advanceTurn(skipExtra) {
    const steps = skipExtra ? 2 : 1;
    this.currentPlayerIndex = this._getNextIndex(this.currentPlayerIndex, steps);
  }

  _getNextIndex(from, steps = 1) {
    const n = this.players.length;
    return ((from + this.direction * steps) % n + n) % n;
  }

  _ensureDeckHasCards() {
    if (this.deck.length <= 1) {
      // Reshuffle discard pile (keep top card)
      const topCard = this.discardPile.pop();
      this.deck = shuffleDeck(this.discardPile.map(c => ({ ...c })));
      this.discardPile = [topCard];
    }
  }

  // ─── State Serialization ───────────────────────────────────────────────────

  /**
   * Full state for server (includes all hands)
   */
  toFullState() {
    return {
      id: this.id,
      roomId: this.roomId,
      status: this.status,
      players: this.players.map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        handCount: p.hand.length,
        unoCallNeeded: p.unoCallNeeded,
        connected: p.connected,
      })),
      currentPlayerIndex: this.currentPlayerIndex,
      currentPlayerId: this.currentPlayer.id,
      direction: this.direction,
      topCard: this.topCard,
      currentColor: this.currentColor,
      deckCount: this.deck.length,
      drawPending: this.drawPending,
      winner: this.winner,
      turnCount: this.turnCount,
    };
  }

  /**
   * State for a specific player (hides other players' hands)
   */
  toPlayerState(playerId) {
    const state = this.toFullState();
    const player = this.getPlayerById(playerId);
    return {
      ...state,
      myHand: player ? player.hand : [],
      myId: playerId,
    };
  }
}

module.exports = { UnoGame, isValidPlay, hasValidPlay, createDeck, shuffleDeck };
