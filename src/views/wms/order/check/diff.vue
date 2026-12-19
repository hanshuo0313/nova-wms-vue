<template>
  <WmsPage :row-count="diffList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="差异单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入差异单号"
            clearable
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="queryParams.status" placeholder="全部" clearable>
            <el-option
              v-for="item in diffStatusOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="盘点单号" prop="checkOrderNo">
          <el-input
            v-model="queryParams.checkOrderNo"
            placeholder="请输入盘点单号"
            clearable
            @keyup.enter="handleQuery"
          />
        </el-form-item>
      </el-form>
    </template>

    <el-table
      v-loading="loading"
      :data="diffList"
      border
      height="100%"
      empty-text="暂无盘点差异单"
    >
      <el-table-column label="差异单号" prop="orderNo" min-width="170" show-overflow-tooltip />
      <el-table-column label="盘点单号" min-width="170" show-overflow-tooltip>
        <template #default="{ row }">{{ row.checkOrderNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="仓库" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ getWarehouseName(row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="差异合计" prop="totalDiff" align="right" width="120">
        <template #default="{ row }">{{ formatQuantity(row.totalDiff) }}</template>
      </el-table-column>
      <el-table-column label="状态" align="center" width="110">
        <template #default="{ row }">
          <el-tag :type="Number(row.status) === 1 ? 'success' : (Number(row.status) === 2 ? 'info' : 'warning')" disable-transitions>
            {{ getStatusLabel(row.status) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" width="170" align="center">
        <template #default="{ row }">{{ parseTime(row.createTime) || '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" align="center" class-name="small-padding fixed-width" fixed="right" min-width="241">
        <template #default="{ row }">
          <el-button link type="primary" @click="handleView(row)">查看</el-button>
          <el-button
            v-if="Number(row.status) === 0"
            link
            type="primary"
            :loading="confirmingId === row.id"
            @click="handleConfirm(row)"
            v-hasPermi="['wms:check:diffConfirm']" data-menu-id="2132">确认</el-button>
          <el-button
            v-if="Number(row.status) === 0"
            link
            type="danger"
            :loading="cancelingId === row.id"
            @click="handleCancel(row)"
            v-hasPermi="['wms:check:diffCancel']" data-menu-id="2133">取消</el-button>
        </template>
      </el-table-column>
    </el-table>

    <template #pagination>
      <pagination
        :total="total"
        v-model:page="queryParams.pageNum"
        v-model:limit="queryParams.pageSize"
        @pagination="getList"
      />
    </template>

    <el-drawer
      title="差异单详情"
      v-model="detailOpen"
      append-to-body
      size="900px"
      :close-on-click-modal="false"
    >
      <div v-loading="detailLoading">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="差异单号">{{ detailOrder.orderNo || '-' }}</el-descriptions-item>
          <el-descriptions-item label="盘点单号">{{ detailOrder.checkOrderNo || '-' }}</el-descriptions-item>
          <el-descriptions-item label="仓库">{{ getWarehouseName(detailOrder.warehouseId) }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag
              v-if="detailOrder.status !== null && detailOrder.status !== undefined"
              :type="Number(detailOrder.status) === 1 ? 'success' : 'warning'"
              disable-transitions
            >{{ getStatusLabel(detailOrder.status) }}</el-tag>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="差异合计">{{ formatQuantity(detailOrder.totalDiff) }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ parseTime(detailOrder.createTime) || '-' }}</el-descriptions-item>
          <el-descriptions-item label="备注" :span="2">{{ detailOrder.remark || '-' }}</el-descriptions-item>
        </el-descriptions>

        <el-table :data="detailDetails" border class="mt10" empty-text="暂无差异明细">
          <el-table-column label="序号" type="index" width="60" align="center" />
          <el-table-column label="物料编码" min-width="150" show-overflow-tooltip>
            <template #default="{ row }">{{ getItemCode(row) }}</template>
          </el-table-column>
          <el-table-column label="物料名称" min-width="180" show-overflow-tooltip>
            <template #default="{ row }">{{ getItemName(row) }}</template>
          </el-table-column>
          <el-table-column label="货位" min-width="130" show-overflow-tooltip>
            <template #default="{ row }">{{ row.stockCode || '-' }}</template>
          </el-table-column>
          <el-table-column label="账面数量" align="right" width="110">
            <template #default="{ row }">{{ formatQuantity(row.bookQuantity) }}</template>
          </el-table-column>
          <el-table-column label="盘点数量" align="right" width="110">
            <template #default="{ row }">{{ formatQuantity(row.checkQuantity) }}</template>
          </el-table-column>
          <el-table-column label="差异数量" align="right" width="110">
            <template #default="{ row }">
              <span v-if="Number(row.diffQuantity) > 0" class="diff-positive">+{{ formatQuantity(row.diffQuantity) }}</span>
              <span v-else-if="Number(row.diffQuantity) < 0" class="diff-negative">{{ formatQuantity(row.diffQuantity) }}</span>
              <span v-else>{{ formatQuantity(row.diffQuantity) }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>
    </el-drawer>
  </WmsPage>
</template>

<script setup name="CheckDiff">
import { getCurrentInstance, onMounted, reactive, ref } from 'vue'
import WmsPage from '@/components/WmsPage/index.vue'
import { useWmsStore } from '@/store/modules/wms'
import { listCheckOrder } from '@/api/wms/checkOrder'
import { getItemSku } from '@/api/wms/itemSku'
import { getItem } from '@/api/wms/item'
import { cancelCheckDiff, confirmCheckDiff, getCheckDiff, listCheckDiff } from '@/api/wms/checkDiff'

const { proxy } = getCurrentInstance()
const wmsStore = useWmsStore()

const diffList = ref([])
const loading = ref(false)
const total = ref(0)
const queryRef = ref(null)
const confirmingId = ref(null)
const cancelingId = ref(null)

const detailOpen = ref(false)
const detailLoading = ref(false)
const detailOrder = ref({})
const detailDetails = ref([])

// 差异单状态：0 待确认 / 1 已确认（后端暂无对应字典）
const diffStatusOptions = [
  { label: '待确认', value: 0 },
  { label: '已确认', value: 1 },
  { label: '已取消', value: 2 }
]

const queryParams = reactive({
  pageNum: 1,
  pageSize: 10,
  orderNo: undefined,
  status: undefined,
  checkOrderNo: undefined
})

const hasValue = (value) => value !== null && value !== undefined && value !== ''

/** 状态文案 */
function getStatusLabel(status) {
  const matched = diffStatusOptions.find(item => item.value === Number(status))
  return matched ? matched.label : '-'
}

/** 仓库名称 */
function getWarehouseName(warehouseId) {
  return wmsStore.warehouseMap.get(String(warehouseId))?.warehouseName || '-'
}

/** 数量展示：空值显示 -，最多两位小数并去掉末尾多余的 0 */
function formatQuantity(value) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  const number = Number(value)
  if (!Number.isFinite(number)) {
    return String(value)
  }
  return String(Number(number.toFixed(2)))
}

// ==================== 物料信息补全（skuId -> itemId -> 物料） ====================
const skuInfoMap = reactive(new Map())
const itemInfoMap = reactive(new Map())
const skuRequestCache = new Map()
const itemRequestCache = new Map()

function fetchSkuInfo(skuId) {
  const key = String(skuId)
  if (!skuRequestCache.has(key)) {
    skuRequestCache.set(key, getItemSku(skuId).then(res => res.data || null).catch(() => null))
  }
  return skuRequestCache.get(key)
}

function fetchItemInfo(itemId) {
  const key = String(itemId)
  if (!itemRequestCache.has(key)) {
    itemRequestCache.set(key, getItem(itemId).then(res => res.data || null).catch(() => null))
  }
  return itemRequestCache.get(key)
}

/** 按 skuId 补查 SKU，再按 SKU 的 itemId 补查物料；失败时静默降级为 - */
async function enrichDetails(details) {
  const skuIds = [...new Set(details.map(detail => detail.skuId).filter(id => id !== null && id !== undefined))]
  await Promise.all(skuIds.map(async skuId => {
    const key = String(skuId)
    if (!skuInfoMap.has(key)) {
      skuInfoMap.set(key, await fetchSkuInfo(skuId))
    }
  }))

  const itemIds = [...new Set(details.map(detail => {
    const sku = detail.skuId !== null && detail.skuId !== undefined ? skuInfoMap.get(String(detail.skuId)) : null
    return detail.itemId ?? sku?.itemId
  }).filter(id => id !== null && id !== undefined))]
  await Promise.all(itemIds.map(async itemId => {
    const key = String(itemId)
    if (!itemInfoMap.has(key)) {
      itemInfoMap.set(key, await fetchItemInfo(itemId))
    }
  }))
}

function getSkuInfo(row) {
  return row.skuId !== null && row.skuId !== undefined ? skuInfoMap.get(String(row.skuId)) : null
}

/** 物料编码：优先物料编码，其次 SKU 编码 */
function getItemCode(row) {
  const sku = getSkuInfo(row)
  const itemId = row.itemId ?? sku?.itemId
  const item = itemId !== null && itemId !== undefined ? itemInfoMap.get(String(itemId)) : null
  return item?.itemCode || sku?.skuCode || '-'
}

/** 物料名称：优先物料名称，其次规格名称 */
function getItemName(row) {
  const sku = getSkuInfo(row)
  const itemId = row.itemId ?? sku?.itemId
  const item = itemId !== null && itemId !== undefined ? itemInfoMap.get(String(itemId)) : null
  return item?.itemName || sku?.skuName || '-'
}

// ==================== 列表查询 ====================

/**
 * 差异单列表接口只支持 checkOrderId，盘点单号需先通过盘点单列表转换为 id
 * @returns {Promise<number|undefined|null>} undefined 表示未按盘点单筛选，null 表示未匹配到盘点单
 */
async function resolveCheckOrderId() {
  const keyword = (queryParams.checkOrderNo || '').trim()
  if (!keyword) {
    return undefined
  }
  try {
    const res = await listCheckOrder({ orderNo: keyword, pageNum: 1, pageSize: 20 })
    const rows = res.rows || []
    const matched = rows.find(order => order.orderNo === keyword)
      || rows.find(order => String(order.orderNo || '').includes(keyword))
    if (matched && matched.id !== null && matched.id !== undefined) {
      return matched.id
    }
  } catch (e) {
    // 查询盘点单失败时继续尝试按 id 处理
  }
  if (/^\d+$/.test(keyword)) {
    return Number(keyword)
  }
  proxy.$modal.msgWarning('未找到盘点单号为【' + keyword + '】的盘点单')
  return null
}

/** 查询差异单列表 */
async function getList() {
  loading.value = true
  try {
    const checkOrderId = await resolveCheckOrderId()
    if (checkOrderId === null) {
      diffList.value = []
      total.value = 0
      return
    }
    const orderNo = (queryParams.orderNo || '').trim()
    const res = await listCheckDiff({
      orderNo: orderNo || undefined,
      status: hasValue(queryParams.status) ? queryParams.status : undefined,
      checkOrderId,
      pageNum: queryParams.pageNum,
      pageSize: queryParams.pageSize
    })
    diffList.value = res.rows || []
    total.value = res.total || 0
  } catch (e) {
    diffList.value = []
    total.value = 0
  } finally {
    loading.value = false
  }
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.pageNum = 1
  getList()
}

/** 重置按钮操作 */
function resetQuery() {
  proxy.resetForm('queryRef')
  handleQuery()
}

// ==================== 查看 / 确认 ====================

/** 加载差异单详情 */
let detailRequestId = 0
async function loadDetail(id) {
  const requestId = ++detailRequestId
  detailLoading.value = true
  try {
    const res = await getCheckDiff(id)
    if (requestId !== detailRequestId) return
    const data = res.data || {}
    detailOrder.value = data.order || {}
    detailDetails.value = (data.details || []).map(detail => ({ ...detail }))
    enrichDetails(detailDetails.value)
  } catch (e) {
    if (requestId !== detailRequestId) return
    detailOrder.value = {}
    detailDetails.value = []
  } finally {
    if (requestId === detailRequestId) {
      detailLoading.value = false
    }
  }
}

/** 查看详情 */
function handleView(row) {
  detailOpen.value = true
  loadDetail(row.id)
}

/** 确认差异单：确认后才把差异写入库存 */
function handleCancel(row) {
  proxy.$modal.confirm('取消差异单【' + row.orderNo + '】吗？取消后不调整库存。').then(() => {
    cancelingId.value = row.id
    return cancelCheckDiff(row.id)
  }).then(() => {
    proxy.$modal.msgSuccess('已取消')
    getList()
  }).catch(() => {}).finally(() => { cancelingId.value = null })
}

function handleConfirm(row) {
  proxy.$modal.confirm('确认差异单【' + row.orderNo + '】吗？确认后将按盘点数量更新库存。').then(() => {
    confirmingId.value = row.id
    return confirmCheckDiff(row.id)
  }).then(() => {
    proxy.$modal.msgSuccess('确认成功')
    if (detailOpen.value && String(detailOrder.value.id) === String(row.id)) {
      loadDetail(row.id)
    }
    getList()
  }).catch(() => {
    // 取消或请求失败（请求失败提示由拦截器统一处理）
  }).finally(() => {
    confirmingId.value = null
  })
}

onMounted(() => {
  if (!wmsStore.warehouseList.length) {
    wmsStore.getWarehouseList()
  }
  getList()
})
</script>

<style lang="scss" scoped>
/* 差异数量：正数红色、负数绿色 */
.diff-positive {
  color: #f56c6c;
}
.diff-negative {
  color: #67c23a;
}
</style>
