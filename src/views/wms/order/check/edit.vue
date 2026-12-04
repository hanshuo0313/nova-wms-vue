<template>
  <div class="app-container" v-loading="loading">
    <template v-if="form.id">
      <el-card header="盘库单基本信息">
        <el-descriptions :column="3" border>
          <el-descriptions-item label="盘库单号">{{ form.orderNo || '-' }}</el-descriptions-item>
          <el-descriptions-item label="仓库">{{ warehouseName }}</el-descriptions-item>
          <el-descriptions-item label="盘库状态">
            <dict-tag :options="wms_check_status" :value="form.orderStatus" />
          </el-descriptions-item>
          <el-descriptions-item label="盘点方式">
            <dict-tag :options="wms_check_type" :value="form.checkType" />
          </el-descriptions-item>
          <el-descriptions-item label="盈亏数">{{ Number(form.totalQuantity || 0) }}</el-descriptions-item>
          <el-descriptions-item label="创建人">{{ form.createBy || '-' }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ parseTime(form.createTime) || '-' }}</el-descriptions-item>
          <el-descriptions-item label="更新时间">{{ parseTime(form.updateTime) || '-' }}</el-descriptions-item>
          <el-descriptions-item label="更新人">{{ form.updateBy || '-' }}</el-descriptions-item>
          <el-descriptions-item v-if="isSpecified" label="供应商">{{ supplierName }}</el-descriptions-item>
          <el-descriptions-item v-if="isSpecified" label="物料">{{ checkItemName }}</el-descriptions-item>
          <el-descriptions-item v-if="isSpecified" label="货位编码">{{ form.checkStockCode || '-' }}</el-descriptions-item>
          <el-descriptions-item label="备注" :span="3">{{ form.remark || '-' }}</el-descriptions-item>
        </el-descriptions>
      </el-card>
      <el-card header="商品明细" class="mt10">
        <el-table :data="form.details" border empty-text="暂无商品明细">
          <el-table-column label="商品名称" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.item?.itemName || '-' }}</template>
          </el-table-column>
          <el-table-column label="商品编号" min-width="130" show-overflow-tooltip>
            <template #default="{ row }">{{ row.item?.itemCode || '-' }}</template>
          </el-table-column>
          <el-table-column label="规格信息" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">
              <template v-if="row.itemSku">
                {{ row.itemSku.skuName + (row.itemSku.skuCode ? ('(' + row.itemSku.skuCode + ')') : '') }}
              </template>
              <template v-else>{{ row.skuId ? 'SKU#' + row.skuId : '-' }}</template>
            </template>
          </el-table-column>
          <el-table-column label="库位编号" prop="stockCode" min-width="160" show-overflow-tooltip>
            <template #default="{ row }">{{ row.stockCode || '-' }}</template>
          </el-table-column>
          <el-table-column label="账面库存" align="right" width="140">
            <template #default="{ row }">
              <el-statistic :value="Number(row.quantity)" :precision="0" />
            </template>
          </el-table-column>
          <el-table-column label="盈亏数" align="right" width="140">
            <template #default="{ row }">
              <el-statistic :value="Number(row.checkQuantity) - Number(row.quantity)" :precision="0" />
            </template>
          </el-table-column>
          <el-table-column label="实际库存" align="right" width="140">
            <template #default="{ row }">
              <el-statistic :value="Number(row.checkQuantity)" :precision="0" />
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </template>
    <el-empty v-else-if="!loading" description="未找到盘库单信息" />
  </div>
</template>

<script setup name="CheckOrderEdit">
import { computed, getCurrentInstance, onMounted, ref } from "vue";
import { useRoute } from "vue-router";
import { getCheckOrder } from "@/api/wms/checkOrder";
import { listItem } from "@/api/wms/item";
import { useWmsStore } from "@/store/modules/wms";

const { proxy } = getCurrentInstance();
const { wms_check_type, wms_check_status } = proxy.useDict("wms_check_type", "wms_check_status");
const wmsStore = useWmsStore();
const route = useRoute();

const loading = ref(true);
const itemOptions = ref([]);
const form = ref({
  id: undefined,
  orderNo: undefined,
  orderStatus: undefined,
  warehouseId: undefined,
  checkType: undefined,
  checkSupplierId: undefined,
  checkItemId: undefined,
  checkStockCode: undefined,
  totalQuantity: 0,
  remark: undefined,
  createBy: undefined,
  createTime: undefined,
  updateBy: undefined,
  updateTime: undefined,
  details: [],
});

// 是否指定盘点
const isSpecified = computed(() => String(form.value.checkType) === '3');
const warehouseName = computed(() => {
  return wmsStore.warehouseMap.get(String(form.value.warehouseId))?.warehouseName || '-';
});
const supplierName = computed(() => {
  if (!form.value.checkSupplierId) {
    return '-';
  }
  return wmsStore.merchantMap.get(String(form.value.checkSupplierId))?.merchantName || '-';
});
const checkItemName = computed(() => {
  if (!form.value.checkItemId) {
    return '-';
  }
  const item = itemOptions.value.find(it => String(it.id) === String(form.value.checkItemId));
  if (item) {
    return item.itemName;
  }
  const detailItem = (form.value.details || []).find(it => String(it.item?.id) === String(form.value.checkItemId));
  return detailItem?.item?.itemName || '-';
});

/** 加载盘库单详情（只读） */
function loadDetail(id) {
  loading.value = true;
  getCheckOrder(id).then(response => {
    const result = response.data || {};
    form.value = {
      ...result,
      details: result.details || [],
    };
    if (form.value.checkType != null) {
      form.value.checkType = String(form.value.checkType);
    }
  }).catch(() => {
    // 错误提示由请求拦截器统一处理
  }).finally(() => {
    loading.value = false;
  });
}

/** 加载指定盘可选物料 */
function loadItemOptions() {
  listItem({}).then(res => {
    itemOptions.value = res.data || [];
  }).catch(() => {
    itemOptions.value = [];
  });
}

onMounted(() => {
  if (!wmsStore.warehouseList.length) {
    wmsStore.getWarehouseList();
  }
  if (!wmsStore.merchantList.length) {
    wmsStore.getMerchantList();
  }
  loadItemOptions();
  const id = route.query && route.query.id;
  if (id) {
    loadDetail(id);
  } else {
    loading.value = false;
  }
});
</script>

<style lang="scss" scoped>
.el-statistic__content {
  font-size: 14px;
}
</style>
