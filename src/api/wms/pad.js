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
