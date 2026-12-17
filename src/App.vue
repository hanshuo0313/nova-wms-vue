<template>
  <router-view />
  <GlobalScan />
</template>

<script setup>
import GlobalScan from '@/components/GlobalScan/index.vue'
import useSettingsStore from '@/store/modules/settings'
import { handleThemeStyle } from '@/utils/theme'

onMounted(() => {
  nextTick(() => {
    // 初始化主题样式
    handleThemeStyle(useSettingsStore().theme)
  })
})
</script>

<style>
.anchorBL {
  display: none !important;
}
</style>
