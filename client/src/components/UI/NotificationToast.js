import React from 'react';

const ICONS = {
  disconnect: '🔌',
  reconnect:  '✅',
  error:      '❌',
  info:       'ℹ️',
};

export default function NotificationToast({ notification }) {
  const { message, type = 'info' } = notification;
  return (
    <div className={`toast ${type}`}>
      <span>{ICONS[type] || 'ℹ️'}</span>
      <span>{message}</span>
    </div>
  );
}
