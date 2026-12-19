<template>
  <WmsPage :row-count="returnList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="80px">
        <el-form-item label="退货单号" prop="orderNo">
          <el-input v-model="queryParams.orderNo" placeholder="请输入退货单号" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="状态" prop="orderStatus">
          <el-select v-model="queryParams.orderStatus" placeholder="全部" clearable>
            <el-option
              v-for="dict in wms_return_status"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="退货类型" prop="returnType">
          <el-select v-model="queryParams.returnType" placeholder="全部" clearable>
            <el-option
              v-for="item in returnTypeOptions"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="仓库" prop="warehouseId">
          <el-select v-model="queryParams.warehouseId" placeholder="全部" clearable filterable>
            <el-option
              v-for="warehouse in wmsStore.warehouseList"
              :key="warehouse.id"
              :label="warehouse.warehouseName"
              :value="warehouse.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button type="primary" plain icon="Plus" @click="handleAdd" v-hasPermi="['wms:return:add']" data-menu-id="2021">新增</el-button>
    </template>

    <el-table v-loading="loading" :data="returnList" border height="100%" empty-text="暂无退货单">
      <el-table-column label="ID" width="130" align="center">
        <template #header>
          <div class="wms-id-cell">
            <el-checkbox :model-value="isAllChecked" :indeterminate="isIndeterminate" @change="toggleAll" />
            <span>ID</span>
          </div>
        </template>
        <template #default="scope">
          <div class="wms-id-cell">
            <el-checkbox :model-value="isRowChecked(scope.row)" @change="val => toggleRow(scope.row, val)" />
            <span>{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="退货单号" prop="orderNo" min-width="190" show-overflow-tooltip>
        <template #default="{ row }">
          <el-link type="primary" :underline="false" title="点击查看详情" @click="handleDetail(row)">{{ row.orderNo }}</el-link>
        </template>
      </el-table-column>
      <el-table-column label="关联采购单号" prop="purchaseOrderNo" min-width="190" show-overflow-tooltip />
      <el-table-column label="退货类型" width="120" align="center">
        <template #default="{ row }">
          <el-tag
            v-if="row.returnType !== null && row.returnType !== undefined && row.returnType !== ''"
            :type="returnTypeTagType(row.returnType)"
            effect="light"
          >
            {{ returnTypeLabel(row.returnType) }}
          </el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="仓库" width="140" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.warehouseId ? (wmsStore.warehouseMap.get(String(row.warehouseId))?.warehouseName || '-') : '-' }}
        </template>
      </el-table-column>
      <el-table-column label="状态" prop="orderStatus" width="100" align="center">
        <template #default="{ row }">
          <dict-tag :options="wms_return_status" :value="row.orderStatus" />
        </template>
      </el-table-column>
      <el-table-column label="退货总数量" prop="totalQuantity" width="120" align="right">
        <template #default="{ row }">{{ formatQuantity(row.totalQuantity) }}</template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="180" show-overflow-tooltip />
      <el-table-column label="创建时间" prop="createTime" width="170" />
      <el-table-column label="更新时间" prop="updateTime" width="170" />
      <el-table-column label="操作" align="left" class-name="small-padding fixed-width" fixed="right" min-width="241">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            icon="View"
            @click="handleDetail(row)">查看</el-button>
          <el-button
            link
            type="primary"
            icon="Edit"
            :disabled="row.orderStatus !== 0"
            @click="handleUpdate(row)"
            v-hasPermi="['wms:return:edit']" data-menu-id="2022">修改</el-button>
          <el-button
            link
            type="danger"
            icon="Delete"
            :disabled="row.orderStatus === 1"
            @click="handleDelete(row)"
            v-hasPermi="['wms:return:remove']" data-menu-id="2023">删除</el-button>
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

    <!-- 新增 / 修改退货单 -->
    <el-drawer :title="title" v-model="open" append-to-body size="70%" :close-on-click-modal="false">
      <el-form ref="returnRef" :model="form" :rules="rules" label-width="100px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="退货单号" prop="orderNo">
              <el-input v-model="form.orderNo" placeholder="新增时自动生成" disabled />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="关联采购单" prop="purchaseOrderId">
              <el-select
                v-model="form.purchaseOrderId"
                placeholder="请选择已完成的采购单"
                filterable
                :disabled="!!form.id"
                style="width: 100%"
                @change="handlePurchaseOrderChange"
              >
                <el-option
                  v-for="order in purchaseOptions"
                  :key="order.id"
                  :label="order.orderNo + '（' + purchaseStatusLabel(order.orderStatus) + '）'"
                  :value="order.id"
                />
                <el-option
                  v-if="form.purchaseOrderId && !purchaseOptions.some(order => String(order.id) === String(form.purchaseOrderId))"
                  :label="(form.purchaseOrderNo || form.purchaseOrderId) + '（当前关联）'"
                  :value="form.purchaseOrderId"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="仓库" prop="warehouseId">
              <el-select v-model="form.warehouseId" placeholder="请选择仓库" filterable style="width: 100%">
                <el-option
                  v-for="warehouse in wmsStore.warehouseList"
                  :key="warehouse.id"
                  :label="warehouse.warehouseName"
                  :value="warehouse.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="退货总数量">
              <el-input :model-value="totalReturnQuantity" disabled />
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="退货类型" prop="returnType">
              <el-select v-model="form.returnType" placeholder="请选择退货类型" style="width: 100%" @change="handleReturnTypeChange">
                <el-option
                  v-for="item in returnTypeOptions"
                  :key="item.value"
                  :label="item.label"
                  :value="item.value"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-alert
          v-if="Number(form.returnType) === 1"
          title="仅可退该采购单对应的不良品库存；其他退货按批次先进先出配货"
          type="warning"
          :closable="false"
          show-icon
          style="margin-bottom: 12px"
        />
        <el-form-item label="备注" prop="remark">
          <el-input
            v-model="form.remark"
            type="textarea"
            :rows="2"
            maxlength="200"
            show-word-limit
            placeholder="请输入备注"
          />
        </el-form-item>
      </el-form>

      <div class="detail-toolbar">
        <span class="detail-summary">
          可退明细 {{ form.details.length }} 条，退货总数量：{{ totalReturnQuantity }}
          <span class="detail-tip">（退货数量可修改，不能超过可退数量；填写 0 表示该物料不退货）</span>
        </span>
      </div>

      <el-table
        :data="form.details"
        border
        size="small"
        v-loading="detailLoading"
        empty-text="请选择关联采购单以加载可退明细"
      >
        <el-table-column label="物料编码" prop="itemCode" min-width="150" show-overflow-tooltip />
        <el-table-column label="物料名称" prop="itemName" min-width="180" show-overflow-tooltip />
        <el-table-column label="供应商" prop="supplierName" min-width="150" show-overflow-tooltip />
        <el-table-column label="批次" width="130" show-overflow-tooltip>
          <template #default="{ row }">{{ row.batchNo || '-' }}</template>
        </el-table-column>
        <el-table-column label="实收数量" width="110" align="right">
          <template #default="{ row }">{{ formatQuantity(row.receivedQuantity) }}</template>
        </el-table-column>
        <el-table-column label="可退数量" width="110" align="right">
          <template #default="{ row }">{{ formatQuantity(row.maxQuantity) }}</template>
        </el-table-column>
        <el-table-column label="退货数量" width="170" align="center">
          <template #default="{ row }">
            <el-input-number
              v-model="row.returnQuantity"
              :min="0"
              :max="Number(row.maxQuantity) || 0"
              :precision="0"
              :step="1"
              controls-position="right"
              style="width: 100%"
            />
          </template>
        </el-table-column>
        <el-table-column label="备注/不合格原因" min-width="200" show-overflow-tooltip>
          <template #default="{ row }">{{ row.remark || '-' }}</template>
        </el-table-column>
      </el-table>

      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="buttonLoading" type="primary" @click="submitForm">保存</el-button>
          <el-button @click="cancel">取 消</el-button>
        </div>
      </template>
    </el-drawer>

    <!-- 退货单详情 -->
    <el-drawer title="退货单详情" v-model="detailOpen" append-to-body size="900px">
      <div v-loading="detailDrawerLoading">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="退货单号">{{ detailData.orderNo || '-' }}</el-descriptions-item>
          <el-descriptions-item label="关联采购单号">{{ detailData.purchaseOrderNo || '-' }}</el-descriptions-item>
          <el-descriptions-item label="退货类型">
            <el-tag
              v-if="detailData.returnType !== null && detailData.returnType !== undefined && detailData.returnType !== ''"
              :type="returnTypeTagType(detailData.returnType)"
              effect="light"
            >
              {{ returnTypeLabel(detailData.returnType) }}
            </el-tag>
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="状态">
            <dict-tag
              v-if="detailData.orderStatus !== null && detailData.orderStatus !== undefined"
              :options="wms_return_status"
              :value="detailData.orderStatus"
            />
            <span v-else>-</span>
          </el-descriptions-item>
          <el-descriptions-item label="退货总数量">{{ formatDetailQuantity(detailData.totalQuantity) }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ detailData.createTime || '-' }}</el-descriptions-item>
          <el-descriptions-item label="备注">{{ detailData.remark || '-' }}</el-descriptions-item>
        </el-descriptions>
        <el-table :data="detailData.details || []" border class="mt10" empty-text="暂无退货明细">
          <el-table-column label="序号" type="index" width="60" align="center" />
          <el-table-column label="物料编码" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">{{ row.item?.itemCode || row.itemCode || '-' }}</template>
          </el-table-column>
          <el-table-column label="物料名称" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.item?.itemName || row.itemName || '-' }}</template>
          </el-table-column>
          <el-table-column label="规格" min-width="200" show-overflow-tooltip>
            <template #default="{ row }">{{ formatSpec(row.itemSku) }}</template>
          </el-table-column>
          <el-table-column label="退货数量" width="100" align="right">
            <template #default="{ row }">{{ formatDetailQuantity(row.returnQuantity) }}</template>
          </el-table-column>
          <el-table-column label="实收数量" width="100" align="right">
            <template #default="{ row }">{{ formatDetailQuantity(row.actualQuantity ?? row.receivedQuantity) }}</template>
          </el-table-column>
          <el-table-column label="可退数量" width="100" align="right">
            <template #default="{ row }">{{ formatDetailQuantity(row.maxQuantity) }}</template>
          </el-table-column>
          <el-table-column label="备注" min-width="140" show-overflow-tooltip>
            <template #default="{ row }">{{ row.remark || '-' }}</template>
          </el-table-column>
        </el-table>
      </div>
    </el-drawer>
  </WmsPage>
