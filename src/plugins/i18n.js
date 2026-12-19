import { ref } from 'vue'

/**
 * 轻量级前端国际化：中文词条 -> 英/日/韩
 * 通过 DOM 文本与 placeholder/title 翻译，覆盖 PC 与 PAD 页面。
 */
let DICT = {}

const CACHE_KEY = 'nova_i18n_glossary_v1'

function readGlossaryCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (raw) {
      DICT = JSON.parse(raw) || {}
    }
  } catch (e) {
    DICT = {}
  }
}

readGlossaryCache()

let LOOSE_KEYS = []

function rebuildKeys() {
  LOOSE_KEYS = Object.keys(DICT).filter(key => key.length >= 2).sort((a, b) => b.length - a.length)
}

rebuildKeys()

/**
 * 从后端术语词典加载全部词条；启动时调用，同时缓存到 localStorage 提高后续切换速度
 */
export async function loadGlossary() {
  try {
    const apiBase = window.__NOVA_API_BASE__ || import.meta.env.VITE_APP_BASE_API || ''
    const response = await fetch(`${apiBase}/wms/glossary/i18n`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    })
    if (!response.ok) return
    const json = await response.json()
    if (!json || json.code !== 200 || !json.data) return
    const normalized = {}
    Object.keys(json.data).forEach(term => {
      const item = json.data[term] || {}
      normalized[term] = [item.en || term, item.ja || term, item.ko || term]
    })
    if (Object.keys(normalized).length) {
      DICT = normalized
      rebuildKeys()
      localStorage.setItem(CACHE_KEY, JSON.stringify(normalized))
      if (locale.value !== 'zh') {
        translateTitle()
        if (document.body) translateTree(document.body)
      }
    }
  } catch (e) {
    // 离线时使用本地缓存
  }
}

const locales = {
  zh: null,
  en: 0,
  ja: 1,
  ko: 2
}

export const locale = ref(localStorage.getItem('nova_locale') || 'zh')
const queryLang = new URLSearchParams(window.location.search).get('lang')
if (queryLang && ['zh', 'en', 'ja', 'ko'].includes(queryLang)) {
  locale.value = queryLang
  localStorage.setItem('nova_locale', queryLang)
}
export const LOCALE_OPTIONS = [
  { code: 'zh', label: '中文', flag: '🇨🇳' },
  { code: 'en', label: 'English', flag: '🇬🇧' },
  { code: 'ja', label: '日本語', flag: '🇯🇵' },
  { code: 'ko', label: '한국어', flag: '🇰🇷' }
]

export function t(text) {
  if (locale.value === 'zh') return text
  const entry = DICT[text]
  if (entry) return entry[locales[locale.value]]
  return translateLoose(text)
}

function translateLoose(text) {
  if (!text) return text
  let result = text
  let changed = false
  for (const key of LOOSE_KEYS) {
    if (result.includes(key)) {
      result = result.split(key).join(DICT[key][locales[locale.value]])
      changed = true
    }
  }
  return changed ? result : text
}

const originals = new Map()

// 页面标题（<title>）单独维护原始文本，支持路由动态修改后继续翻译
let titleOriginal = null
let titleLastTranslated = null

function translateTitleText(raw) {
  if (!raw || locale.value === 'zh') return raw
  const exact = DICT[raw]
  if (exact) return exact[locales[locale.value]]
  return raw.split(' - ').map(part => {
    // 品牌前缀保留，仅翻译“nova-wms管理系统”中的中文后缀
    if (part.startsWith('nova-wms') && part.length > 8) {
      return 'nova-wms ' + t(part.slice(8))
    }
    return t(part)
  }).join(' - ')
}

function translateTitle() {
  const titleEl = document.querySelector('title')
  if (!titleEl) return
  const current = titleEl.textContent || ''
  if (titleOriginal === null || (current !== titleLastTranslated && current !== titleOriginal)) {
    titleOriginal = current
  }
  const translated = translateTitleText(titleOriginal || '')
  if (current !== translated) {
    titleEl.textContent = translated
  }
  titleLastTranslated = translated
}

