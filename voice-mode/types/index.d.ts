export type VoiceMode = 'auto' | 'open' | 'off'

declare module 'claude-code' {
  interface PluginState {
    'voice-mode': { mode: VoiceMode; awaitingOpen: boolean }
  }
}
