<template>
  <div>
    <div class="receipt-order-edit-wrapper app-container" style="margin-bottom: 60px" v-loading="loading">
      <el-card header="移库单基本信息">
        <el-form label-width="108px" :model="form" ref="movementForm" :rules="rules">
          <el-row :gutter="24">
            <el-col :span="11">
              <el-form-item label="移库单号" prop="orderNo">
                <el-input class="w200" v-model="form.orderNo" placeholder="移库单号"
                          :disabled="form.id"></el-input>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="源仓库" prop="sourceWarehouseId">
                <el-select v-model="form.sourceWarehouseId" placeholder="请选择源仓库" @change="handleChangeSourceWarehouse"
                           filterable>
                  <el-option v-for="item in useWmsStore().warehouseList" :key="item.id" :label="item.warehouseName"
                             :value="item.id"/>
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="目标仓库" prop="targetWarehouseId">
                <el-select v-model="form.targetWarehouseId" placeholder="请选择目标仓库"
                           filterable style="width: 100%">
                  <el-option v-for="item in useWmsStore().warehouseList" :key="item.id" :label="item.warehouseName"
                             :value="item.id"/>
                </el-select>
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
                ></el-input>
              </el-form-item>
            </el-col>

            <el-col :span="6">
              <el-form-item label="总金额" prop="totalAmount">
                <el-input-number style="width: 100%;" v-model="form.totalAmount" :precision="2" :min="0"></el-input-number>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="总数量" prop="totalQuantity">
                <el-input-number v-model="form.totalQuantity" :controls="false" :precision="0"
                                 :disabled="true" style="width: 100%"></el-input-number>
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
              :disabled="!!(form.sourceWarehouseId && form.targetWarehouseId)"
              content="请先选择源仓库和目标仓库！"
            >
              <template #reference>
                <el-button type="primary" plain="plain" size="default" @click="showAddItem" icon="Plus"
                           :disabled="!form.sourceWarehouseId || !form.targetWarehouseId">添加商品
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
            <el-table-column label="移库数量" prop="quantity" width="180">
              <template #default="{ row }">
                <el-input-number
                  v-model="row.quantity"
                  placeholder="移库数量"
                  :min="1"
                  :precision="0"
                  @change="handleChangeQuantity(row)"
                ></el-input-number>
              </template>
            </el-table-column>
            <el-table-column label="操作" align="right" fixed="right" min-width="96">
              <template #default="{ row, $index }">
                <el-button icon="Delete" type="danger" plain size="small"
                           @click="handleDeleteDetail(row, $index)" link>删除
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
          <el-button @click="updateToInvalid" type="danger" v-if="form.id">作废</el-button>
          <el-button @click="save" type="primary">保存</el-button>
          <el-button @click="cancel" class="mr10">取消</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup name="MovementOrderEdit">
import {getCurrentInstance, onMounted, reactive, ref, toRefs} from "vue";
import {addMovementOrder, getMovementOrder, updateMovementOrder} from "@/api/wms/movementOrder";
import {delMovementOrderDetail} from "@/api/wms/movementOrderDetail";
import {getInventoryAvailable, listInventorySummary} from "@/api/wms/inventory";
import {ElMessage} from "element-plus";
import {useRoute} from "vue-router";
import {useWmsStore} from '@/store/modules/wms'

const {proxy} = getCurrentInstance();

const loading = ref(false)
const initFormData = {
  id: undefined,
  orderNo: undefined,
  // 2=草稿（保存后可在列表操作列确认配货）
  orderStatus: 2,
  remark: undefined,
  totalAmount: undefined,
  sourceWarehouseId: undefined,
  targetWarehouseId: undefined,
  totalQuantity: 0,
  details: [],
}
const data = reactive({
  form: {...initFormData},
  rules: {
    orderNo: [
      {required: true, message: "移库单号不能为空", trigger: "blur"}
    ],
    sourceWarehouseId: [
      {required: true, message: "请选择源仓库", trigger: ['blur', 'change']}
    ],
    targetWarehouseId: [
      {required: true, message: "请选择目标仓库", trigger: ['blur', 'change']}
    ],
  }
});
const {form, rules} = toRefs(data);
const cancel = async () => {
  try {
    await proxy?.$modal.confirm('确认取消编辑移库单吗？');
  } catch (e) {
    return
  }
  close()
}
const close = () => {
  const obj = {path: "/movement/order"};
  proxy?.$tab.closeOpenPage(obj);
}

// 添加商品弹窗：按库存汇总选择，只展示当前源仓库有库存的物料（不展示货位）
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
  if (!form.value.sourceWarehouseId || !form.value.targetWarehouseId) {
    return ElMessage.warning('请先选择源仓库和目标仓库！')
  }
  itemSelectQuery.itemCode = ''
  itemSelectQuery.itemName = ''
  itemSelectQuery.pageNum = 1
  itemSelectSelection.value = []
  itemSelectVisible.value = true
  loadItemSelectList()
}

