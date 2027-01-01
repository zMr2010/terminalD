import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import {fileURLToPath,URL} from 'node:url'
import {createApi} from './server/api.js'
function mount(server) {
  const api=createApi()
  server.middlewares.use(api.handler)
  server.httpServer?.once('close',api.close)
}
export default defineConfig({
  base:'/',
  cacheDir:process.env.MIST_DB===':memory:'?'node_modules/.vite-investigation-test':'node_modules/.vite',
  plugins:[react(), {name:'mistline-desk',configureServer:mount,configurePreviewServer:mount}],
  resolve: {alias:{'@':fileURLToPath(new URL('./src',import.meta.url))}},
  server:{
    cors:false,
    watch:{ignored:['**/.local/**','**/old/**',fileURLToPath(new URL('./art',import.meta.url))+'/**','**/docs/**','**/.planning/**','**/test-results/**']},
    fs:{deny:['.env','.env.*','*.{crt,pem,key,p12,pfx,cer,der}','.npmrc','.yarnrc.yml','**/.git/**',
      '**/.local/**','**/old/**','**/server/**','**/docs/**','**/tests/**','**/*.sqlite*','**/*.gguf']},
  },
  preview:{cors:false},
  optimizeDeps:{entries:['index.html']},
  build:{chunkSizeWarningLimit:950},
})
