<template>
  <WmsPage :row-count="itemList.length" @search="handleQuery" @reset="resetQuery">
    <template #search>
      <el-form :model="queryParams" ref="queryFormRef" :inline="true" label-width="82px">
        <el-form-item label="物料编码" prop="itemCode">
          <el-input v-model="queryParams.itemCode" placeholder="请输入物料编码" clearable @keyup.enter="handleQuery" style="width: 200px" />
        </el-form-item>
        <el-form-item label="物料名称" prop="itemName">
          <el-input v-model="queryParams.itemName" placeholder="请输入物料名称" clearable @keyup.enter="handleQuery" style="width: 200px" />
        </el-form-item>
        <el-form-item label="供应商" prop="supplierId">
          <el-select v-model="queryParams.supplierId" placeholder="请选择供应商" clearable filterable style="width: 200px">
            <el-option
              v-for="merchant in wmsStore.merchantList"
              :key="merchant.id"
              :label="merchant.merchantName"
              :value="String(merchant.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="分类" prop="itemCategory">
          <el-tree-select
            v-model="queryParams.itemCategory"
            :data="itemCategoryTreeSelectList"
            :props="{ value: 'id', label: 'label', children: 'children' }"
            value-key="id"
            placeholder="请选择分类"
            check-strictly
            :render-after-expand="false"
            filterable
            clearable style="width: 200px"
          />
        </el-form-item>
        <el-form-item label="品牌" prop="itemBrand">
          <el-select v-model="queryParams.itemBrand" placeholder="请选择品牌" clearable filterable style="width: 200px">
            <el-option
              v-for="brand in wmsStore.itemBrandList"
              :key="brand.id"
              :label="brand.brandName"
              :value="String(brand.id)"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="等级" prop="itemLevel">
          <el-select v-model="queryParams.itemLevel" placeholder="请选择等级" clearable filterable style="width: 200px">
            <el-option
              v-for="dict in product_level"
              :key="dict.value"
              :label="dict.label"
              :value="dict.value"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="型号" prop="itemModel">
          <el-input v-model="queryParams.itemModel" placeholder="请输入型号" clearable @keyup.enter="handleQuery" style="width: 200px" />
        </el-form-item>
      </el-form>
    </template>

    <template #toolbar>
      <el-button type="primary" plain icon="Plus" @click="handleAdd" v-hasPermi="['wms:item:edit']">新增</el-button>
      <el-button
        type="primary"
        plain
        icon="Download"
        :loading="exportLoading"
        @click="handleExport"
        v-hasPermi="['wms:item:list']"
      >导出</el-button>
      <el-button type="primary" plain icon="FolderOpened" @click="categoryDrawerVisible = true" v-hasPermi="['wms:item:list']">
        商品分类
      </el-button>
      <el-button type="primary" plain icon="Upload" @click="importDialog.visible = true" v-hasPermi="['wms:item:edit']">
        文件导入
      </el-button>
    </template>

    <el-table
      v-loading="loading"
      :data="itemList"
      border
      height="100%"
      empty-text="暂无商品"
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
      <el-table-column label="物料编码" prop="itemCode" min-width="130" show-overflow-tooltip />
      <el-table-column label="物料名称" prop="itemName" min-width="260">
        <template #default="{ row }">
          <div class="wms-item-name">
            <span class="wms-item-name-text" :title="row.itemName">{{ row.itemName }}</span>
            <el-image
              v-if="getItemImages(row).length"
              :src="getItemImages(row)[0]"
              :preview-src-list="getItemImages(row)"
              :preview-teleported="true"
              fit="cover"
              class="wms-item-thumb"
              @error="handleImageError(row)"
            />
            <span v-else class="wms-item-thumb wms-item-thumb--empty">
              <el-icon><Picture /></el-icon>
            </span>
          </div>
        </template>
      </el-table-column>
      <el-table-column label="供应商" prop="supplierName" min-width="150" show-overflow-tooltip />
      <el-table-column label="分类" prop="itemCategoryName" min-width="130" show-overflow-tooltip />
      <el-table-column label="品牌" prop="itemBrandName" min-width="130" show-overflow-tooltip />
      <el-table-column label="等级" prop="itemLevel" min-width="100" align="center">
        <template #default="{ row }">
          <dict-tag :options="product_level" :value="row.itemLevel" />
        </template>
      </el-table-column>
      <el-table-column label="型号" prop="itemModel" min-width="130" show-overflow-tooltip />
      <el-table-column label="规格" min-width="240" show-overflow-tooltip>
        <template #default="{ row }">{{ getSpecText(row) }}</template>
      </el-table-column>
      <el-table-column label="售价" prop="sellingPrice" min-width="110">
        <template #default="{ row }">{{ formatNumber(row.sellingPrice) }}</template>
      </el-table-column>
      <el-table-column label="交货期" prop="deliveryDays" min-width="100" align="center">
        <template #default="{ row }">
          {{ row.deliveryDays !== null && row.deliveryDays !== undefined ? row.deliveryDays + '天' : '' }}
        </template>
      </el-table-column>
      <el-table-column label="安全库存水位" prop="safetyStock" min-width="130">
        <template #default="{ row }">{{ formatNumber(row.safetyStock) }}</template>
      </el-table-column>
      <el-table-column label="操作" width="150" align="center" class-name="small-padding fixed-width" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" icon="Edit" @click="handleUpdate(row)" v-hasPermi="['wms:item:edit']">修改</el-button>
          <el-button link type="primary" icon="Delete" @click="handleDelete(row)" v-hasPermi="['wms:item:edit']">删除</el-button>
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

    <!-- 商品分类抽屉 -->
    <el-drawer title="商品分类" v-model="categoryDrawerVisible" direction="rtl" size="600px" append-to-body>
      <div style="display: flex;align-items: center;justify-content: flex-end;margin-bottom: 10px;">
        <el-button
          style="font-size:12px;line-height: 14px"
          plain
          @click="handleAddType(false)"
          type="primary"
          icon="Plus"
        >新增分类</el-button>
      </div>
      <el-tree
        :data="itemCategoryTreeOptionsList"
        :props="{ value: 'id', label: 'label', children: 'children' }"
        value-key="id"
        class="mr10 mt10"
        @nodeClick="handleQueryType"
        :default-expand-all="true"
        :highlight-current="true"
        node-key="label"
        current-node-key="全部"
        draggable
        :allow-drop="collapse"
        @node-drop="handleNodeDrop"
        :expand-on-click-node="false"
      >
        <template #default="{ node, data }">
          <span class="custom-tree-node">
            <span>{{ node.label }}</span>
            <span>
              <el-button
                type="primary"
                @click.stop="append(data)"
                link
                v-if="data.label !== '全部' && node.level < 2"
                icon="Plus"
                style="font-size: 12px"
              >新增子分类</el-button>
              <el-button
                type="primary"
                @click.stop="remove(node, data)"
                link
                v-if="data.label !== '全部'"
                icon="Delete"
                style="font-size: 12px"
              >删除</el-button>
              <el-button
                type="primary"
                icon="Edit"
                @click.stop="edit(node, data)"
                link
                v-if="data.label !== '全部'"
                style="font-size: 12px"
              >修改</el-button>
            </span>
          </span>
        </template>
      </el-tree>
    </el-drawer>

    <!-- 添加或修改物料对话框 -->
    <el-drawer :title="dialog.title" v-model="dialog.visible" size="760px" append-to-body :close-on-click-modal="false">
      <div v-loading="skuLoading">
        <el-form ref="itemFormRef" :model="form" :rules="rules" label-width="110px">
          <el-row :gutter="20">
            <el-col :span="12">
              <el-form-item label="物料编码" prop="itemCode">
                <el-input v-model="form.itemCode" placeholder="请输入物料编码" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="物料名称" prop="itemName">
                <el-input v-model="form.itemName" placeholder="请输入物料名称" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="供应商" prop="supplierId">
                <el-select v-model="form.supplierId" placeholder="请选择供应商" clearable filterable style="width: 100%">
                  <el-option
                    v-for="merchant in wmsStore.merchantList"
                    :key="merchant.id"
                    :label="merchant.merchantName"
                    :value="String(merchant.id)"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="分类" prop="itemCategory">
                <el-tree-select
                  ref="treeRef"
                  v-model="form.itemCategory"
                  :data="itemCategoryTreeSelectList"
                  :props="{ value: 'id', label: 'label', children: 'children' }"
                  value-key="id"
                  placeholder="请选择分类"
                  check-strictly
                  :render-after-expand="false"
                  filterable
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="品牌" prop="itemBrand">
                <el-select v-model="form.itemBrand" placeholder="请选择品牌" clearable filterable style="width: 100%">
                  <el-option
                    v-for="brand in wmsStore.itemBrandList"
                    :key="brand.id"
                    :label="brand.brandName"
                    :value="String(brand.id)"
                  />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="等级" prop="itemLevel">
                <el-select v-model="form.itemLevel" placeholder="请选择等级" clearable filterable style="width: 100%">
                  <el-option v-for="dict in product_level" :key="dict.value" :label="dict.label" :value="dict.value" />
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="型号" prop="itemModel">
                <el-input v-model="form.itemModel" placeholder="请输入型号" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="单位" prop="unit">
                <el-input v-model="form.unit" placeholder="请输入单位" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="售价(元)" prop="sellingPrice">
                <el-input-number
                  v-model="form.sellingPrice"
                  :controls="false"
                  :min="0"
                  :precision="2"
                  placeholder="请输入售价"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="交货期(天)" prop="deliveryDays">
                <el-input-number
                  v-model="form.deliveryDays"
                  :controls="false"
                  :min="0"
                  :precision="0"
                  placeholder="请输入交货期"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="安全库存水位" prop="safetyStock">
                <el-input-number
                  v-model="form.safetyStock"
                  :controls="false"
                  :min="0"
                  :precision="2"
                  placeholder="请输入安全库存水位"
                  style="width: 100%"
                />
              </el-form-item>
            </el-col>
            <el-col :span="24">
              <el-form-item label="图片" prop="itemImage">
                <image-upload v-model="form.itemImage" :limit="5" />
              </el-form-item>
            </el-col>
          </el-row>

          <el-divider content-position="left">规格</el-divider>
          <el-row :gutter="12">
            <el-col :span="8">
              <el-form-item label="长(cm)" label-width="64px">
                <el-input-number
                  v-model="form.sku[0].length"
                  :controls="false"
                  :min="0"
                  :precision="3"
                  placeholder="长"
                  style="width: 150px"
                />
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="宽(cm)" label-width="64px">
                <el-input-number
                  v-model="form.sku[0].width"
                  :controls="false"
                  :min="0"
                  :precision="3"
                  placeholder="宽"
                  style="width: 150px"
                />
              </el-form-item>
            </el-col>
            <el-col :span="8">
              <el-form-item label="高(cm)" label-width="64px">
                <el-input-number
                  v-model="form.sku[0].height"
                  :controls="false"
                  :min="0"
                  :precision="3"
                  placeholder="高"
                  style="width: 150px"
                />
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="12">
            <el-col :span="12">
              <el-form-item label="体积(m³)" label-width="84px">
                <el-input :model-value="volumeDisplay" readonly placeholder="长×宽×高 自动计算" style="width: 150px" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="重量(kg)" label-width="84px">
                <el-input-number
                  v-model="form.sku[0].netWeight"
                  :controls="false"
                  :min="0"
                  :precision="3"
                  placeholder="重量"
                  style="width: 150px"
                />
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
      </div>

      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="buttonLoading" type="primary" @click="submitForm">确 定</el-button>
          <el-button @click="cancel">取 消</el-button>
        </div>
      </template>
    </el-drawer>

    <!-- 添加或修改物料类型对话框 -->
    <el-dialog
      :title="categoryDialog.title"
      v-model="categoryDialog.visible"
      width="500px"
      append-to-body
      :close-on-click-modal="false"
    >
      <el-form
        ref="itemCategoryFormRef"
        :model="categoryForm"
        :rules="typeRules"
        label-width="128px"
        @submit.prevent
      >
        <el-form-item label="上级分类" prop="parentId">
          <el-tree-select
            v-model="categoryForm.parentId"
            :data="itemCategoryTreeSelectList"
            :props="{ value: 'id', label: 'label', children: 'children' }"
            value-key="id"
            placeholder="上级分类"
            check-strictly
            style="width: 100%!important;"
            clearable
          />
        </el-form-item>
        <el-form-item label="商品分类名称" prop="categoryName">
          <el-input v-model="categoryForm.categoryName" placeholder="请输入商品分类名称" @keyup.enter="submitCategoryForm" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="buttonLoading" type="primary" @click="submitCategoryForm">确 定</el-button>
          <el-button @click="cancelType">取 消</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 文件数据导入对话框 -->
    <el-dialog title="文件数据导入" v-model="importDialog.visible" width="550px" append-to-body :close-on-click-modal="false">
      <div style="margin-bottom: 12px; color: #606266; font-size: 13px;">
        <div>1. 请先 <el-button link type="primary" @click="downloadImportTemplate">下载导入模板</el-button>，按模板格式填写数据</div>
        <div>2. 仅支持 .xlsx / .xls 格式文件</div>
        <div>3. 物料名称、物料编号、分类 为必填项</div>
        <div>4. 同一物料多个规格请分多行填写（物料名称+物料编号相同会自动合并）</div>
        <div>5. 供应商/分类/品牌/等级请填写对应名称，系统会自动匹配</div>
      </div>
      <el-upload
        ref="importUploadRef"
        :limit="1"
        accept=".xlsx,.xls"
        :auto-upload="false"
        :on-change="handleImportFileChange"
        :on-remove="handleImportFileRemove"
        drag
      >
        <el-icon class="el-icon--upload"><upload-filled /></el-icon>
        <div class="el-upload__text">将文件拖到此处，或<em>点击选择文件</em></div>
      </el-upload>
      <template #footer>
        <div class="dialog-footer">
          <el-button :loading="importDialog.loading" type="primary" @click="submitImport">确 定</el-button>
          <el-button @click="importDialog.visible = false">取 消</el-button>
        </div>
      </template>
    </el-dialog>
  </WmsPage>
