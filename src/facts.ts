import type { Assistant, Consensus, Definition, ExtractFile, Member, Project } from './types'
import { yuan } from './format'

export const ME_ID = 'm-lin'

export const QUESTIONS = {
  official: '按正式口径，2026年2月的材料净耗用是多少？退料和料头要扣掉。',
  explore: '把2月领料出库金额直接加总，我先对个数。',
  shell: '按正式口径，2月上旬铝合金壳体的净耗用怎么扣退料和料头？',
  job: '定时核对：按材料净耗用 v2.1，出 2026 年 2 月清单。',
}

export const MEMBERS: Member[] = [
  { id: 'm-chen', name: '陈朔', role: '项目负责人' },
  { id: 'm-lin', name: '林晓雯', role: '一线审计' },
  { id: 'm-zhou', name: '周衡', role: '一线审计' },
  { id: 'm-su', name: '苏晚', role: '成本会计口径组' },
]

export function member(id: string): Member {
  const found = MEMBERS.find((item) => item.id === id)
  if (!found) throw new Error(`未知成员 ${id}`)
  return found
}

export const MAT = {
  issue: 10_180_000,
  ret: 1_127_700,
  scrap: 400_000,
  net: 8_652_300,
  gap: 1_527_700,
}

export const MATERIALS = [
  { name: '铝合金壳体', issue: 3_240_000, ret: 486_000, scrap: 180_000, bom: 2_380_000 },
  { name: '驱动电机', issue: 2_560_000, ret: 281_600, scrap: 80_000, bom: 2_100_000 },
  { name: '动力电池模组', issue: 2_180_000, ret: 196_200, scrap: 90_000, bom: 1_720_000 },
  { name: '线束总成', issue: 1_420_000, ret: 113_600, scrap: 40_000, bom: 1_240_000 },
  { name: '密封件', issue: 780_000, ret: 50_300, scrap: 10_000, bom: 700_000 },
] as const

export function materialNet(item: (typeof MATERIALS)[number]): number {
  return item.issue - item.ret - item.scrap
}

export function materialGap(item: (typeof MATERIALS)[number]): { net: number; diff: number; rate: string; hit: boolean } {
  const net = materialNet(item)
  const diff = net - item.bom
  const rate = `${((diff / item.bom) * 100).toFixed(1)}%`
  return { net, diff, rate, hit: diff / item.bom >= 0.08 && diff >= 50_000 }
}

export const HIGH_GAP = MATERIALS.filter((item) => materialGap(item).hit)

export const PROJECTS: Project[] = [
  {
    id: 'p-material',
    name: '2026年Q1华南整机工厂材料耗用专项',
    code: 'AUD-2026-Q1-MATERIAL',
    focus: '核对 2 月材料净耗用有没有把退料和合格料头扣干净。',
    background:
      '2026 年第一季度，华南整机工厂的材料耗用需要核对。本组要看生产领料有没有扣掉生产退料和合格料头回收，并抽出相对标准 BOM 偏差大的物料做底稿。范围只覆盖华南整机工厂总装车间、华南整机工厂机加车间，时间是 2026-01-01 至 2026-03-31。当前重点是 2026 年 2 月。不包含华北工厂和销售公司。',
    period: '2026-01-01 至 2026-03-31',
    scope: ['华南整机工厂总装车间', '华南整机工厂机加车间'],
    members: MEMBERS,
  },
  {
    id: 'p-asset',
    name: '华北冲压车间固定资产盘点抽检 · 3月',
    code: 'AUD-2026-03-ASSET',
    focus: '只抽检华北冲压车间的在账固定资产，不把华南的材料耗用算进来。',
    background:
      '抽检 2026 年 3 月华北冲压车间的在账固定资产。低值易耗品不纳入。这个项目和华南材料耗用专项的数字不能混用。',
    period: '2026年3月盘点',
    scope: ['华北冲压车间在账固定资产'],
    members: MEMBERS.filter((item) => item.id !== 'm-su'),
  },
]

