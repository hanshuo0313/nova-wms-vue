<template>
  <WmsPage :row-count="receiptOrderList.length" :max-height="300" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="入库状态" prop="orderStatus">
          <el-select v-model="queryParams.orderStatus" placeholder="全部" clearable>
            <el-option
              v-for="item in wms_receipt_status"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="入库类型" prop="receiptType">
          <el-select v-model="queryParams.receiptType" placeholder="全部" clearable>
            <el-option
              v-for="item in wms_receipt_type"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="入库单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入入库单号"
            clearable
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="业务单号" prop="bizOrderNo">
          <el-input
            v-model="queryParams.bizOrderNo"
            placeholder="请输入业务单号"
            clearable
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="供应商" prop="merchantId">
          <el-select v-model="queryParams.merchantId" clearable filterable placeholder="请选择供应商">
            <el-option
              v-for="item in useWmsStore().merchantList"
              :key="item.id"
              :label="item.merchantName"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button type="primary" plain icon="Plus" @click="handleAdd" v-hasPermi="['wms:receipt:add']" data-menu-id="2112">新增</el-button>
    </template>

    <el-table
      ref="orderTableRef"
      v-loading="loading"
      :data="receiptOrderList"
      border
      height="100%"
      empty-text="暂无入库单"
      cell-class-name="vertical-top-cell"
      :row-key="getRowKey"
      :row-class-name="rowClassName"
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
          <div class="wms-id-cell" @click.stop>
            <el-checkbox :model-value="isRowChecked(scope.row)" @change="val => toggleRow(scope.row, val)" />
            <span>{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="入库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="来源单号" prop="sourceOrderNo" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.sourceOrderNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="业务单号" prop="bizOrderNo" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.bizOrderNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="仓库" align="left" min-width="120">
        <template #default="{ row }">
          <div>{{ useWmsStore().warehouseMap.get(String(row.warehouseId))?.warehouseName }}</div>
        </template>
      </el-table-column>
      <el-table-column label="入库类型" align="center" width="110">
        <template #default="{ row }">
          <dict-tag v-if="row.receiptType !== null && row.receiptType !== undefined" :options="wms_receipt_type" :value="row.receiptType" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="入库状态" align="center" width="100">
        <template #default="{ row }">
          <dict-tag :options="wms_receipt_status" :value="row.orderStatus" />
        </template>
      </el-table-column>
      <el-table-column label="收货状态" align="center" width="100">
        <template #default="{ row }">
          <el-tag v-if="receiveStatusValue(row) !== null" :type="receiveStatusType(receiveStatusValue(row))" effect="light">
            {{ receiveStatusLabel(receiveStatusValue(row)) }}
          </el-tag>
        </template>
      </el-table-column>
      <el-table-column label="物流单号" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">{{ row.logisticsNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="供应商" align="left" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <div>{{ useWmsStore().merchantMap.get(String(row.merchantId))?.merchantName || '-' }}</div>
        </template>
      </el-table-column>
      <el-table-column label="计划数量" prop="totalQuantity" width="110" align="center" />
      <el-table-column label="操作数量" prop="operatedQuantity" width="110" align="center" />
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
      <el-table-column label="操作" align="left" class-name="small-padding fixed-width" fixed="right" min-width="168">
        <template #default="scope">
          <el-button link type="primary" @click.stop="handleGoDetail(scope.row)">查看</el-button>
          <el-button link type="primary" @click.stop="handleEdit(scope.row)" v-hasPermi="['wms:receipt:edit']" data-menu-id="2113">编辑</el-button>
          <el-button link type="danger" @click.stop="handleDelete(scope.row)" v-hasPermi="['wms:receipt:remove']" data-menu-id="2114">删除</el-button>
          <el-button link type="primary" @click.stop="handlePrint(scope.row)" v-hasPermi="['wms:receipt:print']" data-menu-id="2288">打印</el-button>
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

    <template #detail>
      <div class="detail-panel">
        <div class="detail-title">
          <span>入库明细{{ currentOrder ? '（' + currentOrder.orderNo + '）' : '' }}</span>
          <template v-if="currentOrder">
            <span class="detail-meta" v-if="receiveStatusValue(currentOrder) !== null">
              收货状态：
              <el-tag size="small" :type="receiveStatusType(receiveStatusValue(currentOrder))" effect="light">
                {{ receiveStatusLabel(receiveStatusValue(currentOrder)) }}
              </el-tag>
            </span>
            <span class="detail-meta">物流单号：{{ currentOrder.logisticsNo || '-' }}</span>
          </template>
        </div>
        <el-table
          v-loading="detailLoading"
          class="detail-table"
          :data="detailList"
          border
          height="100%"
          empty-text="请选择上方入库单查看明细"
        >
          <el-table-column label="ID" type="index" width="70" align="center"/>
          <el-table-column label="物料编码" prop="item.itemCode" min-width="130"/>
          <el-table-column label="物料名称" prop="item.itemName" min-width="160"/>
          <el-table-column label="规格" min-width="200">
            <template #default="{ row }">{{ formatSpec(row.itemSku) }}</template>
          </el-table-column>
          <el-table-column label="数量" prop="quantity" width="100"/>
          <el-table-column label="收货数量" width="100" align="right">
            <template #default="{ row }">{{ formatDetailQuantity(row.receivedQuantity) }}</template>
          </el-table-column>
          <el-table-column label="合格数量" width="100" align="right">
            <template #default="{ row }">{{ formatDetailQuantity(row.qualifiedQuantity) }}</template>
          </el-table-column>
          <el-table-column label="不合格数量" width="110" align="right">
            <template #default="{ row }">{{ formatDetailQuantity(row.unqualifiedQuantity) }}</template>
          </el-table-column>
          <el-table-column label="待上架数量" width="110" align="right">
            <template #default="{ row }">{{ formatPendingPutaway(row) }}</template>
          </el-table-column>
          <el-table-column label="批次" width="120" show-overflow-tooltip>
            <template #default="{ row }">{{ row.batchNo || '-' }}</template>
          </el-table-column>
          <el-table-column label="不合格原因" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.defectReason || '-' }}</template>
          </el-table-column>
          <el-table-column label="货位编码" prop="stockCode" width="140"/>
          <el-table-column label="金额" prop="amount" width="100"/>
        </el-table>
      </div>
    </template>
  </WmsPage>
