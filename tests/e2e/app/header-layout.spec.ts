import { expect, test } from './fixtures'

for (const width of [
  320, 390, 767, 768, 1024, 1100, 1179, 1180, 1280, 1440, 1920,
]) {
  for (const path of ['/', '/home']) {
    test(`header fills viewport and content stays usable at ${width}px on ${path}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(path, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('main h1').first()).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      const header = await page.locator('.app-header').boundingBox()
      expect(header).not.toBeNull()
      expect(Math.abs(header!.x)).toBeLessThanOrEqual(1)
      expect(Math.abs(header!.width - width)).toBeLessThanOrEqual(1)
      const main = await page.locator('main').boundingBox()
      expect(main!.width).toBeGreaterThanOrEqual(
        Math.min(width, path === '/' ? 760 : 480),
      )
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth,
        ),
      ).toBe(true)
      if (path === '/') {
        const choices = page.getByRole('link', { name: /모드로 시작/ })
        await expect(choices).toHaveCount(2)
        for (const choice of await choices.all()) {
          const box = await choice.boundingBox()
          expect(box!.width).toBeGreaterThanOrEqual(120)
          expect(box!.x).toBeGreaterThanOrEqual(0)
          expect(box!.x + box!.width).toBeLessThanOrEqual(width)
        }
      }
      await page.evaluate(() => window.scrollTo(0, 400))
      expect((await page.locator('.app-header').boundingBox())!.y).toBe(0)
    })
  }
}
