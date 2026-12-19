<template>
  <WmsPage :row-count="movementOrderList.length" :max-height="300" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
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
              v-for="item in wmsStore.warehouseList"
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
        v-hasPermi="['wms:movement:add']" data-menu-id="2118">新增</el-button>
    </template>

    <el-table
      ref="movementTableRef"
      v-loading="loading"
      :data="movementOrderList"
      border
      height="100%"
      empty-text="暂无移库单"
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
      <el-table-column label="移库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="源仓库" align="left" min-width="120">
        <template #default="{ row }">
          <div>{{ getWarehouseName(row.sourceWarehouseId) }}</div>
        </template>
      </el-table-column>
      <el-table-column label="目标仓库" align="left" min-width="120">
        <template #default="{ row }">
          <div>{{ getWarehouseName(row.targetWarehouseId) }}</div>
        </template>
      </el-table-column>
      <el-table-column label="移库状态" align="center" width="100">
        <template #default="{ row }">
          <el-tag v-if="Number(row.orderStatus) === 2" type="info">草稿</el-tag>
          <dict-tag v-else :options="wms_movement_status" :value="row.orderStatus" />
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
          <el-button
            link
            type="primary"
            @click="handleUpdate(scope.row)"
            v-hasPermi="['wms:movement:edit']"
            :disabled="[-1, 1].includes(scope.row.orderStatus)" data-menu-id="2119">修改</el-button>
          <el-button
            v-if="isDraft(scope.row)"
            link
            type="primary"
            :loading="actionLoadingId === scope.row.id"
            @click.stop="handleConfirm(scope.row)"
            v-hasPermi="['wms:movement:confirm']" data-menu-id="2131">确认</el-button>
          <el-button link type="primary" @click.stop="handleView(scope.row)">
            查看
          </el-button>
          <el-button
            link
            type="danger"
            @click="handleDelete(scope.row)"
            v-hasPermi="['wms:movement:remove']"
            :disabled="scope.row.orderStatus === 1" data-menu-id="2120">删除</el-button>
          <el-button link type="primary" @click="handlePrint(scope.row)" v-hasPermi="['wms:movement:print']" data-menu-id="2280">打印</el-button>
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
        <div class="detail-title">移库明细{{ currentOrder ? `（${currentOrder.orderNo}）` : '' }}</div>
        <div class="detail-table">
          <el-table
            v-loading="detailLoading"
            :data="detailList"
            border
            height="100%"
            :empty-text="currentOrder ? '暂无移库明细' : '请选择上方移库单查看明细'"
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
            <el-table-column label="类型" align="center" width="90">
              <template #default="{ row }">{{ getDirectionLabel(row.direction) }}</template>
            </el-table-column>
            <el-table-column label="计划数量" prop="planQuantity" align="right" width="110">
              <template #default="{ row }">
                <el-statistic :value="getPlanQuantity(row)" :precision="0" />
              </template>
            </el-table-column>
            <el-table-column label="实际数量" prop="operatedQuantity" align="right" width="110">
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
        </div>
      </div>
    </template>
  </WmsPage>
</template>

<script setup name="MovementOrder">
import { listMovementOrder, delMovementOrder, getMovementOrder, confirmMovementOrder } from "@/api/wms/movementOrder";
import { listMovementOrderDetail } from "@/api/wms/movementOrderDetail";
import { computed, getCurrentInstance, reactive, ref, toRefs } from "vue";
import { useWmsStore } from "../../../../store/modules/wms";
import { getWarehouseName } from "@/utils/warehouse";
import movementPanel from "@/components/PrintTemplate/movement-panel";
import WmsPage from "@/components/WmsPage/index.vue";
import { formatSpec } from '@/utils/spec';

const { proxy } = getCurrentInstance();
const { wms_movement_status } = proxy.useDict("wms_movement_status");
const wmsStore = useWmsStore();
const movementOrderList = ref([]);
const checkedRows = ref([]);
const loading = ref(true);
const total = ref(0);
const movementTableRef = ref(null);
const detailList = ref([]);
const detailLoading = ref(false);
const currentOrder = ref(null);
// 操作列按钮 loading（确认）
const actionLoadingId = ref(null);
let detailRequestId = 0;
const data = reactive({
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    orderNo: undefined,
    orderStatus: undefined,
    warehouseId: undefined,
  },
});

const { queryParams } = toRefs(data);

