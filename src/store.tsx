import { createContext, useContext, useSyncExternalStore, type ReactNode } from 'react'
import { buildReply } from './answers'
import { downloadExtract } from './download'
import { clip, yuan } from './format'
import {
  MAT,
  ME_ID,
  QUESTIONS,
  SOURCES,
  assistantById,
  grossFile,
  initialConsensus,
  itemFile,
  member,
  netFile,
  projectById,
  varianceFile,
  type OutputSource,
} from './facts'
import { go } from './router'
import type { AppState, Automation, Conversation, ExtractFile, InboxItem, Message, Toast, Track } from './types'

const OFFICIAL_QUESTION = QUESTIONS.official
const EXPLORE_QUESTION = QUESTIONS.explore

let seq = 100
let timers: number[] = []
let memory = createInitialState()
const listeners = new Set<() => void>()

function uid(prefix: string): string {
  seq += 1
  return `${prefix}-${seq}`
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): AppState {
  return memory
}

function setMemory(next: AppState): void {
  memory = next
  listeners.forEach((listener) => listener())
}

function update(recipe: (state: AppState) => AppState): void {
  setMemory(recipe(memory))
}

function later(run: () => void, ms: number): void {
  const id = window.setTimeout(() => {
    timers = timers.filter((item) => item !== id)
    run()
  }, ms)
  timers.push(id)
}

function clearTimers(): void {
  timers.forEach((id) => window.clearTimeout(id))
  timers = []
}

function pushToast(state: AppState, toast: Toast): Toast[] {
  return [...state.toasts, toast].slice(-4)
}

function toast(text: string, href?: string, hrefLabel?: string): Toast {
  return { id: uid('toast'), text, href, hrefLabel }
}

