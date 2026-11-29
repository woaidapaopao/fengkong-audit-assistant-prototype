import { assistantById, member } from '../facts'
import { go } from '../router'
import { runAutomation, useApp } from '../store'

export function AutomationsScreen() {
  const state = useApp()
  const me = member(state.meId)
  const jobs = state.automations.filter((item) => item.projectId === state.projectId)
  return (
    <div className="page narrow">
      <header className="page-head">
        <div>
          <p className="kicker">自动化</p>
          <h1>到点会自己跑</h1>
          <p className="lede">每个任务归一个助手。到点由那个助手发起一次会话，人不在旁边，结果也回到待处理。</p>
        </div>
      </header>
      {jobs.length === 0 ? (
        <section className="card empty">
          <p>这个项目还没有定时或触发任务。</p>
        </section>
      ) : (
        <div className="stack">
          {jobs.map((job) => {
            const owner = member(job.ownerId)
            const assistant = assistantById(job.assistantId)
            return (
              <article key={job.id} className="card" data-testid={`automation-${job.id}`}>
                <header className="section-head">
                  <h2>{job.name}</h2>
                  <span className={`pill ${job.status === 'running' ? 'wait' : job.status === 'done' ? 'ok' : 'info'}`}>
                    {job.status === 'running' ? '正在跑' : job.status === 'done' ? '已有结果' : '等待触发'}
                  </span>
                </header>
                <dl className="kv">
                  <div>
                    <dt>什么时候跑</dt>
                    <dd>{job.trigger}</dd>
                  </div>
                  <div>
                    <dt>哪个助手发起</dt>
                    <dd>{assistant.name}</dd>
                  </div>
                  <div>
                    <dt>谁设置的</dt>
                    <dd>{owner.name}</dd>
                  </div>
                  <div>
                    <dt>上次</dt>
                    <dd>{job.lastRun ? `${job.lastRun}${job.lastSummary ? ` · ${job.lastSummary}` : ''}` : '还没有'}</dd>
                  </div>
                </dl>
                <p>{job.detail}</p>
                {job.status === 'running' ? (
                  <div className="progress-card">
                    <i className="pulse" />
                    <div>
                      <strong>{job.progress}</strong>
                      <p>{assistant.name}正在发起这次调用。可以离开这个页面，跑完后到待处理里看。</p>
                    </div>
                  </div>
                ) : (
                  <p className="footnote">
                    你现在点下去，这次以{me.name}的权限跑。{owner.id === me.id ? '设置人就是你。' : `不会占用${owner.name}的账号。`}
                  </p>
                )}
                <div className="row-actions">
                  <button className="btn primary" type="button" data-testid={`run-${job.id}`} disabled={job.status === 'running'} onClick={() => runAutomation(job.id)}>
                    {job.status === 'running' ? '正在跑…' : '现在跑一次'}
                  </button>
                  {job.inboxId ? (
                    <button className="btn" type="button" onClick={() => go(`/inbox/${job.inboxId}`)}>
                      查看上次结果
                    </button>
                  ) : null}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}