</template>

<script setup name="ReceiptOrder">
import { getReceiptOrder, listReceiptOrder, delReceiptOrder } from "@/api/wms/receiptOrder";
import { listByReceiptOrderId } from "@/api/wms/receiptOrderDetail";
import { getCurrentInstance, reactive, ref, toRefs } from "vue";
import { useWmsStore } from "../../../../store/modules/wms";
import receiptPanel from "@/components/PrintTemplate/receipt-panel";
import WmsPage from "@/components/WmsPage/index.vue";
import { formatSpec } from '@/utils/spec';

const { proxy } = getCurrentInstance();
const { wms_receipt_status, wms_receipt_type } = proxy.useDict("wms_receipt_status", "wms_receipt_type");
const receiptOrderList = ref([]);
const loading = ref(true);
const total = ref(0);
// 主表选中行（当前查看明细的入库单）
const currentOrder = ref(null)
// 明细列表（未选中主单时为空）
const detailList = ref([])
const detailLoading = ref(false)
// 收货状态：0待收货 1待质检 2待入库 3已入库 4已拒收
const RECEIVE_STATUS_MAP = {
  0: { label: '待收货', type: 'info' },
  1: { label: '待质检', type: 'warning' },
  2: { label: '待入库', type: '' },
  3: { label: '已入库', type: 'success' },
  4: { label: '已拒收', type: 'danger' }
}
// 主表实例，用于保持高亮行与选中行一致
const orderTableRef = ref(null)
// 明细请求序号，避免快速切换单据时旧响应覆盖新数据
let detailRequestId = 0
// 当前页勾选的行（翻页/查询后清空）
const checkedRows = ref([])
const data = reactive({
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    orderNo: undefined,
    receiptType: undefined,
    merchantId: undefined,
    bizOrderNo: undefined,
    orderStatus: undefined,
  },
});

const { queryParams } = toRefs(data);

