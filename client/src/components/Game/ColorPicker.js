import React from 'react';

const COLORS = [
  { key: 'red',    label: '🔴 Red',    emoji: '❤️' },
  { key: 'blue',   label: '🔵 Blue',   emoji: '💙' },
  { key: 'green',  label: '🟢 Green',  emoji: '💚' },
  { key: 'yellow', label: '🟡 Yellow', emoji: '💛' },
];

export default function ColorPicker({ onSelect, onCancel }) {
  return (
    <div className="color-picker-overlay" onClick={onCancel}>
      <div
        className="color-picker-modal slide-up"
        onClick={e => e.stopPropagation()}
      >
        <div className="color-picker-title">Choose a color</div>
        <div className="color-grid">
          {COLORS.map(c => (
            <button
              key={c.key}
              className={`color-choice-btn ${c.key}`}
              onClick={() => onSelect(c.key)}
            >
              {c.emoji} {c.key.charAt(0).toUpperCase() + c.key.slice(1)}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
