<template>
  <div class="pad-page pad-urgent">
    <div class="pad-card">
      <div class="pad-section-title">扫描货位</div>
      <div class="pad-scan-row">
        <el-input
          v-model="stockCode"
          size="large"
          placeholder="请扫描或输入货位编码"
          clearable
          @keyup.enter="handleScan"
        />
        <el-button type="primary" :icon="Search" :loading="scanLoading" @click="handleScan">查询</el-button>
      </div>
      <p class="pad-scan-tip">扫码后显示该货位下的物料，选择物料并填写出库数量</p>
    </div>

    <div v-if="scanLoading" class="pad-empty">正在查询货位库存…</div>
    <div v-else-if="!scannedCode" class="pad-empty">请先扫描货位编码</div>
    <div v-else-if="!inventoryList.length" class="pad-empty">
      货位「{{ scannedCode }}」暂无可用库存
    </div>

    <div v-if="inventoryList.length" style="margin-top: 12px">
      <div
        v-for="item in inventoryList"
        :key="item.id || `${item.skuId}-${item.stockCode}`"
        class="pad-material-card pad-inventory-card"
        :class="{ 'is-selected': selected && selected.id === item.id }"
        @click="selectItem(item)"
      >
        <div class="inventory-head">
          <div>
            <div class="pad-mat-name">{{ item.item?.itemName || '未命名物料' }}</div>
            <div class="pad-mat-sub">编码：{{ item.item?.itemCode || '-' }}</div>
            <div class="pad-mat-sub">型号：{{ itemModelOf(item) }}</div>
            <div class="pad-mat-sub">规格：{{ formatSpec(item.itemSku) }}</div>
          </div>
          <el-icon v-if="selected && selected.id === item.id" class="inventory-check" :size="22"><CircleCheckFilled /></el-icon>
        </div>
        <div class="inventory-meta">
          <span class="pad-chip">货位：{{ item.stockCode }}</span>
          <span class="inventory-qty">可用库存：<strong>{{ Number(item.quantity || 0) }}</strong></span>
        </div>
      </div>
    </div>

    <div v-if="selected" class="pad-card" style="margin-top: 12px">
      <div class="pad-section-title">出库确认</div>
      <div class="pad-info-grid">
        <div class="pad-info-item"><span class="pad-info-label">物料：</span>{{ selected.item?.itemName || '-' }}</div>
        <div class="pad-info-item"><span class="pad-info-label">物料编码：</span>{{ selected.item?.itemCode || '-' }}</div>
        <div class="pad-info-item"><span class="pad-info-label">型号：</span>{{ itemModelOf(selected) }}</div>
        <div class="pad-info-item"><span class="pad-info-label">规格：</span>{{ formatSpec(selected.itemSku) }}</div>
        <div class="pad-info-item"><span class="pad-info-label">货位：</span>{{ selected.stockCode }}</div>
        <div class="pad-info-item"><span class="pad-info-label">可用库存：</span>{{ Number(selected.quantity || 0) }}</div>
      </div>
      <div class="pad-field">
        <span class="pad-field-label">出库数量</span>
        <el-input-number v-model="quantity" :min="1" :max="availableQuantity" :precision="0" size="large" />
      </div>
      <div class="pad-submit-inline">
        <el-button type="primary" :loading="submitting" @click="submit">确认紧急出库</el-button>
      </div>
    </div>

    <!-- 底部返回：固定在页面最下方，始终显示（与其它 PAD 页面一致） -->
    <footer class="pad-footer">
      <button type="button" class="return-btn" @click="goHome">返 回</button>
    </footer>
  </div>
</template>

<script setup name="PadUrgent">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleCheckFilled, Search } from '@element-plus/icons-vue'
import { padUrgentShipment, scanInventory } from '@/api/wms/pad'
import { formatSpec } from '@/utils/spec'

const router = useRouter()

