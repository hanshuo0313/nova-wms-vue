<template>
  <WmsPage :row-count="inventoryList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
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
        <el-form-item label="物料编码" prop="itemCode">
          <el-input v-model="queryParams.itemCode" placeholder="请输入物料编码" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="物料名称" prop="itemName">
          <el-input v-model="queryParams.itemName" placeholder="请输入物料名称" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="供应商" prop="supplierId">
          <el-select v-model="queryParams.supplierId" placeholder="请选择供应商" filterable clearable>
            <el-option
              v-for="merchant in wmsStore.merchantList"
              :key="merchant.id"
              :label="merchant.merchantName"
              :value="merchant.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="分类" prop="itemCategory">
          <el-select v-model="queryParams.itemCategory" placeholder="请选择分类" filterable clearable>
            <el-option
              v-for="category in wmsStore.itemCategoryList"
              :key="category.id"
              :label="category.categoryName"
              :value="category.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="等级" prop="itemLevel">
          <el-select v-model="queryParams.itemLevel" placeholder="请选择等级" filterable clearable>
            <el-option v-for="dict in product_level" :key="dict.value" :label="dict.label" :value="dict.value" />
          </el-select>
        </el-form-item>
        <el-form-item label="型号" prop="itemModel">
          <el-input v-model="queryParams.itemModel" placeholder="请输入型号" clearable @keyup.enter="handleQuery" />
        </el-form-item>
        <el-form-item label="货位编码" prop="stockCode">
          <el-input v-model="queryParams.stockCode" placeholder="请输入货位编码" clearable @keyup.enter="handleQuery" />
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button type="success" plain icon="Download" :loading="exportLoading" @click="handleExport">导出Excel</el-button>
    </template>

    <el-table v-loading="loading" :data="inventoryList" border height="100%" empty-text="暂无库存数据">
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
      <el-table-column label="仓库" prop="warehouseName" min-width="120" show-overflow-tooltip />
      <el-table-column label="物料编码" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="物料名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemName || '-' }}</template>
      </el-table-column>
      <el-table-column label="供应商" prop="supplierName" min-width="130" show-overflow-tooltip />
      <el-table-column label="分类" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemCategoryName || '-' }}</template>
      </el-table-column>
      <el-table-column label="等级" min-width="90" align="center">
        <template #default="{ row }">
          <dict-tag :options="product_level" :value="row.item?.itemLevel" />
        </template>
      </el-table-column>
      <el-table-column label="型号" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.item?.itemModel || '-' }}</template>
      </el-table-column>
      <el-table-column label="规格" min-width="250" show-overflow-tooltip>
        <template #default="{ row }">
          {{ formatSpecText(row.itemSku) }}
        </template>
      </el-table-column>
      <el-table-column label="货位编码" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.stockCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="库存" min-width="100" align="center">
        <template #default="{ row }">{{ formatQuantity(row.quantity) }}</template>
      </el-table-column>
      <el-table-column label="锁定库存" min-width="100" align="center">
        <template #default="{ row }">{{ formatQuantity(row.lockedQuantity) }}</template>
      </el-table-column>
      <el-table-column label="可用库存" min-width="100" align="center">
        <template #default="{ row }">{{ formatQuantity(row.availableQuantity != null ? row.availableQuantity : Number(row.quantity || 0) - Number(row.lockedQuantity || 0)) }}</template>
      </el-table-column>
      <el-table-column label="动碰次数" min-width="100" align="center">
        <template #default="{ row }">{{ formatQuantity(row.moveCount) }}</template>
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

<script setup name="Inventory">
import { getCurrentInstance, onMounted, ref } from 'vue';
import { getInventoryPage } from '@/api/wms/inventory';
import WmsPage from '@/components/WmsPage/index.vue';
import { useWmsStore } from '@/store/modules/wms';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

const { proxy } = getCurrentInstance();
const { product_level } = proxy.useDict('product_level');
const wmsStore = useWmsStore();

