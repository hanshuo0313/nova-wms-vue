<template>
  <div class="pad-qc">
    <!-- 页面标题 + 浅蓝副标题条 -->
    <div class="qc-head">
      <h1 class="qc-title">质检</h1>
      <div class="qc-subtitle">{{ currentOrder ? '录入合格与不合格数量' : '选择待质检入库单' }}</div>
    </div>

    <!-- 待质检入库单列表 -->
    <template v-if="!currentOrder">
      <section class="qc-panel" v-loading="loading" element-loading-text="加载中...">
        <div class="panel-head">
          <span class="panel-title">待质检任务</span>
          <span class="panel-count">共 {{ orders.length }} 单</span>
        </div>

        <div v-if="orders.length" class="order-list">
          <div
            v-for="order in orders"
            :key="order.receiptId"
            class="order-card"
            @click="openOrder(order)"
          >
            <div class="order-card-top">
              <span class="order-no">{{ order.receiptNo || '-' }}</span>
              <el-icon class="order-arrow" :size="18"><ArrowRight /></el-icon>
            </div>
            <div class="order-meta">
              <span>待质检明细：{{ (order.details || []).length }} 条</span>
              <span v-if="order.logisticsNo">物流单号：{{ order.logisticsNo }}</span>
            </div>
          </div>
        </div>

        <div v-else-if="!loading" class="order-empty">暂无待质检任务</div>
      </section>

      <div class="fixed-bottom">
        <div class="fixed-bottom-inner">
          <button type="button" class="btn-return" @click="goHome">返 回</button>
        </div>
      </div>
    </template>

    <!-- 质检录入 -->
    <template v-else>
      <div class="order-bar">
        <span class="order-bar-label">入库单号</span>
        <span class="order-bar-no">{{ currentOrder.receiptNo || '-' }}</span>
        <span class="order-bar-progress">（已录入 <b>{{ completedCount }}</b><span class="qty-slash">/</span><b>{{ rows.length }}</b>）</span>
        <span v-if="currentOrder.logisticsNo" class="order-bar-logistics">物流单号：{{ currentOrder.logisticsNo }}</span>
      </div>

      <section class="form-panel">
        <div class="form-row">
          <span class="form-label">物料编码</span>
          <el-input
            ref="codeInputRef"
            v-model="codeInput"
            class="form-control"
            placeholder="扫描或输入物料编码"
            clearable
            :disabled="submitting"
            @keyup.enter="scanCode"
            @clear="clearScan"
          />
        </div>

        <div v-if="scanTip" class="scan-tip">{{ scanTip }}</div>

        <div v-if="rows.length" class="detail-list">
          <div
            v-for="(row, index) in rows"
            :key="row.detailId"
            :ref="el => setCardRef(el, row.detailId)"
            class="detail-card"
            :class="{ 'is-active': activeIndex === index }"
          >
            <div class="detail-head">
              <span class="detail-code">{{ row.itemCode || row.skuCode || '-' }}</span>
              <span class="detail-name">{{ row.itemName || '-' }}</span>
            </div>

            <div class="detail-meta">
              <span class="detail-model">型号：{{ row.itemModel || '-' }}</span>
              <span class="detail-spec">规格：{{ formatSpec(row) }}</span>
              <span class="detail-received">收货数量：<b>{{ row.receivedQuantity }}</b></span>
            </div>

            <div class="detail-inputs">
              <div class="qty-field">
                <span class="qty-label">合格数量</span>
                <el-input-number
                  :ref="el => setQualifiedRef(el, row.detailId)"
                  v-model="row.qualifiedQuantity"
                  class="qty-input"
                  :min="0"
                  :max="row.receivedQuantity"
                  :precision="0"
                  :disabled="submitting"
                  controls-position="right"
                  @change="handleQualifiedChange(row)"
                />
              </div>

              <div class="qty-field">
                <span class="qty-label">不合格数量</span>
                <el-input-number
                  v-model="row.unqualifiedQuantity"
                  class="qty-input"
                  :min="0"
                  :max="row.receivedQuantity"
                  :precision="0"
                  :disabled="submitting"
                  controls-position="right"
                  @change="handleUnqualifiedChange(row)"
                />
              </div>
            </div>

            <div v-if="hasDefect(row)" class="reason-field">
              <span class="qty-label">不合格原因</span>
              <el-input
                v-model="row.defectReason"
                class="reason-input"
                placeholder="请输入不合格原因"
                maxlength="200"
                :disabled="submitting"
              />
            </div>

            <div class="detail-status">
              <span class="detail-state" :class="'is-' + rowStatus(row).type">{{ rowStatus(row).text }}</span>
            </div>
          </div>
        </div>

        <div v-else class="detail-empty">该入库单暂无质检明细</div>

        <button
          type="button"
          class="btn-submit"
          :disabled="submitting || !rows.length"
          @click="submitQc"
        >
          {{ submitting ? '提交中...' : '提交质检' }}
        </button>
      </section>

      <div class="fixed-bottom">
        <div class="fixed-bottom-inner">
          <button type="button" class="btn-return" @click="backToList">返 回</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup name="PadQc">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowRight } from '@element-plus/icons-vue'
