import { useEffect, useRef, useState } from 'react'
import { AnswerCardView } from '../components/AnswerCard'
import { assistantById, assistantsFor, member, projectById } from '../facts'
import { go, useRoute } from '../router'
import { createConversation, endAndRestart, sendMessage, setTrack, useApp } from '../store'
import type { Conversation, Track } from '../types'

const EARLIER = [
  '确认只看总装车间、机加车间',
  '确认耗用时间用领料出库时间，不用工单开工时间',
  '问过未领料的工单是否计入：不计入',
  '问过不合格料头是否进入净耗用：不计入',
  '对过 2 月上旬的领料笔数',
  '看过铝合金壳体的样本工单',
]

export function ChatScreen() {
  const state = useApp()
  const route = useRoute()
  const assistantId = route.name === 'assistant' ? route.assistantId : undefined
  if (!assistantId) return <AssistantRoster />
  const assistant = assistantsFor(state.projectId).find((item) => item.id === assistantId)
  if (!assistant) return <AssistantRoster />
  const conversationId = route.name === 'assistant' ? route.conversationId : undefined
  const messageId = route.name === 'assistant' ? route.messageId : undefined
  const conversations = state.conversations.filter((item) => item.assistantId === assistant.id)
  const selected = conversations.find((item) => item.id === conversationId)
  return (
    <div className="assistant-screen">
      <aside className="conv-list">
        <button type="button" className="text-link back-link" onClick={() => go('/assistant')}>
          全部助手
        </button>
        <section className="bot-card" data-testid="bot-card">
          <p className="kicker">助手 · 长期角色</p>
          <h2>{assistant.name}</h2>
          <p>{assistant.duty}</p>
          <span className="pill ok">{assistant.status}</span>
        </section>
        <div className="pane-head">
          <h2>由它发起的会话</h2>
          <button
            className="btn tiny primary"
            type="button"
            data-testid="new-chat"
            onClick={() => {
              const id = createConversation(assistant.id)
              go(`/assistant/${assistant.id}/${id}`)
            }}
          >
            新开会话
          </button>
        </div>
        <p className="pane-note">会话是这个助手发起的一次调用，会结束。助手还在。新会话只带口径、项目信息和已确认共识。</p>
        <div className="conv-scroll">
          {conversations.length === 0 ? <p className="empty-inline">这个助手还没有发起过会话。</p> : null}
          {conversations.map((item) => {
            const count = state.files.filter((file) => file.conversationId === item.id).length
            const exploratory = state.messages.some((message) => message.conversationId === item.id && message.card?.track === 'exploratory')
            return (
              <button key={item.id} type="button" className={item.id === selected?.id ? 'conv active' : 'conv'} onClick={() => go(`/assistant/${assistant.id}/${item.id}`)}>
                <strong>{item.title}</strong>
                <span>
                  由{assistant.name}发起 · {item.createdAt} · {statusLabel(item, exploratory)} · {count} 份产出
                </span>
              </button>
            )
          })}
        </div>
      </aside>
      {selected ? <Thread conversationId={selected.id} focusMessageId={messageId} /> : <Intro assistantId={assistant.id} />}
      <ContextRail assistantId={assistant.id} conversationId={selected?.id} />
    </div>
  )
}

