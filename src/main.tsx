import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

function startDraftConfigAutoSync() {
  if (typeof window === 'undefined') return;

  let lastSyncedConfig = '';
  let syncTimer: number | undefined;

  const sanitizeBotConfig = (bot: any) => {
    if (!bot || typeof bot !== 'object') return null;
    return {
      ...bot,
      token: '',
      externalApis: {
        ...(bot.externalApis || {}),
        apiAuthToken: '',
        geminiApiKey: '',
        openaiApiKey: ''
      }
    };
  };

  const getCurrentUserBotConfig = () => {
    try {
      const rawUser = window.localStorage.getItem('jimmy_bot_logged_in_user');
      if (!rawUser) return null;

      const currentUser = JSON.parse(rawUser);
      if (!currentUser?.username) return null;

      const rawBots = window.localStorage.getItem(`telegram_bots_list_${currentUser.username}`);
      if (!rawBots) return null;

      const bots = JSON.parse(rawBots);
      if (!Array.isArray(bots) || bots.length === 0) return null;

      // Current app keeps the selected bot in React state only.
      // Auto-sync writes draft config for preview only; Telegram native publish is manual.
      return sanitizeBotConfig(bots[0]);
    } catch (error) {
      console.warn('Real bot config auto-sync read failed:', error);
      return null;
    }
  };

  const syncNow = async () => {
    const config = getCurrentUserBotConfig();
    if (!config) return;

    const serialized = JSON.stringify(config);
    if (serialized === lastSyncedConfig) return;

    try {
      const response = await fetch('/api/bot-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config })
      });

      if (response.ok) {
        lastSyncedConfig = serialized;
        window.localStorage.setItem('jimmy_bot_last_draft_sync_at', new Date().toISOString());
        window.localStorage.setItem('jimmy_bot_last_draft_sync_name', config.name || 'บอทไม่มีชื่อ');
      }
    } catch (error) {
      console.warn('Real bot config auto-sync failed:', error);
    }
  };

  const scheduleSync = () => {
    if (syncTimer) window.clearTimeout(syncTimer);
    syncTimer = window.setTimeout(syncNow, 700);
  };

  // Initial sync after login data/bot list is available.
  window.setTimeout(syncNow, 1200);

  // Keep syncing while the dashboard is open to maintain backend draft state.
  window.setInterval(syncNow, 2500);

  // Also sync quickly after common edit events.
  window.addEventListener('input', scheduleSync, true);
  window.addEventListener('change', scheduleSync, true);
  window.addEventListener('click', scheduleSync, true);
  window.addEventListener('storage', scheduleSync);
}

startDraftConfigAutoSync();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
