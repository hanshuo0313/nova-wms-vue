<template>
  <WmsPage :row-count="purchaseList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="80px">
        <el-form-item label="采购单号" prop="orderNo">
          <el-input v-model="queryParams.orderNo" placeholder="请输入采购单号" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="状态" prop="orderStatus">
          <el-select v-model="queryParams.orderStatus" placeholder="全部" clearable>
            <el-option
              v-for="dict in wms_purchase_status"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button type="primary" plain icon="Plus" @click="handleAdd" v-hasPermi="['wms:purchase:add']">新增</el-button>
      <el-button
        type="primary"
        plain
        icon="Download"
        :loading="exportLoading"
        @click="handleExport"
        v-hasPermi="['wms:purchase:export']"
      >导出Excel</el-button>
      <el-button
        type="primary"
        plain
        icon="Printer"
        :loading="printLoading"
        @click="handlePrintPdf"
        v-hasPermi="['wms:purchase:export']"
      >导出PDF</el-button>
    </template>

    <el-table
      v-loading="loading"
      :data="purchaseList"
      border
      height="100%"
      empty-text="暂无采购单"
    >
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
      <el-table-column label="采购单号" prop="orderNo" min-width="190" show-overflow-tooltip>
        <template #default="{ row }">
          <el-link type="primary" :underline="false" title="点击查看详情" @click="handleDetail(row)">{{ row.orderNo }}</el-link>
        </template>
      </el-table-column>
      <el-table-column label="状态" prop="orderStatus" width="100" align="center">
        <template #default="{ row }">
          <dict-tag :options="wms_purchase_status" :value="row.orderStatus" />
        </template>
      </el-table-column>
      <el-table-column label="入库仓库" prop="warehouseId" min-width="140">
        <template #default="{ row }">{{ getWarehouseName(row) }}</template>
      </el-table-column>
      <el-table-column label="采购总数量" prop="totalQuantity" width="120" align="right">
        <template #default="{ row }">{{ formatQuantity(row.totalQuantity) }}</template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="180" show-overflow-tooltip />
      <el-table-column label="创建时间" prop="createTime" width="170" />
      <el-table-column label="更新时间" prop="updateTime" width="170" />
      <el-table-column label="操作" width="320" align="left" class-name="small-padding fixed-width" fixed="right">
        <template #default="{ row }">
          <el-button
            link
            type="primary"
            icon="Edit"
            :disabled="[2, 3].includes(row.orderStatus)"
            @click="handleUpdate(row)"
            v-hasPermi="['wms:purchase:edit']"
          >修改</el-button>
          <el-button
            link
            type="primary"
            icon="Select"
            :disabled="row.orderStatus !== 0"
            @click="handleConfirm(row)"
            v-hasPermi="['wms:purchase:edit']"
          >确认</el-button>
          <el-button
            link
            type="warning"
            icon="CircleClose"
            :disabled="[2, 3].includes(row.orderStatus)"
            @click="handleClose(row)"
            v-hasPermi="['wms:purchase:edit']"
          >关闭</el-button>
          <el-button
            link
            type="danger"
            icon="Delete"
            :disabled="row.orderStatus === 2"
            @click="handleDelete(row)"
            v-hasPermi="['wms:purchase:remove']"
          >删除</el-button>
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

    <!-- 新增 / 修改采购单 -->
    <el-drawer :title="title" v-model="open" append-to-body size="70%" :close-on-click-modal="false">
      <el-form ref="purchaseRef" :model="form" :rules="rules" label-width="90px">
        <el-row :gutter="16">
          <el-col :span="12">
            <el-form-item label="采购单号" prop="orderNo">
              <el-input v-model="form.orderNo" placeholder="新增时自动生成" disabled />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="入库仓库" prop="warehouseId">
              <el-select v-model="form.warehouseId" placeholder="请选择入库仓库" filterable style="width: 100%">
                <el-option
                  v-for="item in warehouseOptions"
                  :key="item.id"
                  :label="item.warehouseName"
                  :value="item.id"
                />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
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
        <el-button type="primary" plain icon="Plus" @click="handleAddDetail">添加明细</el-button>
        <span class="detail-summary">共 {{ form.details.length }} 条明细，采购总数量：{{ totalPurchaseQuantity }}</span>
      </div>

      <el-table :data="form.details" border size="small" v-loading="itemLoading" empty-text="请添加采购明细">
        <el-table-column label="序号" type="index" width="55" align="center" />
        <el-table-column label="物料" min-width="250">
          <template #default="{ row, $index }">
            <el-select
              v-model="row.itemId"
              placeholder="请选择物料"
              filterable
              clearable
              style="width: 100%"
              @change="handleItemChange(row)"
            >
              <el-option
                v-for="item in itemList"
                :key="item.id"
                :label="itemOptionLabel(item)"
                :value="item.id"
                :disabled="isItemUsed(item.id, $index)"
              />
              <el-option
                v-if="row.itemId && !itemList.some(item => String(item.id) === String(row.itemId))"
                :label="(row.itemCode ? row.itemCode + ' / ' : '') + (row.itemName || ('物料#' + row.itemId))"
                :value="row.itemId"
              />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="物料编码" prop="itemCode" min-width="130" />
        <el-table-column label="物料名称" prop="itemName" min-width="150" show-overflow-tooltip />
        <el-table-column label="供应商" prop="supplierName" min-width="140" show-overflow-tooltip />
        <el-table-column label="采购数量" width="140">
          <template #default="{ row }">
            <el-input-number
              v-model="row.purchaseQuantity"
              :min="1"
              :max="2147483647"
              :precision="0"
              controls-position="right"
              style="width: 100%"
            />
          </template>
        </el-table-column>
        <el-table-column label="备注" min-width="140">
          <template #default="{ row }">
            <el-input v-model="row.remark" placeholder="备注" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="80" align="center" fixed="right">
          <template #default="{ $index }">
            <el-button link type="danger" icon="Delete" @click="handleDeleteDetail($index)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="buttonLoading" type="primary" @click="submitForm">确 定</el-button>
          <el-button @click="cancel">取 消</el-button>
        </div>
      </template>
    </el-drawer>

    <!-- 采购单详情 -->
    <el-drawer title="采购单详情" v-model="detailOpen" append-to-body size="60%">
      <div v-loading="detailLoading">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="采购单号">{{ detailData.orderNo }}</el-descriptions-item>
          <el-descriptions-item label="状态">
            <dict-tag :options="wms_purchase_status" :value="detailData.orderStatus" />
          </el-descriptions-item>
          <el-descriptions-item label="入库仓库">{{ getWarehouseName(detailData) }}</el-descriptions-item>
          <el-descriptions-item label="采购总数量">{{ formatQuantity(detailData.totalQuantity) }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ detailData.createTime }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ detailData.updateTime }}</el-descriptions-item>
          <el-descriptions-item label="备注" :span="2">{{ detailData.remark || '-' }}</el-descriptions-item>
        </el-descriptions>
        <el-table :data="detailData.details || []" border class="mt10" empty-text="暂无采购明细">
          <el-table-column label="序号" type="index" width="60" align="center" />
          <el-table-column label="物料编码" prop="itemCode" min-width="140" />
          <el-table-column label="物料名称" prop="itemName" min-width="160" show-overflow-tooltip />
          <el-table-column label="供应商名称" prop="supplierName" min-width="160" show-overflow-tooltip />
          <el-table-column label="采购数量" width="100" align="right">
            <template #default="{ row }">{{ formatQuantity(row.purchaseQuantity) }}</template>
          </el-table-column>
          <el-table-column label="入库数量" width="100" align="right">
            <template #default="{ row }">{{ formatQuantity(row.inboundQuantity) }}</template>
          </el-table-column>
          <el-table-column label="退货数量" width="100" align="right">
            <template #default="{ row }">{{ formatQuantity(row.returnQuantity) }}</template>
          </el-table-column>
          <el-table-column label="实收数量" width="100" align="right">
            <template #default="{ row }">{{ formatQuantity(row.actualQuantity) }}</template>
          </el-table-column>
          <el-table-column label="备注" prop="remark" min-width="140" show-overflow-tooltip />
        </el-table>
      </div>
    </el-drawer>
  </WmsPage>
