// Mở app đã cài và kiểm tra nó nạp được màn hình đăng nhập: node smoke.js <file chạy> [tham số...]
import { spawn } from 'node:child_process'

const PORT = 9333
const EXPECTED = 'Đăng nhập bằng Google'
const [file, ...args] = process.argv.slice(2)
const child = spawn(file, [...args, `--remote-debugging-port=${PORT}`], { stdio: 'inherit' })
child.on('error', (e) => { console.error(e); process.exit(1) })

function pageText(target) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(target.webSocketDebuggerUrl)
    socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: 'document.body.innerText' } }))
    socket.onmessage = ({ data }) => { socket.close(); resolve(JSON.parse(data).result.result.value ?? '') }
    socket.onerror = () => reject(new Error('Không nối được với trang'))
  })
}

let seen = 'app chưa mở trang nào'
let ok = false
for (const end = Date.now() + 60_000; !ok && Date.now() < end;) {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  try {
    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json()
    const target = targets.find((t) => t.type === 'page')
    if (target) {
      seen = `${target.url}\n${await pageText(target)}`
      ok = seen.includes(EXPECTED)
    }
  } catch { /* app còn đang khởi động */ }
}
console.log(seen)
child.kill()
process.exit(ok ? 0 : 1)