</template>

<script setup name="Item">
import { getItem, delItem, addItem, updateItem, listItemPage } from '@/api/wms/item';
import { computed, getCurrentInstance, nextTick, onMounted, reactive, ref, toRefs } from 'vue';
import { ElForm, ElMessage } from 'element-plus';
import { updateItemCategory, addItemCategory, delItemCategory, updateOrderNum } from "@/api/wms/itemCategory";
import { useRoute } from "vue-router";
import { useWmsStore } from '@/store/modules/wms';
import { saveAs } from 'file-saver';
import * as XLSX from 'xlsx';
import { listByIds } from '@/api/system/oss';
import WmsPage from '@/components/WmsPage/index.vue';
import { buildSpec, calcSpecVolume, formatSpec, formatSpecNumber, parseSpec } from '@/utils/spec';

const route = useRoute();
const { proxy } = getCurrentInstance();
const { product_level } = proxy.useDict('product_level');
const wmsStore = useWmsStore();

const itemList = ref([]);
const imageUrlMap = reactive({}); // itemImage(ossId 串) -> [url1, url2, ...]
const checkedRows = ref([]);
const loading = ref(true);
const buttonLoading = ref(false);
const exportLoading = ref(false);
const skuLoading = ref(false);
const total = ref(0);
const categoryDrawerVisible = ref(false);
const queryFormRef = ref(ElForm);
const itemFormRef = ref(ElForm);
const itemCategoryFormRef = ref(ElForm);
const treeRef = ref(null);

