import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { BrowserWindow, Menu, app, ipcMain, shell } from 'electron'
import { startLogin } from './login.js'
import { watchUpdates } from './update.js'

// App nạp thẳng bản web, nên mỗi lần deploy web là app máy tính có bản mới, không phải cài lại.
// Service worker của bản web lo phần mở app khi mất mạng.
const APP_URL = (!app.isPackaged && process.env.HEALTH_FRIEND_URL) || 'https://health-friend-4569a.web.app/'
const APP_ORIGIN = new URL(APP_URL).origin
const OFFLINE_PAGE = join(import.meta.dirname, 'offline.html')

// Đổi tên từ Health Friend (1.3.0) nhưng giữ thư mục dữ liệu cũ để không mất đăng nhập và cỡ cửa sổ.
// Phải đặt trước requestSingleInstanceLock, vì khoá nằm trong thư mục này.
app.setPath('userData', join(app.getPath('appData'), 'Health Friend'))

let win
let login

const FULL_MIN = [380, 500]
const COMPACT = { width: 320, height: 420 }
const COMPACT_MIN = [280, 320]

/** Cỡ cửa sổ đầy đủ, giữ lại khi đang thu gọn, và chế độ dùng lần trước. */
let view = { width: 1200, height: 800, maximized: false, compact: false }
const viewFile = () => join(app.getPath('userData'), 'window.json')
function readView() {
  try {
    const saved = JSON.parse(readFileSync(viewFile(), 'utf8'))
    if (saved.width >= FULL_MIN[0] && saved.height >= FULL_MIN[1]) view = { ...view, ...saved }
  } catch { /* lần chạy đầu */ }
}
function rememberFull() {
  if (!view.compact) view = { ...view, ...win.getNormalBounds(), maximized: win.isMaximized() }
}

function setCompact(compact) {
  if (compact === view.compact) return
  if (compact) {
    rememberFull()
    const { x, y, width } = win.getBounds()
    if (view.maximized) win.unmaximize()
    win.setMinimumSize(...COMPACT_MIN)
    // Giữ góc trên bên phải, nơi có các nút của cửa sổ
    win.setBounds({ x: x + width - COMPACT.width, y, ...COMPACT })
  } else {
    win.setMinimumSize(...FULL_MIN)
    const { x, y, width, height } = view
    if (x === undefined) {
      win.setSize(width, height)
      win.center()
    } else {
      win.setBounds({ x, y, width, height })
    }
    if (view.maximized) win.maximize()
  }
  view.compact = compact
}

const isApp = (url) => URL.canParse(url) && new URL(url).origin === APP_ORIGIN
const openOutside = (url) => { if (/^https?:/.test(url)) shell.openExternal(url) }

function createWindow() {
  readView()
  const { width, height } = view.compact ? COMPACT : view
  const [minWidth, minHeight] = view.compact ? COMPACT_MIN : FULL_MIN
  win = new BrowserWindow({
    width,
    height,
    minWidth,
    minHeight,
    title: 'Mizuki Hub',
    backgroundColor: '#201633',
    webPreferences: { preload: join(import.meta.dirname, 'preload.cjs') },
  })
  if (view.maximized && !view.compact) win.maximize()

  const { webContents } = win
  webContents.setWindowOpenHandler(({ url }) => {
    openOutside(url)
    return { action: 'deny' }
  })
  webContents.on('will-navigate', (event) => {
    if (isApp(event.url)) return
    event.preventDefault()
    openOutside(event.url)
  })
  webContents.on('did-fail-load', (_event, code, _text, url, isMainFrame) => {
    // -3 là lần tải bị huỷ vì có lần tải mới thay thế
    if (isMainFrame && code !== -3 && isApp(url)) win.loadFile(OFFLINE_PAGE, { query: { url: APP_URL } })
  })
  webContents.session.setPermissionRequestHandler((_wc, _permission, allow) => allow(false))

  win.on('close', () => {
    rememberFull()
    const { width, height, maximized, compact } = view
    writeFileSync(viewFile(), JSON.stringify({ width, height, maximized, compact }))
  })
  win.on('closed', () => { win = undefined })
  win.loadURL(APP_URL).catch(() => { /* did-fail-load đã xử lý */ })
}

function focusWindow() {
  if (!win) return createWindow()
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function checkSender(event) {
  if (!event.senderFrame || !isApp(event.senderFrame.url)) throw new Error('Trang này không được dùng chức năng của app')
}

ipcMain.handle('set-compact', (event, compact, pinned) => {
  checkSender(event)
  setCompact(compact === true)
  win.setAlwaysOnTop(compact === true && pinned === true)
})

ipcMain.handle('sign-in', async (event) => {
  checkSender(event)
  login?.cancel('đã mở lượt đăng nhập mới')
  const current = startLogin(APP_URL, (url) => shell.openExternal(url))
  login = current
  try {
    const token = await current.token
    focusWindow()
    return token
  } finally {
    if (login === current) login = undefined
  }
})

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', focusWindow)
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    // Trên Windows và Linux thanh menu mặc định là của Electron; giữ phím tắt sao chép, phóng to, tải lại nhưng ẩn thanh.
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'editMenu' }, { role: 'viewMenu' }]))
    app.on('browser-window-created', (_event, w) => w.setMenuBarVisibility(false))
    createWindow()
    watchUpdates(() => win)
  })
} else {
  app.quit()
}
