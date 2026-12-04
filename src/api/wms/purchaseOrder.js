import request from '@/utils/request'

// 查询采购单列表
export function listPurchaseOrder(query) {
  return request({
    url: '/wms/purchaseOrder/list',
    method: 'get',
    params: query
  })
}

// 查询采购单详细
export function getPurchaseOrder(id) {
  return request({
    url: '/wms/purchaseOrder/' + id,
    method: 'get'
  })
}

// 生成采购单号
export function generatePurchaseOrderNo() {
  return request({
    url: '/wms/purchaseOrder/generateNo',
    method: 'get'
  })
}

// 新增采购单（安全库存预警一键生成采购单）
export function addPurchaseOrder(data) {
  return request({
    url: '/wms/purchaseOrder',
    method: 'post',
    data: data
  })
}

// 修改采购单
export function updatePurchaseOrder(data) {
  return request({
    url: '/wms/purchaseOrder',
    method: 'put',
    data: data
  })
}

// 确认采购单（生成采购入库单）
export function confirmPurchaseOrder(id) {
  return request({
    url: '/wms/purchaseOrder/confirm/' + id,
    method: 'post'
  })
}

// 关闭采购单
export function closePurchaseOrder(id) {
  return request({
    url: '/wms/purchaseOrder/close/' + id,
    method: 'post'
  })
}

// 删除采购单
export function delPurchaseOrder(id) {
  return request({
    url: '/wms/purchaseOrder/' + id,
    method: 'delete'
  })
}

// 导出采购单明细（Excel）
export function exportPurchaseOrder(query) {
  return request({
    url: '/wms/purchaseOrder/export',
    method: 'post',
    params: query
  })
}
