<template>
  <WmsPage :row-count="checkOrderList.length" :max-height="300" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="盘库状态" prop="orderStatus">
          <el-select v-model="queryParams.orderStatus" placeholder="全部" clearable>
            <el-option
              v-for="item in wms_check_status"
              :key="item.value"
              :label="item.label"
              :value="item.value"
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
              v-for="item in warehouseOptions"
              :key="item.id"
              :label="item.warehouseName"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button
        type="primary"
        plain
        icon="Plus"
        @click="handleAdd"
        v-hasPermi="['wms:check:all']"
      >新增</el-button>
    </template>

    <el-table
      ref="checkTableRef"
      v-loading="loading"
      :data="checkOrderList"
      border
      height="100%"
      empty-text="暂无盘库单"
      cell-class-name="vertical-top-cell"
      :row-key="getRowKey"
      highlight-current-row
      @row-click="handleRowClick"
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
            <el-checkbox
              :model-value="isRowChecked(scope.row)"
              @click.stop
              @change="val => toggleRow(scope.row, val)"
            />
            <span>{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="盘库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="仓库" align="left" min-width="140">
        <template #default="{ row }">
          <div>{{ getWarehouseName(row.warehouseId) }}</div>
        </template>
      </el-table-column>
      <el-table-column label="盘点方式" align="center" width="110">
        <template #default="{ row }">
          <dict-tag v-if="row.checkType !== null && row.checkType !== undefined" :options="wms_check_type" :value="row.checkType" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="盘库状态" align="center" width="100">
        <template #default="{ row }">
          <dict-tag :options="wms_check_status" :value="row.orderStatus" />
        </template>
      </el-table-column>
      <el-table-column label="盈亏数" align="right" width="120">
        <template #default="{ row }">
          <el-statistic :value="Number(row.totalQuantity)" :precision="0"/>
        </template>
      </el-table-column>
      <el-table-column label="创建时间" prop="createTime" width="170" align="center">
        <template #default="{ row }">{{ parseTime(row.createTime) || '-' }}</template>
      </el-table-column>
      <el-table-column label="更新时间" prop="updateTime" width="170" align="center">
        <template #default="{ row }">{{ parseTime(row.updateTime) || '-' }}</template>
      </el-table-column>
      <el-table-column label="创建人" prop="createBy" width="100" show-overflow-tooltip />
      <el-table-column label="更新人" prop="updateBy" width="100" show-overflow-tooltip>
        <template #default="{ row }">{{ row.updateBy || '-' }}</template>
      </el-table-column>
      <el-table-column label="备注" prop="remark" min-width="160" show-overflow-tooltip />
      <el-table-column label="操作" align="left" class-name="small-padding fixed-width" width="140" fixed="right">
        <template #default="scope">
          <el-button link type="primary" @click.stop="handleView(scope.row)" v-hasPermi="['wms:check:all']">查看</el-button>
          <el-button
            link
            type="danger"
            @click="handleDelete(scope.row)"
            v-hasPermi="['wms:check:all']"
            :disabled="scope.row.orderStatus === 1"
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

    <el-dialog
      v-model="createVisible"
      title="新建盘点单"
      width="520px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form ref="createFormRef" :model="createForm" :rules="createRules" label-width="90px">
        <el-form-item label="仓库" prop="warehouseId">
          <el-select v-model="createForm.warehouseId" placeholder="请选择仓库" filterable style="width: 100%">
            <el-option
              v-for="item in warehouseOptions"
              :key="item.id"
              :label="item.warehouseName"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="盘点方式" prop="checkType">
          <el-select v-model="createForm.checkType" placeholder="请选择盘点方式" style="width: 100%">
            <el-option
              v-for="item in wms_check_type"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <template v-if="isSpecified">
          <el-form-item label="供应商">
            <el-select v-model="createForm.checkSupplierId" placeholder="请选择供应商" clearable filterable style="width: 100%">
              <el-option
                v-for="item in merchantOptions"
                :key="item.id"
                :label="item.merchantName"
                :value="item.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="物料">
            <el-select v-model="createForm.checkItemId" placeholder="请选择物料" clearable filterable style="width: 100%">
              <el-option v-for="item in itemOptions" :key="item.id" :label="item.itemName" :value="item.id" />
            </el-select>
          </el-form-item>
          <el-form-item label="货位编码">
            <el-input v-model="createForm.checkStockCode" placeholder="请输入货位编码" clearable />
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button type="primary" :loading="creating" @click="submitCreate">创建</el-button>
        <el-button @click="createVisible = false">取消</el-button>
      </template>
    </el-dialog>

    <template #detail>
      <div class="detail-panel">
        <div class="detail-title">盘点明细{{ currentCheckOrder ? `（${currentCheckOrder.orderNo}）` : '' }}</div>
        <div class="detail-table">
          <el-table
            v-loading="detailLoading"
            :data="detailList"
            border
            height="100%"
            :empty-text="currentCheckOrder ? '暂无盘点明细' : '请选择上方盘点单查看明细'"
            cell-class-name="vertical-top-cell"
          >
            <el-table-column label="ID" prop="id" width="100" align="center" />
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
            <el-table-column label="仓库" min-width="120" show-overflow-tooltip>
              <template #default="{ row }">{{ getWarehouseName(row.warehouseId ?? currentCheckOrder?.warehouseId) }}</template>
            </el-table-column>
            <el-table-column label="账面库存" prop="quantity" align="right" width="110">
              <template #default="{ row }">
                <el-statistic :value="Number(row.quantity)" :precision="0" />
              </template>
            </el-table-column>
            <el-table-column label="盘点数量" prop="checkQuantity" align="right" width="110">
              <template #default="{ row }">
                <el-statistic :value="Number(row.checkQuantity)" :precision="0" />
              </template>
            </el-table-column>
            <el-table-column label="盈亏" align="right" width="110">
              <template #default="{ row }">
                <el-statistic :value="Number(row.checkQuantity) - Number(row.quantity)" :precision="0" />
              </template>
            </el-table-column>
            <el-table-column label="创建时间" width="170" align="center">
              <template #default="{ row }">{{ parseTime(row.createTime) || '-' }}</template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </template>
  </WmsPage>
</template>

<script setup name="CheckOrder">
import { addCheckOrder, delCheckOrder, generateCheckOrder, listCheckOrder } from "@/api/wms/checkOrder";
import { listCheckOrderDetail } from "@/api/wms/checkOrderDetail";
import { listItem } from "@/api/wms/item";
import { computed, getCurrentInstance, nextTick, onMounted, reactive, ref, toRefs } from "vue";
import { useWmsStore } from "../../../../store/modules/wms";
import { getWarehouseName } from "@/utils/warehouse";
import WmsPage from "@/components/WmsPage/index.vue";
import { formatSpec } from '@/utils/spec';

const { proxy } = getCurrentInstance();
const { wms_check_status, wms_check_type } = proxy.useDict("wms_check_status", "wms_check_type");
const wmsStore = useWmsStore();
const checkOrderList = ref([]);
const checkedRows = ref([]);
const loading = ref(true);
const total = ref(0);
const checkTableRef = ref(null);
const detailList = ref([]);
const detailLoading = ref(false);
const currentCheckOrder = ref(null);
let detailRequestId = 0;
const data = reactive({
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    orderNo: undefined,
    checkType: undefined,
    orderStatus: undefined,
    warehouseId: undefined,
  },
});
const { queryParams } = toRefs(data);

