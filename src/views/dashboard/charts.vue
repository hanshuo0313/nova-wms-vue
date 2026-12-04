<template>
  <div class="app-container home" v-loading="pageLoading">
    <!-- 顶部统计卡片 -->
    <div class="station-top">
      <el-row :gutter="12" class="mt5">
        <el-col :span="6">
          <div class="top-item-box item-box-one">
            <div class="stat-icon">
              <el-icon :size="48"><Box /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-label">总库存数量</div>
              <div class="stat-value">{{ totalInventory.toLocaleString() }}</div>
            </div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="top-item-box item-box-two">
            <div class="stat-icon">
              <el-icon :size="48"><OfficeBuilding /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-label">仓库总数</div>
              <div class="stat-value">{{ warehouseCount }}</div>
            </div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="top-item-box item-box-three">
            <div class="stat-icon">
              <el-icon :size="48"><Goods /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-label">商品种类</div>
              <div class="stat-value">{{ itemCount.toLocaleString() }}</div>
            </div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="top-item-box item-box-four alert-stock-card" @click="handleSafetyAlertClick">
            <div class="stat-icon">
              <el-icon :size="48"><Warning /></el-icon>
            </div>
            <div class="stat-content">
              <div class="stat-label">安全库存预警</div>
              <div class="stat-value">{{ safetyAlertCount }}</div>
            </div>
          </div>
        </el-col>
      </el-row>
    </div>

    <!-- 空状态提示 -->
    <template v-if="!pageLoading && isEmptyData">
      <el-empty description="暂无库存数据" :image-size="200" style="margin-top: 60px;"/>
    </template>

    <!-- 图表区域 -->
    <template v-else>

    <!-- 领料出库 Top10 图表区域 -->
    <div class="station-middle">
      <el-row :gutter="12">
        <el-col :span="12">
          <el-card class="box-card" shadow="never">
            <div class="card-title">近30天领料出库物料出库量Top10</div>
            <div style="height: calc(100% - 30px);">
              <StationBar
                height="100%"
                :chartData="outboundQuantityData"
                :setting="{ seriesName: '出库数量', yName: '出库数量' }"
                yName="出库数量"
                :truncateLength="5"
                :rotateLabel="30"
              />
            </div>
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card class="box-card" shadow="never">
            <div class="card-title">近30天领料出库物料频次Top10</div>
            <div style="height: calc(100% - 30px);">
              <StationBar
                height="100%"
                :chartData="outboundFrequencyData"
                :setting="{ seriesName: '出库频次', yName: '出库频次' }"
                yName="出库频次"
                :truncateLength="5"
                :rotateLabel="30"
              />
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>

    <!-- 底部图表区域 -->
    <div class="station-bottom">
      <el-row :gutter="12">
        <el-col :span="12">
          <el-card class="box-card" shadow="never">
            <div class="card-title">库位统计表</div>
            <div style="height: calc(100% - 30px);">
              <StationBar height="100%" :chartData="locationBarData" :series-data="locationSeriesData" xName="个"/>
            </div>
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card class="box-card" shadow="never">
            <div class="card-title">库存变化趋势（近30天）</div>
            <div style="height: calc(100% - 30px);">
              <StationLine height="100%" yName="件" :chartData="trendLineData" :series-data="trendLineData.series"/>
            </div>
          </el-card>
        </el-col>
      </el-row>
    </div>
    </template>
  </div>
</template>

<script setup>
import StationLine from './components/StationLine.vue'
import StationBar from './components/StationBar.vue'
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { listInventoryBoard, getInventoryAlert } from '@/api/wms/inventory'
import { getOutboundTop } from '@/api/wms/dashboard'
import { listInventoryHistory } from '@/api/wms/inventoryHistory'
import { listLocation } from '@/api/wms/location'
import { useWmsStore } from '@/store/modules/wms'
import moment from 'moment'

const router = useRouter()
const wmsStore = useWmsStore()

// 全局 loading
const pageLoading = ref(true)

// 顶部统计数据
const totalInventory = ref(0)
const warehouseCount = ref(0)
const itemCount = ref(0)
// 安全库存预警条数（按仓库 + SKU 汇总后的预警条数）
const safetyAlertCount = ref(0)

// 近30天领料出库 Top10：出库量 / 出库频次
const outboundQuantityData = ref({
  xData: [],
  yData: []
})
const outboundFrequencyData = ref({
  xData: [],
  yData: []
})

// 库位柱状图
const locationBarData = ref({
  xData: [],
  yData: []
})
const locationSeriesData = ref([])

// 趋势折线图
const trendLineData = ref({
  xData: [],
  series: []
})