</template>

<script setup name="ReturnOrder">
import { computed, getCurrentInstance, reactive, ref, toRefs } from 'vue'
import WmsPage from '@/components/WmsPage/index.vue'
import { useWmsStore } from '@/store/modules/wms'
import { listPurchaseOrder } from '@/api/wms/purchaseOrder'
import { getItemSku } from '@/api/wms/itemSku'
import { formatSpec } from '@/utils/spec'
import {
  addReturnOrder,
  delReturnOrder,
  generateReturnOrderNo,
  getReturnOrder,
  listAvailableReturnDetail,
  listReturnOrder,
  updateReturnOrder
} from '@/api/wms/returnOrder'

const { proxy } = getCurrentInstance()
const { wms_return_status, wms_purchase_status } = proxy.useDict('wms_return_status', 'wms_purchase_status')
const wmsStore = useWmsStore()

const returnList = ref([])
const checkedRows = ref([])
const open = ref(false)
const loading = ref(true)
const detailLoading = ref(false)
const detailOpen = ref(false)
const detailDrawerLoading = ref(false)
const detailData = ref({})
const buttonLoading = ref(false)
const total = ref(0)
const title = ref('')
const purchaseOptions = ref([])
const returnRef = ref(null)

/** 退货类型：1 不良品退货，2 其他退货（默认 2） */
const returnTypeOptions = [
  { value: 1, label: '不良品退货', tagType: 'danger' },
  { value: 2, label: '其他退货', tagType: 'info' }
]

