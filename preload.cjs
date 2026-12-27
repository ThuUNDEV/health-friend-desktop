const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('healthFriendDesktop', {
  /** Mở trình duyệt mặc định để đăng nhập, trả về Google ID token. */
  signIn: () => ipcRenderer.invoke('sign-in'),
  /** Chuyển giữa cửa sổ nhỏ và cửa sổ đầy đủ. */
  setCompact: (compact, pinned) => ipcRenderer.invoke('set-compact', compact, pinned),
})
