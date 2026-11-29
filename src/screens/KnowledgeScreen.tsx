import { useState } from 'react'
import { member, projectById } from '../facts'
import { requestBackground, useApp } from '../store'
import type { Consensus } from '../types'

const ORDER = { proposed: 0, confirmed: 1, void: 2 }

export function KnowledgeScreen() {
  const state = useApp()
  const project = projectById(state.projectId)
  const items = state.consensus
    .filter((item) => item.projectId === project.id)
    .slice()
    .sort((a, b) => ORDER[a.status] - ORDER[b.status])
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [sent, setSent] = useState(false)
  return (
    <div className="page narrow">
      <header className="page-head">
        <div>
          <p className="kicker">项目知识</p>
          <h1>共识和背景都留在项目上</h1>
          <p className="lede">换会话、关掉页面，这些还在。会话里的一句话不会自动写进来。</p>
        </div>
      </header>
      <section className="card">
        <header className="section-head">
          <h2>项目背景</h2>
          <button className="btn tiny" type="button" onClick={() => setOpen((value) => !value)}>
            申请修改
          </button>
        </header>
        <p>{project.background}</p>
        {open ? (
          <form
            className="edit-box"
            onSubmit={(event) => {
              event.preventDefault()
              requestBackground(draft)
              setDraft('')
              setSent(true)
              setOpen(false)
            }}
          >
            <label htmlFor="background-draft">想改成什么</label>
            <textarea id="background-draft" value={draft} onChange={(event) => setDraft(event.target.value)} rows={4} placeholder="写下修改意见。提交后等陈朔确认，原文先不变。" />
            <p className="footnote">修改要经过项目负责人确认，不会直接生效。</p>
            <button className="btn primary" type="submit" disabled={draft.trim() === ''}>
              提交给陈朔
            </button>
          </form>
        ) : null}
        {sent ? <p className="callout">已提交。陈朔确认前，上面的背景保持原样。</p> : null}
      </section>
      <section>
        <header className="section-head">
          <h2>共识</h2>
        </header>
        <p className="lede">状态分三种：提议中、已确认、已作废。只有已确认的会在正式提问里被引用。</p>
        <div className="stack">
          {items.map((item) => (
            <ConsensusCard key={item.id} item={item} />
          ))}
        </div>
      </section>
    </div>
  )
}

function ConsensusCard({ item }: { item: Consensus }) {
  const proposer = member(item.proposerId)
  return (
    <article className={`card consensus ${item.status}`} data-testid={`consensus-${item.id}`}>
      <header className="section-head">
        <h3>{item.title}</h3>
        <span className={`pill ${item.status === 'confirmed' ? 'ok' : item.status === 'proposed' ? 'wait' : 'void'}`}>{label(item.status)}</span>
      </header>
      <p>{item.body}</p>
      <dl className="kv inline">
        <div>
          <dt>提议人</dt>
          <dd>
            {proposer.name} · {item.proposedAt}
          </dd>
        </div>
        {item.status === 'confirmed' && item.confirmedById ? (
          <div>
            <dt>确认人</dt>
            <dd>
              {member(item.confirmedById).name} · {item.confirmedAt}
            </dd>
          </div>
        ) : null}
        {item.status === 'void' && item.voidedById ? (
          <div>
            <dt>作废</dt>
            <dd>
              {member(item.voidedById).name} · {item.voidedAt}
            </dd>
          </div>
        ) : null}
      </dl>
      {item.voidReason ? <p className="footnote">原因：{item.voidReason}</p> : null}
      {item.status === 'proposed' ? <p className="footnote">还在待处理里。确认前，提问不会引用。</p> : null}
    </article>
  )
}

function label(status: Consensus['status']): string {
  if (status === 'proposed') return '提议中'
  if (status === 'confirmed') return '已确认'
  return '已作废'
}