function createInitialState(): AppState {
  const consensus = initialConsensus()
  const project = projectById('p-material')
  const common = { project, consensus, exportFormat: 'Excel' as const, meName: '林晓雯' }
  const official = buildReply({ ...common, text: OFFICIAL_QUESTION, track: 'official' })
  const explore = buildReply({ ...common, text: EXPLORE_QUESTION, track: 'exploratory' })
  const shell = buildReply({ ...common, text: QUESTIONS.shell, track: 'official' })
  const conversations: Conversation[] = [
    { id: 'c-official', projectId: 'p-material', assistantId: 'bot-net', title: '2月材料净耗用（正式口径）', status: 'active', track: 'official', createdAt: '2月27日' },
    { id: 'c-explore', projectId: 'p-material', assistantId: 'bot-net', title: '领料出库加总（探索）', status: 'active', track: 'exploratory', createdAt: '2月27日' },
    { id: 'c-near', projectId: 'p-material', assistantId: 'bot-net', title: '材料耗用核对（接近上限）', status: 'near-limit', track: 'exploratory', createdAt: '3月2日', long: true },
    { id: 'c-ended', projectId: 'p-material', assistantId: 'bot-gap', title: '2月上旬铝合金壳体抽查', status: 'ended', track: 'official', createdAt: '2月20日' },
    { id: 'c-job', projectId: 'p-material', assistantId: 'bot-draft', title: '无人值守 · 2月材料净耗用', status: 'ended', track: 'official', createdAt: '3月2日' },
  ]
  const messages: Message[] = [
    { id: 'm-o-1', conversationId: 'c-official', role: 'user', text: OFFICIAL_QUESTION, createdAt: '2月27日 15:40' },
    { id: 'm-o-2', conversationId: 'c-official', role: 'assistant', text: official.lead, createdAt: '2月27日 15:40', card: official.card, exportFileId: 'f-net' },
    { id: 'm-e-1', conversationId: 'c-explore', role: 'user', text: EXPLORE_QUESTION, createdAt: '2月27日 16:18' },
    { id: 'm-e-2', conversationId: 'c-explore', role: 'assistant', text: explore.lead, createdAt: '2月27日 16:18', card: explore.card, exportFileId: 'f-gross' },
    { id: 'm-n-1', conversationId: 'c-near', role: 'user', text: '我们先把范围说死，我怕取到华北工厂。', createdAt: '09:05' },
    { id: 'm-n-2', conversationId: 'c-near', role: 'assistant', text: '本项目只含华南整机工厂总装车间和机加车间，时间到 2026 年 3 月 31 日。正式数字走认证口径。这次会话由材料净耗用助手发起，助手本身还在，会话结束后可以再发起一次。', createdAt: '09:06' },
    { id: 'm-n-3', conversationId: 'c-near', role: 'user', text: '2月退料和料头大概各是多少？', createdAt: '09:12' },
    { id: 'm-n-4', conversationId: 'c-near', role: 'assistant', text: `按认证口径，2月生产退料 ${yuan(MAT.ret)} 元，合格料头回收 ${yuan(MAT.scrap)} 元。`, createdAt: '09:13' },
    { id: 'm-n-5', conversationId: 'c-near', role: 'user', text: EXPLORE_QUESTION, createdAt: '09:20' },
    { id: 'm-n-6', conversationId: 'c-near', role: 'assistant', text: explore.lead, createdAt: '09:21', card: explore.card },
    { id: 'm-n-7', conversationId: 'c-near', role: 'user', text: '密封件这一项，偏差高不高？', createdAt: '09:28' },
    { id: 'm-n-8', conversationId: 'c-near', role: 'assistant', text: '密封件净耗用相对标准 BOM 偏差约 2.8%，差异不到 5 万，没有到 8% 这一档。这条会话已经比较长，再问正式数字请新开一次。', createdAt: '09:29' },
    { id: 'm-n-9', conversationId: 'c-near', role: 'user', text: '那这个加总能不能贴进底稿？', createdAt: '09:33' },
    { id: 'm-n-10', conversationId: 'c-near', role: 'assistant', text: `不能。底稿只写材料净耗用。探索加总 ${yuan(MAT.issue)} 元没有扣退料和料头。这条会话到这里为止。`, createdAt: '09:34' },
    { id: 'm-end-1', conversationId: 'c-ended', role: 'user', text: QUESTIONS.shell, createdAt: '2月20日 11:05' },
    { id: 'm-end-2', conversationId: 'c-ended', role: 'assistant', text: shell.lead, createdAt: '2月20日 11:06', card: shell.card, exportFileId: 'f-shell' },
    { id: 'm-job-1', conversationId: 'c-job', role: 'user', text: QUESTIONS.job, createdAt: '3月2日 07:40' },
    { id: 'm-job-2', conversationId: 'c-job', role: 'assistant', text: '定时核对已按材料净耗用 v2.1 跑完。当时没有人开着会话，清单放在本项目的产出和待处理里。', createdAt: '3月2日 07:40', exportFileId: 'f-list' },
  ]
  const files = [
    netFile('f-net', 'p-material', ME_ID, '2月27日 16:10', SOURCES.official),
    grossFile('f-gross', 'p-material', ME_ID, '2月27日 16:22', SOURCES.explore),
    itemFile('f-shell', 'p-material', ME_ID, '2月20日 11:06', '铝合金壳体', SOURCES.shell),
    varianceFile('f-list', 'p-material', ME_ID, '3月2日 07:40', false, SOURCES.job),
  ]
  const inbox: InboxItem[] = [
    {
      id: 'i-risk',
      projectId: 'p-material',
      kind: 'consensus',
      status: 'pending',
      title: '周衡提议：异常耗用工单的判定',
      summary: '净耗用相对标准 BOM 偏差 ≥ 8%，且差异金额 ≥ 5 万。确认前，提问不会引用它。',
      detail: '周衡希望把这条写进项目知识。确认之后，异常耗用筛查助手再发起会话时才会按它筛工单。驳回则作废。',
      requesterId: 'm-zhou',
      assigneeId: ME_ID,
      createdAt: '2月26日',
      suggested: '建议确认。确认后才会被正式提问引用，并记下提议人和确认人。',
      consensusId: 'k-risk',
    },
    {
      id: 'i-share',
      projectId: 'p-material',
      kind: 'share',
      status: 'pending',
      title: '周衡申请传阅一条探索结果',
      summary: `他想把领料出库加总 ${yuan(MAT.issue)} 元发到项目群。这个数没扣退料和料头。`,
      detail: '探索结果即使只在项目里传，也不能写进底稿或正式报告。建议驳回。若仍允许传阅，页面会记下处理人，并继续标注非正式。',
      requesterId: 'm-zhou',
      assigneeId: ME_ID,
      createdAt: '2月27日',
      suggested: '建议驳回。探索结果不宜再扩大传阅。',
    },
    {
      id: 'i-job',
      projectId: 'p-material',
      kind: 'job',
      status: 'pending',
      title: '定时核对已完成：2月材料净耗用清单',
      summary: '每周一的核对在今早 07:40 跑完。当时没有人开着会话，结果放在这里。',
      detail: '这次以发起人林晓雯的权限执行，叠加本项目数据范围，没有使用其他成员的账号。异常耗用的阈值当时还没确认，所以清单按材料净耗用和偏差列出，没有写成异常结论。',
      requesterId: ME_ID,
      assigneeId: ME_ID,
      createdAt: '3月2日 07:40',
      suggested: '先打开结果。可以引用材料净耗用，不要提前使用未确认的称号。',
      fileId: 'f-list',
    },
  ]
  const automations: Automation[] = [
    {
      id: 'a-weekly',
      projectId: 'p-material',
      assistantId: 'bot-draft',
      name: '每周一核对材料净耗用',
      trigger: '每周一 07:40',
      detail: '归底稿整理助手。到点由它发起一次无人值守会话。人不在旁边，结果也会回到本项目的待处理。',
      ownerId: ME_ID,
      status: 'done',
      lastRun: '3月2日 07:40',
      lastSummary: '已生成材料净耗用清单。',
      inboxId: 'i-job',
    },
    {
      id: 'a-event',
      projectId: 'p-material',
      assistantId: 'bot-net',
      name: '退料入库时汇总当日净耗用',
      trigger: '生产退料入库',
      detail: '有退料入库就会触发。示例里你可以现在跑一次，看看结果如何回到待处理。',
      ownerId: 'm-zhou',
      status: 'idle',
    },
  ]
  return {
    meId: ME_ID,
    projectId: 'p-material',
    exportFormat: 'Excel',
    consensus,
    conversations,
    messages,
    inbox,
    files,
    automations,
    toasts: [],
  }
}

