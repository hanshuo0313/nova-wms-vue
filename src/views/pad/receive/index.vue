<template>
  <div class="pad-receive">
    <!-- 页面标题 + 浅蓝副标题条 -->
    <div class="receive-head">
      <h1 class="receive-title">收货</h1>
      <div class="receive-subtitle">扫描采购单号与物流单号，核对到货数量后确认收货</div>
    </div>

    <!-- 待收货任务列表 -->
    <section class="receive-panel" v-loading="loading && !tasks.length" element-loading-text="加载中...">
      <div class="panel-head">
        <span class="panel-title">待收货任务</span>
        <span class="panel-count">共 {{ tasks.length }} 条</span>
      </div>

      <div v-if="tasks.length" class="task-list">
        <div
          v-for="task in tasks"
          :key="task.taskId"
          class="task-card"
          :class="{ 'is-selected': isSelected(task) }"
          @click="selectTask(task)"
        >
          <div class="task-card-top">
            <span class="task-order-no">{{ task.purchaseOrderNo || '-' }}</span>
            <span v-if="isSelected(task)" class="task-check">
              <el-icon :size="20"><CircleCheckFilled /></el-icon>
            </span>
          </div>
          <div class="task-meta">
            <span class="task-meta-item">入库单号：<b class="task-receipt-no">{{ task.receiptOrderNo || '-' }}</b></span>
            <span v-if="task.logisticsNo" class="task-meta-item">物流单号：{{ task.logisticsNo }}</span>
          </div>
        </div>
      </div>

      <div v-else-if="!loading" class="task-empty">暂无待收货任务</div>
    </section>

    <!-- 收货表单 -->
    <section class="form-panel">
      <div class="form-row">
        <span class="form-label">采购单号</span>
        <el-input
          ref="purchaseInputRef"
          v-model="purchaseOrderNo"
          class="form-control"
          placeholder="扫描或输入采购单号"
          clearable
          :disabled="busy"
          @keyup.enter="handlePurchaseScan"
          @clear="clearSelection"
        />
        <el-button class="scan-btn" :disabled="busy" @click="openScanner('purchase')">
          <el-icon :size="18"><Camera /></el-icon>
          <span class="scan-btn-text">扫码</span>
        </el-button>
      </div>

      <div class="form-row">
        <span class="form-label">物流单号</span>
        <el-input
          ref="logisticsInputRef"
          v-model="logisticsNo"
          class="form-control"
          placeholder="扫描或输入物流单号"
          clearable
          :disabled="busy"
          @keyup.enter="handleLogisticsScan"
          @blur="handleLogisticsBlur"
        />
        <el-button class="scan-btn" :disabled="busy" @click="openScanner('logistics')">
          <el-icon :size="18"><Camera /></el-icon>
          <span class="scan-btn-text">扫码</span>
        </el-button>
      </div>

      <div v-if="selectedTask" class="selected-tip">
        已选中采购单：<b>{{ selectedTask.purchaseOrderNo }}</b>
      </div>

      <!-- 采购明细：扫描物流单号后加载，人工核对每行到货数量 -->
      <section
        v-if="detailRequested"
        class="detail-panel"
        v-loading="detailLoading"
        element-loading-text="加载采购明细..."
      >
        <div class="panel-head">
          <span class="panel-title">采购明细</span>
          <span class="panel-count">共 {{ details.length }} 条</span>
        </div>

        <div v-if="details.length" class="detail-list">
          <div
            v-for="(row, index) in details"
            :key="row.purchaseDetailId ?? index"
            class="detail-card"
          >
            <div class="detail-head">
              <span class="detail-code">{{ row.itemCode || '-' }}</span>
              <span class="detail-name">{{ row.itemName || '-' }}</span>
            </div>

            <div class="detail-meta">
              <span>型号：{{ row.itemModel || '-' }}</span>
              <span class="detail-spec">规格：{{ formatSpec(row) }}</span>
            </div>

            <div class="detail-qty">
              <span class="qty-summary">采购数量：<b>{{ formatQuantity(row.purchaseQuantity) }}</b></span>
              <span class="qty-summary">已收数量：<b>{{ formatQuantity(row.receivedQuantity) }}</b></span>
            </div>

            <div class="arrival-field">
              <span class="qty-label">到货数量</span>
              <el-input-number
                :ref="el => setArrivalRef(el, row.purchaseDetailId ?? index)"
                v-model="row.arrivedQuantity"
                class="qty-input"
                :min="0"
                :step="1"
                :disabled="busy"
                controls-position="right"
              />
            </div>
          </div>
        </div>

        <div v-else-if="!detailLoading" class="detail-empty">{{ detailError || '暂无采购明细' }}</div>
      </section>

      <!-- 底部操作区：先拒绝收货，再确认收货 -->
      <div class="action-row">
        <button
          type="button"
          class="btn-reject"
          :disabled="busy"
          @click="openRejectDialog"
        >
          {{ rejecting ? '提交中...' : '拒绝收货' }}
        </button>
        <button
          ref="confirmBtnRef"
          type="button"
          class="btn-confirm"
          :disabled="busy"
          @click="confirmReceive"
        >
          {{ submitting ? '提交中...' : '确认收货' }}
        </button>
      </div>
    </section>

    <!-- 底部固定返回按钮（与其它 PAD 页面一致） -->
    <footer class="pad-footer">
      <button type="button" class="return-btn" @click="handleReturn">返 回</button>
    </footer>

    <!-- 拒绝收货：可填写原因（可选，后端默认“未填写”） -->
    <el-dialog
      v-model="rejectDialogVisible"
      title="拒绝收货"
      width="min(560px, 92%)"
      align-center
      append-to-body
      :close-on-click-modal="!rejecting"
      :close-on-press-escape="!rejecting"
      :show-close="!rejecting"
      @closed="handleRejectDialogClosed"
    >
      <div class="reject-body">
        <p class="reject-tip">采购单号：<b>{{ rejectOrderNo || '-' }}</b></p>
        <p class="reject-hint">拒绝后该采购单对应的入库单将作废、收货任务置为拒收，请谨慎操作。</p>
        <span class="reject-label">拒绝原因</span>
        <el-input
          v-model="rejectReason"
          type="textarea"
          :rows="3"
          maxlength="200"
          show-word-limit
          placeholder="请输入拒绝原因（可选，默认“未填写”）"
          :disabled="rejecting"
        />
      </div>
      <template #footer>
        <div class="reject-actions">
          <el-button :disabled="rejecting" @click="closeRejectDialog">取消</el-button>
          <el-button type="danger" plain :loading="rejecting" @click="submitReject">确认拒绝</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 摄像头扫码：调用浏览器 BarcodeDetector 识别条码/二维码 -->
    <el-dialog
      v-model="scanDialogVisible"
      :title="scanTitle"
      width="min(720px, 94%)"
      align-center
      append-to-body
      :close-on-click-modal="false"
      @closed="handleScanDialogClosed"
    >
      <div class="scan-body">
        <div class="scan-stage">
          <video ref="scanVideoRef" class="scan-video" muted playsinline autoplay />
          <div class="scan-frame">
            <span class="scan-corner corner-tl"></span>
            <span class="scan-corner corner-tr"></span>
            <span class="scan-corner corner-bl"></span>
            <span class="scan-corner corner-br"></span>
            <span class="scan-line"></span>
          </div>
          <p class="scan-stage-tip">将条码/二维码放入框内</p>
        </div>
        <p class="scan-hint" :class="{ 'is-error': !!scanError }">{{ scanHint }}</p>
      </div>
      <template #footer>
        <div class="scan-actions">
          <el-button class="scan-close-btn" @click="closeScanner">关闭</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup name="PadReceive">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Camera, CircleCheckFilled } from '@element-plus/icons-vue'