/** 退货类型文案 */
function returnTypeLabel(value) {
  const matched = returnTypeOptions.find(item => item.value === Number(value))
  return matched ? matched.label : '-'
}

/** 退货类型标签颜色 */
function returnTypeTagType(value) {
  const matched = returnTypeOptions.find(item => item.value === Number(value))
  return matched ? matched.tagType : 'info'
}

const data = reactive({
  form: {
    id: null,
    orderNo: undefined,
    purchaseOrderId: undefined,
    purchaseOrderNo: undefined,
    returnType: 2,
    warehouseId: undefined,
    remark: undefined,
    details: []
  },
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    orderNo: undefined,
    orderStatus: undefined
  },
  rules: {
    orderNo: [{ required: true, message: '退货单号不能为空', trigger: 'blur' }],
    purchaseOrderId: [{ required: true, message: '请选择关联采购单', trigger: ['blur', 'change'] }],
    returnType: [{ required: true, message: '请选择退货类型', trigger: ['blur', 'change'] }],
    warehouseId: [{ required: true, message: '请选择仓库', trigger: ['blur', 'change'] }]
  }
})

const { queryParams, form, rules } = toRefs(data)

const totalReturnQuantity = computed(() => {
  return (form.value.details || []).reduce((sum, detail) => {
    const quantity = Number(detail.returnQuantity)
    return sum + (Number.isNaN(quantity) ? 0 : quantity)
  }, 0)
})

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
/** 表头全选 */
const isAllChecked = computed(() => returnList.value.length > 0 && returnList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    returnList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !returnList.value.some(x => x.id === r.id));
  }
}

