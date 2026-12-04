<template>
  <div>
    <div class="receipt-order-edit-wrapper app-container" style="margin-bottom: 60px" v-loading="loading">
      <el-alert
        v-if="isReadOnly"
        :title="readOnlyTip"
        type="warning"
        :closable="false"
        show-icon
        class="mb10"
      />
      <el-card header="出库单基本信息">
        <el-form label-width="108px" :model="form" ref="shipmentForm" :rules="rules">
          <el-row :gutter="24">
            <el-col :span="11">
              <el-form-item label="出库单号" prop="orderNo">
                <el-input class="w200" v-model="form.orderNo" placeholder="出库单号"
                          :disabled="form.id"></el-input>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="仓库" prop="warehouseId">
                <el-select v-model="form.warehouseId" placeholder="请选择仓库" @change="handleChangeWarehouse"
                           filterable :disabled="isReadOnly">
                  <el-option v-for="item in useWmsStore().warehouseList" :key="item.id" :label="item.warehouseName"
                             :value="item.id"/>
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="总数量" prop="totalQuantity">
                <el-input-number style="width: 100%" v-model="form.totalQuantity" :controls="false" :precision="0"
                                 :disabled="true"></el-input-number>
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="24">
            <el-col :span="11">
              <el-form-item label="出库类型" prop="shipmentType">
                <el-radio-group v-model="form.shipmentType" :disabled="isReadOnly">
                  <el-radio-button
                    v-for="item in shipmentTypeOptions"
                    :key="item.value"
                    :label="item.value"
                  >{{ item.label }}
                  </el-radio-button
                  >
                </el-radio-group>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="客户" prop="merchantId">
                <el-select v-model="form.merchantId" placeholder="请选择客户" clearable filterable
                           :disabled="isReadOnly">
                  <el-option v-for="item in useWmsStore().merchantList" :key="item.id" :label="item.merchantName"
                             :value="item.id"/>
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="业务单号" prop="bizOrderNo">
                <el-input v-model="form.bizOrderNo" placeholder="请输入业务单号" :disabled="isReadOnly"></el-input>
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="24">
            <el-col :span="11">
              <el-form-item label="备注" prop="remark">
                <el-input
                  v-model="form.remark"
                  placeholder="备注...100个字符以内"
                  rows="4"
                  maxlength="100"
                  type="textarea"
                  show-word-limit="show-word-limit"
                  :disabled="isReadOnly"
                ></el-input>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="总金额" prop="totalAmount">
                <el-input-number style="width: 100%;" v-model="form.totalAmount" :precision="2" :min="0"
                                 :disabled="isReadOnly"></el-input-number>
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
      </el-card>
      <el-card header="商品明细" class="mt10">
        <div class="receipt-order-content">
          <div class="flex-space-between mb8">
            <el-popover
              placement="left"
              title="提示"
              :width="200"
              trigger="hover"
              :disabled="!!form.warehouseId"
              content="请先选择仓库！"
            >
              <template #reference>
                <el-button type="primary" plain="plain" size="default" @click="showAddItem" icon="Plus"
                           :disabled="!form.warehouseId || isReadOnly">添加商品
                </el-button>
              </template>
            </el-popover>
          </div>
          <el-table :data="form.details" border empty-text="暂无商品明细">
            <el-table-column label="商品名称" min-width="120" show-overflow-tooltip>
              <template #default="{ row }">
                {{ row.item?.itemName || '-' }}
              </template>
            </el-table-column>
            <el-table-column label="商品编号" align="center" min-width="110" show-overflow-tooltip>
              <template #default="{ row }">
                {{ row.item?.itemCode || '-' }}
              </template>
            </el-table-column>
            <el-table-column label="规格信息">
              <template #default="{ row }">
                <div>{{ row.itemSku?.skuName || '-' }}</div>
                <div v-if="row.itemSku?.skuCode">编码：{{ row.itemSku.skuCode }}</div>
              </template>
            </el-table-column>
            <el-table-column label="可用库存" align="center" width="120">
              <template #default="{ row }">
                {{ formatQuantity(getMaxQuantity(row)) }}
              </template>
            </el-table-column>
            <el-table-column label="出库数量" prop="quantity" width="180">
              <template #default="scope">
                <el-input-number
                  v-model="scope.row.quantity"
                  placeholder="出库数量"
                  :min="1"
                  :precision="0"
                  :disabled="isReadOnly"
                  @change="handleQuantityChange(scope.row)"
                ></el-input-number>
              </template>
            </el-table-column>
            <el-table-column label="操作" width="100" align="right" fixed="right">
              <template #default="scope">
                <el-button icon="Delete" type="danger" plain size="small"
                           :disabled="isReadOnly"
                           @click="handleDeleteDetail(scope.row, scope.$index)" link>删除
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-card>

      <el-dialog
        v-model="itemSelectVisible"
        title="添加商品"
        width="78%"
        :close-on-click-modal="false"
        append-to-body
        destroy-on-close
      >
        <el-form :inline="true" label-width="82px" @submit.prevent>
          <el-form-item label="物料编码">
            <el-input v-model="itemSelectQuery.itemCode" placeholder="请输入物料编码" clearable
                      @keyup.enter="handleItemSelectSearch"/>
          </el-form-item>
          <el-form-item label="物料名称">
            <el-input v-model="itemSelectQuery.itemName" placeholder="请输入物料名称" clearable
                      @keyup.enter="handleItemSelectSearch"/>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleItemSelectSearch">查询</el-button>
            <el-button @click="handleItemSelectReset">重置</el-button>
          </el-form-item>
        </el-form>
        <el-table
          v-loading="itemSelectLoading"
          :data="itemSelectList"
          :row-key="getItemSelectRowKey"
          border
          height="420"
          empty-text="当前仓库暂无可选物料"
          cell-class-name="vertical-top-cell"
          @selection-change="handleItemSelectChange"
        >
          <el-table-column type="selection" width="55" :selectable="isItemSelectable"/>
          <el-table-column label="物料编码" min-width="130" show-overflow-tooltip>
            <template #default="{ row }">{{ row.item?.itemCode || '-' }}</template>
          </el-table-column>
          <el-table-column label="物料名称" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.item?.itemName || '-' }}</template>
          </el-table-column>
          <el-table-column label="规格" min-width="170" show-overflow-tooltip>
            <template #default="{ row }">
              <div>{{ row.itemSku?.skuName || '-' }}</div>
              <div v-if="row.itemSku?.barcode">条码：{{ row.itemSku.barcode }}</div>
            </template>
          </el-table-column>
          <el-table-column label="型号" min-width="110" show-overflow-tooltip>
            <template #default="{ row }">{{ row.item?.itemModel || '-' }}</template>
          </el-table-column>
          <el-table-column label="总库存" align="center" width="100">
            <template #default="{ row }">
              <el-statistic :value="Number(row.quantity || 0)" :precision="0"/>
            </template>
          </el-table-column>
          <el-table-column label="可用库存" align="center" width="110">
            <template #default="{ row }">
              <span class="available-stock">{{ Number(row.availableQuantity || 0) }}</span>
            </template>
          </el-table-column>
        </el-table>
        <pagination
          v-show="itemSelectTotal > 0"
          :total="itemSelectTotal"
          v-model:page="itemSelectQuery.pageNum"
          v-model:limit="itemSelectQuery.pageSize"
          @pagination="loadItemSelectList"
          class="mt10"
        />
        <template #footer>
          <div class="item-select-footer">
            <span class="item-select-tip">已选 {{ itemSelectSelection.length }} 项</span>
            <span>
              <el-button @click="itemSelectVisible = false">取消</el-button>
              <el-button type="primary" @click="handleItemSelectConfirm">确认添加</el-button>
            </span>
          </div>
        </template>
      </el-dialog>
    </div>
    <div class="footer-global">
      <div class="btn-box">
        <div>
          <el-button @click="updateToInvalid" type="danger" v-if="form.id && !isReadOnly">作废</el-button>
          <el-button @click="save" type="primary" v-if="!isReadOnly">保存</el-button>
          <el-button @click="cancel" class="mr10">{{ isReadOnly ? '返回' : '取消' }}</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup name="ShipmentOrderEdit">
