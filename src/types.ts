export type Track = 'official' | 'exploratory'

export type ConsensusStatus = 'proposed' | 'confirmed' | 'void'

export type LayerId = 'certified' | 'project' | 'conversation' | 'preference'

export type InboxKind = 'consensus' | 'share' | 'job' | 'file' | 'scope' | 'background'

export type InboxStatus = 'pending' | 'done' | 'rejected'

export interface Member {
  id: string
  name: string
  role: string
}

export interface Project {
  id: string
  name: string
  code: string
  background: string
  focus: string
  period: string
  scope: string[]
  members: Member[]
}

export interface Assistant {
  id: string
  projectId: string
  name: string
  duty: string
  canDo: string[]
  cannotDo: string[]
  status: string
}

export interface Definition {
  id: string
  name: string
  objectName: string
  version: string
  owner: string
  formula: string
  timeField: string
  includes: string[]
  excludes: string[]
  plain: string
}

export interface Consensus {
  id: string
  projectId: string
  title: string
  body: string
  status: ConsensusStatus
  proposerId: string
  proposedAt: string
  confirmedById?: string
  confirmedAt?: string
  voidedById?: string
  voidedAt?: string
  voidReason?: string
}

export interface LayerUse {
  id: LayerId
  used: boolean
  detail: string
}

export type BannerTone = 'bad' | 'wait' | 'stop'

export interface AnswerBanner {
  tone: BannerTone
  title: string
  body: string
}

export interface AnswerTable {
  columns: string[]
  rows: string[][]
  footnote?: string
}

export interface AnswerCard {
  track: Track
  kind: 'answer' | 'blocked' | 'guidance'
  title: string
  figure?: number
  period?: string
  definitionId?: string
  explanation: string
  contrast?: string
  layers: LayerUse[]
  banner?: AnswerBanner
  scopeNote: string
  exportable: boolean
  exportKey?: 'net' | 'gross' | 'variance' | 'item'
  materialName?: string
  table?: AnswerTable
}

export interface Message {
  id: string
  conversationId: string
  role: 'user' | 'assistant' | 'handoff'
  text: string
  createdAt: string
  card?: AnswerCard
  handoff?: { brought: string[]; dropped: string[] }
  streaming?: boolean
  phase?: string
  exporting?: boolean
  exportFileId?: string
  shareRequested?: boolean
}

export interface Conversation {
  id: string
  projectId: string
  assistantId: string
  title: string
  status: 'active' | 'near-limit' | 'ended'
  track: Track
  createdAt: string
  long?: boolean
  handedTo?: string
  handoffFrom?: string
}

export interface InboxItem {
  id: string
  projectId: string
  kind: InboxKind
  status: InboxStatus
  title: string
  summary: string
  detail: string
  requesterId: string
  assigneeId: string
  createdAt: string
  suggested: string
  consensusId?: string
  fileId?: string
  sourceMessageId?: string
  resolution?: string
  resolvedAt?: string
  resolvedById?: string
}

export interface ExtractFile {
  id: string
  projectId: string
  name: string
  track: Track
  status: 'generating' | 'ready'
  progress?: string
  definitionName?: string
  definitionId?: string
  definitionVersion?: string
  assistantId: string
  assistantName: string
  conversationId: string
  sessionTitle: string
  messageId: string
  question: string
  createdById: string
  createdAt: string
  period: string
  warning?: string
  summary: { label: string; value: string }[]
  columns: string[]
  rows: string[][]
  note: string
}

export interface Automation {
  id: string
  projectId: string
  assistantId: string
  name: string
  trigger: string
  detail: string
  ownerId: string
  status: 'idle' | 'running' | 'done'
  progress?: string
  lastRun?: string
  lastSummary?: string
  inboxId?: string
}

export interface Toast {
  id: string
  text: string
  href?: string
  hrefLabel?: string
}

export interface AppState {
  meId: string
  projectId: string
  exportFormat: 'Excel' | 'CSV'
  consensus: Consensus[]
  conversations: Conversation[]
  messages: Message[]
  inbox: InboxItem[]
  files: ExtractFile[]
  automations: Automation[]
  toasts: Toast[]
}