import { confirmPadReceive, getPadReceiveDetail, listPadReceiveTasks, rejectPadReceive } from '@/api/wms/pad'
import { formatSpec } from '@/utils/spec'

const router = useRouter()

const tasks = ref([])
const loading = ref(false)
const submitting = ref(false)
const selectedTask = ref(null)
const purchaseOrderNo = ref('')
const logisticsNo = ref('')
const purchaseInputRef = ref(null)
const logisticsInputRef = ref(null)
const confirmBtnRef = ref(null)

/** 摄像头扫码：purchase=采购单号，logistics=物流单号 */
const scanDialogVisible = ref(false)
const scanTarget = ref('purchase')
const scanVideoRef = ref(null)
const scanError = ref('')
const scanning = ref(false)
const scanTitle = computed(() => (scanTarget.value === 'logistics' ? '扫描物流单号' : '扫描采购单号'))
const scanHint = computed(() => {
  if (scanError.value) return scanError.value
  if (scanning.value) return '摄像头已打开，识别成功后自动填入并关闭'
  return '正在打开摄像头...'
})
/** 摄像头视频流、识别器与轮询定时器（非响应式，关闭时必须清理） */
let scanStream = null
let scanDetector = null
let scanTimer = null
let scanActive = false
/** 打开/关闭计数：异步获取摄像头期间被关闭时，丢弃迟到的视频流 */
let scanSession = 0
/** 已识别待回填的结果，弹窗关闭动画结束后再触发原有业务逻辑 */
let pendingScan = null
/** 优先支持的条码格式，实际使用时按浏览器可用格式过滤 */
const SCAN_FORMATS = ['qr_code', 'code_128']

