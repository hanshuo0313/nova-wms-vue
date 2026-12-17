import request from '@/utils/request'

// 下载初始库存导入模版（Excel）
export function downloadInventoryImportTemplate() {
  return request({
    url: '/wms/inventory/import/template',
    method: 'get',
    responseType: 'blob'
  })
}

// 上传初始库存模版并预览校验（multipart，字段名 file）
export function previewInventoryImport(file) {
  const formData = new FormData()
  formData.append('file', file)
  return request({
    url: '/wms/inventory/import/preview',
    method: 'post',
    data: formData,
    headers: {
      'Content-Type': 'multipart/form-data',
      repeatSubmit: false
    },
    timeout: 60000
  })
}

// 确认导入初始库存（body 为预览数组）
export function confirmInventoryImport(data) {
  return request({
    url: '/wms/inventory/import/confirm',
    method: 'post',
    data: data,
    timeout: 120000
  })
}