/** 查询移库单列表 */
function getList() {
  loading.value = true;
  checkedRows.value = [];
  resetDetail();
  const { pageNum, pageSize, orderNo, orderStatus, warehouseId } = queryParams.value;
  // 移库单仓库可能为源仓库或目标仓库：选中仓库时分别查询后合并，再由前端分页
  if (hasValue(warehouseId)) {
    const base = { orderNo, orderStatus };
    const page = { pageNum: 1, pageSize: 9999 };
    Promise.all([
      listMovementOrder({ ...base, ...page, sourceWarehouseId: warehouseId }),
      listMovementOrder({ ...base, ...page, targetWarehouseId: warehouseId })
    ]).then(([sourceRes, targetRes]) => {
      const all = [...(sourceRes.rows || []), ...(targetRes.rows || [])];
      const merged = [...new Map(all.map(it => [it.id, it])).values()]
        .sort((a, b) => (toTime(b.createTime) - toTime(a.createTime)) || (Number(b.id) || 0) - (Number(a.id) || 0));
      total.value = merged.length;
      const start = (pageNum - 1) * pageSize;
      movementOrderList.value = merged.slice(start, start + pageSize);
    }).catch(() => {
      movementOrderList.value = [];
      total.value = 0;
    }).finally(() => {
      loading.value = false;
    });
    return;
  }
  listMovementOrder({ ...queryParams.value }).then(response => {
    movementOrderList.value = response.rows;
    total.value = response.total;
  }).finally(() => {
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

/** 新增按钮操作 */
function handleAdd() {
  proxy.$router.push({ path: "/movementOrderEdit" });
}

/** 删除按钮操作 */
function handleDelete(row) {
  proxy.$modal.confirm('确认删除移库单【' + row.orderNo + '】吗？').then(function() {
    loading.value = true;
    return delMovementOrder(row.id);
  }).then(() => {
    proxy.$modal.msgSuccess("删除成功");
    getList();
  }).finally(() => {
    loading.value = false;
  });
}

function handleUpdate(row) {
  proxy.$router.push({ path: "/movementOrderEdit", query: { id: row.id } });
}

/** 草稿状态：2 */
function isDraft(row) {
  return row.orderStatus !== null && row.orderStatus !== undefined && Number(row.orderStatus) === 2;
}

/** 确认移库单：按可用库存配货并生成出库/入库明细 */
async function handleConfirm(row) {
  try {
    await proxy.$modal.confirm('确认移库单【' + row.orderNo + '】吗？确认后系统将按可用库存分配货位并生成出库/入库明细。');
  } catch (e) {
    return;
  }
  actionLoadingId.value = row.id;
  try {
    await confirmMovementOrder(row.id);
    proxy.$modal.msgSuccess('移库单已确认，已按可用库存配货');
    getList();
  } catch (e) {
    // 错误提示由请求拦截器统一处理
  } finally {
    actionLoadingId.value = null;
  }
}

/** 明细类型：1=出库 2=入库 */
function getDirectionLabel(direction) {
  if (Number(direction) === 1) return '出库';
  if (Number(direction) === 2) return '入库';
  return '-';
}

/** 计划数量：优先 planQuantity，兼容旧数据 quantity */
function getPlanQuantity(row) {
  const value = row?.planQuantity ?? row?.quantity;
  return value === null || value === undefined || value === '' ? 0 : Number(value);
}

/** 实际数量：出库行取已拣数量，入库行取已上架数量 */
function getOperatedQuantity(row) {
  const value = Number(row?.direction) === 2 ? row?.putawayQuantity : row?.operatedQuantity;
  return value === null || value === undefined || value === '' ? 0 : Number(value);
}

/** 货位编码：出库行取源货位，入库行优先取目标货位 */
function getStockCode(row) {
  const value = Number(row?.direction) === 2
    ? (row?.targetStockCode || row?.stockCode)
    : row?.stockCode;
  return value || '-';
}

/** 打印按钮操作 */
async function handlePrint(row) {
  const res = await getMovementOrder(row.id)
  const movementOrder = res.data
  let table = []
  if (movementOrder.details?.length) {
    table = movementOrder.details.map(detail => {
      return {
        itemName: detail.item?.itemName,
        skuName: detail.itemSku?.skuName,
        quantity: Number(detail.quantity).toFixed(0)
      }
    })
  }
  const printData = {
    orderNo: movementOrder.orderNo,
    orderStatus: proxy.selectDictLabel(wms_movement_status.value, movementOrder.orderStatus),
    sourceWarehouseName: useWmsStore().warehouseMap.get(String(movementOrder.sourceWarehouseId))?.warehouseName,
    targetWarehouseName: useWmsStore().warehouseMap.get(String(movementOrder.targetWarehouseId))?.warehouseName,
    totalQuantity: Number(movementOrder.totalQuantity).toFixed(0),
    createBy: movementOrder.createBy,
    createTime: proxy.parseTime(movementOrder.createTime, '{mm}-{dd} {hh}:{ii}'),
    updateBy: movementOrder.updateBy,
    updateTime: proxy.parseTime(movementOrder.updateTime, '{mm}-{dd} {hh}:{ii}'),
    remark: movementOrder.remark,
    table
  }
  let printTemplate = new proxy.$hiprint.PrintTemplate({template: movementPanel})
  printTemplate.print(printData, {}, {
    styleHandler: () => {
      let css = '<link href="https://cyl-press.oss-cn-shenzhen.aliyuncs.com/print-lock.css" media="print" rel="stylesheet">';
      return css
    }
  })
}

/** 明细区复位 */
function resetDetail() {
  detailRequestId++
  currentOrder.value = null
  detailList.value = []
  detailLoading.value = false
  movementTableRef.value?.setCurrentRow()
}

/** 主表行点击：加载当前行移库明细 */
function handleRowClick(row, column, event) {
  if (event?.target?.closest?.('button, .el-checkbox, a')) {
    return
  }
  selectOrder(row)
}

/** 查看：选中当前行并加载移库明细 */
function handleView(row) {
  movementTableRef.value?.setCurrentRow(row)
  selectOrder(row)
}

/** 加载指定移库单的明细 */
async function selectOrder(row) {
  currentOrder.value = row
  detailLoading.value = true
  const requestId = ++detailRequestId
  try {
    const res = await listMovementOrderDetail({ orderId: row.id, pageNum: 1, pageSize: 9999 })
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

const hasValue = (value) => value !== null && value !== undefined && value !== ''

const toTime = (value) => {
  if (!value) return 0
  const time = new Date(String(value).replace(/-/g, '/')).getTime()
  return Number.isFinite(time) ? time : 0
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
const isAllChecked = computed(() => movementOrderList.value.length > 0 && movementOrderList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    movementOrderList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !movementOrderList.value.some(x => x.id === r.id));
  }
}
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
.detail-panel .sku-spec {
  line-height: 1.4;
}
</style>
