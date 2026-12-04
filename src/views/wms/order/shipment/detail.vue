<template>
  <WmsPage :row-count="detailList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="出库单号" prop="orderNo">
          <el-input
            v-model="queryParams.orderNo"
            placeholder="请输入出库单号"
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
      empty-text="暂无出库明细"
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
      <el-table-column label="出库单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="出库类型" align="center" width="120">
        <template #default="{ row }">
          <dict-tag v-if="row.orderType !== null && row.orderType !== undefined" :options="wms_shipment_type" :value="row.orderType" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="出库状态" align="center" width="100">
        <template #default="{ row }">
          <dict-tag :options="wms_shipment_status" :value="row.orderStatus" />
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
      <el-table-column label="计划数量" width="110" align="right">
        <template #default="{ row }">{{ formatNumber(row.planQuantity ?? row.quantity) }}</template>
      </el-table-column>
      <el-table-column label="实际数量" width="110" align="right">
        <template #default="{ row }">{{ formatNumber(row.operatedQuantity) }}</template>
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

<script setup name="ShipmentOrderDetail">
import { getCurrentInstance, onMounted, reactive, ref, toRefs } from 'vue';
import { listShipmentOrder } from '@/api/wms/shipmentOrder';
import { listShipmentOrderDetail } from '@/api/wms/shipmentOrderDetail';
import WmsPage from '@/components/WmsPage/index.vue';
import { useWmsStore } from '@/store/modules/wms';

const { proxy } = getCurrentInstance();
const { wms_shipment_status, wms_shipment_type } = proxy.useDict('wms_shipment_status', 'wms_shipment_type');
const wmsStore = useWmsStore();

const detailList = ref([]);
const checkedRows = ref([]);
const loading = ref(true);
const total = ref(0);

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

/** 数量展示：空值用 - 占位 */
const formatNumber = (value) => (value === null || value === undefined || value === '' ? '-' : Number(value));

/** 规格展示：长*宽*高/体积/重量，缺失用 - 占位，整体为空返回 - */
const formatSpec = (itemSku) => {
  if (!itemSku) {
    return '-';
  }
  const value = (v) => (v === null || v === undefined || v === '' ? '-' : v);
  const fields = [itemSku.length, itemSku.width, itemSku.height, itemSku.volume, itemSku.netWeight];
  if (fields.every(it => it === null || it === undefined || it === '')) {
    return '-';
  }
  return `${value(itemSku.length)}*${value(itemSku.width)}*${value(itemSku.height)}/${value(itemSku.volume)}/${value(itemSku.netWeight)}`;
};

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
  const res = await listShipmentOrder({ orderNo, pageNum: 1, pageSize: 10 });
  const rows = res.rows || [];
  if (!rows.length) {
    proxy.$modal.msgWarning('未找到出库单号为【' + orderNo + '】的出库单');
    return null;
  }
  const matched = rows.find(it => it.orderNo === orderNo) || rows[0];
  return matched?.id ?? null;
}

/** 查询出库明细列表 */
async function getList() {
  checkedRows.value = [];
  loading.value = true;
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
    const res = await listShipmentOrderDetail({
      orderId,
      warehouseId: queryParams.value.warehouseId,
      pageNum: queryParams.value.pageNum,
      pageSize: queryParams.value.pageSize
    });
    detailList.value = res.rows || [];
    total.value = res.total || 0;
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
