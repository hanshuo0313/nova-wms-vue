<template>
  <div>
    <div class="receipt-order-edit-wrapper app-container" style="margin-bottom: 60px" v-loading="loading">
      <el-card header="入库单基本信息">
        <el-form label-width="108px" :model="form" ref="receiptForm" :rules="rules">
          <el-row :gutter="24">
            <el-col :span="11">
              <el-form-item label="入库单号" prop="orderNo">
                <el-input class="w200" v-model="form.orderNo" placeholder="入库单号" :disabled="form.id"></el-input>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="仓库" prop="warehouseId">
                <el-select v-model="form.warehouseId" placeholder="请选择仓库" filterable>
                  <el-option v-for="item in useWmsStore().warehouseList" :key="item.id" :label="item.warehouseName" :value="item.id"/>
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="计划数量" prop="totalQuantity">
                <el-input-number style="width:100%" v-model="form.totalQuantity" :controls="false" :precision="0" :disabled="true"></el-input-number>
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="24">
            <el-col :span="11">
              <el-form-item label="入库类型" prop="receiptType">
                <el-radio-group v-model="form.receiptType" @change="handleReceiptTypeChange">
                  <el-radio-button
                    v-for="item in receiptTypeOptions"
                    :key="item.value"
                    :label="item.value"
                    >{{ item.label }}</el-radio-button
                  >
                </el-radio-group>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="供应商" prop="merchantId">
                <el-select v-model="form.merchantId" placeholder="请选择供应商" clearable filterable>
                  <el-option v-for="item in useWmsStore().merchantList" :key="item.id" :label="item.merchantName" :value="item.id"/>
                </el-select>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="业务单号" prop="bizOrderNo">
                <el-input v-model="form.bizOrderNo" placeholder="请输入业务单号"></el-input>
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="24" v-if="isReturnMaterial">
            <el-col :span="11">
              <el-form-item label="关联领料出库单" prop="sourceOrderId">
                <el-select
                  v-model="form.sourceOrderId"
                  placeholder="请选择领料出库单"
                  clearable
                  filterable
                  style="width: 100%"
                  :loading="shipmentOrderLoading"
                  @change="handleSourceOrderChange"
                >
                  <el-option
                    v-for="item in shipmentOrderOptions"
                    :key="item.id"
                    :label="formatShipmentOrderLabel(item)"
                    :value="item.id"
                  />
                </el-select>
              </el-form-item>
            </el-col>
          </el-row>
          <el-row :gutter="24">
            <el-col :span="11">
              <el-form-item label="备注" prop="remark">
                <el-input
                  v-model="form.remark"
                  placeholder="备注...100个字符以内"
                  rows="4"
                  maxlength="100"
                  type="textarea"
                  show-word-limit="show-word-limit"
                ></el-input>
              </el-form-item>
            </el-col>
            <el-col :span="6">
              <el-form-item label="总金额" prop="totalAmount">
                <el-input style="width:100%" :model-value="formatAmount(form.totalAmount)" readonly placeholder="自动计算" />
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
      </el-card>
      <el-card header="商品明细" class="mt10">
        <div class="receipt-order-content">
          <div class="flex-space-between mb8">
