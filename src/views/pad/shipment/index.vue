<template>
  <div class="pad-page pad-shipment" v-loading="listLoading || detailLoading">
    <h2 class="page-title">出库</h2>
    <div class="page-step">{{ stepTitle }}</div>

    <!-- 待出库单列表 -->
    <template v-if="view === 'list'">
      <div class="table-card">
        <table class="order-table">
          <thead>
            <tr>
              <th style="width: 38%">出库单号</th>
              <th style="width: 20%">类型</th>
              <th style="width: 20%">状态</th>
              <th style="width: 22%">创建时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id" @click="openOrder(order)">
              <td class="order-no">{{ order.orderNo }}</td>
              <td>{{ shipmentTypeLabel(order) }}</td>
              <td :class="statusClass(order)">{{ statusLabel(order) }}</td>
              <td class="order-time">{{ shortTime(order.createTime) }}</td>
            </tr>
            <tr v-if="!orders.length && !listLoading">
              <td colspan="4" class="empty-cell">暂无待出库单</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="hasMore" class="load-more">
        <el-button text :loading="listLoading" @click="loadMore">加载更多</el-button>
      </div>
    </template>

    <!-- 出库拣选 -->
    <template v-else-if="currentOrder">
      <div class="order-bar">
        <span class="order-bar-label">出库单号：</span>
        <span class="order-bar-no">{{ currentOrder.orderNo }}</span>
        <span class="order-bar-progress">（{{ pickedTotal }}/{{ planTotal }}）</span>
      </div>

      <div class="info-card">
        <div class="info-row">
          <span class="info-label">货位编码</span>
          <el-input
            ref="stockCodeInputRef"
            v-model="stockCodeInput"
            class="line-input"
            placeholder="扫描或输入货位编码"
            clearable
            @input="handleStockCodeInput"
            @keyup.enter="handleStockCodeScan"
            @clear="clearStockCodeFilter"
          />
        </div>
      </div>

      <div class="section-head">
        <span>待拣选明细</span>
        <span class="section-count">共 {{ visibleDetails.length }} 条</span>
      </div>

      <div v-if="visibleDetails.length" class="material-list">
        <div v-for="detail in visibleDetails" :key="detail.id" class="material-card">
          <div class="mat-top">
            <span class="mat-code"><span class="mat-label">物料编码：</span>{{ detail.item?.itemCode || '-' }}</span>
            <span class="mat-qty">出库数量 <strong>{{ num(detail.operatedQuantity) }}/{{ num(detail.quantity) }}</strong></span>
          </div>
          <div class="mat-name"><span class="mat-label">物料名称：</span>{{ detail.item?.itemName || '未命名物料' }}</div>
          <div class="mat-bottom">
            <span class="loc-chip">货位：{{ detail.stockCode || '-' }}</span>
          </div>
        </div>
      </div>
      <div v-else class="empty-tip">
        {{ !details.length ? '该出库单暂无明细' : stockCodeFilter ? '该货位下暂无待拣明细' : '全部明细已拣选完成' }}
      </div>

      <div class="info-card">
        <div class="info-row">
          <span class="info-label">物料编码</span>
          <el-input
            ref="itemInputRef"
            v-model="itemCodeInput"
            class="line-input"
            placeholder="扫描或输入物料编码"
            clearable
            @keyup.enter="handleItemScan"
            @clear="clearTask"
          />
        </div>
      </div>

      <div v-if="task" class="task-card">
        <div class="task-row">
          <span class="task-label">商品规格：</span>
          <span class="task-value">{{ task.spec }}</span>
        </div>
        <div class="task-row">
          <span class="task-label">待拣数量：</span>
          <span class="task-remain">{{ task.remain }}</span>
        </div>
        <div class="task-row">
          <span class="task-label">拣选数量：</span>
          <el-input-number
            v-model="pickQuantity"
            class="task-input"
            :min="1"
            :max="task.remain"
            :step="1"
            :precision="0"
            :controls="true"
            placeholder="请输入拣选数量"
          />
        </div>
        <div class="task-actions">
          <el-button
            type="danger"
            class="btn-red"
            :loading="shortageLoading"
            :disabled="submitting"
            @click="handleShortage"
          >
            缺 货
          </el-button>
          <el-button
            type="primary"
            class="btn-blue"
            :loading="submitting"
            :disabled="shortageLoading"
            @click="handlePick"
          >
            确认拣选
          </el-button>
        </div>
      </div>
      <div v-else-if="scannedNotFound" class="empty-tip">未找到该物料的待拣选明细</div>
    </template>

    <footer class="pad-footer">
      <button type="button" class="return-btn" @click="handleReturn">返 回</button>
    </footer>
  </div>
