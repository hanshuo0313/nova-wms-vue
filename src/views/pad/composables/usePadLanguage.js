import { computed } from 'vue'
import { locale, setLocale, LOCALE_OPTIONS } from '@/plugins/i18n'

export const PAD_LANGUAGES = LOCALE_OPTIONS

const currentLanguage = computed(
  () => PAD_LANGUAGES.find(item => item.code === locale.value) || PAD_LANGUAGES[0]
)

export function usePadLanguage() {
  function selectLanguage(lang) {
    if (!lang || !lang.code) return
    setLocale(lang.code)
  }

  return {
    languages: PAD_LANGUAGES,
    currentLanguage,
    selectLanguage
  }
}