// 空数据判断
const isEmptyData = computed(() => {
  return totalInventory.value === 0 && warehouseCount.value === 0 && itemCount.value === 0
    && safetyAlertCount.value === 0
    && outboundQuantityData.value.xData.length === 0
    && outboundFrequencyData.value.xData.length === 0
})

onMounted(() => {
  Promise.all([loadInventoryData(), loadLocationData(), loadSafetyAlertCount(), loadOutboundTop()]).finally(() => {
    pageLoading.value = false
  })
})

// 加载库存数据
async function loadInventoryData() {
  try {
    const warehouseRes = await listInventoryBoard({}, 'warehouse')
    const warehouseData = warehouseRes.rows || []

    const itemRes = await listInventoryBoard({}, 'item')
    const itemData = itemRes.rows || []

    calculateTopStats(warehouseData, itemData)

    await loadWarehouseTrendData()

  } catch (error) {
    console.error('加载库存数据失败:', error)
  }
}

// 计算顶部统计
function calculateTopStats(warehouseData, itemData) {
  // 总库存数量
  totalInventory.value = warehouseData.reduce((sum, item) => sum + Number(item.quantity || 0), 0)

  // 仓库数量
  const warehouses = new Set(warehouseData.map(item => item.warehouseId))
  warehouseCount.value = warehouses.size

  // 商品种类
  const items = new Set(itemData.map(item => item.item?.id).filter(id => id !== null && id !== undefined))
  itemCount.value = items.size
}

// 加载安全库存预警条数（只取 total，pageSize=1 减少数据传输）
async function loadSafetyAlertCount() {
  try {
    const res = await getInventoryAlert({ pageNum: 1, pageSize: 1 })
    safetyAlertCount.value = Number(res.total || 0)
  } catch (error) {
    console.error('加载安全库存预警数量失败:', error)
    safetyAlertCount.value = 0
  }
}

// 加载近30天领料出库物料 Top10（出库量 / 出库频次）
async function loadOutboundTop() {
  try {
    const res = await getOutboundTop({ days: 30, limit: 10 })
    const data = res?.data || {}
    outboundQuantityData.value = toBarChartData(data.byQuantity, 'quantity')
    outboundFrequencyData.value = toBarChartData(data.byFrequency, 'frequency')
  } catch (error) {
    console.error('加载领料出库Top10数据失败:', error)
    outboundQuantityData.value = { xData: [], yData: [] }
    outboundFrequencyData.value = { xData: [], yData: [] }
  }
}

// 将接口返回的物料 TopN 列表转换为柱状图数据
function toBarChartData(list, field) {
  const rows = Array.isArray(list) ? list : []
  const xData = []
  const yData = []
  rows.forEach(row => {
    xData.push(row.itemName || row.itemCode || '未知物料')
    yData.push(Number(row[field]) || 0)
  })
  return { xData, yData }
}

// 计算库位柱状图
async function loadLocationData() {
  try {
    const res = await listLocation({ pageNum: 1, pageSize: 1000 })
    const locationList = res.rows || []

    const warehouseMap = {}

    locationList.forEach(location => {
      const warehouseName = wmsStore.warehouseMap.get(String(location.warehouseId))?.warehouseName || '未知仓库'

      if (!warehouseMap[warehouseName]) {
        warehouseMap[warehouseName] = {
          total: 0,
          inUse: 0,
          free: 0
        }
      }

      warehouseMap[warehouseName].total++

      if (location.status === '2' || location.status === 2) {
        warehouseMap[warehouseName].inUse++
      } else if (location.status === '1' || location.status === 1) {
        warehouseMap[warehouseName].free++
      }
    })

    const warehouses = Object.keys(warehouseMap)
    const totalData = warehouses.map(name => warehouseMap[name].total)
    const inUseData = warehouses.map(name => warehouseMap[name].inUse)
    const freeData = warehouses.map(name => warehouseMap[name].free)

    locationBarData.value = {
      xData: warehouses,
      series: [
        {
          name: '总库位数',
          data: totalData,
          type: 'bar',
          itemStyle: { color: '#5470c6' }
        },
        {
          name: '使用中',
          data: inUseData,
          type: 'bar',
          itemStyle: { color: '#fac858' }
        },
        {
          name: '空闲',
          data: freeData,
          type: 'bar',
          itemStyle: { color: '#91cc75' }
        }
      ]
    }

    locationSeriesData.value = locationBarData.value.series
  } catch (error) {
    console.error('加载库位数据失败:', error)
    locationBarData.value = {
      xData: [],
      series: []
    }
    locationSeriesData.value = []
  }
}

