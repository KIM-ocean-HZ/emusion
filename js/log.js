// Test sessions saved on this device (localStorage). Nothing is sent anywhere; the facilitator
// downloads the file at the end of the day.

const LOG_KEY = 'videoRoomLog';

export function readLog() {
  try {
    return JSON.parse(localStorage.getItem(LOG_KEY)) || [];
  } catch {
    return [];
  }
}

export function saveLog(entry) {
  try {
    const log = readLog();
    log.push(entry);
    localStorage.setItem(LOG_KEY, JSON.stringify(log));
  } catch (err) {
    console.warn('Session not saved:', err);
  }
}

function clearLog() {
  try {
    localStorage.removeItem(LOG_KEY);
  } catch { /* nothing to clear */ }
}

function downloadLog() {
  const blob = new Blob([JSON.stringify(readLog(), null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `video-room-log-${new Date().toISOString().slice(0, 16).replace(':', '')}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Wires the facilitator panel: a count, a Download button and a Delete button.
export function wireLogControls({ count, download, clear }) {
  const refresh = () => {
    const n = readLog().length;
    count.textContent = n === 1 ? '1 session saved' : `${n} sessions saved`;
    download.disabled = n === 0;
    clear.disabled = n === 0;
  };
  download.addEventListener('click', downloadLog);
  clear.addEventListener('click', () => {
    if (confirm('Delete the saved sessions on this device?')) {
      clearLog();
      refresh();
    }
  });
  refresh();
  return refresh;
}
