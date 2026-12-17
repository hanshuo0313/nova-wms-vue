import { createApp } from 'vue'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import locale from 'element-plus/lib/locale/lang/zh-cn'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'

import '@/assets/styles/index.scss'
import '@/assets/styles/wms.scss'

import App from './PadApp.vue'
import store from './store'
import router from './router/pad'
import i18n, { loadGlossary } from './plugins/i18n'
import service from '@/utils/request'

// App 本地页面：从原生桥读取服务器地址，接口通过 /dev-api 访问后端
const nativeServer = window.NovaApp && typeof window.NovaApp.getServerUrl === 'function'
  ? window.NovaApp.getServerUrl()
  : ''
const server = String(nativeServer || 'http://192.168.0.156').replace(/\/+$/, '')
window.__NOVA_API_BASE__ = `${server}/dev-api`
service.defaults.baseURL = window.__NOVA_API_BASE__

const app = createApp(App)
for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}
app.use(store)
app.use(router)
app.use(ElementPlus, { locale, size: 'default' })
app.use(i18n)

loadGlossary().finally(() => {
  app.mount('#app')
})
