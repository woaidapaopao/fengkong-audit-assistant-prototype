import { assistantsFor, member, projectById } from '../facts'
import { go } from '../router'
import { ackInbox, resolveConsensus, resolveShare, useApp } from '../store'
import type { InboxItem } from '../types'

export function HomeScreen() {
  const state = useApp()
  const project = projectById(state.projectId)
  const assistants = assistantsFor(project.id)
  const confirmed = state.consensus.filter((item) => item.projectId === project.id && item.status === 'confirmed')
  const proposed = state.consensus.filter((item) => item.projectId === project.id && item.status === 'proposed')
  const mine = state.inbox.filter((item) => item.projectId === project.id && item.status === 'pending' && item.assigneeId === state.meId)
  const waitingOnOthers = state.inbox.filter((item) => item.projectId === project.id && item.status === 'pending' && item.assigneeId !== state.meId)
  const files = state.files.filter((item) => item.projectId === project.id).slice(0, 3)
  const running = state.automations.filter((item) => item.projectId === project.id && item.status === 'running')
  const generating = state.files.filter((item) => item.projectId === project.id && item.status === 'generating')
  const streaming = state.messages.filter((message) => {
    if (!message.streaming) return false
    const conversation = state.conversations.find((item) => item.id === message.conversationId)
    return conversation?.projectId === project.id
  })
  const autos = state.automations.filter((item) => item.projectId === project.id)
  const busy = running.length + generating.length + streaming.length > 0
  return (
    <div className="page">
      <header className="page-head">
        <div>
          <p className="kicker">项目首页</p>
          <h1 data-testid="project-name">{project.name}</h1>
          <p className="lede">{project.focus}</p>
        </div>
        <div className="row-actions">
          <button className="btn" type="button" onClick={() => go('/guide')}>
            演示导览
          </button>
          <button className="btn primary" type="button" onClick={() => go('/assistant')}>
            查看助手
          </button>
        </div>
      </header>
      <section className="layer-strip" aria-label="四层依据">
        <p>四层依据，分开使用。会话里的话不会悄悄变成共识。下面每个助手都会自己发起会话。</p>
        <ul>
          <li>
            <strong>认证口径</strong>
            <span>公司发布的算法。正式数字只能走这里。</span>
          </li>
          <li>
            <strong>项目知识</strong>
            <span>背景和已确认共识。换一次会话也还在。</span>
          </li>
          <li>
            <strong>本轮会话</strong>
            <span>只在这一条里有效。结束时不把探索数字带走。</span>
          </li>
          <li>
            <strong>个人偏好</strong>
            <span>导出格式、习惯问题。不改变数字。</span>
          </li>
        </ul>
      </section>
      <section className="card" data-testid="assistant-cards">
        <header className="section-head">
          <h2>本项目的助手</h2>
          <button type="button" className="text-link" onClick={() => go('/assistant')}>
            全部
          </button>
        </header>
        <div className="assistant-grid">
          {assistants.map((assistant) => {
            const sessions = state.conversations.filter((item) => item.assistantId === assistant.id)
            const outputs = state.files.filter((file) => file.assistantId === assistant.id)
            const latest = sessions[0]
            return (
              <button key={assistant.id} type="button" className="assistant-tile" onClick={() => go(`/assistant/${assistant.id}`)}>
                <h3>{assistant.name}</h3>
                <p>{assistant.duty}</p>
                <span>{latest ? `最近一次会话：${latest.title}` : '还没有发起过会话'}</span>
                <em>
                  {sessions.length} 次会话 · {outputs.length} 份产出
                </em>
              </button>
            )
          })}
        </div>
      </section>
      <div className="home-grid">
        <div className="stack">
          <section className="card" data-testid="needs-you">
            <header className="section-head">
              <h2>需要你处理</h2>
              <span className="pill wait">{mine.length}</span>
            </header>
            {mine.length === 0 ? (
              <div className="empty">
                <p>你这边没有待处理的事。</p>
                <p className="muted">别人提交的、以及到点跑完的任务，都会出现在这里，不必守着会话。</p>
              </div>
            ) : (
              <div className="stack tight">
                {mine.map((item) => (
                  <DecisionCard key={item.id} item={item} />
                ))}
              </div>
            )}
            {waitingOnOthers.length > 0 ? (
              <p className="footnote">
                还有 {waitingOnOthers.length} 项在等其他成员。你不能代他们确认。
                <button type="button" className="text-link" onClick={() => go('/inbox')}>
                  去待处理查看
                </button>
              </p>
            ) : null}
          </section>
          <section className="card">
            <header className="section-head">
              <h2>正在进行</h2>
            </header>
            {!busy ? (
              <div className="empty">
                <p>后台现在没有在跑的取数。</p>
                <p className="muted">向助手说明或导出之后，进度会写在这里。人离开会话，任务也会继续。</p>
              </div>
            ) : (
              <ul className="plain-list">
                {streaming.map((message) => (
                  <li key={message.id}>
                    <strong>项目助手正在整理一条回复</strong>
                    <span>{message.phase}</span>
                    <button type="button" className="text-link" onClick={() => go(`/assistant/${state.conversations.find((item) => item.id === message.conversationId)?.assistantId ?? 'bot-net'}/${message.conversationId}`)}>
                      回到会话
                    </button>
                  </li>
                ))}
                {generating.map((file) => (
                  <li key={file.id}>
                    <strong>{file.name}</strong>
                    <span>{file.progress}</span>
                  </li>
                ))}
                {running.map((job) => (
                  <li key={job.id}>
                    <strong>{job.name}</strong>
                    <span>{job.progress}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card">
            <header className="section-head">
              <h2>到点会自己跑</h2>
              <button type="button" className="text-link" onClick={() => go('/automations')}>
                全部
              </button>
            </header>
            {autos.length === 0 ? (
              <div className="empty">
                <p>这个项目还没有定时任务。</p>
              </div>
            ) : (
              <ul className="plain-list">
                {autos.map((job) => (
                  <li key={job.id}>
                    <strong>{job.name}</strong>
                    <span>
                      {job.trigger}
                      {job.lastRun ? ` · 上次 ${job.lastRun}` : ' · 还没跑过'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="stack">
          <section className="card">
            <header className="section-head">
              <h2>项目背景</h2>
              <button type="button" className="text-link" onClick={() => go('/knowledge')}>
                申请修改
              </button>
            </header>
            <p>{project.background}</p>
            <dl className="kv">
              <div>
                <dt>数据范围</dt>
                <dd>{project.scope.join('、')}</dd>
              </div>
              <div>
                <dt>时间</dt>
                <dd>{project.period}</dd>
              </div>
              <div>
                <dt>成员</dt>
                <dd className="chips">
                  {project.members.map((item) => (
                    <span key={item.id}>
                      {item.name} · {item.role}
                    </span>
                  ))}
                </dd>
              </div>
            </dl>
            <p className="footnote">查询以提问人本人的权限执行，再叠加这个范围。不会换成其他成员的账号。</p>
          </section>
          <section className="card">
            <header className="section-head">
              <h2>已确认共识</h2>
              <button type="button" className="text-link" onClick={() => go('/knowledge')}>
                项目知识
              </button>
            </header>
            {confirmed.length === 0 ? (
              <div className="empty">
                <p>还没有已确认的共识。</p>
              </div>
            ) : (
              <ul className="plain-list">
                {confirmed.map((item) => (
                  <li key={item.id}>
                    <strong>{item.title}</strong>
                    <span>
                      {item.body} 提议人 {member(item.proposerId).name}
                      {item.confirmedById ? `，确认人 ${member(item.confirmedById).name}，${item.confirmedAt}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {proposed.length > 0 ? <p className="footnote">另有 {proposed.length} 条提议中。确认前不能当共识用。</p> : null}
          </section>
          <section className="card">
            <header className="section-head">
              <h2>最近产出</h2>
              <button type="button" className="text-link" onClick={() => go('/outputs')}>
                全部产出
              </button>
            </header>
            {files.length === 0 ? (
              <div className="empty">
                <p>还没有生成的表格。</p>
                <p className="muted">向助手导出后，会出现在这里，并记下来源提问。</p>
              </div>
            ) : (
              <ul className="plain-list">
                {files.map((file) => (
                  <li key={file.id}>
                    <button type="button" className="linkish" onClick={() => go(`/outputs/${file.id}`)}>
                      <strong>{file.name}</strong>
                      <span>
                        {file.question} · {file.track === 'exploratory' ? '探索 · 非正式' : '正式'} · {file.createdAt}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function DecisionCard({ item }: { item: InboxItem }) {
  return (
    <article className="decision">
      <div className="decision-top">
        <span className="pill info">{kindLabel(item.kind)}</span>
        <span className="muted">{item.createdAt}</span>
      </div>
      <h3>{item.title}</h3>
      <p>{item.summary}</p>
      <p className="suggest">{item.suggested}</p>
      <div className="row-actions">
        {item.kind === 'consensus' ? (
          <>
            <button className="btn primary" type="button" onClick={() => resolveConsensus(item.id, 'confirm')}>
              确认
            </button>
            <button className="btn" type="button" onClick={() => resolveConsensus(item.id, 'reject')}>
              驳回
            </button>
          </>
        ) : null}
        {item.kind === 'share' ? (
          <>
            <button className="btn" type="button" onClick={() => resolveShare(item.id, 'reject')}>
              驳回
            </button>
            <button className="btn" type="button" onClick={() => resolveShare(item.id, 'allow')}>
              允许传阅
            </button>
          </>
        ) : null}
        {item.kind === 'job' || item.kind === 'file' ? (
          <>
            <button className="btn primary" type="button" onClick={() => go(item.fileId ? `/outputs/${item.fileId}` : `/inbox/${item.id}`)}>
              打开结果
            </button>
            <button className="btn" type="button" onClick={() => ackInbox(item.id)}>
              标记已阅
            </button>
          </>
        ) : null}
        <button className="btn ghost" type="button" onClick={() => go(`/inbox/${item.id}`)}>
          详情
        </button>
      </div>
    </article>
  )
}

function kindLabel(kind: InboxItem['kind']): string {
  switch (kind) {
    case 'consensus':
      return '共识'
    case 'share':
      return '传阅'
    case 'job':
      return '任务结果'
    case 'file':
      return '表格'
    case 'scope':
      return '范围'
    case 'background':
      return '项目背景'
  }
}