</template>

<script setup name="PurchaseOrder">
import { computed, getCurrentInstance, reactive, ref, toRefs } from 'vue'
import WmsPage from '@/components/WmsPage/index.vue'
import { useWmsStore } from '@/store/modules/wms'
import { listWarehouse } from '@/api/wms/warehouse'
import { listItemPage } from '@/api/wms/item'
import {
  addPurchaseOrder,
  closePurchaseOrder,
  confirmPurchaseOrder,
  delPurchaseOrder,
  generatePurchaseOrderNo,
  getPurchaseOrder,
  listPurchaseOrder,
  updatePurchaseOrder
} from '@/api/wms/purchaseOrder'

const { proxy } = getCurrentInstance()
const { wms_purchase_status } = proxy.useDict('wms_purchase_status')

const purchaseList = ref([])
const open = ref(false)
const detailOpen = ref(false)
const detailLoading = ref(false)
const detailData = ref({})
const loading = ref(true)
const buttonLoading = ref(false)
const exportLoading = ref(false)
const printLoading = ref(false)
const itemLoading = ref(false)
const total = ref(0)
const title = ref('')
const checkedRows = ref([])
const itemList = ref([])
const warehouseOptions = ref([])
const purchaseRef = ref(null)

const data = reactive({
  form: {
    id: null,
    orderNo: undefined,
    orderStatus: 0,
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
    orderNo: [{ required: true, message: '采购单号不能为空', trigger: 'blur' }],
    warehouseId: [{ required: true, message: '请选择入库仓库', trigger: ['blur', 'change'] }]
  }
})

