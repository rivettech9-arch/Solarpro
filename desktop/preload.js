const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('__electronDialog', {
  alert: (message) => ipcRenderer.sendSync('solarpro:alert', String(message ?? '')),
  confirm: (message) => Boolean(ipcRenderer.sendSync('solarpro:confirm', String(message ?? ''))),
});

contextBridge.exposeInMainWorld('__electronPrint', {
  openPreview: (html, filename) => ipcRenderer.invoke('solarpro:print-preview', { html, filename }),
  printWindow: () => ipcRenderer.invoke('solarpro:print-window'),
  savePdf: (filename) => ipcRenderer.invoke('solarpro:save-pdf', { filename }),
  closePreview: () => ipcRenderer.invoke('solarpro:close-preview'),
});