function patchMessage(id: string, patch: Partial<Message>): void {
  update((state) => ({
    ...state,
    messages: state.messages.map((item) => (item.id === id ? { ...item, ...patch } : item)),
  }))
}

export function dismissToast(id: string): void {
  update((state) => ({ ...state, toasts: state.toasts.filter((item) => item.id !== id) }))
}

function flash(text: string, href?: string, hrefLabel?: string): void {
  const item = toast(text, href, hrefLabel)
  update((state) => ({ ...state, toasts: pushToast(state, item) }))
  later(() => dismissToast(item.id), 4600)
}

export function switchProject(projectId: string): void {
  update((state) => ({ ...state, projectId }))
  go('/home')
}

export function setExportFormat(exportFormat: 'Excel' | 'CSV'): void {
  update((state) => ({ ...state, exportFormat }))
}

export function setTrack(conversationId: string, track: Track): void {
  update((state) => ({
    ...state,
    conversations: state.conversations.map((item) => (item.id === conversationId && item.status === 'active' ? { ...item, track } : item)),
  }))
}

export function createConversation(assistantId: string): string {
  const assistant = assistantById(assistantId)
  const id = uid('conv')
  update((state) => ({
    ...state,
    conversations: [
      {
        id,
        projectId: assistant.projectId,
        assistantId: assistant.id,
        title: '新会话',
        status: 'active',
        track: 'official',
        createdAt: '刚刚',
      },
      ...state.conversations,
    ],
  }))
  return id
}

