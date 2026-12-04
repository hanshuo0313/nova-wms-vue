/**
 * 获取本机 IP，并缓存后随请求头 X-Client-IP 发送，
 * 供后端操作日志（操作地址）与登录日志（登录 IP）记录。
 */
let cachedIp = ''
let resolving = null

function isValidIp(ip) {
  if (!ip || typeof ip !== 'string') return false
  if (ip.length > 45) return false
  return /^[0-9a-fA-F:.]+$/.test(ip)
}

/** 通过 WebRTC 获取本机内网 IP（部分浏览器会返回 mDNS 名称，此时忽略） */
function getIpByWebRtc(timeout = 1200) {
  return new Promise(resolve => {
    const RTC = window.RTCPeerConnection || window.mozRTCPeerConnection || window.webkitRTCPeerConnection
    if (!RTC) return resolve('')
    let pc = null
    let done = false
    const finish = ip => {
      if (done) return
      done = true
      try { pc && pc.close() } catch (e) { /* ignore */ }
      resolve(ip || '')
    }
    const timer = setTimeout(() => finish(''), timeout)
    try {
      pc = new RTC({ iceServers: [] })
      pc.createDataChannel('wms-ip')
      pc.onicecandidate = e => {
        if (!e || !e.candidate || !e.candidate.candidate) return
        const m = /([0-9]{1,3}(\.[0-9]{1,3}){3})/.exec(e.candidate.candidate)
        if (m && m[1] && m[1] !== '0.0.0.0' && !m[1].startsWith('127.')) {
          clearTimeout(timer)
          finish(m[1])
        }
      }
      pc.createOffer().then(offer => pc.setLocalDescription(offer)).catch(() => finish(''))
    } catch (e) {
      clearTimeout(timer)
      finish('')
    }
  })
}

/** 兜底：由后端返回其观察到的客户端 IP */
async function getIpFromServer() {
  try {
    const base = import.meta.env.VITE_APP_BASE_API || ''
    const res = await fetch(base + '/client/ip', { headers: { 'Cache-Control': 'no-cache' } })
    const json = await res.json()
    const ip = (json && (json.data || json.msg)) || ''
    return isValidIp(ip) ? ip : ''
  } catch (e) {
    return ''
  }
}

export async function resolveClientIp() {
  if (cachedIp) return cachedIp
  if (resolving) return resolving
  resolving = (async () => {
    let ip = await getIpByWebRtc()
    if (!ip) ip = await getIpFromServer()
    if (isValidIp(ip)) cachedIp = ip
    return cachedIp
  })()
  try {
    return await resolving
  } finally {
    resolving = null
  }
}

export function getCachedClientIp() {
  return cachedIp
}
