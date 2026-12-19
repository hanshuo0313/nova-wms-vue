
<template>
  <WmsPage :row-count="locationList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryRef" :inline="true" label-width="82px">
        <el-form-item label="仓库" prop="warehouseId">
          <el-select v-model="queryParams.warehouseId" placeholder="请选择仓库"
                     filterable clearable>
            <el-option v-for="item in useWmsStore().warehouseList" :key="item.id" :label="item.warehouseName"
                       :value="item.id"/>
          </el-select>
        </el-form-item>
        <el-form-item label="库位编号" prop="stockCode">
          <el-input
            v-model="queryParams.stockCode"
            placeholder="请输入库位编号"
            clearable
            @keyup.enter="handleQuery"
          />
        </el-form-item>
        <el-form-item label="库区类型" prop="areaType">
          <el-select v-model="queryParams.areaType" placeholder="全部" clearable>
            <el-option label="全部" value="" />
            <el-option label="良品区" :value="1" />
            <el-option label="不良品区" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="库位状态" prop="status">
          <el-select v-model="queryParams.status" placeholder="请选择库位状态" clearable>
            <el-option
              v-for="dict in wms_location_status"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            ></el-option>
          </el-select>
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button
        type="primary"
        plain
        icon="Plus"
        @click="handleAdd"
        v-hasPermi="['wms:location:add']" data-menu-id="1082">新增</el-button>
      <el-button
        type="success"
        plain
        icon="Plus"
        @click="handleBatchAdd"
        v-hasPermi="['wms:location:batchAdd']" data-menu-id="2298">批量新增</el-button>
      <el-button
        type="warning"
        plain
        icon="Download"
        @click="handleExport"
        v-hasPermi="['wms:location:export']" data-menu-id="1085">导出</el-button>
      <el-button
        type="info"
        plain
        icon="Download"
        @click="handleBatchDownload"
        :disabled="checkedRows.length === 0"
        v-hasPermi="['wms:location:download']" data-menu-id="2262">批量下载码</el-button>
    </template>

    <el-table v-loading="loading" :data="locationList" border height="100%" empty-text="暂无库位">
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
      <el-table-column label="所属仓库" prop="warehouseId" min-width="160" show-overflow-tooltip>
        <template #default="scope">
          {{ getWarehouseName(scope.row.warehouseId) }}
        </template>
      </el-table-column>
      <el-table-column label="库位编号" prop="stockCode" min-width="160" show-overflow-tooltip />
      <el-table-column label="库区类型" prop="areaType" width="110" align="center">
        <template #default="scope">
          <el-tag :type="areaTypeTag(scope.row)" disable-transitions>{{ areaTypeLabel(scope.row) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="货架号" prop="shelfNo" width="110" align="center" show-overflow-tooltip>
        <template #default="scope">{{ scope.row.shelfNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="列" prop="colNo" width="80" align="center" show-overflow-tooltip>
        <template #default="scope">{{ scope.row.colNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="层" prop="layerNo" width="80" align="center" show-overflow-tooltip>
        <template #default="scope">{{ scope.row.layerNo || '-' }}</template>
      </el-table-column>
      <el-table-column label="最大体积(m³)" prop="volume" width="130" align="center">
        <template #default="scope">{{ formatVolume(scope.row.volume) }}</template>
      </el-table-column>
      <el-table-column label="可用体积(m³)" prop="availableVolume" width="130" align="center">
        <template #default="scope">{{ formatVolume(scope.row.availableVolume) }}</template>
      </el-table-column>
      <el-table-column label="库位状态" prop="status" width="120" align="center">
        <template #default="scope">
          <dict-tag :options="wms_location_status" :value="scope.row.status"/>
        </template>
      </el-table-column>
      <el-table-column label="操作" align="left" class-name="small-padding fixed-width" fixed="right" min-width="168">
        <template #default="scope">
          <el-button link type="primary" icon="Edit" @click="handleUpdate(scope.row)" v-hasPermi="['wms:location:edit']" data-menu-id="1083" :disabled="Number(scope.row.status) !== 1">修改</el-button>
          <el-button link type="primary" icon="Delete" @click="handleDelete(scope.row)" v-hasPermi="['wms:location:remove']" data-menu-id="1084">删除</el-button>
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

    <!-- 添加或修改库位管理对话框 -->
    <el-dialog :title="title" v-model="open" width="560px" append-to-body>
      <el-form ref="locationRef" :model="form" :rules="rules" label-width="100px">
        <el-form-item label="仓库" prop="warehouseId">
          <el-select style="width: 100%" v-model="form.warehouseId" placeholder="请选择仓库"
                     filterable clearable>
            <el-option v-for="item in useWmsStore().warehouseList" :key="item.id" :label="item.warehouseName"
                       :value="item.id"/>
          </el-select>
        </el-form-item>
        <el-form-item label="库位编号" prop="stockCode">
          <el-input
            v-model="form.stockCode"
            placeholder="请输入库位编号，如 CS01-02-03"
            @blur="autoParseStockCode"
          />
        </el-form-item>
        <el-form-item label="库区类型" prop="areaType">
          <el-select v-model="form.areaType" placeholder="请选择库区类型" style="width: 100%">
            <el-option label="良品区" :value="1" />
            <el-option label="不良品区" :value="2" />
          </el-select>
        </el-form-item>
        <el-form-item label="货架号" prop="shelfNo">
          <el-input v-model="form.shelfNo" placeholder="如 CS01，留空自动解析" clearable />
        </el-form-item>
        <el-form-item label="列" prop="colNo">
          <el-input v-model="form.colNo" placeholder="如 02，留空自动解析" clearable />
        </el-form-item>
        <el-form-item label="层" prop="layerNo">
          <el-input v-model="form.layerNo" placeholder="如 03，留空自动解析" clearable />
        </el-form-item>
        <el-form-item label="长(cm)" prop="length">
          <el-input-number
            v-model="form.length"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="请输入长"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="宽(cm)" prop="width">
          <el-input-number
            v-model="form.width"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="请输入宽"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="高(cm)" prop="height">
          <el-input-number
            v-model="form.height"
            :min="0"
            :precision="2"
            :controls="false"
            placeholder="请输入高"
            style="width: 100%"
          />
        </el-form-item>
        <el-form-item label="最大体积(m³)" prop="volume">
          <el-input :model-value="formatVolume(form.volume)" readonly placeholder="长×宽×高自动计算" />
        </el-form-item>
        <el-form-item label="可用体积(m³)">
          <el-input :model-value="availableVolumeDisplay" readonly placeholder="货位为空时自动等于最大体积" />
        </el-form-item>
        <div class="volume-tip" style="margin: -6px 0 12px 100px; color: #909399; font-size: 12px; line-height: 18px;">
          货位为空时，可用体积自动恢复为最大体积；可用体积由系统在出入库时自动重算
        </div>
        <el-form-item label="库位状态" prop="status">
          <el-select v-model="form.status" placeholder="请选择库位状态" style="width: 100%">
            <el-option
              v-for="dict in wms_location_status"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            ></el-option>
          </el-select>
        </el-form-item>

      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="buttonLoading" type="primary" @click="submitForm">确 定</el-button>
          <el-button @click="cancel">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 批量新增对话框 -->
    <el-dialog
      title="批量新增库位"
      v-model="batchAddDialog.visible"
      width="600px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form :model="batchAddDialog" label-width="100px">
        <el-form-item label="仓库">
          <el-select style="width: 100%" v-model="batchAddDialog.warehouseId" placeholder="请选择仓库"
                     filterable clearable>
            <el-option v-for="item in useWmsStore().warehouseList" :key="item.id" :label="item.warehouseName"
                       :value="item.id"/>
          </el-select>
        </el-form-item>
        <el-form-item label="编号格式">
          <el-radio-group v-model="batchAddDialog.formatType">
            <el-radio label="custom">自定义格式</el-radio>
            <el-radio label="range">范围生成</el-radio>
          </el-radio-group>
        </el-form-item>

        <!-- 自定义格式 -->
        <div v-if="batchAddDialog.formatType === 'custom'">
          <el-form-item label="编号前缀">
            <el-input v-model="batchAddDialog.prefix" placeholder="例如：S17-" />
          </el-form-item>
          <el-form-item label="第一段">
            <el-row :gutter="10">
              <el-col :span="8">
                <el-input-number v-model="batchAddDialog.segment1Start" :min="1" :max="99" controls-position="right" placeholder="起始" style="width: 100%" />
              </el-col>
              <el-col :span="8">
                <span style="line-height: 32px">至</span>
              </el-col>
              <el-col :span="8">
                <el-input-number v-model="batchAddDialog.segment1End" :min="1" :max="99" controls-position="right" placeholder="结束" style="width: 100%" />
              </el-col>
            </el-row>
          </el-form-item>
          <el-form-item label="第二段">
            <el-row :gutter="10">
              <el-col :span="8">
                <el-input-number v-model="batchAddDialog.segment2Start" :min="1" :max="99" controls-position="right" placeholder="起始" style="width: 100%" />
              </el-col>
              <el-col :span="8">
                <span style="line-height: 32px">至</span>
              </el-col>
              <el-col :span="8">
                <el-input-number v-model="batchAddDialog.segment2End" :min="1" :max="99" controls-position="right" placeholder="结束" style="width: 100%" />
              </el-col>
            </el-row>
          </el-form-item>
          <el-form-item label="分隔符">
            <el-select v-model="batchAddDialog.separator" placeholder="请选择分隔符" style="width: 100%">
              <el-option label="- (横杠)" value="-" />
              <el-option label="_ (下划线)" value="_" />
              <el-option label=". (点)" value="." />
              <el-option label="无" value="" />
            </el-select>
          </el-form-item>
          <el-form-item label="数字位数">
            <el-input-number v-model="batchAddDialog.digitLength" :min="1" :max="4" controls-position="right" />
            <span style="margin-left: 10px; color: #909399; font-size: 12px;">不足位数补0</span>
          </el-form-item>
          <el-alert
            :title="`将生成 ${calculateCount()} 个库位，示例：${generatePreview()}`"
            type="info"
            :closable="false"
            show-icon            style="margin-top: 10px"
          />
        </div>

        <!-- 范围生成 -->
        <div v-if="batchAddDialog.formatType === 'range'">
          <el-form-item label="起始编号">
            <el-input v-model="batchAddDialog.startCode" placeholder="例如：S17-01-01" />
          </el-form-item>
          <el-form-item label="结束编号">
            <el-input v-model="batchAddDialog.endCode" placeholder="例如：S17-03-04" />
          </el-form-item>
          <el-alert
            title="系统将根据起始和结束编号自动生成中间的所有编号"
            type="warning"
            :closable="false"
            show-icon            style="margin-top: 10px"
          />
        </div>

        <el-form-item label="长(cm)" required>
          <el-input-number v-model="batchAddDialog.length" :min="0" :precision="2" :controls="false" placeholder="请输入长" style="width: 100%" />
        </el-form-item>
        <el-form-item label="宽(cm)" required>
          <el-input-number v-model="batchAddDialog.width" :min="0" :precision="2" :controls="false" placeholder="请输入宽" style="width: 100%" />
        </el-form-item>
        <el-form-item label="高(cm)" required>
          <el-input-number v-model="batchAddDialog.height" :min="0" :precision="2" :controls="false" placeholder="请输入高" style="width: 100%" />
        </el-form-item>
        <el-form-item label="最大体积(m³)">
          <el-input :model-value="formatVolume(calcVolume(batchAddDialog))" readonly placeholder="长×宽×高自动计算" />
        </el-form-item>
        <el-form-item label="可用体积(m³)">
          <el-input :model-value="formatVolume(calcVolume(batchAddDialog))" readonly placeholder="新增时等于最大体积" />
        </el-form-item>

        <el-form-item label="库位状态" style="margin-top: 15px">
          <el-select v-model="batchAddDialog.status" placeholder="请选择库位状态" style="width: 100%">
            <el-option
              v-for="dict in wms_location_status"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            ></el-option>
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="batchAddDialog.loading" type="primary" @click="confirmBatchAdd">确 定</el-button>
          <el-button @click="batchAddDialog.visible = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 批量下载对话框 -->
    <el-dialog
      title="批量下载库位码"
      v-model="batchDownloadDialog.visible"
      width="500px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form label-width="100px">
        <el-form-item label="已选库位数">
          <el-input :value="batchDownloadDialog.selectedCount" disabled />
        </el-form-item>
        <el-form-item label="下载类型">
          <el-radio-group v-model="batchDownloadDialog.type">
            <el-radio label="barcode">条码</el-radio>
            <el-radio label="qrcode">二维码</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-alert
          :title="`将为 ${batchDownloadDialog.selectedCount} 个库位生成${batchDownloadDialog.type === 'barcode' ? '条码' : '二维码'}`"
          type="info"
          :closable="false"
          show-icon
        />
        <div style="margin-top: 10px; color: #909399; font-size: 12px;">
          生成的文件将打包成ZIP格式下载，每个图片以库位编号命名
        </div>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="batchDownloadDialog.loading" type="primary" @click="confirmBatchDownload">确 定</el-button>
          <el-button @click="batchDownloadDialog.visible = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>
  </WmsPage>
</template>

<script setup name="Location">import { listLocation, getLocation, delLocation, addLocation, updateLocation } from "@/api/wms/location";
import WmsPage from "@/components/WmsPage/index.vue";
import {useWmsStore} from '@/store/modules/wms'
import JSZip from 'jszip'
import { saveAs } from 'file-saver'
import Qrcode from 'qrcode'
import JSBarcode from 'jsbarcode'
import * as XLSX from 'xlsx'

const { proxy } = getCurrentInstance();
const { wms_location_status } = proxy.useDict("wms_location_status");

const locationList = ref([]);
const open = ref(false);
const buttonLoading = ref(false);
const loading = ref(true);
const checkedRows = ref([]);
const ids = computed(() => checkedRows.value.map(item => item.id));
const total = ref(0);
const title = ref("");

function isRowChecked(row) {
  return checkedRows.value.some(r => r.id === row.id)
}

function toggleRow(row, val) {
  if (val) {
    if (!isRowChecked(row)) checkedRows.value.push(row)
  } else {
    checkedRows.value = checkedRows.value.filter(r => r.id !== row.id)
  }
}
/** 表头全选 */
const isAllChecked = computed(() => locationList.value.length > 0 && locationList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    locationList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !locationList.value.some(x => x.id === r.id));
  }
}

