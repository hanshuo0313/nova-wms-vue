import request from '@/utils/request'

// 查询库位管理列表
export function listLocation(query) {
  return request({
    url: '/wms/location/list',
    method: 'get',
    params: query
  })
}

// 入库推荐货位（按容积匹配空闲库位）
export function recommendLocation(query) {
  return request({
    url: '/wms/location/recommend',
    method: 'get',
    params: query
  })
}

// 按体积拆分上架货位（容量不足时返回多个良品区货位）
export function splitLocation(query) {
  return request({
    url: '/wms/location/split',
    method: 'get',
    params: query
  })
}

// 校验货位是否存在且属于该仓库
export function validateLocation(query) {
  return request({
    url: '/wms/location/validate',
    method: 'get',
    params: query
  })
}

// 查询库位管理详细
export function getLocation(id) {
  return request({
    url: '/wms/location/' + id,
    method: 'get'
  })
}

// 新增库位管理
export function addLocation(data) {
  return request({
    url: '/wms/location',
    method: 'post',
    data: data
  })
}

// 修改库位管理
export function updateLocation(data) {
  return request({
    url: '/wms/location',
    method: 'put',
    data: data
  })
}

// 删除库位管理
export function delLocation(id) {
  return request({
    url: '/wms/location/' + id,
    method: 'delete'
  })
}