const dialog = reactive({
  visible: false,
  title: ''
});
const categoryDialog = reactive({
  visible: false,
  title: ''
});

// ==================== 通用格式化 ====================
/** 数字格式化：去掉多余小数位，空值返回空串 */
const formatNumber = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const num = Number(value);
  if (!Number.isFinite(num)) return '';
  return String(Number(num.toFixed(4)));
};

/** 转为数字（空值返回 null） */
const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

/** 转为字符串（用于与下拉选项的 value 类型保持一致） */
const toStringOrUndefined = (value) => (value === null || value === undefined ? undefined : String(value));

/** 体积 = 长 × 宽 × 高（保留 6 位小数） */
const calcVolume = (sku) => {
  if (!sku) return null;
  const length = toNumber(sku.length);
  const width = toNumber(sku.width);
  const height = toNumber(sku.height);
  if (length === null || width === null || height === null) return null;
  const volume = length * width * height / 1000000;
  return Number.isFinite(volume) ? Number(volume.toFixed(3)) : null;
};

/** 表格「规格」列：长*宽*高 m / 体积 x m³ / 重量 y kg（体积缺失时按长宽高自动计算） */
const getSpecText = (row) => {
  if (!row) return '-';
  return formatSpec(row);
};

// ==================== 商品图片 ====================
/** 解析商品图片 ossId -> url（支持多张） */
const resolveItemImages = async (rows) => {
  const ossIds = rows
    .map(r => r.itemImage)
    .filter(Boolean)
    .flatMap(v => String(v).split(','))
    .filter(Boolean);
  const uniqueIds = [...new Set(ossIds)];
  if (!uniqueIds.length) return;
  try {
    const res = await listByIds(uniqueIds.join(','));
    const idUrlMap = {};
    (res.data || []).forEach(oss => {
      idUrlMap[oss.ossId] = oss.url;
    });
    rows.forEach(row => {
      if (!row.itemImage || imageUrlMap[row.itemImage]) return;
      const urls = String(row.itemImage).split(',').filter(Boolean).map(id => idUrlMap[id]).filter(Boolean);
      if (urls.length) {
        imageUrlMap[row.itemImage] = urls;
      }
    });
  } catch (e) { /* 图片解析失败不影响列表展示 */ }
};

