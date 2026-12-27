import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'

const MAX_BODY = 16 * 1024
const TIMEOUT = 5 * 60_000

const page = (text) => `<!doctype html><html lang="vi"><meta charset="utf-8"><title>Health Friend</title>
<body style="font:18px system-ui;max-width:28rem;margin:20vh auto;padding:0 1rem;text-align:center"><p>${text}</p></body></html>`

async function readBody(req) {
  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (body.length > MAX_BODY) throw new Error('Dữ liệu quá lớn')
  }
  return body
}

/**
 * Google không cho đăng nhập trong cửa sổ nhúng của Electron, nên việc đăng nhập diễn ra ở trình duyệt mặc định.
 * Trang web gửi Google ID token về máy chủ tạm chỉ nghe trên 127.0.0.1; `state` chặn token do trang khác gửi tới.
 */
export function startLogin(appUrl, openExternal, timeout = TIMEOUT) {
  const state = randomBytes(32).toString('base64url')
  let cancel
  const token = new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      const reply = (status, text) => {
        res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'close' })
        res.end(page(text))
      }
      if (req.method !== 'POST' || req.url !== '/login') return reply(404, 'Không tìm thấy trang.')
      try {
        const form = new URLSearchParams(await readBody(req))
        const idToken = form.get('id_token')
        if (form.get('state') !== state || !idToken) return reply(400, 'Phiên đăng nhập không hợp lệ. Hãy bấm đăng nhập lại trong app.')
        reply(200, 'Đã đăng nhập. Bạn đóng thẻ này và quay lại app Health Friend nhé.')
        finish(() => resolve(idToken))
      } catch {
        reply(400, 'Không đọc được dữ liệu đăng nhập.')
      }
    })
    const timer = setTimeout(() => cancel('quá thời gian chờ, hãy thử lại'), timeout)
    const finish = (settle) => {
      clearTimeout(timer)
      server.close()
      settle()
    }
    cancel = (reason) => finish(() => reject(new Error(reason)))
    server.on('error', (e) => cancel(e.message))
    server.listen(0, '127.0.0.1', () => {
      const url = new URL(appUrl)
      url.searchParams.set('desktop-login', String(server.address().port))
      url.searchParams.set('state', state)
      Promise.resolve(openExternal(url.href)).catch((e) => cancel(e.message))
    })
  })
  return { token, cancel }
}