</template>

<script setup name="PadShipment">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getShipmentOrder } from '@/api/wms/shipmentOrder'
import { listPadShipmentOrders, padShipment, padShipmentShortage } from '@/api/wms/pad'

const router = useRouter()

const SHIPMENT_TYPE_MAP = {
  1: '领料出库',
  2: '紧急领料出库',
  3: '退货出库',
  4: '其他出库'
}

const view = ref('list')
const query = reactive({ pageNum: 1, pageSize: 20 })
const orders = ref([])
const total = ref(0)
const listLoading = ref(false)
const detailLoading = ref(false)
const submitting = ref(false)
const shortageLoading = ref(false)
const currentOrder = ref(null)

const stockCodeInputRef = ref(null)
const itemInputRef = ref(null)
const stockCodeInput = ref('')
const stockCodeFilter = ref('')
const itemCodeInput = ref('')
const task = ref(null)
const pickQuantity = ref(null)
const scannedNotFound = ref(false)

// 本次会话内打开过的单据已拣选进度，用于列表状态展示
const progressCache = reactive({})

const details = computed(() => currentOrder.value?.details || [])
const planTotal = computed(() => details.value.reduce((sum, it) => sum + num(it.quantity), 0))
const pickedTotal = computed(() => details.value.reduce((sum, it) => sum + num(it.operatedQuantity), 0))
const unfinishedDetails = computed(() => details.value.filter(it => remainQuantity(it) > 0))
const visibleDetails = computed(() => {
  if (!stockCodeFilter.value) {
    return unfinishedDetails.value
  }
  return unfinishedDetails.value.filter(it => splitStockCodes(it.stockCode).includes(stockCodeFilter.value))
})
const hasMore = computed(() => orders.value.length < total.value)
const stepTitle = computed(() => (view.value === 'list' ? '出库单' : '拣选'))

function num(value) {
  return Number(value || 0)
}

function remainQuantity(detail) {
  return Math.max(num(detail?.quantity) - num(detail?.operatedQuantity), 0)
}

function splitStockCodes(value) {
  return String(value || '')
    .split(',')
    .map(it => it.trim())
    .filter(Boolean)
}

/** 规格展示：长*宽*高/体积/重量，缺失用 - 占位，整体为空返回 - */
function formatSpec(sku) {
  if (!sku) return '-'
  const value = v => (v === null || v === undefined || v === '' ? '-' : v)
  const fields = [sku.length, sku.width, sku.height, sku.volume, sku.netWeight]
  if (fields.every(v => v === null || v === undefined || v === '')) return '-'
  return `${value(sku.length)}*${value(sku.width)}*${value(sku.height)}/${value(sku.volume)}/${value(sku.netWeight)}`
}

function shortTime(value) {
  return value ? String(value).slice(0, 10) : '-'
}

function shipmentTypeLabel(order) {
  const type = order.shipmentType ?? order.optType
  return SHIPMENT_TYPE_MAP[type] || '-'
}

function orderStatusKey(order) {
  if (Number(order.orderStatus) === 1) {
    return 'done'
  }
  const cache = progressCache[order.id]
  const operated = num(cache ? cache.operated : order.operatedQuantity)
  return operated > 0 ? 'doing' : 'pending'
}

function statusLabel(order) {
  const labels = { pending: '未出库', doing: '出库中', done: '已出库' }
  return labels[orderStatusKey(order)]
}

function statusClass(order) {
  return `status-${orderStatusKey(order)}`
}

function scrollTop() {
  document.querySelector('.pad-main')?.scrollTo({ top: 0, behavior: 'smooth' })
}

