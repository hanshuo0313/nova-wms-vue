/**
 * 商品规格统一展示与计算工具。
 * 规格存储为「长*宽*高」，长度单位 cm；体积单位 m³；重量单位 kg。
 */

const hasValue = (value) => value !== null && value !== undefined && value !== '';

const toNumberOrNull = (value) => {
  if (!hasValue(value)) return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

/** 数字展示：最多保留 6 位小数，去掉末尾无效 0 */
export function formatSpecNumber(value) {
  const num = toNumberOrNull(value);
  if (num === null) return hasValue(value) ? String(value).trim() : '';
  return String(Number(num.toFixed(6)));
}

/** 计算体积（m³）= 长 × 宽 × 高 / 1,000,000（长宽高单位 cm） */
export function calcSpecVolume(length, width, height) {
  const l = toNumberOrNull(length);
  const w = toNumberOrNull(width);
  const h = toNumberOrNull(height);
  if (l === null || w === null || h === null) return null;
  return Number((l * w * h / 1000000).toFixed(6));
}

/** 解析「长*宽*高」字符串（兼容 x / X / ×），返回数值 */
export function parseSpec(spec) {
  const result = { length: null, width: null, height: null };
  if (!hasValue(spec)) return result;
  const parts = String(spec).trim().split(/[*xX×＊]/);
  const keys = ['length', 'width', 'height'];
  keys.forEach((key, index) => {
    result[key] = toNumberOrNull(parts[index]);
  });
  return result;
}

/** 由长宽高生成「长*宽*高」字符串（cm），任一维度缺失返回 '' */
export function buildSpec(length, width, height) {
  const l = toNumberOrNull(length);
  const w = toNumberOrNull(width);
  const h = toNumberOrNull(height);
  if (l === null || w === null || h === null) return '';
  return `${formatSpecNumber(l)}*${formatSpecNumber(w)}*${formatSpecNumber(h)}`;
}

function resolveDimensions(sku) {
  const parsed = parseSpec(sku.spec);
  return {
    length: toNumberOrNull(sku.length) ?? parsed.length,
    width: toNumberOrNull(sku.width) ?? parsed.width,
    height: toNumberOrNull(sku.height) ?? parsed.height
  };
}

const fixed = (value, digits) => (value === null ? '-' : Number(value).toFixed(digits));

/**
 * 统一规格展示：L×W×H: 40×30×25 cm｜Vol:0.030 m³｜Act Wt:5.00 kg
 * 缺失值显示 -，整体为空返回 -
 */
export function formatSpec(sku) {
  if (!sku) return '-';
  const { length, width, height } = resolveDimensions(sku);
  let volume = toNumberOrNull(sku.volume);
  if (volume === null) volume = calcSpecVolume(length, width, height);
  const netWeight = toNumberOrNull(sku.netWeight);
  if ([length, width, height, volume, netWeight].every((value) => value === null)) return '-';
  const dims = length === null || width === null || height === null
    ? '-'
    : `${formatSpecNumber(length)}×${formatSpecNumber(width)}×${formatSpecNumber(height)}`;
  return `L×W×H: ${dims} cm｜Vol:${fixed(volume, 3)} m³｜Act Wt:${fixed(netWeight, 2)} kg`;
}
