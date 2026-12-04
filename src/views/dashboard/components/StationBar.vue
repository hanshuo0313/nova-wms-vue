<template>
  <div class="station-bar-container" :style="{ height: height, width: width }">
    <div v-if="isEmpty" class="station-bar-empty">{{ emptyText }}</div>
    <div v-else :class="className" ref="stationBar" style="height: 100%; width: 100%" />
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
      barWidth: '10%',
      barGap: '8%',
      emphasis: {
        focus: 'series'
      }
    }))
    : [singleSeries]

  return {
    tooltip: {
      trigger: 'axis',
      axisPointer: {
        type: 'shadow'
      },
      confine: true
    },
    legend: hasSeriesData ? {
      data: props.seriesData.map(item => item.name),
      top: '5%'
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
  // notMerge = true，数据切换时整体刷新，避免残留上一次配置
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
</style>
