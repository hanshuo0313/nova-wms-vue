import request from '@/utils/request'

// 查询入库单列表
export function listReceiptOrder(query) {
  return request({
    url: '/wms/receiptOrder/list',
    method: 'get',
    params: query
  })
}

// 查询入库单详细
export function getReceiptOrder(id) {
  return request({
    url: '/wms/receiptOrder/' + id,
    method: 'get'
  })
}

// 新增入库单
export function addReceiptOrder(data) {
  return request({
    url: '/wms/receiptOrder',
    method: 'post',
    data: data
  })
}

// 修改入库单
export function updateReceiptOrder(data) {
  return request({
    url: '/wms/receiptOrder',
    method: 'put',
    data: data
  })
}

// 删除入库单
export function delReceiptOrder(id) {
  return request({
    url: '/wms/receiptOrder/' + id,
    method: 'delete'
  })
}

// 登记物流单号（收货任务）
export function registerLogistics(data) {
  return request({
    url: '/wms/receiptOrder/receive/register',
    method: 'post',
    data: data
  })
}

// 收货完成（状态 -> 待质检）
export function completeReceive(id) {
  return request({
    url: '/wms/receiptOrder/receive/complete/' + id,
    method: 'post'
  })
}

// 质检提交（合格 -> 待上架，不合格 -> 不良品区）
export function submitQc(data) {
  return request({
    url: '/wms/receiptOrder/qc/submit',
    method: 'post',
    data: data
  })
}

// 执行入库
export function warehousing(data) {
  return request({
    url: '/wms/receiptOrder/warehousing',
    method: 'post',
    data: data
  })
}

// 生成入库单号
export function generateReceiptOrderNo() {
  return request({
    url: '/wms/receiptOrder/generate/no',
    method: 'get'
  })
}
