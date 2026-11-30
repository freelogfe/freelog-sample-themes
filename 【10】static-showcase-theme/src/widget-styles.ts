// Rewrite only leading document roots in a selector list. Commas inside
// attributes, escaped names and functional pseudo-classes stay in their selector.
function localSelectors(text: string, root: string): string {
  let depth = 0
  let start = 0
  const selectors: string[] = []
  const localRoot = (selector: string) => selector.replace(
    /^(\s*)(?:html:root|html|:root)(?=$|[\s.#[:>+~])((?:\s*>\s*|\s+)body(?=$|[\s.#[:>+~]))?/i,
    (_, space: string, body: string | undefined) => space + root + (body || '').replace(/body$/i, 'micro-app-body'),
  )
  for (const token of text.matchAll(/\\[\s\S]|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|[[\](),]/g)) {
    if (token[0] === '[' || token[0] === '(') depth++
    else if (token[0] === ']' || token[0] === ')') depth--
    else if (token[0] === ',' && !depth) {
      selectors.push(localRoot(text.slice(start, token.index)))
      start = token.index! + 1
    }
  }
  selectors.push(localRoot(text.slice(start)))
  return selectors.join(',')
}

function localDimensions(style: CSSStyleDeclaration) {
  for (const name of Array.from(style)) {
    const value = style.getPropertyValue(name)
    // Leave strings, escapes and URL-bearing values to the browser unchanged.
    if (/["'\\]|url\s*\(/i.test(value)) continue
    const localized = value.replace(
      /(?<![\w.#-])(-?(?:\d*\.?\d+)(?:e[+-]?\d+)?)v(w|h|min|max)\b(?!-)/gi,
      (_, number: string, axis: string) => number + 'cq' + axis.toLowerCase(),
    )
    if (localized !== value) style.setProperty(name, localized, style.getPropertyPriority(name))
  }
}

function localRules(group: CSSStyleSheet | CSSGroupingRule, root: string, useContainers: boolean) {
  for (const [index, rule] of Array.from(group.cssRules).entries()) {
    if (rule.type === CSSRule.STYLE_RULE) {
      const styleRule = rule as CSSStyleRule
      const selector = localSelectors(styleRule.selectorText, root)
      if (selector !== styleRule.selectorText) styleRule.selectorText = selector
    }
    if (useContainers && 'style' in rule) localDimensions(rule.style as CSSStyleDeclaration)
    if ('cssRules' in rule) localRules(rule as CSSGroupingRule, root, useContainers)

    if (!useContainers || rule.type !== CSSRule.MEDIA_RULE) continue
    const media = rule as CSSMediaRule
    // Pointer, print, compound conditions and other media still use browser semantics.
    if (!/^\((?:min|max)-width:\s*\d+(?:\.\d+)?px\)$/i.test(media.conditionText)) continue
    const contents = Array.from(media.cssRules, child => child.cssText).join('\n')
    group.insertRule('@container freelog-widget-viewport ' + media.conditionText + '{' + contents + '}', index)
    group.deleteRule(index + 1)
  }
}

export function localizeWidgetStyles(app: HTMLElement, { fitToContainer = true } = {}): void {
  const name = app.getAttribute('name')
  if (!name) return
  const root = app.localName + '[name="' + CSS.escape(name) + '"]'
  const useContainers = fitToContainer && CSS.supports('container-type', 'size') && CSS.supports('width', '1cqw')
  for (const style of app.querySelectorAll('style')) {
    if (style.sheet && style.closest(app.localName) === app) localRules(style.sheet, root, useContainers)
  }
}
