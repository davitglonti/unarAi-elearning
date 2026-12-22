const fs = require('fs');
const path = require('path');
const { screen } = require('electron');

const DEFAULT_WIDTH = 1360;
const DEFAULT_HEIGHT = 860;
const MIN_WIDTH = 1024;
const MIN_HEIGHT = 680;

function getStateFilePath(app) {
  return path.join(app.getPath('userData'), 'window-state.json');
}

function isWithinVisibleBounds(bounds) {
  if (!bounds || typeof bounds.x !== 'number' || typeof bounds.y !== 'number') {
    return false;
  }
  const displays = screen.getAllDisplays();
  return displays.some((display) => {
    const area = display.workArea;
    const horizontalOverlap = Math.min(bounds.x + bounds.width, area.x + area.width) - Math.max(bounds.x, area.x);
    const verticalOverlap = Math.min(bounds.y + bounds.height, area.y + area.height) - Math.max(bounds.y, area.y);
    return horizontalOverlap >= 100 && verticalOverlap >= 100;
  });
}

function loadWindowState(app) {
  try {
    const filePath = getStateFilePath(app);
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const width = Math.max(MIN_WIDTH, Number(parsed.width) || DEFAULT_WIDTH);
      const height = Math.max(MIN_HEIGHT, Number(parsed.height) || DEFAULT_HEIGHT);
      const candidate = {
        x: typeof parsed.x === 'number' ? parsed.x : undefined,
        y: typeof parsed.y === 'number' ? parsed.y : undefined,
        width,
        height,
        isMaximized: Boolean(parsed.isMaximized),
      };
      if (isWithinVisibleBounds(candidate)) {
        return candidate;
      }
      return { width, height, isMaximized: candidate.isMaximized };
    }
  } catch {
    // fall through to defaults
  }

  const primary = screen.getPrimaryDisplay().workAreaSize;
  return {
    width: Math.min(DEFAULT_WIDTH, Math.max(MIN_WIDTH, primary.width - 80)),
    height: Math.min(DEFAULT_HEIGHT, Math.max(MIN_HEIGHT, primary.height - 80)),
    isMaximized: false,
  };
}

function trackWindowState(app, win) {
  let saveTimer = null;

  const persist = () => {
    if (!win || win.isDestroyed()) return;
    const isMaximized = win.isMaximized();
    const bounds = isMaximized ? win.getNormalBounds() : win.getBounds();
    const payload = {
      x: bounds.x,
      y: bounds.y,
      width: Math.max(MIN_WIDTH, bounds.width),
      height: Math.max(MIN_HEIGHT, bounds.height),
      isMaximized,
    };
    try {
      const filePath = getStateFilePath(app);
      fs.mkdirSync(path.dirname(filePath), { recursive: true });
      fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), 'utf8');
    } catch {
      // ignore disk errors
    }
  };

  const schedulePersist = () => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 250);
  };

  win.on('resize', schedulePersist);
  win.on('move', schedulePersist);
  win.on('maximize', schedulePersist);
  win.on('unmaximize', schedulePersist);
  win.on('close', persist);
}

module.exports = {
  MIN_WIDTH,
  MIN_HEIGHT,
  loadWindowState,
  trackWindowState,
};