import {computed, getCurrentInstance, onMounted, reactive, ref, toRefs} from "vue";
import {
  addShipmentOrder,
  getShipmentOrder,
  updateShipmentOrder
} from "@/api/wms/shipmentOrder";
import {delShipmentOrderDetail} from "@/api/wms/shipmentOrderDetail";
import {getInventoryAvailable, listInventorySummary} from "@/api/wms/inventory";
import {ElMessage} from "element-plus";
import {useRoute} from "vue-router";
import {useWmsStore} from '@/store/modules/wms'

const {proxy} = getCurrentInstance();
const {wms_shipment_type} = proxy.useDict("wms_shipment_type");
// PC 端只允许手工创建：领料出库(1)、其他出库(4)
const shipmentTypeOptions = computed(() =>
  (wms_shipment_type.value || []).filter(item => ['1', '4'].includes(String(item.value)))
)

const loading = ref(false)
const initFormData = {
  id: undefined,
  orderNo: undefined,
  shipmentType: "1",
  merchantId: undefined,
  bizOrderNo: undefined,
  totalAmount: undefined,
  // 2=草稿（后端 wms_shipment_status）
  orderStatus: 2,
  remark: undefined,
  warehouseId: undefined,
  totalQuantity: 0,
  details: [],
}
const data = reactive({
  form: {...initFormData},
  rules: {
    orderNo: [
      {required: true, message: "出库单号不能为空", trigger: "blur"}
    ],
    shipmentType: [
      {required: true, message: "出库类型不能为空", trigger: "change"}
    ],
    warehouseId: [
      {required: true, message: "请选择仓库", trigger: ['blur', 'change']}
    ],
  }
});
const {form, rules} = toRefs(data);

