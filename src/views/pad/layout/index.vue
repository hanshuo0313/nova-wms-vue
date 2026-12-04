<template>
  <div class="pad-layout">
    <header v-if="showHeader" class="pad-header">
      <span class="pad-header-placeholder"></span>
      <h1 class="pad-header-title">{{ pageTitle }}</h1>
      <PadLanguage />
    </header>

    <main class="pad-main" :class="{ 'is-full': !showHeader }">
      <router-view />
    </main>
  </div>
</template>

<script setup name="PadLayout">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft } from '@element-plus/icons-vue'
import PadLanguage from '../components/PadLanguage.vue'

const route = useRoute()
const router = useRouter()

const showHeader = computed(() => route.path !== '/pad/login')
const isHome = computed(() => route.path === '/pad/home')
const pageTitle = computed(() => route.meta?.title || 'PAD 作业端')

function handleBack() {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/pad/home')
  }
}

onMounted(() => {
  document.body.classList.add('pad-mode')
})

onBeforeUnmount(() => {
  document.body.classList.remove('pad-mode')
})
</script>

<style lang="scss">
body.pad-mode {
  overflow: hidden;
  background: #f4f6f9;
}

/* 隐藏全局沉浸式翻译插件的悬浮按钮，PAD 端使用自己的语言选择器 */
body.pad-mode #__immersive_translate_btn {
  display: none !important;
}

.pad-layout {
  position: fixed;
  inset: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: #f4f6f9;
  color: #303133;
  font-size: 16px;
}

.pad-header {
  position: relative;
  z-index: 20;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  height: 58px;
  padding: 0 12px;
  background: #fff;
  border-bottom: 1px solid #e4e7ed;
  box-shadow: 0 2px 8px rgba(31, 45, 61, 0.04);
}

.pad-header-btn {
  display: flex;
  flex: 0 0 44px;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  padding: 0;
  border: none;
  border-radius: 12px;
  background: #f2f3f5;
  color: #606266;
  cursor: pointer;
}

.pad-header-btn:active {
  background: #e6e8eb;
}

.pad-header-placeholder {
  flex: 0 0 44px;
  width: 44px;
  height: 44px;
}

.pad-header-title {
  flex: 1;
  margin: 0;
  overflow: hidden;
  font-size: 18px;
  font-weight: 600;
  color: #1f2d3d;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pad-main {
  flex: 1;
  padding: 12px;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
}

.pad-main.is-full {
  padding: 0;
}

/* ========== 各 PAD 页面共用样式 ========== */
.pad-layout .pad-page {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding-bottom: 24px;
}

.pad-layout .pad-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.pad-layout .pad-page-title {
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  color: #1f2d3d;
}

.pad-layout .pad-page-subtitle {
  margin: 4px 0 0;
  font-size: 13px;
  color: #909399;
}

.pad-layout .pad-card {
  padding: 16px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.pad-layout .pad-card + .pad-card {
  margin-top: 12px;
}

.pad-layout .pad-section-title {
  margin-bottom: 12px;
  font-size: 16px;
  font-weight: 600;
  color: #1f2d3d;
}

.pad-layout .pad-order-card {
  position: relative;
  margin-bottom: 12px;
  padding: 16px 44px 14px 16px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.pad-layout .pad-order-card:active {
  transform: scale(0.985);
  box-shadow: 0 1px 6px rgba(31, 45, 61, 0.04);
}

.pad-layout .pad-order-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.pad-layout .pad-order-no {
  overflow: hidden;
  font-size: 17px;
  font-weight: 600;
  color: #1f2d3d;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pad-layout .pad-order-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin-top: 8px;
  font-size: 14px;
  color: #606266;
}

.pad-layout .pad-order-time {
  margin-top: 6px;
  font-size: 13px;
  color: #909399;
}

.pad-layout .pad-order-arrow {
  position: absolute;
  top: 50%;
  right: 14px;
  color: #c0c4cc;
  transform: translateY(-50%);
}

.pad-layout .pad-material-card {
  margin-bottom: 12px;
  padding: 16px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.pad-layout .pad-mat-name {
  font-size: 17px;
  font-weight: 600;
  color: #1f2d3d;
}

.pad-layout .pad-mat-sub {
  margin-top: 4px;
  font-size: 13px;
  color: #909399;
  word-break: break-all;
}

.pad-layout .pad-field {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
}

.pad-layout .pad-field-label {
  flex: 0 0 84px;
  font-size: 15px;
  color: #606266;
}

.pad-layout .pad-field .el-input,
.pad-layout .pad-field .el-input-number {
  flex: 1;
  width: 100%;
}

.pad-layout .pad-submit-bar {
  position: sticky;
  bottom: 0;
  z-index: 10;
  padding: 12px 0 4px;
  background: linear-gradient(180deg, rgba(244, 246, 249, 0) 0%, #f4f6f9 35%);
}

.pad-layout .pad-submit-bar .el-button {
  width: 100%;
  min-height: 52px;
  border-radius: 14px;
  font-size: 17px;
}

.pad-layout .pad-empty {
  padding: 56px 16px;
  color: #909399;
  font-size: 15px;
  text-align: center;
}

.pad-layout .pad-load-more {
  padding: 8px 0 20px;
  text-align: center;
}

.pad-layout .pad-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  background: #ecf5ff;
  color: #409eff;
  font-size: 13px;
  line-height: 20px;
}

.pad-layout .pad-info-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.pad-layout .pad-info-item {
  font-size: 14px;
  color: #606266;
}

.pad-layout .pad-info-item .pad-info-label {
  color: #909399;
}

.pad-layout .pad-back-link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 44px;
  padding: 0 8px;
  border: none;
  background: transparent;
  color: #409eff;
  font-size: 15px;
  font-family: inherit;
  cursor: pointer;
}

/* Element Plus 组件触控尺寸适配 */
.pad-layout .el-button {
  min-height: 44px;
  border-radius: 10px;
  font-size: 15px;
}

.pad-layout .el-input__wrapper {
  min-height: 44px;
  border-radius: 10px;
}

.pad-layout .el-input__inner {
  font-size: 16px;
}

.pad-layout .el-input-number {
  width: 140px;
}

.pad-layout .el-input-number .el-input__inner {
  text-align: center;
}

.pad-layout .el-select {
  width: 100%;
}

.pad-layout .el-tag {
  border-radius: 999px;
}

.pad-layout .el-form-item {
  margin-bottom: 18px;
}
</style>