/** 查询入库单列表 */
function getList() {
  loading.value = true;
  checkedRows.value = [];
  resetDetail();
  listReceiptOrder({ ...queryParams.value }).then(response => {
    receiptOrderList.value = response.rows;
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

/** 新增按钮操作：PC 端只建单，不执行入库 */
function handleAdd() {
  proxy.$router.push({ path: '/receiptOrderEdit' });
}

/** 编辑入库单 */
function handleEdit(row) {
  proxy.$router.push({ path: '/receiptOrderEdit', query: { id: row.id } });
}

/** 删除入库单 */
function handleDelete(row) {
  proxy.$modal.confirm('确认删除入库单【' + row.orderNo + '】吗？').then(() => {
    return delReceiptOrder(row.id);
  }).then(() => {
    proxy.$modal.msgSuccess('删除成功');
    getList();
  }).catch(() => {});
}

/** 复选框选中状态 */
function isRowChecked(row) {
  return checkedRows.value.some(r => r.id === row.id);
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
const isAllChecked = computed(() => receiptOrderList.value.length > 0 && receiptOrderList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    receiptOrderList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !receiptOrderList.value.some(x => x.id === r.id));
  }
}

/** 复位明细面板：未选中主单时明细为空 */
function resetDetail() {
  detailRequestId++;
  currentOrder.value = null;
  detailList.value = [];
  detailLoading.value = false;
  orderTableRef.value?.setCurrentRow();
}

/** 主表行点击：加载该入库单的明细 */
function handleRowClick(row) {
  if (currentOrder.value && currentOrder.value.id === row.id) {
    return;
  }
  currentOrder.value = row;
  loadOrderDetail(row);
}

/** 查看按钮：选中当前行并加载明细 */
function handleGoDetail(row) {
  orderTableRef.value?.setCurrentRow(row);
  handleRowClick(row);
}

/** 加载入库单明细 */
function loadOrderDetail(row) {
  const token = ++detailRequestId;
  detailList.value = [];
  detailLoading.value = true;
  listByReceiptOrderId(row.id).then(res => {
    if (token !== detailRequestId) {
      return;
    }
    detailList.value = res.data || [];
  }).catch(() => {
    if (token !== detailRequestId) {
      return;
    }
    detailList.value = [];
  }).finally(() => {
    if (token === detailRequestId) {
      detailLoading.value = false;
    }
  });
}

/** 收货状态值：非采购入库单无收货流程，保持空值 */
function receiveStatusValue(row) {
  const value = row ? row.receiveStatus : null
  if (value === null || value === undefined || value === '') {
    return null
  }
  return Number(value)
}

/** 收货状态文案 */
function receiveStatusLabel(value) {
  return RECEIVE_STATUS_MAP[value]?.label || ''
}

/** 收货状态标签颜色 */
function receiveStatusType(value) {
  return RECEIVE_STATUS_MAP[value]?.type || 'info'
}

/** 明细数量展示：空值显示 - */
function formatDetailQuantity(value) {
  if (value === null || value === undefined || value === '') {
    return '-'
  }
  const number = Number(value)
  return Number.isNaN(number) ? String(value) : String(number)
}

/** 待上架数量：待上架数量 - 已上架数量，不小于 0（与 PAD 上架口径一致，PC 仅查看） */
function formatPendingPutaway(row) {
  const pending = row ? row.pendingPutawayQuantity : null
  if (pending === null || pending === undefined || pending === '') {
    return '-'
  }
  const pendingNumber = Number(pending)
  if (Number.isNaN(pendingNumber)) {
    return String(pending)
  }
  const operatedNumber = Number(row.operatedQuantity) || 0
  return String(Math.max(pendingNumber - operatedNumber, 0))
}

/** 打印按钮操作 */
async function handlePrint(row) {
  const res = await getReceiptOrder(row.id)
  const receiptOrder = res.data
  let table = []
  if (receiptOrder.details?.length) {
    table = receiptOrder.details.map(detail => {
      return {
        itemName: detail.item?.itemName,
        skuName: detail.itemSku?.skuName,
        quantity: Number(detail.quantity).toFixed(0),
        amount: detail.amount
      }
    })
  }
  const printData = {
    orderNo: receiptOrder.orderNo,
    optType: proxy.selectDictLabel(wms_receipt_type.value, receiptOrder.receiptType ?? receiptOrder.optType),
    orderStatus: proxy.selectDictLabel(wms_receipt_status.value, receiptOrder.orderStatus),
    merchantName: useWmsStore().merchantMap.get(String(receiptOrder.merchantId))?.merchantName,
    bizOrderNo: receiptOrder.bizOrderNo,
    warehouseName: useWmsStore().warehouseMap.get(String(receiptOrder.warehouseId))?.warehouseName,
    totalQuantity: Number(receiptOrder.totalQuantity).toFixed(0),
    totalAmount: ((receiptOrder.totalAmount || receiptOrder.totalAmount === 0) ? (receiptOrder.totalAmount + '元') : ''),
    createBy: receiptOrder.createBy,
    createTime: proxy.parseTime(receiptOrder.createTime, '{mm}-{dd} {hh}:{ii}'),
    updateBy: receiptOrder.updateBy,
    updateTime: proxy.parseTime(receiptOrder.updateTime, '{mm}-{dd} {hh}:{ii}'),
    remark: receiptOrder.remark,
    table
  }
  let printTemplate = new proxy.$hiprint.PrintTemplate({template: receiptPanel})
  printTemplate.print(printData, {}, {
    styleHandler: () => {
      return '<link href="https://cyl-press.oss-cn-shenzhen.aliyuncs.com/print-lock.css" media="print" rel="stylesheet">'
    }
  })
}

/** 主表行样式：可点击 */
function rowClassName() {
  return 'detail-clickable-row'
}

function getRowKey(row) {
  return row.id
}
useWmsStore().getMerchantList();
getList();
</script>
<style lang="scss">
.el-statistic__content {
  font-size: 14px;
}
.el-table .vertical-top-cell {
  vertical-align: top
}
/* 主从页面：主表可点击行 */
.el-table .detail-clickable-row {
  cursor: pointer;
}
/* 主从页面：明细面板 */
.detail-panel {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 8px 12px;
  box-sizing: border-box;
}
.detail-panel .detail-title {
  flex: 0 0 auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 8px;
  color: #303133;
}
.detail-panel .detail-meta {
  font-weight: 400;
  color: #606266;
}
.qc-tip {
  margin-bottom: 10px;
  color: #606266;
  font-size: 13px;
  line-height: 20px;
}
.detail-panel .detail-table {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
