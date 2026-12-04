<template>
  <div class="pad-page pad-inventory" v-loading="loading">
    <div class="pad-card">
      <div class="pad-section-title">库存查询</div>
      <div class="pad-field">
        <span class="pad-field-label">仓库</span>
        <el-select v-model="query.warehouseId" placeholder="全部仓库" clearable filterable>
          <el-option
            v-for="warehouse in wmsStore.warehouseList"
            :key="warehouse.id"
            :label="warehouse.warehouseName"
            :value="warehouse.id"
          />
        </el-select>
      </div>
      <div class="pad-field">
        <span class="pad-field-label">物料编码</span>
        <el-input v-model="query.itemCode" placeholder="请输入物料编码" clearable @keyup.enter="handleQuery" />
      </div>
      <div class="pad-field">
        <span class="pad-field-label">物料名称</span>
        <el-input v-model="query.itemName" placeholder="请输入物料名称" clearable @keyup.enter="handleQuery" />
      </div>
      <div class="pad-field">
        <span class="pad-field-label">货位编码</span>
        <el-input v-model="query.stockCode" placeholder="请输入货位编码" clearable @keyup.enter="handleQuery" />
      </div>
      <div class="pad-search-actions">
        <el-button type="primary" :icon="Search" @click="handleQuery">查询</el-button>
        <el-button :icon="RefreshLeft" @click="resetQuery">重置</el-button>
      </div>
    </div>

    <div class="pad-result-head">
      <span>查询结果</span>
      <span>共 {{ total }} 条</span>
    </div>

    <div v-if="rows.length">
      <div v-for="row in rows" :key="rowKey(row)" class="pad-material-card inventory-result-card">
        <div class="inventory-result-top">
          <div class="pad-mat-name">{{ row.item?.itemName || '未命名物料' }}</div>
          <div class="inventory-result-qty">库存总数 <strong>{{ Number(row.quantity || 0) }}</strong></div>
        </div>
        <div class="pad-mat-sub">物料编码：{{ row.item?.itemCode || '-' }}</div>
        <div class="pad-mat-sub">
          可用库存：{{ Number(row.availableQuantity ?? (Number(row.quantity || 0) - Number(row.lockedQuantity || 0))) }}
          <span style="margin-left: 12px; color: #909399">锁定：{{ Number(row.lockedQuantity || 0) }}</span>
        </div>
        <div class="inventory-result-meta">
          <span>型号：{{ row.item?.itemModel || '-' }}</span>
          <span>规格：{{ formatSpec(row.itemSku) }}</span>
          <span class="pad-chip">仓库：{{ row.warehouseName || warehouseName(row.warehouseId) }}</span>
        </div>
      </div>
    </div>
    <el-empty v-else-if="!loading" description="暂无库存数据" :image-size="90" />

    <div v-if="hasMore" class="pad-load-more">
      <el-button :loading="loading" @click="loadMore">加载更多</el-button>
    </div>

    <!-- 底部返回：固定在页面最下方，始终显示（与其它 PAD 页面一致） -->
    <footer class="pad-footer">
      <button type="button" class="return-btn" @click="goHome">返 回</button>
    </footer>
  </div>
</template>

<script setup name="PadInventory">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { RefreshLeft, Search } from '@element-plus/icons-vue'
import { getInventorySummary } from '@/api/wms/inventory'
import { useWmsStore } from '@/store/modules/wms'

const router = useRouter()
const wmsStore = useWmsStore()

const pageSize = 20
const query = reactive({
  warehouseId: undefined,
  itemCode: '',
  itemName: '',
  stockCode: ''
})
const rows = ref([])
const total = ref(0)
const pageNum = ref(1)
const loading = ref(false)

const hasMore = computed(() => rows.value.length < total.value)

function buildParams() {
  return {
    pageNum: pageNum.value,
    pageSize,
    warehouseId: query.warehouseId || undefined,
    itemCode: query.itemCode.trim() || undefined,
    itemName: query.itemName.trim() || undefined,
    stockCode: query.stockCode.trim() || undefined
  }
}

async function loadList(reset = false) {
  if (loading.value) return
  if (reset) {
    pageNum.value = 1
    rows.value = []
    total.value = 0
  }
  loading.value = true
  try {
    const res = await getInventorySummary(buildParams())
    const list = res.rows || []
    rows.value = reset ? list : rows.value.concat(list)
    total.value = Number(res.total || 0)
    if (list.length) pageNum.value += 1
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理
    if (reset) {
      rows.value = []
      total.value = 0
    }
  } finally {
    loading.value = false
  }
}

function handleQuery() {
  loadList(true)
}

function resetQuery() {
  query.warehouseId = undefined
  query.itemCode = ''
  query.itemName = ''
  query.stockCode = ''
  loadList(true)
}

function loadMore() {
  if (!hasMore.value || loading.value) return
  loadList(false)
}

function warehouseName(id) {
  return wmsStore.warehouseMap.get(String(id))?.warehouseName || '-'
}

/** 规格展示：长*宽*高/体积/重量，缺失用 - 占位，整体为空返回 - */
function formatSpec(sku) {
  if (!sku) return '-'
  const value = v => (v === null || v === undefined || v === '' ? '-' : v)
  const fields = [sku.length, sku.width, sku.height, sku.volume, sku.netWeight]
  if (fields.every(v => v === null || v === undefined || v === '')) return '-'
  return `${value(sku.length)}*${value(sku.width)}*${value(sku.height)}/${value(sku.volume)}/${value(sku.netWeight)}`
}

function rowKey(row) {
  return `${row.warehouseId}-${row.skuId}`
}

function goHome() {
  router.push('/pad/home')
}

onMounted(() => {
  if (!wmsStore.warehouseList.length) {
    wmsStore.getWarehouseList()
  }
  loadList(true)
})
</script>

<style lang="scss" scoped>
.pad-field :deep(.el-select) {
  flex: 1 1 auto;
  min-width: 0;
}

.pad-search-actions {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}

.pad-search-actions .el-button {
  flex: 1;
  min-height: 48px;
  margin-left: 0;
  border-radius: 12px;
  font-size: 16px;
}

.pad-result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 14px 4px 8px;
  color: #909399;
  font-size: 13px;
}

.inventory-result-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.inventory-result-qty {
  flex: 0 0 auto;
  color: #606266;
  font-size: 14px;
}

.inventory-result-qty strong {
  color: #e6a23c;
  font-size: 18px;
}

.inventory-result-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 14px;
  margin-top: 10px;
  color: #606266;
  font-size: 14px;
}

/* 为固定底部返回按钮预留空间，避免内容被遮挡 */
.pad-page.pad-inventory {
  padding-bottom: calc(80px + env(safe-area-inset-bottom));
}

.pad-footer {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  padding: 10px 16px;
  padding-bottom: calc(10px + constant(safe-area-inset-bottom));
  padding-bottom: calc(10px + env(safe-area-inset-bottom));
  background: #f5f7fa;
}

.return-btn {
  display: block;
  width: 100%;
  max-width: 1080px;
  height: 52px;
  margin: 0 auto;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: #00b0f0;
  color: #fff;
  font-family: inherit;
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 4px;
  cursor: pointer;
}

.return-btn:active {
  background: #009ad4;
}
</style>
