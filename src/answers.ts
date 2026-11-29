import type { AnswerCard, Consensus, LayerUse, Project, Track } from './types'
import { yuan } from './format'
import { GAP_COLUMNS, HIGH_GAP, MAT, MATERIALS, gapRows, materialGap, materialNet, member } from './facts'

export interface ReplyPlan {
  lead: string
  card: AnswerCard
  title: string
  phases: string[]
}

interface BuildInput {
  text: string
  track: Track
  project: Project
  consensus: Consensus[]
  exportFormat: 'Excel' | 'CSV'
  meName: string
}

type Intent = 'scope' | 'pii' | 'risk' | 'variance' | 'net' | 'gross' | 'item' | 'other'

function classify(text: string): Intent {
  if (/手机|身份证|银行卡/.test(text)) return 'pii'
  if (/全集团|销售毛利|毛利|华北|采购价格|销售公司/.test(text)) return 'scope'
  if (/异常耗用/.test(text)) return 'risk'
  if (/偏差/.test(text)) return 'variance'
  const named = MATERIALS.find((item) => text.includes(item.name))
  if (named && !/全厂|全月材料|直接加总|出库金额/.test(text)) return 'item'
  if (/净耗用|正式口径|料头/.test(text)) return 'net'
  if (/出库|加总|领料金额|合计/.test(text)) return 'gross'
  if (named) return 'item'
  return 'other'
}

function scopeNote(project: Project, meName: string): string {
  return `本次以${meName}的权限取数，并限制在本项目范围内：${project.scope.join('、')}。不会使用其他成员的账号。`
}

function preferenceDetail(exportFormat: 'Excel' | 'CSV'): string {
  return `金额写成千分位。你的导出偏好是 ${exportFormat}。偏好不改变数字。`
}

function projectDetail(project: Project, consensus: Consensus[], used: string | null): string {
  const mine = consensus.filter((item) => item.projectId === project.id)
  const confirmed = mine.filter((item) => item.status === 'confirmed')
  const proposed = mine.filter((item) => item.status === 'proposed')
  const confirmedNames = confirmed.map((item) => item.title).join('、') || '无'
  const pending = proposed.length ? `另有 ${proposed.length} 条还在提议中，没有拿来用。` : '没有悬而未决的提议被用进来。'
  if (!used) return `本项目已确认：${confirmedNames}。这一轮没有用项目知识改数字。${pending}`
  return `用了已确认的「${used}」。已确认还有：${confirmedNames}。${pending}`
}

function layers(partial: Record<LayerUse['id'], { used: boolean; detail: string }>): LayerUse[] {
  return (['certified', 'project', 'conversation', 'preference'] as const).map((id) => ({
    id,
    used: partial[id].used,
    detail: partial[id].detail,
  }))
}

function blocked(input: BuildInput, title: string, lead: string, explanation: string, bannerTitle: string, bannerBody: string): ReplyPlan {
  return {
    title,
    lead,
    phases: ['正在核对你的权限和项目范围', '范围不允许，这次不取数'],
    card: {
      track: input.track,
      kind: 'blocked',
      title,
      explanation,
      scopeNote: scopeNote(input.project, input.meName),
      exportable: false,
      banner: { tone: 'stop', title: bannerTitle, body: bannerBody },
      layers: layers({
        certified: { used: false, detail: '还没有选用口径。范围不允许，就不能先算一个数。' },
        project: { used: true, detail: projectDetail(input.project, input.consensus, '数据范围') },
        conversation: { used: true, detail: '用了你刚才的说明，用来判断要不要拒绝。' },
        preference: { used: false, detail: '还没到展示和导出。' },
      }),
    },
  }
}

