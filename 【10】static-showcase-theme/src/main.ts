import { createApp, type App as VueApp } from 'vue'
import { initFreelogApp } from 'freelog-runtime'
import App from './App.vue'

let app: VueApp | null = null

window.mount = () => {
  if (app) return
  initFreelogApp()
  app = createApp(App)
  app.mount('#app')
}

window.unmount = () => {
  app?.unmount()
  app = null
}
if (!window.__MICRO_APP_ENVIRONMENT__) {
  const root = document.getElementById('app')
  if (root) root.textContent = '本页是主题代码入口。请从 Freelog 节点打开展厅，本地联调时使用终端显示的节点链接。'
}
