import request from '@/utils/request'

// 查询库存盘点单据列表
export function listCheckOrder(query) {
  return request({
    url: '/wms/checkOrder/list',
    method: 'get',
    params: query
  })
}

// 查询库存盘点单据详细
export function getCheckOrder(id) {
  return request({
    url: '/wms/checkOrder/' + id,
    method: 'get'
  })
}

// 新增库存盘点单据
export function addCheckOrder(data) {
  return request({
    url: '/wms/checkOrder',
    method: 'post',
    data: data
  })
}

// 修改库存盘点单据
export function updateCheckOrder(data) {
  return request({
    url: '/wms/checkOrder',
    method: 'put',
    data: data
  })
}

// 删除库存盘点单据
export function delCheckOrder(id) {
  return request({
    url: '/wms/checkOrder/' + id,
    method: 'delete'
  })
}

// 按盘点方式生成盘点明细（全盘/动盘/指定）
export function generateCheckOrder(data) {
  return request({
    url: '/wms/checkOrder/generate',
    method: 'post',
    data: data
  })
}

// 盘库结束
export function check(data) {
  return request({
    url: '/wms/checkOrder/check',
    method: 'post',
    data: data
  })
}