const getItemImages = (row) => {
  if (!row || !row.itemImage) return [];
  return imageUrlMap[row.itemImage] || [];
};

/** 图片加载失败时移除 URL，改为占位展示 */
const handleImageError = (row) => {
  if (row && row.itemImage) {
    delete imageUrlMap[row.itemImage];
  }
};

// ==================== 分类树 ====================
// 递归转换树形数据，确保 label 是中文名称而非数字 ID，id 统一转为字符串
const transformCategoryTree = (nodes) => {
  if (!Array.isArray(nodes)) return [];
  return nodes.map(node => ({
    id: String(node.id), // 统一转为字符串，避免类型不匹配
    label: node.categoryName || node.name || node.label || String(node.id),
    children: node.children ? transformCategoryTree(node.children) : []
  }));
};

const itemCategoryTreeSelectList = computed(() => transformCategoryTree(wmsStore.itemCategoryTreeList));

const itemCategoryTreeOptionsList = computed(() => {
  const data = [...itemCategoryTreeSelectList.value];
  data.unshift({
    id: -1,
    label: '全部',
    children: []
  });
  return data;
});

// ==================== 表单 ====================
const createEmptySku = () => ({
  id: undefined,
  length: null,
  width: null,
  height: null,
  volume: null,
  netWeight: null
});

const createForm = () => ({
  id: undefined,
  itemCode: undefined,
  itemName: undefined,
  itemImage: undefined,
  supplierId: undefined,
  itemCategory: undefined,
  itemBrand: undefined,
  itemLevel: undefined,
  itemModel: undefined,
  unit: undefined,
  sellingPrice: null,
  deliveryDays: null,
  safetyStock: null,
  remark: undefined,
  sku: [createEmptySku()]
});

const initCategoryFormData = {
  id: undefined,
  parentId: undefined,
  ancestors: undefined,
  categoryName: undefined,
  orderNum: 0,
  status: undefined
};

