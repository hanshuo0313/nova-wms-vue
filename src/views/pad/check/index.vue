<template>
  <div class="pad-page pad-check" v-loading="listLoading || detailLoading">
    <!-- 盘点单列表 -->
    <template v-if="!currentOrder">
      <h2 class="check-title">盘点</h2>
      <div class="check-bar">盘点单</div>

      <div class="check-table-card">
        <table class="check-table">
          <colgroup>
            <col style="width: 38%" />
            <col style="width: 20%" />
            <col style="width: 20%" />
            <col style="width: 22%" />
          </colgroup>
          <thead>
            <tr>
              <th>盘点单号</th>
              <th>类型</th>
              <th>状态</th>
              <th>创建时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id" @click="openOrder(order)">
              <td class="order-no">{{ order.orderNo }}</td>
              <td>{{ checkTypeLabel(order.checkType) }}</td>
              <td>
                <span class="status-text" :class="`is-${orderStatusCode(order)}`">
                  {{ orderStatusLabel(order) }}
                </span>
              </td>
              <td>{{ shortTime(order.createTime) }}</td>
            </tr>
            <tr v-if="!orders.length && !listLoading">
              <td colspan="4" class="table-empty">暂无盘点单</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="listLoading" class="list-tip">加载中...</div>
      <div v-else-if="hasMore" class="list-more">
        <el-button :loading="listLoading" @click="loadMore">加载更多</el-button>
      </div>

      <div class="footer-bar">
        <button class="btn-return" type="button" @click="goHome">返 回</button>
      </div>
    </template>

    <!-- 盘点作业 -->
    <template v-else>
      <h2 class="check-title">盘点</h2>
      <div class="check-bar">盘点</div>

      <div class="order-line">
        <span class="order-line-label">盘点单号：</span>
        <span class="order-line-no">{{ currentOrder.orderNo }}</span>
        <span class="order-line-count">（{{ checkedCount }}/{{ detailTotal }}）</span>
      </div>

      <section class="check-card shelf-card">
        <div class="shelf-head">
          <span class="shelf-label">货架号：</span>
          <span class="shelf-value">{{ activeShelf || '-' }}</span>
          <span v-if="locationLoading" class="shelf-loading">加载中...</span>
        </div>

        <div v-if="shelfSlots.length" class="shelf-grid">
          <div
            v-for="slot in shelfSlots"
            :key="slot.key"
            class="shelf-slot"
            :class="slotClass(slot)"
          >
            <span class="slot-label">{{ slot.label }}</span>
            <span v-if="slotState(slot) === 'checked'" class="slot-badge">已盘点</span>
          </div>
        </div>
        <div v-else class="shelf-empty">
          {{ locationLoading ? '库位加载中...' : '暂无库位信息' }}
        </div>
      </section>

      <section class="check-card form-card">
        <div class="form-row">
          <span class="form-label">货位编码</span>
          <el-input
            ref="stockInputRef"
            v-model="stockCode"
            size="large"
            placeholder="请扫描或输入货位编码"
            clearable
            @focus="selectInputText"
            @keyup.enter="handleStockEnter"
          />
        </div>
        <div class="form-row">
          <span class="form-label">物料编码</span>
          <el-input
            ref="itemInputRef"
            v-model="itemCode"
            size="large"
            placeholder="请扫描或输入物料编码"
            clearable
            @focus="selectInputText"
            @keyup.enter="handleItemEnter"
          />
        </div>
      </section>

      <section
        v-if="matchedDetail"
        class="check-card info-card"
        :class="{ 'is-checked': isChecked(matchedDetail) }"
      >
        <div class="info-head">
          <span class="info-title">盘点信息</span>
          <span v-if="isChecked(matchedDetail)" class="checked-badge">已盘点</span>
        </div>
        <div class="info-row">
          <span class="info-label">货位编码</span>
          <span class="info-value">{{ scannedStockCode || matchedDetail.stockCode || scanInventoryRow?.stockCode || '-' }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">物料编码</span>
          <span class="info-value">{{ matchedDetail.item?.itemCode || scanInventoryRow?.item?.itemCode || '-' }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">物料名称</span>
          <span class="info-value">{{ matchedDetail.item?.itemName || scanInventoryRow?.item?.itemName || '未命名物料' }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">型号</span>
          <span class="info-value">{{ itemModelText }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">商品规格</span>
          <span class="info-value">{{ formatSpec(matchedDetail.itemSku || scanInventoryRow?.itemSku) }}</span>
        </div>
        <div class="info-row">
          <span class="info-label">库存数量</span>
          <span class="info-value info-stock">{{ bookQuantity }}</span>
        </div>
      </section>

      <section
        v-if="matchedDetail"
        class="check-card confirm-card"
        :class="{ 'is-checked': isChecked(matchedDetail) }"
      >
        <div class="form-row">
          <span class="form-label">盘点数</span>
          <el-input-number
            v-model="checkQuantity"
            class="quantity-input"
            :min="0"
            :precision="0"
            :disabled="isChecked(matchedDetail)"
            placeholder="请输入盘点数"
            size="large"
          />
        </div>
        <div class="diff-row">
          <span class="form-label">差异数</span>
          <span class="diff-value" :class="diffClass">{{ diffText }}</span>
        </div>
        <div v-if="showQuantityTip" class="quantity-tip">请输入盘点数</div>
        <div class="confirm-actions">
          <el-button class="btn-cancel" @click="resetInputs">取消</el-button>
          <el-button
            type="primary"
            class="btn-confirm"
            :loading="submitting"
            :disabled="!canConfirm"
            @click="confirmCheck"
          >
            确认
          </el-button>
        </div>
        <div v-if="isChecked(matchedDetail)" class="checked-tip">该明细已盘点，不可重复确认</div>
      </section>

      <div class="footer-bar">
        <button class="btn-return" type="button" :disabled="submitting" @click="backToList()">返 回</button>
      </div>
    </template>
  </div>
</template>

<script setup name="PadCheck">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getCheckOrder } from '@/api/wms/checkOrder'
import { listPadCheckOrders, padConfirm, scanInventory } from '@/api/wms/pad'
import { listLocation } from '@/api/wms/location'
import { formatSpec } from '@/utils/spec'

const router = useRouter()

const listQuery = reactive({ pageNum: 1, pageSize: 20 })
const orders = ref([])
const total = ref(0)
const listLoading = ref(false)
const detailLoading = ref(false)
const submitting = ref(false)

const currentOrder = ref(null)
const progressMap = reactive({})

const locationList = ref([])
const locationLoading = ref(false)
const activeShelf = ref('')

const stockCode = ref('')
const itemCode = ref('')
/** 盘点数默认空值，需人工录入，不自动带入库存数量 */
const checkQuantity = ref(null)
const scanInventoryRow = ref(null)
const stockInputRef = ref(null)
const itemInputRef = ref(null)

/** 当前提示的未盘点明细（货格淡蓝高亮，不填充输入框） */
const hintDetail = ref(null)
/** 货位已扫描确认（货格绿色高亮） */
const locationConfirmed = ref(false)
/** 物料匹配后的盘点明细（显示盘点信息区） */
const matchedDetail = ref(null)

let locationSeq = 0
let scanSeq = 0

const details = computed(() => currentOrder.value?.details || [])
const detailTotal = computed(() => details.value.length)
const checkedCount = computed(() => details.value.filter(detail => isChecked(detail)).length)
const hasMore = computed(() => orders.value.length < total.value)

const scannedStockCode = computed(() => String(stockCode.value ?? '').trim())

/** 当前提示货位的编码及货格（淡蓝/绿色高亮依据） */
const hintStockCode = computed(() => primaryStockCode(hintDetail.value))
const hintSlot = computed(() => slotOfStockCode(hintStockCode.value))

/** 库存数量优先取当前扫码库存，扫码失败时回退单据明细 quantity */
const bookQuantity = computed(() => {
  const row = scanInventoryRow.value
  if (row && row.quantity !== null && row.quantity !== undefined) {
    return Number(row.quantity)
  }
  return Number(matchedDetail.value?.quantity ?? 0)
})
/** 型号：优先明细物料型号，回退明细/扫码库存行上的型号字段 */
const itemModelText = computed(() => {
  const detail = matchedDetail.value
  const row = scanInventoryRow.value
  return detail?.item?.itemModel
    || detail?.itemModel
    || detail?.model
    || row?.item?.itemModel
    || row?.itemModel
    || row?.model
    || '-'
})
const hasCheckQuantity = computed(() => {
  const value = checkQuantity.value
  return value !== null && value !== undefined && value !== '' && !Number.isNaN(Number(value))
})
const diffQuantity = computed(() => {
  if (!hasCheckQuantity.value) {
    return 0
  }
  return Number(checkQuantity.value) - bookQuantity.value
})
const diffText = computed(() => {
  if (!hasCheckQuantity.value) {
    return '-'
  }
  return diffQuantity.value > 0 ? `+${diffQuantity.value}` : String(diffQuantity.value)
})
/** 盘点数为空时差异不显示数值，非空时正红、负绿、0 正常 */
const diffClass = computed(() => {
  if (!hasCheckQuantity.value) {
    return 'is-empty'
  }
  if (diffQuantity.value > 0) {
    return 'is-positive'
  }
  if (diffQuantity.value < 0) {
    return 'is-negative'
  }
  return 'is-zero'
})
const showQuantityTip = computed(() => {
  const detail = matchedDetail.value
  return !!detail && !isChecked(detail) && !hasCheckQuantity.value
})
const canConfirm = computed(() => {
  const detail = matchedDetail.value
  if (!detail || isChecked(detail) || submitting.value || !hasCheckQuantity.value) {
    return false
  }
  return Number(checkQuantity.value) >= 0
})

const shelves = computed(() => {
  const result = []
  const seen = new Set()
  locationList.value.forEach(location => {
    const shelf = shelfOf(location)
    if (!shelf || seen.has(shelf)) {
      return
    }
    seen.add(shelf)
    result.push(shelf)
  })
  return result
})

const shelfLocations = computed(() => {
  if (!activeShelf.value) {
    return []
  }
  return locationList.value
    .filter(location => shelfOf(location) === activeShelf.value)
    .slice()
    .sort(compareSlot)
})

/** 货位编码解析出货架 + 列/层，用于货格高亮与自动切换货架 */
function slotOfStockCode(code) {
  const raw = String(code ?? '').trim()
  if (!raw) {
    return null
  }
  const location = findLocationByStockCode(raw)
  if (location) {
    const shelf = shelfOf(location)
    const { col, layer } = slotParts(location)
    const paddedCol = padCode(col)
    const paddedLayer = padCode(layer)
    if (!shelf || !paddedCol || !paddedLayer) {
      return null
    }
    return {
      shelf,
      col: paddedCol,
      layer: paddedLayer,
      stockCode: location.stockCode,
      label: `${paddedCol}-${paddedLayer}`
    }
  }
  const parts = raw.split('-').map(part => part.trim())
  if (parts.length < 3) {
    return null
  }
  const shelf = resolveShelf(parts[0])
  const paddedCol = padCode(parts[1])
  const paddedLayer = padCode(parts[2])
  if (!shelf || !paddedCol || !paddedLayer) {
    return null
  }
  return {
    shelf,
    col: paddedCol,
    layer: paddedLayer,
    stockCode: raw,
    label: `${paddedCol}-${paddedLayer}`
  }
}

function slotKey(slot) {
  if (!slot) {
    return ''
  }
  return `${normalizeCode(slot.shelf)}|${slot.col}|${slot.layer}`
}

function slotKeyOfCode(code) {
  return slotKey(slotOfStockCode(code))
}

/** 当前货架下全部「列-层」格子（提示货位不在库位列表时补一个用于高亮） */
const shelfSlots = computed(() => {
  const slots = shelfLocations.value.map(location => {
    const { col, layer } = slotParts(location)
    return {
      key: `location-${location.id || location.stockCode}`,
      shelf: activeShelf.value,
      stockCode: location.stockCode,
      col: padCode(col),
      layer: padCode(layer),
      label: slotLabel(location)
    }
  })
  const hint = hintSlot.value
  if (hint && hint.shelf === activeShelf.value) {
    const exists = slots.some(slot => slot.label === hint.label)
    if (!exists) {
      slots.push({
        key: `hint-${hint.stockCode}`,
        shelf: hint.shelf,
        stockCode: hint.stockCode,
        col: hint.col,
        layer: hint.layer,
        label: hint.label
      })
    }
  }
  return slots.sort(
    (a, b) => compareCode(a.col, b.col) || compareCode(a.layer, b.layer)
  )
})

// 提示货位变化（进入单据、确认成功、扫描其他货位）时自动切换到对应货架
watch(
  () => hintSlot.value?.shelf || '',
  shelf => {
    if (shelf && shelf !== activeShelf.value) {
      activeShelf.value = shelf
    }
  }
)

watch(
  matchedDetail,
  detail => {
    scanInventoryRow.value = null
    if (!detail) {
      checkQuantity.value = null
      return
    }
    // 已盘点明细回显已保存的盘点数；未盘点明细默认空值，由用户录入
    if (isChecked(detail)) {
      const saved = Number(detail.checkQuantity)
      checkQuantity.value = Number.isFinite(saved) ? saved : null
    } else {
      checkQuantity.value = null
    }
    syncScanInventory(detail)
  },
  { immediate: true }
)

// 手工改写已确认货位后重置确认/匹配状态，避免用旧货位信息继续盘点
watch(stockCode, value => {
  if (!locationConfirmed.value) {
    return
  }
  const base = hintDetail.value
  if (base && value.trim() && detailMatchesStock(base, value)) {
    return
  }
  locationConfirmed.value = false
  matchedDetail.value = null
  itemCode.value = ''
  checkQuantity.value = null
  scanInventoryRow.value = null
  scanSeq += 1
})

// 物料编码被改写后隐藏旧盘点信息，需重新回车匹配
watch(itemCode, value => {
  const detail = matchedDetail.value
  if (!detail) {
    return
  }
  if (normalizeCode(value) !== normalizeCode(detail.item?.itemCode)) {
    matchedDetail.value = null
  }
})

function isChecked(detail) {
  return Number(detail?.checked) === 1
}

function normalizeCode(value) {
  return String(value ?? '').trim().toLowerCase()
}

function splitStockCodes(value) {
  return String(value ?? '')
    .split(',')
    .map(code => code.trim())
    .filter(Boolean)
}

function primaryStockCode(detail) {
  return splitStockCodes(detail?.stockCode)[0] || String(detail?.stockCode ?? '').trim()
}

/** 货格关联的盘点明细（按货位编码或 货架+列-层 归并） */
function slotDetails(slot) {
  const targetKey = slotKey(slot)
  const targetCode = normalizeCode(slot?.stockCode)
  return details.value.filter(detail =>
    splitStockCodes(detail.stockCode).some(code => {
      if (normalizeCode(code) === targetCode) {
        return true
      }
      const key = slotKeyOfCode(code)
      return !!key && key === targetKey
    })
  )
}

/** 货格状态：提示（淡蓝）/ 已确认（绿色）/ 已盘点（置灰） */
function slotState(slot) {
  const hint = hintSlot.value
  if (hint && slotKey(hint) === slotKey(slot)) {
    return locationConfirmed.value ? 'confirmed' : 'hint'
  }
  const related = slotDetails(slot)
  if (related.length && related.every(isChecked)) {
    return 'checked'
  }
  return ''
}

function slotClass(slot) {
  const state = slotState(slot)
  return state ? `is-${state}` : ''
}

function checkTypeLabel(type) {
  const map = { 1: '全盘', 2: '动盘', 3: '指定' }
  return map[Number(type)] || '-'
}

function progressOf(order) {
  let checked = Number(order.checkedCount ?? order.checkedDetailCount ?? 0)
  const inlineDetails = Array.isArray(order.details) ? order.details : []
  if (inlineDetails.length) {
    checked = Math.max(checked, inlineDetails.filter(isChecked).length)
  }
  const local = progressMap[String(order.id)]
  if (local) {
    checked = Math.max(checked, Number(local.checked || 0))
  }
  return checked
}

function orderStatusCode(order) {
  if (Number(order.orderStatus) === 1) {
    return 'done'
  }
  const inlineDetails = Array.isArray(order.details) ? order.details : []
  if (inlineDetails.length && inlineDetails.every(isChecked)) {
    return 'done'
  }
  const local = progressMap[String(order.id)]
  if (local && Number(local.total) > 0 && Number(local.checked) >= Number(local.total)) {
    return 'done'
  }
  return progressOf(order) > 0 ? 'doing' : 'pending'
}

function orderStatusLabel(order) {
  const map = { pending: '未盘点', doing: '盘点中', done: '已盘点' }
  return map[orderStatusCode(order)]
}

function shortTime(value) {
  if (!value) {
    return '-'
  }
  return String(value).replace('T', ' ').slice(0, 10)
}

function scrollTop() {
  document.querySelector('.pad-main')?.scrollTo({ top: 0, behavior: 'smooth' })
}

async function loadList(reset = false) {
  if (listLoading.value) {
    return
  }
  if (reset) {
    listQuery.pageNum = 1
    orders.value = []
    total.value = 0
  }
  listLoading.value = true
  try {
    const res = await listPadCheckOrders({ pageNum: listQuery.pageNum, pageSize: listQuery.pageSize })
    const rows = res.rows || []
    orders.value = reset ? rows : orders.value.concat(rows)
    total.value = Number(res.total || 0)
    if (rows.length) {
      listQuery.pageNum += 1
    }
  } catch (e) {
    // 失败提示由 request 拦截器统一展示后端 msg；403 已静默
    if (reset) {
      orders.value = []
      total.value = 0
    }
  } finally {
    listLoading.value = false
  }
}

function loadMore() {
  if (!hasMore.value) {
    return
  }
  loadList(false)
}

function normalizeOrder(data) {
  const order = data || {}
  order.details = (order.details || []).map(detail => ({
    ...detail,
    quantity: Number(detail.quantity ?? 0),
    checkQuantity:
      detail.checkQuantity === null || detail.checkQuantity === undefined
        ? Number(detail.quantity ?? 0)
        : Number(detail.checkQuantity),
    stockCode: detail.stockCode || '',
    checked: Number(detail.checked) === 1 ? 1 : 0
  }))
  return order
}

function rememberProgress() {
  if (!currentOrder.value) {
    return
  }
  progressMap[String(currentOrder.value.id)] = {
    checked: checkedCount.value,
    total: detailTotal.value
  }
}

async function openOrder(order) {
  if (detailLoading.value) {
    return
  }
  detailLoading.value = true
  try {
    const res = await getCheckOrder(order.id)
    const data = normalizeOrder(res.data)
    currentOrder.value = data
    rememberProgress()
    // 进入单据后只提示下一个未盘点货位，货位/物料输入框保持为空
    const hasPending = nextHint(false)
    if (!hasPending) {
      ElMessage.info(detailTotal.value ? '该盘点单已全部盘点' : '该盘点单暂无盘点明细')
    }
    loadLocations(data.warehouseId)
    scrollTop()
    await nextTick()
    stockInputRef.value?.focus?.()
  } catch (e) {
    // 失败提示由 request 拦截器统一展示后端 msg；403 已静默
  } finally {
    detailLoading.value = false
  }
}

async function refreshOrder(orderId) {
  const id = orderId ?? currentOrder.value?.id
  if (id === null || id === undefined) {
    return
  }
  const res = await getCheckOrder(id)
  if (!currentOrder.value || String(currentOrder.value.id) !== String(id)) {
    return
  }
  currentOrder.value = normalizeOrder(res.data)
  rememberProgress()
}

async function loadLocations(warehouseId) {
  const seq = ++locationSeq
  locationList.value = []
  activeShelf.value = ''
  locationLoading.value = true
  try {
    const res = await listLocation({
      pageNum: 1,
      pageSize: 500,
      warehouseId: warehouseId === null || warehouseId === undefined ? undefined : warehouseId
    })
    if (seq !== locationSeq) {
      return
    }
    locationList.value = (res.rows || []).filter(location => location.stockCode)
    const hintShelf = hintSlot.value?.shelf || ''
    if (hintShelf) {
      activeShelf.value = hintShelf
    } else if (shelves.value.length) {
      activeShelf.value = shelves.value[0]
    }
  } catch (e) {
    if (seq === locationSeq) {
      // 库位加载失败不影响手工输入；403 已静默
      locationList.value = []
    }
  } finally {
    if (seq === locationSeq) {
      locationLoading.value = false
    }
  }
}

/** 按 货位编码 + 物料编码 同步当前库存，仅刷新库存数量参考值，不回填盘点数 */
async function syncScanInventory(detail) {
  const seq = ++scanSeq
  if (!detail) {
    return
  }
  const detailStockCodes = splitStockCodes(detail.stockCode)
  const stock = detailStockCodes[0] || String(detail.stockCode ?? '').trim()
  const item = String(detail.item?.itemCode ?? '').trim()
  if (!stock || !item) {
    return
  }
  try {
    const params = { stockCode: stock, itemCode: item }
    if (detail.warehouseId !== null && detail.warehouseId !== undefined) {
      params.warehouseId = detail.warehouseId
    }
    const res = await scanInventory(params)
    if (seq !== scanSeq) {
      return
    }
    const rows = res.data || []
    const matched = rows.find(row => {
      const rowStockCodes = splitStockCodes(row.stockCode).map(normalizeCode)
      const sameStock = detailStockCodes.some(code => rowStockCodes.includes(normalizeCode(code)))
      const sameSku = row.skuId === null || row.skuId === undefined || String(row.skuId) === String(detail.skuId)
      const sameWarehouse =
        row.warehouseId === null ||
        row.warehouseId === undefined ||
        detail.warehouseId === null ||
        detail.warehouseId === undefined ||
        String(row.warehouseId) === String(detail.warehouseId)
      return sameStock && sameSku && sameWarehouse
    })
    scanInventoryRow.value = matched || null
  } catch (e) {
    // 扫码库存失败时库存数量回退明细 quantity；403 已静默
  }
}

function shelfOf(location) {
  const shelf = String(location.shelfNo ?? '').trim()
  if (shelf) {
    return shelf
  }
  const parts = String(location.stockCode ?? '')
    .split('-')
    .map(part => part.trim())
    .filter(Boolean)
  return parts.length > 1 ? parts[0] : ''
}

/** 扫描货位解析出的货架尽量对齐库位列表中的货架写法（大小写等） */
function resolveShelf(value) {
  const target = normalizeCode(value)
  if (!target) {
    return ''
  }
  return shelves.value.find(shelf => normalizeCode(shelf) === target) || String(value ?? '').trim()
}

function slotParts(location) {
  const parts = String(location.stockCode ?? '')
    .split('-')
    .map(part => part.trim())
  return {
    col: String(location.colNo ?? '').trim() || parts[1] || '',
    layer: String(location.layerNo ?? '').trim() || parts[2] || ''
  }
}

function padCode(value) {
  const code = String(value ?? '').trim()
  if (!code) {
    return ''
  }
  return /^\d+$/.test(code) ? code.padStart(2, '0') : code
}

function slotLabel(location) {
  const { col, layer } = slotParts(location)
  if (!col && !layer) {
    return location.stockCode || '-'
  }
  return `${padCode(col) || '-'}-${padCode(layer) || '-'}`
}

function compareSlot(a, b) {
  const left = slotParts(a)
  const right = slotParts(b)
  const byCol = compareCode(left.col, right.col)
  return byCol !== 0 ? byCol : compareCode(left.layer, right.layer)
}

function compareCode(a, b) {
  if (!a && !b) {
    return 0
  }
  if (!a) {
    return 1
  }
  if (!b) {
    return -1
  }
  const numA = Number(a)
  const numB = Number(b)
  if (!Number.isNaN(numA) && !Number.isNaN(numB)) {
    return numA - numB
  }
  return String(a).localeCompare(String(b), 'zh-CN', { numeric: true })
}

function findLocationByStockCode(code) {
  const target = normalizeCode(code)
  if (!target) {
    return null
  }
  return locationList.value.find(location => normalizeCode(location.stockCode) === target) || null
}

function detailMatchesStock(detail, code) {
  const target = normalizeCode(code)
  const targetKey = slotKeyOfCode(code)
  return splitStockCodes(detail.stockCode).some(detailCode => {
    if (normalizeCode(detailCode) === target) {
      return true
    }
    const key = slotKeyOfCode(detailCode)
    return !!key && !!targetKey && key === targetKey
  })
}

/** 扫描货位匹配任一未盘点明细（含当前提示货位） */
function findPendingDetailByStock(code) {
  return details.value.find(detail => !isChecked(detail) && detailMatchesStock(detail, code)) || null
}

function sameStockLocation(a, b) {
  const aCodes = splitStockCodes(a.stockCode)
  const bCodes = splitStockCodes(b.stockCode)
  return aCodes.some(aCode =>
    bCodes.some(bCode => {
      if (normalizeCode(aCode) === normalizeCode(bCode)) {
        return true
      }
      const aKey = slotKeyOfCode(aCode)
      return !!aKey && aKey === slotKeyOfCode(bCode)
    })
  )
}

/** 在已确认货位的未盘点明细中按物料编码（大小写不敏感）匹配 */
function findPendingItemDetail(value) {
  const target = normalizeCode(value)
  const base = hintDetail.value
  if (!target || !base) {
    return null
  }
  return (
    details.value.find(
      detail =>
        !isChecked(detail) &&
        normalizeCode(detail.item?.itemCode) === target &&
        sameStockLocation(detail, base)
    ) || null
  )
}

function handleStockEnter() {
  const code = stockCode.value.trim()
  if (!code) {
    ElMessage.warning('请扫描或输入货位编码')
    return
  }
  const detail = findPendingDetailByStock(code)
  if (!detail) {
    // 不在本单据未盘点货位中：清空输入，提示恢复蓝色
    ElMessage.warning('货位不在本盘点单中')
    stockCode.value = ''
    itemCode.value = ''
    matchedDetail.value = null
    locationConfirmed.value = false
    checkQuantity.value = null
    scanInventoryRow.value = null
    scanSeq += 1
    nextTick(() => stockInputRef.value?.focus?.())
    return
  }
  // 货位确认：提示货格转绿，跳到物料输入框；不清空已扫货位
  hintDetail.value = detail
  locationConfirmed.value = true
  itemCode.value = ''
  matchedDetail.value = null
  checkQuantity.value = null
  scanInventoryRow.value = null
  scanSeq += 1
  nextTick(() => itemInputRef.value?.focus?.())
}

function handleItemEnter() {
  if (!locationConfirmed.value || !hintDetail.value) {
    ElMessage.warning('请先扫描或输入货位编码')
    nextTick(() => stockInputRef.value?.focus?.())
    return
  }
  const code = itemCode.value.trim()
  if (!code) {
    return
  }
  const detail = findPendingItemDetail(code)
  if (!detail) {
    ElMessage.warning('物料与该货位不匹配')
    itemCode.value = ''
    matchedDetail.value = null
    nextTick(() => itemInputRef.value?.focus?.())
    return
  }
  matchedDetail.value = detail
}

/** 按明细顺序定位下一个未盘点货位：只做蓝色提示，不填充输入框 */
function nextHint(focus = false) {
  const pending = details.value.find(detail => !isChecked(detail)) || null
  hintDetail.value = pending
  clearForm(false)
  const shelf = hintSlot.value?.shelf || ''
  if (shelf) {
    activeShelf.value = shelf
  }
  if (focus && pending) {
    nextTick(() => stockInputRef.value?.focus?.())
  }
  return !!pending
}

/** 输入框聚焦时全选，便于扫描枪直接覆盖旧编码 */
function selectInputText(event) {
  const input = event?.target
  if (input && typeof input.select === 'function') {
    input.select()
  }
}

function clearForm(focus = true) {
  stockCode.value = ''
  itemCode.value = ''
  checkQuantity.value = null
  scanInventoryRow.value = null
  matchedDetail.value = null
  locationConfirmed.value = false
  scanSeq += 1
  if (focus) {
    nextTick(() => stockInputRef.value?.focus?.())
  }
}

/** 取消：清空输入与盘点信息，提示恢复为当前未盘点货位（蓝色） */
function resetInputs() {
  // 保留 hintDetail，仅取消货位确认与物料匹配，货格回到淡蓝提示
  clearForm(true)
}

function goHome() {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/pad/home')
  }
}

async function backToList(force = false) {
  if (submitting.value && !force) {
    return
  }
  rememberProgress()
  locationSeq += 1
  scanSeq += 1
  locationLoading.value = false
  currentOrder.value = null
  clearForm(false)
  scrollTop()
  await loadList(true)
}

async function confirmCheck() {
  if (submitting.value) {
    return
  }
  const detail = matchedDetail.value
  if (!detail) {
    ElMessage.warning('请先扫描货位编码和物料编码')
    return
  }
  if (isChecked(detail)) {
    ElMessage.warning('该明细已盘点，不可重复确认')
    return
  }
  const qty = Number(checkQuantity.value)
  if (!hasCheckQuantity.value) {
    ElMessage.warning('请输入盘点数')
    return
  }
  if (Number.isNaN(qty) || qty < 0) {
    ElMessage.warning('请填写正确的盘点数量')
    return
  }
  const orderId = currentOrder.value.id

  submitting.value = true
  try {
    await padConfirm({
      orderId,
      detailId: detail.id,
      checkQuantity: qty
    })
    // 先本地标记，刷新失败时也能正确判断是否全部完成
    detail.checked = 1
    detail.checkQuantity = qty
    rememberProgress()

    if (details.value.length > 0 && checkedCount.value === details.value.length) {
      ElMessage.success('盘点完成')
      await backToList(true)
      return
    }

    ElMessage.success('盘点成功')
    try {
      await refreshOrder(orderId)
    } catch (e) {
      // 刷新失败不阻断盘点流程；失败提示由拦截器展示
    }
    // 清空输入与盘点信息，按明细顺序提示下一个未盘点货位
    const hasNext = nextHint(false)
    if (!hasNext) {
      ElMessage.success('盘点完成')
      await backToList(true)
      return
    }
    await nextTick()
    stockInputRef.value?.focus?.()
  } catch (e) {
    // 失败提示由 request 拦截器统一展示后端 msg；403 已静默
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadList(true)
})
</script>

<style lang="scss" scoped>
.pad-page.pad-check {
  box-sizing: border-box;
  padding: 0 0 92px;
}

.check-title {
  margin: 0;
  padding: 2px 0 0;
  color: #1f2d3d;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 2px;
  text-align: center;
}

.check-bar {
  padding: 10px 14px;
  margin-top: 10px;
  background: #eaf3ff;
  border-radius: 8px;
  color: #2f5fd0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
}

.check-table-card {
  margin-top: 12px;
  overflow: hidden;
  background: #fff;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.check-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font-size: 14px;
}

.check-table th,
.check-table td {
  padding: 12px 6px;
  color: #303133;
  font-size: 14px;
  text-align: center;
  border-bottom: 1px solid #f0f2f5;
  word-break: break-all;
}

.check-table th {
  background: #eef3fb;
  color: #1f2d3d;
  font-weight: 600;
  white-space: nowrap;
}

.check-table tbody tr {
  cursor: pointer;
}

.check-table tbody tr:active {
  background: #f5f9ff;
}

.check-table tbody tr:last-child td {
  border-bottom: none;
}

.check-table .order-no {
  overflow: hidden;
  color: #2f5fd0;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.check-table .table-empty {
  padding: 32px 0;
  color: #909399;
  font-size: 15px;
}

.status-text {
  font-weight: 600;
}

.status-text.is-pending {
  color: #2f5fd0;
}

.status-text.is-doing {
  color: #e6a23c;
}

.status-text.is-done {
  color: #909399;
}

.list-tip {
  padding: 12px 0;
  color: #909399;
  font-size: 13px;
  text-align: center;
}

.list-more {
  padding: 10px 0 4px;
  text-align: center;
}

.list-more .el-button {
  min-width: 140px;
  min-height: 48px;
}

.order-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px;
  margin-top: 12px;
  padding: 14px;
  background: #eef3fb;
  border: 1px solid #e3edff;
  border-radius: 12px;
}

.order-line-label {
  flex: 0 0 auto;
  color: #1f2d3d;
  font-size: 15px;
  font-weight: 600;
}

.order-line-no {
  overflow: hidden;
  color: #1f2d3d;
  font-size: 16px;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-line-count {
  flex: 0 0 auto;
  color: #d9534f;
  font-size: 15px;
  font-weight: 700;
}

.check-card {
  margin-top: 12px;
  padding: 14px;
  background: #fff;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.shelf-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
  color: #1f2d3d;
  font-size: 16px;
  font-weight: 600;
}

.shelf-label {
  flex: 0 0 auto;
}

.shelf-value {
  color: #2f5fd0;
  font-weight: 700;
  letter-spacing: 1px;
}

.shelf-loading {
  margin-left: auto;
  color: #909399;
  font-size: 13px;
  font-weight: 400;
}

.shelf-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.shelf-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  min-height: 48px;
  padding: 4px 6px;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  background: #f7f9fc;
  color: #303133;
  font-size: 16px;
  user-select: none;
}

.slot-label {
  line-height: 1.1;
}

.slot-badge {
  color: #909399;
  font-size: 11px;
  font-weight: 500;
  line-height: 1.1;
}

/* 当前应盘点的货位：淡蓝提示 */
.shelf-slot.is-hint {
  border-color: #7ba7f0;
  background: #dbeafe;
  color: #2f5fd0;
  font-weight: 600;
  box-shadow: inset 0 0 0 1px #7ba7f0;
}

/* 货位已扫描确认：绿色 */
.shelf-slot.is-confirmed {
  border-color: #16a34a;
  background: #dcfce7;
  color: #16a34a;
  font-weight: 600;
  box-shadow: inset 0 0 0 1px #16a34a;
}

/* 明细已全部盘点的货格：置灰标记 */
.shelf-slot.is-checked {
  border-color: #e4e7ed;
  background: #f2f3f5;
  color: #a8abb2;
}

.shelf-slot.is-checked .slot-badge {
  color: #a8abb2;
}

.shelf-empty {
  padding: 24px 0;
  color: #909399;
  font-size: 14px;
  text-align: center;
}

.form-card {
  padding: 0 14px;
}

.form-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 60px;
}

