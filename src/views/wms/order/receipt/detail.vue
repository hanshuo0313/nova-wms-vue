<template>
  <WmsPage :row-count="detailList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="入库单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入入库单号"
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
      </el-form>
    </template>

    <el-table
      v-loading="loading"
      :data="detailList"
      border
      height="100%"
      empty-text="暂无入库明细"
      cell-class-name="vertical-top-cell"
    >
      <el-table-column label="ID" width="110" align="center">
        <template #default="scope">
          <div class="wms-id-cell">
            <el-checkbox :model-value="isRowChecked(scope.row)" @change="val => toggleRow(scope.row, val)" />
            <span>{{ (queryParams.pageNum - 1) * queryParams.pageSize + scope.$index + 1 }}</span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="入库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="入库类型" align="center" width="110">
        <template #default="{ row }">
          <dict-tag v-if="row.orderType !== null && row.orderType !== undefined" :options="wms_receipt_type" :value="row.orderType" />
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
          <el-tag
            v-if="orderInfo(row.orderNo) && receiveStatusValue(orderInfo(row.orderNo)) !== null"
            :type="receiveStatusType(receiveStatusValue(orderInfo(row.orderNo)))"
            effect="light"
          >
            {{ receiveStatusLabel(receiveStatusValue(orderInfo(row.orderNo))) }}
          </el-tag>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="物流单号" min-width="150" show-overflow-tooltip>
        <template #default="{ row }">{{ (orderInfo(row.orderNo) || {}).logisticsNo || '-' }}</template>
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
      <el-table-column label="数量" prop="quantity" width="100" align="right" />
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
      <el-table-column label="货位编码" prop="stockCode" width="140" />
      <el-table-column label="仓库" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ getWarehouseName(row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="创建时间" prop="createTime" width="170" align="center">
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

<script setup name="ReceiptOrderDetail">
import { getCurrentInstance, onMounted, reactive, ref, toRefs } from 'vue';
import { listReceiptOrder } from '@/api/wms/receiptOrder';
import { listReceiptOrderDetail } from '@/api/wms/receiptOrderDetail';
import WmsPage from '@/components/WmsPage/index.vue';
import { useWmsStore } from '@/store/modules/wms';
import { formatSpec } from '@/utils/spec';

const { proxy } = getCurrentInstance();
const { wms_receipt_status, wms_receipt_type } = proxy.useDict('wms_receipt_status', 'wms_receipt_type');
const wmsStore = useWmsStore();

const detailList = ref([]);
const checkedRows = ref([]);
const loading = ref(true);
const total = ref(0);
// 收货状态：0待收货 1待质检 2待入库 3已入库
const RECEIVE_STATUS_MAP = {
  0: { label: '待收货', type: 'info' },
  1: { label: '待质检', type: 'warning' },
  2: { label: '待入库', type: '' },
  3: { label: '已入库', type: 'success' }
};
// 入库单收货信息（明细接口不返回，按单号补充加载）
const orderInfoMap = ref(new Map());
const orderInfoCache = new Map();
let orderInfoSeq = 0;

const data = reactive({
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    orderNo: undefined,
    warehouseId: undefined
  }
});

const { queryParams } = toRefs(data);

const getWarehouseName = (warehouseId) => wmsStore.warehouseMap.get(String(warehouseId))?.warehouseName || '-';

/** 收货状态值：非采购入库单无收货流程，保持空值 */
const receiveStatusValue = (info) => {
  const value = info ? info.receiveStatus : null;
  if (value === null || value === undefined || value === '') {
    return null;
  }
  return Number(value);
};
/** 收货状态文案 */
const receiveStatusLabel = (value) => RECEIVE_STATUS_MAP[value]?.label || '';
/** 收货状态标签颜色 */
const receiveStatusType = (value) => RECEIVE_STATUS_MAP[value]?.type || 'info';
/** 明细数量展示：空值显示 - */
const formatDetailQuantity = (value) => {
  if (value === null || value === undefined || value === '') {
    return '-';
  }
  const number = Number(value);
  return Number.isNaN(number) ? String(value) : String(number);
};
/** 待上架数量：待上架数量 - 已上架数量，不小于 0（与 PAD 上架口径一致，PC 仅查看） */
const formatPendingPutaway = (row) => {
  const pending = row ? row.pendingPutawayQuantity : null;
  if (pending === null || pending === undefined || pending === '') {
    return '-';
  }
  const pendingNumber = Number(pending);
  if (Number.isNaN(pendingNumber)) {
    return String(pending);
  }
  const operatedNumber = Number(row.operatedQuantity) || 0;
  return String(Math.max(pendingNumber - operatedNumber, 0));
};
/** 按单号获取收货信息，未加载时返回 null */
const orderInfo = (orderNo) => orderInfoMap.value.get(orderNo) || null;

