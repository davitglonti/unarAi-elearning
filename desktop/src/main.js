const path = require('path');
const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  shell,
  ipcMain,
  dialog,
  nativeImage,
  session,
} = require('electron');

const { resolveConfig, saveUserConfig } = require('./config');
const { loadWindowState, trackWindowState, MIN_WIDTH, MIN_HEIGHT } = require('./windowState');
const { startLocalServer } = require('./localServer');
const { OfflineVideoManager } = require('./offlineVideos');
const { checkForDesktopUpdate } = require('./updateChecker');

const APP_USER_MODEL_ID = 'com.unarai.desktop';
const PROTOCOL_SCHEME = 'unarai';

const ALLOWED_POPUP_HOSTS = new Set([
  'accounts.google.com',
  'appleid.apple.com',
  'checkout.stripe.com',
  'js.stripe.com',
  'stripe.com',
  'tbcpay.ge',
  'ecommerce.ufc.ge',
  'ipay.ge',
  'bog.ge',
  'payze.io',
  'flitt.com',
]);

let mainWindow = null;
let splashWindow = null;
let tray = null;
let localServerHandle = null;
let offlineVideoManager = null;
let currentBaseUrl = null;
let currentConfig = null;
let isQuitting = false;
let pendingDeepLink = null;

// Enforce single instance on Windows (exit immediately so duplicate never boots splash/server)
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

if (process.platform === 'win32') {
  app.setAppUserModelId(APP_USER_MODEL_ID);
}

// Register unarai:// protocol handler
if (process.defaultApp && process.argv.length >= 2) {
  app.setAsDefaultProtocolClient(PROTOCOL_SCHEME, process.execPath, [path.resolve(process.argv[1])]);
} else {
  app.setAsDefaultProtocolClient(PROTOCOL_SCHEME);
}

function getIconPath() {
  const icoPath = path.join(__dirname, '..', 'assets', 'icon.ico');
  const pngPath = path.join(__dirname, '..', 'assets', 'icon.png');
  return process.platform === 'win32' ? icoPath : pngPath;
}

function getTrayIcon() {
  const pngPath = path.join(__dirname, '..', 'assets', 'icon.png');
  const img = nativeImage.createFromPath(pngPath);
  return img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 });
}

function extractDeepLink(argv) {
  return argv.find((arg) => typeof arg === 'string' && arg.startsWith(`${PROTOCOL_SCHEME}://`)) || null;
}

function mapDeepLinkToPath(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const hostPart = parsed.hostname ? `/${parsed.hostname}` : '';
    const pathPart = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname : '';
    return `${hostPart}${pathPart}${parsed.search}${parsed.hash}` || '/';
  } catch {
    return '/';
  }
}

function handleDeepLink(rawUrl) {
  if (!rawUrl) return;
  if (!mainWindow || mainWindow.isDestroyed() || !currentBaseUrl) {
    pendingDeepLink = rawUrl;
    return;
  }

  const targetPath = mapDeepLinkToPath(rawUrl);
  const fullTarget = `${currentBaseUrl}${targetPath.startsWith('/') ? targetPath : `/${targetPath}`}`;
  mainWindow.loadURL(fullTarget);
  mainWindow.webContents.send('desktop:deep-link', rawUrl);
  focusMainWindow();
}

function focusMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (!mainWindow.isVisible()) mainWindow.show();
  mainWindow.focus();
}

function createSplashWindow() {
  splashWindow = new BrowserWindow({
    width: 360,
    height: 290,
    frame: false,
    transparent: true,
    resizable: false,
    movable: false,
    center: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  splashWindow.loadFile(path.join(__dirname, 'splash.html'));
  splashWindow.once('ready-to-show', () => {
    if (splashWindow && !splashWindow.isDestroyed()) {
      splashWindow.show();
    }
  });
}

function closeSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
  }
  splashWindow = null;
}

async function resolveTargetUrl(config) {
  if (localServerHandle) {
    await localServerHandle.close();
    localServerHandle = null;
  }

  const serveWebDist = config.appMode === 'bundled' && config.hasBundledDist;

  // Always run local server so token-protected offline video streaming works in ALL modes (bundled, remote, dev)
  localServerHandle = await startLocalServer({
    webDistDir: serveWebDist ? config.webDistDir : null,
    apiTarget: config.apiTarget,
    offlineManager: offlineVideoManager,
    serveWebDist,
  });

  if (config.appMode === 'dev') {
    return config.devUrl;
  }

  if (serveWebDist) {
    return localServerHandle.url;
  }

  return config.appUrl;
}