.form-row + .form-row {
  border-top: 1px solid #f0f2f5;
}

.form-label {
  flex: 0 0 84px;
  color: #606266;
  font-size: 15px;
}

.form-row .el-input {
  flex: 1;
  min-width: 0;
}

.form-card :deep(.el-input__wrapper),
.confirm-card :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.form-card :deep(.el-input__inner),
.confirm-card :deep(.el-input__inner) {
  font-size: 16px;
}

.quantity-input {
  flex: 1;
  width: 100%;
}

.quantity-input :deep(.el-input) {
  width: 100%;
}

.info-card {
  padding: 0 14px;
}

.info-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid #f0f2f5;
}

.info-title {
  color: #1f2d3d;
  font-size: 16px;
  font-weight: 600;
}

.checked-badge {
  padding: 2px 10px;
  border-radius: 999px;
  background: #f0f2f5;
  color: #909399;
  font-size: 13px;
  font-weight: 600;
}

.info-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 56px;
  font-size: 15px;
}

.info-row + .info-row {
  border-top: 1px solid #f0f2f5;
}

.info-label {
  flex: 0 0 84px;
  color: #606266;
}

.info-value {
  flex: 1;
  color: #303133;
  word-break: break-all;
}

.info-value.info-stock {
  color: #d9534f;
  font-size: 20px;
  font-weight: 700;
}

