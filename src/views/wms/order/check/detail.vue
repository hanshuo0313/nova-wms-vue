<template>
  <WmsPage :row-count="checkDetailList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="盘库单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入盘库单号"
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
        <el-form-item label="盘点方式" prop="checkType">
          <el-select v-model="queryParams.checkType" placeholder="全部" clearable>
            <el-option
              v-for="item in wms_check_type"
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
      :data="checkDetailList"
      border
      height="100%"
      empty-text="暂无盘点明细"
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
      <el-table-column label="盘库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="盘点方式" align="center" width="110">
        <template #default="{ row }">
          <dict-tag v-if="row.orderType !== null && row.orderType !== undefined" :options="wms_check_type" :value="row.orderType" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="盘库状态" align="center" width="100">
        <template #default="{ row }">
          <dict-tag :options="wms_check_status" :value="row.orderStatus" />
        </template>
      </el-table-column>
      <el-table-column label="盘点状态" align="center" width="110">
        <template #default="{ row }">
          <el-tag :type="isChecked(row) ? 'success' : 'info'" disable-transitions>
            {{ isChecked(row) ? '已盘点' : '未盘点' }}
          </el-tag>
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
      <el-table-column label="货位编码" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.stockCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="账面库存" prop="quantity" align="right" width="110">
        <template #default="{ row }">
          <el-statistic :value="Number(row.quantity)" :precision="0" />
        </template>
      </el-table-column>
      <el-table-column label="盘点数量" prop="checkQuantity" align="right" width="110">
        <template #default="{ row }">
          <el-statistic
            v-if="isChecked(row) && hasValue(row.checkQuantity)"
            :value="Number(row.checkQuantity)"
            :precision="0"
          />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="盈亏" align="right" width="110">
        <template #default="{ row }">
          <span v-if="!isChecked(row) || !hasValue(row.checkQuantity)">-</span>
          <span v-else-if="getDiffQuantity(row) > 0" class="diff-positive">+{{ formatDiffQuantity(row) }}</span>
          <span v-else-if="getDiffQuantity(row) < 0" class="diff-negative">{{ formatDiffQuantity(row) }}</span>
          <span v-else>0</span>
        </template>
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

<script setup name="CheckOrderDetailList">
import { getCurrentInstance, onMounted, reactive, ref } from 'vue'
import { listCheckOrder } from '@/api/wms/checkOrder'
import { listCheckOrderDetail } from '@/api/wms/checkOrderDetail'
import WmsPage from '@/components/WmsPage/index.vue'
import { useWmsStore } from '@/store/modules/wms'

const { proxy } = getCurrentInstance()
const { wms_check_status, wms_check_type } = proxy.useDict('wms_check_status', 'wms_check_type')
const wmsStore = useWmsStore()

const checkDetailList = ref([])
const checkedRows = ref([])
const loading = ref(false)
const total = ref(0)
const queryRef = ref(null)

const queryParams = reactive({
  pageNum: 1,
  pageSize: 10,
  orderNo: undefined,
  warehouseId: undefined,
  checkType: undefined
})

const hasValue = (value) => value !== null && value !== undefined && value !== ''

/** 是否已盘点（checked=1） */
const isChecked = (row) => Number(row?.checked) === 1

/** 盈亏数 = 盘点数量 - 账面库存 */
const getDiffQuantity = (row) => Number(row?.checkQuantity ?? 0) - Number(row?.quantity ?? 0)

/** 盈亏数展示：最多两位小数，去掉末尾多余的 0 */
const formatDiffQuantity = (row) => {
  const number = getDiffQuantity(row)
  if (!Number.isFinite(number)) return '-'
  return String(Number(number.toFixed(2)))
}

/** 规格展示：长*宽*高/体积/重量，缺失用 - 占位，整体为空返回 - */
const formatSpec = (itemSku) => {
  if (!itemSku) return '-'
  const value = (v) => (v === null || v === undefined || v === '' ? '-' : v)
  const fields = [itemSku.length, itemSku.width, itemSku.height, itemSku.volume, itemSku.netWeight]
  if (fields.every((v) => v === null || v === undefined || v === '')) return '-'
  return `${value(itemSku.length)}*${value(itemSku.width)}*${value(itemSku.height)}/${value(itemSku.volume)}/${value(itemSku.netWeight)}`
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

// 明细接口仅支持 orderId / warehouseId，单号与盘点方式需先通过主单转换
const hasOrderFilter = () => hasValue(queryParams.orderNo?.trim()) || hasValue(queryParams.checkType)

const uniqueOrderIds = (orders) => {
  return [...new Set(orders.map(order => order.id).filter(id => id !== null && id !== undefined))]
}

/** 按筛选条件先查主单，取得订单 id */
async function resolveOrderIds() {
  const res = await listCheckOrder({
    orderNo: hasValue(queryParams.orderNo?.trim()) ? queryParams.orderNo.trim() : undefined,
    checkType: hasValue(queryParams.checkType) ? queryParams.checkType : undefined,
    warehouseId: hasValue(queryParams.warehouseId) ? queryParams.warehouseId : undefined,
    pageNum: 1,
    pageSize: 9999
  })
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

/** 查询盘点明细列表 */
async function getList() {
  loading.value = true
  checkedRows.value = []
  const warehouseId = hasValue(queryParams.warehouseId) ? queryParams.warehouseId : undefined
  try {
    // 单号/盘点方式以外的条件可直接由明细接口过滤
    if (!hasOrderFilter()) {
      const res = await listCheckOrderDetail({ warehouseId, pageNum: queryParams.pageNum, pageSize: queryParams.pageSize })
      checkDetailList.value = res.rows || []
      total.value = res.total || 0
      return
    }

    const orderIds = await resolveOrderIds()
    if (!orderIds.length) {
      checkDetailList.value = []
      total.value = 0
      return
    }

    // 命中单个单号时直接按 orderId 分页
    if (orderIds.length === 1) {
      const res = await listCheckOrderDetail({ orderId: orderIds[0], warehouseId, pageNum: queryParams.pageNum, pageSize: queryParams.pageSize })
      checkDetailList.value = res.rows || []
      total.value = res.total || 0
      return
    }

    // 命中多个单号时合并明细后前端分页
    const res = await listCheckOrderDetail({ warehouseId, pageNum: 1, pageSize: 99999 })
    const idSet = new Set(orderIds)
    const all = (res.rows || []).filter(row => idSet.has(row.orderId)).sort(sortByCreateTime)
    total.value = all.length
    const start = (queryParams.pageNum - 1) * queryParams.pageSize
    checkDetailList.value = all.slice(start, start + queryParams.pageSize)
  } catch (e) {
    checkDetailList.value = []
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
/* 盈亏：正数红色、负数绿色 */
.diff-positive {
  color: #f56c6c;
}
.diff-negative {
  color: #67c23a;
}
</style>
