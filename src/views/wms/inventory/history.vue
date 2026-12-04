<template>
  <WmsPage :row-count="inventoryHistoryList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="订单类型" prop="orderType">
          <el-select v-model="queryParams.orderType" placeholder="请选择订单类型" clearable @change="handleQuery">
            <el-option label="全部" :value="-1" />
            <el-option
              v-for="item in wms_inventory_history_type"
              :key="item.value"
              :label="item.label"
              :value="Number(item.value)"
            />
          </el-select>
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
        <el-form-item label="操作单号" prop="orderNo">
          <el-input v-model="queryParams.orderNo" placeholder="请输入操作单号" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="商品名称" prop="itemName">
          <el-input v-model="queryParams.itemName" placeholder="请输入商品名称" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="商品编号" prop="itemCode">
          <el-input v-model="queryParams.itemCode" placeholder="请输入商品编号" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="规格名称" prop="skuName">
          <el-input v-model="queryParams.skuName" placeholder="请输入规格名称" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="规格编号" prop="skuCode">
          <el-input v-model="queryParams.skuCode" placeholder="请输入规格编号" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="操作时间" prop="createTimeRange">
          <el-date-picker
            v-model="queryParams.createTimeRange"
            type="datetimerange"
            range-separator="至"
            value-format="YYYY-MM-DD HH:mm:ss"
            format="YYYY-MM-DD HH:mm:ss"
            :default-time="defaultTime"
            start-placeholder="开始时间"
            end-placeholder="结束时间"
          />
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button type="success" plain icon="Download" :loading="exportLoading" @click="handleExport">导出Excel</el-button>
    </template>

    <el-table
      v-loading="loading"
      :data="inventoryHistoryList"
      border
      height="100%"
      empty-text="暂无库存记录"
      cell-class-name="vertical-top-cell"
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
      <el-table-column label="操作单号" prop="orderNo" min-width="160" show-overflow-tooltip />
      <el-table-column label="商品名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemName || '-' }}</template>
      </el-table-column>
      <el-table-column label="商品编号" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="供应商" min-width="130" show-overflow-tooltip>
        <template #default="{ row }">
          {{ row.supplierName || getMerchantName(row.item?.unit) }}
        </template>
      </el-table-column>
      <el-table-column label="规格信息" min-width="170" show-overflow-tooltip>
        <template #default="{ row }">
          <div>{{ row.itemSku?.skuName || '-' }}</div>
          <div v-if="row.itemSku?.skuCode">规格编号：{{ row.itemSku.skuCode }}</div>
        </template>
      </el-table-column>
      <el-table-column label="订单类型" align="center" min-width="100">
        <template #default="{ row }">
          <dict-tag :options="wms_inventory_history_type" :value="row.orderType" />
        </template>
      </el-table-column>
      <el-table-column label="仓库" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ getWarehouseName(row.warehouseId) }}</template>
      </el-table-column>
      <el-table-column label="库位编号" min-width="110" show-overflow-tooltip>
        <template #default="{ row }">{{ row.stockCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="操作前" align="right" min-width="100">
        <template #default="{ row }">
          <el-statistic v-if="hasValue(row.beforeQuantity)" :value="Number(row.beforeQuantity)" :precision="0" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="操作后" align="right" min-width="100">
        <template #default="{ row }">
          <el-statistic v-if="hasValue(row.afterQuantity)" :value="Number(row.afterQuantity)" :precision="0" />
          <span v-else>-</span>
        </template>
      </el-table-column>
      <el-table-column label="数量/金额(元)" min-width="170">
        <template #default="{ row }">
          <div class="flex-space-between">
            <div>数量：</div>
            <el-statistic :value="Number(row.quantity)" :precision="0" />
          </div>
          <div class="flex-space-between" v-if="hasValue(row.amount)">
            <div>金额：</div>
            <el-statistic :value="Number(row.amount)" :precision="2" />
          </div>
        </template>
      </el-table-column>
      <el-table-column label="操作时间" prop="createTime" min-width="170" />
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

<script setup name="InventoryHistory">
import { getCurrentInstance, onMounted, reactive, ref } from 'vue';
import { listInventoryHistory } from '@/api/wms/inventoryHistory';
import WmsPage from '@/components/WmsPage/index.vue';
import { useWmsStore } from '@/store/modules/wms';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const defaultTime = reactive([new Date(0, 0, 0, 0, 0, 0), new Date(0, 0, 0, 23, 59, 59)]);
const { proxy } = getCurrentInstance();
const { wms_inventory_history_type } = proxy.useDict('wms_inventory_history_type');
const wmsStore = useWmsStore();

