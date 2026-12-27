import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startLogin } from './login.js'

function begin(timeout) {
  let opened
  const url = new Promise((resolve) => { opened = resolve })
  const login = startLogin('https://example.test/', (u) => opened(new URL(u)), timeout)
  return { login, url }
}
const post = (url, body) =>
  fetch(`http://127.0.0.1:${url.searchParams.get('desktop-login')}/login`, { method: 'POST', body: new URLSearchParams(body) })

test('nhận token khi state đúng', async () => {
  const { login, url } = begin()
  const opened = await url
  const res = await post(opened, { state: opened.searchParams.get('state'), id_token: 'abc' })
  assert.equal(res.status, 200)
  assert.equal(await login.token, 'abc')
})

test('từ chối state sai nhưng vẫn chờ lần gửi đúng', async () => {
  const { login, url } = begin()
  const opened = await url
  assert.equal((await post(opened, { state: 'sai', id_token: 'xấu' })).status, 400)
  await post(opened, { state: opened.searchParams.get('state'), id_token: 'tốt' })
  assert.equal(await login.token, 'tốt')
})

test('hết giờ thì báo lỗi', async () => {
  const { login } = begin(50)
  await assert.rejects(login.token, /quá thời gian/)
})
