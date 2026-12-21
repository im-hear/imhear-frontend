// Collect once at the user's request, so prices and their timestamps stay together.
export function collectPageNarration(root: HTMLElement): string[] {
  const fragments: string[] = []
  const blocks =
    /^(H[1-6]|P|DIV|SECTION|ARTICLE|LI|DT|DD|TR|TD|TH|LABEL|BUTTON|SUMMARY|BR)$/
  function visit(node: Node) {
    if (node.nodeType === Node.TEXT_NODE) {
      fragments.push((node.textContent ?? '').replace(/\s+/g, ' '))
      return
    }
    if (!(node instanceof Element)) return
    if (
      node.matches(
        '[hidden], [aria-hidden="true"], .sr-only, [data-read-exclude], .assist-navigation, script, style, template, noscript, input, textarea',
      )
    )
      return
    const style = getComputedStyle(node)
    if (
      style.display === 'none' ||
      style.visibility === 'hidden' ||
      style.visibility === 'collapse'
    )
      return
    const boundary = blocks.test(node.tagName)
    if (boundary) fragments.push('\n')
    if (node instanceof HTMLImageElement) {
      fragments.push(node.alt)
    } else if (node instanceof SVGElement) {
      fragments.push(node.getAttribute('aria-label') ?? '')
    } else if (node instanceof HTMLSelectElement) {
      fragments.push(node.selectedOptions[0]?.textContent ?? '')
    } else if (node instanceof HTMLDetailsElement && !node.open) {
      const summary = node.querySelector(':scope > summary')
      if (summary) visit(summary)
    } else {
      node.childNodes.forEach(visit)
    }
    if (boundary) fragments.push('\n')
  }
  visit(root)
  return fragments
    .join('')
    .split('\n')
    .map((text) => text.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
}

export function splitPageNarration(
  blocks: string[],
  maxLength = 220,
): string[] {
  if (!Number.isInteger(maxLength) || maxLength < 1)
    throw new RangeError('Speech chunk length must be positive')
  const chunks: string[] = []
  for (const block of blocks) {
    let rest = block.trim()
    while (rest.length > maxLength) {
      const head = rest.slice(0, maxLength)
      const boundary = Math.max(
        head.lastIndexOf(' '),
        head.lastIndexOf('.'),
        head.lastIndexOf('。'),
      )
      const end = boundary >= maxLength / 2 ? boundary + 1 : maxLength
      chunks.push(rest.slice(0, end).trim())
      rest = rest.slice(end).trim()
    }
    if (rest) chunks.push(rest)
  }
  return chunks
}