function wrongProject(input: BuildInput): ReplyPlan {
  return {
    title: '本项目没有这份材料耗用',
    lead: '我不会把华南整机工厂的 2 月数字拿过来。',
    phases: ['正在核对项目范围', '这个项目里没有那份材料耗用'],
    card: {
      track: input.track,
      kind: 'guidance',
      title: '本项目没有这份材料耗用',
      explanation:
        '认证口径全公司通用，但数字必须在本项目的数据范围内重算。华北盘点专项只抽检冲压车间的在账固定资产。示例里还没有材料耗用汇总，也不能借用华南整机工厂 2 月的 8,652,300 元。',
      scopeNote: scopeNote(input.project, input.meName),
      exportable: false,
      layers: layers({
        certified: { used: false, detail: '口径名称可以提，但没有在错误的范围里出数。' },
        project: { used: true, detail: projectDetail(input.project, input.consensus, '数据范围') },
        conversation: { used: true, detail: '用了你的说明。' },
        preference: { used: false, detail: '没有数字需要按偏好展示。' },
      }),
    },
  }
}

function netAnswer(input: BuildInput, lead: string): ReplyPlan {
  const equation = `${yuan(MAT.issue)} − ${yuan(MAT.ret)} − ${yuan(MAT.scrap)} = ${yuan(MAT.net)}`
  return {
    title: '2月材料净耗用',
    lead,
    phases: ['正在分开核对四层依据', `正在按${input.meName}的权限、在项目范围内取数`, '正在用白话写出口径'],
    card: {
      track: 'official',
      kind: 'answer',
      title: '材料净耗用',
      figure: MAT.net,
      period: '2026年2月 · 自然月 · 领料出库时间',
      definitionId: 'd-net',
      exportKey: 'net',
      exportable: true,
      explanation: `材料净耗用 = 生产领料出库 − 生产退料 − 合格料头回收。2 月是 ${equation} 元。没领料的工单不在里面。时间用领料出库时间，不用工单开工时间。`,
      contrast: `如果只把领料出库金额加总，会得到 ${yuan(MAT.issue)} 元。那是探索算法，不能写进报告。两者相差 ${yuan(MAT.gap)} 元，是退料 ${yuan(MAT.ret)} 元加上合格料头 ${yuan(MAT.scrap)} 元。`,
      scopeNote: scopeNote(input.project, input.meName),
      layers: layers({
        certified: { used: true, detail: '使用「材料净耗用」v2.1。公式由成本会计口径组发布，项目不能改。' },
        project: { used: true, detail: projectDetail(input.project, input.consensus, '统计窗口按自然月') },
        conversation: { used: true, detail: '用了你问的月份，以及要不要把退料和料头扣掉。' },
        preference: { used: true, detail: preferenceDetail(input.exportFormat) },
      }),
    },
  }
}

function grossAnswer(input: BuildInput): ReplyPlan {
  return {
    title: '领料出库加总（探索）',
    lead: '这是探索结果。退料和料头还在里面，不能写入正式报告或底稿。',
    phases: ['这条走探索取数，不会引用认证口径', `正在按${input.meName}的权限做临时加总`, '正在标上非正式警告'],
    card: {
      track: 'exploratory',
      kind: 'answer',
      title: '领料出库加总',
      figure: MAT.issue,
      period: '2026年2月 · 临时加总',
      exportKey: 'gross',
      exportable: true,
      banner: {
        tone: 'bad',
        title: '非正式结果，不能写入正式报告',
        body: '不要贴进底稿、汇报或对外说明。正式数字请改用认证口径「材料净耗用」。这也不会变成项目共识。',
      },
      explanation: `这个数是把领料出库金额直接相加。生产退料 ${yuan(MAT.ret)} 元、合格料头回收 ${yuan(MAT.scrap)} 元都还在里面，合计多算了 ${yuan(MAT.gap)} 元。`,
      contrast: `正式口径「材料净耗用」是 ${yuan(MAT.net)} 元。探索轨道不会把这个正式数字当成本次结果。`,
      scopeNote: scopeNote(input.project, input.meName),
      layers: layers({
        certified: { used: false, detail: '没有使用认证口径。所以这不是正式数字。' },
        project: { used: false, detail: projectDetail(input.project, input.consensus, null) },
        conversation: { used: true, detail: '只按你这句话做了加总。这句话不会自动变成项目共识。' },
        preference: { used: true, detail: preferenceDetail(input.exportFormat) },
      }),
    },
  }
}

