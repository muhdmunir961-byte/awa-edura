import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'

/** Build id: written to /version.json so idle tabs notice a new deploy and
 *  refresh themselves softly (see src/lib/autoUpdate.js). */
function eduraBuildId() {
  const build = Date.now().toString(36)
  return {
    name: 'edura-build-id',
    config() {
      return { define: { __EDURA_BUILD__: JSON.stringify(build) } }
    },
    writeBundle(options) {
      const dir = options.dir || path.resolve('dist')
      fs.writeFileSync(path.join(dir, 'version.json'), JSON.stringify({ build, at: new Date().toISOString() }))
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), eduraBuildId()],
})