/** 查询退货单列表 */
function getList() {
  checkedRows.value = []
  loading.value = true
  listReturnOrder(buildQuery()).then(response => {
    returnList.value = response.rows || []
    total.value = response.total || 0
  }).finally(() => {
    loading.value = false
  })
}

/** 过滤空查询条件，避免后端类型转换异常 */
function buildQuery() {
  const query = { ...queryParams.value }
  if (!query.orderNo) {
    delete query.orderNo
  }
  if (query.orderStatus === '' || query.orderStatus === null || query.orderStatus === undefined) {
    delete query.orderStatus
  }
  if (query.returnType === '' || query.returnType === null || query.returnType === undefined) {
    delete query.returnType
  }
  return query
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.value.pageNum = 1
  getList()
}

/** 重置按钮操作 */
function resetQuery() {
  proxy.resetForm('queryRef')
  handleQuery()
}

/** 表单重置 */
function reset() {
  form.value = {
    id: null,
    orderNo: undefined,
    purchaseOrderId: undefined,
    purchaseOrderNo: undefined,
    returnType: 2,
    warehouseId: undefined,
    remark: undefined,
    details: []
  }
  if (returnRef.value) {
    returnRef.value.resetFields()
  }
}

/** 取消 */
function cancel() {
  open.value = false
  reset()
}

/** 加载仓库下拉（使用 store 中缓存的仓库列表） */
function loadWarehouseOptions() {
  if (wmsStore.warehouseList.length) {
    return Promise.resolve()
  }
  wmsStore.getWarehouseList()
  return Promise.resolve()
}

/** 加载可关联的采购单（已完成 / 已关闭） */
function loadPurchaseOptions() {
  const safeList = status => listPurchaseOrder({
    pageNum: 1,
    pageSize: 1000,
    orderStatus: status
  }).catch(() => ({ rows: [] }))
  return Promise.all([safeList(2), safeList(3)]).then(results => {
    const merged = []
    const seen = new Set()
    results.forEach(response => {
      (response.rows || []).forEach(order => {
        if (!seen.has(String(order.id))) {
          seen.add(String(order.id))
          merged.push(order)
        }
      })
    })
    purchaseOptions.value = merged
  })
}