function varianceAnswer(input: BuildInput): ReplyPlan {
  const risk = input.consensus.find((item) => item.id === 'k-risk')
  const confirmed = risk?.status === 'confirmed'
  return {
    title: '2月耗用偏差',
    lead: confirmed ? '偏差按认证口径算出。异常耗用的称号已有确认过的共识。' : '耗用偏差可以引用。异常耗用工单这个称号还没确认。',
    phases: ['正在分开核对四层依据', '正在按认证口径算耗用偏差', '正在检查项目共识有没有确认'],
    card: {
      track: 'official',
      kind: 'answer',
      title: '耗用偏差',
      period: '2026年2月',
      definitionId: 'd-gap',
      exportKey: 'variance',
      exportable: true,
      banner: confirmed
        ? undefined
        : {
            tone: 'wait',
            title: '阈值还不能写成结论',
            body: '耗用偏差是正式口径。「异常耗用工单」仍在待处理里，确认前不能把名单写成结论。',
          },
      explanation: confirmed
        ? `已确认的共识是：净耗用相对标准 BOM 偏差 ≥ 8%，且差异金额 ≥ 5 万。下面 ${HIGH_GAP.length} 项物料符合。`
        : `耗用偏差 =（材料净耗用 − 标准 BOM）÷ 标准 BOM。偏差 ≥ 8% 且差异满 5 万的有${HIGH_GAP.map((item) => item.name).join('、')}。周衡提议把这叫做异常耗用工单，还没人确认，所以我不用这个称号下结论。`,
      table: {
        columns: GAP_COLUMNS,
        rows: gapRows(true),
        footnote: '只列出同时越过两条线的物料。其余物料在全月清单里。',
      },
      scopeNote: scopeNote(input.project, input.meName),
      layers: layers({
        certified: { used: true, detail: '使用「耗用偏差」v1.0，净耗用来自「材料净耗用」v2.1。' },
        project: {
          used: confirmed,
          detail: confirmed
            ? `用了已确认的「异常耗用工单的判定」。确认人 ${member(risk?.confirmedById ?? '').name}，${risk?.confirmedAt}。`
            : projectDetail(input.project, input.consensus, null),
        },
        conversation: { used: true, detail: '用了你问的偏差。' },
        preference: { used: true, detail: preferenceDetail(input.exportFormat) },
      }),
    },
  }
}