<!--            <div>
              <span>审批 | 一物一码：</span>
              <el-switch

                class="mr10 ml10"
                inline-prompt
                size="large"
                v-model="mode"
                :active-value="true"
                :inactive-value="false"
                active-text="开启"
                inactive-text="关闭"
              />
            </div>-->
            <el-popover
              placement="left"
              title="提示"
              :width="200"
              trigger="hover"
              :disabled="form.warehouseId"
              content="请先选择仓库！"
            >
              <template #reference>
                <el-button type="primary" plain="plain" size="default" @click="showAddItem" icon="Plus" :disabled="!form.warehouseId">添加商品</el-button>
              </template>
            </el-popover>
          </div>
          <el-table :data="form.details" border empty-text="暂无商品明细">
            <el-table-column label="商品名称" min-width="120" show-overflow-tooltip>
              <template #default="{ row }">
                {{ row.item.itemName }}
              </template>
            </el-table-column>
            <el-table-column label="商品编号" align="center" min-width="110" show-overflow-tooltip>
              <template #default="{ row }">
                {{ row.item.itemCode }}
              </template>
            </el-table-column>
            <el-table-column label="规格信息">
              <template #default="{ row }">
                <div>{{ row.itemSku.skuName }}</div>
                <div v-if="row.itemSku.skuCode">编码：{{row.itemSku.skuCode}}</div>
              </template>
            </el-table-column>
            <el-table-column label="数量" prop="quantity" width="180">
              <template #default="scope">
                <el-input-number
                  v-model="scope.row.quantity"
                  placeholder="数量"
                  :min="1"
                  :precision="0"
                  @change="handleChangeQuantity"
                ></el-input-number>
              </template>
            </el-table-column>
            <el-table-column label="金额" prop="amount" width="180">
              <template #default="scope">
                <el-input
                  :model-value="formatAmount(scope.row.amount)"
                  placeholder="自动计算"
                  readonly
                ></el-input>
              </template>
            </el-table-column>
            <el-table-column label="操作" align="right" fixed="right" min-width="96">
              <template #default="scope">
                <el-button icon="Delete" type="danger" plain size="small" @click="handleDeleteDetail(scope.row, scope.$index)" link>删除</el-button>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </el-card>
      <SkuSelect
        ref="skuSelectRef"
        :model-value="skuSelectShow"
        :selected-sku="selectedSku"
        @handleOkClick="handleOkClick"
        @handleCancelClick="skuSelectShow = false"
        :size="'80%'"
      />
    </div>
    <div class="footer-global">
      <div class="btn-box">
        <div>
          <el-button @click="updateToInvalid" type="danger" v-if="form.id">作废</el-button>
          <el-button @click="save" type="primary">保存</el-button>
          <el-button @click="cancel" class="mr10">取消</el-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup name="ReceiptOrderEdit">
import {computed, getCurrentInstance, onMounted, reactive, ref, toRef, toRefs} from "vue";
import {addReceiptOrder, getReceiptOrder, updateReceiptOrder} from "@/api/wms/receiptOrder";
import {getShipmentOrder, listShipmentOrder} from "@/api/wms/shipmentOrder";
import {ElMessage, ElMessageBox} from "element-plus";
import SkuSelect from "../../../components/SkuSelect.vue";
import {useRoute} from "vue-router";
import {useWmsStore} from '@/store/modules/wms'
import { delReceiptOrderDetail } from '@/api/wms/receiptOrderDetail'

const {proxy} = getCurrentInstance();
const { wms_receipt_type } = proxy.useDict("wms_receipt_type");
// PC 端只允许手工创建：领料返库(2)、其他入库(3)
const receiptTypeOptions = computed(() =>
  (wms_receipt_type.value || []).filter(item => ['2', '3'].includes(String(item.value)))
)
const selectedSku = ref([])
const mode = ref(false)
const loading = ref(false)
const skuSelectRef = ref(null)
const initFormData = {
  id: undefined,
  orderNo: undefined,
  receiptType: "2",
  sourceOrderId: undefined,
  sourceOrderNo: undefined,
  merchantId: undefined,
  bizOrderNo: undefined,
  totalAmount: undefined,
  orderStatus: 0,
  remark: undefined,
  warehouseId: undefined,
  totalQuantity: 0,
  details: [],
}
const data = reactive({
  form: {...initFormData},
  rules: {
    orderNo: [
      {required: true, message: "入库单号不能为空", trigger: "blur"}
    ],
    warehouseId: [
      {required: true, message: "请选择仓库", trigger: ['blur', 'change']}
    ]
  }
});
const { form, rules} = toRefs(data);

const cancel = async () => {
  await proxy?.$modal.confirm('确认取消编辑入库单吗？');
  close()
}
const close = () => {
  const obj = {path: "/receipt/order"};
  proxy?.$tab.closeOpenPage(obj);
}
const skuSelectShow = ref(false)

// 选择商品 start
const showAddItem = () => {
  skuSelectRef.value.getList()
  skuSelectShow.value = true
}
// 选择成功
const handleOkClick = (item) => {
  skuSelectShow.value = false
  selectedSku.value = [...item]
  item.forEach((it) => {
    if (!form.value.details.find(detail => detail.itemSku.id === it.id)) {
      form.value.details.push(
        {
          itemSku: it.itemSku,
          item: it.item,
          amount: undefined,
          quantity: it.quantity,
          warehouseId: form.value.warehouseId
        }
      )
    }
  })
  handleChangeQuantity()
}
// 选择商品 end

