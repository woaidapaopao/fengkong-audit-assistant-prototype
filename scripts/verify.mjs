import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import path from 'node:path'

const base = process.env.APP_URL ?? 'http://127.0.0.1:4178'
const out = path.resolve('screenshots')
await mkdir(out, { recursive: true })

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, deviceScaleFactor: 1 })
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (message.type() === 'error') errors.push(message.text())
})

async function closeToasts() {
  const buttons = page.locator('.toast button', { hasText: '关闭' })
  while ((await buttons.count()) > 0) await buttons.first().click()
}

async function shot(name) {
  await closeToasts()
  await page.screenshot({ path: path.join(out, name) })
}

async function expectText(text) {
  const body = await page.locator('body').innerText()
  if (!body.includes(text)) throw new Error(`页面上没有「${text}」\n片段：${body.slice(0, 500)}`)
}

async function open(hash) {
  await page.goto(`${base}/${hash}`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
}

try {
  await open('#/home')
  await expectText('需要你处理')
  await expectText('2026年Q1华南整机工厂材料耗用专项')
  await expectText('材料净耗用助手')
  await expectText('异常耗用筛查助手')
  await expectText('底稿整理助手')
  await shot('01-project-home.png')

  await open('#/assistant')
  await expectText('一个项目可以有多个助手')
  await expectText('材料净耗用助手')
  await shot('02-assistant-list.png')

  await open('#/assistant/bot-net')
  await expectText('由它发起的会话')
  await expectText('还没有打开它发起的会话')
  await expectText('由材料净耗用助手发起')
  await shot('03-bot-workspace.png')

  await open('#/assistant/bot-net/c-official')
  await expectText('8,652,300')
  await expectText('材料净耗用')
  await expectText('本次产出')
  await expectText('用了')
  await expectText('由材料净耗用助手发起')
  await shot('04-official-answer.png')

  await open('#/assistant/bot-net/c-explore')
  await expectText('10,180,000')
  await expectText('非正式结果，不能写入正式报告')
  await expectText('没用')
  await shot('05-exploratory-warning.png')

  await open('#/definitions/d-net')
  await expectText('1,527,700')
  await expectText('领料出库加总')
  await shot('06-definition-contrast.png')

  await open('#/inbox/i-risk')
  await expectText('异常耗用工单')
  await expectText('确认，纳入项目共识')
  await shot('06-inbox-pending.png')

  await open('#/knowledge')
  await expectText('提议中')
  await expectText('已确认')
  await expectText('已作废')
  await shot('07-knowledge.png')

  await open('#/outputs')
  await expectText('按会话分组')
  await expectText('材料净耗用助手')
  await expectText('异常耗用筛查助手')
  await expectText('底稿整理助手')
  await shot('08-outputs.png')
  await page.getByTestId('output-search').fill('铝合金壳体')
  await expectText('2月上旬铝合金壳体')
  await page.getByTestId('output-search').fill('')

  await open('#/outputs/f-shell')
  await expectText('异常耗用筛查助手')
  await expectText('来源会话')
  await expectText('查看当时的提问和依据')
  await shot('09-output-provenance.png')
  await page.getByTestId('jump-to-question').click()
  await page.waitForFunction(() => location.hash.includes('/assistant/bot-gap/c-ended'))
  await page.getByText('只能回看').waitFor()
  await expectText('铝合金壳体')

  await open('#/assistant/bot-net/c-near')
  await expectText('接近长度上限')
  await expectText('不是另一个助手')
  await shot('10-near-limit.png')
  await page.getByTestId('end-conversation').click()
  await page.getByTestId('handoff-card').waitFor()
  await expectText('同一个助手')
  await expectText('10,180,000')
  await expectText('已确认共识')
  if (await page.getByTestId('unofficial-banner').count()) throw new Error('新会话不该带上探索结果卡片')
  await shot('11-handoff.png')

  await open('#/inbox/i-job')
  await expectText('定时核对已完成')
  await expectText('没有人开着会话')
  await shot('12-job-result.png')

  await open('#/guide')
  await page.getByTestId('guide-3-alt').click()
  await page.getByTestId('streaming').waitFor()
  await shot('16-streaming.png')
  await page.getByText('8,652,300').first().waitFor({ timeout: 8000 })

  await page.getByTestId('new-chat').click()
  await page.getByTestId('composer').fill('全集团销售毛利是多少？')
  await page.getByTestId('send-button').click()
  await page.getByText('超出本项目的数据范围').waitFor({ timeout: 8000 })
  await shot('13-scope-block.png')

  await open('#/automations')
  await page.getByTestId('run-a-event').click()
  await page.getByText('材料净耗用助手正在发起一次会话').waitFor()
  await shot('14-automation-running.png')
  await page.getByText('核对已完成，结果在待处理').waitFor({ timeout: 8000 })

  await open('#/outputs/f-net')
  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('download-file').click()
  const download = await downloadPromise
  if (!download.suggestedFilename().endsWith('.csv')) throw new Error(download.suggestedFilename())

  await open('#/home')
  await page.getByTestId('project-switch').click()
  await page.getByTestId('project-option-p-asset').click()
  await page.getByRole('heading', { name: '华北冲压车间固定资产盘点抽检 · 3月' }).waitFor()
  await page.evaluate(() => {
    window.location.hash = '#/assistant'
  })
  await page.getByText('盘点底稿助手').first().waitFor()
  await expectText('盘亏差异助手')
  await shot('15-other-project-assistant.png')

  await page.evaluate(() => {
    window.location.hash = '#/home'
  })
  await page.getByTestId('project-switch').click()
  await page.getByTestId('project-option-p-material').click()
  await page.getByRole('heading', { name: '2026年Q1华南整机工厂材料耗用专项' }).waitFor()
  await page.evaluate(() => {
    window.location.hash = '#/inbox/i-risk'
  })
  await page.getByTestId('confirm-consensus').click()
  await page.getByTestId('inbox-resolution').waitFor()
  await page.evaluate(() => {
    window.location.hash = '#/knowledge'
  })
  await page.getByTestId('consensus-k-risk').getByText('已确认').waitFor()

  if (errors.length) throw new Error(errors.join('\n'))
  console.log('verify ok')
} catch (error) {
  await page.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {})
  console.error(error)
  process.exitCode = 1
} finally {
  await browser.close()
}
