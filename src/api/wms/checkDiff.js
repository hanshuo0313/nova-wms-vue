import request from '@/utils/request'

// 查询盘点差异单列表
export function listCheckDiff(query) {
  return request({
    url: '/wms/checkDiff/list',
    method: 'get',
    params: query
  })
}

// 查询盘点差异单详细（含差异明细）
export function getCheckDiff(id) {
  return request({
    url: '/wms/checkDiff/' + id,
    method: 'get'
  })
}

// 确认盘点差异单（确认后才把差异写入库存）
export function confirmCheckDiff(id) {
  return request({
    url: '/wms/checkDiff/confirm/' + id,
    method: 'post'
  })
}

export function cancelCheckDiff(id) {
  return request({
    url: '/wms/checkDiff/cancel/' + id,
    method: 'post'
  })
}
