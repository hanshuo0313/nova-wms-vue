<template>
  <WmsPage :row-count="movementDetailList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="移库单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入移库单号"
            clearable
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="仓库" prop="warehouseId">
          <el-select v-model="queryParams.warehouseId" placeholder="请选择仓库" filterable clearable>
            <el-option
              v-for="warehouse in wmsStore.warehouseList"
              :key="warehouse.id"
              :label="warehouse.warehouseName"
              :value="warehouse.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="移库状态" prop="orderStatus">
          <el-select v-model="queryParams.orderStatus" placeholder="全部" clearable>
            <el-option
              v-for="item in wms_movement_status"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </template>

    <el-table
      v-loading="loading"
      :data="movementDetailList"
      border
      height="100%"
      empty-text="暂无移库明细"
      cell-class-name="vertical-top-cell"
    >
      <el-table-column label="ID" width="130" align="center">
        <template #default="scope">
          <div class="wms-id-cell">
            <el-checkbox
              :model-value="isRowChecked(scope.row)"
              @change="val => toggleRow(scope.row, val)"
            />
            <span>{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="移库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="移库状态" align="center" width="100">
        <template #default="{ row }">
          <el-tag v-if="Number(row.orderStatus) === 2" type="info">草稿</el-tag>
          <dict-tag v-else :options="wms_movement_status" :value="row.orderStatus" />
        </template>
      </el-table-column>
      <el-table-column label="物料编码" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="物料名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemName || '-' }}</template>
      </el-table-column>
      <el-table-column label="规格" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">{{ formatSpec(row.itemSku) }}</template>
      </el-table-column>
      <el-table-column label="类型" align="center" width="90">
        <template #default="{ row }">{{ getDirectionLabel(row.direction) }}</template>
      </el-table-column>
      <el-table-column label="计划数量" align="right" width="110">
        <template #default="{ row }">
          <el-statistic :value="getPlanQuantity(row)" :precision="0" />
        </template>
      </el-table-column>
      <el-table-column label="实际数量" align="right" width="110">
        <template #default="{ row }">
          <el-statistic :value="getOperatedQuantity(row)" :precision="0" />
        </template>
      </el-table-column>
      <el-table-column label="货位编码" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ getStockCode(row) }}</template>
      </el-table-column>
      <el-table-column label="源仓库" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ Number(row.direction) === 2 ? '-' : getWarehouseName(row.sourceWarehouseId) }}</template>
      </el-table-column>
      <el-table-column label="目标仓库" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ Number(row.direction) === 1 ? '-' : getWarehouseName(row.targetWarehouseId) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" width="170" align="center">
        <template #default="{ row }">{{ parseTime(row.createTime) || '-' }}</template>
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
  </WmsPage>
</template>

<script setup name="MovementOrderDetail">
import { getCurrentInstance, onMounted, reactive, ref } from 'vue'
import { listMovementOrder } from '@/api/wms/movementOrder'
import { listMovementOrderDetail } from '@/api/wms/movementOrderDetail'
import WmsPage from '@/components/WmsPage/index.vue'
import { useWmsStore } from '@/store/modules/wms'

const { proxy } = getCurrentInstance()
const { wms_movement_status } = proxy.useDict('wms_movement_status')
const wmsStore = useWmsStore()

const movementDetailList = ref([])
const checkedRows = ref([])
const loading = ref(false)
const total = ref(0)
const queryRef = ref(null)

const queryParams = reactive({
  pageNum: 1,
  pageSize: 10,
  orderNo: undefined,
  warehouseId: undefined,
  orderStatus: undefined
})

const hasValue = (value) => value !== null && value !== undefined && value !== ''

/** 规格展示：长*宽*高/体积/重量，缺失用 - 占位，整体为空返回 - */
const formatSpec = (itemSku) => {
  if (!itemSku) return '-'
  const value = (v) => (v === null || v === undefined || v === '' ? '-' : v)
  const fields = [itemSku.length, itemSku.width, itemSku.height, itemSku.volume, itemSku.netWeight]
  if (fields.every((v) => v === null || v === undefined || v === '')) return '-'
  return `${value(itemSku.length)}*${value(itemSku.width)}*${value(itemSku.height)}/${value(itemSku.volume)}/${value(itemSku.netWeight)}`
}

const getWarehouseName = (warehouseId) => wmsStore.warehouseMap.get(String(warehouseId))?.warehouseName || '-'

/** 明细类型：1=出库 2=入库 */
const getDirectionLabel = (direction) => {
  if (Number(direction) === 1) return '出库'
  if (Number(direction) === 2) return '入库'
  return '-'
}