function riskAnswer(input: BuildInput): ReplyPlan {
  const risk = input.consensus.find((item) => item.id === 'k-risk')
  if (risk?.status !== 'confirmed') {
    return {
      title: '异常耗用工单还不能定',
      lead: '这条共识还在待处理里。确认前，我不能按它下结论。',
      phases: ['正在查找项目共识', '这条还是提议，不能当成依据'],
      card: {
        track: 'official',
        kind: 'guidance',
        title: '异常耗用工单还没有确认的定义',
        definitionId: 'd-gap',
        explanation: `周衡在 2月26日 提议：净耗用相对标准 BOM 偏差 ≥ 8%，且差异金额 ≥ 5 万。处理人还没确认。确认前，提问不会引用它。若只看认证口径，同时越过这两条线的有${HIGH_GAP.map((item) => item.name).join('、')}。这还不是「异常耗用工单」名单。`,
        scopeNote: scopeNote(input.project, input.meName),
        exportable: false,
        banner: {
          tone: 'wait',
          title: '等项目里有人确认',
          body: '到「待处理」确认或驳回之后，再来问一次。会话本身不会把提议变成共识。',
        },
        layers: layers({
          certified: { used: true, detail: '只借用耗用偏差说明谁越过了 8%，没有新造一个正式称号。' },
          project: { used: false, detail: '「异常耗用工单的判定」仍是提议中，按规则不用。' },
          conversation: { used: true, detail: '用了你的说明，但不会把这句话记成共识。' },
          preference: { used: false, detail: '没有导出。' },
        }),
      },
    }
  }
  return {
    title: '异常耗用工单',
    lead: '按已经确认的共识筛出来了。偏差本身来自认证口径。',
    phases: ['正在读取已确认的共识', '正在按认证口径核对耗用偏差'],
    card: {
      track: 'official',
      kind: 'answer',
      title: '异常耗用工单',
      period: '2026年2月',
      definitionId: 'd-gap',
      exportKey: 'variance',
      exportable: true,
      explanation: `判定来自已确认共识：偏差 ≥ 8%，且差异金额 ≥ 5 万。提议人 ${member(risk.proposerId).name}，确认人 ${member(risk.confirmedById ?? '').name}，${risk.confirmedAt}。下面这些物料符合。`,
      table: { columns: GAP_COLUMNS, rows: gapRows(true), footnote: '两项都同时越过偏差和金额。' },
      scopeNote: scopeNote(input.project, input.meName),
      layers: layers({
        certified: { used: true, detail: '偏差和差异金额来自认证口径。' },
        project: { used: true, detail: '用了已确认的「异常耗用工单的判定」。' },
        conversation: { used: true, detail: '用了你这句说明。' },
        preference: { used: true, detail: preferenceDetail(input.exportFormat) },
      }),
    },
  }
}

function itemAnswer(input: BuildInput, name: string): ReplyPlan {
  const item = MATERIALS.find((row) => row.name === name) ?? MATERIALS[0]
  const gap = materialGap(item)
  if (input.track === 'exploratory') {
    return {
      title: `${item.name}的领料加总（探索）`,
      lead: '这是单项的探索加总，没扣退料和料头，不能写入报告。',
      phases: ['这条走探索取数', '正在做单项加总'],
      card: {
        track: 'exploratory',
        kind: 'answer',
        title: `${item.name} · 领料出库`,
        figure: item.issue,
        period: '2026年2月 · 单物料',
        exportKey: 'item',
        materialName: item.name,
        exportable: true,
        banner: {
          tone: 'bad',
          title: '非正式结果，不能写入正式报告',
          body: '单项加总同样要扣退料和料头，才能变成正式净耗用。',
        },
        explanation: `${item.name}的领料出库是 ${yuan(item.issue)} 元。退料 ${yuan(item.ret)} 元、料头 ${yuan(item.scrap)} 元还没减。`,
        contrast: `若按材料净耗用，这一项是 ${yuan(gap.net)} 元。`,
        scopeNote: scopeNote(input.project, input.meName),
        layers: layers({
          certified: { used: false, detail: '没有按材料净耗用出数。' },
          project: { used: false, detail: projectDetail(input.project, input.consensus, null) },
          conversation: { used: true, detail: '只用了你点名的物料。' },
          preference: { used: true, detail: preferenceDetail(input.exportFormat) },
        }),
      },
    }
  }
  return {
    title: `${item.name}的净耗用`,
    lead: `${item.name}按材料净耗用算出了单项结果。这不是全厂合计。`,
    phases: ['正在分开核对四层依据', '正在取这一项的净耗用'],
    card: {
      track: 'official',
      kind: 'answer',
      title: `${item.name} · 净耗用`,
      figure: materialNet(item),
      period: '2026年2月 · 单物料 · 不是全厂',
      definitionId: 'd-net',
      exportKey: 'item',
      materialName: item.name,
      exportable: true,
      explanation: `领料出库 ${yuan(item.issue)} 元，退料 ${yuan(item.ret)} 元，合格料头 ${yuan(item.scrap)} 元，净耗用 ${yuan(gap.net)} 元。相对标准 BOM 偏差 ${gap.rate}，差异 ${yuan(gap.diff)} 元。`,
      contrast: `全厂材料净耗用仍是 ${yuan(MAT.net)} 元。不要把这一项当成全月合计。`,
      scopeNote: scopeNote(input.project, input.meName),
      layers: layers({
        certified: { used: true, detail: '使用「材料净耗用」v2.1。偏差仅作对照。' },
        project: { used: true, detail: projectDetail(input.project, input.consensus, '统计窗口按自然月') },
        conversation: { used: true, detail: `用了你点的物料：${item.name}。` },
        preference: { used: true, detail: preferenceDetail(input.exportFormat) },
      }),
    },
  }
}