/** 采购明细（扫描物流单号后按采购单加载） */
const detailRequested = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailLoadedKey = ref('')
const details = ref([])
/** 到货数量输入框，按明细 key 记录，便于定位/聚焦 */
const arrivalRefs = new Map()

/** 拒绝收货 */
const rejectDialogVisible = ref(false)
const rejectReason = ref('')
const rejectOrderNo = ref('')
const rejecting = ref(false)

/** 任意提交中（确认收货/拒绝收货）时禁止重复操作 */
const busy = computed(() => submitting.value || rejecting.value)

/** 明细请求序号，避免快速切换单据时旧响应覆盖新数据 */
let detailRequestId = 0
/** 正在进行的明细请求，避免回车与失焦重复发起，并让确认收货等待其完成 */
let detailPromise = null
let detailPromiseKey = ''

function sameNo(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase()
}

function isSelected(task) {
  return !!selectedTask.value && selectedTask.value.taskId === task.taskId
}

function toQuantity(value) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

/** 数量展示：空值显示 - */
function formatQuantity(value) {
  const num = toQuantity(value)
  return num === null ? '-' : String(num)
}

/** 采购明细行：到货数量默认等于采购数量，可人工修改 */
function buildDetailRow(detail) {
  const purchaseQuantity = toQuantity(detail.purchaseQuantity)
  return {
    purchaseDetailId: detail.purchaseDetailId,
    skuId: detail.skuId,
    itemCode: detail.itemCode || '',
    itemName: detail.itemName || '',
    itemModel: detail.itemModel || '',
    spec: detail.spec || '',
    length: detail.length ?? null,
    width: detail.width ?? null,
    height: detail.height ?? null,
    volume: detail.volume ?? null,
    netWeight: detail.netWeight ?? null,
    purchaseQuantity,
    receivedQuantity: toQuantity(detail.receivedQuantity) ?? 0,
    arrivedQuantity: purchaseQuantity ?? 0
  }
}

function detailKey() {
  if (!selectedTask.value) return ''
  const logistics = String(logisticsNo.value || '').trim()
  return [selectedTask.value.taskId, selectedTask.value.purchaseOrderNo, logistics].join('|')
}

function setArrivalRef(el, key) {
  if (el) arrivalRefs.set(key, el)
  else arrivalRefs.delete(key)
}

function focusArrival(row) {
  if (!row) return
  const key = row.purchaseDetailId ?? details.value.indexOf(row)
  nextTick(() => arrivalRefs.get(key)?.focus?.())
}

function focusFirstArrival() {
  const first = details.value[0]
  if (!first) return
  nextTick(() => arrivalRefs.get(first.purchaseDetailId ?? 0)?.focus?.())
}

/** 清空采购明细状态 */
function resetDetails() {
  detailRequestId++
  detailPromise = null
  detailPromiseKey = ''
  detailRequested.value = false
  detailLoading.value = false
  detailError.value = ''
  detailLoadedKey.value = ''
  details.value = []
  arrivalRefs.clear()
}

/** 加载待收货任务；已选任务已不存在时自动取消选中 */
async function loadTasks() {
  if (loading.value) return
  loading.value = true
  try {
    const res = await listPadReceiveTasks()
    tasks.value = Array.isArray(res.data) ? res.data : []
    if (selectedTask.value) {
      const still = tasks.value.find(task => task.taskId === selectedTask.value.taskId)
      if (still) {
        selectedTask.value = still
      } else {
        selectedTask.value = null
        resetDetails()
      }
    }
  } catch (e) {
    // 错误提示由请求拦截器统一处理，保留当前列表
  } finally {
    loading.value = false
  }
}

/** 选中任务：同步采购单号并聚焦物流单号输入框 */
function selectTask(task, syncInput = true) {
  if (!task || busy.value) return
  const changed = !selectedTask.value || selectedTask.value.taskId !== task.taskId
  selectedTask.value = task
  if (syncInput) purchaseOrderNo.value = task.purchaseOrderNo || ''
  if (changed) {
    logisticsNo.value = ''
    resetDetails()
  }
  nextTick(() => logisticsInputRef.value?.focus?.())
}

function clearSelection() {
  selectedTask.value = null
  resetDetails()
}