// ... existing code ...

const data = reactive({
  form: {},
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    warehouseId: undefined,
    stockCode: undefined,
    status: undefined,
    areaType: undefined,
  },
  rules: {
    id: [
      { required: true, message: "不能为空", trigger: "blur" }
    ],
    warehouseId: [
      { required: true, message: "所属仓库不能为空", trigger: "blur" }
    ],
    stockCode: [
      { required: true, message: "库位编号不能为空", trigger: "blur" }
    ],
    areaType: [
      { required: true, message: "库区类型不能为空", trigger: "change" }
    ],
    status: [
      { required: true, message: "库位状态不能为空", trigger: "change" }
    ],
    length: [
      { required: true, message: "长不能为空", trigger: "blur" },
      { type: 'number', min: 0.01, message: "长必须大于0", trigger: "blur" }
    ],
    width: [
      { required: true, message: "宽不能为空", trigger: "blur" },
      { type: 'number', min: 0.01, message: "宽必须大于0", trigger: "blur" }
    ],
    height: [
      { required: true, message: "高不能为空", trigger: "blur" },
      { type: 'number', min: 0.01, message: "高必须大于0", trigger: "blur" }
    ],
  }
});

const { queryParams, form, rules } = toRefs(data);

// 批量新增对话框
const batchAddDialog = reactive({
  visible: false,
  loading: false,
  warehouseId: undefined,
  formatType: 'custom', // 'custom' or 'range'
  // 自定义格式
  prefix: 'S17-',
  segment1Start: 1,
  segment1End: 3,
  segment2Start: 1,
  segment2End: 4,
  separator: '-',
  digitLength: 2,
  // 范围生成
  startCode: '',
  endCode: '',
  // 通用
  length: null,
  width: null,
  height: null,
  status: '1'
})

