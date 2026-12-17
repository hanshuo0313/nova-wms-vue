import request from '@/utils/request'

// 查询退货单列表
export function listReturnOrder(query) {
  return request({
    url: '/wms/returnOrder/list',
    method: 'get',
    params: query
  })
}

// 查询退货单详细
export function getReturnOrder(id) {
  return request({
    url: '/wms/returnOrder/' + id,
    method: 'get'
  })
}

// 生成退货单号
export function generateReturnOrderNo() {
  return request({
    url: '/wms/returnOrder/generateNo',
    method: 'get'
  })
}

// 查询采购单可退明细
export function listAvailableReturnDetail(purchaseOrderId, returnType) {
  return request({
    url: '/wms/returnOrder/available/' + purchaseOrderId,
    method: 'get',
    params: returnType ? { returnType } : {}
  })
}

// 新增退货单
export function addReturnOrder(data) {
  return request({
    url: '/wms/returnOrder',
    method: 'post',
    data: data
  })
}

// 修改退货单
export function updateReturnOrder(data) {
  return request({
    url: '/wms/returnOrder',
    method: 'put',
    data: data
  })
}

// 完成退货（生成退货出库单）
export function completeReturnOrder(id) {
  return request({
    url: '/wms/returnOrder/complete/' + id,
    method: 'post'
  })
}

// 删除退货单
export function delReturnOrder(id) {
  return request({
    url: '/wms/returnOrder/' + id,
    method: 'delete'
  })
}
