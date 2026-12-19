<template>
  <WmsPage :row-count="shipmentOrderList.length" :max-height="300" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="出库状态" prop="orderStatus">
          <el-select v-model="queryParams.orderStatus" placeholder="全部" clearable>
            <el-option
              v-for="item in wms_shipment_status"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="出库类型" prop="shipmentType">
          <el-select v-model="queryParams.shipmentType" placeholder="全部" clearable>
            <el-option
              v-for="item in wms_shipment_type"
              :key="item.value"
              :label="item.label"
              :value="item.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="出库单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入出库单号"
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
        <el-form-item label="客户" prop="merchantId">
          <el-select v-model="queryParams.merchantId" clearable filterable placeholder="请选择客户">
            <el-option
              v-for="item in useWmsStore().merchantList"
              :key="item.id"
              :label="item.merchantName"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="仓库" prop="warehouseId">
          <el-select v-model="queryParams.warehouseId" placeholder="请选择仓库" filterable clearable>
            <el-option
              v-for="item in useWmsStore().warehouseList"
              :key="item.id"
              :label="item.warehouseName"
              :value="item.id"
            />
          </el-select>
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button type="primary" plain icon="Plus" @click="handleAdd" v-hasPermi="['wms:shipment:add']" data-menu-id="2115">新增</el-button>
    </template>

    <el-table
      ref="orderTableRef"
      v-loading="loading"
      :data="shipmentOrderList"
      border
      height="100%"
      empty-text="暂无出库单"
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
      <el-table-column label="出库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="来源单号" prop="sourceOrderNo" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.sourceOrderNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="业务单号" prop="bizOrderNo" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.bizOrderNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="仓库" align="left" min-width="120">
        <template #default="{ row }">
          <div>{{ getWarehouseName(row.warehouseId) }}</div>
        </template>
      </el-table-column>
      <el-table-column label="出库类型" align="center" width="120">
        <template #default="{ row }">
          <dict-tag v-if="row.shipmentType !== null && row.shipmentType !== undefined" :options="wms_shipment_type" :value="row.shipmentType" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="出库状态" align="center" width="100">
        <template #default="{ row }">
          <dict-tag :options="wms_shipment_status" :value="row.orderStatus" />
        </template>
      </el-table-column>
      <el-table-column label="客户" align="left" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">
          <div>{{ useWmsStore().merchantMap.get(String(row.merchantId))?.merchantName || '-' }}</div>
        </template>
      </el-table-column>
      <el-table-column label="总数量/总金额(元)" align="left" min-width="140">
        <template #default="{ row }">
          <div class="flex-space-between">
            <span>数量：</span>
            <el-statistic :value="Number(row.totalQuantity)" :precision="0"/>
          </div>
          <div class="flex-space-between" v-if="row.totalAmount || row.totalAmount === 0">
            <span>金额：</span>
            <el-statistic :value="Number(row.totalAmount)" :precision="2"/>
          </div>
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
      <el-table-column label="操作" align="left" class-name="small-padding fixed-width" fixed="right" min-width="387">
        <template #default="scope">
          <el-button link type="primary" @click.stop="handleGoDetail(scope.row)">查看</el-button>
          <el-button
            v-if="isDraft(scope.row)"
            link
            type="primary"
            @click.stop="handleEdit(scope.row)"
            v-hasPermi="['wms:shipment:edit']" data-menu-id="2116">编辑</el-button>
          <el-button
            v-if="isDraft(scope.row)"
            link
            type="primary"
            :loading="actionLoadingId === scope.row.id"
            @click.stop="handleConfirm(scope.row)"
            v-hasPermi="['wms:shipment:confirm']" data-menu-id="2129">确认</el-button>
          <el-button
            v-if="canCancel(scope.row)"
            link
            type="danger"
            :loading="actionLoadingId === scope.row.id"
            @click.stop="handleCancel(scope.row)"
            v-hasPermi="['wms:shipment:cancel']" data-menu-id="2130">取消</el-button>
          <el-button
            link
            type="danger"
            @click.stop="handleDelete(scope.row)"
            v-hasPermi="['wms:shipment:remove']" data-menu-id="2117">删除</el-button>
          <el-button link type="primary" @click.stop="handlePrint(scope.row)" v-hasPermi="['wms:shipment:print']" data-menu-id="2297">打印</el-button>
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
        <div class="detail-title">出库明细{{ currentOrder ? '（' + currentOrder.orderNo + '）' : '' }}</div>
        <el-table
          v-loading="detailLoading"
          class="detail-table"
          :data="detailList"
          border
          height="100%"
          empty-text="请选择上方出库单查看明细"
        >
          <el-table-column label="ID" type="index" width="70" align="center"/>
          <el-table-column label="物料编码" prop="item.itemCode" min-width="130"/>
          <el-table-column label="物料名称" prop="item.itemName" min-width="160"/>
          <el-table-column label="规格" min-width="200">
            <template #default="{ row }">{{ formatSpec(row.itemSku) }}</template>
          </el-table-column>
          <el-table-column label="计划数量" width="100">
            <template #default="{ row }">{{ formatNumber(row.planQuantity ?? row.quantity) }}</template>
          </el-table-column>
          <el-table-column label="实际数量" width="100">
            <template #default="{ row }">{{ formatNumber(row.operatedQuantity) }}</template>
          </el-table-column>
          <el-table-column label="货位编码" prop="stockCode" width="140"/>
          <el-table-column label="仓库" min-width="120" show-overflow-tooltip>
            <template #default="{ row }">{{ getWarehouseName(row.warehouseId ?? currentOrder?.warehouseId) }}</template>
          </el-table-column>
          <el-table-column label="金额" prop="amount" width="100"/>
        </el-table>
      </div>
    </template>
  </WmsPage>
