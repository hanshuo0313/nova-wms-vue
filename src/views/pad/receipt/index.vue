<template>
  <div class="pad-receipt">
    <!-- 页面标题 + 浅蓝副标题条 -->
    <div class="receipt-head">
      <h1 class="receipt-title">入库</h1>
      <div class="receipt-subtitle">{{ currentOrder ? '上架' : '入库单' }}</div>
    </div>

    <!-- 入库单列表 -->
    <template v-if="!currentOrder">
      <section class="receipt-panel" v-loading="loading && !orders.length" element-loading-text="加载中...">
        <div class="table-scroll">
          <table class="receipt-table">
            <colgroup>
              <col style="width: 38%" />
              <col style="width: 18%" />
              <col style="width: 18%" />
              <col style="width: 26%" />
            </colgroup>
            <thead>
              <tr>
                <th>入库单号</th>
                <th>类型</th>
                <th>状态</th>
                <th>创建时间</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="order in orders" :key="order.id" class="order-row" @click="openOrder(order)">
                <td class="order-no">{{ order.orderNo }}</td>
                <td>{{ receiptTypeLabel(order.receiptType) }}</td>
                <td>
                  <span class="status-text" :class="statusClass(order)">{{ statusLabel(order) }}</span>
                </td>
                <td>{{ shortTime(order.createTime) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="!orders.length && !loading" class="list-empty">暂无待入库单</div>
        <div v-if="hasMore && !loading" class="list-more">
          <button type="button" class="btn-more" @click="loadMore">加载更多</button>
        </div>
      </section>

      <div class="fixed-bottom">
        <div class="fixed-bottom-inner">
          <button type="button" class="btn-return" @click="goHome">返 回</button>
        </div>
      </div>
    </template>

    <!-- 入库-上架 -->
    <template v-else>
      <!-- 进入单据后仅显示单号与上架进度 -->
      <div class="order-bar">
        <span class="order-bar-label">入库单号</span>
        <span class="order-bar-no">{{ currentOrder.orderNo }}</span>
        <span class="order-bar-progress">（<b>{{ operatedTotal }}</b><span class="qty-slash">/</span><b>{{ planTotal }}</b>）</span>
      </div>

      <section class="form-panel">
        <div class="form-row">
          <span class="form-label">物料编码</span>
          <el-input
            ref="itemInputRef"
            v-model="itemCode"
            class="form-control"
            placeholder="扫描或输入物料编码"
            clearable
            :disabled="submitting"
            @keyup.enter="queryItem"
            @clear="clearItem"
          />
        </div>

        <!-- 匹配到待上架物料后才展示物料信息与上架表单 -->
        <template v-if="task">
          <div class="form-row">
            <span class="form-label">物料名称</span>
            <span class="form-value">{{ task.itemName }}</span>
          </div>

          <div class="form-row">
            <span class="form-label">规格型号</span>
            <span class="form-value">{{ task.spec }}</span>
          </div>

          <div class="form-row">
            <span class="form-label">待上架数量</span>
            <span class="form-value qty-orange">
              <b>{{ task.operated }}</b><span class="qty-slash">/</span><b>{{ task.plan }}</b>
            </span>
          </div>

          <!-- 推荐货位：只展示 recommend 接口第一条，接口失败或无推荐时不显示 -->
          <div v-if="recommendCode" class="form-row">
            <span class="form-label">推荐货位</span>
            <span class="form-value recommend-text">{{ recommendCode }}</span>
          </div>

          <div class="form-row">
            <span class="form-label">货位条码</span>
            <el-input
              ref="stockInputRef"
              v-model="stockCodeScan"
              class="form-control"
              placeholder="扫描货位条码"
              clearable
              :disabled="submitting"
              @keyup.enter="handleStockScan"
              @clear="clearStockLocation"
            />
          </div>

          <!-- 扫码确认后以纯文本展示当前货位，不可编辑 -->
          <div v-if="currentStockCode" class="stock-current">
            <span class="stock-current-label">当前货位：</span>
            <span class="stock-current-code">{{ currentStockCode }}</span>
          </div>

          <div class="form-row">
            <span class="form-label">上架数量</span>
            <el-input-number
              v-model="quantity"
              class="form-control qty-control"
              :min="1"
              :max="remainQuantity"
              :precision="0"
              :disabled="submitting"
              controls-position="right"
            />
          </div>

          <div class="action-bar">
            <button type="button" class="btn-cancel" :disabled="submitting" @click="cancelPutaway">取消</button>
            <button type="button" class="btn-confirm" :disabled="confirmDisabled" @click="confirmPutaway">
              {{ submitting ? '提交中...' : '确认上架' }}
            </button>
          </div>
        </template>

        <!-- 无任务 / 物料已完成等提示，显示在信息区位置 -->
        <div v-if="!task && hintText" class="task-hint" :class="hintClass">{{ hintText }}</div>
      </section>

      <div class="fixed-bottom">
        <div class="fixed-bottom-inner">
          <button type="button" class="btn-return" @click="backToList">返 回</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup name="PadReceipt">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { listPadReceiptOrders, padWarehousing } from '@/api/wms/pad'
import { getReceiptOrder } from '@/api/wms/receiptOrder'
import { recommendLocation, validateLocation } from '@/api/wms/location'

const router = useRouter()

const orders = ref([])
const pageNum = ref(1)
const pageSize = 20
const total = ref(0)
const loading = ref(false)
const opening = ref(false)

const currentOrder = ref(null)
const itemCode = ref('')
/** 货位条码扫描输入值（仅用于扫码，不作为最终上架货位） */
const stockCodeScan = ref('')
/** 当前上架货位：扫码回车后写入，页面只读展示 */
const currentStockCode = ref('')
/** 推荐货位：仅取 recommend 接口返回的第一条 */
const recommendCode = ref('')
const quantity = ref(1)
const state = ref('idle')
const task = ref(null)
const submitting = ref(false)
/** 货位条码校验中，避免重复回车触发多次请求 */
const stockValidating = ref(false)
const itemInputRef = ref(null)
const stockInputRef = ref(null)
let recommendSeq = 0

const hasMore = computed(() => orders.value.length < total.value)
const planTotal = computed(() => (currentOrder.value?.details || []).reduce((sum, d) => sum + Number(d.quantity || 0), 0))
const operatedTotal = computed(() => (currentOrder.value?.details || []).reduce((sum, d) => sum + Number(d.operatedQuantity || 0), 0))
const remainQuantity = computed(() => {
  if (!task.value) return 1
  return Math.max(task.value.plan - task.value.operated, 1)
})
const allDone = computed(() => planTotal.value > 0 && operatedTotal.value >= planTotal.value)
const confirmDisabled = computed(() => !task.value || submitting.value || allDone.value)

const hintText = computed(() => {
  if (state.value === 'none') return '无上架任务'
  if (state.value === 'itemDone') return '所选物料已上架完成'
  if (state.value === 'allDone') return '已完成全部上架任务'
  if (state.value === 'notFound') return '未找到该物料的待上架明细'
  return ''
})
const hintClass = computed(() => (state.value === 'itemDone' || state.value === 'allDone' ? 'is-red' : 'is-gray'))

function receiptTypeLabel(type) {
  const map = { 1: '采购入库', 2: '领料返库', 3: '其他入库' }
  return map[type] || '-'
}

function statusLabel(order) {
  if (Number(order.orderStatus) === 1) return '已入库'
  if (Number(order.operatedQuantity || 0) > 0) return '入库中'
  return '未入库'
}

function statusClass(order) {
  if (Number(order.orderStatus) === 1) return 'status-done'
  if (Number(order.operatedQuantity || 0) > 0) return 'status-doing'
  return 'status-pending'
}

function shortTime(time) {
  if (!time) return '-'
  return String(time).slice(0, 10)
}

async function loadList(reset = false) {
  if (loading.value) return
  loading.value = true
  if (reset) {
    pageNum.value = 1
    orders.value = []
  }
  try {
    const res = await listPadReceiptOrders({ pageNum: pageNum.value, pageSize })
    const rows = res.rows || []
    orders.value = reset ? rows : orders.value.concat(rows)
    total.value = Number(res.total || 0)
    if (rows.length) pageNum.value += 1
  } catch (e) {
    if (reset) {
      orders.value = []
      total.value = 0
    }
  } finally {
    loading.value = false
  }
}

function loadMore() {
  if (!hasMore.value || loading.value) return
  loadList(false)
}

async function openOrder(order) {
  if (!order?.id || opening.value) return
  opening.value = true
  try {
    const res = await getReceiptOrder(order.id)
    const detail = res.data || order
    detail.details = detail.details || []
    currentOrder.value = detail
    resetForm()
    if (planTotal.value <= 0) {
      state.value = 'none'
    } else {
      state.value = allDone.value ? 'allDone' : 'idle'
    }
    await nextTick()
    itemInputRef.value?.focus?.()
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    opening.value = false
  }
}

function backToList() {
  currentOrder.value = null
  resetForm()
  state.value = 'idle'
  loadList(true)
}

function goHome() {
  router.push('/pad/home')
}

/** 清空当前物料任务、推荐货位与已扫描货位 */
function resetTask() {
  task.value = null
  recommendCode.value = ''
  stockCodeScan.value = ''
  currentStockCode.value = ''
  quantity.value = 1
  recommendSeq++
}

/** 清空除入库单号外的全部输入信息，回到初始状态 */
function resetForm() {
  itemCode.value = ''
  resetTask()
}

function findDetail(code) {
  if (!code) return null
  const target = String(code).trim().toLowerCase()
  return (currentOrder.value?.details || []).find(d => String(d.item?.itemCode || '').toLowerCase() === target) || null
}

/** 规格展示：长*宽*高/体积/重量（优先规格尺寸，无规格时回退型号） */
function formatSpec(sku) {
  if (!sku) return '-'
  const value = (v) => (v === null || v === undefined || v === '' ? '-' : v)
  const fields = [sku.length, sku.width, sku.height, sku.volume, sku.netWeight]
  if (fields.every((v) => v === null || v === undefined || v === '')) return '-'
  return `${value(sku.length)}*${value(sku.width)}*${value(sku.height)}/${value(sku.volume)}/${value(sku.netWeight)}`
}

function specText(detail) {
  const spec = formatSpec(detail?.itemSku)
  if (spec !== '-') return spec
  return detail?.item?.itemModel || '-'
}

/** 推荐货位：按单据仓库与物料体积查询空闲库位，失败静默（不显示推荐货位） */
async function fetchRecommendations(detail) {
  const seq = ++recommendSeq
  recommendCode.value = ''
  const volume = detail?.itemSku?.volume
  try {
    const res = await recommendLocation({
      warehouseId: currentOrder.value?.warehouseId,
      volume: volume === null || volume === undefined || volume === '' ? undefined : volume
    })
    if (seq !== recommendSeq) return
    const list = (res?.data || []).filter(item => item && item.stockCode)
    recommendCode.value = list[0]?.stockCode || ''
  } catch (e) {
    // 接口失败时保持不显示推荐货位，仍可手工扫描货位
  }
}

/** 扫描物料编码：匹配未上架明细后展示物料信息，并自动聚焦货位条码输入框 */
function queryItem() {
  if (allDone.value) {
    resetForm()
    state.value = 'allDone'
    return
  }
  const code = String(itemCode.value || '').trim()
  if (!code) {
    resetTask()
    state.value = allDone.value ? 'allDone' : 'idle'
    return
  }
  const detail = findDetail(code)
  if (!detail) {
    resetTask()
    state.value = 'notFound'
    return
  }
  const plan = Number(detail.quantity || 0)
  const operated = Number(detail.operatedQuantity || 0)
  const remain = Math.max(plan - operated, 0)
  if (remain <= 0) {
    resetTask()
    state.value = 'itemDone'
    return
  }
  task.value = {
    detailId: detail.id,
    skuId: detail.skuId,
    itemCode: detail.item?.itemCode || '',
    itemName: detail.item?.itemName || '-',
    spec: specText(detail),
    plan,
    operated
  }
  state.value = 'task'
  quantity.value = remain
  fetchRecommendations(detail)
  nextTick(() => stockInputRef.value?.focus?.())
}

function clearItem() {
  resetTask()
  state.value = allDone.value ? 'allDone' : 'idle'
  itemInputRef.value?.focus?.()
}

/** 货位条码校验失败：提示并清空货位输入与当前货位，不展示当前货位及后续上架信息 */
function rejectStockCode() {
  ElMessage.warning('货位不存在或不属于当前仓库')
  stockCodeScan.value = ''
  currentStockCode.value = ''
  nextTick(() => stockInputRef.value?.focus?.())
}

/**
 * 扫描货位条码回车：先调用 validate 接口校验货位是否属于当前单据仓库，
 * 校验通过后才写入并展示“当前货位”；不存在、不属于当前仓库或请求失败均不展示。
 */
async function handleStockScan() {
  if (!task.value || stockValidating.value) return
  const code = String(stockCodeScan.value || '').trim()
  if (!code) {
    ElMessage.warning('请扫描货位条码')
    return
  }
  const warehouseId = currentOrder.value?.warehouseId
  if (warehouseId === null || warehouseId === undefined || warehouseId === '') {
    rejectStockCode()
    return
  }
  stockValidating.value = true
  try {
    const res = await validateLocation({ warehouseId, stockCode: code })
    if (res?.data === true) {
      currentStockCode.value = code
      // 清空扫描框，当前货位以下方纯文本为准，避免与输入框内容重复
      stockCodeScan.value = ''
      nextTick(() => stockInputRef.value?.focus?.())
    } else {
      rejectStockCode()
    }
  } catch (e) {
    rejectStockCode()
  } finally {
    stockValidating.value = false
  }
}

/** 清空货位条码时同步清空当前货位 */
function clearStockLocation() {
  stockCodeScan.value = ''
  currentStockCode.value = ''
}

async function refreshOrder() {
  const res = await getReceiptOrder(currentOrder.value.id)
  const detail = res.data || currentOrder.value
  detail.details = detail.details || []
  currentOrder.value = detail
}

/** 取消：清空除入库单号外的所有信息，并聚焦物料编码输入框 */
function cancelPutaway() {
  if (submitting.value) return
  resetForm()
  state.value = allDone.value ? 'allDone' : 'idle'
  nextTick(() => itemInputRef.value?.focus?.())
}

async function confirmPutaway() {
  if (confirmDisabled.value || !task.value) return
  const qty = Number(quantity.value)
  if (!qty || qty <= 0) {
    ElMessage.warning('请输入上架数量')
    return
  }
  const remain = Math.max(task.value.plan - task.value.operated, 0)
  if (qty > remain) {
    ElMessage.warning('上架数量不能超过待上架数量')
    return
  }
  const stockCode = String(currentStockCode.value || '').trim()
  if (!stockCode) {
    ElMessage.warning('请扫描货位条码')
    return
  }
  submitting.value = true
  try {
    await padWarehousing({
      id: currentOrder.value.id,
      orderNo: currentOrder.value.orderNo,
      receiptType: currentOrder.value.receiptType,
      warehouseId: currentOrder.value.warehouseId,
      details: [{
        id: task.value.detailId,
        skuId: task.value.skuId,
        quantity: qty,
        warehouseId: currentOrder.value.warehouseId,
        stockCode
      }]
    })
    ElMessage.success('上架成功')
    await refreshOrder()
    // 清空输入信息，回到只显示单号进度的初始状态，继续扫下一件
    resetForm()
    state.value = allDone.value ? 'allDone' : 'idle'
    await nextTick()
    itemInputRef.value?.focus?.()
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    submitting.value = false
  }
}

/** 物料编码被改动后，已匹配的信息不再有效，及时清空避免误确认 */
watch(itemCode, (value) => {
  if (!task.value) return
  const matchedCode = String(task.value.itemCode || '').trim().toLowerCase()
  if (String(value || '').trim().toLowerCase() !== matchedCode) {
    resetTask()
    state.value = allDone.value ? 'allDone' : 'idle'
  }
})

onMounted(() => {
  loadList(true)
})
</script>

<style lang="scss" scoped>
.pad-receipt {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 2px 0 96px;
}

.receipt-title {
  margin: 0;
  padding: 2px 0 0;
  color: #1f2d3d;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 2px;
  text-align: center;
}

.receipt-subtitle {
  margin-top: 10px;
  padding: 10px 14px;
  border-radius: 8px;
  background: #eaf3ff;
  color: #2f5fd0;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
  line-height: 20px;
}

.receipt-panel {
  position: relative;
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.table-scroll {
  width: 100%;
  overflow-x: auto;
}

.receipt-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.receipt-table th,
.receipt-table td {
  padding: 12px 6px;
  text-align: center;
  font-size: 14px;
  color: #303133;
  vertical-align: middle;
  word-break: break-all;
}

.receipt-table th {
  background: #eef3fb;
  color: #1f2d3d;
  font-weight: 600;
  white-space: nowrap;
}

.receipt-table td {
  border-top: 1px solid #f0f2f5;
}

.receipt-table tbody tr {
  cursor: pointer;
  transition: background 0.15s ease;
}

.receipt-table tbody tr:active {
  background: #f5f9ff;
}

.receipt-table .order-no {
  color: #2f5fd0;
  font-size: 13px;
  font-weight: 600;
}

.status-text {
  font-weight: 600;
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

.list-empty {
  padding: 34px 16px;
  color: #909399;
  font-size: 15px;
  text-align: center;
}

.list-more {
  padding: 0 14px 14px;
}

.btn-more {
  width: 100%;
  height: 44px;
  border: 1px solid #dcdfe6;
  border-radius: 8px;
  background: #fff;
  color: #606266;
  font-family: inherit;
  font-size: 15px;
  cursor: pointer;
}

.btn-more:active {
  background: #f5f7fa;
}

/* ===== 上架单号栏 ===== */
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
  color: #e6a23c;
  font-size: 15px;
  font-weight: 700;
}

.order-bar-progress b {
  color: #e6a23c;
  font-size: 17px;
  font-weight: 700;
}

/* ===== 上架表单 ===== */
.form-panel {
  margin-top: 12px;
  padding: 0 14px 18px;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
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
  white-space: nowrap;
}

.form-value {
  flex: 1 1 auto;
  min-width: 0;
  color: #1f2d3d;
  font-size: 15px;
  line-height: 22px;
  word-break: break-all;
}

.recommend-text {
  color: #2f5fd0;
  font-weight: 600;
  letter-spacing: 0.5px;
}

.qty-orange {
  color: #e6a23c;
}

.qty-orange b {
  color: #e6a23c;
  font-size: 17px;
  font-weight: 700;
}

.qty-slash {
  margin: 0 2px;
  color: #c0c4cc;
  font-size: 15px;
  font-weight: 400;
}

.form-control {
  flex: 1 1 auto;
  min-width: 0;
}

.form-control :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.form-control :deep(.el-input__inner) {
  font-size: 16px;
}

/* 上架数量：带加减按钮的数字输入 */
.form-control.qty-control {
  flex: 1 1 auto;
  width: 100%;
  min-width: 0;
}

.qty-control :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.qty-control :deep(.el-input__inner) {
  font-size: 17px;
  font-weight: 600;
}

/* 当前货位：扫描后以纯文本展示，不可直接编辑 */
.stock-current {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px;
  padding: 0 0 14px 94px;
  font-size: 16px;
  line-height: 24px;
  word-break: break-all;
}

/* 当前货位与下一行（上架数量）之间补充分隔线 */
.stock-current + .form-row {
  border-top: 1px solid #f0f2f5;
}

.stock-current-label {
  color: #606266;
}

.stock-current-code {
  color: #2f5fd0;
  font-weight: 700;
  letter-spacing: 0.5px;
}

.task-hint {
  margin-top: 14px;
  padding: 12px;
  border-radius: 8px;
  text-align: center;
  font-size: 15px;
}

.task-hint.is-gray {
  background: #f5f7fa;
  color: #909399;
}

.task-hint.is-red {
  background: #fef0f0;
  color: #f56c6c;
  font-weight: 600;
}

/* ===== 取消 / 确认上架 按钮区 ===== */
.action-bar {
  display: flex;
  gap: 12px;
  margin-top: 18px;
}

.btn-cancel,
.btn-confirm {
  flex: 1 1 0;
  min-width: 0;
  height: 52px;
  border-radius: 8px;
  font-family: inherit;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 2px;
  cursor: pointer;
}

.btn-cancel {
  border: 1px solid #dcdfe6;
  background: #fff;
  color: #606266;
}

.btn-cancel:active {
  background: #f5f7fa;
}

.btn-cancel:disabled {
  color: #c0c4cc;
  cursor: not-allowed;
}

.btn-confirm {
  border: none;
  background: #409eff;
  color: #fff;
}

.btn-confirm:active {
  background: #337ecc;
}

.btn-confirm:disabled {
  background: #c0c4cc;
  cursor: not-allowed;
}

/* ===== 底部固定返回按钮 ===== */
.fixed-bottom {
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

.fixed-bottom-inner {
  width: 100%;
  margin: 0 auto;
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
  font-weight: 600;
  letter-spacing: 4px;
  cursor: pointer;
}

.btn-return:active {
  background: #009ad4;
}

@media (max-width: 480px) {
  .receipt-title {
    font-size: 20px;
  }

  .form-label {
    flex-basis: 76px;
    font-size: 14px;
  }

  .stock-current {
    padding-left: 86px;
    font-size: 15px;
  }

  .receipt-table th,
  .receipt-table td {
    padding: 12px 4px;
    font-size: 13px;
  }

  .receipt-table .order-no {
    font-size: 12px;
  }
}
</style>
