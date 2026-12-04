import request from '@/utils/request'

// 查询库存列表
export function listInventory(query) {
  return request({
    url: '/wms/inventory/boardList/warehouse',
    method: 'get',
    params: query
  })
}

export function listInventoryNoPage(query) {
  return request({
    url: '/wms/inventory/listNoPage',
    method: 'get',
    params: query
  })
}

// 查询库存看板仓库维度列表
export function listInventoryBoard(query,type) {
  return request({
    url: '/wms/inventory/boardList/'+type,
    method: 'get',
    params: query
  })
}

// 分页查询库存（库存查询）
export function getInventoryPage(query) {
  return request({
    url: '/wms/inventory/page',
    method: 'get',
    params: query
  })
}

// PAD 库存查询：按仓库 + SKU 汇总（数量为各货位合计）
export function getInventorySummary(query) {
  return request({
    url: '/wms/pad/inventory/summary',
    method: 'get',
    params: query
  })
}

// PC 库存查询：按仓库 + SKU 汇总（总库存、可用库存）
export function listInventorySummary(query) {
  return request({
    url: '/wms/inventory/summary',
    method: 'get',
    params: query
  })
}

// 查询仓库 + SKU 的可用库存（库存 - 锁定）
export function getInventoryAvailable(query) {
  return request({
    url: '/wms/inventory/available',
    method: 'get',
    params: query
  })
}

// 分页查询低于安全库存的库存（安全库存预警）
export function getInventoryAlert(query) {
  return request({
    url: '/wms/inventory/alert',
    method: 'get',
    params: query
  })
}

// 查询库存详细
export function getInventory(id) {
  return request({
    url: '/wms/inventory/' + id,
    method: 'get'
  })
}

// 新增库存
export function addInventory(data) {
  return request({
    url: '/wms/inventory',
    method: 'post',
    data: data
  })
}

// 修改库存
export function updateInventory(data) {
  return request({
    url: '/wms/inventory',
    method: 'put',
    data: data
  })
}

// 删除库存
export function delInventory(id) {
  return request({
    url: '/wms/inventory/' + id,
    method: 'delete'
  })
}
