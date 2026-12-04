<template>
  <div class="pad-language">
    <button type="button" class="pad-language-btn" @click.stop="toggle">
      <span class="pad-language-icon">🌐</span>
      <span class="pad-language-label">{{ currentLanguage.label }}</span>
    </button>
    <transition name="pad-language-fade">
      <div v-if="open" class="pad-language-panel" @click.stop>
        <div
          v-for="lang in languages"
          :key="lang.code"
          class="pad-language-item"
          :class="{ 'is-active': lang.code === currentLanguage.code }"
          @click="handleSelect(lang)"
        >
          <span class="pad-language-flag">{{ lang.flag }}</span>
          <span>{{ lang.label }}</span>
          <el-icon v-if="lang.code === currentLanguage.code" class="pad-language-check"><Check /></el-icon>
        </div>
      </div>
    </transition>
  </div>
</template>

<script setup name="PadLanguage">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { Check } from '@element-plus/icons-vue'
import { usePadLanguage } from '../composables/usePadLanguage'

const { languages, currentLanguage, selectLanguage } = usePadLanguage()
const open = ref(false)

function toggle() {
  open.value = !open.value
}

function handleSelect(lang) {
  open.value = false
  selectLanguage(lang)
}

function close() {
  open.value = false
}

onMounted(() => {
  document.addEventListener('click', close)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', close)
})
</script>

<style lang="scss" scoped>
.pad-language {
  position: relative;
  flex: 0 0 auto;
}

.pad-language-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  height: 44px;
  padding: 0 12px;
  border: none;
  border-radius: 12px;
  background: #f2f3f5;
  color: #303133;
  font-size: 15px;
  font-family: inherit;
  cursor: pointer;
  white-space: nowrap;
}

.pad-language-btn:active {
  background: #e6e8eb;
}

.pad-language-icon {
  font-size: 18px;
  line-height: 1;
}

.pad-language-panel {
  position: absolute;
  top: 52px;
  right: 0;
  width: 176px;
  padding: 6px;
  background: #fff;
  border-radius: 14px;
  box-shadow: 0 10px 30px rgba(31, 45, 61, 0.18);
  z-index: 100;
}

.pad-language-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  font-size: 15px;
  color: #303133;
  cursor: pointer;
}

.pad-language-item:active {
  background: #f5f7fa;
}

.pad-language-item.is-active {
  background: #ecf5ff;
  color: #409eff;
}

.pad-language-flag {
  font-size: 18px;
  line-height: 1;
}

.pad-language-check {
  margin-left: auto;
  font-size: 16px;
}

.pad-language-fade-enter-active,
.pad-language-fade-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}

.pad-language-fade-enter-from,
.pad-language-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