/** 计划数量：优先 planQuantity，兼容旧数据 quantity */
const getPlanQuantity = (row) => {
  const value = row?.planQuantity ?? row?.quantity
  return value === null || value === undefined || value === '' ? 0 : Number(value)
}

/** 实际数量：出库行取已拣数量，入库行取已上架数量 */
const getOperatedQuantity = (row) => {
  const value = Number(row?.direction) === 2 ? row?.putawayQuantity : row?.operatedQuantity
  return value === null || value === undefined || value === '' ? 0 : Number(value)
}

/** 货位编码：出库行取源货位，入库行优先取目标货位 */
const getStockCode = (row) => {
  const value = Number(row?.direction) === 2
    ? (row?.targetStockCode || row?.stockCode)
    : row?.stockCode
  return value || '-'
}

/** 复选框选中状态 */
function isRowChecked(row) {
  return checkedRows.value.some(r => r.id === row.id)
}

/** 切换行选中状态 */
function toggleRow(row, val) {
  if (val) {
    if (!isRowChecked(row)) checkedRows.value.push(row)
  } else {
    checkedRows.value = checkedRows.value.filter(r => r.id !== row.id)
  }
}

const hasFilter = () => hasValue(queryParams.orderNo?.trim()) || hasValue(queryParams.warehouseId) || hasValue(queryParams.orderStatus)

const uniqueOrderIds = (orders) => {
  return [...new Set(orders.map(order => order.id).filter(id => id !== null && id !== undefined))]
}

/** 按筛选条件先查主单，取得订单 id（明细接口仅支持 orderId 查询） */
async function resolveOrderIds() {
  const base = {
    orderNo: hasValue(queryParams.orderNo?.trim()) ? queryParams.orderNo.trim() : undefined,
    orderStatus: hasValue(queryParams.orderStatus) ? queryParams.orderStatus : undefined
  }
  const page = { pageNum: 1, pageSize: 9999 }
  if (hasValue(queryParams.warehouseId)) {
    // 仓库可能命中源仓库或目标仓库，需要分别查询后合并
    const [sourceRes, targetRes] = await Promise.all([
      listMovementOrder({ ...base, ...page, sourceWarehouseId: queryParams.warehouseId }),
      listMovementOrder({ ...base, ...page, targetWarehouseId: queryParams.warehouseId })
    ])
    return uniqueOrderIds([...(sourceRes.rows || []), ...(targetRes.rows || [])])
  }
  const res = await listMovementOrder({ ...base, ...page })
  return uniqueOrderIds(res.rows || [])
}

const toTime = (value) => {
  if (!value) return 0
  const time = new Date(String(value).replace(/-/g, '/')).getTime()
  return Number.isFinite(time) ? time : 0
}

const sortByCreateTime = (a, b) => {
  return (toTime(b.createTime) - toTime(a.createTime)) || (Number(b.id) || 0) - (Number(a.id) || 0)
}

/** 查询移库明细列表 */
async function getList() {
  loading.value = true
  checkedRows.value = []
  try {
    // 无筛选条件时直接分页查询全部明细
    if (!hasFilter()) {
      const res = await listMovementOrderDetail({ pageNum: queryParams.pageNum, pageSize: queryParams.pageSize })
      movementDetailList.value = res.rows || []
      total.value = res.total || 0
      return
    }

    const orderIds = await resolveOrderIds()
    if (!orderIds.length) {
      movementDetailList.value = []
      total.value = 0
      return
    }

    // 命中单个单号时直接按 orderId 分页
    if (orderIds.length === 1) {
      const res = await listMovementOrderDetail({ orderId: orderIds[0], pageNum: queryParams.pageNum, pageSize: queryParams.pageSize })
      movementDetailList.value = res.rows || []
      total.value = res.total || 0
      return
    }

    // 命中多个单号时合并明细后前端分页
    const res = await listMovementOrderDetail({ pageNum: 1, pageSize: 99999 })
    const idSet = new Set(orderIds)
    const all = (res.rows || []).filter(row => idSet.has(row.orderId)).sort(sortByCreateTime)
    total.value = all.length
    const start = (queryParams.pageNum - 1) * queryParams.pageSize
    movementDetailList.value = all.slice(start, start + queryParams.pageSize)
  } catch (e) {
    movementDetailList.value = []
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

onMounted(() => {
  if (!wmsStore.warehouseList.length) {
    wmsStore.getWarehouseList()
  }
  getList()
})
</script>

<style lang="scss">
.el-statistic__content {
  font-size: 14px;
}
.el-table .vertical-top-cell {
  vertical-align: top;
}
.sku-spec {
  line-height: 1.4;
}
</style>
