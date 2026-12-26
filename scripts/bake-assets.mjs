// Run the Vite development server first. This creates the shipped previews and original GLB.
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await chromium.launch({
  executablePath:
    process.env.SFS_CHROME || (existsSync(chrome) ? chrome : undefined),
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage()
  await page.goto('http://127.0.0.1:5173/favicon.svg').catch(() => {})
  await page.goto('http://127.0.0.1:5173')
  await page.waitForLoadState('domcontentloaded')
  const assets = await page.evaluate(async () => {
    const { thumb } = await import('/src/render/view.ts'),
      { catalog } = await import('/src/core/catalog.ts')
    const { model } = await import('/src/render/models.ts'),
      { GLTFExporter } =
        await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js')
    const previews = Object.fromEntries(
      catalog.map((c) => [c.kind, thumb(c.kind).split(',')[1]]),
    )
    const glb = await new GLTFExporter().parseAsync(model('cabinet'), {
      binary: true,
    })
    let bytes = new Uint8Array(glb),
      str = ''
    for (let i = 0; i < bytes.length; i++) str += String.fromCharCode(bytes[i])
    return { previews, glb: btoa(str) }
  })
  await mkdir('public/previews', { recursive: true })
  await mkdir('public/models', { recursive: true })
  for (const [k, v] of Object.entries(assets.previews))
    await writeFile('public/previews/' + k + '.png', Buffer.from(v, 'base64'))
  await writeFile(
    'public/models/control-cabinet.glb',
    Buffer.from(assets.glb, 'base64'),
  )
  console.log(
    'Baked',
    Object.keys(assets.previews).length,
    'previews and control-cabinet.glb',
  )
} finally {
  await browser.close()
}
