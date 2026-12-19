<template>
  <button
    v-show="buttonVisible"
    ref="scanButtonRef"
    class="global-scan-btn"
    type="button"
    @mousedown.prevent
    @click="startScan"
  >
    <span class="global-scan-icon">▣</span> 扫码
  </button>

  <el-dialog
    v-model="dialogVisible"
    title="扫码"
    width="min(680px, 94%)"
    align-center
    append-to-body
    destroy-on-close
    @closed="stopCamera"
  >
    <div class="global-scan-stage">
      <video ref="videoRef" class="global-scan-video" muted playsinline autoplay></video>
      <div class="global-scan-frame">
        <span class="c tl"></span><span class="c tr"></span>
        <span class="c bl"></span><span class="c br"></span>
        <span class="line"></span>
      </div>
      <div class="global-scan-tip">将二维码 / Code128 条码放入框内</div>
    </div>
    <template #footer>
      <el-button @click="dialogVisible = false">关闭</el-button>
    </template>
  </el-dialog>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'

const SCAN_FIELD_RE = /(单号|单据|订单号|货位|库位|条码)/i
const MATERIAL_CODE_RE = /(物料编码|物料编号|商品编码|SKU编码|sku编码)/i
const SCAN_FORMATS = ['qr_code', 'code_128']

const buttonVisible = ref(false)
const dialogVisible = ref(false)
const scanButtonRef = ref(null)
const videoRef = ref(null)
let activeInput = null
let detector = null
let stream = null
let scanTimer = null
let scanSession = 0
let hideTimer = null

function fieldText(input) {
  const formItem = input.closest('.el-form-item')
  const label = formItem ? formItem.querySelector('.el-form-item__label') : null
  return [
    input.getAttribute('placeholder'),
    input.getAttribute('aria-label'),
    input.getAttribute('name'),
    label ? label.textContent : ''
  ].filter(Boolean).join(' ')
}

function isCandidate(input) {
  if (!input || input.tagName !== 'INPUT') return false
  if (input.disabled || input.readOnly) return false
  const type = (input.getAttribute('type') || 'text').toLowerCase()
  if (!['text', 'search', 'tel', ''].includes(type)) return false
  if (input.closest('.pad-receive')) return false
  if (input.closest('[data-no-global-scan]')) return false
  if (input.closest('.el-form-item')?.querySelector('.scan-btn')) return false
  const text = fieldText(input)
  // 物料编码输入框取消扫码
  if (MATERIAL_CODE_RE.test(text)) return false
  return SCAN_FIELD_RE.test(text)
}

function updatePosition() {
  if (!activeInput || !scanButtonRef.value) return
  const rect = activeInput.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) {
    buttonVisible.value = false
    return
  }
  const btn = scanButtonRef.value
  const width = btn.offsetWidth || 64
  btn.style.left = `${Math.max(8, rect.right - width - 8)}px`
  btn.style.top = `${rect.top + (rect.height - 28) / 2}px`
  buttonVisible.value = true
}

function onFocusIn(event) {
  const input = event.target
  if (isCandidate(input)) {
    activeInput = input
    clearTimeout(hideTimer)
    nextTick(updatePosition)
  }
}

function onFocusOut(event) {
  if (event.target !== activeInput) return
  hideTimer = setTimeout(() => {
    const el = document.activeElement
    if (el !== activeInput && el !== scanButtonRef.value) {
      buttonVisible.value = false
    }
  }, 160)
}

function fillInput(input, value) {
  if (!input || !value) return
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
  input.dispatchEvent(new Event('change', { bubbles: true }))
  input.dispatchEvent(new Event('blur', { bubbles: true }))
}

function startScan() {
  if (!activeInput) return
  const input = activeInput
  if (window.NovaApp && typeof window.NovaApp.scan === 'function') {
    window.NovaApp.scan('field')
    return
  }
  if (typeof window.BarcodeDetector === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    ElMessage.warning('当前浏览器不支持摄像头扫码，请使用扫码枪或手动输入')
    return
  }
  dialogVisible.value = true
  nextTick(startCamera)
}

