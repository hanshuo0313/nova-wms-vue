<template>
  <WmsPage :row-count="previewList.length">
    <template #search>
      <div ref="uploadAreaRef" class="import-upload-area">
        <el-upload
          ref="uploadRef"
          class="import-upload"
          drag
          :limit="1"
          :auto-upload="false"
          :show-file-list="false"
          accept=".xlsx,.xls"
          :disabled="previewLoading"
          :on-change="handleFileChange"
          :on-exceed="handleFileExceed"
        >
          <div class="import-upload__body">
            <el-icon class="import-upload__icon"><upload-filled /></el-icon>
            <div class="import-upload__info">
              <div class="import-upload__title">
                <template v-if="fileName">已选择文件：<span class="import-upload__file">{{ fileName }}</span></template>
                <template v-else>将 Excel 文件拖到此处，或<em>点击选择文件</em></template>
              </div>
              <div class="import-upload__tip">支持 .xlsx / .xls 格式，选择文件后自动校验；模版列为：仓库、物料编码、货位、数量</div>
            </div>
          </div>
        </el-upload>
      </div>
    </template>

    <template #actions>
      <el-button type="primary" icon="Download" :loading="templateLoading" @click="handleDownloadTemplate" v-hasPermi="['wms:inventory:downloadTemplate']" data-menu-id="2258">下载模版</el-button>
    </template>

    <template #toolbar>
      <el-button
        type="success"
        plain
        icon="Select"
        :loading="confirmLoading"
        :disabled="!canConfirm"
        @click="handleConfirm"
       v-hasPermi="['wms:inventory:import']" data-menu-id="2134">
        确认导入
      </el-button>
      <el-button icon="RefreshRight" :disabled="previewLoading" @click="handleReupload" v-hasPermi="['wms:inventory:reupload']" data-menu-id="2259">重新上传</el-button>
      <el-button icon="Delete" :disabled="previewLoading || (!fileName && !previewList.length)" @click="handleClear" v-hasPermi="['wms:inventory:clear']" data-menu-id="2260">
        清空
      </el-button>
      <span v-if="previewList.length" class="import-summary">
        共 {{ previewList.length }} 行：校验通过 <span class="import-summary__ok">{{ validCount }}</span> 行，失败
        <span class="import-summary__error">{{ invalidCount }}</span> 行
      </span>
      <span v-else-if="fileName && !previewLoading" class="import-summary">未解析到数据，请检查文件内容</span>
    </template>

    <el-table
      v-loading="previewLoading"
      :data="previewList"
      border
      height="100%"
      empty-text="请选择 Excel 文件，选择后自动校验并在此预览"
    >
      <el-table-column label="行号" prop="rowNo" width="80" align="center" />
      <el-table-column label="仓库" prop="warehouseName" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.warehouseName || '-' }}</template>
      </el-table-column>
      <el-table-column label="物料编码" min-width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.itemCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="物料名称" min-width="160" show-overflow-tooltip>
        <template #default="{ row }">{{ row.itemName || '-' }}</template>
      </el-table-column>
      <el-table-column label="型号" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.itemModel || '-' }}</template>
      </el-table-column>
      <el-table-column label="规格" min-width="260" show-overflow-tooltip>
        <template #default="{ row }">{{ formatSpec(row) }}</template>
      </el-table-column>
      <el-table-column label="货位" min-width="120" show-overflow-tooltip>
        <template #default="{ row }">{{ row.stockCode || '-' }}</template>
      </el-table-column>
      <el-table-column label="数量" min-width="100" align="center">
        <template #default="{ row }">{{ formatQuantity(row.quantity) }}</template>
      </el-table-column>
      <el-table-column label="校验结果" min-width="200" show-overflow-tooltip>
        <template #default="{ row }">
          <span v-if="row.error" class="import-error">{{ row.error }}</span>
          <span v-else class="import-ok">可导入</span>
        </template>
      </el-table-column>
    </el-table>
  </WmsPage>
</template>

<script setup name="InventoryImport">
import { computed, ref } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { saveAs } from 'file-saver';
import WmsPage from '@/components/WmsPage/index.vue';
import { downloadInventoryImportTemplate, previewInventoryImport, confirmInventoryImport } from '@/api/wms/inventoryImport';
import { formatSpec } from '@/utils/spec';
import { blobValidate } from '@/utils/ruoyi';
import { isPermissionDenied } from '@/utils/request';

const uploadRef = ref(null);
const uploadAreaRef = ref(null);
const previewList = ref([]);
const fileName = ref('');
const previewLoading = ref(false);
const confirmLoading = ref(false);
const templateLoading = ref(false);

/** 校验失败行数 */
const invalidCount = computed(() => previewList.value.filter((row) => !!row.error).length);
/** 校验通过行数 */
const validCount = computed(() => previewList.value.length - invalidCount.value);
/** 全部校验通过才允许确认导入 */
const canConfirm = computed(() => previewList.value.length > 0 && invalidCount.value === 0);

const formatQuantity = (value) => {
  if (value === null || value === undefined || value === '') return '-';
  const num = Number(value);
  return Number.isFinite(num) ? num : value;
};