// ==================== 新建盘点单 ====================
const createVisible = ref(false)
const creating = ref(false)
const createFormRef = ref(null)
const itemOptions = ref([])
const createForm = ref(createEmptyForm())
const createRules = {
  warehouseId: [{ required: true, message: "请选择仓库", trigger: ["blur", "change"] }],
  checkType: [{ required: true, message: "请选择盘点方式", trigger: ["blur", "change"] }],
}
const warehouseOptions = computed(() => wmsStore.warehouseList || [])
const merchantOptions = computed(() => wmsStore.merchantList || [])
// 是否指定盘点
const isSpecified = computed(() => String(createForm.value.checkType) === '3')

function createEmptyForm() {
  return {
    warehouseId: undefined,
    checkType: '1',
    checkSupplierId: undefined,
    checkItemId: undefined,
    checkStockCode: undefined,
  }
}

/** 生成盘点单号：PD + yyyyMMddHHmmss + 3位随机数 */
function generateOrderNo() {
  const now = new Date()
  const pad = value => String(value).padStart(2, '0')
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
  const randomPart = String(Math.floor(Math.random() * 1000)).padStart(3, '0')
  return 'PD' + datePart + randomPart
}

/** 指定盘点条件（去除货位编码首尾空格） */
function getSpecifiedConditions() {
  return {
    checkSupplierId: createForm.value.checkSupplierId || undefined,
    checkItemId: createForm.value.checkItemId || undefined,
    checkStockCode: (createForm.value.checkStockCode || '').trim() || undefined,
  }
}

/** 带盘点条件（仅指定盘生效） */
function getCheckConditionParams() {
  if (!isSpecified.value) {
    return {
      checkSupplierId: undefined,
      checkItemId: undefined,
      checkStockCode: undefined,
    }
  }
  return getSpecifiedConditions()
}

/** 打开新建弹窗 */
function handleAdd() {
  createForm.value = createEmptyForm()
  createVisible.value = true
  nextTick(() => {
    createFormRef.value && createFormRef.value.clearValidate()
  })
  if (!itemOptions.value.length) {
    loadItemOptions()
  }
}

/** 加载指定盘可选物料 */
function loadItemOptions() {
  listItem({}).then(res => {
    itemOptions.value = res.data || []
  }).catch(() => {
    itemOptions.value = []
  })
}

