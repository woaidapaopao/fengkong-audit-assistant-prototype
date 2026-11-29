import { useMemo, useState } from 'react'
import { assistantsFor, member, projectById } from '../facts'
import { go, useRoute } from '../router'
import { continueFromOutput, downloadFile, useApp } from '../store'
import type { ExtractFile } from '../types'

type TrackFilter = 'all' | 'official' | 'exploratory'
type GroupMode = 'session' | 'time'

export function FilesScreen() {
  const state = useApp()
  const route = useRoute()
  const fileId = route.name === 'outputs' ? route.fileId : undefined
  const [query, setQuery] = useState('')
  const [track, setTrack] = useState<TrackFilter>('all')
  const [sessionId, setSessionId] = useState('all')
  const [assistantId, setAssistantId] = useState('all')
  const [group, setGroup] = useState<GroupMode>('session')
  const files = state.files.filter((item) => item.projectId === state.projectId)
  const assistants = assistantsFor(state.projectId)
  const sessions = state.conversations.filter((item) => item.projectId === state.projectId && (assistantId === 'all' || item.assistantId === assistantId))
  const visible = files.filter((file) => {
    if (track === 'official' && file.track !== 'official') return false
    if (track === 'exploratory' && file.track !== 'exploratory') return false
    if (assistantId !== 'all' && file.assistantId !== assistantId) return false
    if (sessionId !== 'all' && file.conversationId !== sessionId) return false
    const haystack = `${file.question} ${file.definitionName ?? ''} ${file.name} ${file.createdAt} ${file.sessionTitle}`.toLowerCase()
    return haystack.includes(query.trim().toLowerCase())
  })
  const selected = visible.find((item) => item.id === fileId) ?? visible[0]
  const groups = useMemo(() => {
    if (group === 'time') return [{ id: 'time', title: '按时间', files: visible }]
    const map = new Map<string, ExtractFile[]>()
    for (const file of visible) {
      const list = map.get(file.conversationId) ?? []
      list.push(file)
      map.set(file.conversationId, list)
    }
    return [...map.entries()].map(([id, rows]) => ({
      id,
      title: `${rows[0]?.sessionTitle || '未命名会话'} · 由${rows[0]?.assistantName ?? '助手'}发起`,
      files: rows,
    }))
  }, [group, visible])
  return (
    <div className="split outputs-split">
      <aside className="list-pane">
        <div className="pane-head">
          <h2>产出</h2>
        </div>
        <p className="pane-note">按当时的问题找回表格。会话结束之后，产出还在。</p>
        <label className="search-bar">
          <span>检索</span>
          <input data-testid="output-search" value={query} placeholder="问题原文、口径、文件名或时间" onChange={(event) => setQuery(event.target.value)} />
        </label>
        <div className="segment slim">
          {(
            [
              ['all', '全部'],
              ['official', '正式'],
              ['exploratory', '探索'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className={track === id ? 'on' : ''} onClick={() => setTrack(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="filter-row">
          <select aria-label="按助手筛选" data-testid="output-assistant-filter" value={assistantId} onChange={(event) => { setAssistantId(event.target.value); setSessionId('all') }}>
            <option value="all">全部助手</option>
            {assistants.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
          <select aria-label="按会话筛选" value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
            <option value="all">全部会话</option>
            {sessions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
          <select aria-label="分组" value={group} onChange={(event) => setGroup(event.target.value as GroupMode)}>
            <option value="session">按会话分组</option>
            <option value="time">按时间</option>
          </select>
        </div>
        <p className="pane-note">按助手分开。同一个项目里，不同助手的产出不会混在一个名字下。</p>
        <div className="list-scroll">
          {visible.length === 0 ? (
            <div className="empty">
              <p>没有对上的产出。</p>
              <p className="muted">换一个问题里的词，或者去掉筛选。</p>
            </div>
          ) : (
            groups.map((bucket) => (
              <section key={bucket.id} className="output-group">
                {group === 'session' ? <h3>{bucket.title}</h3> : null}
                {bucket.files.map((file) => (
                  <button key={file.id} type="button" className={selected?.id === file.id ? 'list-item active' : 'list-item'} data-testid={`output-${file.id}`} onClick={() => go(`/outputs/${file.id}`)}>
                    <span className="list-item-top">
                      <em>{file.track === 'exploratory' ? '探索' : '正式'}</em>
                      <time>{file.createdAt}</time>
                    </span>
                    <strong>{file.question}</strong>
                    <span>
                      {file.name} · {file.assistantName} · {file.definitionName ?? '未用口径'}
                    </span>
                  </button>
                ))}
              </section>
            ))
          )}
        </div>
      </aside>
      <section className="detail-pane">{selected ? <FileDetail file={selected} /> : <div className="empty hero-empty"><p>{files.length === 0 ? '这个项目还没有产出。' : '没有对上的产出。'}</p></div>}</section>
    </div>
  )
}

function FileDetail({ file }: { file: ExtractFile }) {
  const project = projectById(file.projectId)
  const author = member(file.createdById)
  const state = useApp()
  const session = state.conversations.find((item) => item.id === file.conversationId)
  return (
    <article className="detail" data-testid="file-detail">
      {file.warning ? (
        <div className="banner banner-bad" data-testid="unofficial-banner">
          <strong>非正式结果，不能写入正式报告</strong>
          <span>{file.warning}</span>
        </div>
      ) : null}
      <p className="kicker">{file.track === 'exploratory' ? '探索产出' : '正式产出'}</p>
      <h1>{file.name}</h1>
      <p className="lede">问的是：{file.question}</p>
      <dl className="kv">
        <div>
          <dt>来源助手</dt>
          <dd>{file.assistantName}</dd>
        </div>
        <div>
          <dt>来源会话</dt>
          <dd>
            {file.sessionTitle}
            {session?.status === 'ended' ? ' · 已结束，仍可回看' : ''}
          </dd>
        </div>
        <div>
          <dt>提问人 / 时间</dt>
          <dd>
            {author.name} · {file.createdAt}
          </dd>
        </div>
        <div>
          <dt>口径</dt>
          <dd>{file.definitionName ?? '未使用认证口径'}{file.definitionVersion ? '' : ''}</dd>
        </div>
      </dl>
      <div className="row-actions">
        <button className="btn" type="button" data-testid="jump-to-question" onClick={() => go(`/assistant/${file.assistantId}/${file.conversationId}/${file.messageId}`)}>
          查看当时的提问和依据
        </button>
        <button className="btn" type="button" data-testid="continue-from-output" onClick={() => continueFromOutput(file.id)}>
          从这份产出继续问
        </button>
      </div>
      {file.status === 'generating' ? (
        <div className="progress-card" data-testid="file-progress">
          <i className="pulse" />
          <div>
            <strong>{file.progress ?? '正在整理表格'}</strong>
            <p>助手只负责转告进度。整理在后台进行，离开这个页面也不会中断。</p>
          </div>
        </div>
      ) : (
        <>
          <div className="summary-row">
            {file.summary.map((item) => (
              <div key={item.label}>
                <span>{item.label}</span>
                <strong>{item.value}</strong>
              </div>
            ))}
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {file.columns.map((column) => (
                    <th key={column}>{column}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {file.rows.map((row) => (
                  <tr key={row.join('|')} className={row.some((cell) => cell.includes('不计入')) ? 'off' : ''}>
                    {row.map((cell, index) => (
                      <td key={`${cell}-${index}`}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="footnote">{file.note}</p>
          <p className="scope-note">
            这份表以{author.name}的权限生成，范围是{project.scope.join('、')}，{project.period}。没有使用其他成员的账号。下载文件的表头会写上来源助手、会话、提问和口径版本。
          </p>
          <div className="row-actions">
            <button className="btn primary" type="button" data-testid="download-file" onClick={() => downloadFile(file.id)}>
              下载表格（Excel 可打开）
            </button>
          </div>
          <p className="footnote">原型导出 CSV，Excel 可直接打开。探索产出在表头里仍会标成非正式。</p>
        </>
      )}
    </article>
  )
}
