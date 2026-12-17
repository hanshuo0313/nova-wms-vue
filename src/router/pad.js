import { createRouter, createWebHashHistory } from 'vue-router'
import { getToken } from '@/utils/auth'

const PadLayout = () => import('@/views/pad/layout/index.vue')

const routes = [
  {
    path: '/',
    redirect: '/pad/home'
  },
  {
    path: '/pad',
    component: PadLayout,
    redirect: '/pad/home',
    children: [
      { path: 'login', name: 'PadLogin', component: () => import('@/views/pad/login/index.vue'), meta: { title: 'PAD 登录' } },
      { path: 'home', name: 'PadHome', component: () => import('@/views/pad/home/index.vue'), meta: { title: 'PAD 首页' } },
      { path: 'receive', name: 'PadReceive', component: () => import('@/views/pad/receive/index.vue'), meta: { title: '收货' } },
      { path: 'qc', name: 'PadQc', component: () => import('@/views/pad/qc/index.vue'), meta: { title: '质检' } },
      { path: 'receipt', name: 'PadReceipt', component: () => import('@/views/pad/receipt/index.vue'), meta: { title: '入库作业' } },
      { path: 'shipment', name: 'PadShipment', component: () => import('@/views/pad/shipment/index.vue'), meta: { title: '出库作业' } },
      { path: 'urgent', name: 'PadUrgent', component: () => import('@/views/pad/urgent/index.vue'), meta: { title: '紧急出库' } },
      { path: 'movement', name: 'PadMovement', component: () => import('@/views/pad/movement/index.vue'), meta: { title: '移库作业' } },
      { path: 'check', name: 'PadCheck', component: () => import('@/views/pad/check/index.vue'), meta: { title: '盘点作业' } },
      { path: 'inventory', name: 'PadInventory', component: () => import('@/views/pad/inventory/index.vue'), meta: { title: '库存查询' } }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/pad/home' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const token = getToken()
  if (to.path === '/pad/login') {
    if (token) {
      next('/pad/home')
    } else {
      next()
    }
    return
  }
  if (!token) {
    next('/pad/login')
    return
  }
  next()
})

router.afterEach(to => {
  if (window.NovaApp && typeof window.NovaApp.setLoginPage === 'function') {
    window.NovaApp.setLoginPage(to.path === '/pad/login')
  }
})

export default router
