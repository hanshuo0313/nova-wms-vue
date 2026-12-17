<template>
  <div class="pad-home">
    <!-- 顶部栏：左侧标题，右侧当前登录用户 -->
    <header class="pad-home-topbar">
      <h1 class="pad-home-heading">PAD 首页</h1>
      <div class="pad-home-user" :title="userName">
        <el-icon :size="18"><UserFilled /></el-icon>
        <span class="pad-home-user-name">{{ userName }}</span>
      </div>
    </header>

    <div class="pad-home-body">
      <div class="pad-home-grid">
        <button
          v-for="item in menus"
          :key="item.key"
          type="button"
          class="pad-home-card"
          @click="handleMenu(item)"
        >
          <span class="pad-home-icon" :class="item.color">
            <el-icon :size="28"><component :is="item.icon" /></el-icon>
          </span>
          <span class="pad-home-title">{{ item.title }}</span>
          <span class="pad-home-desc">{{ item.desc }}</span>
        </button>
      </div>
    </div>

    <!-- 语言选择弹窗：与 PC 端一致支持四种语言 -->
    <el-dialog
      v-model="languageVisible"
      title="选择语言"
      width="380px"
      class="pad-language-dialog"
      append-to-body
      align-center
    >
      <div class="pad-language-options">
        <button
          v-for="lang in PAD_LANGUAGES"
          :key="lang.code"
          type="button"
          class="pad-language-option"
          :class="{ 'is-active': lang.code === currentLanguage.code }"
          @click="handleLanguageSelect(lang)"
        >
          <span class="pad-language-flag">{{ lang.flag }}</span>
          <span class="pad-language-name">{{ lang.label }}</span>
          <el-icon v-if="lang.code === currentLanguage.code" class="pad-language-check"><Check /></el-icon>
        </button>
      </div>
    </el-dialog>
  </div>
</template>

<script setup name="PadHome">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Check } from '@element-plus/icons-vue'
import { logout } from '@/api/login'
import { removeToken } from '@/utils/auth'
import useUserStore from '@/store/modules/user'
import { PAD_LANGUAGES, usePadLanguage } from '../composables/usePadLanguage'

const router = useRouter()
const userStore = useUserStore()
const { currentLanguage, selectLanguage } = usePadLanguage()
const languageVisible = ref(false)

const userName = computed(() => userStore.name || userStore.nickName || '用户')

const menus = [
  { key: 'receive', title: '收货', desc: '扫码采购单确认收货', icon: 'Box', color: 'is-rose', path: '/pad/receive' },
  { key: 'qc', title: '质检', desc: '录入合格与不合格数量', icon: 'Finished', color: 'is-amber', path: '/pad/qc' },
  { key: 'receipt', title: '入库', desc: '待入库单收货上架', icon: 'Upload', color: 'is-blue', path: '/pad/receipt' },
  { key: 'shipment', title: '出库', desc: '待出库单拣货出库', icon: 'Download', color: 'is-green', path: '/pad/shipment' },
  { key: 'urgent', title: '紧急出库', desc: '扫码货位快速领料', icon: 'Lightning', color: 'is-orange', path: '/pad/urgent' },
  { key: 'movement', title: '移库', desc: '货位物料移库作业', icon: 'Sort', color: 'is-purple', path: '/pad/movement' },
  { key: 'check', title: '盘点', desc: '扫描货位盘点库存', icon: 'DocumentChecked', color: 'is-cyan', path: '/pad/check' },
  { key: 'inventory', title: '库存查询', desc: '按仓库/物料/货位查询', icon: 'Search', color: 'is-teal', path: '/pad/inventory' },
  { key: 'language', title: '语言切换', desc: '切换中文 / English / 日本語 / 한국어', icon: 'Switch', color: 'is-indigo', action: 'language' },
  { key: 'logout', title: '退出登录', desc: '返回登录页面', icon: 'SwitchButton', color: 'is-gray', action: 'logout' }
]

async function handleMenu(item) {
  if (item.action === 'language') {
    handleLanguage()
    return
  }
  if (item.action === 'logout') {
    await handleLogout()
    return
  }
  router.push(item.path)
}

/** 打开语言选择弹窗：中文 / English / 日本語 / 한국어 */
function handleLanguage() {
  languageVisible.value = true
}

/** 选择语言后同步全局翻译插件并关闭弹窗 */
function handleLanguageSelect(lang) {
  selectLanguage(lang)
  languageVisible.value = false
}