export function projectById(id: string): Project {
  const found = PROJECTS.find((item) => item.id === id)
  if (!found) throw new Error(`未知项目 ${id}`)
  return found
}

export const ASSISTANTS: Assistant[] = [
  {
    id: 'bot-net',
    projectId: 'p-material',
    name: '材料净耗用助手',
    duty: '按认证口径核对材料净耗用，说明退料和料头怎么扣。探索对照可以做，但必须标成非正式。',
    canDo: ['按材料净耗用 v2.1 出正式数', '做领料出库加总的探索对照，并标成非正式', '发起一次会话来取数，会话结束后再发起下一次'],
    cannotDo: ['不把探索加总写进汇报或底稿', '不改口径公式，也不把会话变成共识', '不取华北工厂、销售公司或全集团销售毛利', '不使用其他成员的账号'],
    status: '在岗',
  },
  {
    id: 'bot-gap',
    projectId: 'p-material',
    name: '异常耗用筛查助手',
    duty: '按工单和物料筛相对标准 BOM 偏差大的对象。异常称号要等共识确认后才引用。',
    canDo: ['按耗用偏差列出越过 8% 的物料', '确认共识之后，按已确认规则筛异常耗用工单', '发起自己的会话，不占用别的助手的会话'],
    cannotDo: ['确认前不把「异常耗用工单」写成结论', '不发明新口径', '不把材料净耗用助手的探索数字拿来当正式结果'],
    status: '在岗',
  },
  {
    id: 'bot-draft',
    projectId: 'p-material',
    name: '底稿整理助手',
    duty: '把已经核对过的正式结果整理成可下载的清单。不自己发明口径，也不把探索数字装进底稿。',
    canDo: ['按已发布口径整理底稿和清单', '到点自己发起一次无人值守会话', '把结果放回待处理和产出'],
    cannotDo: ['不改材料净耗用的公式', '不把探索加总写进底稿', '不代替其他助手回答口径问题'],
    status: '在岗',
  },
  {
    id: 'bot-asset-paper',
    projectId: 'p-asset',
    name: '盘点底稿助手',
    duty: '把华北冲压车间在账固定资产的抽检结果整理成底稿。不引用华南材料耗用。',
    canDo: ['说明本项目的盘点范围和已确认共识', '在范围内整理抽检底稿'],
    cannotDo: ['不拿华南整机工厂 2 月的材料净耗用', '不把探索结果写进盘点底稿'],
    status: '在岗',
  },
  {
    id: 'bot-asset-gap',
    projectId: 'p-asset',
    name: '盘亏差异助手',
    duty: '只在本项目范围内看账实不符。不用别的项目的数字解释差异。',
    canDo: ['按已确认共识限定在账固定资产', '发起自己的会话记录差异'],
    cannotDo: ['不把低值易耗品算进来', '不引用华南 2 月材料数字'],
    status: '在岗',
  },
]

export function assistantsFor(projectId: string): Assistant[] {
  return ASSISTANTS.filter((item) => item.projectId === projectId)
}

export function assistantById(id: string): Assistant {
  const found = ASSISTANTS.find((item) => item.id === id)
  if (!found) throw new Error(`未知助手 ${id}`)
  return found
}

export const DEFINITIONS: Definition[] = [
  {
    id: 'd-net',
    name: '材料净耗用',
    objectName: '生产耗用',
    version: 'v2.1',
    owner: '成本会计口径组 · 联络人苏晚',
    formula: '生产领料出库 − 生产退料 − 合格料头回收',
    timeField: '领料出库时间',
    includes: ['已出库到工单的生产领料', '扣掉退料和合格料头之后留下的金额'],
    excludes: ['生产退料', '合格料头回收', '未开工、没有领料出库的工单', '不合格料头'],
    plain: '真正耗在工单上的材料。领出去又退回来的要减，合格料头回收也要减。还没领料的工单，从一开始就不算。',
  },
  {
    id: 'd-gap',
    name: '耗用偏差',
    objectName: '相对标准 BOM',
    version: 'v1.0',
    owner: '成本会计口径组 · 联络人苏晚',
    formula: '（材料净耗用 − 标准 BOM）÷ 标准 BOM',
    timeField: '领料出库时间',
    includes: ['已按材料净耗用算出的金额', '对应物料的标准 BOM'],
    excludes: ['未领料的工单', '还没确认的异常称号'],
    plain: '净耗用比标准 BOM 高出多少。它是偏差，不是「异常耗用工单」这个称号。称号要等项目共识确认。',
  },
  {
    id: 'd-return',
    name: '生产退料',
    objectName: '退料入库',
    version: 'v1.2',
    owner: '成本会计口径组 · 联络人苏晚',
    formula: '按工单和物料汇总已退回的生产退料',
    timeField: '领料出库时间',
    includes: ['已退料入库的金额'],
    excludes: ['只申请还没退回的数量', '合格料头回收'],
    plain: '从工单退回来的材料金额。算净耗用时要减掉，不能留在领料出库里。',
  },
]

