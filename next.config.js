// Bản giả 99.0.0 cho update.smoke.js: tìm bản mới ở máy này thay vì GitHub
import { readFileSync } from 'node:fs'

const { build } = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8'))
export default {
  ...build,
  extraMetadata: { version: '99.0.0' },
  publish: { provider: 'generic', url: 'http://127.0.0.1:4300' },
  directories: { ...build.directories, output: 'release-next' },
}