function AssistantRoster() {
  const state = useApp()
  const assistants = assistantsFor(state.projectId)
  return (
    <div className="workspace-scroll">
      <div className="page">
        <header className="page-head">
          <div>
            <p className="kicker">专项助手</p>
            <h1>本项目的助手</h1>
            <p className="lede">一个项目可以有多个助手。助手是长期角色。你向它提问，或跑它的自动化，都由它发起一次会话。会话会结束，助手还在。</p>
          </div>
        </header>
        <div className="assistant-grid" data-testid="assistant-list">
          {assistants.map((assistant) => {
            const sessions = state.conversations.filter((item) => item.assistantId === assistant.id)
            const outputs = state.files.filter((file) => file.assistantId === assistant.id)
            const latest = sessions[0]
            const running = sessions.some((item) => state.messages.some((message) => message.conversationId === item.id && message.streaming))
            return (
              <button key={assistant.id} type="button" className="assistant-tile" data-testid={`bot-${assistant.id}`} onClick={() => go(`/assistant/${assistant.id}`)}>
                <span className="pill ok">{assistant.status}</span>
                <h2>{assistant.name}</h2>
                <p>{assistant.duty}</p>
                <span>
                  {running ? '有一次调用正在进行' : latest ? `最近一次：${latest.title}` : '还没有发起过会话'}
                </span>
                <em>
                  {sessions.length} 次会话 · {outputs.length} 份产出
                </em>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function statusLabel(item: Conversation, exploratory: boolean): string {
  if (item.status === 'near-limit') return exploratory ? '接近上限 · 含探索' : '接近上限'
  if (item.status === 'ended') return exploratory ? '已结束 · 含探索' : '已结束'
  return exploratory ? '进行中 · 含探索' : '进行中'
}

function Intro({ assistantId }: { assistantId: string }) {
  const assistant = assistantById(assistantId)
  const project = projectById(assistant.projectId)
  return (
    <section className="thread">
      <header className="thread-bar">
        <div>
          <p className="kicker">{assistant.name}</p>
          <h2>还没有打开它发起的会话</h2>
        </div>
      </header>
      <div className="thread-scroll">
        <div className="thread-inner intro-copy">
          <p className="lede">{assistant.duty}</p>
          <p>我是这个项目里的一个助手，不是某一次会话。你让我核对时，我会发起一次会话。会话有长度上限；结束后我还在，可以再发起一次。</p>
          <h3>我能做</h3>
          <ul>
            {assistant.canDo.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          <p>
            {project.name} 的背景和已确认共识会带进新会话。正式数字走认证口径。探索结果单独标出，不能写入报告，也不会变成共识。
          </p>
          <button
            className="btn primary"
            type="button"
            onClick={() => {
              const id = createConversation(assistant.id)
              go(`/assistant/${assistant.id}/${id}`)
            }}
          >
            让助手发起一次会话
          </button>
          <SuggestionList
            assistantId={assistant.id}
            onPick={(track, text) => {
              const id = createConversation(assistant.id)
              setTrack(id, track)
              go(`/assistant/${assistant.id}/${id}`)
              sendMessage(id, text)
            }}
          />
        </div>
      </div>
    </section>
  )
}

function Thread({ conversationId, focusMessageId }: { conversationId: string; focusMessageId?: string }) {
  const state = useApp()
  const conversation = state.conversations.find((item) => item.id === conversationId)
  const messages = state.messages.filter((item) => item.conversationId === conversationId)
  const assistant = assistantById(conversation?.assistantId ?? 'bot-net')
  const bottomRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState('')
  const streaming = messages.some((item) => item.streaming)
  const stick = useRef(false)
  const phase = messages[messages.length - 1]?.phase
  useEffect(() => {
    if (focusMessageId) {
      document.getElementById(`msg-${focusMessageId}`)?.scrollIntoView({ block: 'center' })
      return
    }
    stick.current = conversation?.status !== 'active'
    if (stick.current) bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [conversationId, conversation?.status, focusMessageId])
  useEffect(() => {
    if (focusMessageId || !stick.current) return
    bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [messages.length, streaming, phase, focusMessageId])
  if (!conversation) return null
  const locked = conversation.status !== 'active'
  return (
    <section className="thread">
      <header className="thread-bar">
        <div>
          <p className="kicker">由{assistant.name}发起 · 这是一次会话</p>
          <h2>{conversation.title}</h2>
          <LengthMeter status={conversation.status} />
        </div>
      </header>
      <div className="thread-scroll">
        <div className="thread-inner">
          {conversation.long ? (
            <details className="earlier">
              <summary>较早的往来已收起</summary>
              <ul>
                {EARLIER.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </details>
          ) : null}
          {messages.length === 0 ? <InheritPanel assistantId={assistant.id} /> : null}
          {messages.map((message) => {
            if (message.role === 'handoff' && message.handoff) {
              return (
                <article key={message.id} id={`msg-${message.id}`} className="handoff" data-testid="handoff-card">
                  <p className="kicker">交接说明</p>
                  <h3>同一个助手的新工作</h3>
                  <p>{message.text}</p>
                  <div className="handoff-cols">
                    <div>
                      <h4>已带入</h4>
                      <ul>
                        {message.handoff.brought.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <h4>没有带入</h4>
                      <ul>
                        {message.handoff.dropped.map((line) => (
                          <li key={line}>{line}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  <p className="footnote">需要正式数字时，在下面重新说明。我会按口径再取一次，不沿用上一条会话里的旧数字。</p>
                </article>
              )
            }
            if (message.role === 'user') {
              return (
                <article key={message.id} id={`msg-${message.id}`} className={message.id === focusMessageId ? 'ask-block marked' : 'ask-block'}>
                  <header>
                    <strong>你的说明</strong>
                    <span>
                      {message.createdAt} · {member(state.meId).name}
                    </span>
                  </header>
                  <p>{message.text}</p>
                </article>
              )
            }
            return (
              <article key={message.id} id={`msg-${message.id}`} className={message.id === focusMessageId ? 'reply-block marked' : 'reply-block'} data-testid={message.streaming ? 'streaming' : undefined}>
                <header>
                  <strong>{assistant.name}</strong>
                  <span>{message.streaming ? '' : message.createdAt}</span>
                </header>
                {message.streaming ? (
                  <p className="phase" aria-live="polite">
                    <i className="pulse" />
                    {message.phase}
                  </p>
                ) : (
                  <p>{message.text}</p>
                )}
                {!message.streaming ? <OutputChips messageId={message.id} exportFileId={message.exportFileId} /> : null}
                {message.card && !message.streaming ? <AnswerCardView message={message} /> : null}
              </article>
            )
          })}
          <div ref={bottomRef} />
        </div>
      </div>
      <footer className="composer">
        {conversation.status === 'near-limit' ? (
          <div className="limit-banner" data-testid="limit-banner">
            <strong>这条会话已经接近长度上限，不能继续追加。</strong>
            <p>结束并新开一次。这仍是{assistant.name}的新工作，不是另一个助手。会带上认证口径、项目信息和已确认共识。这条里的探索数字（领料加总 10,180,000，没扣退料和料头）不会带过去。</p>
            <button className="btn primary" type="button" data-testid="end-conversation" onClick={() => endAndRestart(conversation.id)}>
              结束并新开会话
            </button>
          </div>
        ) : null}
        {conversation.status === 'ended' ? (
          <div className="limit-banner ended">
            <strong>这条会话已结束，只能回看。</strong>
            <p>项目信息和已确认共识留在项目里。探索数字没有交到下一次会话。产出仍可在「产出」里按当时的问题找回。</p>
            {conversation.handedTo ? (
              <button className="btn" type="button" onClick={() => go(`/assistant/${conversation.assistantId}/${conversation.handedTo}`)}>
                打开新会话
              </button>
            ) : null}
          </div>
        ) : null}
        {!locked ? (
          <>
            <p className="composer-label">向{assistant.name}说明你要核对的数</p>
            <div className="segment" role="group" aria-label="取数方式">
              <button type="button" className={conversation.track === 'official' ? 'on' : ''} data-testid="track-official" onClick={() => setTrack(conversation.id, 'official')}>
                正式口径
              </button>
              <button type="button" className={conversation.track === 'exploratory' ? 'on warn' : ''} data-testid="track-exploratory" onClick={() => setTrack(conversation.id, 'exploratory')}>
                探索取数
              </button>
            </div>
            {conversation.track === 'exploratory' ? <p className="composer-warn">探索结果不能写入正式报告或底稿，也不会变成项目共识。</p> : null}
            <form
              onSubmit={(event) => {
                event.preventDefault()
                if (streaming) return
                stick.current = true
                sendMessage(conversation.id, draft)
                setDraft('')
              }}
            >
              <textarea
                data-testid="composer"
                value={draft}
                placeholder={conversation.track === 'official' ? '例如：2月材料净耗用是多少，退料和料头要扣掉' : '例如：把2月领料出库金额直接加总'}
                disabled={streaming}
                rows={3}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    if (streaming) return
                    stick.current = true
                    sendMessage(conversation.id, draft)
                    setDraft('')
                  }
                }}
              />
              <div className="composer-bar">
                <span>Enter 提交，Shift + Enter 换行</span>
                <button className={conversation.track === 'exploratory' ? 'btn amber' : 'btn primary'} type="submit" data-testid="send-button" disabled={streaming || draft.trim() === ''}>
                  {streaming ? '正在整理…' : conversation.track === 'exploratory' ? '探索取数' : '按口径核对'}
                </button>
              </div>
            </form>
          </>
        ) : null}
      </footer>
    </section>
  )
}

function OutputChips({ messageId, exportFileId }: { messageId: string; exportFileId?: string }) {
  const state = useApp()
  const files = state.files.filter((file) => file.messageId === messageId || file.id === exportFileId)
  if (files.length === 0) return null
  return (
    <div className="output-chips">
      <span>本次产出</span>
      {files.map((file) => (
        <button key={file.id} type="button" className="output-chip" data-testid="output-chip" onClick={() => go(`/outputs/${file.id}`)}>
          <strong>{file.name}</strong>
          <em>
            {file.track === 'exploratory' ? '探索 · 非正式' : '正式'}
            {file.definitionName ? ` · ${file.definitionName}` : ''}
          </em>
        </button>
      ))}
    </div>
  )
}

function LengthMeter({ status }: { status: Conversation['status'] }) {
  const items = [
    ['active', '可以继续'],
    ['near-limit', '接近上限'],
    ['ended', '已结束'],
  ] as const
  const rank = { active: 0, 'near-limit': 1, ended: 2 }[status]
  return (
    <div className={`meter meter-${status}`} aria-label={`会话长度：${items[rank][1]}`}>
      {items.map((item, index) => (
        <span key={item[0]} className={index <= rank ? 'on' : ''}>
          {item[1]}
        </span>
      ))}
    </div>
  )
}

function InheritPanel({ assistantId }: { assistantId: string }) {
  const state = useApp()
  const project = projectById(state.projectId)
  const assistant = assistantById(assistantId)
  const confirmed = state.consensus.filter((item) => item.projectId === project.id && item.status === 'confirmed')
  const proposed = state.consensus.filter((item) => item.projectId === project.id && item.status === 'proposed')
  return (
    <section className="inherit">
      <p className="kicker">{assistant.name} · 这次会话已经带上项目内容</p>
      <ul>
        <li>项目背景：{project.name}</li>
        <li>数据范围：{project.scope.join('、')}</li>
        <li>已确认共识 {confirmed.length} 条{confirmed.length ? `：${confirmed.map((item) => item.title).join('、')}` : ''}</li>
        <li>认证口径可以引用，公式以公司发布的版本为准</li>
      </ul>
      <p className="footnote">
        没有带入其他会话的探索数字。{proposed.length ? `还有 ${proposed.length} 条提议，确认前不会被引用。` : '当前没有待确认的提议。'}
      </p>
    </section>
  )
}

function SuggestionList({ assistantId, onPick }: { assistantId: string; onPick: (track: Track, text: string) => void }) {
  const byAssistant: Record<string, { track: Track; tag: string; text: string }[]> = {
    'bot-net': [
      { track: 'official', tag: '正式', text: '按正式口径，2026年2月的材料净耗用是多少？退料和料头要扣掉。' },
      { track: 'exploratory', tag: '探索', text: '把2月领料出库金额直接加总，我先对个数。' },
      { track: 'official', tag: '范围', text: '全集团销售毛利是多少？' },
    ],
    'bot-gap': [
      { track: 'official', tag: '正式', text: '耗用偏差超过 8% 的物料有哪些？' },
      { track: 'official', tag: '正式', text: '按正式口径，2月上旬铝合金壳体的净耗用怎么扣退料和料头？' },
      { track: 'official', tag: '正式', text: '哪些是异常耗用工单？' },
    ],
    'bot-draft': [
      { track: 'official', tag: '正式', text: '把2月已经核对过的材料净耗用整理成底稿清单。' },
    ],
    'bot-asset-paper': [{ track: 'official', tag: '正式', text: '按正式口径，这个月材料净耗用是多少？' }],
    'bot-asset-gap': [{ track: 'official', tag: '范围', text: '华北工厂采购价格是多少？' }],
  }
  const items = byAssistant[assistantId] ?? []
  return (
    <div className="suggestions">
      {items.map((item) => (
        <button key={item.text} type="button" onClick={() => onPick(item.track, item.text)}>
          <em>{item.tag}</em>
          {item.text}
        </button>
      ))}
    </div>
  )
}

function ContextRail({ assistantId, conversationId }: { assistantId: string; conversationId?: string }) {
  const state = useApp()
  const assistant = assistantById(assistantId)
  const project = projectById(assistant.projectId)
  const confirmed = state.consensus.filter((item) => item.projectId === project.id && item.status === 'confirmed')
  const files = state.files.filter((file) => file.conversationId === conversationId)
  const jobs = state.automations.filter((item) => item.assistantId === assistant.id)
  return (
    <aside className="context-rail">
      <p className="kicker">这个助手</p>
      <h2>{assistant.name}</h2>
      <p>{assistant.duty}</p>
      <h3>能做</h3>
      <ul className="rail-layers">
        {assistant.canDo.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <h3>不能做</h3>
      <ul className="rail-layers">
        {assistant.cannotDo.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <div className="rail-note">
        <p>项目范围</p>
        <ul>
          {project.scope.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
        <p>{project.period}</p>
      </div>
      <div className="rail-note">
        <p>它名下的自动化</p>
        {jobs.length === 0 ? <span>这个助手没有定时任务。</span> : null}
        <ul>
          {jobs.map((job) => (
            <li key={job.id}>
              {job.name} · {job.trigger}
            </li>
          ))}
        </ul>
      </div>
      <div className="rail-note">
        <p>本次会话产出</p>
        {files.length === 0 ? <span>这次还没有表格。导出后会出现在这里，也会进项目的「产出」。</span> : null}
        <ul>
          {files.map((file) => (
            <li key={file.id}>
              <button type="button" className="text-link" onClick={() => go(`/outputs/${file.id}`)}>
                {file.name}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {confirmed.length > 0 ? (
        <div className="rail-note">
          <p>已确认共识</p>
          <ul>
            {confirmed.map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  )
}