/** 扫描采购单号回车：校验是否在待收货列表中，选中对应任务并聚焦物流单号 */
function handlePurchaseScan() {
  if (busy.value) return
  const code = String(purchaseOrderNo.value || '').trim()
  if (!code) {
    selectedTask.value = null
    resetDetails()
    ElMessage.warning('请扫描或输入采购单号')
    return
  }
  const task = tasks.value.find(item => sameNo(item.purchaseOrderNo, code))
  if (!task) {
    selectedTask.value = null
    resetDetails()
    ElMessage.warning('该采购单不在待收货任务中')
    return
  }
  selectTask(task)
}

/** 物流单号回车（失去焦点同样触发）：加载采购明细，便于人工核对到货数量 */
async function handleLogisticsScan() {
  if (busy.value) return
  if (!selectedTask.value) {
    ElMessage.warning('请先扫描或选择采购单号')
    nextTick(() => purchaseInputRef.value?.focus?.())
    return
  }
  if (!String(logisticsNo.value || '').trim()) {
    ElMessage.warning('请扫描或输入物流单号')
    nextTick(() => logisticsInputRef.value?.focus?.())
    return
  }
  const ok = await loadReceiveDetail()
  await nextTick()
  if (ok && details.value.length) {
    focusFirstArrival()
  } else {
    confirmBtnRef.value?.focus?.()
  }
}

/** 物流单号失焦：静默加载采购明细，不打断当前操作 */
function handleLogisticsBlur() {
  if (busy.value || !selectedTask.value) return
  if (!String(logisticsNo.value || '').trim()) return
  loadReceiveDetail({ silent: true })
}

/** 加载采购明细：无明细或接口失败时给出提示，但不影响基础收货 */
async function loadReceiveDetail({ silent = false, force = false } = {}) {
  if (!force && busy.value) return false
  if (!selectedTask.value) {
    if (!silent) ElMessage.warning('请先扫描或选择采购单号')
    return false
  }
  const logistics = String(logisticsNo.value || '').trim()
  if (!logistics) {
    if (!silent) ElMessage.warning('请扫描或输入物流单号')
    return false
  }
  const key = detailKey()
  if (detailLoadedKey.value === key) return true
  if (detailPromise && detailPromiseKey === key) return detailPromise

  const token = ++detailRequestId
  detailRequested.value = true
  detailLoading.value = true
  detailError.value = ''
  detailLoadedKey.value = ''
  details.value = []

  const promise = (async () => {
    try {
      const res = await getPadReceiveDetail(selectedTask.value.purchaseOrderNo)
      if (token !== detailRequestId) return false
      const data = res?.data || {}
      const list = Array.isArray(data.details) ? data.details : []
      details.value = list.map(buildDetailRow)
      detailLoadedKey.value = key
      if (!list.length) {
        detailError.value = '该采购单暂无采购明细，可直接确认收货'
        if (!silent) ElMessage.warning(detailError.value)
      } else if (!silent) {
        ElMessage.success(`采购明细加载成功，共 ${list.length} 条`)
      }
      return true
    } catch (e) {
      if (token !== detailRequestId) return false
      details.value = []
      detailError.value = '采购明细加载失败，可直接确认收货'
      if (!silent) ElMessage.warning(detailError.value)
      return false
    } finally {
      if (token === detailRequestId) {
        detailLoading.value = false
      }
    }
  })()

  detailPromise = promise
  detailPromiseKey = key
  promise.finally(() => {
    if (detailPromise === promise) {
      detailPromise = null
      detailPromiseKey = ''
    }
  })
  return promise
}

/** 校验人工填写的到货数量：不能为空、不能为负；允许超收，不限制上限 */
function validateDetails() {
  for (let i = 0; i < details.value.length; i++) {
    const row = details.value[i]
    const label = `第 ${i + 1} 行（${row.itemCode || '-'}）`
    const quantity = toQuantity(row.arrivedQuantity)
    if (quantity === null) {
      return { index: i, message: `${label}请填写到货数量` }
    }
    if (quantity < 0) {
      return { index: i, message: `${label}到货数量不能为负数` }
    }
  }
  return null
}

function clearForm() {
  selectedTask.value = null
  purchaseOrderNo.value = ''
  logisticsNo.value = ''
  resetDetails()
}