function isAllowedInAppOrigin(urlString) {
  try {
    const parsed = new URL(urlString);
    if (parsed.protocol === 'file:') return true;
    if (currentBaseUrl) {
      const base = new URL(currentBaseUrl);
      if (parsed.origin === base.origin) return true;
    }
    if (parsed.hostname === 'unarai.com' || parsed.hostname.endsWith('.unarai.com')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function isAllowedPopupHost(urlString) {
  try {
    const { hostname } = new URL(urlString);
    for (const allowed of ALLOWED_POPUP_HOSTS) {
      if (hostname === allowed || hostname.endsWith(`.${allowed}`)) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function navigateToRoute(routePath) {
  if (!mainWindow || mainWindow.isDestroyed() || !currentBaseUrl) return;
  const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
  mainWindow.loadURL(`${currentBaseUrl}${clean}`);
  focusMainWindow();
}

async function switchAppMode(nextMode) {
  saveUserConfig(app, { appMode: nextMode });
  currentConfig = resolveConfig(app);
  try {
    currentBaseUrl = await resolveTargetUrl(currentConfig);
    buildApplicationMenu();
    if (mainWindow && !mainWindow.isDestroyed()) {
      await mainWindow.loadURL(currentBaseUrl);
    }
  } catch {
    showOfflinePage();
  }
}

function showOfflinePage() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  closeSplashWindow();
  mainWindow.loadFile(path.join(__dirname, 'offline.html'));
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
}

function buildApplicationMenu() {
  const isDev = !app.isPackaged || currentConfig?.appMode === 'dev';

  const template = [
    {
      label: 'ფაილი',
      submenu: [
        {
          label: 'ჩაკეცვა Tray-ში (დახურვისას)',
          type: 'checkbox',
          checked: Boolean(currentConfig?.minimizeToTray),
          click: (item) => {
            saveUserConfig(app, { minimizeToTray: item.checked });
            currentConfig = resolveConfig(app);
          },
        },
        { type: 'separator' },
        {
          label: 'გამოსვლა',
          accelerator: 'Alt+F4',
          click: () => {
            isQuitting = true;
            app.quit();
          },
        },
      ],
    },
    {
      label: 'რედაქტირება',
      submenu: [
        { label: 'გაუქმება', role: 'undo' },
        { label: 'გამეორება', role: 'redo' },
        { type: 'separator' },
        { label: 'ამოჭრა', role: 'cut' },
        { label: 'კოპირება', role: 'copy' },
        { label: 'ჩასმა', role: 'paste' },
        { label: 'ყველას მონიშვნა', role: 'selectAll' },
      ],
    },
    {
      label: 'ნავიგაცია',
      submenu: [
        {
          label: 'მთავარი',
          accelerator: 'Alt+Home',
          click: () => navigateToRoute('/'),
        },
        {
          label: 'კურსები',
          click: () => navigateToRoute('/courses'),
        },
        {
          label: 'ჩემი პანელი',
          click: () => navigateToRoute('/dashboard'),
        },
        { type: 'separator' },
        {
          label: 'უკან',
          accelerator: 'Alt+Left',
          click: () => {
            if (mainWindow?.webContents.navigationHistory.canGoBack()) {
              mainWindow.webContents.navigationHistory.goBack();
            }
          },
        },
        {
          label: 'წინ',
          accelerator: 'Alt+Right',
          click: () => {
            if (mainWindow?.webContents.navigationHistory.canGoForward()) {
              mainWindow.webContents.navigationHistory.goForward();
            }
          },
        },
      ],
    },
    {
      label: 'ხედი',
      submenu: [
        {
          label: 'განახლება',
          accelerator: 'F5',
          click: () => mainWindow?.webContents.reload(),
        },
        {
          label: 'იძულებითი განახლება',
          accelerator: 'Ctrl+Shift+R',
          click: () => mainWindow?.webContents.reloadIgnoringCache(),
        },
        {
          label: 'აპის განახლების შემოწმება…',
          click: async () => {
            try {
              const info = await checkForDesktopUpdate({
                currentVersion: app.getVersion(),
                platform: process.platform,
              });
              if (info.hasUpdate) {
                const result = await dialog.showMessageBox(mainWindow, {
                  type: 'info',
                  title: 'UnarAi — ახალი ვერსია',
                  message: `ხელმისაწვდომია ახალი ვერსია: v${info.latestVersion} (მიმდინარე: v${info.currentVersion})`,
                  detail: 'გსურთ ჩამოტვირთვის გვერდის გახსნა?',
                  buttons: ['ჩამოტვირთვა', 'მოგვიანებით'],
                  defaultId: 0,
                  cancelId: 1,
                });
                if (result.response === 0 && info.downloadUrl) {
                  shell.openExternal(info.downloadUrl);
                }
              } else {
                dialog.showMessageBox(mainWindow, {
                  type: 'info',
                  title: 'UnarAi — განახლება',
                  message: `თქვენ იყენებთ უახლეს ვერსიას (v${info.currentVersion}).`,
                  buttons: ['კარგი'],
                });
              }
            } catch {
              dialog.showMessageBox(mainWindow, {
                type: 'warning',
                title: 'UnarAi — განახლება',
                message: 'განახლების შემოწმება ვერ მოხერხდა. შეამოწმეთ ინტერნეტთან კავშირი.',
                buttons: ['კარგი'],
              });
            }
          },
        },
        { type: 'separator' },
        { label: 'გადიდება', role: 'zoomIn' },
        { label: 'შემცირება', role: 'zoomOut' },
        { label: 'სტანდარტული ზომა', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'სრული ეკრანი', role: 'togglefullscreen' },
        ...(isDev
          ? [
              { type: 'separator' },
              { label: 'DevTools', role: 'toggleDevTools' },
            ]
          : []),
      ],
    },
    {
      label: 'სერვერი',
      submenu: [
        {
          label: 'UnarAi Live (unarai.com)',
          type: 'radio',
          checked: currentConfig?.appMode === 'remote',
          click: () => switchAppMode('remote'),
        },
        {
          label: 'ლოკალური ბილდი (Bundled)',
          type: 'radio',
          enabled: Boolean(currentConfig?.hasBundledDist),
          checked: currentConfig?.appMode === 'bundled',
          click: () => switchAppMode('bundled'),
        },
        ...(!app.isPackaged
          ? [
              {
                label: 'Dev სერვერი (localhost:5173)',
                type: 'radio',
                checked: currentConfig?.appMode === 'dev',
                click: () => switchAppMode('dev'),
              },
            ]
          : []),
      ],
    },
    {
      label: 'დახმარება',
      submenu: [
        {
          label: 'UnarAi ვებსაიტი',
          click: () => shell.openExternal('https://unarai.com'),
        },
        { type: 'separator' },
        {
          label: 'აპლიკაციის შესახებ',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: 'UnarAi Desktop',
              message: `UnarAi Desktop v${app.getVersion()}`,
              detail: `რეჟიმი: ${currentConfig?.appMode}\nElectron: ${process.versions.electron}\nChromium: ${process.versions.chrome}`,
              buttons: ['კარგი'],
            });
          },
        },
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createSystemTray() {
  if (tray) return;
  try {
    tray = new Tray(getTrayIcon());
    tray.setToolTip('UnarAi — ონლაინ სწავლების პლატფორმა');

    const contextMenu = Menu.buildFromTemplate([
      { label: 'გახსნა', click: () => focusMainWindow() },
      { type: 'separator' },
      { label: 'მთავარი', click: () => navigateToRoute('/') },
      { label: 'კურსები', click: () => navigateToRoute('/courses') },
      { label: 'ჩემი პანელი', click: () => navigateToRoute('/dashboard') },
      { type: 'separator' },
      {
        label: 'გამოსვლა',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);

    tray.setContextMenu(contextMenu);
    tray.on('click', () => focusMainWindow());
    tray.on('double-click', () => focusMainWindow());
  } catch {
    // Tray creation is optional if platform lacks icon support
  }
}

function setupContextMenu(win) {
  win.webContents.on('context-menu', (_event, params) => {
    const items = [];
    if (params.isEditable) {
      items.push(
        { label: 'ამოჭრა', role: 'cut', enabled: params.editFlags.canCut },
        { label: 'კოპირება', role: 'copy', enabled: params.editFlags.canCopy },
        { label: 'ჩასმა', role: 'paste', enabled: params.editFlags.canPaste },
        { type: 'separator' },
        { label: 'ყველას მონიშვნა', role: 'selectAll' }
      );
    } else if (params.selectionText) {
      items.push({ label: 'კოპირება', role: 'copy' });
    }

    if (params.linkURL) {
      if (items.length) items.push({ type: 'separator' });
      items.push({
        label: 'ბმულის გახსნა ბრაუზერში',
        click: () => shell.openExternal(params.linkURL),
      });
    }

    if (!app.isPackaged) {
      if (items.length) items.push({ type: 'separator' });
      items.push({
        label: 'Inspect Element',
        click: () => win.webContents.inspectElement(params.x, params.y),
      });
    }

    if (items.length > 0) {
      Menu.buildFromTemplate(items).popup({ window: win });
    }
  });
}

async function createMainWindow() {
  const windowState = loadWindowState(app);

  mainWindow = new BrowserWindow({
    x: windowState.x,
    y: windowState.y,
    width: windowState.width,
    height: windowState.height,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    title: 'UnarAi',
    backgroundColor: '#0B0719',
    icon: getIconPath(),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#0B0719',
      symbolColor: '#E4E4E7',
      height: 40,
    },
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      devTools: !app.isPackaged,
    },
  });

  // Block OS-level screen recording & screenshots (Bandicam, OBS, Game Bar, Snipping Tool, screen share)
  try {
    mainWindow.setContentProtection(true);
  } catch {
    // Ignore on platforms/window managers that do not support content protection
  }

  trackWindowState(app, mainWindow);
  setupContextMenu(mainWindow);

  // Control popups: allow OAuth/payment flows in child windows, send other external links to default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedPopupHost(url)) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          width: 560,
          height: 700,
          autoHideMenuBar: true,
          backgroundColor: '#FFFFFF',
          webPreferences: {
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
          },
        },
      };
    }

    if (isAllowedInAppOrigin(url)) {
      mainWindow.loadURL(url);
      return { action: 'deny' };
    }

    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Guard main window navigations to external sites
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (isAllowedInAppOrigin(url) || isAllowedPopupHost(url)) {
      return;
    }
    event.preventDefault();
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
  });

  mainWindow.once('ready-to-show', () => {
    closeSplashWindow();
    if (windowState.isMaximized) {
      mainWindow.maximize();
    }
    mainWindow.show();
    mainWindow.focus();

    if (pendingDeepLink) {
      const link = pendingDeepLink;
      pendingDeepLink = null;
      handleDeepLink(link);
    }
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDesc, validatedURL, isMainFrame) => {
    if (!isMainFrame) return;
    // Ignore aborted navigations (-3)
    if (errorCode === -3) return;
    if (validatedURL && validatedURL.endsWith('offline.html')) return;
    showOfflinePage();
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && currentConfig?.minimizeToTray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  try {
    currentBaseUrl = await resolveTargetUrl(currentConfig);
    await mainWindow.loadURL(currentBaseUrl);
  } catch {
    showOfflinePage();
  }
}

function registerIpcHandlers() {
  ipcMain.handle('desktop:get-app-info', () => ({
    name: app.getName(),
    version: app.getVersion(),
    appMode: currentConfig?.appMode || 'remote',
    baseUrl: currentBaseUrl,
    isPackaged: app.isPackaged,
    platform: process.platform,
  }));

  ipcMain.handle('desktop:check-for-updates', async () => {
    try {
      return await checkForDesktopUpdate({
        currentVersion: app.getVersion(),
        platform: process.platform,
      });
    } catch (err) {
      return {
        hasUpdate: false,
        currentVersion: app.getVersion(),
        latestVersion: app.getVersion(),
        error: err?.message || 'Update check failed',
      };
    }
  });

  ipcMain.handle('desktop:open-external', (_event, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) {
      return shell.openExternal(url);
    }
    return false;
  });

  ipcMain.handle('desktop:retry-load', async () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    try {
      currentBaseUrl = await resolveTargetUrl(currentConfig);
      await mainWindow.loadURL(currentBaseUrl);
      return true;
    } catch {
      showOfflinePage();
      return false;
    }
  });

  ipcMain.handle('desktop:switch-mode', async (_event, mode) => {
    if (!['remote', 'bundled', 'dev'].includes(mode)) return false;
    await switchAppMode(mode);
    return true;
  });

  ipcMain.handle('desktop:toggle-maximize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return false;
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
    return mainWindow.isMaximized();
  });

  ipcMain.handle('desktop:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.handle('desktop:close', () => {
    mainWindow?.close();
  });

  // Encrypted Offline Video Downloads IPC
  ipcMain.handle('desktop:offline-list', (_event, userId) => {
    return offlineVideoManager ? offlineVideoManager.list(userId) : [];
  });

  ipcMain.handle('desktop:offline-download', async (_event, payload) => {
    if (!offlineVideoManager) throw new Error('Offline manager unavailable.');
    return offlineVideoManager.download(
      {
        ...payload,
        apiTarget: currentConfig?.apiTarget || 'https://unarai.com',
      },
      (progress) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('desktop:offline-progress', progress);
        }
      }
    );
  });

  ipcMain.handle('desktop:offline-cancel', (_event, lessonId) => {
    return offlineVideoManager ? offlineVideoManager.cancel(lessonId) : false;
  });

  ipcMain.handle('desktop:offline-delete', (_event, lessonId) => {
    return offlineVideoManager ? offlineVideoManager.delete(lessonId) : false;
  });

  ipcMain.handle('desktop:offline-clear', (_event, userId) => {
    return offlineVideoManager ? offlineVideoManager.clearAll(userId) : false;
  });

  ipcMain.handle('desktop:offline-stream-url', (_event, lessonId, userId = null) => {
    if (!offlineVideoManager || !localServerHandle) return null;
    const entry = offlineVideoManager.getEntry(lessonId);
    if (!entry) return null;
    if (entry.userId && userId && String(entry.userId) !== String(userId)) {
      return null;
    }
    return `${localServerHandle.url}/desktop-offline/stream/${encodeURIComponent(entry.safeId)}?token=${encodeURIComponent(localServerHandle.streamToken)}`;
  });
}

