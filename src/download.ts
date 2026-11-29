import type { ExtractFile } from './types'

function cell(value: string): string {
  if (/[",\n\r]/.test(value)) return `"${value.replace(/"/g, '""')}"`
  return value
}

export function downloadExtract(file: ExtractFile): void {
  const lines: string[][] = []
  lines.push(['来源助手', file.assistantName])
  lines.push(['来源会话', file.sessionTitle])
  lines.push(['来源提问', file.question])
  lines.push(['提问人', file.summary.find((item) => item.label === '取数人')?.value ?? ''])
  lines.push(['轨道', file.track === 'exploratory' ? '探索·非正式，不能写入正式报告' : '正式'])
  if (file.definitionName) lines.push(['口径及版本', file.definitionName])
  if (file.warning) lines.push(['警告', file.warning])
  for (const item of file.summary) lines.push([item.label, item.value])
  lines.push(['说明', file.note])
  lines.push([])
  lines.push(file.columns)
  for (const row of file.rows) lines.push(row)
  const csv = lines.map((row) => row.map((item) => cell(item ?? '')).join(',')).join('\r\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name.endsWith('.csv') ? file.name : `${file.name}.csv`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