const data = reactive({
  form: createForm(),
  queryParams: {
    pageNum: 1,
    pageSize: 10,
    itemCode: undefined,
    itemName: undefined,
    supplierId: undefined,
    itemCategory: undefined,
    itemBrand: undefined,
    itemLevel: undefined,
    itemModel: undefined
  },
  rules: {
    itemCode: [
      { required: true, message: "物料编码不能为空", trigger: "blur" }
    ],
    itemName: [
      { required: true, message: "物料名称不能为空", trigger: "blur" }
    ],
    itemCategory: [
      { required: true, message: "分类不能为空", trigger: "change" }
    ]
  }
});
const categoryData = reactive({
  form: { ...initCategoryFormData },
  queryParams: {
    pageNum: 1,
    pageSize: 1000,
    parentId: undefined,
    categoryName: undefined,
    orderNum: undefined,
    status: undefined
  },
  rules: {
    id: [
      { required: true, message: "商品分类id不能为空", trigger: "blur" }
    ],
    categoryName: [
      { required: true, message: "商品分类名称不能为空", trigger: "blur" }
    ],
    status: [
      { required: true, message: "商品分类状态不能为空", trigger: "change" }
    ]
  }
});
const { queryParams, form, rules } = toRefs(data);
const { form: categoryForm, rules: typeRules } = toRefs(categoryData);

/** 表单中的体积只读展示（m³，保留 3 位小数） */
const volumeDisplay = computed(() => {
  const volume = calcVolume(form.value.sku && form.value.sku[0]);
  return volume === null ? '' : Number(volume).toFixed(3);
});

/** 复选框选中状态 */
function isRowChecked(row) {
  return checkedRows.value.some(r => r.id === row.id);
}
/** 切换行选中状态 */
function toggleRow(row, val) {
  if (val) {
    if (!isRowChecked(row)) checkedRows.value.push(row);
  } else {
    checkedRows.value = checkedRows.value.filter(r => r.id !== row.id);
  }
}
/** 表头全选 */
const isAllChecked = computed(() => itemList.value.length > 0 && itemList.value.every(r => isRowChecked(r)));
const isIndeterminate = computed(() => checkedRows.value.length > 0 && !isAllChecked.value);
function toggleAll(val) {
  if (val) {
    itemList.value.forEach(r => { if (!isRowChecked(r)) checkedRows.value.push(r) });
  } else {
    checkedRows.value = checkedRows.value.filter(r => !itemList.value.some(x => x.id === r.id));
  }
}

/** 查询物料列表 */
const getList = async () => {
  checkedRows.value = [];
  loading.value = true;
  try {
    const res = await listItemPage(queryParams.value);
    itemList.value = res.rows || [];
    total.value = res.total || 0;
    await resolveItemImages(itemList.value);
  } finally {
    loading.value = false;
  }
};

/** 取消按钮 */
const cancel = () => {
  dialog.visible = false;
  reset();
};

/** 表单重置 */
const reset = () => {
  form.value = createForm();
  nextTick(() => itemFormRef.value && itemFormRef.value.clearValidate());
};

/** 搜索按钮操作 */
const handleQuery = () => {
  queryParams.value.pageNum = 1;
  getList();
};

/** 重置按钮操作 */
const resetQuery = () => {
  if (queryFormRef.value) {
    queryFormRef.value.resetFields();
  }
  handleQuery();
};

/** 新增按钮操作 */
const handleAdd = () => {
  reset();
  dialog.title = "新增商品";
  dialog.visible = true;
};

/** 修改按钮操作 */
const handleUpdate = async (row) => {
  reset();
  dialog.title = "修改商品";
  dialog.visible = true;
  skuLoading.value = true;
  try {
    const res = await getItem(row.id);
    const detail = res.data || {};
    // 规格回显：优先 detail.spec（长*宽*高），缺失时回退 length/width/height 字段
    const specDimensions = parseSpec(detail.spec || detail.sku?.[0]?.spec);
    form.value = {
      id: detail.id,
      itemCode: detail.itemCode,
      itemName: detail.itemName,
      itemImage: detail.itemImage,
      supplierId: toStringOrUndefined(detail.supplierId),
      itemCategory: toStringOrUndefined(detail.itemCategory),
      itemBrand: toStringOrUndefined(detail.itemBrand),
      itemLevel: detail.itemLevel === null || detail.itemLevel === undefined ? undefined : String(detail.itemLevel),
      itemModel: detail.itemModel,
      unit: detail.unit,
      sellingPrice: toNumber(detail.sellingPrice),
      deliveryDays: toNumber(detail.deliveryDays),
      safetyStock: toNumber(detail.safetyStock),
      remark: detail.remark,
      sku: [{
        id: detail.skuId === null || detail.skuId === undefined ? undefined : detail.skuId,
        length: specDimensions.length ?? toNumber(detail.length),
        width: specDimensions.width ?? toNumber(detail.width),
        height: specDimensions.height ?? toNumber(detail.height),
        volume: toNumber(detail.volume),
        netWeight: toNumber(detail.netWeight)
      }]
    };
  } finally {
    skuLoading.value = false;
  }
};