/** 采购单状态文案 */
function purchaseStatusLabel(orderStatus) {
  return proxy.selectDictLabel(wms_purchase_status.value, orderStatus)
}

/** 新增按钮操作 */
function handleAdd() {
  reset()
  open.value = true
  title.value = '新增退货单'
  loadWarehouseOptions()
  loadPurchaseOptions()
  generateReturnOrderNo().then(response => {
    form.value.orderNo = response.data
  }).catch(() => {
  })
}

/** 切换退货类型：重新加载对应类型的可退明细 */
function handleReturnTypeChange() {
  if (form.value.purchaseOrderId) {
    handlePurchaseOrderChange(form.value.purchaseOrderId)
  }
}

/** 切换关联采购单，加载可退明细 */
function handlePurchaseOrderChange(purchaseOrderId) {  form.value.details = []
  const order = purchaseOptions.value.find(item => String(item.id) === String(purchaseOrderId))
  form.value.purchaseOrderNo = order?.orderNo || undefined
  if (!purchaseOrderId) {
    return
  }
  detailLoading.value = true
  listAvailableReturnDetail(purchaseOrderId, form.value.returnType).then(response => {
    form.value.details = (response.data || []).map(detail => {
      const maxQuantity = Number(detail.maxQuantity) || 0
      return {
        purchaseDetailId: detail.purchaseDetailId,
        skuId: detail.skuId,
        itemCode: detail.itemCode || '',
        itemName: detail.itemName || '',
        supplierName: detail.supplierName || '',
        batchNo: detail.batchNo || '',
        remark: detail.remark || '',
        receivedQuantity: Number(detail.receivedQuantity) || 0,
        maxQuantity,
        returnQuantity: Number(detail.returnQuantity) || maxQuantity
      }
    })
    if (!form.value.details.length) {
      proxy.$modal.msgWarning('该采购单暂无可退明细')
    }
  }).finally(() => {
    detailLoading.value = false
  })
}

/** 修改按钮操作 */
async function handleUpdate(row) {
  reset()
  open.value = true
  title.value = '修改退货单'
  await Promise.all([loadWarehouseOptions(), loadPurchaseOptions()])
  detailLoading.value = true
  try {
    const response = await getReturnOrder(row.id)
    const order = response.data || {}
    form.value.id = order.id
    form.value.orderNo = order.orderNo
    form.value.purchaseOrderId = order.purchaseOrderId
    form.value.purchaseOrderNo = order.purchaseOrderNo
    form.value.returnType = order.returnType === null || order.returnType === undefined ? 2 : Number(order.returnType)
    form.value.warehouseId = order.warehouseId
    form.value.remark = order.remark

    const availableResponse = await listAvailableReturnDetail(order.purchaseOrderId, order.returnType)
    const availableMap = new Map()
    ;(availableResponse.data || []).forEach(detail => {
      availableMap.set(String(detail.purchaseDetailId), detail)
    })
    form.value.details = (order.details || []).map(detail => {
      const available = availableMap.get(String(detail.purchaseDetailId))
      const savedQuantity = Number(detail.returnQuantity) || 0
      return {
        purchaseDetailId: detail.purchaseDetailId,
        skuId: detail.skuId,
        itemCode: detail.itemCode || available?.itemCode || '',
        itemName: detail.itemName || available?.itemName || '',
        supplierName: detail.supplierName || available?.supplierName || '',
        batchNo: available?.batchNo || detail.batchNo || '',
        remark: available?.remark || detail.remark || '',
        receivedQuantity: available ? Number(available.receivedQuantity) || 0 : savedQuantity,
        // 可退明细接口会把本单已退数量计入已退数量，编辑时加回本单数量，避免可退数量偏小
        maxQuantity: available ? (Number(available.maxQuantity) || 0) + savedQuantity : savedQuantity,
        returnQuantity: savedQuantity
      }
    })
  } catch (error) {
    open.value = false
  } finally {
    detailLoading.value = false
  }
}