import { listPadQcOrders, submitPadQc } from '@/api/wms/pad'
import { formatSpec } from '@/utils/spec'

const router = useRouter()

const orders = ref([])
const loading = ref(false)
const submitting = ref(false)
const currentOrder = ref(null)
const rows = ref([])
const codeInput = ref('')
const scanTip = ref('')
const activeIndex = ref(-1)
const showErrors = ref(false)
const codeInputRef = ref(null)

/** 明细的合格数量输入框，按 detailId 记录，便于扫码匹配后聚焦 */
const qualifiedRefs = new Map()
/** 明细卡片，按 detailId 记录，便于扫码匹配后滚动到可视区域 */
const cardRefs = new Map()

const completedCount = computed(() => rows.value.filter(row => isRowComplete(row)).length)

function setQualifiedRef(el, detailId) {
  if (el) qualifiedRefs.set(detailId, el)
  else qualifiedRefs.delete(detailId)
}

function setCardRef(el, detailId) {
  if (el) cardRefs.set(detailId, el)
  else cardRefs.delete(detailId)
}

function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function isQtyFilled(value) {
  return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
}

/** 不合格数量大于 0 时必须填写原因 */
function hasDefect(row) {
  return Number(row.unqualifiedQuantity || 0) > 0
}

/** 该明细是否已完整录入：数量齐全、合格+不合格=收货数量、不合格有原因 */
function isRowComplete(row) {
  if (!isQtyFilled(row.qualifiedQuantity) || !isQtyFilled(row.unqualifiedQuantity)) return false
  const total = Number(row.qualifiedQuantity) + Number(row.unqualifiedQuantity)
  if (Math.abs(total - row.receivedQuantity) > 1e-6) return false
  if (Number(row.unqualifiedQuantity) > 0 && !String(row.defectReason || '').trim()) return false
  return true
}

function rowError(row) {
  if (!isQtyFilled(row.qualifiedQuantity) || !isQtyFilled(row.unqualifiedQuantity)) {
    return '请填写合格数量与不合格数量'
  }
  const total = Number(row.qualifiedQuantity) + Number(row.unqualifiedQuantity)
  if (Math.abs(total - row.receivedQuantity) > 1e-6) {
    return '合格 + 不合格须等于收货数量'
  }
  if (Number(row.unqualifiedQuantity) > 0 && !String(row.defectReason || '').trim()) {
    return '不合格原因不能为空'
  }
  return ''
}

/** 明细状态：未录入不提示错误，已录入但仍不完整时实时提示 */
function rowStatus(row) {
  if (isRowComplete(row)) return { type: 'ok', text: '已录入' }
  const hasAny = isQtyFilled(row.qualifiedQuantity) || isQtyFilled(row.unqualifiedQuantity)
  if (!showErrors.value && !hasAny) return { type: 'idle', text: '待录入' }
  return { type: 'error', text: rowError(row) || '待录入' }
}

function buildRow(detail) {
  const receivedQuantity = Number(detail.receivedQuantity || 0)
  let qualifiedQuantity = toNumberOrNull(detail.qualifiedQuantity)
  let unqualifiedQuantity = toNumberOrNull(detail.unqualifiedQuantity)
  // 后端默认返回 0/0 时按“尚未录入”处理，避免误认为已质检
  if ((qualifiedQuantity === null || qualifiedQuantity === 0) && (unqualifiedQuantity === null || unqualifiedQuantity === 0)) {
    qualifiedQuantity = null
    unqualifiedQuantity = null
  }
  return {
    detailId: detail.detailId,
    skuCode: detail.skuCode || '',
    itemCode: detail.itemCode || '',
    itemName: detail.itemName || '-',
    itemModel: detail.itemModel || '',
    spec: detail.spec || '-',
    length: detail.length ?? null,
    width: detail.width ?? null,
    height: detail.height ?? null,
    volume: detail.volume ?? null,
    netWeight: detail.netWeight ?? null,
    receivedQuantity,
    qualifiedQuantity,
    unqualifiedQuantity,
    defectReason: detail.defectReason || '',
    /** 用户手工改过不合格数量后，合格的改动不再自动覆盖不合格数量 */
    unqualifiedTouched: false
  }
}

async function loadOrders() {
  if (loading.value) return
  loading.value = true
  try {
    const res = await listPadQcOrders()
    orders.value = Array.isArray(res.data) ? res.data : []
  } catch (e) {
    // 错误提示由请求拦截器统一处理，保留当前列表
  } finally {
    loading.value = false
  }
}

