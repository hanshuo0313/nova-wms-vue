import { useWmsStore } from '@/store/modules/wms'

/**
 * 获取仓库名称
 * 仓库列表来自 useWmsStore()，后端已按当前用户的仓库数据权限过滤。
 * @param {number|string|null|undefined} warehouseId 仓库ID（主单或明细上的 warehouseId）
 * @returns {string} 仓库名称，未匹配到时返回 '-'
 */
export function getWarehouseName(warehouseId) {
  if (warehouseId === null || warehouseId === undefined || warehouseId === '') {
    return '-'
  }
  const warehouse = useWmsStore().warehouseMap.get(String(warehouseId))
  return warehouse?.warehouseName || '-'
}
