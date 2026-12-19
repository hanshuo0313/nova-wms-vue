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
      </el-form>
    </template>

    <template #toolbar>
      <el-button
        type="warning"
        plain
        icon="ShoppingCart"
        :loading="purchaseLoading"
        @click="handleGeneratePurchaseOrder"
       v-hasPermi="['wms:inventory:generatePurchase']" data-menu-id="2135">
        一键生成采购单<span v-if="checkedRows.length">（已选 {{ checkedRows.length }} 项）</span>
      </el-button>
    </template>

    <el-table
      v-loading="loading"
      :data="inventoryList"
      border
      height="100%"
      empty-text="暂无安全库存预警数据"
      :row-class-name="rowClassName"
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
      <el-table-column label="安全库存水位" min-width="130" align="center">
        <template #default="{ row }">
          <span class="safety-stock-value">{{ formatQuantity(row.item?.safetyStock) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="现有库存数" min-width="110" align="center">
        <template #default="{ row }">
          <span class="current-stock-value">{{ formatQuantity(row.quantity) }}</span>
        </template>
      </el-table-column>
      <el-table-column label="库存差异数" min-width="120" align="center">
        <template #default="{ row }">
          <span class="stock-diff-value">{{ formatStockDiff(row) }}</span>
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
  </WmsPage>
</template>

<script setup name="InventoryAlert">
import { getCurrentInstance, onMounted, ref } from 'vue';
import { getInventoryAlert } from '@/api/wms/inventory';
import { addPurchaseOrder } from '@/api/wms/purchaseOrder';
import WmsPage from '@/components/WmsPage/index.vue';
import { useWmsStore } from '@/store/modules/wms';

const { proxy } = getCurrentInstance();
const { product_level } = proxy.useDict('product_level');
const wmsStore = useWmsStore();

const inventoryList = ref([]);
const checkedRows = ref([]);
const loading = ref(true);
const purchaseLoading = ref(false);
const total = ref(0);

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

/** 查询安全库存预警列表 */
const getList = async () => {
  checkedRows.value = [];
  loading.value = true;
  try {
    const res = await getInventoryAlert(queryParams.value);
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

/** 预警行是仓库+SKU汇总数据，可能没有数据库主键 id；使用稳定的业务组合键 */
const getRowCheckKey = (row) => {
  if (!row) return ''
  if (row.id !== null && row.id !== undefined && row.id !== '') return String(row.id)
  return [row.warehouseId, row.skuId, row.stockCode || ''].join('::')
}
/** 复选框选中状态 */
const isRowChecked = (row) => checkedRows.value.some(r => getRowCheckKey(r) === getRowCheckKey(row));
/** 切换行选中状态 */
const toggleRow = (row, val) => {
  const key = getRowCheckKey(row);
  if (val) {
    if (!isRowChecked(row)) checkedRows.value.push(row);
  } else {
    checkedRows.value = checkedRows.value.filter(r => getRowCheckKey(r) !== key);
  }
};
/** 表头全选 */
const isAllChecked = computed(() => inventoryList.value.length > 0 && inventoryList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    inventoryList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !inventoryList.value.some(x => getRowCheckKey(x) === getRowCheckKey(r)));
  }
}

const formatQuantity = (value) => {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
};

/** 库存差异数 = 安全库存水位 - 现有库存数 */
const formatStockDiff = (row) => {
  const safetyStock = formatQuantity(row.item?.safetyStock);
  const quantity = formatQuantity(row.quantity);
  return Number((safetyStock - quantity).toFixed(2));
};

/** 预警行高亮：严重缺货红色，其余橙色 */
const rowClassName = ({ row }) => {
  const quantity = formatQuantity(row.quantity);
  const safetyStock = formatQuantity(row.item?.safetyStock);
  if (safetyStock > 0 && quantity <= safetyStock * 0.5) {
    return 'alert-row-danger';
  }
  return 'alert-row-warning';
};

/** 解析供应商 ID，兼容 item.supplierId、item.unit 及按名称匹配 */
const resolveSupplierId = (row) => {
  const item = row.item || {};
  if (item.supplierId !== null && item.supplierId !== undefined && item.supplierId !== '') {
    return item.supplierId;
  }
  if (item.unit !== null && item.unit !== undefined && item.unit !== '') {
    return item.unit;
  }
  const merchant = wmsStore.merchantList.find((entry) => entry.merchantName === row.supplierName);
  return merchant?.id;
};

/** 一键生成采购单 */
const handleGeneratePurchaseOrder = async () => {
  const source = checkedRows.value.length ? checkedRows.value : inventoryList.value;
  if (source.length === 0) {
    proxy?.$modal.msgWarning('没有可生成采购单的预警数据');
    return;
  }

  const rows = source.filter((row) => {
    const quantity = formatQuantity(row.quantity);
    const safetyStock = formatQuantity(row.item?.safetyStock);
    return safetyStock > quantity;
  });
  if (rows.length === 0) {
    proxy?.$modal.msgWarning('所选数据无需补货');
    return;
  }

  const warehouseIds = [...new Set(rows.map((row) => row.warehouseId))];
  if (warehouseIds.length > 1) {
    proxy?.$modal.msgWarning('采购单仅支持一个仓库，请先按仓库筛选后再生成');
    return;
  }

  const details = [];
  for (const row of rows) {
    const supplierId = resolveSupplierId(row);
    if (supplierId === null || supplierId === undefined || supplierId === '') {
      proxy?.$modal.msgWarning(`物料【${row.item?.itemName || row.stockCode || row.id}】缺少供应商，无法生成采购单`);
      return;
    }
    const quantity = formatQuantity(row.quantity);
    const safetyStock = formatQuantity(row.item?.safetyStock);
    const purchaseQuantity = Number((safetyStock - quantity).toFixed(2));
    if (purchaseQuantity <= 0) continue;
    details.push({ skuId: row.skuId, supplierId, purchaseQuantity });
  }

  if (details.length === 0) {
    proxy?.$modal.msgWarning('可补货数量为 0，无需生成采购单');
    return;
  }

  const scopeText = checkedRows.value.length ? '选中的' : '当前页的';
  try {
    await proxy.$modal.confirm(`确认为${scopeText} ${details.length} 个物料生成采购单吗？`);
  } catch (e) {
    return;
  }

  purchaseLoading.value = true;
  try {
    await addPurchaseOrder({
      warehouseId: warehouseIds[0],
      orderStatus: 0,
      details
    });
    proxy?.$modal.msgSuccess(`采购单生成成功，共 ${details.length} 个物料明细`);
    checkedRows.value = [];
    getList();
  } catch (e) {
    // 异常提示由全局请求拦截器处理
  } finally {
    purchaseLoading.value = false;
  }
};

onMounted(() => {
  if (!wmsStore.warehouseList.length) wmsStore.getWarehouseList();
  if (!wmsStore.merchantList.length) wmsStore.getMerchantList();
  if (!wmsStore.itemCategoryList.length) wmsStore.getItemCategoryList();
  getList();
});
</script>

<style scoped lang="scss">
:deep(.el-table .alert-row-danger > td.el-table__cell) {
  background-color: #fde2e2 !important;
}

:deep(.el-table .alert-row-warning > td.el-table__cell) {
  background-color: #faecd8 !important;
}

.safety-stock-value {
  color: #67c23a;
  font-weight: 600;
}

.current-stock-value {
  color: #409eff;
  font-weight: 600;
}

.stock-diff-value {
  color: #f56c6c;
  font-weight: 600;
}
</style>