function translateNodeText(node) {
  if (!node || node.nodeType !== 3) return
  // 始终基于首次记录的原始中文文本翻译，支持连续切换语言
  const raw = originals.has(node) ? originals.get(node) : node.nodeValue
  const text = raw.trim()
  if (!text) return
  const countMatch = text.match(/^共\s*(\d+)\s*条$/)
  const pageSizeMatch = text.match(/^(\d+)\s*条\/页$/)
  let translated
  if (countMatch) {
    translated = locale.value === 'en'
      ? `Total ${countMatch[1]} items`
      : locale.value === 'ja'
        ? `合計 ${countMatch[1]} 件`
        : `총 ${countMatch[1]} 건`
  } else if (pageSizeMatch) {
    translated = locale.value === 'en'
      ? `${pageSizeMatch[1]}/page`
      : locale.value === 'ja'
        ? `${pageSizeMatch[1]}件/ページ`
        : `${pageSizeMatch[1]}건/페이지`
  } else {
    translated = DICT[text]
      ? DICT[text][locales[locale.value]]
      : translateLoose(text)
  }
  if (translated === text) {
    if (originals.has(node) && node.nodeValue !== raw) {
      node.nodeValue = raw
    }
    return
  }
  if (!originals.has(node)) {
    originals.set(node, raw)
  }
  if (locale.value === 'zh') {
    const original = originals.get(node)
    if (original != null) node.nodeValue = original
    return
  }
  const leading = raw.match(/^\s*/)[0]
  const trailing = raw.match(/\s*$/)[0]
  node.nodeValue = leading + translated + trailing
}

function translateElementAttributes(el) {
  if (!el || el.nodeType !== 1) return
  for (const attr of ['placeholder', 'title', 'aria-label']) {
    const value = el.getAttribute(attr)
    if (!value) continue
    const dataKey = `novaOriginal${attr.replace(/(^|-)([a-z])/g, (m, p, c) => c.toUpperCase())}`
    const originalValue = el.dataset[dataKey] || value
    const text = originalValue.trim()
    const translated = DICT[text]
      ? DICT[text][locales[locale.value]]
      : translateLoose(text)
    if (translated === text) {
      if (el.dataset[dataKey] && value !== originalValue) el.setAttribute(attr, originalValue)
      continue
    }
    if (!el.dataset[dataKey]) el.dataset[dataKey] = originalValue
    el.setAttribute(attr, locale.value === 'zh' ? originalValue : translated)
  }
}

function translateTree(root) {
  if (!root) return
  if (root.nodeType === 3) {
    translateNodeText(root)
    return
  }
  if (root.nodeType !== 1) return
  const tag = root.tagName
  if (['SCRIPT', 'STYLE', 'CODE', 'PRE', 'TEXTAREA', 'INPUT'].includes(tag)) {
    if (tag !== 'INPUT') return
  }
  translateElementAttributes(root)
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    translateNodeText(node)
  }
  root.querySelectorAll('input, textarea').forEach(translateElementAttributes)
}

function retranslateAll() {
  originals.forEach((raw, node) => {
    if (node && node.nodeValue !== raw) {
      node.nodeValue = raw
    }
  })
  document.querySelectorAll('[data-nova-original-placeholder]').forEach(el => {
    el.setAttribute('placeholder', el.dataset.novaOriginalPlaceholder || '')
  })
  document.querySelectorAll('[data-nova-original-title]').forEach(el => {
    el.setAttribute('title', el.dataset.novaOriginalTitle || '')
  })
  document.querySelectorAll('[data-nova-original-aria-label]').forEach(el => {
    el.setAttribute('aria-label', el.dataset.novaOriginalAriaLabel || '')
  })
  if (locale.value !== 'zh') {
    translateTree(document.body)
  }
  translateTitle()
}

function restoreAll() {
  if (locale.value === 'zh') {
    location.reload()
  }
}

export function setLocale(code) {
  if (!(code in locales)) return
  const changed = locale.value !== code
  locale.value = code
  localStorage.setItem('nova_locale', code)
  document.documentElement.lang = code === 'zh' ? 'zh-CN' : code
  if (!changed) return
  retranslateAll()
}

