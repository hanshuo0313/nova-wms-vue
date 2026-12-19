<template>
  <div class="global-language right-menu-item hover-effect">
    <el-dropdown trigger="click" @command="choose">
      <span class="language-trigger">
        <span class="gl-globe">🌐</span>
        <span>{{ current.label }}</span>
      </span>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item
            v-for="item in LOCALE_OPTIONS"
            :key="item.code"
            :command="item.code"
            :disabled="item.code === locale"
          >
            <span class="gl-option"><span>{{ item.flag }}</span><span>{{ item.label }}</span></span>
          </el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { locale, LOCALE_OPTIONS, setLocale } from '@/plugins/i18n'

const current = computed(() => LOCALE_OPTIONS.find(item => item.code === locale.value) || LOCALE_OPTIONS[0])

function choose(code) {
  setLocale(code)
}
</script>

<style scoped>
.global-language {
  display: flex;
  align-items: center;
  height: 100%;
  width: 80px;
  box-sizing: border-box;
  margin-right: 10px;
  padding: 0;
  flex: 0 0 80px;
  cursor: pointer;
  transition: background 0.3s;
}

.global-language:hover {
  background: rgba(0, 0, 0, 0.025);
}

.global-language :deep(.el-dropdown) {
  display: flex;
  align-items: center;
  height: 100%;
}

.language-trigger {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 80px;
  height: 100%;
  color: #5a5e66;
  font-size: 13px;
  white-space: nowrap;
  overflow: hidden;
  cursor: pointer;
  outline: none;
}

.gl-globe {
  font-size: 18px;
  line-height: 1;
}

.gl-option {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
</style>
