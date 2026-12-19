<template>
  <router-view />
</template>

<script setup>
import useSettingsStore from '@/store/modules/settings'
import { handleThemeStyle } from '@/utils/theme'
import { initTableOperationAutoWidth } from '@/utils/tableAutoWidth'

let stopTableAutoWidth = null

onMounted(() => {
  nextTick(() => {
    // 初始化主题样式
    handleThemeStyle(useSettingsStore().theme)
  })
  // 操作列宽度：按当前用户有权限、实际渲染的按钮宽度总和自适应
  stopTableAutoWidth = initTableOperationAutoWidth()
})

onBeforeUnmount(() => {
  if (stopTableAutoWidth) stopTableAutoWidth()
})
</script>

<style>
.anchorBL {
  display: none !important;
}
</style>
