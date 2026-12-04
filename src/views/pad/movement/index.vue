<template>
  <div class="pad-page pad-movement" v-loading="listLoading || detailLoading">
    <h2 class="page-title">移库</h2>
    <div class="page-step">{{ stepTitle }}</div>

    <!-- 待移库单列表 -->
    <template v-if="view === 'list'">
      <div class="table-card">
        <table class="order-table">
          <thead>
            <tr>
              <th style="width: 38%">移库单号</th>
              <th style="width: 20%">类型</th>
              <th style="width: 20%">状态</th>
              <th style="width: 22%">创建时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="order in orders" :key="order.id" @click="openOrder(order)">
              <td class="order-no">{{ order.orderNo }}</td>
              <td>{{ movementTypeLabel(order) }}</td>
              <td :class="statusClass(order)">{{ statusLabel(order) }}</td>
              <td class="order-time">{{ shortTime(order.createTime) }}</td>
            </tr>
            <tr v-if="!orders.length && !listLoading">
              <td colspan="4" class="empty-cell">暂无待移库单</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div v-if="hasMore" class="load-more">
        <el-button text :loading="listLoading" @click="loadMore">加载更多</el-button>
      </div>
    </template>

    <!-- 移库拣选 -->
    <template v-else-if="view === 'pick' && currentOrder">
      <div class="order-bar">
        <span class="order-bar-label">移库单号：</span>
        <span class="order-bar-no">{{ currentOrder.orderNo }}</span>
        <span class="order-bar-progress">（出库 {{ pickedTotal }}/{{ outPlanTotal }}）</span>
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
            <span class="mat-qty">移库数量 <strong>{{ num(detail.operatedQuantity) }}/{{ planQtyOf(detail) }}</strong></span>
          </div>
          <div class="mat-name"><span class="mat-label">物料名称：</span>{{ detail.item?.itemName || '未命名物料' }}</div>
          <div class="mat-bottom">
            <span class="loc-chip">货位：{{ detail.stockCode || '-' }}</span>
          </div>
        </div>
      </div>
      <div v-else class="empty-tip">
        {{ !outDetails.length ? '该移库单暂无出库明细' : stockCodeFilter ? '该货位下暂无待拣明细' : '全部出库明细已拣选完成' }}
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

      <div v-if="details.length" class="stage-action">
        <el-button class="btn-stage" :disabled="!allOutDone" @click="enterPutaway">去上架</el-button>
        <div v-if="!allOutDone" class="stage-hint">请先完成全部出库操作</div>
      </div>
    </template>

    <!-- 移库上架 -->
    <template v-else-if="view === 'putaway' && currentOrder">
      <div class="order-bar">
        <span class="order-bar-label">移库单号：</span>
        <span class="order-bar-no">{{ currentOrder.orderNo }}</span>
        <span class="order-bar-progress">（入库 {{ putawayTotal }}/{{ inPlanTotal }}）</span>
      </div>

      <div class="info-card">
        <div class="info-row">
          <span class="info-label">物料编码</span>
          <el-input
            ref="putawayItemInputRef"
            v-model="putawayItemCode"
            class="line-input"
            placeholder="扫描或输入物料编码"
            clearable
            @keyup.enter="handlePutawayItemScan"
            @clear="resetPutawayScan"
          />
        </div>

        <template v-if="putawayTask">
          <div class="info-row">
            <span class="info-label">物料名称</span>
            <span class="info-value">{{ putawayTask.itemName }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">规格型号</span>
            <span class="info-value">{{ putawayTask.spec }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">待上架数量</span>
            <span class="info-value qty-strong">{{ putawayTask.putaway }}/{{ putawayTask.plan }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">推荐货位</span>
            <span class="info-value recommend-value">{{ recommendCode || '-' }}</span>
          </div>
          <div class="info-row">
            <span class="info-label">选择货位</span>
            <el-select
              v-model="selectedStockCode"
              class="line-input"
              placeholder="请选择货位"
              clearable
              filterable
              @change="handleLocationSelect"
            >
              <el-option
                v-for="location in locationOptions"
                :key="location.stockCode"
                :label="location.stockCode"
                :value="location.stockCode"
              />
            </el-select>
          </div>
          <div class="info-row">
            <span class="info-label">货位编码</span>
            <el-input
              v-model="targetStockCode"
              class="line-input"
              placeholder="扫描或输入货位编码"
              clearable
              @input="syncSelectedLocation"
            />
          </div>
          <div class="info-row">
            <span class="info-label">上架数量</span>
            <el-input
              v-model="putawayQuantity"
              class="line-input"
              type="number"
              inputmode="numeric"
              placeholder="请输入上架数量"
            />
          </div>
          <div class="putaway-confirm">
            <el-button
              type="primary"
              class="btn-blue confirm-btn"
              :loading="submitting"
              @click="confirmPutaway"
            >
              确认上架
            </el-button>
          </div>
        </template>

        <div v-else class="putaway-hint" :class="putawayHintType">{{ putawayHint }}</div>
      </div>
    </template>

    <footer class="pad-footer">
      <button type="button" class="return-btn" @click="handleReturn">返 回</button>
    </footer>
  </div>
</template>

<script setup name="PadMovement">
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { getMovementOrder } from '@/api/wms/movementOrder'
import { recommendLocation } from '@/api/wms/location'
import {
  listPadMovementOrders,
  padMovementPick,
  padMovementPutaway,
  padMovementShortage
} from '@/api/wms/pad'

const router = useRouter()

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

const putawayItemInputRef = ref(null)
const putawayItemCode = ref('')
const putawayTask = ref(null)
const putawayQuantity = ref('')
const targetStockCode = ref('')
const selectedStockCode = ref('')
const recommendCode = ref('')
const locationOptions = ref([])
const putawayHint = ref('')
const putawayHintType = ref('')
let recommendSeq = 0

// 本次会话内打开过的单据进度，用于列表状态展示
const progressCache = reactive({})

const details = computed(() => currentOrder.value?.details || [])
/** 出库明细（direction=1）：拣选页只展示/操作该部分 */
const outDetails = computed(() => details.value.filter(it => Number(it.direction) === 1))
/** 入库明细（direction=2）：上架页只展示/操作该部分 */
const inDetails = computed(() => details.value.filter(it => Number(it.direction) === 2))
const outPlanTotal = computed(() => outDetails.value.reduce((sum, it) => sum + planQtyOf(it), 0))
const pickedTotal = computed(() => outDetails.value.reduce((sum, it) => sum + num(it.operatedQuantity), 0))
const inPlanTotal = computed(() => inDetails.value.reduce((sum, it) => sum + planQtyOf(it), 0))
const putawayTotal = computed(() => inDetails.value.reduce((sum, it) => sum + num(it.putawayQuantity), 0))
/** 全部出库明细是否已完成：未完成时不允许进入/操作上架 */
const allOutDone = computed(() => outDetails.value.every(it => num(it.operatedQuantity) >= planQtyOf(it)))
const unfinishedOutDetails = computed(() => outDetails.value.filter(it => remainPick(it) > 0))
const visibleDetails = computed(() => {
  if (!stockCodeFilter.value) {
    return unfinishedOutDetails.value
  }
  return unfinishedOutDetails.value.filter(it => splitStockCodes(it.stockCode).includes(stockCodeFilter.value))
})
const hasMore = computed(() => orders.value.length < total.value)
const stepTitle = computed(() => {
  if (view.value === 'list') return '移库单'
  return view.value === 'pick' ? '拣选' : '上架'
})

function num(value) {
  return Number(value || 0)
}

/** 计划数量：优先 planQuantity，缺省回退 quantity */
function planQtyOf(detail) {
  const plan = detail?.planQuantity
  return num(plan === null || plan === undefined || plan === '' ? detail?.quantity : plan)
}

function remainPick(detail) {
  return Math.max(planQtyOf(detail) - num(detail?.operatedQuantity), 0)
}

function remainPutaway(detail) {
  return Math.max(planQtyOf(detail) - num(detail?.putawayQuantity), 0)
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

/** 规格型号：优先规格尺寸，无规格时回退物料型号 */
function specModel(detail) {
  const spec = formatSpec(detail?.itemSku)
  return spec !== '-' ? spec : (detail?.item?.itemModel || '-')
}

function shortTime(value) {
  return value ? String(value).slice(0, 10) : '-'
}

function movementTypeLabel(order) {
  if (order.sourceWarehouseId === null || order.sourceWarehouseId === undefined
    || order.targetWarehouseId === null || order.targetWarehouseId === undefined) {
    return '移库'
  }
  return String(order.sourceWarehouseId) === String(order.targetWarehouseId) ? '同仓移库' : '跨仓移库'
}

function orderStatusKey(order) {
  if (Number(order.orderStatus) === 1) {
    return 'done'
  }
  const cache = progressCache[order.id]
  const operated = num(cache ? cache.operated : order.operatedQuantity)
  const putaway = num(cache ? cache.putaway : order.putawayQuantity)
  return operated > 0 || putaway > 0 ? 'doing' : 'pending'
}

function statusLabel(order) {
  const labels = { pending: '未移库', doing: '移库中', done: '已移库' }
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
    direction: it.direction === null || it.direction === undefined || it.direction === '' ? null : Number(it.direction),
    quantity: num(it.quantity),
    planQuantity: planQtyOf(it),
    operatedQuantity: num(it.operatedQuantity),
    putawayQuantity: num(it.putawayQuantity),
    stockCode: it.stockCode || '',
    targetStockCode: it.targetStockCode || ''
  }))
  return { ...(data || {}), details: detailList }
}

function updateProgress(order) {
  if (!order?.id) return
  const list = order.details || []
  progressCache[order.id] = {
    operated: list
      .filter(it => Number(it.direction) === 1)
      .reduce((sum, it) => sum + num(it.operatedQuantity), 0),
    putaway: list
      .filter(it => Number(it.direction) === 2)
      .reduce((sum, it) => sum + num(it.putawayQuantity), 0)
  }
}

/** 出库明细（direction=1）是否全部拣选完成 */
function isAllPicked(order) {
  const list = (order?.details || []).filter(it => Number(it.direction) === 1)
  return list.every(it => num(it.operatedQuantity) >= planQtyOf(it))
}

/** 入库明细（direction=2）是否全部上架完成 */
function isAllPutaway(order) {
  const list = (order?.details || []).filter(it => Number(it.direction) === 2)
  return list.length > 0 && list.every(it => num(it.putawayQuantity) >= planQtyOf(it))
}

async function loadList(reset = false) {
  if (listLoading.value) return
  if (reset) {
    query.pageNum = 1
    orders.value = []
  }
  listLoading.value = true
  try {
    const res = await listPadMovementOrders({ pageNum: query.pageNum, pageSize: query.pageSize })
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
    const res = await getMovementOrder(order.id)
    const data = normalizeOrder(res.data)
    currentOrder.value = data
    updateProgress(data)
    clearPickScan()
    resetPutawayState()
    putawayHint.value = '请扫描物料编码'
    if (isAllPicked(data) && !isAllPutaway(data)) {
      await enterPutaway()
      return
    }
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
  const res = await getMovementOrder(currentOrder.value.id)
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

function clearTask() {
  itemCodeInput.value = ''
  task.value = null
  pickQuantity.value = null
  scannedNotFound.value = false
}

function clearPickScan() {
  clearStockCodeFilter()
  clearTask()
}

function handleStockCodeScan() {
  const code = stockCodeInput.value.trim()
  if (!code) {
    stockCodeFilter.value = ''
    return
  }
  const matched = unfinishedOutDetails.value.filter(it => splitStockCodes(it.stockCode).includes(code))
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
  const candidates = unfinishedOutDetails.value.filter(it => {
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
  const remain = remainPick(detail)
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
    sourceWarehouseId: detail.sourceWarehouseId ?? currentOrder.value?.sourceWarehouseId,
    targetWarehouseId: detail.targetWarehouseId ?? currentOrder.value?.targetWarehouseId,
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
    await padMovementPick({
      id: currentOrder.value.id,
      orderNo: currentOrder.value.orderNo,
      sourceWarehouseId: currentOrder.value.sourceWarehouseId,
      targetWarehouseId: currentOrder.value.targetWarehouseId,
      details: [{
        id: task.value.detailId,
        skuId: task.value.skuId,
        quantity: qty,
        sourceWarehouseId: task.value.sourceWarehouseId,
        targetWarehouseId: task.value.targetWarehouseId,
        warehouseId: task.value.sourceWarehouseId,
        stockCode: task.value.stockCode
      }]
    })
    const updated = await refreshOrder()
    clearTask()
    if (isAllPicked(updated)) {
      ElMessage.success('拣选完成，请上架')
      await enterPutaway()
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
    await padMovementShortage({
      orderId: currentOrder.value.id,
      detailId: task.value.detailId
    })
    const updated = await refreshOrder()
    clearTask()
    if (isAllPicked(updated)) {
      ElMessage.success('拣选完成，请上架')
      await enterPutaway()
    } else {
      ElMessage.success('已标记缺货')
    }
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理（403 静默）
  } finally {
    shortageLoading.value = false
  }
}

function resetLocationState() {
  recommendSeq += 1
  recommendCode.value = ''
  locationOptions.value = []
  selectedStockCode.value = ''
  targetStockCode.value = ''
}

function resetPutawayState() {
  putawayItemCode.value = ''
  putawayTask.value = null
  putawayQuantity.value = ''
  putawayHint.value = ''
  putawayHintType.value = ''
  resetLocationState()
}

function resetPutawayScan() {
  resetPutawayState()
  putawayHint.value = '请扫描物料编码'
}

async function enterPutaway() {
  if (!currentOrder.value) return
  // 全部出库明细完成前不允许进入上架（与后端校验保持一致）
  if (!allOutDone.value) {
    ElMessage.warning('请先完成全部出库操作')
    return
  }
  view.value = 'putaway'
  clearPickScan()
  resetPutawayState()
  putawayHint.value = '请扫描物料编码'
  scrollTop()
  await nextTick()
  putawayItemInputRef.value?.focus?.()
}

async function loadRecommendLocations(detail) {
  const seq = ++recommendSeq
  recommendCode.value = ''
  locationOptions.value = []
  selectedStockCode.value = ''
  targetStockCode.value = ''
  try {
    const res = await recommendLocation({
      warehouseId: currentOrder.value?.targetWarehouseId,
      volume: detail?.itemSku?.volume
    })
    if (seq !== recommendSeq) return
    const rows = res.data || []
    locationOptions.value = rows
      .filter(it => it.stockCode)
      .map(it => ({ stockCode: it.stockCode, volume: it.volume }))
    const first = locationOptions.value[0]
    if (first) {
      recommendCode.value = first.stockCode
      targetStockCode.value = first.stockCode
      selectedStockCode.value = first.stockCode
    }
  } catch (e) {
    // 推荐失败时保持手工输入货位
  }
}

async function handlePutawayItemScan() {
  putawayTask.value = null
  putawayQuantity.value = ''
  putawayHint.value = ''
  putawayHintType.value = ''
  resetLocationState()

  // 出库未全部完成时不允许操作上架（与后端校验保持一致）
  if (!allOutDone.value) {
    putawayItemCode.value = ''
    putawayHint.value = '请先完成全部出库操作'
    putawayHintType.value = 'is-red'
    ElMessage.warning('请先完成全部出库操作')
    return
  }

  const code = putawayItemCode.value.trim()
  if (!code) {
    putawayHint.value = '请扫描物料编码'
    return
  }
  const candidates = inDetails.value.filter(
    it => String(it.item?.itemCode || '').toLowerCase() === code.toLowerCase()
  )
  if (!candidates.length) {
    putawayHint.value = '无上架任务'
    putawayHintType.value = 'is-gray'
    ElMessage.warning('无上架任务')
    return
  }
  const detail = candidates.find(it => remainPutaway(it) > 0)
  if (!detail) {
    putawayHint.value = isAllPutaway(currentOrder.value) ? '已完成全部上架任务' : '所选物料已上架完成'
    putawayHintType.value = 'is-red'
    return
  }
  const plan = planQtyOf(detail)
  const putaway = num(detail.putawayQuantity)
  putawayTask.value = {
    detailId: detail.id,
    skuId: detail.skuId,
    itemName: detail.item?.itemName || '未命名物料',
    spec: specModel(detail),
    plan,
    putaway,
    remain: Math.max(plan - putaway, 0)
  }
  putawayQuantity.value = String(putawayTask.value.remain)
  await loadRecommendLocations(detail)
}

function handleLocationSelect(code) {
  targetStockCode.value = code || ''
}

function syncSelectedLocation() {
  const code = targetStockCode.value.trim()
  selectedStockCode.value = locationOptions.value.some(it => it.stockCode === code) ? code : ''
}

async function confirmPutaway() {
  if (!putawayTask.value || submitting.value) return
  // 出库未全部完成时不允许提交上架（与后端校验保持一致）
  if (!allOutDone.value) {
    ElMessage.warning('请先完成全部出库操作')
    return
  }
  const qty = Number(putawayQuantity.value)
  if (!Number.isFinite(qty) || qty <= 0) {
    ElMessage.warning('请输入上架数量')
    return
  }
  if (qty > putawayTask.value.remain) {
    ElMessage.warning('上架数量不能大于待上架数量')
    return
  }
  const stockCode = targetStockCode.value.trim()
  if (!stockCode) {
    ElMessage.warning('请选择或输入货位编码')
    return
  }

  submitting.value = true
  try {
    await padMovementPutaway({
      id: currentOrder.value.id,
      orderNo: currentOrder.value.orderNo,
      sourceWarehouseId: currentOrder.value.sourceWarehouseId,
      targetWarehouseId: currentOrder.value.targetWarehouseId,
      details: [{
        id: putawayTask.value.detailId,
        skuId: putawayTask.value.skuId,
        quantity: qty,
        targetStockCode: stockCode,
        targetWarehouseId: currentOrder.value.targetWarehouseId,
        warehouseId: currentOrder.value.targetWarehouseId
      }]
    })
    const updated = await refreshOrder()
    resetPutawayState()
    if (isAllPutaway(updated)) {
      ElMessage.success('移库完成')
      await backToList()
    } else {
      ElMessage.success('上架成功')
      putawayHint.value = '请扫描物料编码'
      await nextTick()
      putawayItemInputRef.value?.focus?.()
    }
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理（403 静默）
  } finally {
    submitting.value = false
  }
}

async function backToList() {
  view.value = 'list'
  currentOrder.value = null
  clearPickScan()
  resetPutawayState()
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
.pad-page.pad-movement {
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
  min-height: 58px;
}

.info-row + .info-row {
  border-top: 1px solid #f0f2f5;
}

.info-label {
  flex: 0 0 84px;
  color: #606266;
  font-size: 15px;
}

.info-value {
  flex: 1;
  min-width: 0;
  color: #303133;
  font-size: 15px;
  word-break: break-all;
}

.qty-strong {
  color: #d9534f;
  font-size: 18px;
  font-weight: 700;
}

.recommend-value {
  color: #2f5fd0;
  font-weight: 600;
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

.btn-blue {
  --el-button-bg-color: #4a70d8;
  --el-button-border-color: #4a70d8;
  --el-button-hover-bg-color: #3b5fc4;
  --el-button-hover-border-color: #3b5fc4;
  --el-button-active-bg-color: #3454b0;
  --el-button-active-border-color: #3454b0;
}

.stage-action {
  margin-top: 14px;
}

.stage-action .btn-stage {
  width: 100%;
  height: 52px;
  border: 1px solid #4a70d8;
  border-radius: 8px;
  background: #fff;
  color: #4a70d8;
  font-size: 18px;
  letter-spacing: 2px;
}

.stage-action .btn-stage:active {
  background: #eef3fb;
}

.stage-action .btn-stage.is-disabled,
.stage-action .btn-stage:disabled {
  border-color: #dcdfe6;
  background: #f5f7fa;
  color: #a8abb2;
  cursor: not-allowed;
}

.stage-hint {
  margin-top: 8px;
  color: #d9534f;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
}

.putaway-hint {
  padding: 26px 0;
  color: #909399;
  font-size: 16px;
  text-align: center;
}

.putaway-hint.is-red {
  color: #d9534f;
  font-weight: 600;
}

.putaway-hint.is-gray {
  color: #909399;
}

.putaway-confirm {
  padding: 6px 0 14px;
}

.putaway-confirm .confirm-btn {
  width: 100%;
  height: 52px;
  border-radius: 8px;
  font-size: 18px;
  letter-spacing: 2px;
}.pad-footer {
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

.pad-page.pad-movement :deep(.el-input__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.pad-page.pad-movement :deep(.el-select__wrapper) {
  min-height: 44px;
  border-radius: 8px;
}

.pad-page.pad-movement :deep(.el-input__inner) {
  font-size: 16px;
}

.pad-page.pad-movement :deep(.el-button) {
  border-radius: 8px;
}
</style>
