<template>
  <div class="station-bar-container" :style="{ height: height, width: width }">
    <div v-if="isEmpty" class="station-bar-empty">{{ emptyText }}</div>
    <template v-else>
      <div v-if="hasSeriesData" class="custom-legend">
        <span
          v-for="legend in legendItems"
          :key="legend.name"
          class="custom-legend-item"
          :class="{ 'is-hidden': !legend.visible }"
          @click.stop="toggleSeries(legend.name)"
        >
          <span class="legend-marker" :style="{ background: legend.color }"></span>
          <span>{{ legend.name }}</span>
        </span>
      </div>
      <div :class="className" ref="stationBar" style="height: 100%; width: 100%" />
    </template>
  </div>
</template>

<script setup>
import * as echarts from 'echarts'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const animationDuration = 1500

const props = defineProps({
  className: {
    type: String,
    default: 'chart'
  },
  width: {
    type: String,
    default: '100%'
  },
  height: {
    type: String,
    default: '300px'
  },
  yName: {
    type: String,
    default: ''
  },
  xName: {
    type: String,
    default: ''
  },
  barColor: {
    type: Array,
    default: () => {
      return ['#75c7f7', '#3671e8']
    }
  },
  setting: {
    type: Object,
    default: () => {
      return { seriesName: '充电订单数量', yName: '' }
    }
  },
  chartData: {
    type: Object,
    default: () => {
      return {
        xData: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'],
        yData: [79, 52, 200, 334, 390, 330, 34, 79, 52, 123, 334, 34, 56]
      }
    }
  },
  seriesData: {
    type: Array,
    default: () => []
  },
  // 空数据文案
  emptyText: {
    type: String,
    default: '暂无数据'
  },
  // x 轴类目名称最大长度，超出截断（0 表示不截断）
  truncateLength: {
    type: Number,
    default: 0
  },
  // x 轴类目名称旋转角度
  rotateLabel: {
    type: Number,
    default: 0
  },
  // 单系列时是否展示平均值辅助线
  showAverage: {
    type: Boolean,
    default: true
  }
})

const stationBar = ref(null)

const chart = ref(null)

// 多系列自定义图例的隐藏状态（只影响被点击的系列）
const hiddenSeries = ref([])
const hasSeriesData = computed(() => Array.isArray(props.seriesData) && props.seriesData.length > 0)
const defaultColors = ['#5470c6', '#91cc75', '#fac858', '#ee6666', '#73c0de', '#3ba272']
const legendItems = computed(() => props.seriesData.map((item, index) => ({
  name: item.name,
  color: item.itemStyle?.color || defaultColors[index % defaultColors.length],
  visible: !hiddenSeries.value.includes(item.name)
})))

function toggleSeries(name) {
  if (hiddenSeries.value.includes(name)) {
    hiddenSeries.value = hiddenSeries.value.filter(item => item !== name)
  } else {
    hiddenSeries.value = [...hiddenSeries.value, name]
  }
  if (chart.value) {
    // notMerge 整体重建选项，legend.selected 精确控制各系列显隐，立即生效
    chart.value.setOption(buildOption(), true)
  }
}

// 无有效数据时展示空状态，避免出现空白坐标系
const isEmpty = computed(() => {
  const hasSeriesData = Array.isArray(props.seriesData) && props.seriesData.length > 0
  if (hasSeriesData) {
    const hasSeriesPoint = props.seriesData.some(item => Array.isArray(item?.data) && item.data.length > 0)
    if (hasSeriesPoint) {
      return false
    }
    return !(props.chartData?.xData?.length)
  }
  const yData = props.chartData?.yData || []
  return yData.length === 0 || yData.every(value => value === null || value === undefined)
})

onMounted(() => {
  nextTick(() => {
    renderChart()
  })
})

onBeforeUnmount(() => {
  disposeChart()
})

watch(() => props.chartData, () => {
  nextTick(() => {
    renderChart()
  })
}, { deep: true })

watch(() => props.seriesData, () => {
  nextTick(() => {
    renderChart()
  })
}, { deep: true })

function truncateLabel(value) {
  const text = value === null || value === undefined ? '' : String(value)
  const max = props.truncateLength
  if (!max || text.length <= max) {
    return text
  }
  return text.slice(0, max) + '…'
}