/** 已确认配货(0)或已出库(1)的单据只读 */
const isReadOnly = computed(() => !!form.value.id && [0, 1].includes(Number(form.value.orderStatus)))
const readOnlyTip = computed(() => Number(form.value.orderStatus) === 1
  ? '该出库单已出库，页面只读，不能修改明细。'
  : '该出库单已确认配货，页面只读，不能修改明细。')

const cancel = async () => {
  if (!isReadOnly.value) {
    try {
      await proxy?.$modal.confirm('确认取消编辑出库单吗？');
    } catch (e) {
      return
    }
  }
  close()
}
const close = () => {
  const obj = {path: "/shipment/order"};
  proxy?.$tab.closeOpenPage(obj);
}

// 添加商品弹窗：数据源为库存汇总，只展示有库存的物料
const itemSelectVisible = ref(false)
const itemSelectLoading = ref(false)
const itemSelectList = ref([])
const itemSelectTotal = ref(0)
const itemSelectSelection = ref([])
const itemSelectQuery = reactive({
  itemCode: '',
  itemName: '',
  pageNum: 1,
  pageSize: 10,
})

const showAddItem = () => {
  if (isReadOnly.value) {
    return ElMessage.warning(readOnlyTip.value)
  }
  if (!form.value.warehouseId) {
    return ElMessage.warning('请先选择仓库！')
  }
  itemSelectQuery.itemCode = ''
  itemSelectQuery.itemName = ''
  itemSelectQuery.pageNum = 1
  itemSelectSelection.value = []
  itemSelectVisible.value = true
  loadItemSelectList()
}

const loadItemSelectList = async () => {
  if (!form.value.warehouseId) {
    itemSelectList.value = []
    itemSelectTotal.value = 0
    return
  }
  itemSelectLoading.value = true
  try {
    const res = await listInventorySummary({
      warehouseId: form.value.warehouseId,
      itemCode: itemSelectQuery.itemCode.trim() || undefined,
      itemName: itemSelectQuery.itemName.trim() || undefined,
      minQuantity: 1,
      pageNum: itemSelectQuery.pageNum,
      pageSize: itemSelectQuery.pageSize
    })
    const rows = res.rows || []
    // 只展示有库存的物料（总库存或可用库存大于 0）
    itemSelectList.value = rows.filter(row =>
      Number(row.quantity || 0) > 0 || Number(row.availableQuantity || 0) > 0
    )
    itemSelectTotal.value = Number(res.total || 0)
  } catch (e) {
    itemSelectList.value = []
    itemSelectTotal.value = 0
  } finally {
    itemSelectLoading.value = false
  }
}

const handleItemSelectSearch = () => {
  itemSelectQuery.pageNum = 1
  loadItemSelectList()
}

const handleItemSelectReset = () => {
  itemSelectQuery.itemCode = ''
  itemSelectQuery.itemName = ''
  handleItemSelectSearch()
}

const handleItemSelectChange = (selection) => {
  itemSelectSelection.value = selection
}

const getItemSelectRowKey = (row) => `${row.warehouseId}-${row.skuId}`

const isItemSelectable = (row) =>
  !form.value.details.some(detail => String(detail.skuId) === String(row.skuId))