/** 提交按钮 */
const submitForm = () => {
  itemFormRef.value.validate(async (valid) => {
    if (!valid) return;
    const sku = form.value.sku && form.value.sku[0] ? form.value.sku[0] : createEmptySku();
    const payload = {
      id: form.value.id,
      itemCode: form.value.itemCode,
      itemName: form.value.itemName,
      itemImage: form.value.itemImage || '',
      supplierId: form.value.supplierId || null,
      itemCategory: form.value.itemCategory,
      itemBrand: form.value.itemBrand || null,
      itemLevel: form.value.itemLevel || null,
      itemModel: form.value.itemModel || null,
      unit: form.value.unit || null,
      sellingPrice: toNumber(form.value.sellingPrice),
      deliveryDays: toNumber(form.value.deliveryDays),
      safetyStock: toNumber(form.value.safetyStock),
      remark: form.value.remark,
      sku: [{
        id: sku.id || undefined,
        spec: buildSpec(sku.length, sku.width, sku.height) || undefined,
        length: toNumber(sku.length),
        width: toNumber(sku.width),
        height: toNumber(sku.height),
        volume: calcVolume(sku),
        netWeight: toNumber(sku.netWeight)
      }]
    };
    buttonLoading.value = true;
    const request = payload.id ? updateItem(payload) : addItem(payload);
    request.then(() => {
      proxy.$modal.msgSuccess(payload.id ? "修改成功" : "新增成功");
      dialog.visible = false;
      getList();
    }).catch(() => {
      // 错误提示由请求拦截器统一处理
    }).finally(() => {
      buttonLoading.value = false;
    });
  });
};

/** 删除按钮操作 */
const handleDelete = (row) => {
  proxy.$modal.confirm('确认删除商品【' + row.itemName + '】吗？').then(() => {
    return delItem(row.id);
  }).then(() => {
    proxy.$modal.msgSuccess("删除成功");
    getList();
  }).catch(() => {});
};

// ==================== 分类管理 ====================
const append = (nodeData) => {
  categoryForm.value.categoryName = undefined;
  categoryForm.value.parentId = nodeData.id;
  categoryDialog.title = "新增商品分类";
  categoryDialog.visible = true;
};

const remove = async (node, nodeData) => {
  await proxy?.$modal.confirm('确认删除分类【' + nodeData.label + '】吗？');
  await delItemCategory(nodeData.id);
  proxy?.$modal.msgSuccess("删除成功");
  wmsStore.getItemCategoryList();
  wmsStore.getItemCategoryTreeList();
};

const edit = (node, nodeData) => {
  if (node.level > 1) {
    categoryForm.value.parentId = node.parent.data.id;
  }
  categoryForm.value.id = nodeData.id;
  categoryForm.value.categoryName = nodeData.label;
  categoryDialog.title = "修改商品分类";
  categoryDialog.visible = true;
};

const handleAddType = (showParentFlag) => {
  categoryDialog.title = "新增商品分类";
  categoryDialog.visible = true;
  if (showParentFlag) {
    categoryForm.value.parentId = undefined;
  }
  nextTick(() => {
    categoryForm.value.categoryName = undefined;
  });
};

const cancelType = () => {
  categoryForm.value = { ...initCategoryFormData };
  categoryDialog.visible = false;
};

const submitCategoryForm = () => {
  itemCategoryFormRef.value.validate(async (valid) => {
    if (!valid) return;
    buttonLoading.value = true;
    try {
      if (categoryForm.value.id) {
        await updateItemCategory(categoryForm.value);
      } else {
        await addItemCategory(categoryForm.value);
      }
      proxy?.$modal.msgSuccess(categoryForm.value.id ? '修改成功' : '新增成功');
      categoryDialog.visible = false;
      wmsStore.getItemCategoryList();
      wmsStore.getItemCategoryTreeList();
    } finally {
      buttonLoading.value = false;
    }
  });
};

const collapse = (draggingNode, dropNode, type) => {
  if (draggingNode.data.label !== '全部' && draggingNode.level === dropNode.level && draggingNode.parent.id == dropNode.parent.id) {
    if (dropNode.data.label === '全部') {
      return type === 'next';
    }
    return type === 'prev' || type === 'next';
  }
  return false;
};

const handleNodeDrop = async (draggingNode, dropNode) => {
  if (dropNode.level === 1) {
    await updateOrderNum(dropNode.parent.data.filter(it => it.id !== -1));
  } else {
    await updateOrderNum(dropNode.parent.data.children);
  }
};

/** 分类树点击：按分类筛选 */
const handleQueryType = (node, nodeData) => {
  queryParams.value.pageNum = 1;
  if (nodeData.data.label === '全部') {
    queryParams.value.itemCategory = '';
  } else {
    queryParams.value.itemCategory = nodeData.data.id;
  }
  getList();
};

// ==================== 导出 ====================
const getLevelLabel = (value) => {
  if (value === null || value === undefined || value === '') return '';
  const dict = (product_level.value || []).find(d => String(d.value) === String(value));
  return dict ? dict.label : String(value);
};

