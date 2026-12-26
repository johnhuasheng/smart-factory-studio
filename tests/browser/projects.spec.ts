import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
test('open every shipped scene, run production, trigger an emergency stop and round-trip JSON', async ({
  page,
}) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
  await expect(
    page.getByRole('button', { name: '运行仿真', exact: true }),
  ).toBeEnabled()
  for (let i = 0; i < 5; i++) {
    await page.locator('.projectbtn button').click()
    await page.locator('.projectlist>button').nth(i).click()
    await page.getByRole('button', { name: '案例说明', exact: true }).click()
    await expect(page.locator('.dialog')).toContainText('故障排查')
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    await page.getByLabel('Simulation speed').selectOption('4')
    await page.getByRole('button', { name: '运行仿真', exact: true }).click()
    await expect(page.locator('.telemetry strong').first()).not.toHaveText(
      '0件',
      { timeout: 30000 },
    )
    await page.getByRole('button', { name: '停止仿真', exact: true }).click()
    await expect(page.locator('.telemetry strong').first()).toHaveText('0件')
  }
  await page.getByRole('button', { name: '场景树', exact: true }).click()
  await page.locator('.tree button').filter({ hasText: '急停按钮' }).click()
  await page.getByRole('button', { name: '运行仿真', exact: true }).click()
  await page.getByRole('button', { name: '按下', exact: true }).click()
  await expect(page.locator('.statebadge')).toHaveText('报警')
  await page.getByRole('button', { name: '释放', exact: true }).click()
  await expect(page.locator('.statebadge')).toHaveText('运行中')
  await page.getByRole('button', { name: '复位仿真', exact: true }).click()
  await page.getByRole('button', { name: '文件', exact: true }).click()
  let download = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出工程 JSON' }).click()
  let file = await download,
    path = await file.path()
  let p = JSON.parse(await readFile(path!, 'utf8'))
  expect(p.scenario).toBe(4)
  expect(p.program.length).toBeGreaterThan(4)
  p.name = '验收导入工程'
  await page
    .locator('input[type=file][accept=".json"]')
    .setInputFiles({
      name: 'case.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(p)),
    })
  await expect(page.locator('.scenetitle h1')).toHaveText('验收导入工程')
  await page.getByRole('button', { name: '锁定设备', exact: true }).click()
  await expect(page.getByLabel('pos X', { exact: true })).toBeDisabled()
  await page.getByRole('button', { name: '锁定设备', exact: true }).click()
  await page.getByRole('button', { name: '折叠资源库', exact: true }).click()
  await expect(page.locator('aside.library')).toHaveCount(0)
  await page.getByRole('button', { name: '展开资源库', exact: true }).click()
  await page.getByLabel('Camera view').selectOption('walk')
  await page.locator('.canvas-host canvas').focus()
  await page.keyboard.down('w')
  await page.waitForTimeout(200)
  await page.keyboard.up('w')
  await page.getByLabel('Camera view').selectOption('iso')
  expect(errors).toEqual([])
})
