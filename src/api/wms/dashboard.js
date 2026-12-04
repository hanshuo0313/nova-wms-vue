import request from '@/utils/request'

// 首页看板：近 N 天领料出库物料 TopN（按出库数量 / 出库频次）
export function getOutboundTop(query) {
  return request({
    url: '/wms/dashboard/outboundTop',
    method: 'get',
    params: query
  })
}