// 初始化receipt-order-form ref
const receiptForm = ref()

const save = async () => {
  await proxy?.$modal.confirm('确认保存入库单吗？');
  doSave()
}

const getParamsBeforeSave = (orderStatus) => {
  let details = []
  if (form.value.details?.length) {
    details = form.value.details.map(it => {
      return {
        id: it.id,
        skuId: it.itemSku?.id ?? it.skuId,
        amount: it.amount,
        quantity: it.quantity,
        warehouseId: form.value.warehouseId,
      }
    })
  }

  return {
    id: form.value.id,
    orderNo: form.value.orderNo,
    orderStatus,
    receiptType: form.value.receiptType != null ? Number(form.value.receiptType) : undefined,
    // 兼容历史字段（PAD 端类型展示仍会优先读取 optType）
    optType: form.value.receiptType != null ? Number(form.value.receiptType) : undefined,
    sourceOrderId: form.value.sourceOrderId || undefined,
    sourceOrderNo: form.value.sourceOrderNo || undefined,
    merchantId: form.value.merchantId,
    bizOrderNo: form.value.bizOrderNo,
    remark: form.value.remark,
    totalAmount: form.value.totalAmount,
    totalQuantity: form.value.totalQuantity,
    warehouseId: form.value.warehouseId,
    details: details
  }
}

const doSave = async (orderStatus = 0) => {
  //验证receiptForm表单
  receiptForm.value?.validate((valid) => {
    // 校验
    if (!valid) {
      return ElMessage.error('请填写必填项')
    }

    const params = getParamsBeforeSave(orderStatus)
    loading.value = true
    if (params.id) {
      updateReceiptOrder(params).then((res) => {
        if (res.code === 200) {
          ElMessage.success(res.msg)
          close()
        } else {
          ElMessage.error(res.msg)
        }
      }).finally(() => {
        loading.value = false
      })
    } else {
      addReceiptOrder(params).then((res) => {
        if (res.code === 200) {
          ElMessage.success(res.msg)
          close()
        } else {
          ElMessage.error(res.msg)
        }
      }).finally(() => {
        loading.value = false
      })
    }
  })
}

const updateToInvalid = async () => {
  await proxy?.$modal.confirm('确认作废入库单吗？');
  doSave(-1)
}

/** 生成单号：前缀 + yyyyMMddHHmmss（Int/Out/Mov/Inv，共17位） */
const generateOrderNo = (prefix) => {
  const now = new Date();
  const pad = (num) => String(num).padStart(2, '0');
  const timestamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return prefix + timestamp;
};

// 领料返库：关联的领料出库单（只查已出库的领料出库单）
const shipmentOrderOptions = ref([]);
const shipmentOrderLoading = ref(false);
const isReturnMaterial = computed(() => String(form.value.receiptType) === '2');

const formatShipmentOrderLabel = (item) => {
  const warehouseName = useWmsStore().warehouseMap.get(String(item.warehouseId))?.warehouseName;
  return warehouseName ? `${item.orderNo} / ${warehouseName}` : item.orderNo;
};

const loadShipmentOrderOptions = async () => {
  shipmentOrderLoading.value = true;
  try {
    const res = await listShipmentOrder({
      pageNum: 1,
      pageSize: 200,
      orderStatus: 1,
      shipmentType: 1
    });
    shipmentOrderOptions.value = res.rows || [];
    // 编辑历史单据时，关联单可能不在前 200 条内，补充展示当前关联单
    if (form.value.sourceOrderId && !shipmentOrderOptions.value.some(it => it.id === form.value.sourceOrderId)) {
      shipmentOrderOptions.value.unshift({
        id: form.value.sourceOrderId,
        orderNo: form.value.sourceOrderNo || '-',
        warehouseId: form.value.warehouseId
      });
    }
    const currentSource = shipmentOrderOptions.value.find(it => it.id === form.value.sourceOrderId)
    if (currentSource && !form.value.sourceOrderNo) {
      form.value.sourceOrderNo = currentSource.orderNo
    }
  } catch (e) {
    shipmentOrderOptions.value = []
  } finally {
    shipmentOrderLoading.value = false;
  }
};