/** 清空预览数据与已选文件 */
const clearPreview = () => {
  previewList.value = [];
  fileName.value = '';
  uploadRef.value?.clearFiles();
};

/** 下载 Excel 模版 */
const handleDownloadTemplate = async () => {
  templateLoading.value = true;
  try {
    const data = await downloadInventoryImportTemplate();
    if (!blobValidate(data)) {
      let message = '下载模版失败';
      try {
        const rsp = JSON.parse(await data.text());
        message = rsp?.msg || message;
      } catch (e) {
        // 忽略非 JSON 响应
      }
      ElMessage.error(message);
      return;
    }
    const blob = new Blob([data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, '初始库存导入模版.xlsx');
  } catch (e) {
    if (!isPermissionDenied(e)) {
      ElMessage.error('下载模版失败：' + (e?.message || e));
    }
  } finally {
    templateLoading.value = false;
  }
};

/** 选择文件后自动调用预览校验接口 */
const handleFileChange = async (uploadFile) => {
  const rawFile = uploadFile?.raw;
  if (!rawFile) return;
  const name = String(rawFile.name || '').toLowerCase();
  if (!name.endsWith('.xlsx') && !name.endsWith('.xls')) {
    ElMessage.warning('仅支持 .xlsx / .xls 格式文件');
    clearPreview();
    return;
  }
  fileName.value = rawFile.name;
  previewList.value = [];
  previewLoading.value = true;
  try {
    const res = await previewInventoryImport(rawFile);
    const rows = Array.isArray(res?.data) ? res.data : [];
    previewList.value = rows;
    if (!rows.length) {
      ElMessage.warning('文件中没有可导入的数据，请检查是否按模版填写');
      return;
    }
    const failed = rows.filter((row) => !!row.error).length;
    if (failed > 0) {
      ElMessage.warning(`校验未通过 ${failed} 行，请修正后重新上传`);
    } else {
      ElMessage.success(`校验通过 ${rows.length} 行，可以确认导入`);
    }
  } catch (e) {
    previewList.value = [];
    if (!isPermissionDenied(e)) {
      ElMessage.error('文件解析失败：' + (e?.message || e));
    }
  } finally {
    previewLoading.value = false;
  }
};

/** 已选文件时再次选择：替换当前文件并重新校验 */
const handleFileExceed = (files) => {
  const upload = uploadRef.value;
  if (!upload || !files?.length) return;
  upload.clearFiles();
  upload.handleStart(files[0]);
};

/** 重新上传：清空当前数据并打开文件选择 */
const handleReupload = () => {
  clearPreview();
  const input = uploadAreaRef.value?.querySelector('input[type=file]');
  if (input) {
    input.value = '';
    input.click();
  }
};

/** 清空预览与已选文件 */
const handleClear = () => {
  clearPreview();
};

/** 确认导入 */
const handleConfirm = async () => {
  if (!canConfirm.value) {
    ElMessage.warning('存在校验失败的数据，请修正后重新上传');
    return;
  }
  try {
    await ElMessageBox.confirm(`本次将导入 ${previewList.value.length} 行初始库存，是否继续？`, '确认导入', {
      type: 'warning',
      confirmButtonText: '确认导入',
      cancelButtonText: '取消'
    });
  } catch (e) {
    return;
  }
  confirmLoading.value = true;
  try {
    const res = await confirmInventoryImport(previewList.value);
    const count = Number(res?.data) || 0;
    ElMessage.success(`导入成功，共导入 ${count} 行初始库存`);
    clearPreview();
  } catch (e) {
    if (!isPermissionDenied(e)) {
      ElMessage.error('导入失败：' + (e?.message || e));
    }
  } finally {
    confirmLoading.value = false;
  }
};
</script>

<style scoped>
.import-upload-area {
  padding-bottom: 12px;
}

.import-upload {
  width: 560px;
  max-width: 100%;
}

.import-upload :deep(.el-upload) {
  width: 100%;
}

.import-upload :deep(.el-upload-dragger) {
  width: 100%;
  padding: 10px 14px;
  border-radius: 4px;
}

.import-upload__body {
  display: flex;
  align-items: center;
  gap: 12px;
  text-align: left;
}

.import-upload__icon {
  font-size: 32px;
  line-height: 1;
  color: var(--el-color-primary);
  flex: 0 0 auto;
}

.import-upload__info {
  min-width: 0;
}

.import-upload__title {
  font-size: 14px;
  color: var(--el-text-color-regular);
  line-height: 20px;
}

.import-upload__title em {
  color: var(--el-color-primary);
  font-style: normal;
}

.import-upload__file {
  color: var(--el-color-primary);
  word-break: break-all;
}

.import-upload__tip {
  margin-top: 2px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  line-height: 18px;
}

.import-summary {
  margin-left: 4px;
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.import-summary__ok {
  color: var(--el-color-success);
  font-weight: 600;
}

.import-summary__error {
  color: var(--el-color-danger);
  font-weight: 600;
}

.import-ok {
  color: var(--el-color-success);
}

.import-error {
  color: var(--el-color-danger);
}
</style>
