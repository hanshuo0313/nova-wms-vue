import { reactive } from 'vue'

/**
 * 菜单管理中的按钮显示名称。
 * 通过权限标识关联到页面的权限按钮，按钮文字以菜单管理中的 menuName 为准。
 */
export const menuLabelState = reactive({
  loaded: false,
  byPerm: {},
  byId: {}
})

export function setMenuLabels(rows) {
  const map = {}
  const byId = {}
  ;(rows || []).forEach((row) => {
    if (!row || !row.perms || !row.menuName) return
    if (row.menuType !== 'F') return
    if (!map[row.perms]) map[row.perms] = []
    if (!map[row.perms].includes(row.menuName)) map[row.perms].push(row.menuName)
    if (row.menuId !== null && row.menuId !== undefined) {
      byId[String(row.menuId)] = row.menuName
    }
  })
  menuLabelState.byPerm = map
  menuLabelState.byId = byId
  menuLabelState.loaded = true
}

function getCandidates(perms) {
  const names = []
  ;(Array.isArray(perms) ? perms : [perms]).forEach((perm) => {
    const list = menuLabelState.byPerm[perm] || []
    list.forEach((name) => {
      if (!names.includes(name)) names.push(name)
    })
  })
  return names
}

function matchMenuName(label, names) {
  if (!label || !names.length) return ''
  const exact = names.find(name => name === label)
  if (exact) return exact
  const suffix = names.find(name => name.endsWith(label))
  if (suffix) return suffix
  // 常见动作的同义词：修改→编辑，创建→新增
  const alias = names.find(name => (label === '修改' && name.endsWith('编辑'))
    || (label === '创建' && name.endsWith('新增')))
  if (alias) return alias
  // 动作关键词一致，例如“文件导入”与“商品导入”、“确认导入”与“初始库存导入确认”
  const sameTail = names.find(name => name.length >= 2 && label.length >= 2 && name.slice(-2) === label.slice(-2))
  if (sameTail) return sameTail
  const allChars = names.find(name => [...label].every(ch => name.includes(ch)))
  return allChars || ''
}

/**
 * 将按钮中的可见文字替换为菜单管理中配置的按钮名称。
 * 仅替换一个文本节点，保留 el-icon、动态数量 span 等其它 DOM 内容。
 */
export function applyMenuLabel(el, perms) {
  if (!el || !perms) return
  // 绑定菜单ID的按钮：无论菜单名称改成什么，始终以菜单管理的名称为准
  const boundId = el.dataset && el.dataset.menuId
  if (boundId) {
    const byIdName = menuLabelState.byId[String(boundId)]
    if (byIdName) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
      let node
      while ((node = walker.nextNode())) {
        const raw = node.nodeValue || ''
        const label = raw.trim()
        if (!label) continue
        node.nodeValue = raw.replace(label, byIdName)
        return
      }
    }
  }
  const names = getCandidates(perms)
  if (!names.length) return
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let node
  while ((node = walker.nextNode())) {
    const raw = node.nodeValue || ''
    const label = raw.trim()
    if (!label) continue
    const matched = matchMenuName(label, names)
    if (matched) {
      node.nodeValue = raw.replace(label, matched)
      return
    }
  }
}