let observer = null
let titleObserver = null

function createButton() {
  if (document.getElementById('__nova_i18n_btn')) return
  const style = document.createElement('style')
  style.textContent = `
    #__nova_i18n_btn{position:fixed;right:92px;top:12px;z-index:99999;font-family:inherit}
    #__nova_i18n_btn .nova-i18n-trigger{display:flex;align-items:center;gap:6px;height:32px;padding:0 12px;border:1px solid #dcdfe6;border-radius:16px;background:#fff;color:#303133;font-size:13px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.08);white-space:nowrap}
    #__nova_i18n_btn .nova-i18n-trigger:hover{border-color:#409eff;color:#409eff}
    #__nova_i18n_btn .nova-i18n-globe{font-size:14px;line-height:1}
    #__nova_i18n_btn .nova-i18n-menu{position:absolute;right:0;top:38px;min-width:132px;padding:4px 0;background:#fff;border:1px solid #e4e7ed;border-radius:6px;box-shadow:0 4px 12px rgba(0,0,0,.12);display:none}
    #__nova_i18n_btn.is-open .nova-i18n-menu{display:block}
    #__nova_i18n_btn .nova-i18n-item{display:flex;align-items:center;gap:8px;padding:8px 12px;font-size:13px;color:#303133;cursor:pointer}
    #__nova_i18n_btn .nova-i18n-item:hover{background:#f5f7fa}
    #__nova_i18n_btn .nova-i18n-item.is-active{color:#409eff;font-weight:600}
    body.pad-mode #__nova_i18n_btn{display:none}
  `
  document.head.appendChild(style)
  const container = document.createElement('div')
  container.id = '__nova_i18n_btn'
  const trigger = document.createElement('button')
  trigger.className = 'nova-i18n-trigger'
  trigger.type = 'button'
  const menu = document.createElement('div')
  menu.className = 'nova-i18n-menu'
  function render() {
    const current = LOCALE_OPTIONS.find(item => item.code === locale.value) || LOCALE_OPTIONS[0]
    trigger.innerHTML = `<span class="nova-i18n-globe">🌐</span><span>${current.label}</span>`
    menu.innerHTML = ''
    LOCALE_OPTIONS.forEach(item => {
      const row = document.createElement('div')
      row.className = 'nova-i18n-item' + (item.code === locale.value ? ' is-active' : '')
      row.innerHTML = `<span>${item.flag}</span><span>${item.label}</span>`
      row.addEventListener('click', () => {
        container.classList.remove('is-open')
        setLocale(item.code)
        render()
      })
      menu.appendChild(row)
    })
  }
  trigger.addEventListener('click', event => {
    event.stopPropagation()
    container.classList.toggle('is-open')
  })
  document.addEventListener('click', () => container.classList.remove('is-open'))
  container.appendChild(trigger)
  container.appendChild(menu)
  document.body.appendChild(container)
  render()
  setTimeout(positionButton, 0)
  setTimeout(positionButton, 600)
  window.addEventListener('resize', positionButton)
}

function positionButton() {
  const container = document.getElementById('__nova_i18n_btn')
  if (!container) return
  // 固定位置，不依赖导航栏/头像是否加载完成，避免与个人中心重叠
  container.style.left = 'auto'
  container.style.right = '92px'
  container.style.top = '12px'
}

export default {
  install() {
    document.documentElement.lang = locale.value === 'zh' ? 'zh-CN' : locale.value
    const start = () => {
      if (locale.value !== 'zh') translateTree(document.body)
      observer = new MutationObserver(mutations => {
        if (locale.value === 'zh') return
        mutations.forEach(mutation => {
          mutation.addedNodes.forEach(node => translateTree(node))
        })
      })
      observer.observe(document.body, { childList: true, subtree: true })
      // 路由切换会修改 document.title，监听 <title> 文本变化并重新翻译
      translateTitle()
      if (document.head) {
        titleObserver = new MutationObserver(() => translateTitle())
        titleObserver.observe(document.head, { childList: true, subtree: true, characterData: true })
      }
    }
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start)
    } else {
      start()
    }
  }
}