</template>

<script setup name="ShipmentOrder">
import { listShipmentOrder, getShipmentOrder, confirmShipmentOrder, cancelShipmentOrder, delShipmentOrder } from "@/api/wms/shipmentOrder";
import { listByShipmentOrderId } from "@/api/wms/shipmentOrderDetail";
import { getCurrentInstance, onActivated, reactive, ref, toRefs } from "vue";
import { useWmsStore } from "../../../../store/modules/wms";
import { getWarehouseName } from "@/utils/warehouse";
import shipmentPanel from "@/components/PrintTemplate/shipment-panel";
import WmsPage from "@/components/WmsPage/index.vue";
import { formatSpec } from '@/utils/spec';

const { proxy } = getCurrentInstance();
const { wms_shipment_status, wms_shipment_type } = proxy.useDict("wms_shipment_status", "wms_shipment_type");
const shipmentOrderList = ref([]);
const loading = ref(true);
const total = ref(0);
// 操作列按钮 loading（确认/取消）
const actionLoadingId = ref(null);
// 主表选中行（当前查看明细的出库单）
const currentOrder = ref(null)
// 明细列表（未选中主单时为空）
const detailList = ref([])
const detailLoading = ref(false)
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
    shipmentType: undefined,
    merchantId: undefined,
    bizOrderNo: undefined,
    orderStatus: undefined,
    warehouseId: undefined,
  },
});

const { queryParams } = toRefs(data);