function openOrder(order) {
  if (!order || submitting.value) return
  currentOrder.value = order
  rows.value = (Array.isArray(order.details) ? order.details : []).map(buildRow)
  resetScan()
  showErrors.value = false
  nextTick(() => codeInputRef.value?.focus?.())
}

function backToList() {
  if (submitting.value) return
  currentOrder.value = null
  rows.value = []
  resetScan()
  showErrors.value = false
  loadOrders()
}

function goHome() {
  router.push('/pad/home')
}

function resetScan() {
  codeInput.value = ''
  scanTip.value = ''
  activeIndex.value = -1
}

/** 扫描/输入物料编码回车：匹配 skuCode 或 itemCode，命中后高亮并聚焦合格数量 */
function scanCode() {
  if (submitting.value) return
  const code = String(codeInput.value || '').trim()
  if (!code) {
    activeIndex.value = -1
    scanTip.value = ''
    return
  }
  const target = code.toLowerCase()
  const index = rows.value.findIndex(row =>
    String(row.skuCode || '').toLowerCase() === target ||
    String(row.itemCode || '').toLowerCase() === target
  )
  if (index < 0) {
    activeIndex.value = -1
    scanTip.value = '未找到该物料的质检明细，请核对物料编码'
    ElMessage.warning('未找到该物料的质检明细')
    return
  }
  activeIndex.value = index
  const row = rows.value[index]
  scanTip.value = `已定位物料：${row.itemCode || row.skuCode}`
  scrollToRow(row)
  focusQualified(row)
}

function clearScan() {
  activeIndex.value = -1
  scanTip.value = ''
}

function scrollToRow(row) {
  const card = cardRefs.get(row.detailId)
  if (card && typeof card.scrollIntoView === 'function') {
    card.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }
}

function focusQualified(row) {
  nextTick(() => qualifiedRefs.get(row.detailId)?.focus?.())
}

/** 输入合格数量后，未手工改过不合格数量时自动补全为剩余收货数量 */
function handleQualifiedChange(row) {
  const qualified = toNumberOrNull(row.qualifiedQuantity)
  if (qualified === null) {
    if (!row.unqualifiedTouched) row.unqualifiedQuantity = null
    return
  }
  if (row.unqualifiedTouched) return
  row.unqualifiedQuantity = Math.max(row.receivedQuantity - qualified, 0)
}

function handleUnqualifiedChange(row) {
  row.unqualifiedTouched = toNumberOrNull(row.unqualifiedQuantity) !== null
}

/** 校验全部明细，返回第一条错误信息及对应行 */
function validateRows() {
  for (let i = 0; i < rows.value.length; i++) {
    const row = rows.value[i]
    const label = `第 ${i + 1} 行（${row.itemCode || row.skuCode || '-'}）`
    if (!isQtyFilled(row.qualifiedQuantity) || !isQtyFilled(row.unqualifiedQuantity)) {
      return { index: i, message: `${label}请填写合格数量与不合格数量` }
    }
    const qualified = Number(row.qualifiedQuantity)
    const unqualified = Number(row.unqualifiedQuantity)
    if (qualified < 0 || unqualified < 0) {
      return { index: i, message: `${label}数量不能为负数` }
    }
    if (Math.abs(qualified + unqualified - row.receivedQuantity) > 1e-6) {
      return { index: i, message: `${label}合格与不合格数量之和必须等于收货数量 ${row.receivedQuantity}` }
    }
    if (unqualified > 0 && !String(row.defectReason || '').trim()) {
      return { index: i, message: `${label}不合格数量大于 0，请填写不合格原因` }
    }
  }
  return null
}

async function submitQc() {
  if (submitting.value) return
  if (!rows.value.length) {
    ElMessage.warning('该入库单没有需要质检的明细')
    return
  }
  showErrors.value = true
  const invalid = validateRows()
  if (invalid) {
    ElMessage.warning(invalid.message)
    activeIndex.value = invalid.index
    scrollToRow(rows.value[invalid.index])
    return
  }
  submitting.value = true
  try {
    await submitPadQc({
      receiptOrderId: currentOrder.value.receiptId,
      details: rows.value.map(row => ({
        id: row.detailId,
        qualifiedQuantity: Number(row.qualifiedQuantity),
        unqualifiedQuantity: Number(row.unqualifiedQuantity),
        defectReason: hasDefect(row) ? String(row.defectReason || '').trim() : ''
      }))
    })
    ElMessage.success('质检成功，已进入待入库')
    currentOrder.value = null
    rows.value = []
    resetScan()
    showErrors.value = false
    await loadOrders()
  } catch (e) {
    // 失败原因由请求拦截器统一提示，保留已录入内容便于修改
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  loadOrders()
})
</script>