const handleExport = async () => {
  exportLoading.value = true;
  try {
    const query = { ...queryParams.value, pageNum: 1, pageSize: 99999 };
    const res = await listItemPage(query);
    const rows = res.rows || [];
    if (rows.length === 0) {
      proxy?.$modal.msgWarning('没有可导出的数据');
      return;
    }
    const exportData = rows.map(row => ({
      '物料编码': row.itemCode || '',
      '物料名称': row.itemName || '',
      '供应商': row.supplierName || '',
      '分类': row.itemCategoryName || '',
      '品牌': row.itemBrandName || '',
      '等级': getLevelLabel(row.itemLevel),
      '型号': row.itemModel || '',
      '长(cm)': formatNumber(row.length),
      '宽(cm)': formatNumber(row.width),
      '高(cm)': formatNumber(row.height),
      '体积(m³)': Number(toNumber(row.volume) === null ? calcVolume(row) : row.volume).toFixed(3),
      '重量(kg)': formatNumber(row.netWeight),
      '售价(元)': formatNumber(row.sellingPrice),
      '交货期(天)': row.deliveryDays === null || row.deliveryDays === undefined ? '' : row.deliveryDays,
      '安全库存水位': formatNumber(row.safetyStock)
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    ws['!cols'] = [
      { wch: 16 }, { wch: 22 }, { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 8 }, { wch: 16 },
      { wch: 10 }, { wch: 10 }, { wch: 10 }, { wch: 12 }, { wch: 10 }, { wch: 10 },
      { wch: 12 }, { wch: 14 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '物料列表');
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    saveAs(new Blob([wbout], { type: 'application/octet-stream' }), `物料列表_${new Date().getTime()}.xlsx`);
  } catch (e) {
    proxy?.$modal.msgError('导出失败：' + (e.message || e));
  } finally {
    exportLoading.value = false;
  }
};

// ==================== 文件数据导入 ====================
const importDialog = reactive({ visible: false, loading: false });
const importUploadRef = ref(null);
const importFile = ref(null);

const handleImportFileChange = (file) => {
  importFile.value = file.raw;
};
const handleImportFileRemove = () => {
  importFile.value = null;
};

/** 下载导入模板 */
const downloadImportTemplate = () => {
  const header = [
    '物料编号', '物料名称', '图片', '供应商', '分类', '品牌', '等级', '型号',
    '重量(kg)', '长(cm)', '宽(cm)', '高(cm)', '售价', '交期', '安全库存水位'
  ];
  const example = [
    ['ITEM001', '示例物料A', '', '福波斯', '输送线', '', '一般件', 'MODEL-A', '0.5', '30', '20', '15', '20', '45', '20'],
    ['ITEM001', '示例物料A', '', '福波斯', '输送线', '', '一般件', 'MODEL-A', '0.3', '20', '15', '10', '20', '45', '20']
  ];
  const ws = XLSX.utils.aoa_to_sheet([header, ...example]);
  ws['!cols'] = header.map(() => ({ wch: 14 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '导入模板');
  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  saveAs(new Blob([wbout], { type: 'application/octet-stream' }), `商品导入模板_${new Date().getTime()}.xlsx`);
};

/** 提交导入 */
const submitImport = async () => {
  if (!importFile.value) {
    proxy?.$modal.msgWarning('请先选择 Excel 文件');
    return;
  }
  importDialog.loading = true;
  try {
    const data = await importFile.value.arrayBuffer();
    const wb = XLSX.read(data, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

    if (!rows.length) {
      proxy?.$modal.msgWarning('Excel 文件为空');
      importDialog.loading = false;
      return;
    }

    // 名称→ID 映射
    const merchantNameToId = {};
    wmsStore.merchantList.forEach(m => { merchantNameToId[m.merchantName] = String(m.id); });
    const categoryNameToId = {};
    const flattenCategory = (list) => {
      (list || []).forEach(n => {
        if (n.categoryName) categoryNameToId[n.categoryName] = String(n.id);
        if (n.label && n.label !== '全部') categoryNameToId[n.label] = String(n.id);
        if (n.children) flattenCategory(n.children);
      });
    };
    flattenCategory(wmsStore.itemCategoryTreeList);
    const brandNameToId = {};
    wmsStore.itemBrandList.forEach(b => { brandNameToId[b.brandName] = String(b.id); });
    const levelLabelToValue = {};
    product_level.value?.forEach(d => { levelLabelToValue[d.label] = d.value; });

    // ========== 第一遍：先校验商品信息匹配问题 ==========
    const errors = [];
    const skipKeys = new Set();
    const getRowNames = (row) => {
      const itemName = String(row['物料名称'] || row['商品名称'] || row['商品名称*'] || '').trim();
      const itemCode = String(row['物料编号'] || row['商品编号'] || row['商品编号*'] || '').trim();
      const supplierName = String(row['供应商'] || '').trim();
      const categoryName = String(row['分类'] || row['商品分类'] || row['商品分类*'] || '').trim();
      const brandName = String(row['品牌'] || row['商品品牌'] || '').trim();
      const levelName = String(row['等级'] || row['商品级别'] || '').trim();
      return { itemName, itemCode, supplierName, categoryName, brandName, levelName };
    };
    rows.forEach((row, idx) => {
      const rowLine = idx + 2; // Excel 行号
      const { itemName, itemCode, supplierName, categoryName, brandName, levelName } = getRowNames(row);
      if (!itemName) { errors.push(`第 ${rowLine} 行：物料名称为空`); return; }
      if (!itemCode) { errors.push(`第 ${rowLine} 行：物料编号为空`); return; }

      const key = itemName + '||' + itemCode;
      if (supplierName && !merchantNameToId[supplierName]) {
        errors.push(`第 ${rowLine} 行：供应商"${supplierName}"未找到匹配`); skipKeys.add(key);
      }
      if (categoryName && !categoryNameToId[categoryName]) {
        errors.push(`第 ${rowLine} 行：商品分类"${categoryName}"未找到匹配`); skipKeys.add(key);
      }
      if (brandName && !brandNameToId[brandName]) {
        errors.push(`第 ${rowLine} 行：商品品牌"${brandName}"未找到匹配`); skipKeys.add(key);
      }
      if (levelName && !levelLabelToValue[levelName]) {
        errors.push(`第 ${rowLine} 行：商品级别"${levelName}"未找到匹配`); skipKeys.add(key);
      }
    });

    // ========== 第二遍：仅为通过校验的商品构建数据（按 商品名称+商品编号 分组）==========
    const itemMap = {};
    rows.forEach((row) => {
      const { itemName, itemCode, supplierName, categoryName, brandName, levelName } = getRowNames(row);
      if (!itemName || !itemCode) return;
      const key = itemName + '||' + itemCode;
      if (skipKeys.has(key)) return;

      if (!itemMap[key]) {
        itemMap[key] = {
          itemName,
          itemCode,
          itemImage: String(row['图片'] || '').trim() || null,
          itemModel: String(row['型号'] || '').trim() || null,
          supplierId: merchantNameToId[supplierName] || null,
          itemCategory: categoryNameToId[categoryName] || '',
          itemBrand: brandNameToId[brandName] || null,
          itemLevel: levelLabelToValue[levelName] || '',
          sellingPrice: toNumber(row['售价']),
          deliveryDays: toNumber(row['交期']) === null ? null : Math.trunc(toNumber(row['交期'])),
          safetyStock: toNumber(row['安全库存水位']),
          sku: []
        };
      }

      const length = toNumber(row['长(cm)']);
      const width = toNumber(row['宽(cm)']);
      const height = toNumber(row['高(cm)']);
      // 兼容旧模板的「净重(kg)」列
      const weightRaw = row['重量(kg)'] ?? row['净重(kg)'] ?? '';
      itemMap[key].sku.push({
        spec: buildSpec(length, width, height) || undefined,
        netWeight: toNumber(weightRaw),
        length,
        width,
        height,
        volume: calcSpecVolume(length, width, height)
      });
    });

    const items = Object.values(itemMap);

    if (errors.length) {
      const errHtml = errors.slice(0, 10).map(e => `<div>${e}</div>`).join('');
      const moreText = errors.length > 10 ? `<div>...等共 ${errors.length} 条</div>` : '';
      ElMessage({
        type: 'warning',
        message: `<div style="line-height:1.6"><b>发现 ${errors.length} 条匹配错误，已跳过相关商品：</b>${errHtml}${moreText}</div>`,
        dangerouslyUseHTMLString: true,
        duration: 6000,
        showClose: true
      });
    }

    if (!items.length) {
      proxy?.$modal.msgWarning('没有有效数据可导入（请检查供应商/商品分类/商品品牌/商品级别名称是否正确）');
      importDialog.loading = false;
      return;
    }

    let successCount = 0;
    let failCount = 0;
    for (const itemData of items) {
      try {
        await addItem(itemData);
        successCount++;
      } catch (e) {
        failCount++;
        console.warn(`[导入] 商品 "${itemData.itemName}" 导入失败:`, e);
      }
    }

    if (failCount === 0) {
      proxy?.$modal.msgSuccess(`导入成功！共导入 ${successCount} 个商品`);
    } else {
      proxy?.$modal.msgWarning(`导入完成：成功 ${successCount} 个，失败 ${failCount} 个`);
    }

    importDialog.visible = false;
    importFile.value = null;
    importUploadRef.value?.clearFiles();
    await getList();
  } catch (e) {
    console.error('[导入] 导入失败:', e);
    proxy?.$modal.msgError('导入失败：' + (e.message || e));
  } finally {
    importDialog.loading = false;
  }
};

onMounted(() => {
  nextTick(() => {
    getList();
    wmsStore.getMerchantList();
    wmsStore.getItemBrandList();
    wmsStore.getItemCategoryTreeList(); // 确保分类树数据加载
    if (route.query.openDrawer) {
      handleAdd();
    }
  });
});
</script>

<style>
.custom-tree-node {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 14px;
  padding-right: 8px;
}

.el-tree-node__content {
  display: flex;
  align-items: center;
  height: 35px;
  cursor: pointer;
}

.el-table__empty-text {
  width: 100%;
}

/* 物料名称 + 图片缩略图 */
.wms-item-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.wms-item-name-text {
  max-width: 200px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.wms-item-thumb {
  flex: 0 0 40px;
}

/* 无图片时的占位 */
.wms-item-thumb--empty {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: #f5f7fa;
  color: #c0c4cc;
  font-size: 18px;
  cursor: default;
}
</style>