// 批量下载对话框
const batchDownloadDialog = reactive({
  visible: false,
  type: 'barcode', // 'barcode' or 'qrcode'
  selectedCount: 0,
  loading: false,
  selectedLocations: []
})

/** 查询库位管理列表 */
function getList() {
  loading.value = true;
  const params = { ...queryParams.value };
  if (params.areaType === '' || params.areaType === null) delete params.areaType;
  listLocation(params).then(response => {
    locationList.value = response.rows;
    total.value = response.total;
    checkedRows.value = [];
    loading.value = false;
  });
}

// 取消按钮
function cancel() {
  open.value = false;
  reset();
}
// 表单重置
function reset() {
  form.value = {
    id: null,
    warehouseId: null,
    stockCode: null,
    shelfNo: null,
    colNo: null,
    layerNo: null,
    length: null,
    width: null,
    height: null,
    volume: null,
    availableVolume: null,
    areaType: 1,
    status: "1",
    createBy: null,
    createTime: null,
    updateBy: null,
    updateTime: null
  };
  proxy.resetForm("locationRef");
}

/** 转为数字，空值返回 null */
function toNumberOrNull(value) {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/** 计算体积：长宽高单位 cm，换算为 m³（3 位小数） */
function calcVolume(target) {
  const length = toNumberOrNull(target?.length);
  const width = toNumberOrNull(target?.width);
  const height = toNumberOrNull(target?.height);
  if (length === null || width === null || height === null) return null;
  return Number((length * width * height / 1000000).toFixed(3));
}

/** 体积展示：固定 3 位小数（m³） */
function formatVolume(value) {
  const num = toNumberOrNull(value);
  return num === null ? '-' : num.toFixed(3);
}

/** 可用体积展示（只读，空值显示 -） */
const availableVolumeDisplay = computed(() => {
  const value = form.value.availableVolume;
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(value);
  return Number.isNaN(num) ? String(value) : num.toFixed(3);
});

/** 新增/编辑时最大体积实时由长宽高计算；新增/空闲编辑时可用体积同步等于最大体积 */
function syncVolumeFromDimensions() {
  const volume = calcVolume(form.value);
  form.value.volume = volume;
  if (!form.value.id || Number(form.value.status) === 1) {
    form.value.availableVolume = volume;
  }
}

watch(
  () => [form.value.length, form.value.width, form.value.height],
  () => syncVolumeFromDimensions()
);

/** 表格数值展示 */
function formatNumber(value) {
  const num = toNumberOrNull(value);
  return num === null ? '-' : num;
}

/** 库区类型：空值兼容为良品区（1） */
function areaTypeValue(row) {
  return Number(row?.areaType) === 2 ? 2 : 1;
}

/** 库区类型文本 */
function areaTypeLabel(row) {
  return areaTypeValue(row) === 2 ? '不良品区' : '良品区';
}

/** 库区类型标签样式：良品区 info、不良品区 danger */
function areaTypeTag(row) {
  return areaTypeValue(row) === 2 ? 'danger' : 'info';
}

/** 库位编号失焦时，按 CS01-02-03 规则补全货架号/列/层（已有值不覆盖） */
function autoParseStockCode() {
  const code = String(form.value.stockCode || '').trim();
  if (!code) return;
  const parts = code.split('-');
  if (!form.value.shelfNo && parts[0]) form.value.shelfNo = parts[0];
  if (!form.value.colNo && parts[1]) form.value.colNo = parts[1];
  if (!form.value.layerNo && parts[2]) form.value.layerNo = parts[2];
}

/** 搜索按钮操作 */
function handleQuery() {
  queryParams.value.pageNum = 1;
  getList();
}

/** 重置按钮操作 */
function resetQuery() {
  proxy.resetForm("queryRef");
  handleQuery();
}

/** 多选框选中数据由 checkedRows 驱动（ids 为 computed） */

/** 新增按钮操作 */
function handleAdd() {
  reset();
  open.value = true;
  title.value = "添加库位管理";
}

/** 批量新增按钮操作 */
function handleBatchAdd() {
  batchAddDialog.visible = true;
  batchAddDialog.warehouseId = queryParams.value.warehouseId || undefined;
  batchAddDialog.length = null;
  batchAddDialog.width = null;
  batchAddDialog.height = null;
}

/** 计算生成的库位数量 */
function calculateCount() {
  if (batchAddDialog.formatType !== 'custom') return 0;
  const count1 = batchAddDialog.segment1End - batchAddDialog.segment1Start + 1;
  const count2 = batchAddDialog.segment2End - batchAddDialog.segment2Start + 1;
  return count1 * count2;
}

/** 生成预览示例 */
function generatePreview() {
  if (batchAddDialog.formatType !== 'custom') return '';
  const seg1 = String(batchAddDialog.segment1Start).padStart(batchAddDialog.digitLength, '0');
  const seg2 = String(batchAddDialog.segment2Start).padStart(batchAddDialog.digitLength, '0');
  const sep = batchAddDialog.separator;
  return `${batchAddDialog.prefix}${seg1}${sep}${seg2}`;
}

/** 解析库位编号 */
function parseLocationCode(code) {
  // 尝试匹配格式：前缀 + 数字 + 分隔符 + 数字 + 分隔符 + 数字
  const match = code.match(/^([A-Za-z]+)(\d+)([-_.])(\d+)([-_.])(\d+)$/);
  if (!match) return null;

  return {
    prefix: match[1],
    segment1: parseInt(match[2]),
    separator1: match[3],
    segment2: parseInt(match[4]),
    separator2: match[5],
    segment3: parseInt(match[6]),
    // 保存原始字符串以保留位数信息
    segment1Raw: match[2],
    segment2Raw: match[4],
    segment3Raw: match[6]
  };
}

/** 生成库位编号列表 */
function generateLocationCodes() {
  const codes = [];

  if (batchAddDialog.formatType === 'custom') {
    // 自定义格式生成
    for (let i = batchAddDialog.segment1Start; i <= batchAddDialog.segment1End; i++) {
      for (let j = batchAddDialog.segment2Start; j <= batchAddDialog.segment2End; j++) {
        const seg1 = String(i).padStart(batchAddDialog.digitLength, '0');
        const seg2 = String(j).padStart(batchAddDialog.digitLength, '0');
        const code = `${batchAddDialog.prefix}${seg1}${batchAddDialog.separator}${seg2}`;
        codes.push(code);
      }
    }
  } else if (batchAddDialog.formatType === 'range') {
    // 范围生成
    const startParsed = parseLocationCode(batchAddDialog.startCode);
    const endParsed = parseLocationCode(batchAddDialog.endCode);

    if (!startParsed || !endParsed) {
      proxy.$modal.msgError('编号格式不正确，请使用类似 S17-01-01 的格式');
      return [];
    }

    if (startParsed.prefix !== endParsed.prefix) {
      proxy.$modal.msgError('起始和结束编号的前缀必须一致');
      return [];
    }

    // 使用原始字符串的长度来确定位数
    const len1 = startParsed.segment1Raw.length;
    const len2 = startParsed.segment2Raw.length;
    const len3 = startParsed.segment3Raw.length;

    for (let i = startParsed.segment1; i <= endParsed.segment1; i++) {
      for (let j = startParsed.segment2; j <= endParsed.segment2; j++) {
        for (let k = startParsed.segment3; k <= endParsed.segment3; k++) {
          const seg1 = String(i).padStart(len1, '0');
          const seg2 = String(j).padStart(len2, '0');
          const seg3 = String(k).padStart(len3, '0');
          const code = `${startParsed.prefix}${seg1}${startParsed.separator1}${seg2}${startParsed.separator2}${seg3}`;
          codes.push(code);
        }
      }
    }
  }

  return codes;
}

/** 确认批量新增 */
async function confirmBatchAdd() {
  if (!batchAddDialog.warehouseId) {
    proxy.$modal.msgError('请选择仓库');
    return;
  }

  const codes = generateLocationCodes();
  if (codes.length === 0) {
    proxy.$modal.msgError('未生成任何库位编号，请检查输入');
    return;
  }

  const batchVolume = calcVolume(batchAddDialog);
  if (batchVolume === null || batchVolume <= 0) {
    proxy.$modal.msgError('请输入完整且大于0的长、宽、高');
    return;
  }

  if (codes.length > 1000) {
    proxy.$modal.msgWarning(`将生成 ${codes.length} 个库位，数量较多，请确认是否继续`);
    return;
  }

  try {
    await proxy.$modal.confirm(`确认创建 ${codes.length} 个库位吗？`);
  } catch {
    return;
  }

  batchAddDialog.loading = true;

  try {
    let successCount = 0;
    let failCount = 0;

    for (const code of codes) {
      try {
        await addLocation({
          warehouseId: batchAddDialog.warehouseId,
          stockCode: code,
          areaType: 1,
          status: Number(batchAddDialog.status),
          length: batchAddDialog.length,
          width: batchAddDialog.width,
          height: batchAddDialog.height,
          volume: batchVolume,
          availableVolume: batchVolume
        });
        successCount++;
      } catch (error) {
        console.error(`创建库位 ${code} 失败:`, error);
        failCount++;
      }
    }

    if (failCount === 0) {
      proxy.$modal.msgSuccess(`成功创建 ${successCount} 个库位`);
    } else {
      proxy.$modal.msgWarning(`成功 ${successCount} 个，失败 ${failCount} 个`);
    }

    batchAddDialog.visible = false;
    getList();
  } catch (error) {
    console.error('批量新增失败:', error);
    proxy.$modal.msgError('批量新增失败，请重试');
  } finally {
    batchAddDialog.loading = false;
  }
}

/** 修改按钮操作：非空闲货位不可编辑 */
function handleUpdate(row) {
  if (Number(row?.status) !== 1) {
    proxy.$modal.msgWarning('货位在非空闲状态时不可编辑');
    return;
  }
  reset();
  const _id = row.id || ids.value
  getLocation(_id).then(response => {
    form.value = response.data;
    // 将 warehouseId 转为数字，确保与 el-option 的 value 类型一致
    if (form.value.warehouseId != null) {
      form.value.warehouseId = Number(form.value.warehouseId);
    }
    // 将 status 转换为字符串，确保与字典 value 类型一致
    if (form.value.status !== null && form.value.status !== undefined) {
      form.value.status = String(form.value.status);
    }
    // 库区类型回显：空值按良品区处理，确保与下拉选项数值类型一致
    form.value.areaType = Number(form.value.areaType) === 2 ? 2 : 1;
    // 尺寸与体积转为数字，确保 el-input-number 正常回显
    ["length", "width", "height", "volume", "availableVolume"].forEach(key => {
      const num = toNumberOrNull(form.value[key]);
      if (num !== null) form.value[key] = num;
    });
    // 按当前长宽高重新计算，编辑空闲货位后可用体积恢复为最大体积
    syncVolumeFromDimensions();
    open.value = true;
    title.value = "修改库位管理";
  });
}


/** 提交按钮 */
function submitForm() {
  proxy.$refs["locationRef"].validate(valid => {
    if (valid) {
      // 库区类型统一为数字（1 良品区、2 不良品区）
      form.value.areaType = Number(form.value.areaType) === 2 ? 2 : 1;
      // 最大体积始终按当前长宽高实时计算，不使用手动值
      const volume = calcVolume(form.value);
      if (volume === null || volume <= 0) {
        proxy.$modal.msgError('请输入完整且大于0的长、宽、高');
        return;
      }
      form.value.volume = volume;
      if (form.value.id == null || Number(form.value.status) === 1) {
        form.value.availableVolume = volume;
      }
      buttonLoading.value = true;
      if (form.value.id != null) {
        updateLocation(form.value).then(response => {
          proxy.$modal.msgSuccess("修改成功");
          open.value = false;
          getList();
        }).finally(() => {
          buttonLoading.value = false;
        });
      } else {
        addLocation(form.value).then(response => {
          proxy.$modal.msgSuccess("新增成功");
          open.value = false;
          getList();
        }).finally(() => {
          buttonLoading.value = false;
        });
      }
    }
  });
}

/** 删除按钮操作 */
function handleDelete(row) {
  const _ids = row.id || ids.value;
  proxy.$modal.confirm('是否确认删除库位管理编号为"' + row.stockCode + '"的数据项？').then(function() {
    loading.value = true;
    return delLocation(_ids);
  }).then(() => {
    loading.value = true;
    getList();
    proxy.$modal.msgSuccess("删除成功");
  }).catch(() => {
  }).finally(() => {
    loading.value = false;
  });
}

/** 导出按钮操作 */
function handleExport() {
  proxy.download('wms/location/export', {
    ...queryParams.value
  }, `location_${new Date().getTime()}.xlsx`)
}

// 获取状态文本
function getStatusText(status) {
  if (!status && status !== 0) return '-';
  const statusDict = wms_location_status.value?.find(dict => dict.value === String(status));
  return statusDict ? statusDict.label : String(status);
}

/** 批量下载按钮操作 */
function handleBatchDownload() {
  if (checkedRows.value.length === 0) {
    proxy.$modal.msgWarning('请先选择要下载的库位');
    return;
  }
  batchDownloadDialog.selectedLocations = [...checkedRows.value];
  batchDownloadDialog.selectedCount = checkedRows.value.length;
  batchDownloadDialog.visible = true;
}

/** 确认批量下载 */
async function confirmBatchDownload() {
  if (batchDownloadDialog.selectedLocations.length === 0) {
    proxy.$modal.msgError('没有选中的库位');
    return;
  }

  batchDownloadDialog.loading = true;

  try {
    const zip = new JSZip();
    const locations = batchDownloadDialog.selectedLocations;

    for (let i = 0; i < locations.length; i++) {
      const location = locations[i];
      const codeValue = location.stockCode;

      let blob;
      if (batchDownloadDialog.type === 'barcode') {
        blob = await generateBarcodeBlob(codeValue);
      } else {
        blob = await generateQrcodeBlob(codeValue);
      }

      const fileName = `${codeValue}.png`;
      zip.file(fileName, blob);
    }

    const content = await zip.generateAsync({ type: 'blob' });
    const zipFileName = `库位${batchDownloadDialog.type === 'barcode' ? '条码' : '二维码'}_${new Date().getTime()}.zip`;
    saveAs(content, zipFileName);

    proxy.$modal.msgSuccess(`成功生成 ${locations.length} 个${batchDownloadDialog.type === 'barcode' ? '条码' : '二维码'}`);
    batchDownloadDialog.visible = false;
  } catch (error) {
    console.error('生成失败:', error);
    proxy.$modal.msgError('生成失败，请重试');
  } finally {
    batchDownloadDialog.loading = false;
  }
}

// 生成单个条码的 Blob
function generateBarcodeBlob(codeValue) {
  return new Promise((resolve, reject) => {
    try {
      const canvas = document.createElement('canvas');
      JSBarcode(canvas, codeValue, {
        format: "CODE128",
        displayValue: true,
        fontSize: 16,
        height: 100,
        margin: 10,
        background: "#ffffff",
        lineColor: "#000000"
      });

      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error('生成条码失败'));
        }
      }, 'image/png');
    } catch (error) {
      reject(error);
    }
  });
}

// 生成单个二维码的 Blob
function generateQrcodeBlob(codeValue) {
  return new Promise(async (resolve, reject) => {
    try {
      const qrCodeUrl = await Qrcode.toDataURL(codeValue, {
        errorCorrectionLevel: 'H',
        margin: 2,
        width: 300,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      });

      const response = await fetch(qrCodeUrl);
      const blob = await response.blob();
      resolve(blob);
    } catch (error) {
      reject(error);
    }
  });
}

// 获取仓库名称
function getWarehouseName(warehouseId) {
  if (!warehouseId) return '-'
  const warehouse = useWmsStore().warehouseList.find(item => String(item.id) === String(warehouseId))
  return warehouse ? warehouse.warehouseName : '-'
}

// 加载仓库列表数据
useWmsStore().getWarehouseList();
getList();
</script>
