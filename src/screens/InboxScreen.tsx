import { useEffect, useState } from 'react'
import { member } from '../facts'
import { go, useRoute } from '../router'
import { ackInbox, resolveConsensus, resolveShare, useApp } from '../store'
import type { InboxItem } from '../types'

type Filter = 'mine' | 'others' | 'done'

export function InboxScreen() {
  const state = useApp()
  const route = useRoute()
  const itemId = route.name === 'inbox' ? route.itemId : undefined
  const [filter, setFilter] = useState<Filter>('mine')
  const items = state.inbox.filter((item) => item.projectId === state.projectId)
  const groups = {
    mine: items.filter((item) => item.assigneeId === state.meId && item.status === 'pending'),
    others: items.filter((item) => item.assigneeId !== state.meId && item.status === 'pending'),
    done: items.filter((item) => item.status !== 'pending'),
  }
  const selected = items.find((item) => item.id === itemId)
  useEffect(() => {
    if (!selected) return
    if (selected.status !== 'pending') setFilter('done')
    else if (selected.assigneeId !== state.meId) setFilter('others')
    else setFilter('mine')
  }, [selected, state.meId])
  const visible = groups[filter]
  const current = selected && visible.some((item) => item.id === selected.id) ? selected : visible[0]
  return (
    <div className="split">
      <aside className="list-pane">
        <div className="pane-head">
          <h2>待处理</h2>
        </div>
        <div className="segment slim" role="tablist">
          <button type="button" className={filter === 'mine' ? 'on' : ''} data-testid="filter-mine" onClick={() => setFilter('mine')}>
            待我处理 {groups.mine.length}
          </button>
          <button type="button" className={filter === 'others' ? 'on' : ''} data-testid="filter-others" onClick={() => setFilter('others')}>
            等其他人 {groups.others.length}
          </button>
          <button type="button" className={filter === 'done' ? 'on' : ''} onClick={() => setFilter('done')}>
            已处理 {groups.done.length}
          </button>
        </div>
        <div className="list-scroll">
          {visible.length === 0 ? (
            <div className="empty">
              <p>{filter === 'mine' ? '你这边没有待处理的事。' : filter === 'others' ? '没有在等其他成员的事。' : '还没有处理记录。'}</p>
            </div>
          ) : (
            visible.map((item) => (
              <button key={item.id} type="button" className={current?.id === item.id ? 'list-item active' : 'list-item'} data-testid={`inbox-${item.id}`} onClick={() => go(`/inbox/${item.id}`)}>
                <span className="list-item-top">
                  <em>{kindLabel(item.kind)}</em>
                  <time>{item.createdAt}</time>
                </span>
                <strong>{item.title}</strong>
                <span>{item.summary}</span>
              </button>
            ))
          )}
        </div>
      </aside>
      <section className="detail-pane">
        {current ? <InboxDetail item={current} meId={state.meId} /> : <div className="empty hero-empty"><p>选一项查看。</p></div>}
      </section>
    </div>
  )
}

function InboxDetail({ item, meId }: { item: InboxItem; meId: string }) {
  const mine = item.assigneeId === meId
  const requester = member(item.requesterId)
  const assignee = member(item.assigneeId)
  return (
    <article className="detail" data-testid="inbox-detail">
      <p className="kicker">{kindLabel(item.kind)}</p>
      <h1>{item.title}</h1>
      <dl className="kv">
        <div>
          <dt>提出人</dt>
          <dd>{requester.name} · {requester.role}</dd>
        </div>
        <div>
          <dt>处理人</dt>
          <dd>
            {assignee.name}
            {mine ? '（你）' : ''}
          </dd>
        </div>
        <div>
          <dt>时间</dt>
          <dd>{item.createdAt}</dd>
        </div>
        <div>
          <dt>状态</dt>
          <dd>{statusLabel(item.status)}</dd>
        </div>
      </dl>
      <p>{item.summary}</p>
      <p>{item.detail}</p>
      {item.status === 'pending' ? <p className="suggest">{item.suggested}</p> : null}
      {item.resolution ? (
        <div className={item.status === 'rejected' ? 'result-banner bad' : 'result-banner ok'} data-testid="inbox-resolution">
          <strong>{item.status === 'rejected' ? '已驳回' : '已处理'}</strong>
          <p>
            {item.resolution}
            {item.resolvedById ? ` 处理人 ${member(item.resolvedById).name}，${item.resolvedAt}。` : ''}
          </p>
        </div>
      ) : null}
      {item.status === 'pending' && mine && item.kind === 'consensus' ? (
        <div className="row-actions">
          <button className="btn primary" type="button" data-testid="confirm-consensus" onClick={() => resolveConsensus(item.id, 'confirm')}>
            确认，纳入项目共识
          </button>
          <button className="btn" type="button" data-testid="reject-consensus" onClick={() => resolveConsensus(item.id, 'reject')}>
            驳回，先不采用
          </button>
        </div>
      ) : null}
      {item.status === 'pending' && mine && item.kind === 'share' ? (
        <div className="row-actions">
          <button className="btn" type="button" data-testid="reject-share" onClick={() => resolveShare(item.id, 'reject')}>
            驳回，不外传
          </button>
          <button className="btn" type="button" data-testid="allow-share" onClick={() => resolveShare(item.id, 'allow')}>
            允许传阅，仍标非正式
          </button>
        </div>
      ) : null}
      {item.status === 'pending' && mine && (item.kind === 'job' || item.kind === 'file') ? (
        <div className="row-actions">
          {item.fileId ? (
            <button className="btn primary" type="button" data-testid="open-job" onClick={() => go(`/outputs/${item.fileId}`)}>
              打开结果
            </button>
          ) : null}
          <button className="btn" type="button" onClick={() => ackInbox(item.id)}>
            标记已阅
          </button>
        </div>
      ) : null}
      {item.status === 'pending' && !mine ? <p className="callout">这项要 {assignee.name} 确认。你不能代其他成员处理。</p> : null}
      {item.status !== 'pending' && item.kind === 'consensus' ? (
        <button className="btn" type="button" onClick={() => go('/knowledge')}>
          去项目知识核对
        </button>
      ) : null}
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
      return '数据范围'
    case 'background':
      return '项目背景'
  }
}

function statusLabel(status: InboxItem['status']): string {
  if (status === 'pending') return '待处理'
  if (status === 'rejected') return '已驳回'
  return '已完成'
}
