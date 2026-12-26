import { test, expect } from '@playwright/test'
test('4K viewport, quality levels and sustained rendering', async ({
  page,
}, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 3840, height: 2160 })
  await page.goto('/')
  await expect(
    page.getByRole('button', { name: '运行仿真', exact: true }),
  ).toBeEnabled()
  await page.getByRole('button', { name: '运行仿真', exact: true }).click()
  const gpu = await page
    .locator('.canvas-host canvas')
    .evaluate((node: HTMLCanvasElement) => {
      const gl = node.getContext('webgl2')!,
        ext = gl.getExtension('WEBGL_debug_renderer_info')
      return {
        renderer: ext
          ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
          : gl.getParameter(gl.RENDERER),
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        dpr: devicePixelRatio,
      }
    })
  const samples = []
  for (const quality of ['high', 'low', 'medium', 'ultra']) {
    await page.getByRole('button', { name: '设置', exact: true }).click()
    await page.getByLabel('画面质量').selectOption(quality)
    await page.getByRole('button', { name: 'Close' }).click()
    await page.waitForTimeout(1700)
    const frames = []
    for (let n = 0; n < 4; n++) {
      await page.waitForTimeout(1250)
      frames.push(
        await page
          .locator('.statusbar span')
          .filter({ hasText: 'FPS' })
          .innerText(),
      )
    }
    samples.push({
      quality,
      frames,
      calls: await page.locator('.canvas-host').getAttribute('data-draw-calls'),
      triangles: await page
        .locator('.canvas-host')
        .getAttribute('data-triangles'),
    })
  }
  const report = { viewport: [3840, 2160], gpu, samples, errors }
  console.log('PERFORMANCE', JSON.stringify(report))
  await info.attach('performance.json', {
    body: JSON.stringify(report, null, 2),
    contentType: 'application/json',
  })
  expect(errors).toEqual([])
  await expect(page.locator('.telemetry strong').first()).not.toHaveText('0件')
})
