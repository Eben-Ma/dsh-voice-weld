/** Registers the voice-weld slots: composer mic control + settings section. */
import type { Context } from '@deepseek-ai/cordis'
// Type-only Context merges: make ctx.slots and the target slot
// declarations visible (settings.section, conversation.input.right, the
// SessionStandardProps useInput/inputActions merge).
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import { VoiceInputButton } from './VoiceInputButton.tsx'
import { VoiceSettingsSection } from './VoiceSettingsSection.tsx'

/** Services required by this plugin. */
export const inject = ['slots']

/**
 * Register the composer mic control and the settings section, each once its
 * slot declaration is on the ledger. The UI is Chinese-only (like the ASR
 * tuning), so it deliberately carries no half-wired locale dictionaries.
 * @param ctx - client root context.
 */
/** 槽位注册失败时停在本插件里，避免把异常抛进整页插件加载。 */
function guard(run: () => () => void): () => () => void {
  return () => {
    try {
      return run()
    } catch (error) {
      console.error('[dsh-voice-weld] voice UI registration failed; other plugins keep running', error)
      return () => {}
    }
  }
}

export function apply(ctx: Context): void {
  try {
    ctx.slots.inject('conversation.input.right', guard(() => ctx.slots.register({
      name: 'conversation.input.right',
      id: 'voice-weld',
      order: 30,
    }, VoiceInputButton)))

    ctx.slots.inject('settings.section', guard(() => ctx.slots.register({
      name: 'settings.section',
      id: 'voice-weld',
      order: 100,
      label: '语音输入（百炼）',
    }, VoiceSettingsSection)))
  } catch (error) {
    console.error('[dsh-voice-weld] voice UI failed to start; other plugins keep running', error)
  }
}