const loadItemSelectList = async () => {
  if (!form.value.sourceWarehouseId) {
    itemSelectList.value = []
    itemSelectTotal.value = 0
    return
  }
  itemSelectLoading.value = true
  try {
    const res = await listInventorySummary({
      warehouseId: form.value.sourceWarehouseId,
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
      sourceWarehouseId: form.value.sourceWarehouseId,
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

// 初始化movement-form ref
const movementForm = ref()

const save = async () => {
  try {
    await proxy?.$modal.confirm('确认保存移库单吗？');
  } catch (e) {
    return
  }
  await doSave(2)
}

const getParams = (orderStatus) => {
  recalcTotalQuantity()
  let details = []
  if (form.value.details?.length) {
    // 确认前只传 skuId、数量与仓库，货位由后端确认配货时按可用库存分配
    details = form.value.details.map(it => {
      return {
        skuId: it.skuId,
        quantity: it.quantity,
        sourceWarehouseId: form.value.sourceWarehouseId,
        targetWarehouseId: form.value.targetWarehouseId,
      }
    })
  }
  return {
    id: form.value.id,
    orderNo: form.value.orderNo,
    orderStatus,
    remark: form.value.remark,
    totalQuantity: form.value.totalQuantity,
    totalAmount: form.value.totalAmount,
    sourceWarehouseId: form.value.sourceWarehouseId,
    targetWarehouseId: form.value.targetWarehouseId,
    details: details
  }
}

const validateForm = () => new Promise((resolve) => {
  if (!movementForm.value) {
    return resolve(false)
  }
  movementForm.value.validate((valid) => resolve(!!valid))
})

const validateDetails = () => {
  for (const row of form.value.details || []) {
    const quantity = Number(row.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0) {
      ElMessage.error('移库数量必须大于 0')
      return false
    }
    const max = getMaxQuantity(row)
    if (max !== undefined && quantity > max) {
      ElMessage.error(`移库数量不能超过可用库存 ${max}`)
      return false
    }
  }
  return true
}

const doSave = async (orderStatus) => {
  const valid = await validateForm()
  if (!valid) {
    return ElMessage.error('请填写必填项')
  }
  if (!validateDetails()) {
    return
  }
  const params = getParams(orderStatus)
  loading.value = true
  try {
    const res = params.id ? await updateMovementOrder(params) : await addMovementOrder(params)
    if (res.code === 200) {
      ElMessage.success(res.msg || (orderStatus === -1 ? '移库单已作废' : '保存成功'))
      close()
    } else {
      ElMessage.error(res.msg || '保存失败')
    }
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}

const updateToInvalid = async () => {
  try {
    await proxy?.$modal.confirm('确认作废移库单吗？');
  } catch (e) {
    return
  }
  await doSave(-1)
}

/** 生成移库单号：Mov + yyyyMMddHHmmss（共17位） */
const generateOrderNo = () => {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  return 'Mov' + timestamp
}

const route = useRoute();
onMounted(() => {
  const id = route.query && route.query.id;
  if (id) {
    loadDetail(id)
  } else {
    form.value.orderNo = generateOrderNo()
  }
})

// 获取移库单详情
const loadDetail = async (id) => {
  loading.value = true
  try {
    const response = await getMovementOrder(id)
    // 已确认的单据会同时存在出库(direction=1)与入库(direction=2)明细，编辑时只回显计划行
    const details = (response.data.details || [])
      .filter(it => Number(it.direction) !== 2)
      .map(it => ({
        ...it,
        quantity: it.planQuantity ?? it.quantity,
        sourceWarehouseId: it.sourceWarehouseId ?? response.data.sourceWarehouseId,
      }))
    form.value = {...response.data, details}
    recalcTotalQuantity()
    await loadDetailMaxQuantities()
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    loading.value = false
  }
}

/** 回填明细数量上限（按源仓库 + SKU 汇总库存） */
const loadDetailMaxQuantities = async () => {
  if (!form.value.sourceWarehouseId || !form.value.details?.length) {
    return
  }
  let stockMap = new Map()
  try {
    const res = await listInventorySummary({
      warehouseId: form.value.sourceWarehouseId,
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
      const availableRes = await getInventoryAvailable({warehouseId: form.value.sourceWarehouseId, skuId})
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

const handleChangeSourceWarehouse = () => {
  form.value.details = []
  itemSelectQuery.pageNum = 1
  recalcTotalQuantity()
}

const handleChangeQuantity = (row) => {
  const max = getMaxQuantity(row)
  if (max !== undefined && Number(row.quantity) > max) {
    ElMessage.warning(`移库数量不能超过可用库存 ${max}`)
    row.quantity = max
  }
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

const handleDeleteDetail = (row, index) => {
  if (row.id) {
    proxy.$modal.confirm('确认删除本条商品明细吗？如确认会立即执行！').then(function () {
      loading.value = true
      return delMovementOrderDetail(row.id);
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