export function askSample(track: Track, text: string): void {
  update((state) => ({ ...state, projectId: 'p-material' }))
  const id = createConversation('bot-net')
  setTrack(id, track)
  go(`/assistant/bot-net/${id}`)
  sendMessage(id, text)
}

export function sendMessage(conversationId: string, text: string): void {
  const trimmed = text.trim()
  if (!trimmed) return
  const conv = memory.conversations.find((item) => item.id === conversationId)
  if (!conv || conv.status !== 'active') return
  const project = projectById(conv.projectId)
  const userId = uid('msg')
  const placeholderId = uid('msg')
  update((state) => ({
    ...state,
    conversations: state.conversations.map((item) =>
      item.id === conversationId ? { ...item, title: item.title === '新会话' ? clip(trimmed, 18) : item.title } : item,
    ),
    messages: [
      ...state.messages,
      { id: userId, conversationId, role: 'user', text: trimmed, createdAt: '刚刚' },
      { id: placeholderId, conversationId, role: 'assistant', text: '', createdAt: '刚刚', streaming: true, phase: `${assistantById(conv.assistantId).name}正在发起一次会话` },
    ],
  }))
  const preview = buildReply({
    text: trimmed,
    track: conv.track,
    project,
    consensus: memory.consensus,
    exportFormat: memory.exportFormat,
    meName: member(memory.meId).name,
  })
  const finish = () => {
    const current = memory.conversations.find((item) => item.id === conversationId)
    const liveProject = projectById(current?.projectId ?? conv.projectId)
    const plan = buildReply({
      text: trimmed,
      track: current?.track ?? conv.track,
      project: liveProject,
      consensus: memory.consensus,
      exportFormat: memory.exportFormat,
      meName: member(memory.meId).name,
    })
    patchMessage(placeholderId, { streaming: false, phase: undefined, text: plan.lead, card: plan.card })
  }
  const caller = assistantById(conv.assistantId).name
  const phases = [`${caller}正在发起一次会话`, '正在取数，整理表格在后台', ...preview.phases]
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce) {
    finish()
    return
  }
  let index = 0
  const step = () => {
    if (index < phases.length) {
      const phase = phases[index]
      index += 1
      patchMessage(placeholderId, { streaming: true, phase })
      later(step, 720)
      return
    }
    finish()
  }
  later(step, 360)
}

export function endAndRestart(conversationId: string): void {
  const conv = memory.conversations.find((item) => item.id === conversationId)
  if (!conv || conv.status === 'ended') return
  const project = projectById(conv.projectId)
  const confirmed = memory.consensus.filter((item) => item.projectId === project.id && item.status === 'confirmed')
  const exploratory = memory.messages.filter((item) => item.conversationId === conversationId && item.card?.track === 'exploratory' && item.card.figure != null)
  const assistant = assistantById(conv.assistantId)
  const brought = [
    `同一个助手：${assistant.name}`,
    `项目：${project.name}`,
    ...project.scope.map((item) => `范围：${item}`),
    ...confirmed.map((item) => `已确认共识：${item.title}`),
    '认证口径：材料净耗用 v2.1',
  ]
  const dropped = [
    '上一条会话里的原话，和当时算出的数字',
    ...exploratory.map((item) => `探索结果 ${yuan(item.card?.figure ?? 0)} 元。没扣退料和料头，不能写入报告`),
    '还没确认的提议',
  ]
  const nextId = uid('conv')
  const handoffId = uid('msg')
  update((state) => ({
    ...state,
    conversations: [
      {
        id: nextId,
        projectId: conv.projectId,
        assistantId: conv.assistantId,
        title: '交接后的新会话',
        status: 'active',
        track: 'official',
        createdAt: '刚刚',
        handoffFrom: conversationId,
      },
      ...state.conversations.map((item) => (item.id === conversationId ? { ...item, status: 'ended' as const, handedTo: nextId } : item)),
    ],
    messages: [
      ...state.messages,
      {
        id: handoffId,
        conversationId: nextId,
        role: 'handoff',
        text: `上一条会话已结束。这仍是${assistant.name}的一次新工作，不是另一个助手。只接上认证口径、项目信息和已确认共识。`,
        createdAt: '刚刚',
        handoff: { brought, dropped },
      },
    ],
  }))
  go(`/assistant/${conv.assistantId}/${nextId}`)
}