async function startCamera() {
  stopCamera()
  const session = ++scanSession
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
      audio: false
    })
    if (session !== scanSession) {
      stream.getTracks().forEach(track => track.stop())
      return
    }
    const video = videoRef.value
    if (!video) return
    video.srcObject = stream
    await video.play()
    const supported = typeof window.BarcodeDetector.getSupportedFormats === 'function'
      ? await window.BarcodeDetector.getSupportedFormats()
      : SCAN_FORMATS
    const formats = SCAN_FORMATS.filter(item => supported.includes(item))
    if (!formats.length) {
      ElMessage.warning('当前浏览器不支持二维码/Code128 识别')
      dialogVisible.value = false
      return
    }
    detector = new window.BarcodeDetector({ formats })
    detectFrame()
  } catch (e) {
    ElMessage.warning('无法打开摄像头，请检查摄像头权限')
    dialogVisible.value = false
  }
}

async function detectFrame() {
  const video = videoRef.value
  if (!dialogVisible.value || !video || video.readyState < 2) {
    scanTimer = setTimeout(detectFrame, 260)
    return
  }
  try {
    const codes = await detector.detect(video)
    if (codes && codes.length) {
      const value = String(codes[0].rawValue || '').trim()
      if (value && activeInput) {
        fillInput(activeInput, value)
        dialogVisible.value = false
        ElMessage.success('扫码成功')
        return
      }
    }
  } catch (e) {
    // ignore single frame errors
  }
  scanTimer = setTimeout(detectFrame, 220)
}

function stopCamera() {
  scanSession++
  clearTimeout(scanTimer)
  scanTimer = null
  detector = null
  if (stream) {
    stream.getTracks().forEach(track => track.stop())
    stream = null
  }
  if (videoRef.value) {
    videoRef.value.srcObject = null
  }
}

function onNativeScanResult(value, type) {
  window.dispatchEvent(new CustomEvent('nova-scan-result', { detail: { value, type } }))
  if (activeInput && document.contains(activeInput)) {
    fillInput(activeInput, String(value || '').trim())
  }
}

onMounted(() => {
  document.addEventListener('focusin', onFocusIn, true)
  document.addEventListener('focusout', onFocusOut, true)
  window.addEventListener('scroll', updatePosition, true)
  window.addEventListener('resize', updatePosition)
  window.__novaScanResult = onNativeScanResult
})

onBeforeUnmount(() => {
  document.removeEventListener('focusin', onFocusIn, true)
  document.removeEventListener('focusout', onFocusOut, true)
  window.removeEventListener('scroll', updatePosition, true)
  window.removeEventListener('resize', updatePosition)
  stopCamera()
  if (window.__novaScanResult === onNativeScanResult) {
    delete window.__novaScanResult
  }
})
</script>

<style scoped>
.global-scan-btn {
  position: fixed;
  z-index: 3000;
  height: 28px;
  width: 64px;
  padding: 0;
  border: 1px solid var(--el-color-primary);
  border-radius: 4px;
  background: #fff;
  color: var(--el-color-primary);
  font-size: 12px;
  cursor: pointer;
  box-shadow: 0 2px 6px rgb(0 0 0 / 12%);
}

.global-scan-icon {
  font-size: 12px;
}

.global-scan-stage {
  position: relative;
  width: 100%;
  height: min(56vh, 420px);
  background: #000;
  overflow: hidden;
  border-radius: 6px;
}

.global-scan-video {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.global-scan-frame {
  position: absolute;
  left: 50%;
  top: 50%;
  width: min(72%, 300px);
  height: min(72%, 300px);
  transform: translate(-50%, -50%);
  border: 1px solid rgb(255 255 255 / 35%);
  border-radius: 8px;
}

.global-scan-frame .c {
  position: absolute;
  width: 26px;
  height: 26px;
  border-color: #00d26a;
  border-style: solid;
}

.global-scan-frame .tl { left: -1px; top: -1px; border-width: 3px 0 0 3px; }
.global-scan-frame .tr { right: -1px; top: -1px; border-width: 3px 3px 0 0; }
.global-scan-frame .bl { left: -1px; bottom: -1px; border-width: 0 0 3px 3px; }
.global-scan-frame .br { right: -1px; bottom: -1px; border-width: 0 3px 3px 0; }

.global-scan-frame .line {
  position: absolute;
  left: 10px;
  right: 10px;
  top: 0;
  height: 2px;
  background: #00d26a;
  animation: global-scan-line 2s linear infinite;
}

@keyframes global-scan-line {
  0% { top: 4%; }
  50% { top: 94%; }
  100% { top: 4%; }
}

.global-scan-tip {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 16px;
  text-align: center;
  color: #fff;
  font-size: 13px;
  text-shadow: 0 1px 3px rgb(0 0 0 / 60%);
}
</style>