const inventoryList = ref([]);
const checkedRows = ref([]);
const loading = ref(true);
const total = ref(0);
const exportLoading = ref(false);

const queryParams = ref({
  pageNum: 1,
  pageSize: 10,
  warehouseId: undefined,
  itemCode: undefined,
  itemName: undefined,
  supplierId: undefined,
  itemCategory: undefined,
  itemLevel: undefined,
  itemModel: undefined,
  stockCode: undefined
});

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
const isAllChecked = computed(() => inventoryList.value.length > 0 && inventoryList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    inventoryList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !inventoryList.value.some(x => x.id === r.id));
  }
}

/** 查询库存列表 */
const getList = async () => {
  checkedRows.value = [];
  loading.value = true;
  try {
    const res = await getInventoryPage(queryParams.value);
    inventoryList.value = res.rows || [];
    total.value = res.total || 0;
  } catch (e) {
    inventoryList.value = [];
    total.value = 0;
  } finally {
    loading.value = false;
  }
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

const formatQuantity = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

/** 规格：长*宽*高/体积/重量，空值用 - 占位并保留分隔符 */
const formatSpecText = (itemSku) => {
  if (!itemSku) return '-';
  const hasValue = (value) => value !== null && value !== undefined && value !== '';
  const values = [itemSku.length, itemSku.width, itemSku.height, itemSku.volume, itemSku.netWeight];
  if (values.every((value) => !hasValue(value))) return '-';
  const [length, width, height, volume, netWeight] = values.map((value) => (hasValue(value) ? value : '-'));
  return `${length}*${width}*${height}/${volume}/${netWeight}`;
};

/** 导出库存查询结果 */
const handleExport = async () => {
  exportLoading.value = true;
  try {
    const res = await getInventoryPage({ ...queryParams.value, pageNum: 1, pageSize: 99999 });
    const rows = res.rows || [];
    if (rows.length === 0) {
      proxy?.$modal.msgWarning('没有可导出的数据');
      return;
    }
    const getLevelLabel = (value) => {
      const dict = product_level.value?.find((item) => String(item.value) === String(value));
      return dict ? dict.label : (value ?? '');
    };
    const exportData = rows.map((row) => ({
      '仓库': row.warehouseName || '',
      '物料编码': row.item?.itemCode || '',
      '物料名称': row.item?.itemName || '',
      '供应商': row.supplierName || '',
      '分类': row.item?.itemCategoryName || '',
      '等级': getLevelLabel(row.item?.itemLevel),
      '型号': row.item?.itemModel || '',
      '长(cm)': row.itemSku?.length ?? '',
      '宽(cm)': row.itemSku?.width ?? '',
      '高(cm)': row.itemSku?.height ?? '',
      '体积': row.itemSku?.volume ?? '',
      '重量(kg)': row.itemSku?.netWeight ?? '',
      '货位编码': row.stockCode || '',
      '库存': Number(row.quantity) || 0,
      '动碰次数': Number(row.moveCount) || 0
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [
      { wch: 16 }, { wch: 16 }, { wch: 24 }, { wch: 18 },
      { wch: 16 }, { wch: 10 }, { wch: 16 }, { wch: 10 },
      { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 12 },
      { wch: 14 }, { wch: 10 }, { wch: 12 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '库存查询');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([wbout], { type: 'application/octet-stream' }), `库存查询_${new Date().getTime()}.xlsx`);
  } catch (e) {
    proxy?.$modal.msgError('导出失败：' + (e.message || e));
  } finally {
    exportLoading.value = false;
  }
};

onMounted(() => {
  if (!wmsStore.warehouseList.length) wmsStore.getWarehouseList();
  if (!wmsStore.merchantList.length) wmsStore.getMerchantList();
  if (!wmsStore.itemCategoryList.length) wmsStore.getItemCategoryList();
  getList();
});
</script>
