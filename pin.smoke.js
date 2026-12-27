// Kiểm tra nút ghim trên Windows bằng cờ WS_EX_TOPMOST thật của cửa sổ: node pin.smoke.js
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import electron from 'electron'

const PORT = 9334
const PAGE = 4400
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
createServer((_req, res) => res.writeHead(200, { 'Content-Type': 'text/html' }).end('<title>Health Friend</title>')).listen(PAGE, '127.0.0.1')

const powershell = (script) => execFileSync('powershell', ['-NoProfile', '-Command', script]).toString().trim()
const WIN32 = `Add-Type @'
using System; using System.Runtime.InteropServices; using System.Text;
public class W {
  public delegate bool P(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(P p, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int c);
  public static IntPtr Find() { IntPtr r = IntPtr.Zero; EnumWindows((h, l) => {
    var t = new StringBuilder(99); GetWindowText(h, t, 99); var c = new StringBuilder(99); GetClassName(h, c, 99);
    if (IsWindowVisible(h) && t.ToString() == "Health Friend" && c.ToString().StartsWith("Chrome_WidgetWin")) { r = h; return false; } return true; }, IntPtr.Zero); return r; }
}
'@; $h = [W]::Find();`
const isTopmost = () => powershell(`${WIN32} if ($h -eq 0) { 'missing' } else { [bool]([W]::GetWindowLong($h, -20) -band 8) }`)

const launch = async () => {
  const child = spawn(electron, ['.', `--remote-debugging-port=${PORT}`], { stdio: 'ignore', env: { ...process.env, HEALTH_FRIEND_URL: `http://127.0.0.1:${PAGE}/` } })
  for (let i = 0; i < 40; i++) {
    await sleep(500)
    try {
      const page = (await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()).find((t) => t.type === 'page' && t.url.includes(String(PAGE)))
      if (page) { await sleep(1000); return { child, url: page.webSocketDebuggerUrl } }
    } catch { /* đang khởi động */ }
  }
  throw new Error('App không mở được')
}
const cdp = (url, method, params) => new Promise((resolve, reject) => {
  const socket = new WebSocket(url)
  socket.onopen = () => socket.send(JSON.stringify({ id: 1, method, params }))
  socket.onmessage = ({ data }) => { socket.close(); resolve(JSON.parse(data).result) }
  socket.onerror = () => reject(new Error('Không nối được với trang'))
})

let failed = false
const expectTop = async (step, wanted) => {
  await sleep(400)
  const got = isTopmost()
  const ok = got === (wanted ? 'True' : 'False')
  failed ||= !ok
  console.log(`${ok ? 'đạt ' : 'SAI '} ${step}: topmost=${got}`)
}

let { child, url } = await launch()
const compact = (on, pinned) => cdp(url, 'Runtime.evaluate', { expression: `healthFriendDesktop.setCompact(${on}, ${pinned})`, awaitPromise: true })
await compact(false, true); await expectTop('cửa sổ đầy đủ', false)
await compact(true, true); await expectTop('thu gọn, có ghim', true)
await compact(true, false); await expectTop('bỏ ghim', false)
await compact(true, true); await expectTop('ghim lại', true)
powershell(`${WIN32} [W]::ShowWindow($h, 6); Start-Sleep 1; [W]::ShowWindow($h, 9)`); await expectTop('thu xuống thanh tác vụ rồi mở lại', true)
spawn('notepad', { stdio: 'ignore' }); await sleep(1500); await expectTop('mở cửa sổ khác', true)
await compact(false, true); await expectTop('về giao diện đầy đủ', false)
powershell(`${WIN32} [W]::ShowWindow($h, 3)`); await sleep(500)
await compact(false, true); await compact(true, true); await expectTop('thu gọn từ cửa sổ phóng to', true)
// App tắt trước khi kịp trả lời
await cdp(url, 'Browser.close').catch(() => {}); await sleep(2500); child.kill()
;({ child, url } = await launch())
await compact(true, true); await expectTop('mở lại app ở chế độ thu gọn', true)
await cdp(url, 'Page.reload'); await sleep(1500)
await compact(true, true); await expectTop('tải lại trang', true)
await compact(true, false); await expectTop('bỏ ghim sau khi mở lại', false)
child.kill()
process.exit(failed ? 1 : 0)