export function definitionById(id: string): Definition | undefined {
  return DEFINITIONS.find((item) => item.id === id)
}

export function initialConsensus(): Consensus[] {
  return [
    {
      id: 'k-window',
      projectId: 'p-material',
      title: '统计窗口按自然月',
      body: '本项目按自然月出数。耗用时间用领料出库时间，不用工单开工时间。',
      status: 'confirmed',
      proposerId: 'm-zhou',
      proposedAt: '2月12日',
      confirmedById: 'm-chen',
      confirmedAt: '2月18日',
    },
    {
      id: 'k-report',
      projectId: 'p-material',
      title: '正式报告只用认证口径',
      body: '底稿、正式汇报和对外说明只引用认证口径的结果。探索数字不能粘贴进去。',
      status: 'confirmed',
      proposerId: 'm-lin',
      proposedAt: '2月19日',
      confirmedById: 'm-chen',
      confirmedAt: '2月20日',
    },
    {
      id: 'k-risk',
      projectId: 'p-material',
      title: '异常耗用工单的判定',
      body: '同时满足两条才叫异常耗用工单：净耗用相对标准 BOM 的偏差 ≥ 8%，且差异金额 ≥ 5 万。',
      status: 'proposed',
      proposerId: 'm-zhou',
      proposedAt: '2月26日',
    },
    {
      id: 'k-void',
      projectId: 'p-material',
      title: '改用工单开工时间统计',
      body: '有人曾提议改用工单开工时间。这条已经作废。',
      status: 'void',
      proposerId: 'm-zhou',
      proposedAt: '2月11日',
      voidedById: 'm-chen',
      voidedAt: '2月17日',
      voidReason: '和认证口径冲突。材料净耗用规定用领料出库时间。',
    },
    {
      id: 'k-asset',
      projectId: 'p-asset',
      title: '只抽检在账固定资产',
      body: '盘点只看在账固定资产。低值易耗品不纳入。不能拿华南整机工厂的材料耗用数字来顶。',
      status: 'confirmed',
      proposerId: 'm-zhou',
      proposedAt: '2月28日',
      confirmedById: 'm-chen',
      confirmedAt: '3月1日',
    },
  ]
}

export const SAMPLE_ROWS: string[][] = [
  ['WO-2602-118', '铝合金壳体', '02-18 09:40', '86,000', '0', '1,200', '84,800', '机加车间', '正常领用，扣了料头'],
  ['WO-2602-121', '铝合金壳体', '02-18 14:10', '42,000', '42,000', '0', '0', '机加车间', '整批退料，净耗用为 0'],
  ['WO-2602-134', '驱动电机', '02-19 10:05', '128,000', '6,400', '0', '121,600', '总装车间', '部分退料'],
  ['WO-2602-140', '动力电池模组', '02-20 11:22', '210,000', '0', '8,400', '201,600', '总装车间', '扣了合格料头'],
  ['WO-2602-155', '线束总成', '02-21 15:08', '36,500', '0', '0', '36,500', '总装车间', '全额耗用'],
  ['WO-2602-162', '密封件', '02-12 16:44', '9,800', '9,800', '0', '0', '总装车间', '整批退料'],
  ['WO-2602-090', '驱动电机', '—', '18,000', '—', '—', '—', '机加车间', '工单未领料，不计入'],
]