function normalizeOrder(data) {
  const detailList = (data?.details || []).map(it => ({
    ...it,
    quantity: num(it.quantity),
    operatedQuantity: num(it.operatedQuantity),
    stockCode: it.stockCode || ''
  }))
  return { ...(data || {}), details: detailList }
}

function updateProgress(order) {
  if (!order?.id) return
  progressCache[order.id] = {
    operated: (order.details || []).reduce((sum, it) => sum + num(it.operatedQuantity), 0)
  }
}

function isAllPicked(order) {
  const list = order?.details || []
  return list.length > 0 && list.every(it => num(it.operatedQuantity) >= num(it.quantity))
}

async function loadList(reset = false) {
  if (listLoading.value) return
  if (reset) {
    query.pageNum = 1
    orders.value = []
  }
  listLoading.value = true
  try {
    const res = await listPadShipmentOrders({ pageNum: query.pageNum, pageSize: query.pageSize })
    const rows = res.rows || []
    orders.value = reset ? rows : orders.value.concat(rows)
    total.value = Number(res.total || 0)
    if (rows.length) {
      query.pageNum += 1
    }
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理（403 静默）
    if (reset) {
      orders.value = []
      total.value = 0
    }
  } finally {
    listLoading.value = false
  }
}

function loadMore() {
  if (listLoading.value || !hasMore.value) return
  loadList(false)
}

async function openOrder(order) {
  if (detailLoading.value) return
  detailLoading.value = true
  try {
    const res = await getShipmentOrder(order.id)
    const data = normalizeOrder(res.data)
    currentOrder.value = data
    updateProgress(data)
    clearScan()
    view.value = 'pick'
    scrollTop()
    await nextTick()
    stockCodeInputRef.value?.focus?.()
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理（403 静默）
  } finally {
    detailLoading.value = false
  }
}

async function refreshOrder() {
  const res = await getShipmentOrder(currentOrder.value.id)
  const data = normalizeOrder(res.data)
  currentOrder.value = data
  updateProgress(data)
  return data
}

function clearStockCodeFilter() {
  stockCodeFilter.value = ''
  stockCodeInput.value = ''
}

function handleStockCodeInput() {
  stockCodeFilter.value = ''
}

function clearScan() {
  clearStockCodeFilter()
  itemCodeInput.value = ''
  task.value = null
  pickQuantity.value = null
  scannedNotFound.value = false
}

function clearTask() {
  itemCodeInput.value = ''
  task.value = null
  pickQuantity.value = null
  scannedNotFound.value = false
}

function handleStockCodeScan() {
  const code = stockCodeInput.value.trim()
  if (!code) {
    stockCodeFilter.value = ''
    return
  }
  const matched = unfinishedDetails.value.filter(it => splitStockCodes(it.stockCode).includes(code))
  if (!matched.length) {
    stockCodeFilter.value = ''
    ElMessage.warning('该货位下暂无待拣明细')
    return
  }
  clearTask()
  stockCodeFilter.value = code
  itemInputRef.value?.focus?.()
}

function handleItemScan() {
  scannedNotFound.value = false
  const code = itemCodeInput.value.trim()
  if (!code) {
    task.value = null
    return
  }
  const candidates = unfinishedDetails.value.filter(it => {
    const codeMatched = String(it.item?.itemCode || '').toLowerCase() === code.toLowerCase()
    if (!codeMatched) return false
    if (stockCodeFilter.value) {
      return splitStockCodes(it.stockCode).includes(stockCodeFilter.value)
    }
    return true
  })
  if (!candidates.length) {
    task.value = null
    scannedNotFound.value = true
    itemCodeInput.value = ''
    ElMessage.warning('未找到该物料的待拣选明细')
    return
  }
  const detail = candidates[0]
  const remain = remainQuantity(detail)
  const sameDetail = task.value?.detailId === detail.id
  const currentQty = Number(pickQuantity.value)
  // 首次扫描数量置 1；同一物料再次扫描自动 +1，且不超过待拣数量
  const nextQty = sameDetail && Number.isFinite(currentQty) && currentQty > 0
    ? Math.min(currentQty + 1, remain)
    : 1
  task.value = {
    detailId: detail.id,
    skuId: detail.skuId,
    itemCode: detail.item?.itemCode || '-',
    itemName: detail.item?.itemName || '-',
    spec: formatSpec(detail.itemSku),
    stockCode: String(detail.stockCode || '').trim(),
    warehouseId: detail.warehouseId || currentOrder.value?.warehouseId,
    remain
  }
  pickQuantity.value = nextQty
  // 清空物料编码输入，便于下一次扫码直接累加
  itemCodeInput.value = ''
  nextTick(() => itemInputRef.value?.focus?.())
}