const handleItemSelectConfirm = () => {
  if (!itemSelectSelection.value.length) {
    return ElMessage.warning('请选择要添加的商品')
  }
  let addedCount = 0
  itemSelectSelection.value.forEach(row => {
    if (form.value.details.some(detail => String(detail.skuId) === String(row.skuId))) {
      return
    }
    form.value.details.push({
      skuId: row.skuId,
      itemSku: row.itemSku,
      item: row.item,
      quantity: 1,
      warehouseId: form.value.warehouseId,
      _totalQuantity: Number(row.quantity || 0),
      _availableQuantity: Number(row.availableQuantity ?? row.quantity ?? 0)
    })
    addedCount++
  })
  itemSelectVisible.value = false
  itemSelectSelection.value = []
  recalcTotalQuantity()
  if (addedCount) {
    ElMessage.success(`已添加 ${addedCount} 个商品`)
  }
}

/** 明细数量上限：优先可用库存，其次总库存 */
const getMaxQuantity = (row) => {
  const value = row?._availableQuantity ?? row?._totalQuantity
  if (value === null || value === undefined || value === '') {
    return undefined
  }
  return Number(value)
}

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  return Number(value)
}

// 初始化receipt-order-form ref
const shipmentForm = ref()

const save = async () => {
  if (isReadOnly.value) {
    return ElMessage.warning(readOnlyTip.value)
  }
  try {
    await proxy?.$modal.confirm('确认保存出库单吗？');
  } catch (e) {
    return
  }
  const id = await doSaveOrder(2)
  if (id) {
    ElMessage.success('保存成功')
    close()
  }
}

const getParamsBeforeSave = (orderStatus) => {
  recalcTotalQuantity()
  let details = []
  if (form.value.details?.length) {
    // 确认前只传 skuId、数量、仓库，货位由后端确认配货时分配
    details = form.value.details.map(it => {
      return {
        id: it.id,
        skuId: it.skuId,
        quantity: it.quantity,
        warehouseId: form.value.warehouseId,
      }
    })
  }

  return {
    id: form.value.id,
    orderNo: form.value.orderNo,
    shipmentType: form.value.shipmentType != null ? Number(form.value.shipmentType) : undefined,
    // 兼容历史字段（PAD 端类型展示仍会优先读取 optType）
    optType: form.value.shipmentType != null ? Number(form.value.shipmentType) : undefined,
    merchantId: form.value.merchantId,
    bizOrderNo: form.value.bizOrderNo,
    orderStatus,
    remark: form.value.remark,
    totalAmount: form.value.totalAmount,
    totalQuantity: form.value.totalQuantity,
    warehouseId: form.value.warehouseId,
    details: details
  }
}

const validateForm = () => new Promise((resolve) => {
  if (!shipmentForm.value) {
    return resolve(false)
  }
  shipmentForm.value.validate((valid) => resolve(!!valid))
})

const validateDetails = () => {
  for (const row of form.value.details || []) {
    const quantity = Number(row.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      ElMessage.error('出库数量必须大于 0')
      return false
    }
    const max = getMaxQuantity(row)
    if (max !== undefined && quantity > max) {
      ElMessage.error(`出库数量不能超过可用库存 ${max}`)
      return false
    }
  }
  return true
}

const doSaveOrder = async (orderStatus) => {
  const valid = await validateForm()
  if (!valid) {
    ElMessage.error('请填写必填项')
    return null
  }
  if (!validateDetails()) {
    return null
  }
  const params = getParamsBeforeSave(orderStatus)
  loading.value = true
  try {
    const res = params.id ? await updateShipmentOrder(params) : await addShipmentOrder(params)
    if (res.code === 200) {
      if (!params.id) {
        form.value.id = res.data ?? form.value.id
      }
      form.value.orderStatus = orderStatus
      return form.value.id
    }
    ElMessage.error(res.msg || '保存失败')
    return null
  } catch (e) {
    return null
  } finally {
    loading.value = false
  }
}

const updateToInvalid = async () => {
  if (isReadOnly.value) {
    return ElMessage.warning(readOnlyTip.value)
  }
  try {
    await proxy?.$modal.confirm('确认作废出库单吗？');
  } catch (e) {
    return
  }
  const id = await doSaveOrder(-1)
  if (id) {
    ElMessage.success('出库单已作废')
    close()
  }
}

/** 生成单号：前缀 + yyyyMMddHHmmss + 3位随机数 */
const generateOrderNo = (prefix) => {
  const now = new Date();
  const pad = (num) => String(num).padStart(2, '0');
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const random = String(Math.floor(Math.random() * 1000)).padStart(3, '0');
  return prefix + timestamp + random;
};