const { queryParams, form, rules } = toRefs(data)

const totalPurchaseQuantity = computed(() => {
  return (form.value.details || []).reduce((sum, detail) => {
    const quantity = Number(detail.purchaseQuantity)
    return sum + (Number.isNaN(quantity) ? 0 : quantity)
  }, 0)
})

/** 查询采购单列表 */
function getList() {
  checkedRows.value = []
  loading.value = true
  listPurchaseOrder(buildQuery()).then(response => {
    purchaseList.value = response.rows || []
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
const isAllChecked = computed(() => purchaseList.value.length > 0 && purchaseList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    purchaseList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !purchaseList.value.some(x => x.id === r.id));
  }
}

/** 表单重置 */
function reset() {
  form.value = {
    id: null,
    orderNo: undefined,
    orderStatus: 0,
    warehouseId: undefined,
    remark: undefined,
    details: []
  }
  if (purchaseRef.value) {
    purchaseRef.value.resetFields()
  }
}

/** 取消 */
function cancel() {
  open.value = false
  reset()
}

/** 加载仓库下拉 */
function loadWarehouseOptions() {
  if (warehouseOptions.value.length) {
    return Promise.resolve()
  }
  return listWarehouse({ pageNum: 1, pageSize: 1000 }).then(response => {
    warehouseOptions.value = response.rows || []
  }).catch(() => {
  })
}

/** 加载物料下拉（取前 1000 条） */
function loadItemOptions() {
  if (itemList.value.length) {
    return Promise.resolve()
  }
  itemLoading.value = true
  return listItemPage({ pageNum: 1, pageSize: 1000 }).then(response => {
    itemList.value = response.rows || []
  }).catch(() => {
    itemList.value = []
  }).finally(() => {
    itemLoading.value = false
  })
}

/** 新增按钮操作 */
function handleAdd() {
  reset()
  open.value = true
  title.value = '新增采购单'
  loadWarehouseOptions()
  loadItemOptions()
  generatePurchaseOrderNo().then(response => {
    form.value.orderNo = response.data
  }).catch(() => {
  })
}

/** 修改按钮操作 */
function handleUpdate(row) {
  reset()
  open.value = true
  title.value = '修改采购单'
  loadWarehouseOptions()
  loadItemOptions()
  getPurchaseOrder(row.id).then(response => {
    const detail = response.data || {}
    form.value = {
      id: detail.id,
      orderNo: detail.orderNo,
      orderStatus: detail.orderStatus === null || detail.orderStatus === undefined ? 0 : detail.orderStatus,
      warehouseId: detail.warehouseId === null || detail.warehouseId === undefined ? undefined : Number(detail.warehouseId),
      remark: detail.remark,
      details: (detail.details || []).map(item => ({
        id: item.id,
        itemId: item.itemId === null || item.itemId === undefined ? null : Number(item.itemId),
        skuId: item.skuId,
        itemCode: item.itemCode || '',
        itemName: item.itemName || '',
        supplierId: item.supplierId,
        supplierName: item.supplierName || '',
        purchaseQuantity: item.purchaseQuantity === null || item.purchaseQuantity === undefined ? 1 : Number(item.purchaseQuantity),
        remark: item.remark || ''
      }))
    }
  }).catch(() => {
    open.value = false
  })
}

/** 物料下拉文案 */
function itemOptionLabel(item) {
  if (item.itemCode) {
    return item.itemCode + ' / ' + item.itemName
  }
  return item.itemName
}

/** 判断物料是否已被其他明细行占用 */
function isItemUsed(itemId, index) {
  return (form.value.details || []).some((detail, detailIndex) => {
    return detailIndex !== index && detail.itemId !== null && String(detail.itemId) === String(itemId)
  })
}

/** 选择物料后带出编码、名称、供应商、规格 */
function handleItemChange(row) {
  if (row.itemId === '' || row.itemId === null || row.itemId === undefined) {
    Object.assign(row, { skuId: null, itemCode: '', itemName: '', supplierId: null, supplierName: '' })
    return
  }
  const item = itemList.value.find(it => String(it.id) === String(row.itemId))
  if (!item) {
    return
  }
  if (!item.skuId) {
    proxy.$modal.msgWarning('物料【' + item.itemName + '】未维护规格，暂不能加入采购明细')
    Object.assign(row, { itemId: null, skuId: null, itemCode: '', itemName: '', supplierId: null, supplierName: '' })
    return
  }
  row.skuId = item.skuId
  row.itemCode = item.itemCode || ''
  row.itemName = item.itemName || ''
  row.supplierId = item.supplierId === null || item.supplierId === undefined ? null : item.supplierId
  row.supplierName = item.supplierName || ''
}

/** 添加明细行 */
function handleAddDetail() {
  form.value.details.push({
    id: null,
    itemId: null,
    skuId: null,
    itemCode: '',
    itemName: '',
    supplierId: null,
    supplierName: '',
    purchaseQuantity: 1,
    remark: ''
  })
}

/** 删除明细行 */
function handleDeleteDetail(index) {
  form.value.details.splice(index, 1)
}

/** 提交 */
function submitForm() {
  if (!purchaseRef.value) {
    return
  }
  purchaseRef.value.validate(valid => {
    if (!valid) {
      return
    }
    const details = form.value.details || []
    if (!details.length) {
      proxy.$modal.msgWarning('请添加采购明细')
      return
    }
    if (details.some(detail => !detail.skuId)) {
      proxy.$modal.msgWarning('请为每条明细选择物料')
      return
    }
    if (details.some(detail => !detail.purchaseQuantity || Number(detail.purchaseQuantity) <= 0)) {
      proxy.$modal.msgWarning('采购数量必须大于 0')
      return
    }
    const payload = {
      orderNo: form.value.orderNo,
      orderStatus: form.value.orderStatus === null || form.value.orderStatus === undefined ? 0 : form.value.orderStatus,
      warehouseId: form.value.warehouseId,
      remark: form.value.remark,
      details: details.map(detail => ({
        id: detail.id || undefined,
        skuId: detail.skuId,
        supplierId: detail.supplierId === null ? undefined : detail.supplierId,
        purchaseQuantity: detail.purchaseQuantity,
        remark: detail.remark || undefined
      }))
    }
    buttonLoading.value = true
    const submit = form.value.id
      ? updatePurchaseOrder({ ...payload, id: form.value.id })
      : addPurchaseOrder(payload)
    submit.then(() => {
      proxy.$modal.msgSuccess(form.value.id ? '修改成功' : '新增成功')
      open.value = false
      getList()
    }).finally(() => {
      buttonLoading.value = false
    })
  })
}

/** 确认采购单 */
function handleConfirm(row) {
  proxy.$modal.confirm('确认采购单【' + row.orderNo + '】吗？确认后将生成采购入库单。').then(() => {
    return confirmPurchaseOrder(row.id)
  }).then(() => {
    proxy.$modal.msgSuccess('确认成功，已生成采购入库单')
    getList()
  }).catch(() => {
  })
}

/** 关闭采购单 */
function handleClose(row) {
  proxy.$modal.confirm('确认关闭采购单【' + row.orderNo + '】吗？').then(() => {
    return closePurchaseOrder(row.id)
  }).then(() => {
    proxy.$modal.msgSuccess('关闭成功')
    getList()
  }).catch(() => {
  })
}

/** 删除采购单 */
function handleDelete(row) {
  proxy.$modal.confirm('确认删除采购单【' + row.orderNo + '】吗？').then(() => {
    return delPurchaseOrder(row.id)
  }).then(() => {
    proxy.$modal.msgSuccess('删除成功')
    getList()
  }).catch(() => {
  })
}

/** 查看详情 */
function handleDetail(row) {
  detailOpen.value = true
  detailLoading.value = true
  detailData.value = {}
  getPurchaseOrder(row.id).then(response => {
    detailData.value = response.data || {}
  }).finally(() => {
    detailLoading.value = false
  })
}

/** 仓库名称 */
function getWarehouseName(row) {
  if (!row || row.warehouseId === null || row.warehouseId === undefined) {
    return '-'
  }
  const warehouse = warehouseOptions.value.find(item => String(item.id) === String(row.warehouseId))
  return row.warehouseName || warehouse?.warehouseName
    || useWmsStore().warehouseMap.get(String(row.warehouseId))?.warehouseName
    || '-'
}

/** 数量格式化 */
function formatQuantity(value) {
  if (value === null || value === undefined || value === '') {
    return '0'
  }
  const number = Number(value)
  return Number.isNaN(number) ? String(value) : String(number)
}

/** 导出 Excel */
function handleExport() {
  exportLoading.value = true
  proxy.download('wms/purchaseOrder/export', buildQuery(), '采购单.xlsx').finally(() => {
    exportLoading.value = false
  })
}

/** HTML 转义 */
function escapeHtml(value) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** 组装打印用 HTML（采购单明细） */
function buildPrintHtml(orders) {
  const sections = orders.map(order => {
    const details = order.details || []
    const rows = details.map(detail => {
      return '<tr>'
        + '<td>' + escapeHtml(detail.id) + '</td>'
        + '<td>' + escapeHtml(detail.itemCode) + '</td>'
        + '<td>' + escapeHtml(detail.itemName) + '</td>'
        + '<td>' + escapeHtml(detail.supplierName) + '</td>'
        + '<td>' + escapeHtml(formatQuantity(detail.purchaseQuantity)) + '</td>'
        + '<td>' + escapeHtml(formatQuantity(detail.inboundQuantity)) + '</td>'
        + '<td>' + escapeHtml(formatQuantity(detail.returnQuantity)) + '</td>'
        + '<td>' + escapeHtml(formatQuantity(detail.actualQuantity)) + '</td>'
        + '</tr>'
    }).join('')
    const emptyRow = '<tr><td colspan="8">暂无采购明细</td></tr>'
    const statusLabel = proxy.selectDictLabel(wms_purchase_status.value, order.orderStatus)
    return '<section>'
      + '<h2>采购单 ' + escapeHtml(order.orderNo) + '</h2>'
      + '<div class="meta">'
      + '<span>状态：' + escapeHtml(statusLabel) + '</span>'
      + '<span>入库仓库：' + escapeHtml(getWarehouseName(order)) + '</span>'
      + '<span>创建时间：' + escapeHtml(order.createTime) + '</span>'
      + '<span>更新时间：' + escapeHtml(order.updateTime) + '</span>'
      + '</div>'
      + '<table>'
      + '<thead><tr>'
      + '<th>ID</th><th>物料编码</th><th>物料名称</th><th>供应商名称</th>'
      + '<th>采购数量</th><th>入库数量</th><th>退货数量</th><th>实收数量</th>'
      + '</tr></thead>'
      + '<tbody>' + (rows || emptyRow) + '</tbody>'
      + '</table>'
      + '<div class="summary">采购总数量：' + escapeHtml(formatQuantity(order.totalQuantity))
      + (order.remark ? '　备注：' + escapeHtml(order.remark) : '') + '</div>'
      + '</section>'
  }).join('')

  return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>采购单</title><style>'
    + 'body{font-family:"Microsoft YaHei","PingFang SC",Arial,sans-serif;color:#000;padding:16px;}'
    + 'h1{text-align:center;font-size:20px;margin:0 0 16px;}'
    + 'h2{font-size:16px;margin:20px 0 8px;padding-left:8px;border-left:4px solid #333;}'
    + '.meta{font-size:12px;margin-bottom:8px;}'
    + '.meta span{margin-right:16px;}'
    + 'table{width:100%;border-collapse:collapse;font-size:12px;}'
    + 'th,td{border:1px solid #333;padding:6px 8px;text-align:center;}'
    + 'th{background:#f2f2f2;}'
    + '.summary{margin-top:8px;font-size:12px;text-align:right;}'
    + '@media print{body{padding:0;}@page{size:A4 landscape;margin:10mm;}}'
    + '</style></head><body><h1>采购单</h1>' + sections + '</body></html>'
}

/** 导出 PDF（浏览器打印） */
async function handlePrintPdf() {
  const printWindow = window.open('', '_blank', 'width=1200,height=800')
  if (!printWindow) {
    proxy.$modal.msgError('浏览器拦截了打印窗口，请允许弹出窗口后重试')
    return
  }
  printWindow.document.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>采购单</title></head>'
    + '<body><p style="font-family:\'Microsoft YaHei\',sans-serif;padding:24px;">正在准备打印数据，请稍候...</p></body></html>')
  printWindow.document.close()
  printLoading.value = true
  try {
    let orders = [...checkedRows.value]
    if (!orders.length) {
      const response = await listPurchaseOrder({ ...buildQuery(), pageNum: 1, pageSize: 1000 })
      orders = response.rows || []
    }
    if (!orders.length) {
      printWindow.close()
      proxy.$modal.msgWarning('暂无可打印的采购单')
      return
    }
    const orderDetails = []
    for (const order of orders) {
      const response = await getPurchaseOrder(order.id)
      if (response.data) {
        orderDetails.push(response.data)
      }
    }
    printWindow.document.open()
    printWindow.document.write(buildPrintHtml(orderDetails))
    printWindow.document.close()
    printWindow.focus()
    setTimeout(() => {
      printWindow.print()
    }, 300)
  } catch (error) {
    printWindow.close()
    proxy.$modal.msgError('打印数据加载失败，请稍后重试')
  } finally {
    printLoading.value = false
  }
}

loadWarehouseOptions()
getList()
</script>

<style lang="scss" scoped>
.detail-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 12px;
  margin-bottom: 10px;
}

.detail-summary {
  font-size: 13px;
  color: #606266;
}

.dialog-footer {
  text-align: right;
}
</style>