// 加载各仓库最近一个月的库存变化趋势
async function loadWarehouseTrendData() {
  const endDate = new Date()
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - 30) // 最近30天

  const params = {
    pageNum: 1,
    pageSize: 5000,
    createTimeRange: [
      moment(startDate).format('YYYY-MM-DD') + ' 00:00:00',
      moment(endDate).format('YYYY-MM-DD') + ' 23:59:59'
    ]
  }

  try {
    const res = await listInventoryHistory(params)
    const historyData = res.rows || []

    // 1. 收集所有日期（YYYY-MM-DD -> MM-DD）
    const dateMap = {}
    historyData.forEach(item => {
      if (item.createTime) {
        const fullDate = moment(item.createTime).format('YYYY-MM-DD')
        const shortDate = moment(item.createTime).format('MM-DD')
        dateMap[fullDate] = shortDate
      }
    })

    const sortedFullDates = Object.keys(dateMap).sort((a, b) => new Date(a) - new Date(b))
    const sortedDates = sortedFullDates.map(d => dateMap[d])

    // 2. 按 warehouse+sku+date 分组，取每个 SKU 每天最后一条 afterQuantity（快照值）
    const skuDailyMap = {} // key: warehouseId_skuId_shortDate -> { createTime, afterQuantity }
    historyData.forEach(item => {
      if (item.warehouseId && item.createTime && item.afterQuantity !== undefined) {
        const shortDate = moment(item.createTime).format('MM-DD')
        const key = `${item.warehouseId}_${item.skuId || item.itemId}_${shortDate}`
        const existing = skuDailyMap[key]
        // 取时间最晚的一条记录（最新快照）
        if (!existing || item.createTime > existing.createTime) {
          skuDailyMap[key] = {
            createTime: item.createTime,
            afterQuantity: Number(item.afterQuantity) || 0,
            warehouseId: item.warehouseId
          }
        }
      }
    })

    // 3. 按 warehouse+date 汇总所有 SKU 的库存
    const warehouseIds = new Set()
    const warehouseDailyMap = {} // key: warehouseId_shortDate -> totalQuantity
    Object.values(skuDailyMap).forEach(record => {
      const shortDate = moment(record.createTime).format('MM-DD')
      const key = `${record.warehouseId}_${shortDate}`
      warehouseIds.add(record.warehouseId)
      warehouseDailyMap[key] = (warehouseDailyMap[key] || 0) + record.afterQuantity
    })

    // 4. 构建图表数据
    const series = []
    warehouseIds.forEach(warehouseId => {
      const warehouseName = wmsStore.warehouseMap.get(String(warehouseId))?.warehouseName || '未知仓库'
      const data = sortedDates.map(shortDate => {
        return warehouseDailyMap[`${warehouseId}_${shortDate}`] || 0
      })

      series.push({
        name: warehouseName,
        data: data,
        type: 'line',
        smooth: true
      })
    })

    trendLineData.value = {
      xData: sortedDates,
      series: series
    }
  } catch (error) {
    console.error('加载仓库趋势数据失败:', error)
    trendLineData.value = {
      xData: [],
      series: []
    }
  }
}

// 点击安全库存预警卡片，跳转安全库存预警页面
function handleSafetyAlertClick() {
  router.push('/inventory/alert')
}
</script>

<style scoped>
.app-container {
  min-height: calc(100vh - 84px);
  padding: 12px 12px 0 12px;
}

.top-item-box {
  height: 120px;
  background: #fff;
  margin-bottom: 12px;
  border-radius: 12px;
  color: #fff;
  padding: 20px;
  display: flex;
  align-items: center;
  gap: 20px;
}

.stat-icon {
  flex: 0 0 auto;
  opacity: 0.9;
}

.stat-content {
  flex: 1;
}

.stat-label {
  font-size: 14px;
  opacity: 0.9;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 32px;
  font-weight: bold;
  line-height: 1;
}

.item-box-one {
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
}

.item-box-two {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
  box-shadow: 0 4px 12px rgba(245, 87, 108, 0.3);
}

.item-box-three {
  background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
  box-shadow: 0 4px 12px rgba(79, 172, 254, 0.3);
}

.item-box-four {
  background: linear-gradient(135deg, #fa709a 0%, #fee140 100%);
  box-shadow: 0 4px 12px rgba(250, 112, 154, 0.3);
}

.alert-stock-card {
  cursor: pointer;
  transition: transform 0.2s;
}

.alert-stock-card:hover {
  transform: translateY(-3px);
}

.box-card {
  height: 400px;
  margin-bottom: 12px;
  background-color: #fff;
  border-color: #ebe6f5;
}

.box-card >>> .el-card__body {
  height: 100%;
}

.card-title {
  font-weight: bold;
  height: 30px;
  display: flex;
  align-items: center;
}

.card-title::before {
  content: '';
  height: 70%;
  width: 5px;
  background: #3671e8;
  margin-right: 8px;
}
</style>