/* 已盘点明细整体置灰，不可重复确认 */
.info-card.is-checked,
.confirm-card.is-checked {
  background: #fafbfc;
}

.info-card.is-checked .info-title,
.info-card.is-checked .info-label,
.info-card.is-checked .info-value,
.info-card.is-checked .info-value.info-stock,
.confirm-card.is-checked .form-label,
.confirm-card.is-checked .diff-value,
.confirm-card.is-checked :deep(.el-input__inner) {
  color: #a8abb2;
}

.confirm-card {
  padding: 0 14px 14px;
}

.diff-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 56px;
  border-top: 1px solid #f0f2f5;
}

.diff-value {
  font-size: 20px;
  font-weight: 700;
}

.diff-value.is-zero {
  color: #303133;
}

/* 盘盈：正数红色 */
.diff-value.is-positive {
  color: #f56c6c;
}

/* 盘亏：负数绿色 */
.diff-value.is-negative {
  color: #16a34a;
}

/* 盘点数为空：差异不显示数值 */
.diff-value.is-empty {
  color: #909399;
}

.quantity-tip {
  padding: 0 0 8px 94px;
  color: #e6a23c;
  font-size: 13px;
}

.confirm-actions {
  display: flex;
  gap: 12px;
  padding-top: 4px;
}

