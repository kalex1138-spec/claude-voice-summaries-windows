import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { VoiceMode } from '../types'

const mode = atom({ plugin: 'voice-mode', key: 'mode' } as const, 'auto' as VoiceMode)
const awaitingOpen = atom({ plugin: 'voice-mode', key: 'awaitingOpen' } as const, false)

const LABELS: Record<VoiceMode, string> = { auto: 'Auto', open: 'On open', off: 'Off' }

async function voice($: EngineInterface, ...args: string[]): Promise<string> {
  const ps = ['powershell.exe', '-NoProfile', '-ExecutionPolicy', 'Bypass']
  const home = (await $.process.run([...ps, '-Command', 'Write-Output $env:USERPROFILE'])).stdout.trim()
  const r = await $.process.run([...ps, '-File', `${home}\\.claude\\voice\\voice.ps1`, ...args])
  return r.stdout.trim()
}

async function syncMode($: EngineInterface): Promise<VoiceMode> {
  const m = (await voice($, 'mode')) as VoiceMode
  if (m === 'auto' || m === 'open' || m === 'off') await update($, mode, () => m)
  return m
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await syncMode($)
    return r
  })

  // A turn just ended: in "On open" mode, play its summary the next time this chat is drawn on screen.
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (!e.agentId) {
      const m = await syncMode($)
      if (m === 'open') await update($, awaitingOpen, () => true)
    }
    return r
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const current = await read($, mode)

    if (current === 'open' && (await read($, awaitingOpen))) {
      await update($, awaitingOpen, () => false)
      const sid = await $.session.id()
      void voice($, 'play-pending', sid)
    }

    const { Box, Button, Text } = $.ui.resolve(e)
    const pick = (m: VoiceMode) => async () => {
      await voice($, m)
      await update($, mode, () => m)
    }

    return (
      <Box flexDirection="row" gap={1}>
        <Text dimColor>Voice:</Text>
        {(['auto', 'open', 'off'] as VoiceMode[]).map(m => (
          <Button
            key={`mode-${m}`}
            label={current === m ? `● ${LABELS[m]}` : LABELS[m]}
            variant={current === m ? 'primary' : 'secondary'}
            dimColor={current !== m}
            onPress={pick(m)}
          />
        ))}
        <Text dimColor>·</Text>
        <Button key="play" label="▶ Play last" dimColor onPress={async () => { void voice($, 'play', await $.session.id()) }} />
        <Button key="stop" label="■ Stop" dimColor onPress={() => { void voice($, 'stop') }} />
      </Box>
    )
  })
}
