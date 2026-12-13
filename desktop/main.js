const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

let server;

function startStaticServer(webDir) {
  return new Promise((resolve) => {
    server = http.createServer((req, res) => {
      const reqPath = (req.url || '/').split('?')[0];
      let filePath = path.join(webDir, reqPath === '/' ? 'index.html' : reqPath);

      if (!filePath.startsWith(webDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(webDir, 'index.html');
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });

    server.on('error', () => {
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        resolve(`http://127.0.0.1:${port}`);
      });
    });

    server.listen(41731, '127.0.0.1', () => {
      const { port } = server.address();
      resolve(`http://127.0.0.1:${port}`);
    });
  });
}

async function createWindow() {
  const webDir = path.join(__dirname, 'web');
  const url = await startStaticServer(webDir);

  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    title: 'Solarpro',
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  win.loadURL(url);
}

ipcMain.on('solarpro:alert', (event, message) => {
  const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow();
  dialog.showMessageBoxSync(win, {
    type: 'info',
    title: 'Solarpro',
    message: String(message ?? ''),
    buttons: ['OK'],
  });
  if (win && !win.isDestroyed()) {
    win.focus();
    win.webContents.focus();
  }
  event.returnValue = true;
});

ipcMain.on('solarpro:confirm', (event, message) => {
  const win = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow();
  const idx = dialog.showMessageBoxSync(win, {
    type: 'question',
    title: 'Solarpro',
    message: String(message ?? ''),
    buttons: ['OK', 'Cancel'],
    defaultId: 0,
    cancelId: 1,
  });
  if (win && !win.isDestroyed()) {
    win.focus();
    win.webContents.focus();
  }
  event.returnValue = idx === 0;
});

ipcMain.handle('solarpro:print-preview', async (event, { html, filename }) => {
  const parentWin = BrowserWindow.fromWebContents(event.sender) || BrowserWindow.getFocusedWindow();
  const safeName = String(filename || 'Tax-Invoice.pdf').replace(/[<>:"/\\|?*]+/g, '_');
  const tempPath = path.join(app.getPath('temp'), `solarpro-print-${Date.now()}.html`);

  const previewShell = String(html || '').replace(
    '<body>',
    `<body data-pdf-name="${safeName.replace(/"/g, '&quot;')}">
    <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#fff;padding:12px 20px;display:flex;justify-content:space-between;align-items:center;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,0.25);">
      <div style="font-size:14px;font-weight:700;">Print Preview — ${safeName.replace(/</g, '&lt;')}</div>
      <div style="display:flex;gap:10px;">
        <button id="btn-print" style="padding:8px 16px;background:#00adef;color:#fff;border:none;border-radius:7px;font-size:13px;font-weight:700;cursor:pointer;">Print</button>
        <button id="btn-pdf" style="padding:8px 16px;background:#10b981;color:#fff;border:none;border-radius:7px;font-size:13px;font-weight:700;cursor:pointer;">Save as PDF</button>
        <button id="btn-close" style="padding:8px 14px;background:#334155;color:#fff;border:none;border-radius:7px;font-size:13px;font-weight:600;cursor:pointer;">Close</button>
      </div>
    </div>
    <script>
      document.getElementById('btn-print').addEventListener('click', () => window.__electronPrint.printWindow());
      document.getElementById('btn-pdf').addEventListener('click', () => window.__electronPrint.savePdf(document.body.dataset.pdfName));
      document.getElementById('btn-close').addEventListener('click', () => window.__electronPrint.closePreview());
    </script>`
  ).replace(
    '</style>',
    `  @media screen {
        html, body { background: #525659 !important; min-height: 100vh; margin: 0; padding: 0; }
        .bill-container { background: #ffffff !important; margin: 24px auto !important; padding: 32px 38px !important; box-shadow: 0 8px 30px rgba(0,0,0,0.35); border-radius: 4px; }
      }
      @media print {
        .no-print { display: none !important; }
      }
    </style>`
  );

  fs.writeFileSync(tempPath, previewShell, 'utf8');

  const previewWin = new BrowserWindow({
    width: 960,
    height: 820,
    parent: parentWin || undefined,
    title: `Print Preview - ${safeName}`,
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
    },
  });

  previewWin.on('closed', () => {
    try { fs.unlinkSync(tempPath); } catch {}
  });

  await previewWin.loadFile(tempPath);
  return true;
});

ipcMain.handle('solarpro:print-window', async (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  return new Promise((resolve) => {
    win.webContents.print({ silent: false, printBackground: true }, (success) => {
      resolve(Boolean(success));
    });
  });
});

ipcMain.handle('solarpro:save-pdf', async (event, { filename }) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return { saved: false };
  const res = await dialog.showSaveDialog(win, {
    title: 'Save Invoice as PDF',
    defaultPath: filename || 'Tax-Invoice.pdf',
    filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
  });
  if (res.canceled || !res.filePath) return { saved: false };
  const pdfBuffer = await win.webContents.printToPDF({
    printBackground: true,
    pageSize: 'A4',
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
  });
  fs.writeFileSync(res.filePath, pdfBuffer);
  return { saved: true, filePath: res.filePath };
});

ipcMain.handle('solarpro:close-preview', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win && !win.isDestroyed()) win.close();
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (server) server.close();
  if (process.platform !== 'darwin') app.quit();
});
