export function yuan(value: number): string {
  return value.toLocaleString('zh-CN')
}

export function clip(text: string, max = 18): string {
  const chars = Array.from(text.trim())
  if (chars.length <= max) return chars.join('')
  return `${chars.slice(0, max).join('')}…`
}
