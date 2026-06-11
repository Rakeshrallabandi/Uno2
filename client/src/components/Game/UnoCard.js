import React from 'react';

const CARD_ICONS = {
  skip:    '⊘',
  reverse: '↺',
  draw2:   '+2',
  wild:    '🌈',
  wild4:   '+4',
};

const CARD_SIZES = {
  xs:  { width: 38,  fontSize: 12, cornerSize: 8,  innerScale: 0.72 },
  sm:  { width: 50,  fontSize: 16, cornerSize: 9,  innerScale: 0.74 },
  md:  { width: 68,  fontSize: 20, cornerSize: 11, innerScale: 0.75 },
  lg:  { width: 90,  fontSize: 28, cornerSize: 14, innerScale: 0.76 },
  xl:  { width: 110, fontSize: 36, cornerSize: 17, innerScale: 0.78 },
};

export default function UnoCard({
  card,
  size = 'md',
  onClick,
  disabled = false,
  playable = false,
  faceDown = false,
  selected = false,
  style = {},
}) {
  if (!card) return null;

  const { width, fontSize, cornerSize, innerScale } = CARD_SIZES[size] || CARD_SIZES.md;
  const height = Math.round(width * 1.5);

  const displayValue = faceDown
    ? 'UNO'
    : (CARD_ICONS[card.value] ?? card.value);

  const colorClass = faceDown ? 'card-red' : `card-${card.color}`;

  const handleClick = () => {
    if (!disabled && onClick) onClick(card);
  };

  return (
    <div
      className={[
        'uno-card',
        colorClass,
        disabled && 'disabled',
        playable && !disabled && 'playable',
        selected && 'selected',
        faceDown && 'face-down',
      ].filter(Boolean).join(' ')}
      style={{ width, height, ...style }}
      onClick={handleClick}
      role={onClick ? 'button' : undefined}
      aria-label={faceDown ? 'Card face down' : `${card.color} ${card.value}`}
    >
      {/* Corner top-left */}
      <span
        className="card-corner top-left"
        style={{ fontSize: cornerSize }}
      >
        {faceDown ? '🃏' : displayValue}
      </span>

      {/* Center oval */}
      <div
        className="card-inner"
        style={{
          width: `${innerScale * 100}%`,
          height: `${innerScale * 100}%`,
        }}
      >
        <span
          className="card-value"
          style={{ fontSize: card.value.length > 2 ? fontSize * 0.75 : fontSize }}
        >
          {faceDown ? '?' : displayValue}
        </span>
      </div>

      {/* Corner bottom-right */}
      <span
        className="card-corner bottom-right"
        style={{ fontSize: cornerSize }}
      >
        {faceDown ? '🃏' : displayValue}
      </span>

      {/* Playable glow ring */}
      {playable && !disabled && (
        <div
          style={{
            position: 'absolute',
            inset: -3,
            borderRadius: 'inherit',
            border: '3px solid rgba(255,255,255,0.7)',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
}