function buildExportFile(messageId: string): ExtractFile | null {
  const message = memory.messages.find((item) => item.id === messageId)
  const card = message?.card
  if (!message || !card?.exportable || !card.exportKey) return null
  const conv = memory.conversations.find((item) => item.id === message.conversationId)
  if (!conv) return null
  const riskConfirmed = memory.consensus.some((item) => item.id === 'k-risk' && item.status === 'confirmed')
  const createdAt = '刚刚'
  const prior = [...memory.messages].reverse().find((item) => item.conversationId === conv.id && item.role === 'user')
  const assistant = assistantById(conv.assistantId)
  const source: OutputSource = {
    assistantId: assistant.id,
    assistantName: assistant.name,
    conversationId: conv.id,
    sessionTitle: conv.title,
    messageId,
    question: prior?.text ?? conv.title,
  }
  let file: ExtractFile
  if (card.exportKey === 'gross') file = grossFile(uid('file'), conv.projectId, memory.meId, createdAt, source)
  else if (card.exportKey === 'variance') file = varianceFile(uid('file'), conv.projectId, memory.meId, createdAt, riskConfirmed, source)
  else if (card.exportKey === 'item') file = itemFile(uid('file'), conv.projectId, memory.meId, createdAt, card.materialName ?? '铝合金壳体', source)
  else file = netFile(uid('file'), conv.projectId, memory.meId, createdAt, source)
  if (card.track === 'exploratory') {
    file.track = 'exploratory'
    file.warning = file.warning ?? '非正式结果，不能写入正式报告。'
  }
  if (memory.files.some((item) => item.name === file.name)) {
    file.name = file.name.replace(/\.csv$/, `-${file.id.slice(-4)}.csv`)
  }
  file.status = 'generating'
  file.progress = '正在核对口径'
  return file
}

export function exportMessage(messageId: string): void {
  const message = memory.messages.find((item) => item.id === messageId)
  if (!message?.card?.exportable || message.exporting) return
  const linked = memory.files.find((item) => item.messageId === messageId && item.status === 'ready')
  if (message.exportFileId || linked) {
    go(`/outputs/${message.exportFileId ?? linked?.id}`)
    return
  }
  const file = buildExportFile(messageId)
  if (!file) return
  patchMessage(messageId, { exporting: true })
  update((state) => ({ ...state, files: [file, ...state.files] }))
  const phrases = ['正在按你的权限拉取范围内的数据', '正在整理成表格', '正在放到本项目的产出里']
  phrases.forEach((phrase, index) => {
    later(() => {
      update((state) => ({
        ...state,
        files: state.files.map((item) => (item.id === file.id ? { ...item, progress: phrase } : item)),
      }))
    }, 700 * (index + 1))
  })
  later(() => {
    const item: InboxItem = {
      id: uid('in'),
      projectId: file.projectId,
      kind: 'file',
      status: 'pending',
      title: file.track === 'exploratory' ? '探索表格已生成' : '表格已生成',
      summary: file.track === 'exploratory' ? `${file.name} 已整理好。文件带非正式标记，不能当底稿。` : `${file.name} 已整理好，可以下载。`,
      detail: `${file.assistantName}把整理表格交给了后台。表格以${member(memory.meId).name}的权限生成，并记下这次会话和提问。你当时可以不在会话里，结果一样会回到待处理。`,
      requesterId: memory.meId,
      assigneeId: memory.meId,
      createdAt: '刚刚',
      suggested: '打开表格，核对口径说明后再下载。',
      fileId: file.id,
      sourceMessageId: messageId,
    }
    update((state) => ({
      ...state,
      files: state.files.map((current) => (current.id === file.id ? { ...current, status: 'ready', progress: undefined } : current)),
      messages: state.messages.map((current) => (current.id === messageId ? { ...current, exporting: false, exportFileId: file.id } : current)),
      inbox: [item, ...state.inbox],
    }))
    flash(file.track === 'exploratory' ? '探索表格已放到产出和待处理' : '表格已放到产出和待处理', `/outputs/${file.id}`, '打开')
  }, 2800)
}

