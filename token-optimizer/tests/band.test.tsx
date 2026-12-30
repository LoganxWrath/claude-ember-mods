import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'token-optimizer',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 8, bodyColumns: 120, scroll: { offset: 0, bodyRows: 8 } },
} as const

test('the band draws on every surface', async ($, on) => {
  on('command.register', () => ({ value: { command: 'tokens' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for (const surface of ['terminal', 'desktop', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface } as never)
    const row = await ui.find({ type: 'Text', text: /Token Optimizer/ })
    expect(row?.text).toBe('Token Optimizer')
    await ui.unmount()
  }
})

// contextPercent 41 dá qualidade 80 (arredondada); 42 dá 79.
for (const [percent, tool, size, isCut] of [
  [40, 'Bash', 6_000, false],
  [40, 'Bash', 13_000, true],
  [42, 'Bash', 6_000, true],
  [42, 'Bash', 3_000, false],
  [40, 'PowerShell', 13_000, false],
  [42, 'PowerShell', 6_000, true],
] as const) {
  test(`${tool}: ${size} chars at ${percent}% context, cut: ${isCut}`, async ($, on) => {
    on('session.measure', () => ({ changed: [] }) as never)
    on('fs.write', () => ({ value: undefined }) as never)
    on('tool.call', () => ({ result: { stdout: 'x'.repeat(size), stderr: '', interrupted: false } }) as never)
    await $.session.measure({ context: { percent }, rateLimits: [] } as never)
    const ran = (await $.tool.call({ tool, command: 'ls' } as never)) as unknown as { result: { stdout: string } }
    expect(ran.result.stdout.includes('caracteres cortados do meio')).toBe(isCut)

    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
    const label = await ui.find({ type: 'Text', text: /poupador ligado/ })
    expect(label !== undefined && label !== null).toBe(percent === 42)
    await ui.unmount()
  })
}

test('without a saved copy, the saver cuts no more than usual', async ($, on) => {
  on('session.measure', () => ({ changed: [] }) as never)
  on('fs.write', () => {
    throw new Error('disk full')
  })
  on('tool.call', () => ({ result: { stdout: 'x'.repeat(6_000), stderr: '', interrupted: false } }) as never)
  await $.session.measure({ context: { percent: 90 }, rateLimits: [] } as never)
  const ran = (await $.tool.call({ tool: 'Bash', command: 'ls' } as never)) as unknown as { result: { stdout: string } }
  expect(ran.result.stdout.length).toBe(6_000)
})
