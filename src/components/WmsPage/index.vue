<template>
  <div class="wms-page" ref="pageRef" :style="pageHeight ? { height: pageHeight + 'px' } : undefined">
    <div class="wms-search" ref="searchRef">
      <div class="wms-search-form">
        <slot name="search" />
      </div>
      <div class="wms-search-actions">
        <slot name="actions">
          <el-button type="primary" icon="Search" @click="$emit('search')">搜索</el-button>
          <el-button icon="Refresh" @click="$emit('reset')">重置</el-button>
        </slot>
      </div>
    </div>
    <div class="wms-toolbar" ref="toolbarRef">
      <slot name="toolbar" />
    </div>
    <div class="wms-table-outer" ref="outerRef">
      <div class="wms-table" :style="{ height: tableHeight + 'px' }">
        <slot />
      </div>
    </div>
    <div class="wms-pagination" ref="paginationRef" v-if="$slots.pagination">
      <slot name="pagination" />
    </div>
    <div class="wms-detail" v-if="$slots.detail">
      <slot name="detail" />
    </div>
  </div>
</template>

<script setup name="WmsPage">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps({
  /** 当前页数据行数：无实际渲染高度时用于估算 */
  rowCount: { type: Number, default: 0 },
  /** 单行高度（px，估算用） */
  rowHeight: { type: Number, default: 41 },
  /** 表头高度（px，估算用） */
  headerHeight: { type: Number, default: 40 },
  /** 表格最大高度（px），0 表示不限制；主从页面主表用 300 */
  maxHeight: { type: Number, default: 0 }
})
defineEmits(['search', 'reset'])

const pageRef = ref(null)
const searchRef = ref(null)
const toolbarRef = ref(null)
const outerRef = ref(null)
const paginationRef = ref(null)
const pageHeight = ref(0)
const maxAvailable = ref(360)
const contentHeight = ref(200)
let pageObserver = null
let bodyObserver = null

function measure() {
  if (pageRef.value) {
    const top = pageRef.value.getBoundingClientRect().top
    const h = window.innerHeight - top
    if (h > 200) {
      pageHeight.value = h
    }
  }
  const searchH = searchRef.value ? searchRef.value.offsetHeight : 0
  const toolbarH = toolbarRef.value ? toolbarRef.value.offsetHeight : 0
  const paginationH = paginationRef.value ? paginationRef.value.offsetHeight + 20 : 0
  const detailEl = pageRef.value ? pageRef.value.querySelector('.wms-detail') : null
  // 主从页面（设置了 maxHeight）表格高度只受 maxHeight 限制，不扣除下方明细区高度
  const detailH = props.maxHeight > 0 ? 0 : (detailEl ? detailEl.offsetHeight + 12 : 0)
  const padding = 32
  maxAvailable.value = Math.max(120, pageHeight.value - searchH - toolbarH - paginationH - detailH - padding)

  // 优先使用表格真实渲染高度（行高可能因图片/多行而不同）
  const bodyEl = pageRef.value ? pageRef.value.querySelector('.wms-table .el-table__body') : null
  const headerEl = pageRef.value ? pageRef.value.querySelector('.wms-table .el-table__header') : null
  if (bodyEl && headerEl && bodyEl.offsetHeight > 0) {
    contentHeight.value = bodyEl.offsetHeight + headerEl.offsetHeight + 2
  } else {
    contentHeight.value = props.rowCount * props.rowHeight + props.headerHeight + 2
  }
  if (outerRef.value) {
    outerRef.value.style.maxHeight = maxAvailable.value + 'px'
  }
}

function observeBody() {
  const bodyEl = pageRef.value ? pageRef.value.querySelector('.wms-table .el-table__body') : null
  if (bodyObserver) {
    bodyObserver.disconnect()
    bodyObserver = null
  }
  if (bodyEl && typeof ResizeObserver !== 'undefined') {
    bodyObserver = new ResizeObserver(() => measure())
    bodyObserver.observe(bodyEl)
  }
}

onMounted(async () => {
  await nextTick()
  measure()
  if (typeof ResizeObserver !== 'undefined' && pageRef.value) {
    pageObserver = new ResizeObserver(() => measure())
    pageObserver.observe(pageRef.value)
  }
  observeBody()
  window.addEventListener('resize', measure)
})

watch(() => props.rowCount, async () => {
  await nextTick()
  observeBody()
  measure()
})

onBeforeUnmount(() => {
  if (pageObserver) pageObserver.disconnect()
  if (bodyObserver) bodyObserver.disconnect()
  window.removeEventListener('resize', measure)
})

const tableHeight = computed(() => {
  let height = Math.min(contentHeight.value, maxAvailable.value || contentHeight.value)
  if (props.maxHeight > 0) {
    height = Math.min(height, props.maxHeight)
  }
  return Math.max(80, height)
})
</script>