/** 确认收货：校验采购单、物流单号与人工填写的到货数量后提交 */
async function confirmReceive() {
  if (busy.value) return
  if (!selectedTask.value) {
    ElMessage.warning('请扫描或选择采购单号')
    nextTick(() => purchaseInputRef.value?.focus?.())
    return
  }
  const logistics = String(logisticsNo.value || '').trim()
  if (!logistics) {
    ElMessage.warning('请扫描或输入物流单号')
    nextTick(() => logisticsInputRef.value?.focus?.())
    return
  }
  submitting.value = true
  try {
    // 输入物流单号后直接点击确认（未回车/未失焦）时，先补加载一次采购明细
    if (!details.value.length && detailLoadedKey.value !== detailKey()) {
      await loadReceiveDetail({ silent: true, force: true })
    }
    const invalid = validateDetails()
    if (invalid) {
      ElMessage.warning(invalid.message)
      focusArrival(details.value[invalid.index])
      return
    }
    const payload = {
      purchaseOrderNo: selectedTask.value.purchaseOrderNo,
      logisticsNo: logistics
    }
    // 有明细时提交人工核对的到货数量；无明细时保持原有基础收货逻辑
    if (details.value.length) {
      payload.details = details.value.map(row => ({
        skuId: row.skuId,
        receivedQuantity: Number(row.arrivedQuantity)
      }))
    }
    await confirmPadReceive(payload)
    ElMessage.success('收货成功，等待质检')
    clearForm()
    await loadTasks()
    await nextTick()
    purchaseInputRef.value?.focus?.()
  } catch (e) {
    // 失败原因（无待收货任务/已收货/物流单号为空等）由请求拦截器统一提示
  } finally {
    submitting.value = false
  }
}

/** 打开拒绝收货弹窗（仅需已选采购单，原因可选） */
function openRejectDialog() {
  if (busy.value) return
  if (!selectedTask.value) {
    ElMessage.warning('请扫描或选择采购单号')
    nextTick(() => purchaseInputRef.value?.focus?.())
    return
  }
  rejectOrderNo.value = selectedTask.value.purchaseOrderNo || ''
  rejectReason.value = ''
  rejectDialogVisible.value = true
}

function closeRejectDialog() {
  if (rejecting.value) return
  rejectDialogVisible.value = false
}

function handleRejectDialogClosed() {
  rejectReason.value = ''
  rejectOrderNo.value = ''
}

/** 提交拒绝收货：未填写原因时按“未填写”提交，成功后清空选择并刷新任务 */
async function submitReject() {
  if (busy.value) return
  if (!selectedTask.value) {
    ElMessage.warning('请扫描或选择采购单号')
    rejectDialogVisible.value = false
    nextTick(() => purchaseInputRef.value?.focus?.())
    return
  }
  const reason = String(rejectReason.value || '').trim()
  rejecting.value = true
  try {
    await rejectPadReceive({
      purchaseOrderNo: selectedTask.value.purchaseOrderNo,
      reason: reason || '未填写'
    })
    ElMessage.success('已拒绝收货')
    rejectDialogVisible.value = false
    clearForm()
    await loadTasks()
    await nextTick()
    purchaseInputRef.value?.focus?.()
  } catch (e) {
    // 失败原因由请求拦截器统一提示，保留弹窗便于修改原因
  } finally {
    rejecting.value = false
  }
}

/** ===== 摄像头扫码：浏览器原生 BarcodeDetector + getUserMedia ===== */

/** 浏览器是否支持摄像头扫码（BarcodeDetector 与 getUserMedia 同时可用） */
function isScanSupported() {
  return typeof window !== 'undefined'
    && typeof window.BarcodeDetector === 'function'
    && !!navigator?.mediaDevices?.getUserMedia
}

/** 按浏览器支持情况构造 BarcodeDetector，失败时返回 null */
async function createScanDetector() {
  if (typeof window === 'undefined' || typeof window.BarcodeDetector !== 'function') return null
  let formats = []
  try {
    if (typeof window.BarcodeDetector.getSupportedFormats === 'function') {
      const supported = await window.BarcodeDetector.getSupportedFormats()
      if (Array.isArray(supported) && supported.length) {
        formats = SCAN_FORMATS.filter(item => supported.includes(item))
      }
    }
  } catch (e) {
    formats = []
  }
  try {
    return formats.length ? new window.BarcodeDetector({ formats }) : new window.BarcodeDetector()
  } catch (e) {
    try {
      return new window.BarcodeDetector()
    } catch (err) {
      return null
    }
  }
}

/** 停止识别轮询、关闭摄像头并释放所有 video track */
function stopCamera() {
  scanActive = false
  scanSession++
  if (scanTimer) {
    clearTimeout(scanTimer)
    scanTimer = null
  }
  if (scanStream) {
    scanStream.getTracks().forEach(track => {
      try {
        track.stop()
      } catch (e) {
        // 忽略停止异常，避免影响弹窗关闭
      }
    })
    scanStream = null
  }
  const video = scanVideoRef.value
  if (video) {
    try {
      video.pause?.()
    } catch (e) {
      // 忽略停止播放异常
    }
    video.srcObject = null
  }
  scanning.value = false
}