/** 查询出库单列表 */
function getList() {
  loading.value = true;
  checkedRows.value = [];
  resetDetail();
  listShipmentOrder({ ...queryParams.value }).then(response => {
    shipmentOrderList.value = response.rows;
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

/** 新增按钮操作：PC 端只建单，不执行出库 */
function handleAdd() {
  proxy.$router.push({ path: '/shipmentOrderEdit' });
}

/** 草稿状态：2 */
function isDraft(row) {
  return row.orderStatus !== null && row.orderStatus !== undefined && Number(row.orderStatus) === 2;
}

/** 可取消：草稿(2)、未出库(0) */
function canCancel(row) {
  return row.orderStatus !== null && row.orderStatus !== undefined && [0, 2].includes(Number(row.orderStatus));
}

/** 编辑草稿（重新进入编辑页） */
function handleEdit(row) {
  proxy.$router.push({ path: '/shipmentOrderEdit', query: { id: row.id } });
}

/** 删除出库单 */
function handleDelete(row) {
  proxy.$modal.confirm('确认删除出库单【' + row.orderNo + '】吗？').then(() => {
    return delShipmentOrder(row.id);
  }).then(() => {
    proxy.$modal.msgSuccess('删除成功');
    getList();
  }).catch(() => {});
}

/** 确认配货：按可用库存分配货位并锁定库存 */
async function handleConfirm(row) {
  try {
    await proxy.$modal.confirm('确认配货出库单【' + row.orderNo + '】吗？确认后系统将按可用库存分配货位并锁定库存。');
  } catch (e) {
    return;
  }
  actionLoadingId.value = row.id;
  try {
    await confirmShipmentOrder(row.id);
    proxy.$modal.msgSuccess('已确认配货，库存已锁定');
    getList();
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    actionLoadingId.value = null;
  }
}

/** 取消出库单：释放锁定库存 */
async function handleCancel(row) {
  try {
    await proxy.$modal.confirm('确认取消出库单【' + row.orderNo + '】吗？取消后将释放已锁定的库存。');
  } catch (e) {
    return;
  }
  actionLoadingId.value = row.id;
  try {
    await cancelShipmentOrder(row.id);
    proxy.$modal.msgSuccess('已取消出库单，锁定库存已释放');
    getList();
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    actionLoadingId.value = null;
  }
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
const isAllChecked = computed(() => shipmentOrderList.value.length > 0 && shipmentOrderList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    shipmentOrderList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !shipmentOrderList.value.some(x => x.id === r.id));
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

/** 主表行点击：加载该出库单的明细 */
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

/** 加载出库单明细 */
function loadOrderDetail(row) {
  const token = ++detailRequestId;
  detailList.value = [];
  detailLoading.value = true;
  listByShipmentOrderId(row.id).then(res => {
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

/** 打印按钮操作 */
async function handlePrint(row) {
  const res = await getShipmentOrder(row.id)
  const shipmentOrder = res.data
  let table = []
  if (shipmentOrder.details?.length) {
    table = shipmentOrder.details.map(detail => {
      return {
        itemName: detail.item?.itemName,
        skuName: detail.itemSku?.skuName,
        quantity: Number(detail.quantity).toFixed(0),
        amount: detail.amount
      }
    })
  }
  const printData = {
    orderNo: shipmentOrder.orderNo,
    optType: proxy.selectDictLabel(wms_shipment_type.value, shipmentOrder.shipmentType ?? shipmentOrder.optType),
    orderStatus: proxy.selectDictLabel(wms_shipment_status.value, shipmentOrder.orderStatus),
    merchantName: useWmsStore().merchantMap.get(String(shipmentOrder.merchantId))?.merchantName,
    bizOrderNo: shipmentOrder.bizOrderNo,
    warehouseName: useWmsStore().warehouseMap.get(String(shipmentOrder.warehouseId))?.warehouseName,
    totalQuantity: Number(shipmentOrder.totalQuantity).toFixed(0),
    totalAmount: ((shipmentOrder.totalAmount || shipmentOrder.totalAmount === 0) ? (shipmentOrder.totalAmount + '元') : ''),
    createBy: shipmentOrder.createBy,
    createTime: proxy.parseTime(shipmentOrder.createTime, '{mm}-{dd} {hh}:{ii}'),
    updateBy: shipmentOrder.updateBy,
    updateTime: proxy.parseTime(shipmentOrder.updateTime, '{mm}-{dd} {hh}:{ii}'),
    remark: shipmentOrder.remark,
    table
  }
  let printTemplate = new proxy.$hiprint.PrintTemplate({template: shipmentPanel})
  printTemplate.print(printData, {}, {
    styleHandler: () => {
      return '<link href="https://cyl-press.oss-cn-shenzhen.aliyuncs.com/print-lock.css" media="print" rel="stylesheet">';
    }
  })
}

/** 主表行样式：可点击 */
function rowClassName() {
  return 'detail-clickable-row'
}

/** 数量展示：空值用 - 占位 */
function formatNumber(value) {
  return value === null || value === undefined || value === '' ? '-' : Number(value);
}

function getRowKey(row) {
  return row.id
}
useWmsStore().getMerchantList();
getList();

// 从编辑/确认页返回列表时重新加载，避免 keep-alive 缓存导致状态不更新
let firstActivated = true
onActivated(() => {
  if (firstActivated) {
    firstActivated = false
    return
  }
  getList()
})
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
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 8px;
  color: #303133;
}
.detail-panel .detail-table {
  flex: 1 1 auto;
  min-height: 0;
}
</style>