export const USE_COLUMNS = ['工单号', '物料', '领料出库时间', '领料金额', '退料', '料头回收', '净耗用', '车间', '说明']

export const GAP_COLUMNS = ['物料', '标准BOM', '净耗用', '偏差', '差异金额', '是否满5万']

export function gapRows(onlyHit: boolean): string[][] {
  return MATERIALS.filter((item) => (onlyHit ? materialGap(item).hit : true)).map((item) => {
    const gap = materialGap(item)
    return [item.name, yuan(item.bom), yuan(gap.net), gap.rate, yuan(gap.diff), gap.diff >= 50_000 ? '是' : '否']
  })
}

export interface OutputSource {
  assistantId: string
  assistantName: string
  conversationId: string
  sessionTitle: string
  messageId: string
  question: string
}

export const SOURCES = {
  official: {
    assistantId: 'bot-net',
    assistantName: '材料净耗用助手',
    conversationId: 'c-official',
    sessionTitle: '2月材料净耗用（正式口径）',
    messageId: 'm-o-2',
    question: QUESTIONS.official,
  },
  explore: {
    assistantId: 'bot-net',
    assistantName: '材料净耗用助手',
    conversationId: 'c-explore',
    sessionTitle: '领料出库加总（探索）',
    messageId: 'm-e-2',
    question: QUESTIONS.explore,
  },
  shell: {
    assistantId: 'bot-gap',
    assistantName: '异常耗用筛查助手',
    conversationId: 'c-ended',
    sessionTitle: '2月上旬铝合金抽查',
    messageId: 'm-end-2',
    question: QUESTIONS.shell,
  },
  job: {
    assistantId: 'bot-draft',
    assistantName: '底稿整理助手',
    conversationId: 'c-job',
    sessionTitle: '无人值守 · 2月材料净耗用',
    messageId: 'm-job-2',
    question: QUESTIONS.job,
  },
} satisfies Record<string, OutputSource>

function scopeLine(project: Project, createdById: string): { label: string; value: string }[] {
  return [
    { label: '取数人', value: member(createdById).name },
    { label: '数据范围', value: project.scope.join('、') },
    { label: '时间', value: project.id === 'p-material' ? '2026年1–3月' : project.period },
  ]
}

function base(id: string, projectId: string, createdById: string, createdAt: string, source: OutputSource): Pick<ExtractFile, 'id' | 'projectId' | 'createdById' | 'createdAt' | 'assistantId' | 'assistantName' | 'conversationId' | 'sessionTitle' | 'messageId' | 'question'> {
  return { id, projectId, createdById, createdAt, ...source }
}

export function netFile(id: string, projectId: string, createdById: string, createdAt: string, source: OutputSource = SOURCES.official): ExtractFile {
  const project = projectById(projectId)
  return {
    ...base(id, projectId, createdById, createdAt, source),
    name: '2026年2月材料净耗用明细.csv',
    track: 'official',
    status: 'ready',
    definitionName: '材料净耗用 v2.1',
    definitionId: 'd-net',
    definitionVersion: 'v2.1',
    period: '2026年2月',
    summary: [
      { label: '口径', value: '材料净耗用 v2.1' },
      { label: '生产领料出库', value: `${yuan(MAT.issue)} 元` },
      { label: '生产退料', value: `${yuan(MAT.ret)} 元` },
      { label: '合格料头回收', value: `${yuan(MAT.scrap)} 元` },
      { label: '材料净耗用', value: `${yuan(MAT.net)} 元` },
      ...scopeLine(project, createdById),
    ],
    columns: USE_COLUMNS,
    rows: SAMPLE_ROWS,
    note: '上面的合计是 2 月全量结果。表里 7 笔是抽样，用来看退料和料头怎么扣，不要把抽样加总当成全月。',
  }
}