/** 打开扫码：App 内优先调用原生摄像头扫码，浏览器内使用 BarcodeDetector */
async function openScanner(target) {
  if (busy.value) return
  pendingScan = null
  if (window.NovaApp && typeof window.NovaApp.scan === 'function') {
    window.NovaApp.scan(target === 'logistics' ? 'logistics' : 'purchase')
    return
  }
  if (!isScanSupported()) {
    ElMessage.warning('当前浏览器不支持摄像头扫码，请使用扫码枪或手动输入')
    return
  }
  scanDetector = await createScanDetector()
  if (!scanDetector) {
    ElMessage.warning('当前浏览器不支持摄像头扫码，请使用扫码枪或手动输入')
    return
  }
  scanTarget.value = target === 'logistics' ? 'logistics' : 'purchase'
  scanError.value = ''
  scanning.value = false
  scanDialogVisible.value = true
  await nextTick()
  await startCamera()
}

/** 申请后置摄像头并在 video 上预览（失败时回退到任意可用摄像头） */
async function startCamera() {
  stopCamera()
  const session = scanSession
  const video = scanVideoRef.value
  if (!video) return
  let stream = null
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
  } catch (e) {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true })
    } catch (err) {
      scanError.value = '无法打开摄像头，请检查摄像头权限，或使用扫码枪/手动输入'
      return
    }
  }
  // 申请摄像头期间弹窗已被关闭或已重新打开：丢弃这条迟到的视频流，避免摄像头常开
  if (session !== scanSession || !video.isConnected) {
    stream.getTracks().forEach(track => track.stop())
    return
  }
  scanStream = stream
  scanActive = true
  video.srcObject = stream
  try {
    await video.play()
  } catch (e) {
    // 部分浏览器需要用户手势后才允许播放，忽略即可，识别轮询会继续尝试
  }
  if (!scanActive) return
  scanning.value = true
  scanError.value = ''
  scheduleDetect()
}

/** 按固定间隔识别一帧，避免 requestAnimationFrame 在 PAD 上过度占用 */
function scheduleDetect() {
  if (!scanActive) return
  scanTimer = window.setTimeout(detectFrame, 220)
}

/** 识别当前视频帧，识别到条码后回填输入框并触发原有逻辑 */
async function detectFrame() {
  scanTimer = null
  if (!scanActive) return
  const video = scanVideoRef.value
  if (video && scanDetector && video.readyState >= 2 && video.videoWidth) {
    try {
      const codes = await scanDetector.detect(video)
      const value = codes && codes.length ? String(codes[0]?.rawValue || '').trim() : ''
      if (value) {
        handleScanResult(value)
        return
      }
    } catch (e) {
      // 单帧识别异常忽略，继续下一帧
    }
  }
  scheduleDetect()
}

/** 点击「关闭」：立即停止摄像头并关闭弹窗 */
function closeScanner() {
  pendingScan = null
  scanDialogVisible.value = false
  stopCamera()
}

/** 弹窗关闭动画结束：彻底释放摄像头并清空状态 */
function handleScanDialogClosed() {
  stopCamera()
  scanDetector = null
  scanError.value = ''
  scanTarget.value = 'purchase'
  // 关闭动画结束后再执行业务逻辑，避免弹窗的焦点恢复抢走输入框焦点
  const pending = pendingScan
  pendingScan = null
  if (!pending) return
  if (pending.target === 'logistics') {
    handleLogisticsScan()
  } else {
    handlePurchaseScan()
  }
}

/** 扫码结果回填：采购单号触发选中/校验，物流单号触发原有明细查询 */
function handleScanResult(value) {
  if (!scanActive) return
  const target = scanTarget.value
  stopCamera()
  scanDialogVisible.value = false
  pendingScan = { target, value }
  if (target === 'logistics') {
    logisticsNo.value = value
  } else {
    purchaseOrderNo.value = value
  }
}

function handleReturn() {
  if (window.history.length > 1) {
    router.back()
  } else {
    router.replace('/pad/home')
  }
}

/** 采购单号被改动后，已选中任务不再有效时及时取消选中并清空明细 */
watch(purchaseOrderNo, value => {
  if (!selectedTask.value) return
  if (!sameNo(value, selectedTask.value.purchaseOrderNo)) {
    selectedTask.value = null
    resetDetails()
  }
})

/** 物流单号被清空后隐藏采购明细，避免展示过期数据 */
watch(logisticsNo, value => {
  if (!selectedTask.value) return
  if (!String(value || '').trim()) resetDetails()
})

function onNativeScanResult(event) {
  const detail = event.detail || {}
  const code = String(detail.value || '').trim()
  if (!code) return
  if (detail.type === 'logistics') {
    logisticsNo.value = code
    handleLogisticsScan()
  } else {
    purchaseOrderNo.value = code
    handlePurchaseScan()
  }
}

