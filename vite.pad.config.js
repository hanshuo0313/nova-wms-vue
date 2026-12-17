import { defineConfig, loadEnv } from 'vite'
import path from 'path'
import createVitePlugins from './vite/plugins'

// 仅构建 nova App 使用的 PAD 端页面（不包含任何 PC 页面）
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return {
    base: './',
    plugins: createVitePlugins(env, true),
    resolve: {
      alias: {
        '~': path.resolve(__dirname, './'),
        '@': path.resolve(__dirname, './src')
      },
      extensions: ['.mjs', '.js', '.ts', '.jsx', '.tsx', '.json', '.vue']
    },
    build: {
      outDir: 'pad-dist',
      emptyOutDir: true,
      assetsDir: 'assets',
      rollupOptions: {
        input: path.resolve(__dirname, 'pad.html')
      }
    }
  }
})