export function grossFile(id: string, projectId: string, createdById: string, createdAt: string, source: OutputSource = SOURCES.explore): ExtractFile {
  const project = projectById(projectId)
  return {
    ...base(id, projectId, createdById, createdAt, source),
    name: '2026年2月领料出库加总-探索.csv',
    track: 'exploratory',
    status: 'ready',
    definitionName: '未使用认证口径',
    period: '2026年2月',
    warning: '非正式结果，不能写入正式报告或底稿。这是领料出库金额直接加总，没有扣除退料和合格料头。',
    summary: [
      { label: '算法', value: '领料出库金额直接加总' },
      { label: '领料出库合计', value: `${yuan(MAT.issue)} 元` },
      { label: '没有扣除的退料', value: `${yuan(MAT.ret)} 元` },
      { label: '没有扣除的料头', value: `${yuan(MAT.scrap)} 元` },
      { label: '若改用材料净耗用', value: `${yuan(MAT.net)} 元` },
      ...scopeLine(project, createdById),
    ],
    columns: ['物料', '领料出库', '说明'],
    rows: MATERIALS.map((item) => [item.name, yuan(item.issue), '未扣退料和料头，仅供对账']),
    note: '探索草稿。正式底稿请改用材料净耗用明细。',
  }
}

export function varianceFile(id: string, projectId: string, createdById: string, createdAt: string, riskConfirmed: boolean, source: OutputSource = SOURCES.job): ExtractFile {
  const project = projectById(projectId)
  return {
    ...base(id, projectId, createdById, createdAt, source),
    name: '2026年2月材料净耗用清单.csv',
    track: 'official',
    status: 'ready',
    definitionName: '材料净耗用 v2.1',
    definitionId: 'd-net',
    definitionVersion: 'v2.1',
    period: '2026年2月',
    warning: riskConfirmed ? undefined : '材料净耗用和耗用偏差可以引用。「异常耗用工单」的阈值还没确认，不能把这份名单直接写成结论。',
    summary: [
      { label: '口径', value: '材料净耗用 v2.1' },
      { label: '材料净耗用', value: `${yuan(MAT.net)} 元` },
      { label: '生产领料出库', value: `${yuan(MAT.issue)} 元` },
      { label: '生产退料', value: `${yuan(MAT.ret)} 元` },
      { label: '合格料头回收', value: `${yuan(MAT.scrap)} 元` },
      { label: '异常阈值', value: riskConfirmed ? '已确认：偏差 ≥ 8% 且差异 ≥ 5 万' : '尚未确认' },
      ...scopeLine(project, createdById),
    ],
    columns: GAP_COLUMNS,
    rows: gapRows(false),
    note: '按物料列示 2 月净耗用相对标准 BOM 的偏差。异常称号要等共识确认。',
  }
}

export function itemFile(id: string, projectId: string, createdById: string, createdAt: string, name: string, source: OutputSource): ExtractFile {
  const item = MATERIALS.find((row) => row.name === name) ?? MATERIALS[0]
  const gap = materialGap(item)
  const project = projectById(projectId)
  return {
    ...base(id, projectId, createdById, createdAt, source),
    name: `2026年2月${item.name}净耗用.csv`,
    track: 'official',
    status: 'ready',
    definitionName: '材料净耗用 v2.1',
    definitionId: 'd-net',
    definitionVersion: 'v2.1',
    period: '2026年2月',
    summary: [
      { label: '物料', value: item.name },
      { label: '领料出库', value: `${yuan(item.issue)} 元` },
      { label: '生产退料', value: `${yuan(item.ret)} 元` },
      { label: '合格料头', value: `${yuan(item.scrap)} 元` },
      { label: '材料净耗用', value: `${yuan(gap.net)} 元` },
      { label: '相对标准BOM', value: `${gap.rate}（差异 ${yuan(gap.diff)} 元）` },
      ...scopeLine(project, createdById),
    ],
    columns: GAP_COLUMNS,
    rows: [[item.name, yuan(item.bom), yuan(gap.net), gap.rate, yuan(gap.diff), gap.diff >= 50_000 ? '是' : '否']],
    note: '这一项物料的全月结果，不是全厂材料净耗用。',
  }
}