const inventoryHistoryList = ref([]);
const checkedRows = ref([]);
const loading = ref(true);
const total = ref(0);
const exportLoading = ref(false);
const queryRef = ref(null);

const queryParams = ref({
  pageNum: 1,
  pageSize: 10,
  orderType: -1,
  orderNo: undefined,
  itemName: undefined,
  itemCode: undefined,
  skuName: undefined,
  skuCode: undefined,
  warehouseId: undefined,
  merchantId: undefined,
  createTimeRange: undefined
});

const hasValue = (value) => value !== null && value !== undefined && value !== '';
const getWarehouseName = (warehouseId) => wmsStore.warehouseMap.get(String(warehouseId))?.warehouseName || '-';
const getMerchantName = (merchantId) => wmsStore.merchantMap.get(String(merchantId))?.merchantName || '-';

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
/** 表头全选 */
const isAllChecked = computed(() => inventoryHistoryList.value.length > 0 && inventoryHistoryList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    inventoryHistoryList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !inventoryHistoryList.value.some(x => x.id === r.id));
  }
}

/** 查询库存记录列表 */
const getList = () => {
  checkedRows.value = [];
  const { createTimeRange, ...params } = queryParams.value;
  const query = { ...params };
  if (query.orderType === -1) {
    query.orderType = null;
  }
  if (createTimeRange) {
    query.startTime = createTimeRange[0];
    query.endTime = createTimeRange[1];
  }
  loading.value = true;
  listInventoryHistory(query)
    .then((response) => {
      inventoryHistoryList.value = response.rows || [];
      total.value = response.total || 0;
    })
    .catch(() => {
      inventoryHistoryList.value = [];
      total.value = 0;
    })
    .finally(() => {
      loading.value = false;
    });
};

/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

/** 重置按钮操作 */
const resetQuery = () => {
  proxy.resetForm('queryRef');
  handleQuery();
};

/** 导出库存记录 */
const handleExport = async () => {
  exportLoading.value = true;
  try {
    const { createTimeRange, ...params } = queryParams.value;
    const query = {
      ...params,
      pageNum: 1,
      pageSize: 99999,
      ...(createTimeRange ? { startTime: createTimeRange[0], endTime: createTimeRange[1] } : {})
    };
    if (query.orderType === -1) {
      query.orderType = null;
    }
    const res = await listInventoryHistory(query);
    const rows = res.rows || [];
    if (rows.length === 0) {
      proxy?.$modal.msgWarning('没有可导出的数据');
      return;
    }

    const getTypeLabel = (value) => {
      const dict = wms_inventory_history_type.value?.find((item) => String(item.value) === String(value));
      return dict ? dict.label : (value ?? '');
    };

    const exportData = rows.map((row) => ({
      '操作单号': row.orderNo || '',
      '物料名称': row.item?.itemName || '',
      '物料编码': row.item?.itemCode || '',
      '供应商': row.supplierName || getMerchantName(row.item?.unit),
      '规格名称': row.itemSku?.skuName || '',
      '规格编号': row.itemSku?.skuCode || '',
      '订单类型': getTypeLabel(row.orderType),
      '仓库': getWarehouseName(row.warehouseId),
      '库位编号': row.stockCode || '-',
      '操作前': hasValue(row.beforeQuantity) ? Number(row.beforeQuantity) : '',
      '操作后': hasValue(row.afterQuantity) ? Number(row.afterQuantity) : '',
      '数量': Number(row.quantity) || 0,
      '金额(元)': hasValue(row.amount) ? Number(row.amount) : '',
      '创建时间': row.createTime || ''
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [
      { wch: 20 }, { wch: 20 }, { wch: 16 }, { wch: 14 },
      { wch: 18 }, { wch: 16 }, { wch: 12 }, { wch: 14 },
      { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 10 },
      { wch: 12 }, { wch: 20 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '库存记录');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([wbout], { type: 'application/octet-stream' }), `库存记录_${new Date().getTime()}.xlsx`);
  } catch (e) {
    proxy?.$modal.msgError('导出失败：' + (e.message || e));
  } finally {
    exportLoading.value = false;
  }
};

onMounted(() => {
  if (!wmsStore.warehouseList.length) wmsStore.getWarehouseList();
  if (!wmsStore.merchantList.length) wmsStore.getMerchantList();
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