onMounted(async () => {
  window.addEventListener('nova-scan-result', onNativeScanResult)
  await loadTasks()
  await nextTick()
  purchaseInputRef.value?.focus?.()
})

/** 页面卸载时停止所有 video track，避免摄像头常开 */
onBeforeUnmount(() => {
  window.removeEventListener('nova-scan-result', onNativeScanResult)
  stopCamera()
  scanDetector = null
  pendingScan = null
})
</script>

<style lang="scss" scoped>
.pad-receive {
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 2px 0 96px;
}

.receive-title {
  margin: 0;
  padding: 2px 0 0;
  color: #1f2d3d;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: 2px;
  text-align: center;
}

.receive-subtitle {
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

/* ===== 待收货任务 ===== */
.receive-panel {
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

.task-list {
  padding: 10px 14px 14px;
}

.task-card {
  margin-top: 10px;
  padding: 14px;
  border: 1px solid #eef1f6;
  border-radius: 10px;
  background: #fafbfd;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
  -webkit-tap-highlight-color: transparent;
}

.task-card:first-child {
  margin-top: 0;
}

.task-card:active {
  background: #f5f9ff;
}

.task-card.is-selected {
  border-color: #409eff;
  background: #ecf5ff;
}

.task-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.task-order-no {
  overflow: hidden;
  color: #1f2d3d;
  font-size: 17px;
  font-weight: 700;
  letter-spacing: 0.5px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.task-check {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  color: #409eff;
}

.task-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 18px;
  margin-top: 8px;
  color: #606266;
  font-size: 14px;
  line-height: 20px;
  word-break: break-all;
}

.task-receipt-no {
  color: #2f5fd0;
  font-weight: 600;
}

.task-empty {
  padding: 44px 16px;
  color: #909399;
  font-size: 15px;
  text-align: center;
}

/* ===== 收货表单 ===== */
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

.form-control {
  flex: 1 1 auto;
  min-width: 0;
}

.form-control :deep(.el-input__wrapper) {
  min-height: 46px;
  border-radius: 8px;
}

.form-control :deep(.el-input__inner) {
  font-size: 17px;
}

/* ===== 扫码按钮 ===== */
.scan-btn {
  flex: 0 0 auto;
  height: 46px;
  padding: 0 14px;
  border-radius: 8px;
  font-size: 15px;
  font-weight: 600;
}

.scan-btn-text {
  margin-left: 4px;
}

.selected-tip {
  margin-top: 14px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #ecf5ff;
  color: #2f5fd0;
  font-size: 14px;
  line-height: 20px;
  word-break: break-all;
}

.selected-tip b {
  font-weight: 700;
}

/* ===== 采购明细 ===== */
.detail-panel {
  margin-top: 16px;
  overflow: hidden;
  border: 1px solid #eef1f6;
  border-radius: 10px;
  background: #fafbfd;
}

.detail-panel .panel-head {
  padding: 12px 14px;
  background: #fff;
}

.detail-list {
  padding: 0 12px 12px;
}

.detail-card {
  margin-top: 12px;
  padding: 12px;
  border: 1px solid #e8edf5;
  border-radius: 10px;
  background: #fff;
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

.detail-spec {
  min-width: 0;
}

.detail-qty {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 20px;
  margin-top: 8px;
  color: #606266;
  font-size: 14px;
}

.qty-summary b {
  color: #1f2d3d;
  font-size: 16px;
  font-weight: 700;
}

.qty-summary:last-child b {
  color: #e6a23c;
}

.arrival-field {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.qty-label {
  flex: 0 0 auto;
  color: #606266;
  font-size: 15px;
  white-space: nowrap;
}

.arrival-field :deep(.el-input-number) {
  flex: 1 1 auto;
  max-width: 260px;
}

.qty-input :deep(.el-input__wrapper) {
  min-height: 48px;
  border-radius: 8px;
}

.qty-input :deep(.el-input__inner) {
  font-size: 18px;
  font-weight: 600;
}

.detail-empty {
  padding: 30px 16px;
  color: #909399;
  font-size: 15px;
  line-height: 22px;
  text-align: center;
}

/* ===== 底部操作区 ===== */
.action-row {
  display: flex;
  gap: 12px;
  margin-top: 18px;
}

.btn-reject {
  flex: 1 1 0;
  min-width: 0;
  box-sizing: border-box;
  height: 56px;
  padding: 0 8px;
  border: 1px solid #f56c6c;
  border-radius: 10px;
  background: #fff;
  color: #f56c6c;
  font-family: inherit;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 2px;
  cursor: pointer;
}

.btn-reject:active {
  background: #fef0f0;
}

.btn-reject:disabled {
  border-color: #fab6b6;
  color: #fab6b6;
  cursor: not-allowed;
}

.btn-confirm {
  display: block;
  flex: 1 1 0;
  width: auto;
  min-width: 0;
  box-sizing: border-box;
  height: 56px;
  margin-top: 0;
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

.btn-confirm:active {
  background: #337ecc;
}

.btn-confirm:disabled {
  background: #a0cfff;
  cursor: not-allowed;
}

/* ===== 拒绝收货弹窗 ===== */
.reject-tip {
  margin: 0 0 8px;
  color: #303133;
  font-size: 15px;
  line-height: 22px;
  word-break: break-all;
}

.reject-tip b {
  color: #1f2d3d;
  font-weight: 700;
}

.reject-hint {
  margin: 0 0 14px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #fef0f0;
  color: #f56c6c;
  font-size: 14px;
  line-height: 20px;
}

.reject-label {
  display: block;
  margin-bottom: 8px;
  color: #606266;
  font-size: 15px;
}

.reject-actions {
  display: flex;
  gap: 12px;
}

.reject-actions :deep(.el-button) {
  flex: 1 1 0;
  min-height: 46px;
  margin-left: 0;
  font-size: 16px;
}

/* ===== 扫码弹窗 ===== */
.scan-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.scan-stage {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  background: #10131a;
  height: min(52vh, 440px);
}

.scan-video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  background: #10131a;
}

.scan-frame {
  position: absolute;
  top: 50%;
  left: 50%;
  height: 74%;
  aspect-ratio: 1 / 1;
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.scan-corner {
  position: absolute;
  width: 26px;
  height: 26px;
  border: 3px solid #409eff;
}

.corner-tl {
  top: 0;
  left: 0;
  border-right: none;
  border-bottom: none;
  border-radius: 6px 0 0 0;
}

.corner-tr {
  top: 0;
  right: 0;
  border-bottom: none;
  border-left: none;
  border-radius: 0 6px 0 0;
}

.corner-bl {
  bottom: 0;
  left: 0;
  border-top: none;
  border-right: none;
  border-radius: 0 0 0 6px;
}

.corner-br {
  right: 0;
  bottom: 0;
  border-top: none;
  border-left: none;
  border-radius: 0 0 6px 0;
}

.scan-line {
  position: absolute;
  top: 0;
  left: 4%;
  width: 92%;
  height: 2px;
  background: linear-gradient(90deg, rgba(64, 158, 255, 0), #409eff, rgba(64, 158, 255, 0));
  animation: scan-move 2s linear infinite;
}

@keyframes scan-move {
  0% {
    top: 0;
  }

  100% {
    top: calc(100% - 2px);
  }
}

.scan-stage-tip {
  position: absolute;
  bottom: 12px;
  left: 0;
  width: 100%;
  margin: 0;
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 1px;
  text-align: center;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.6);
}

.scan-hint {
  margin: 0;
  color: #606266;
  font-size: 14px;
  line-height: 20px;
  text-align: center;
  word-break: break-all;
}

.scan-hint.is-error {
  color: #f56c6c;
}

.scan-actions :deep(.el-button) {
  width: 100%;
  min-height: 46px;
  margin-left: 0;
  font-size: 16px;
}

@media (prefers-reduced-motion: reduce) {
  .scan-line {
    animation: none;
  }
}

/* ===== 底部固定返回按钮 ===== */
.pad-footer {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  padding: 10px 16px;
  padding-bottom: calc(10px + constant(safe-area-inset-bottom));
  padding-bottom: calc(10px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -4px 16px rgba(31, 45, 61, 0.08);
}

.return-btn {
  display: block;
  width: 100%;
  max-width: 1080px;
  height: 52px;
  margin: 0 auto;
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

.return-btn:active {
  background: #009ad4;
}

@media (max-width: 480px) {
  .receive-title {
    font-size: 20px;
  }

  .form-label {
    flex-basis: 76px;
    font-size: 14px;
  }

  .scan-btn {
    padding: 0 10px;
    font-size: 14px;
  }

  .form-control :deep(.el-input__inner) {
    font-size: 16px;
  }

  .task-order-no {
    font-size: 16px;
  }

  .action-row {
    gap: 10px;
  }

  .btn-reject {
    font-size: 16px;
    letter-spacing: 1px;
  }

  .btn-confirm {
    font-size: 17px;
    letter-spacing: 2px;
  }

  .arrival-field :deep(.el-input-number) {
    max-width: none;
  }
}
</style>