export function requestShare(messageId: string): void {
  const message = memory.messages.find((item) => item.id === messageId)
  const conv = memory.conversations.find((item) => item.id === message?.conversationId)
  if (!message?.card || message.card.track !== 'exploratory' || !conv) return
  if (message.shareRequested || memory.inbox.some((item) => item.sourceMessageId === messageId && item.kind === 'share')) {
    flash('这份探索结果已经提交过，还在等处理')
    return
  }
  const item: InboxItem = {
    id: uid('in'),
    projectId: conv.projectId,
    kind: 'share',
    status: 'pending',
    title: '申请把一条探索结果给项目成员看',
    summary: `林晓雯希望传阅「${message.card.title}」${message.card.figure != null ? ` ${yuan(message.card.figure)} 元` : ''}。这个数不能写入正式报告。`,
    detail: '在项目负责人确认前，不会出现在其他人的材料里。即便允许传阅，标记仍然是非正式。',
    requesterId: memory.meId,
    assigneeId: 'm-chen',
    createdAt: '刚刚',
    suggested: '等陈朔处理。你不能代他确认。',
    sourceMessageId: messageId,
  }
  patchMessage(messageId, { shareRequested: true })
  update((state) => ({ ...state, inbox: [item, ...state.inbox] }))
  flash('已交给陈朔。确认前不会扩大传阅', '/inbox', '打开待处理')
}

export function requestScope(): void {
  const project = projectById(memory.projectId)
  const item: InboxItem = {
    id: uid('in'),
    projectId: project.id,
    kind: 'scope',
    status: 'pending',
    title: '申请扩大数据范围',
    summary: '林晓雯希望查看全集团销售毛利。当前范围不允许。',
    detail: `现有范围是${project.scope.join('、')}。扩大范围属于项目知识变更，要陈朔确认。确认前不会取数。`,
    requesterId: memory.meId,
    assigneeId: 'm-chen',
    createdAt: '刚刚',
    suggested: '等陈朔处理。',
  }
  update((state) => ({ ...state, inbox: [item, ...state.inbox] }))
  flash('已提交给陈朔。范围在确认前保持不变', '/inbox', '打开待处理')
}

export function requestBackground(text: string): void {
  const trimmed = text.trim()
  if (!trimmed) return
  const item: InboxItem = {
    id: uid('in'),
    projectId: memory.projectId,
    kind: 'background',
    status: 'pending',
    title: '申请修改项目背景',
    summary: trimmed,
    detail: '项目背景是项目知识。负责人确认前，原文保持不变，会话里也不能悄悄改掉。',
    requesterId: memory.meId,
    assigneeId: 'm-chen',
    createdAt: '刚刚',
    suggested: '等陈朔处理。',
  }
  update((state) => ({ ...state, inbox: [item, ...state.inbox] }))
  flash('已提交。项目背景保持原样，直到陈朔确认')
}