const handleReceiptTypeChange = (val) => {
  if (String(val) === '2') {
    loadShipmentOrderOptions();
  } else {
    form.value.sourceOrderId = undefined;
    form.value.sourceOrderNo = undefined;
  }
};

/** 选择领料出库单：回填来源单，并带入出库单明细 */
const handleSourceOrderChange = async (id) => {
  const selected = shipmentOrderOptions.value.find(it => it.id === id);
  form.value.sourceOrderId = id || undefined;
  form.value.sourceOrderNo = selected?.orderNo;
  if (!id) {
    return;
  }
  try {
    loading.value = true;
    const res = await getShipmentOrder(id);
    const details = res.data?.details || [];
    if (details.length) {
      form.value.details = details.map(it => ({
        itemSku: it.itemSku,
        item: it.item,
        skuId: it.skuId,
        quantity: it.quantity,
        amount: it.amount,
        warehouseId: form.value.warehouseId
      }));
      selectedSku.value = form.value.details.map(it => ({ id: it.skuId }));
      handleChangeQuantity();
    }
  } catch (e) {
    // 明细带入失败不阻断选择来源单，sourceOrderId 已保存
  } finally {
    loading.value = false;
  }
};

const route = useRoute();
onMounted(async () => {
  const id = route.query && route.query.id;
  if (id) {
    try {
      await loadDetail(id)
    } catch (e) {
      // 详情加载失败由请求拦截器统一提示
    }
  } else {
    form.value.orderNo = generateOrderNo('Int')
  }
  if (isReturnMaterial.value) {
    loadShipmentOrderOptions()
  }
})

// 获取入库单详情
const loadDetail = (id) => {
  loading.value = true
  return getReceiptOrder(id).then((response) => {
    form.value = {...response.data}
    // 统一转为数字/字符串，与 el-select、el-radio-button 的 option value 类型一致
    if (form.value.receiptType != null) form.value.receiptType = String(form.value.receiptType)
    if (form.value.warehouseId != null) form.value.warehouseId = Number(form.value.warehouseId)
    if (form.value.merchantId != null) form.value.merchantId = Number(form.value.merchantId)
    if (response.data.details?.length) {
      selectedSku.value = response.data.details.map(it => {
        return {
          id: it.skuId
        }
      })
    }
    Promise.resolve();
  }).then(() => {
  }).finally(() => {
    loading.value = false
  })
}

/** 金额显示：保留两位小数的只读文本 */
const formatAmount = (value) => {
  if (value === null || value === undefined || value === '') return ''
  const num = Number(value)
  return Number.isFinite(num) ? num.toFixed(2) : ''
}

/** 按明细行自动计算：明细金额 = 数量 × 规格售价，总金额 = 各明细金额之和 */
const handleChangeQuantity = () => {
  let quantitySum = 0
  let amountSum = 0
  form.value.details.forEach(it => {
    const quantity = Number(it.quantity) || 0
    const priceValue = it.item?.sellingPrice ?? it.itemSku?.sellingPrice ?? it.itemSku?.costPrice ?? 0
    const price = Number(priceValue)
    const amount = Number((quantity * (Number.isFinite(price) ? price : 0)).toFixed(2))
    it.amount = amount
    quantitySum += quantity
    amountSum += amount
  })
  form.value.totalQuantity = quantitySum
  form.value.totalAmount = Number(amountSum.toFixed(2))
}

const handleDeleteDetail = (row, index) => {
  if (row.id) {
    proxy.$modal.confirm('确认删除本条商品明细吗？如确认会立即执行！').then(function () {
      loading.value = true
      return delReceiptOrderDetail(row.id);
    }).then(() => {
      form.value.details.splice(index, 1)
      proxy.$modal.msgSuccess("删除成功");
      handleChangeQuantity();
    }).finally(() => {
      loading.value = false
    });
  } else {
    form.value.details.splice(index, 1)
    handleChangeQuantity()
  }
  const indexOfSelected = selectedSku.value.findIndex(it => row.itemSku.id=== it.id)
  selectedSku.value.splice(indexOfSelected, 1)
}

</script>

<style lang="scss" scoped>
@import "@/assets/styles/variables.module";

.btn-box {
  width: calc(100% - #{$base-sidebar-width});
  display: flex;
  align-items: center;
  justify-content: flex-end;
  float: right;
}
</style>
