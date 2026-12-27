import { app, dialog } from 'electron'
import electronUpdater from 'electron-updater'

const { autoUpdater } = electronUpdater
const CHECK_EVERY = 6 * 60 * 60_000

/**
 * Chỉ cần cho bản mới của phần vỏ này; giao diện và tính năng tự mới theo bản web.
 * Tải ngầm trước, tải xong mới hỏi, nên đồng ý là app khởi động lại vào bản mới ngay.
 */
export function watchUpdates(getWindow) {
  if (!app.isPackaged) return
  autoUpdater.autoDownload = true
  // Bản .deb phải hỏi mật khẩu khi cài, nên không tự cài lúc tắt app
  autoUpdater.autoInstallOnAppQuit = process.platform === 'win32' || Boolean(process.env.APPIMAGE)
  // Mất mạng hay lỗi tải thì thôi, lần kiểm tra sau thử lại
  autoUpdater.on('error', (e) => console.error('Cập nhật:', e.message))

  let asked
  autoUpdater.on('update-downloaded', async ({ version }) => {
    if (asked === version) return
    asked = version
    const options = {
      type: 'info',
      title: 'Health Friend',
      message: `Đã có bản ${version}`,
      detail: 'App sẽ đóng rồi tự mở lại. Dữ liệu của bạn giữ nguyên.',
      buttons: ['Cập nhật ngay', 'Để sau'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    }
    const win = getWindow()
    const { response } = await (win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options))
    if (response === 0) autoUpdater.quitAndInstall(true, true)
  })

  const check = () => { autoUpdater.checkForUpdates().catch(() => { /* sự kiện error đã ghi lại */ }) }
  check()
  setInterval(check, CHECK_EVERY)
}