async function handlePick() {
  if (!task.value || submitting.value) return
  const qty = Number(pickQuantity.value)
  if (!Number.isFinite(qty) || qty <= 0) {
    ElMessage.warning('请输入拣选数量')
    return
  }
  if (qty > task.value.remain) {
    ElMessage.warning('拣选数量不能大于待拣数量')
    return
  }
  if (!task.value.stockCode) {
    ElMessage.warning('该明细缺少货位编码，无法拣选')
    return
  }

  submitting.value = true
  try {
    await padShipment({
      id: currentOrder.value.id,
      orderNo: currentOrder.value.orderNo,
      shipmentType: currentOrder.value.shipmentType,
      warehouseId: currentOrder.value.warehouseId,
      details: [{
        id: task.value.detailId,
        skuId: task.value.skuId,
        quantity: qty,
        warehouseId: task.value.warehouseId,
        stockCode: task.value.stockCode
      }]
    })
    const updated = await refreshOrder()
    clearTask()
    if (isAllPicked(updated)) {
      ElMessage.success('出库完成')
      await backToList()
    } else {
      ElMessage.success('拣选成功')
      itemInputRef.value?.focus?.()
    }
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理（403 静默）
  } finally {
    submitting.value = false
  }
}

async function handleShortage() {
  if (!task.value || shortageLoading.value) return
  shortageLoading.value = true
  try {
    await padShipmentShortage({
      orderId: currentOrder.value.id,
      detailId: task.value.detailId
    })
    const updated = await refreshOrder()
    clearTask()
    if (isAllPicked(updated)) {
      ElMessage.success('出库完成')
      await backToList()
    } else {
      ElMessage.success('已标记缺货')
    }
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理（403 静默）
  } finally {
    shortageLoading.value = false
  }
}

async function backToList() {
  view.value = 'list'
  currentOrder.value = null
  clearScan()
  scrollTop()
  await loadList(true)
}

function handleReturn() {
  if (view.value !== 'list') {
    backToList()
    return
  }
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/pad/home')
  }
}

onMounted(() => {
  loadList(true)
})
</script>

<style lang="scss" scoped>
.pad-page.pad-shipment {
  padding-bottom: calc(92px + env(safe-area-inset-bottom));
}

.page-title {
  margin: 0;
  padding: 2px 0 0;
  color: #1f2d3d;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 2px;
  text-align: center;
}

.page-step {
  margin-top: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  background: #eaf3ff;
  color: #2f5fd0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
}

.table-card {
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.order-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.order-table th {
  padding: 12px 6px;
  background: #eef3fb;
  color: #1f2d3d;
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}

.order-table td {
  padding: 14px 6px;
  border-top: 1px solid #f0f2f5;
  color: #303133;
  font-size: 14px;
  text-align: center;
  word-break: break-all;
}

.order-table tbody tr {
  cursor: pointer;
}

.order-table tbody tr:active {
  background: #f5f9ff;
}

.order-table .order-no {
  color: #2f5fd0;
  font-weight: 600;
}

.order-table .order-time {
  color: #606266;
  font-size: 13px;
}

.order-table .empty-cell {
  padding: 30px 0;
  color: #909399;
  font-size: 15px;
}

.status-pending {
  color: #2f5fd0;
}

.status-doing {
  color: #e6a23c;
}

.status-done {
  color: #909399;
}

.load-more {
  padding: 10px 0 0;
  text-align: center;
}

.order-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px;
  margin-top: 12px;
  padding: 14px;
  border: 1px solid #e3edff;
  border-radius: 12px;
  background: #eef3fb;
}

