import { test, expect } from '@playwright/test'
test('factory editing, PLC scanning, persistence and graphics', async ({
  page,
}, info) => {
  const errors: string[] = [],
    warnings: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
    if (m.type() === 'warning') warnings.push(m.text())
  })
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('/')
  const run = page.getByRole('button', { name: '运行仿真', exact: true })
  await expect(run).toBeEnabled()
  await expect(page.locator('.asset img')).toHaveCount(12)
  await expect(page.locator('.scene-label')).toHaveText('CV-001')
  await page.screenshot({ path: info.outputPath('studio.png') })
  await page.getByRole('button', { name: '单步运行', exact: true }).click()
  await expect(page.locator('.plcmini strong').nth(1)).toHaveText('1')
  await page.getByLabel('Simulation speed').selectOption('4')
  await page.getByRole('button', { name: '继续仿真', exact: true }).click()
  await expect(page.locator('.telemetry strong').first()).not.toHaveText(
    '0件',
    { timeout: 50000 },
  )
  await page.getByRole('button', { name: '暂停仿真', exact: true }).click()
  let when = await page.locator('.telemetry strong').last().textContent()
  await page.waitForTimeout(300)
  expect(await page.locator('.telemetry strong').last().textContent()).toBe(
    when,
  )
  await page.getByRole('button', { name: '复位仿真', exact: true }).click()
  await expect(page.locator('.telemetry strong').first()).toHaveText('0件')
  await page.getByLabel('搜索设备').fill('滚筒')
  await expect(page.locator('.asset')).toHaveCount(1)
  await page
    .locator('.asset')
    .dragTo(page.locator('.canvas-host'), {
      targetPosition: { x: 170, y: 200 },
    })
  await expect(page.locator('.scenesub small')).toHaveText('15 台设备')
  await page.getByLabel('pos X', { exact: true }).fill('2.25')
  await page.getByLabel('pos X', { exact: true }).press('Enter')
  await expect(page.getByLabel('pos X', { exact: true })).toHaveValue('2.25')
  await page.getByRole('button', { name: '撤销', exact: true }).click()
  await expect(page.getByLabel('pos X', { exact: true })).not.toHaveValue(
    '2.25',
  )
  await page.getByRole('button', { name: '重做', exact: true }).click()
  await expect(page.getByLabel('pos X', { exact: true })).toHaveValue('2.25')
  await page.getByRole('button', { name: '梯形图', exact: true }).click()
  await page.getByRole('button', { name: '网络', exact: true }).click()
  await page.getByLabel('Destination').fill('I0.7')
  await page.getByRole('button', { name: '应用网络' }).click()
  await expect(page.locator('.dialog .bad')).toContainText(
    'Invalid destination',
  )
  await page.getByLabel('Destination').fill('M5.0')
  await page.getByRole('button', { name: '应用网络' }).click()
  await expect(page.locator('.ladwire').last()).toContainText('M5.0')
  await page.getByRole('button', { name: '保存工程', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('保存')
  await page.reload()
  await page.locator('.projectbtn button').click()
  await expect(page.locator('.projectlist')).toContainText('本机工程')
  await page
    .locator('.projectlist button')
    .filter({ hasText: '颜色分拣工作站' })
    .last()
    .click()
  await expect(page.locator('.scenesub small')).toHaveText('15 台设备')
  await page.getByLabel('Camera view').selectOption('top')
  await page.getByRole('button', { name: '设置', exact: true }).click()
  await page.locator('.dialog select').first().selectOption('en')
  await page.getByLabel('Light theme').check()
  await page.getByLabel('Graphics quality').selectOption('low')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(
    page.getByRole('button', { name: 'Run simulation', exact: true }),
  ).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.locator('.canvas-host canvas')).toBeVisible()
  await page.screenshot({ path: info.outputPath('mobile.png') })
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy()
  console.log(
    JSON.stringify({ errors, warnings: [...new Set(warnings)].slice(0, 10) }),
  )
  expect(errors).toEqual([])
})