/** 创建盘点单：先按条件命中库存生成明细，再创建单据 */
async function submitCreate() {
  if (creating.value) {
    return
  }
  const valid = await createFormRef.value.validate().catch(() => false)
  if (!valid) {
    return
  }
  if (isSpecified.value) {
    const { checkSupplierId, checkItemId, checkStockCode } = getSpecifiedConditions()
    if (!checkSupplierId && !checkItemId && !checkStockCode) {
      return proxy.$modal.msgWarning('指定盘请至少填写一个条件（供应商/物料/货位编码）')
    }
  }
  creating.value = true
  try {
    const generateRes = await generateCheckOrder({
      warehouseId: createForm.value.warehouseId,
      checkType: createForm.value.checkType,
      ...getCheckConditionParams(),
    })
    const details = generateRes.data || []
    if (!details.length) {
      proxy.$modal.msgWarning('当前条件下没有需要盘点的库存')
      return
    }
    await addCheckOrder({
      orderNo: generateOrderNo(),
      warehouseId: createForm.value.warehouseId,
      checkType: createForm.value.checkType,
      orderStatus: 0,
      ...getCheckConditionParams(),
      details: details.map(it => ({
        skuId: it.skuId,
        quantity: Number(it.quantity ?? 0),
        checkQuantity: Number(it.checkQuantity ?? it.quantity ?? 0),
        stockCode: it.stockCode,
        warehouseId: it.warehouseId,
        inventoryId: it.inventoryId,
      })),
    })
    proxy.$modal.msgSuccess('创建成功')
    createVisible.value = false
    getList()
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    creating.value = false
  }
}

/** 复选框选中状态 */
function isRowChecked(row) {
  return checkedRows.value.some(r => r.id === row.id)
}
/** 切换行选中状态 */
function toggleRow(row, val) {
  if (val) {
    if (!isRowChecked(row)) checkedRows.value.push(row);
  } else {
    checkedRows.value = checkedRows.value.filter(r => r.id !== row.id);
  }
}
/** 表头全选 */
const isAllChecked = computed(() => checkOrderList.value.length > 0 && checkOrderList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    checkOrderList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !checkOrderList.value.some(x => x.id === r.id));
  }
}

/** 查询盘库单列表 */
function getList() {
  loading.value = true;
  checkedRows.value = [];
  resetDetail();
  listCheckOrder({ ...queryParams.value }).then(response => {
    checkOrderList.value = response.rows;
    total.value = response.total;
    loading.value = false;
  });
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.value.pageNum = 1;
  getList();
}

/** 重置按钮操作 */
function resetQuery() {
  proxy.resetForm("queryRef");
  handleQuery();
}

/** 删除按钮操作 */
function handleDelete(row) {
  proxy.$modal.confirm('确认删除盘库单【' + row.orderNo + '】吗？').then(function() {
    loading.value = true;
    return delCheckOrder(row.id);
  }).then(() => {
    proxy.$modal.msgSuccess("删除成功");
    getList();
  }).finally(() => {
    loading.value = false;
  });
}

/** 明细区复位 */
function resetDetail() {
  detailRequestId++
  currentCheckOrder.value = null
  detailList.value = []
  detailLoading.value = false
  checkTableRef.value?.setCurrentRow()
}

/** 主表行点击：加载当前行盘点明细 */
function handleRowClick(row, column, event) {
  if (event?.target?.closest?.('button, .el-checkbox, a')) {
    return
  }
  selectOrder(row)
}

/** 查看：选中当前行并加载盘点明细 */
function handleView(row) {
  checkTableRef.value?.setCurrentRow(row)
  selectOrder(row)
}

/** 加载指定盘点单的明细 */
async function selectOrder(row) {
  currentCheckOrder.value = row
  detailLoading.value = true
  const requestId = ++detailRequestId
  try {
    const res = await listCheckOrderDetail({ orderId: row.id, pageNum: 1, pageSize: 9999 })
    if (requestId !== detailRequestId) return
    detailList.value = res.rows || []
  } catch (e) {
    if (requestId === detailRequestId) detailList.value = []
  } finally {
    if (requestId === detailRequestId) detailLoading.value = false
  }
}

function getRowKey(row) {
  return row.id
}

onMounted(() => {
  if (!wmsStore.warehouseList.length) {
    wmsStore.getWarehouseList()
  }
  if (!wmsStore.merchantList.length) {
    wmsStore.getMerchantList()
  }
})

getList();
</script>
<style lang="scss">
.el-statistic__content {
  font-size: 14px;
}
.el-table .vertical-top-cell {
  vertical-align: top
}

/* 主从页面：下方明细区 */
.detail-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 8px 12px;
  box-sizing: border-box;
}
.detail-panel .detail-title {
  flex: 0 0 auto;
  margin-bottom: 8px;
  font-weight: bold;
}
.detail-panel .detail-table {
  flex: 1 1 auto;
  min-height: 0;
}
.detail-panel .detail-table .el-table {
  height: 100%;
}
</style>
