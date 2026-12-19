import request from '@/utils/request'

/** 查询某 SKU 的物料仓库分配 */
export function listItemWarehouse(skuId) {
  return request({
    url: '/wms/itemWarehouse/list',
    method: 'get',
    params: { skuId }
  })
}

/** 保存某 SKU 的物料仓库分配（含安全库存水位） */
export function saveItemWarehouse(data) {
  return request({
    url: '/wms/itemWarehouse/save',
    method: 'post',
    data
  })
}