/** 提交 */
function submitForm() {
  if (!returnRef.value) {
    return
  }
  returnRef.value.validate(valid => {
    if (!valid) {
      return
    }
    if (!form.value.purchaseOrderId) {
      proxy.$modal.msgWarning('请选择关联采购单')
      return
    }
    if (form.value.warehouseId === null || form.value.warehouseId === undefined || form.value.warehouseId === '') {
      proxy.$modal.msgWarning('请选择仓库')
      return
    }
    const details = (form.value.details || []).filter(detail => Number(detail.returnQuantity) > 0)
    if (!details.length) {
      proxy.$modal.msgWarning('请填写退货数量')
      return
    }
    const invalidDetail = details.find(detail => Number(detail.returnQuantity) > Number(detail.maxQuantity))
    if (invalidDetail) {
      proxy.$modal.msgWarning('物料【' + invalidDetail.itemName + '】退货数量不能超过可退数量')
      return
    }
    const payload = {
      orderNo: form.value.orderNo,
      purchaseOrderId: form.value.purchaseOrderId,
      returnType: form.value.returnType,
      warehouseId: form.value.warehouseId,
      remark: form.value.remark,
      details: details.map(detail => ({
        purchaseDetailId: detail.purchaseDetailId,
        skuId: detail.skuId,
        returnQuantity: detail.returnQuantity
      }))
    }
    buttonLoading.value = true
    const submit = form.value.id
      ? updateReturnOrder({ ...payload, id: form.value.id })
      : addReturnOrder(payload)
    submit.then(() => {
      proxy.$modal.msgSuccess(form.value.id ? '修改成功' : '新增成功')
      open.value = false
      getList()
    }).finally(() => {
      buttonLoading.value = false
    })
  })
}

/** 删除 */
function handleDelete(row) {
  proxy.$modal.confirm('确认删除退货单【' + row.orderNo + '】吗？').then(() => {
    return delReturnOrder(row.id)
  }).then(() => {
    proxy.$modal.msgSuccess('删除成功')
    getList()
  }).catch(() => {
  })
}

/** SKU 规格缓存（退货明细接口可能不返回 itemSku） */
const skuCache = new Map()

/** 查看详情 */
async function handleDetail(row) {
  detailOpen.value = true
  detailDrawerLoading.value = true
  detailData.value = {}
  try {
    const response = await getReturnOrder(row.id)
    const order = response.data || {}
    const details = (order.details || []).map(detail => ({ ...detail }))
    await enrichDetailItemSku(details)
    detailData.value = { ...order, details }
  } catch (error) {
    detailData.value = {}
  } finally {
    detailDrawerLoading.value = false
  }
}

/** 明细缺少规格时按 skuId 补查 SKU；无权限或查询失败时静默降级，规格列显示 '-' */
function enrichDetailItemSku(details) {
  const missing = details.filter(detail => detail.skuId && !detail.itemSku)
  if (!missing.length) {
    return Promise.resolve()
  }
  return Promise.all(missing.map(async detail => {
    const key = String(detail.skuId)
    try {
      if (!skuCache.has(key)) {
        skuCache.set(key, getItemSku(detail.skuId).then(res => res.data || null).catch(() => null))
      }
      const sku = await skuCache.get(key)
      if (sku) {
        detail.itemSku = sku
      }
    } catch (error) {
      // 忽略：规格列显示 '-'
    }
  }))
}

/** 详情数量格式化：空值显示 - */
function formatDetailQuantity(value) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  const number = Number(value)
  return Number.isNaN(number) ? String(value) : String(number)
}

/** 数量格式化 */
function formatQuantity(value) {
  if (value === null || value === undefined || value === '') {
    return '0'
  }
  const number = Number(value)
  return Number.isNaN(number) ? String(value) : String(number)
}

loadWarehouseOptions()
getList()
</script>

<style lang="scss" scoped>
.detail-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  margin-bottom: 10px;
}

.detail-summary {
  font-size: 13px;
  color: #606266;
}

.detail-tip {
  margin-left: 8px;
  color: #909399;
}

.dialog-footer {
  text-align: right;
}
</style>
