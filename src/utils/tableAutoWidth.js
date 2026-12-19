/**
 * 表格操作列宽度自适应：按有权限、实际渲染出来的操作按钮宽度总和计算。
 * Element Plus 列宽由 colgroup/table 样式控制，这里在渲染后测量可见按钮并回写宽度。
 */
export function initTableOperationAutoWidth() {
  let scheduled = false
  let stopped = false

  const schedule = () => {
    if (scheduled || stopped) return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      if (!stopped) adjustAllTables()
    })
  }

  const adjustAllTables = () => {
    document.querySelectorAll('.el-table').forEach(table => {
      try {
        adjustTable(table)
      } catch (e) {
        // 单个表格测量失败不影响其他表格
      }
    })
  }

  const adjustTable = (table) => {
    const headerTable = table.querySelector('.el-table__header')
    const bodyTable = table.querySelector('.el-table__body')
    if (!headerTable || !bodyTable) return
    const headerCells = Array.from(headerTable.querySelectorAll('thead th'))
    const opIndex = headerCells.findIndex(th => (th.innerText || '').trim() === '操作')
    if (opIndex < 0) return

    const rows = Array.from(table.querySelectorAll('.el-table__body-wrapper tbody tr'))
    let maxButtonSpan = 0
    let maxButtons = []
    rows.forEach(row => {
      const cell = row.children[opIndex]
      if (!cell) return
      const buttons = Array.from(cell.querySelectorAll('button, .el-button'))
        .filter(btn => btn.offsetParent !== null && btn.getBoundingClientRect().width > 0)
      if (!buttons.length) return
      const left = Math.min(...buttons.map(btn => btn.getBoundingClientRect().left))
      const right = Math.max(...buttons.map(btn => btn.getBoundingClientRect().right))
      const span = right - left
      if (span > maxButtonSpan) {
        maxButtonSpan = span
        maxButtons = buttons
      }
    })
    if (!maxButtonSpan) return

    const firstCell = maxButtons[0]?.closest('td')
    const cellInner = firstCell?.querySelector('.cell')
    const cellStyle = cellInner ? getComputedStyle(cellInner) : null
    const horizontalPadding = cellStyle
      ? (parseFloat(cellStyle.paddingLeft) || 0) + (parseFloat(cellStyle.paddingRight) || 0)
      : 24
    const desired = Math.max(72, Math.ceil(maxButtonSpan + horizontalPadding + 6))

    // 直接更新 Element Plus 表格列配置并让表格统一重新布局，
    // 确保表头、表体使用同一份列宽，避免首次加载时列宽错位。
    const instance = table.__vueParentComponent
    const store = instance && instance.setupState && instance.setupState.store
    let columns = store && store.states ? store.states.columns : null
    if (columns && columns.value) {
      columns = columns.value
    }
    if (!Array.isArray(columns)) return
    const opColumn = columns.find(col => String(col.label || '').trim() === '操作')
    if (!opColumn) return
    if (Number(opColumn.width) === desired && Number(opColumn.minWidth) === desired) return

    opColumn.width = desired
    opColumn.minWidth = desired
    const doLayout = instance.proxy && instance.proxy.doLayout
    if (typeof doLayout === 'function') {
      instance.proxy.doLayout()
    }
  }

  const observer = new MutationObserver(schedule)
  observer.observe(document.body, { childList: true, subtree: true })
  window.addEventListener('resize', schedule)
  schedule()
  setTimeout(schedule, 300)
  setTimeout(schedule, 1000)

  return () => {
    stopped = true
    observer.disconnect()
    window.removeEventListener('resize', schedule)
  }
}