function buildOption() {
  const hasSeriesData = Array.isArray(props.seriesData) && props.seriesData.length > 0
  const xData = props.chartData?.xData || []
  const yData = props.chartData?.yData || []

  const axisLabel = {
    interval: props.truncateLength > 0 ? 0 : 'auto',
    rotate: props.rotateLabel || 0,
    color: '#606266',
    fontSize: props.truncateLength > 0 ? 11 : 12
  }
  if (props.truncateLength > 0) {
    axisLabel.formatter = truncateLabel
  }

  const singleSeries = {
    name: props.setting?.seriesName || props.yName || '',
    type: 'bar',
    barWidth: '50%',
    barMaxWidth: 60,
    data: yData,
    animationDuration,
    emphasis: {
      focus: 'series'
    },
    itemStyle: {
      borderRadius: [4, 4, 0, 0],
      color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
        { offset: 1, color: props.barColor[0] },
        { offset: 0, color: props.barColor[1] }
      ])
    }
  }
  if (props.showAverage) {
    singleSeries.markLine = {
      symbol: 'none',
      data: [{ type: 'average', name: '平均' }],
      lineStyle: { type: 'dashed', color: '#fac858' },
      label: { formatter: '平均 {c}' }
    }
  }

  const series = hasSeriesData
    ? props.seriesData.map(item => ({
      ...item,
      data: hiddenSeries.value.includes(item.name) ? [] : item.data,
      barWidth: '10%',
      barGap: '8%',
      emphasis: {
        focus: 'series'
      }
    }))
    : [singleSeries]

  const legendSelected = {}
  props.seriesData.forEach(item => {
    legendSelected[item.name] = !hiddenSeries.value.includes(item.name)
  })

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      },
      confine: true
    },
    legend: hasSeriesData ? {
      show: false,
      data: props.seriesData.map(item => item.name),
      selected: legendSelected
    } : undefined,
    grid: {
      top: hasSeriesData ? '20%' : '15%',
      left: '2%',
      right: '4%',
      bottom: props.rotateLabel ? '6%' : '2%',
      containLabel: true
    },
    xAxis: [{
      name: props.xName,
      type: 'category',
      data: xData,
      axisTick: { alignWithLabel: true },
      axisLabel
    }],
    yAxis: [{
      type: 'value',
      name: props.yName || props.setting?.yName || '',
      position: 'left',
      alignTicks: true,
      nameTextStyle: { color: '#909399' }
    }],
    series
  }
}

function renderChart() {
  if (isEmpty.value) {
    disposeChart()
    return
  }
  if (!stationBar.value) {
    return
  }
  const needInit = !chart.value
  if (needInit) {
    chart.value = echarts.init(stationBar.value, 'lightTheme')
    window.addEventListener('resize', resizeChart)
  }
  // 清理已不存在系列的隐藏状态，保留用户对当前系列的图例选择
  if (hasSeriesData.value) {
    const names = props.seriesData.map(item => item.name)
    const nextHidden = hiddenSeries.value.filter(name => names.includes(name))
    if (nextHidden.length !== hiddenSeries.value.length) {
      hiddenSeries.value = nextHidden
    }
  }
  // notMerge = true，数据切换时整体刷新；隐藏的系列数据置空并设置 legend.selected
  chart.value.setOption(buildOption(), true)
}

function resizeChart() {
  if (chart.value) {
    chart.value.resize()
  }
}

function disposeChart() {
  window.removeEventListener('resize', resizeChart)
  if (chart.value) {
    chart.value.dispose()
    chart.value = null
  }
}
</script>

<style scoped>
.station-bar-container {
  position: relative;
}

.station-bar-empty {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #909399;
  font-size: 14px;
}

.custom-legend {
  position: absolute;
  top: 5%;
  left: 0;
  right: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  z-index: 2;
}

.custom-legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #606266;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  transition: opacity 0.15s;
}

.custom-legend-item.is-hidden {
  opacity: 0.4;
}

.legend-marker {
  display: inline-block;
  width: 16px;
  height: 10px;
  border-radius: 2px;
}
</style>