const route = useRoute();
onMounted(() => {
  const id = route.query && route.query.id;
  if (id) {
    loadDetail(id)
  } else {
    form.value.orderNo = generateOrderNo('CK')
  }
})


// 获取详情
const loadDetail = async (id) => {
  loading.value = true
  try {
    const response = await getShipmentOrder(id)
    form.value = {...response.data, details: response.data.details || []}
    // 统一转为字符串，与 el-radio-button 的 option value 类型一致
    if (form.value.shipmentType != null) form.value.shipmentType = String(form.value.shipmentType)
    recalcTotalQuantity()
    // 草稿再次编辑时，回填每个 SKU 在当前仓库的可用库存作为数量上限
    if (!isReadOnly.value) {
      await loadDetailMaxQuantities()
    }
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}

/** 回填明细数量上限（按仓库 + SKU 汇总库存） */
const loadDetailMaxQuantities = async () => {
  if (!form.value.warehouseId || !form.value.details?.length) {
    return
  }
  let stockMap = new Map()
  try {
    const res = await listInventorySummary({
      warehouseId: form.value.warehouseId,
      pageNum: 1,
      pageSize: 1000
    })
    stockMap = new Map((res.rows || []).map(it => [String(it.skuId), it]))
  } catch (e) {
    // 汇总查询失败时回退到按 SKU 查询
  }
  form.value.details.forEach(row => {
    const stock = stockMap.get(String(row.skuId))
    if (stock) {
      row._totalQuantity = Number(stock.quantity || 0)
      row._availableQuantity = Number(stock.availableQuantity ?? stock.quantity ?? 0)
    }
  })
  // 汇总列表分页未覆盖到的明细，按 SKU 单独查询可用库存
  const missingSkuIds = [...new Set(form.value.details
    .filter(row => row._availableQuantity === undefined)
    .map(row => row.skuId))]
  await Promise.all(missingSkuIds.map(async skuId => {
    try {
      const availableRes = await getInventoryAvailable({warehouseId: form.value.warehouseId, skuId})
      const available = Number(availableRes.data)
      form.value.details
        .filter(row => String(row.skuId) === String(skuId))
        .forEach(row => {
          row._availableQuantity = available
        })
    } catch (e) {
      // 单个 SKU 查询失败不影响其它明细
    }
  }))
}

const handleChangeWarehouse = () => {
  if (isReadOnly.value) {
    return
  }
  form.value.details = []
  itemSelectQuery.pageNum = 1
  recalcTotalQuantity()
}

const recalcTotalQuantity = () => {
  let sum = 0
  form.value.details.forEach(it => {
    if (it.quantity) {
      sum += Number(it.quantity)
    }
  })
  form.value.totalQuantity = sum
}

const handleQuantityChange = (row) => {
  const max = getMaxQuantity(row)
  if (max !== undefined && Number(row.quantity) > max) {
    ElMessage.warning(`出库数量不能超过可用库存 ${max}`)
    row.quantity = max
  }
  recalcTotalQuantity()
}

const handleDeleteDetail = (row, index) => {
  if (isReadOnly.value) {
    return ElMessage.warning(readOnlyTip.value)
  }
  if (row.id) {
    proxy.$modal.confirm('确认删除本条商品明细吗？如确认会立即执行！').then(function () {
      loading.value = true;
      return delShipmentOrderDetail(row.id);
    }).then(() => {
      removeDetailRow(row, index)
      proxy.$modal.msgSuccess("删除成功");
    }).catch(() => {
    }).finally(() => {
      loading.value = false
    })
  } else {
    removeDetailRow(row, index)
  }
}

const removeDetailRow = (row, index) => {
  const currentIndex = form.value.details.indexOf(row)
  form.value.details.splice(currentIndex === -1 ? index : currentIndex, 1)
  recalcTotalQuantity()
}

</script>

<style lang="scss" scoped>
@import "@/assets/styles/variables.module";

.btn-box {
  width: calc(100% - #{$base-sidebar-width});
  display: flex;
  align-items: center;
  justify-content: flex-end;
  float: right;
}

.el-statistic__content {
  font-size: 14px;
}

.available-stock {
  color: #e6a23c;
  font-weight: 600;
}

.item-select-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.item-select-tip {
  color: #909399;
  font-size: 13px;
}
</style>
