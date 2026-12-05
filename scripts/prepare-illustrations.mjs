// Produce small web assets without changing the generated PNG originals.
import { readFile, writeFile } from 'node:fs/promises'
import { URL } from 'node:url'
import { Buffer } from 'node:buffer'
import process from 'node:process'
import { chromium } from '@playwright/test'

const browser = await chromium.launch({
  channel: process.platform === 'win32' ? 'msedge' : undefined,
})
try {
  const page = await browser.newPage()
  for (const name of ['agent', 'profile', 'bell']) {
    const source = new URL(
      `../public/assets/illustrations/imhear-${name}-3d.png`,
      import.meta.url,
    )
    const bytes = await readFile(source)
    // This callback runs in the browser, not the Node process.
    /* global Image, document */
    const dataUrl = await page.evaluate(async (base64) => {
      const image = new Image()
      image.src = `data:image/png;base64,${base64}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 384
      const context = canvas.getContext('2d')
      if (!context) throw new Error('Canvas 2D is unavailable')
      context.drawImage(image, 0, 0, 384, 384)
      return canvas.toDataURL('image/webp', 0.9)
    }, bytes.toString('base64'))
    if (!dataUrl.startsWith('data:image/webp;base64,'))
      throw new Error('WebP export is unavailable')
    const output = Buffer.from(dataUrl.split(',')[1], 'base64')
    await writeFile(
      new URL(
        `../public/assets/illustrations/imhear-${name}-3d.webp`,
        import.meta.url,
      ),
      output,
    )
    process.stdout.write(`${name}: ${bytes.length} → ${output.length} bytes\n`)
  }
} finally {
  await browser.close()
}