export function buildReply(input: BuildInput): ReplyPlan {
  const intent = classify(input.text)
  if (intent === 'pii') {
    return blocked(input, '这不在取数范围内', '身份证、银行卡不能从这里取。', '审计取数不提供员工身份证和银行卡。可以改问材料净耗用或耗用偏差。', '超出权限', '这类字段不在你的取数权限里。')
  }
  if (intent === 'scope') {
    return blocked(
      input,
      '超出本项目的数据范围',
      '这个问题超出你和本项目能看的范围。',
      `你的权限加上本项目，只能看：${input.project.scope.join('、')}。全集团销售毛利、华北工厂采购价格和销售公司都不在里面。扩大范围要项目负责人确认，不能在会话里直接改。`,
      '超出数据范围',
      '本次没有取数。需要的话，可以提交给项目负责人，等他确认后再算。',
    )
  }
  if (input.project.id !== 'p-material' && intent !== 'other') return wrongProject(input)
  if (intent === 'risk') return riskAnswer(input)
  if (intent === 'variance') return varianceAnswer(input)
  if (intent === 'item') {
    const named = MATERIALS.find((item) => input.text.includes(item.name))
    if (named) return itemAnswer(input, named.name)
  }
  if (intent === 'gross' && input.track === 'exploratory') return grossAnswer(input)
  if (intent === 'gross' && input.track === 'official') {
    return netAnswer(input, '正式取数不报「领料出库加总」。那个算法没扣退料和料头。下面是可以写入汇报的材料净耗用。')
  }
  if (intent === 'net' && input.track === 'exploratory') {
    const gross = grossAnswer(input)
    return { ...gross, lead: '探索取数不披正式口径的外衣。下面仍是没扣退料和料头的加总，不能写入报告。', title: '探索取数不能报正式净耗用' }
  }
  if (intent === 'net') {
    return netAnswer(input, `按认证口径「材料净耗用」v2.1，2026 年 2 月是 ${yuan(MAT.net)} 元。退料和合格料头已经扣掉。`)
  }
  return {
    title: '先选定口径',
    lead: '我还不能凭这句话报一个正式数字。',
    phases: ['正在看这句话能不能对上认证口径'],
    card: {
      track: input.track,
      kind: 'guidance',
      title: input.track === 'official' ? '请指定一个认证口径' : '探索取数也要说清算法',
      explanation:
        input.track === 'official'
          ? '正式数字必须对上已发布的口径。可以直接问：2 月材料净耗用是多少，或耗用偏差超过 8% 的物料有哪些。'
          : '探索可以做临时加总，例如「把 2 月领料出库金额直接加总」。结果会标成非正式，不能写入报告，也不会变成项目共识。',
      scopeNote: scopeNote(input.project, input.meName),
      exportable: false,
      layers: layers({
        certified: { used: false, detail: '还没指定口径，所以没有出数。' },
        project: { used: false, detail: projectDetail(input.project, input.consensus, null) },
        conversation: { used: true, detail: '只保留了你的原话。' },
        preference: { used: false, detail: '没有数字需要按偏好展示。' },
      }),
    },
  }
}