app.on('second-instance', (_event, commandLine) => {
  const link = extractDeepLink(commandLine);
  if (link) {
    handleDeepLink(link);
  } else {
    focusMainWindow();
  }
});

app.on('open-url', (event, url) => {
  event.preventDefault();
  handleDeepLink(url);
});

function configureMediaRequestHeaders() {
  const mediaFilter = {
    urls: [
      'https://*.b-cdn.net/*',
      'https://*.mediadelivery.net/*',
      'https://*.bunnycdn.com/*',
      'https://*.bunny.net/*',
      'https://unarai.com/*',
      'https://*.unarai.com/*',
    ],
  };

  session.defaultSession.webRequest.onBeforeSendHeaders(mediaFilter, (details, callback) => {
    const requestHeaders = { ...details.requestHeaders };
    const originHeader = requestHeaders.Origin || requestHeaders.origin || '';
    const refererHeader = requestHeaders.Referer || requestHeaders.referer || '';

    // Rewrite local Electron bundled origin/referer to https://unarai.com so Bunny CDN & protected video streams allow playback
    if (!refererHeader || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(refererHeader)) {
      requestHeaders.Referer = 'https://unarai.com/';
      delete requestHeaders.referer;
    }
    if (originHeader && /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?/i.test(originHeader)) {
      requestHeaders.Origin = 'https://unarai.com';
      delete requestHeaders.origin;
    }

    callback({ requestHeaders });
  });

  session.defaultSession.webRequest.onHeadersReceived(mediaFilter, (details, callback) => {
    const responseHeaders = { ...details.responseHeaders };
    const hasAcao = Object.keys(responseHeaders).some((k) => k.toLowerCase() === 'access-control-allow-origin');
    if (currentBaseUrl && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(currentBaseUrl)) {
      // Allow local desktop origin to load CDN media cleanly
      if (!hasAcao) {
        responseHeaders['Access-Control-Allow-Origin'] = [currentBaseUrl];
      }
    }
    callback({ responseHeaders });
  });
}

if (gotSingleInstanceLock) {
  app.whenReady().then(async () => {
    currentConfig = resolveConfig(app);
    offlineVideoManager = new OfflineVideoManager(app);
    pendingDeepLink = extractDeepLink(process.argv);

    configureMediaRequestHeaders();
    registerIpcHandlers();
    createSplashWindow();
    buildApplicationMenu();
    createSystemTray();
    await createMainWindow();
  });
}

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createMainWindow();
  } else {
    focusMainWindow();
  }
});

app.on('before-quit', async () => {
  isQuitting = true;
  if (localServerHandle) {
    await localServerHandle.close();
    localServerHandle = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