async function handleLogout() {
  try {
    await ElMessageBox.confirm('确定退出登录吗？', '提示', {
      confirmButtonText: '退出',
      cancelButtonText: '取消',
      type: 'warning'
    })
  } catch (e) {
    return
  }
  try {
    await logout()
  } catch (e) {
    // 退出接口失败也继续清理本地登录态
  }
  removeToken()
  userStore.token = ''
  userStore.roles = []
  userStore.permissions = []
  ElMessage.success('已退出登录')
  router.replace('/pad/login')
}

onMounted(() => {
  // 首页使用自有顶部栏，隐藏 PAD 布局的默认头部
  document.body.classList.add('pad-home-standalone')
})

onBeforeUnmount(() => {
  document.body.classList.remove('pad-home-standalone')
})
</script>

<style lang="scss">
/* 仅在 PAD 首页挂载期间隐藏布局头部，离开页面后自动恢复 */
body.pad-home-standalone .pad-header {
  display: none;
}

/* 语言选择弹窗挂载到 body，需使用全局样式保持 PAD 圆角风格 */
.pad-language-dialog {
  max-width: calc(100vw - 32px);
  border-radius: 12px;
}

.pad-language-dialog .el-dialog__header {
  padding: 18px 20px 4px;
}

.pad-language-dialog .el-dialog__title {
  color: #1f2d3d;
  font-size: 17px;
  font-weight: 600;
}

.pad-language-dialog .el-dialog__headerbtn {
  top: 12px;
  right: 10px;
}

.pad-language-dialog .el-dialog__body {
  padding: 10px 20px 20px;
}
</style>

<style lang="scss" scoped>
.pad-home {
  width: 100%;
  margin: -12px 0 0;
  padding: 0 0 24px;
}

.pad-home-topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 58px;
  margin: 0 -12px;
  padding: 0 16px;
  background: #fff;
  border-bottom: 1px solid #eef1f6;
  box-shadow: 0 2px 8px rgba(31, 45, 61, 0.04);
}

.pad-home-heading {
  flex: 0 0 auto;
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  color: #1f2d3d;
  letter-spacing: 1px;
  white-space: nowrap;
}

.pad-home-user {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  max-width: 220px;
  height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  background: #f2f4f8;
  color: #4b5563;
  font-size: 14px;
}

.pad-home-user-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pad-home-body {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 16px 2px 0;
}

.pad-home-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.pad-home-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 148px;
  padding: 20px 14px;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 4px 16px rgba(31, 45, 61, 0.06);
  font-family: inherit;
  text-align: center;
  cursor: pointer;
  appearance: none;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.pad-home-card:active {
  transform: scale(0.97);
  box-shadow: 0 2px 8px rgba(31, 45, 61, 0.05);
}

.pad-home-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  margin-bottom: 12px;
  border-radius: 14px;
}

.pad-home-title {
  font-size: 17px;
  font-weight: 600;
  color: #1f2d3d;
}

.pad-home-desc {
  margin-top: 4px;
  color: #909399;
  font-size: 12px;
  line-height: 18px;
}

.pad-home-icon.is-rose {
  background: #fff1f0;
  color: #f56c6c;
}

.pad-home-icon.is-amber {
  background: #fff8e6;
  color: #d48806;
}

.pad-home-icon.is-blue {
  background: #ecf5ff;
  color: #409eff;
}

.pad-home-icon.is-green {
  background: #f0f9eb;
  color: #67c23a;
}

.pad-home-icon.is-orange {
  background: #fdf6ec;
  color: #e6a23c;
}

.pad-home-icon.is-purple {
  background: #f3efff;
  color: #7c5cff;
}

.pad-home-icon.is-cyan {
  background: #e8f8f7;
  color: #13c2c2;
}

.pad-home-icon.is-teal {
  background: #e8f4ff;
  color: #2f80ed;
}

.pad-home-icon.is-indigo {
  background: #eef2ff;
  color: #6366f1;
}

.pad-home-icon.is-gray {
  background: #f2f3f5;
  color: #909399;
}

/* ===== 语言选择弹窗 ===== */
.pad-language-options {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.pad-language-option {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 54px;
  padding: 0 16px;
  border: 1px solid #eef1f6;
  border-radius: 8px;
  background: #f8f9fb;
  color: #1f2d3d;
  font-family: inherit;
  font-size: 16px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}

.pad-language-option:active {
  background: #eef3fb;
}

.pad-language-option.is-active {
  border-color: #409eff;
  background: #ecf5ff;
  color: #2f5fd0;
  font-weight: 600;
}

.pad-language-flag {
  font-size: 20px;
  line-height: 1;
}

.pad-language-name {
  flex: 1 1 auto;
}

.pad-language-check {
  color: #409eff;
  font-size: 18px;
}

@media (max-width: 420px) {
  .pad-home-card {
    min-height: 132px;
    padding: 16px 10px;
  }

  .pad-home-title {
    font-size: 16px;
  }
}
</style>
