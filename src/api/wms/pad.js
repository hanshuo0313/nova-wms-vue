import request from '@/utils/request'

// PAD 登录（验证码已关闭）
export function padLogin(data) {
  return request({
    url: '/login',
    headers: {
      isToken: false
    },
    method: 'post',
    data: data
  })
}

// PAD 待收货任务（绑定采购单）
export function listPadReceiveTasks() {
  return request({
    url: '/wms/pad/receive/tasks',
    method: 'get'
  })
}

// PAD 收货明细（扫描物流单号后显示采购明细，人工核对到货数量）
export function getPadReceiveDetail(purchaseOrderNo) {
  return request({
    url: '/wms/pad/receive/detail',
    method: 'get',
    params: { purchaseOrderNo }
  })
}

// PAD 确认收货（采购单号 + 物流单号 + 到货数量明细）
export function confirmPadReceive(data) {
  return request({
    url: '/wms/pad/receive/confirm',
    method: 'post',
    data: data
  })
}

// PAD 拒绝收货（入库单作废、收货任务拒收）
export function rejectPadReceive(data) {
  return request({
    url: '/wms/pad/receive/reject',
    method: 'post',
    data: data
  })
}

// PAD 待质检入库单（receiveStatus=1）
export function listPadQcOrders() {
  return request({
    url: '/wms/pad/qc/orders',
    method: 'get'
  })
}

// PAD 提交质检（必须提交该入库单全部明细）
export function submitPadQc(data) {
  return request({
    url: '/wms/pad/qc/submit',
    method: 'post',
    data: data
  })
}

// 待入库单列表
export function listPadReceiptOrders(query) {
  return request({
    url: '/wms/pad/receipt/orders',
    method: 'get',
    params: query
  })
}

// 待出库单列表
export function listPadShipmentOrders(query) {
  return request({
    url: '/wms/pad/shipment/orders',
    method: 'get',
    params: query
  })
}

// 待盘点单列表
export function listPadCheckOrders(query) {
  return request({
    url: '/wms/pad/check/orders',
    method: 'get',
    params: query
  })
}

// 待移库单列表
export function listPadMovementOrders(query) {
  return request({
    url: '/wms/pad/movement/orders',
    method: 'get',
    params: query
  })
}

// 扫码查询库存（货位编码 / 物料编码 / 条码）
export function scanInventory(query) {
  return request({
    url: '/wms/pad/inventory/scan',
    method: 'get',
    params: query
  })
}

// 入库执行
export function padWarehousing(data) {
  return request({
    url: '/wms/receiptOrder/warehousing',
    method: 'post',
    data: data
  })
}

// 出库执行
export function padShipment(data) {
  return request({
    url: '/wms/shipmentOrder/shipment',
    method: 'put',
    data: data
  })
}

// 紧急出库
export function padUrgentShipment(data) {
  return request({
    url: '/wms/pad/urgentShipment',
    method: 'post',
    data: data
  })
}

// 移库执行（后端实际路径为 /wms/movementOrder/move）
export function padMovement(data) {
  return request({
    url: '/wms/movementOrder/move',
    method: 'post',
    data: data
  })
}

// PAD 出库拣选缺货：该明细按计划数量标记完成（不扣库存）
export function padShipmentShortage(data) {
  return request({
    url: '/wms/pad/shipment/shortage',
    method: 'post',
    data: data
  })
}

// PAD 移库拣选（源仓出库）
export function padMovementPick(data) {
  return request({
    url: '/wms/pad/movement/pick',
    method: 'post',
    data: data
  })
}

// PAD 移库上架（目标仓入库）
export function padMovementPutaway(data) {
  return request({
    url: '/wms/pad/movement/putaway',
    method: 'post',
    data: data
  })
}

// PAD 移库拣选缺货
export function padMovementShortage(data) {
  return request({
    url: '/wms/pad/movement/shortage',
    method: 'post',
    data: data
  })
}

// 盘点执行
export function padCheck(data) {
  return request({
    url: '/wms/checkOrder/check',
    method: 'post',
    data: data
  })
}

// PAD 端逐项盘点确认
export function padConfirm(data) {
  return request({
    url: '/wms/checkOrder/padConfirm',
    method: 'post',
    data: data
  })
}
