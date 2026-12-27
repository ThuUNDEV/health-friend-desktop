// Kiểm tra app tự cập nhật: node update.smoke.js <file chạy hoặc AppImage> <app-update.yml đã cài>
// Chạy app với nguồn cập nhật là release-next trên máy này, bấm Enter vào "Cập nhật ngay", rồi chờ bản 99.0.0 tự mở.
import { execFileSync, spawn } from 'node:child_process'
import { createReadStream, existsSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'

const FEED_PORT = 4300
const NEXT = '99.0.0'
const [file, updateConfig, ...args] = process.argv.slice(2)
const windows = process.platform === 'win32'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let downloaded = false
let checksAfterDownload = 0
const feed = createServer((req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1))
  const path = join('release-next', name)
  console.log(req.method, name, req.headers.range ?? '')
  if (!readdirSync('release-next').includes(name) || !existsSync(path)) return res.writeHead(404).end()
  if (name.endsWith('.yml') && downloaded) checksAfterDownload++
  res.writeHead(200, { 'Content-Length': statSync(path).size })
  createReadStream(path).pipe(res)
  if (!name.endsWith('.yml') && !name.endsWith('.blockmap')) res.on('finish', () => { downloaded = true })
})
await new Promise((resolve) => feed.listen(FEED_PORT, '127.0.0.1', resolve))
writeFileSync(updateConfig, `provider: generic\nurl: http://127.0.0.1:${FEED_PORT}\nupdaterCacheDirName: health-friend-desktop-updater\n`)

const pressEnter = () => {
  if (windows) {
    execFileSync('powershell', ['-NoProfile', '-Command',
      "$s = New-Object -ComObject WScript.Shell; if ($s.AppActivate('Health Friend')) { Start-Sleep -Milliseconds 300; $s.SendKeys('{ENTER}') }"])
  } else {
    // Hộp thoại là cửa sổ mở sau cùng
    const ids = execFileSync('xdotool', ['search', '--name', 'Health Friend']).toString().trim().split('\n')
    execFileSync('xdotool', ['windowfocus', ids.at(-1), 'key', '--window', ids.at(-1), 'Return'])
  }
}

spawn(file, args, { stdio: 'ignore', detached: true }).unref()

// Bản mới mở lên sẽ hỏi latest.yml thêm một lần; chỉ bản đã cập nhật và khởi động lại mới làm vậy.
let ok = false
for (const end = Date.now() + 150_000; !ok && Date.now() < end;) {
  await sleep(4000)
  if (downloaded && checksAfterDownload === 0) {
    try { pressEnter() } catch (e) { console.log(e.message) }
  }
  ok = checksAfterDownload > 0
}
console.log(ok ? `Đã cập nhật lên ${NEXT} và tự mở lại` : 'App không cập nhật được')
process.exit(ok ? 0 : 1)
