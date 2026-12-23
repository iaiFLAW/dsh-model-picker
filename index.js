/**
 * dsh-model-picker — minimal Host half.
 *
 * All UI lives in the browser bundle (`client.js`, declared via `dsh.client` in
 * package.json). The Host half performs no LLM calls, no network requests, and
 * stores no credentials. Keeping the official
 * `@deepseek-ai/dsh-client-ui-model-selection` plugin enabled in the profile is
 * intentional: it provides the `modelDirectories` service and the `/model`
 * slash command, while this plugin only shadows its `conversation.input.model`
 * slot entry via a lower `priority` (-1).
 *
 * @module dsh-model-picker
 */

export const name = 'model-picker'

export const inject = []

export function apply() {
  // Intentionally empty: client-side plugin registers itself through window.__ModuleLoader__.
}