<style lang="scss" scoped>
.pad-qc {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 2px 0 96px;
}

.qc-title {
  margin: 0;
  padding: 2px 0 0;
  color: #1f2d3d;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 2px;
  text-align: center;
}

.qc-subtitle {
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

/* ===== 待质检入库单列表 ===== */
.qc-panel {
  position: relative;
  margin-top: 12px;
  overflow: hidden;
  border: 1px solid #eef1f6;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 10px rgba(31, 45, 61, 0.05);
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px;
  border-bottom: 1px solid #f0f2f5;
}

.panel-title {
  color: #1f2d3d;
  font-size: 16px;
  font-weight: 600;
}

.panel-count {
  color: #909399;
  font-size: 13px;
}

.order-list {
  padding: 10px 14px 14px;
}

.order-card {
  margin-top: 10px;
  padding: 14px;
  border: 1px solid #eef1f6;
  border-radius: 10px;
  background: #fafbfd;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.order-card:first-child {
  margin-top: 0;
}

.order-card:active {
  background: #f5f9ff;
}

.order-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.order-no {
  overflow: hidden;
  color: #1f2d3d;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.order-arrow {
  flex: 0 0 auto;
  color: #c0c4cc;
}

.order-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-top: 8px;
  color: #606266;
  font-size: 14px;
  line-height: 20px;
  word-break: break-all;
}

.order-empty {
  padding: 44px 16px;
  color: #909399;
  font-size: 15px;
  text-align: center;
}

/* ===== 入库单号栏 ===== */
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

.qty-slash {
  margin: 0 2px;
  color: #c0c4cc;
  font-size: 15px;
  font-weight: 400;
}

.order-bar-logistics {
  margin-left: 10px;
  color: #606266;
  font-size: 14px;
  word-break: break-all;
}

/* ===== 质检录入表单 ===== */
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

.form-label {
  flex: 0 0 84px;
  color: #606266;
  font-size: 15px;
  white-space: nowrap;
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

.scan-tip {
  margin: 0 0 12px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #ecf5ff;
  color: #2f5fd0;
  font-size: 14px;
  line-height: 20px;
  word-break: break-all;
}

/* ===== 明细卡片 ===== */
.detail-list {
  border-top: 1px solid #f0f2f5;
}

.detail-card {
  margin-top: 12px;
  padding: 14px;
  border: 1px solid #eef1f6;
  border-radius: 10px;
  background: #fafbfd;
  transition: border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}

.detail-card.is-active {
  border-color: #409eff;
  background: #f2f8ff;
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.12);
}

.detail-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
}

.detail-code {
  color: #1f2d3d;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.5px;
  word-break: break-all;
}

.detail-name {
  flex: 1 1 auto;
  min-width: 0;
  color: #303133;
  font-size: 15px;
  word-break: break-all;
}

.detail-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-top: 8px;
  color: #606266;
  font-size: 14px;
  line-height: 20px;
  word-break: break-all;
}

.detail-received b {
  color: #e6a23c;
  font-size: 16px;
  font-weight: 700;
}

.detail-inputs {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}

.qty-field {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.qty-label {
  color: #606266;
  font-size: 14px;
}

.qty-field :deep(.el-input-number) {
  width: 100%;
}

.qty-input :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.qty-input :deep(.el-input__inner) {
  font-size: 17px;
  font-weight: 600;
}

.reason-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 12px;
}

.reason-input :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.reason-input :deep(.el-input__inner) {
  font-size: 15px;
}

.detail-status {
  margin-top: 10px;
  font-size: 13px;
  line-height: 18px;
}

.detail-state.is-idle {
  color: #909399;
}

.detail-state.is-ok {
  color: #67c23a;
  font-weight: 600;
}

.detail-state.is-error {
  color: #f56c6c;
  font-weight: 600;
}

.detail-empty {
  padding: 34px 16px;
  color: #909399;
  font-size: 15px;
  text-align: center;
}

/* ===== 提交质检 ===== */
.btn-submit {
  display: block;
  width: 100%;
  height: 56px;
  margin-top: 18px;
  border: none;
  border-radius: 10px;
  background: #409eff;
  color: #fff;
  font-family: inherit;
  font-size: 19px;
  font-weight: 600;
  letter-spacing: 4px;
  cursor: pointer;
}

.btn-submit:active {
  background: #337ecc;
}

.btn-submit:disabled {
  background: #a0cfff;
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
  .qc-title {
    font-size: 20px;
  }

  .form-label {
    flex-basis: 76px;
    font-size: 14px;
  }

  .form-control :deep(.el-input__inner) {
    font-size: 16px;
  }

  .order-no {
    font-size: 16px;
  }

  .detail-code {
    font-size: 16px;
  }
}
</style>