/** 补充加载当前页明细对应的入库单收货状态与物流单号 */
async function loadOrderInfos(rows) {
  const seq = ++orderInfoSeq;
  const orderNos = [...new Set((rows || []).map(row => row.orderNo).filter(Boolean))];
  const missing = orderNos.filter(orderNo => !orderInfoCache.has(orderNo));
  await Promise.all(missing.map(async orderNo => {
    try {
      const res = await listReceiptOrder({ orderNo, pageNum: 1, pageSize: 10 });
      const orderRows = res.rows || [];
      const matched = orderRows.find(order => order.orderNo === orderNo) || orderRows[0];
      if (matched) {
        orderInfoCache.set(orderNo, {
          receiveStatus: matched.receiveStatus,
          logisticsNo: matched.logisticsNo
        });
      }
    } catch (e) {
      // 忽略：收货状态列显示 -
    }
  }));
  const map = new Map();
  orderNos.forEach(orderNo => {
    if (orderInfoCache.has(orderNo)) {
      map.set(orderNo, orderInfoCache.get(orderNo));
    }
  });
  if (seq !== orderInfoSeq) {
    return;
  }
  orderInfoMap.value = map;
}

/** 复选框选中状态 */
const isRowChecked = (row) => checkedRows.value.some(r => r.id === row.id);
/** 切换行选中状态 */
const toggleRow = (row, val) => {
  if (val) {
    if (!isRowChecked(row)) checkedRows.value.push(row);
  } else {
    checkedRows.value = checkedRows.value.filter(r => r.id !== row.id);
  }
};

/** 按单号查询主单 id：明细接口仅支持按 orderId 过滤 */
async function resolveOrderId(orderNo) {
  const res = await listReceiptOrder({ orderNo, pageNum: 1, pageSize: 10 });
  const rows = res.rows || [];
  if (!rows.length) {
    proxy.$modal.msgWarning('未找到入库单号为【' + orderNo + '】的入库单');
    return null;
  }
  const matched = rows.find(it => it.orderNo === orderNo) || rows[0];
  if (matched) {
    orderInfoCache.set(orderNo, {
      receiveStatus: matched.receiveStatus,
      logisticsNo: matched.logisticsNo
    });
  }
  return matched?.id ?? null;
}

/** 查询入库明细列表 */
async function getList() {
  checkedRows.value = [];
  loading.value = true;
  orderInfoSeq++;
  orderInfoMap.value = new Map();
  try {
    const orderNo = (queryParams.value.orderNo || '').trim();
    let orderId;
    if (orderNo) {
      orderId = await resolveOrderId(orderNo);
      if (orderId === null) {
        detailList.value = [];
        total.value = 0;
        return;
      }
    }
    const res = await listReceiptOrderDetail({
      orderId,
      warehouseId: queryParams.value.warehouseId,
      pageNum: queryParams.value.pageNum,
      pageSize: queryParams.value.pageSize
    });
    detailList.value = res.rows || [];
    total.value = res.total || 0;
    loadOrderInfos(detailList.value);
  } catch (e) {
    detailList.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.value.pageNum = 1;
  getList();
}

/** 重置按钮操作 */
function resetQuery() {
  proxy.resetForm('queryRef');
  handleQuery();
}

onMounted(() => {
  if (!wmsStore.warehouseList.length) {
    wmsStore.getWarehouseList();
  }
  getList();
});
</script>

<style lang="scss">
.el-statistic__content {
  font-size: 14px;
}
.el-table .vertical-top-cell {
  vertical-align: top;
}
</style>