.confirm-actions .el-button {
  flex: 1;
  height: 52px;
  margin-left: 0;
  border-radius: 8px;
  font-size: 18px;
  letter-spacing: 2px;
}

.btn-cancel {
  border-color: #dcdfe6;
  background: #fff;
  color: #606266;
}

.btn-confirm {
  --el-button-bg-color: #4a70d8;
  --el-button-border-color: #4a70d8;
  --el-button-hover-bg-color: #3b5fc4;
  --el-button-hover-border-color: #3b5fc4;
  --el-button-active-bg-color: #3454b0;
  --el-button-active-border-color: #3454b0;
}

.btn-confirm.is-disabled,
.btn-confirm.is-disabled:hover {
  background: #a9b8e8;
  border-color: #a9b8e8;
  color: #fff;
}

.checked-tip {
  padding-top: 12px;
  color: #909399;
  font-size: 14px;
  text-align: center;
}

.footer-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  padding: 10px 12px;
  padding-bottom: calc(10px + constant(safe-area-inset-bottom));
  padding-bottom: calc(10px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -4px 16px rgba(31, 45, 61, 0.08);
}

.btn-return {
  display: block;
  width: 100%;
  height: 52px;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: #00b0f0;
  color: #fff;
  font-family: inherit;
  font-size: 18px;
  letter-spacing: 4px;
  cursor: pointer;
}

.btn-return:active {
  background: #009ad4;
}

.btn-return:disabled {
  background: #8fd6f0;
  cursor: default;
}

.pad-check :deep(.el-button) {
  border-radius: 8px;
}

.pad-check :deep(.el-input__wrapper) {
  border-radius: 8px;
}

@media (max-width: 480px) {
  .form-label,
  .info-label {
    flex-basis: 76px;
    font-size: 15px;
  }

  .quantity-tip {
    padding-left: 86px;
  }

  .check-table {
    font-size: 13px;
  }

  .check-table th,
  .check-table td {
    padding: 11px 4px;
  }
}
</style>
