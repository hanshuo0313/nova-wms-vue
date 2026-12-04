import { ref } from 'vue'

export const PAD_LANGUAGES = [
  { code: 'zh', label: '中文', flag: '🇨🇳' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'ja', label: '日本語', flag: '🇯🇵' },
  { code: 'ko', label: '한국어', flag: '🇰🇷' }
]

// 模块级状态：布局页与登录页共用，切换路由后语言显示保持一致
const currentLanguage = ref(PAD_LANGUAGES[0])

/**
 * 调用全局沉浸式翻译插件的语言切换能力。
 * 插件在 main.js 中安装，会在 body 上生成 #__immersive_translate_btn，
 * 第二个子节点为语言下拉列表，点击对应项即触发插件切换。
 */
function applyLanguage(lang) {
  if (typeof document === 'undefined') {
    return false
  }
  const container = document.getElementById('__immersive_translate_btn')
  if (!container) {
    return false
  }
  const dropdown = container.children && container.children[1]
  if (!dropdown) {
    return false
  }
  const item = Array.from(dropdown.children).find(el => el.textContent && el.textContent.includes(lang.label))
  if (!item) {
    return false
  }
  item.click()
  return true
}

export function usePadLanguage() {
  /** 切换语言：更新本地状态并同步全局翻译插件 */
  function selectLanguage(lang) {
    const target = PAD_LANGUAGES.find(it => it.code === lang.code)
    if (!target) {
      return
    }
    currentLanguage.value = target
    if (!applyLanguage(target) && target.code !== 'zh') {
      // 翻译插件不可用时回退为中文，避免界面语言标识与实际内容不一致
      currentLanguage.value = PAD_LANGUAGES[0]
    }
  }

  return {
    languages: PAD_LANGUAGES,
    currentLanguage,
    selectLanguage
  }
}