const stockCode = ref('')
const scannedCode = ref('')
const scanLoading = ref(false)
const submitting = ref(false)
const inventoryList = ref([])
const selected = ref(null)
const quantity = ref(1)

const availableQuantity = computed(() => Number(selected.value?.quantity || 0))

function splitStockCodes(value) {
  return String(value || '')
    .split(',')
    .map(it => it.trim())
    .filter(Boolean)
}

/** 型号：优先库存行物料型号，回退行上的型号字段 */
function itemModelOf(row) {
  return row?.item?.itemModel || row?.itemModel || row?.model || '-'
}

async function handleScan() {
  const code = stockCode.value.trim()
  if (!code) {
    ElMessage.warning('请扫描或输入货位编码')
    return
  }
  if (scanLoading.value) {
    return
  }
  scanLoading.value = true
  selected.value = null
  quantity.value = 1
  try {
    const res = await scanInventory({ stockCode: code })
    const rows = (res.data || []).filter(it => Number(it.quantity) > 0)
    const exactRows = rows.filter(it => splitStockCodes(it.stockCode).includes(code))
    inventoryList.value = exactRows.length ? exactRows : rows
    scannedCode.value = code
    if (!inventoryList.value.length) {
      ElMessage.warning('该货位暂无可用库存')
    }
  } catch (e) {
    inventoryList.value = []
    scannedCode.value = code
  } finally {
    scanLoading.value = false
  }
}

function selectItem(item) {
  selected.value = item
  quantity.value = 1
}

async function submit() {
  if (!selected.value) {
    ElMessage.warning('请先选择物料')
    return
  }
  const qty = Number(quantity.value)
  if (!qty || qty <= 0) {
    ElMessage.warning('请填写正确的出库数量')
    return
  }
  if (qty > availableQuantity.value) {
    ElMessage.warning('出库数量不能大于可用库存')
    return
  }
  try {
    await ElMessageBox.confirm(
      `确认对「${selected.value.item?.itemName || '该物料'}」紧急出库 ${qty} 吗？`,
      '提示',
      { confirmButtonText: '确认出库', cancelButtonText: '取消', type: 'warning' }
    )
  } catch (e) {
    return
  }

  const item = selected.value
  const params = {
    warehouseId: item.warehouseId,
    details: [
      {
        skuId: item.skuId,
        quantity: qty,
        warehouseId: item.warehouseId,
        stockCode: item.stockCode
      }
    ]
  }

  submitting.value = true
  try {
    const res = await padUrgentShipment(params)
    ElMessage.success(res.msg || '紧急出库成功')
    resetAll()
  } catch (e) {
    // 错误提示已由 request 拦截器统一处理
  } finally {
    submitting.value = false
  }
}

function resetAll() {
  stockCode.value = ''
  scannedCode.value = ''
  inventoryList.value = []
  selected.value = null
  quantity.value = 1
}

function goHome() {
  router.push('/pad/home')
}
</script>

<style lang="scss" scoped>
.pad-scan-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.pad-scan-row .el-input {
  flex: 1;
}

.pad-scan-tip {
  margin: 10px 0 0;
  color: #909399;
  font-size: 13px;
}

.pad-inventory-card {
  border: 2px solid transparent;
  transition: border-color 0.15s ease;
}

.pad-inventory-card.is-selected {
  border-color: #409eff;
}

.inventory-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.inventory-check {
  flex: 0 0 auto;
  color: #409eff;
}

.inventory-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 10px;
}

.inventory-qty {
  color: #606266;
  font-size: 14px;
}

.inventory-qty strong {
  color: #e6a23c;
  font-size: 18px;
}

.pad-submit-inline {
  margin-top: 16px;
}

.pad-submit-inline .el-button {
  width: 100%;
  min-height: 52px;
  border-radius: 14px;
  font-size: 17px;
}

/* 为固定底部返回按钮预留空间，避免内容被遮挡 */
.pad-page.pad-urgent {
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