export function resolveConsensus(id: string, action: 'confirm' | 'reject'): void {
  const item = memory.inbox.find((entry) => entry.id === id)
  if (!item || item.status !== 'pending' || item.kind !== 'consensus' || item.assigneeId !== memory.meId || !item.consensusId) return
  const now = '刚刚'
  const consensusId = item.consensusId
  update((state) => ({
    ...state,
    consensus: state.consensus.map((entry) => {
      if (entry.id !== consensusId) return entry
      return action === 'confirm'
        ? { ...entry, status: 'confirmed', confirmedById: state.meId, confirmedAt: now }
        : { ...entry, status: 'void', voidedById: state.meId, voidedAt: now, voidReason: '先不采用。阈值还要再对过，才能当项目共识。' }
    }),
    inbox: state.inbox.map((entry) =>
      entry.id === id
        ? {
            ...entry,
            status: action === 'confirm' ? 'done' : 'rejected',
            resolvedAt: now,
            resolvedById: state.meId,
            resolution: action === 'confirm' ? '已确认。这条共识进入项目知识，之后的正式提问可以引用。' : '已驳回。状态改为作废，之后的提问不会引用。',
          }
        : entry,
    ),
  }))
  flash(action === 'confirm' ? '已写入项目知识' : '已驳回，这条共识作废', '/knowledge', '去项目知识')
}

export function resolveShare(id: string, action: 'allow' | 'reject'): void {
  const item = memory.inbox.find((entry) => entry.id === id)
  if (!item || item.status !== 'pending' || item.kind !== 'share' || item.assigneeId !== memory.meId) return
  update((state) => ({
    ...state,
    inbox: state.inbox.map((entry) =>
      entry.id === id
        ? {
            ...entry,
            status: action === 'allow' ? 'done' : 'rejected',
            resolvedAt: '刚刚',
            resolvedById: state.meId,
            resolution:
              action === 'allow'
                ? '已允许在项目内传阅。文件和消息仍标注非正式，不能写入正式报告。'
                : '已驳回。探索结果不扩大传阅。',
          }
        : entry,
    ),
  }))
  flash(action === 'allow' ? '已允许传阅，但仍是非正式' : '已驳回，探索结果不外传')
}

export function ackInbox(id: string): void {
  const item = memory.inbox.find((entry) => entry.id === id)
  if (!item || item.status !== 'pending' || item.assigneeId !== memory.meId) return
  update((state) => ({
    ...state,
    inbox: state.inbox.map((entry) =>
      entry.id === id
        ? { ...entry, status: 'done', resolvedAt: '刚刚', resolvedById: state.meId, resolution: '已阅。结果仍留在本项目的产出里。' }
        : entry,
    ),
  }))
  flash('已标记已阅')
}

