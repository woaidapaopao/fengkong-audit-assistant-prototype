import type { Message } from '../types'
import { yuan } from '../format'
import { definitionById } from '../facts'
import { go } from '../router'
import { exportMessage, requestScope, requestShare, useApp } from '../store'

const LAYER_NAME = {
  certified: '认证口径',
  project: '项目知识',
  conversation: '本轮会话',
  preference: '个人偏好',
} as const

export function AnswerCardView({ message }: { message: Message }) {
  const state = useApp()
  const linked = state.files.find((file) => file.id === message.exportFileId || file.messageId === message.id)
  const card = message.card
  if (!card) return null
  const definition = card.definitionId ? definitionById(card.definitionId) : undefined
  const tone = card.banner?.tone ?? (card.track === 'exploratory' ? 'bad' : 'ok')
  return (
    <article className={`answer tone-${tone} kind-${card.kind}`} data-testid="answer-card" data-track={card.track}>
      {card.banner ? (
        <div className={`banner banner-${card.banner.tone}`} data-testid={card.banner.tone === 'bad' ? 'unofficial-banner' : `banner-${card.banner.tone}`}>
          <strong>{card.banner.title}</strong>
          <span>{card.banner.body}</span>
        </div>
      ) : null}
      <header className="answer-head">
        <p className="kicker">{card.track === 'exploratory' ? '探索结果' : card.kind === 'blocked' ? '没有取数' : '正式结果'}</p>
        <h3>{card.title}</h3>
        {definition ? (
          <p className="meta">
            {definition.objectName} · {definition.name} {definition.version}
          </p>
        ) : card.track === 'exploratory' ? (
          <p className="meta">没有对上认证口径</p>
        ) : null}
      </header>
      {card.figure != null ? (
        <p className="figure">
          {yuan(card.figure)}
          <span>元</span>
        </p>
      ) : null}
      {card.period ? <p className="period">{card.period}</p> : null}
      <p className="explanation">{card.explanation}</p>
      {card.contrast ? <p className="contrast">{card.contrast}</p> : null}
      {card.table ? (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                {card.table.columns.map((column) => (
                  <th key={column}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {card.table.rows.map((row) => (
                <tr key={row.join('-')}>
                  {row.map((cell, index) => (
                    <td key={`${cell}-${index}`} className={index > 0 ? 'num' : ''}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {card.table.footnote ? <p className="footnote">{card.table.footnote}</p> : null}
        </div>
      ) : null}
      <h4>这条回答用了哪些依据</h4>
      <ul className="layer-grid">
        {card.layers.map((layer) => (
          <li key={layer.id} className={layer.used ? 'used' : 'unused'}>
            <div>
              <strong>{LAYER_NAME[layer.id]}</strong>
              <em>{layer.used ? '用了' : '没用'}</em>
            </div>
            <span>{layer.detail}</span>
          </li>
        ))}
      </ul>
      <p className="scope-note">{card.scopeNote}</p>
      <div className="row-actions">
        {card.exportable ? (
          <button className="btn primary" type="button" data-testid="export-excel" onClick={() => (linked && !message.exporting ? go(`/outputs/${linked.id}`) : exportMessage(message.id))} disabled={message.exporting}>
            {message.exporting ? '正在整理表格…' : message.exportFileId ? '打开这份产出' : '导出 Excel'}
          </button>
        ) : null}
        {definition ? (
          <button className="btn" type="button" onClick={() => go(`/definitions/${definition.id}`)}>
            查看口径
          </button>
        ) : null}
        {card.track === 'exploratory' && card.kind === 'answer' ? (
          <button className="btn" type="button" onClick={() => requestShare(message.id)} disabled={message.shareRequested}>
            {message.shareRequested ? '已提交给陈朔' : '申请项目内传阅'}
          </button>
        ) : null}
        {card.banner?.title === '超出数据范围' ? (
          <button className="btn" type="button" onClick={() => requestScope()}>
            提交给项目负责人
          </button>
        ) : null}
      </div>
      {message.exporting ? <p className="footnote">助手已把整理表格交给后台。你可以离开这次会话，完成后会出现在「产出」和「待处理」，并记下这次提问。</p> : null}
      {linked && !message.exporting ? <p className="footnote">表格已挂到这次提问上。会话结束之后，仍可在「产出」里按问题原文找回。探索表格仍带非正式标记。</p> : null}
    </article>
  )
}