.order-bar-label {
  color: #1f2d3d;
  font-size: 15px;
  font-weight: 600;
}

.order-bar-no {
  color: #1f2d3d;
  font-size: 16px;
  font-weight: 700;
  word-break: break-all;
}

.order-bar-progress {
  color: #d9534f;
  font-size: 15px;
  font-weight: 700;
}

.info-card {
  margin-top: 12px;
  padding: 0 14px;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.info-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 60px;
}

.info-row + .info-row {
  border-top: 1px solid #f0f2f5;
}

.info-label {
  flex: 0 0 84px;
  color: #606266;
  font-size: 15px;
}

.line-input {
  flex: 1;
  min-width: 0;
}

.section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 16px 4px 8px;
  color: #1f2d3d;
  font-size: 15px;
  font-weight: 600;
}

.section-count {
  color: #909399;
  font-size: 13px;
  font-weight: 400;
}

.material-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.material-card {
  padding: 14px;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.mat-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.mat-label {
  color: #606266;
  font-size: 14px;
  font-weight: 400;
}

.mat-code {
  min-width: 0;
  color: #1f2d3d;
  font-size: 15px;
  font-weight: 600;
  word-break: break-all;
}

.mat-qty {
  flex: 0 0 auto;
  color: #909399;
  font-size: 13px;
}

.mat-qty strong {
  margin-left: 4px;
  color: #e6a23c;
  font-size: 18px;
}

.mat-name {
  margin-top: 4px;
  color: #606266;
  font-size: 14px;
  word-break: break-all;
}

.mat-bottom {
  margin-top: 10px;
}

.loc-chip {
  display: inline-flex;
  align-items: center;
  padding: 2px 10px;
  border-radius: 999px;
  background: #ecf5ff;
  color: #2f5fd0;
  font-size: 13px;
  line-height: 20px;
}

.empty-tip {
  padding: 26px 12px;
  border-radius: 12px;
  background: #fff;
  color: #909399;
  font-size: 15px;
  text-align: center;
}

.task-card {
  margin-top: 12px;
  padding: 14px;
  border: 1px solid #e3edff;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.task-row {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  color: #303133;
  font-size: 15px;
}

.task-row + .task-row {
  border-top: 1px solid #f0f2f5;
}

.task-label {
  flex: 0 0 84px;
  color: #606266;
}

.task-value {
  flex: 1;
  word-break: break-all;
}

.task-remain {
  color: #d9534f;
  font-size: 20px;
  font-weight: 700;
}

.task-input {
  flex: 1;
  min-width: 0;
}

.task-actions {
  display: flex;
  gap: 12px;
  margin-top: 14px;
}

.task-actions .el-button {
  flex: 1;
  height: 52px;
  margin: 0;
  border-radius: 8px;
  font-size: 18px;
  letter-spacing: 2px;
}

.task-actions .btn-red {
  --el-button-bg-color: #d9534f;
  --el-button-border-color: #d9534f;
  --el-button-hover-bg-color: #c9302c;
  --el-button-hover-border-color: #c9302c;
  --el-button-active-bg-color: #b52b27;
  --el-button-active-border-color: #b52b27;
}

.task-actions .btn-blue {
  --el-button-bg-color: #4a70d8;
  --el-button-border-color: #4a70d8;
  --el-button-hover-bg-color: #3b5fc4;
  --el-button-hover-border-color: #3b5fc4;
  --el-button-active-bg-color: #3454b0;
  --el-button-active-border-color: #3454b0;
}

.pad-footer {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 40;
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -4px 16px rgba(31, 45, 61, 0.08);
}

.return-btn {
  display: block;
  width: 100%;
  max-width: 1080px;
  height: 52px;
  margin: 0 auto;
  border: none;
  border-radius: 8px;
  background: #00b0f0;
  color: #fff;
  font-family: inherit;
  font-size: 18px;
  letter-spacing: 4px;
}

.return-btn:active {
  background: #009ad4;
}

.pad-page.pad-shipment :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.pad-page.pad-shipment :deep(.el-input__inner) {
  font-size: 16px;
}

.pad-page.pad-shipment :deep(.el-button) {
  border-radius: 8px;
}
</style>