export function runAutomation(id: string): void {
  const automation = memory.automations.find((item) => item.id === id)
  if (!automation || automation.status === 'running') return
  const me = member(memory.meId)
  update((state) => ({
    ...state,
    automations: state.automations.map((item) =>
      item.id === id ? { ...item, status: 'running', progress: `${assistantById(automation.assistantId).name}正在发起一次会话` } : item,
    ),
  }))
  later(() => {
    update((state) => ({
      ...state,
      automations: state.automations.map((item) => (item.id === id ? { ...item, progress: '正在取数，整理表格在后台' } : item)),
    }))
  }, 800)
  later(() => {
    update((state) => ({
      ...state,
      automations: state.automations.map((item) => (item.id === id ? { ...item, progress: '正在把结果放进待处理' } : item)),
    }))
  }, 1600)
  later(() => {
    const owner = member(automation.ownerId)
    const assistant = assistantById(automation.assistantId)
    const convId = uid('conv')
    const askId = uid('msg')
    const replyId = uid('msg')
    const question = id === 'a-event' ? '退料入库时，按材料净耗用汇总当日净耗用。' : '定时核对：按材料净耗用 v2.1，出材料净耗用清单。'
    const sessionTitle = id === 'a-event' ? '无人值守 · 当日净耗用' : '无人值守 · 材料净耗用清单'
    const source: OutputSource = {
      assistantId: assistant.id,
      assistantName: assistant.name,
      conversationId: convId,
      sessionTitle,
      messageId: replyId,
      question,
    }
    const confirmed = memory.consensus.some((item) => item.id === 'k-risk' && item.status === 'confirmed')
    const file = id === 'a-event' ? netFile(uid('file'), automation.projectId, memory.meId, '刚刚', source) : varianceFile(uid('file'), automation.projectId, memory.meId, '刚刚', confirmed, source)
    if (id === 'a-event') file.name = '当日材料净耗用核对.csv'
    else file.name = file.name.replace('.csv', '-本次.csv')
    const inboxId = uid('in')
    const item: InboxItem = {
      id: inboxId,
      projectId: automation.projectId,
      kind: 'job',
      status: 'pending',
      title: id === 'a-event' ? '触发任务已完成：当日材料净耗用' : '定时核对已完成：材料净耗用清单',
      summary: '任务跑完了。结果在待处理里，不依赖会话窗口还开着。',
      detail: `这次由${me.name}点击触发，所以以${me.name}的权限执行。${owner.id === me.id ? '发起人就是你。' : `任务原来由${owner.name}设置，但没有使用${owner.name}的账号。`}`,
      requesterId: memory.meId,
      assigneeId: memory.meId,
      createdAt: '刚刚',
      suggested: '打开结果，核对之后再标记已阅。',
      fileId: file.id,
    }
    update((state) => ({
      ...state,
      conversations: [
        { id: convId, projectId: automation.projectId, assistantId: assistant.id, title: sessionTitle, status: 'ended', track: 'official', createdAt: '刚刚' },
        ...state.conversations,
      ],
      messages: [
        ...state.messages,
        { id: askId, conversationId: convId, role: 'user', text: question, createdAt: '刚刚' },
        { id: replyId, conversationId: convId, role: 'assistant', text: `${assistant.name}已把这次核对整理成表格。当时可以没有人守着会话。`, createdAt: '刚刚', exportFileId: file.id },
      ],
      files: [{ ...file, status: 'ready' }, ...state.files],
      inbox: [item, ...state.inbox],
      automations: state.automations.map((entry) =>
        entry.id === id
          ? { ...entry, status: 'done', progress: undefined, lastRun: '刚刚', lastSummary: item.title, inboxId }
          : entry,
      ),
    }))
    flash('核对已完成，结果在待处理', `/inbox/${inboxId}`, '打开')
  }, 2500)
}

export function continueFromOutput(fileId: string): void {
  const file = memory.files.find((item) => item.id === fileId)
  if (!file) return
  update((state) => ({ ...state, projectId: file.projectId }))
  const id = createConversation(file.assistantId)
  const assistant = assistantById(file.assistantId)
  update((state) => ({
    ...state,
    conversations: state.conversations.map((item) => (item.id === id ? { ...item, title: `接着问：${clip(file.question, 12)}` } : item)),
    messages: [
      ...state.messages,
      {
        id: uid('msg'),
        conversationId: id,
        role: 'handoff',
        text: `从已有产出接着问。这仍是${assistant.name}的新会话，没有把已结束的旧会话再打开。`,
        createdAt: '刚刚',
        handoff: {
          brought: [`产出：${file.name}`, `当时的提问：${file.question}`, file.definitionName ? `口径：${file.definitionName}` : '当时没有使用认证口径'],
          dropped: ['旧会话里的其他原话', file.track === 'exploratory' ? '探索数字不能当成这次的正式结果' : '不把旧会话里的其他数字一并带上'],
        },
      },
    ],
  }))
  go(`/assistant/${file.assistantId}/${id}`)
}

export function resetDemo(): void {
  clearTimers()
  setMemory(createInitialState())
  go('/home')
}

const StoreContext = createContext<AppState | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
  return <StoreContext.Provider value={state}>{children}</StoreContext.Provider>
}

export function useApp(): AppState {
  const state = useContext(StoreContext)
  if (!state) throw new Error('Store 未就绪')
  return state
}

export function downloadFile(id: string): void {
  const file = memory.files.find((item) => item.id === id)
  if (!file || file.status !== 'ready') return
  downloadExtract(file)
}
