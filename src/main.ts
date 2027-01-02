// Entry. `?scene=name` opens one module's debug scene alone; otherwise the game starts.
const scene = new URLSearchParams(location.search).get('scene')
const scenes = import.meta.glob<{ default: (canvas: HTMLCanvasElement, ui: HTMLElement) => Promise<void> }>('./**/*.scene.ts')
const canvas = document.getElementById('view') as HTMLCanvasElement, ui = document.getElementById('ui') as HTMLElement
const at = Object.keys(scenes).find((k) => k.endsWith(`/${scene ?? 'game'}.scene.ts`))
if (at) scenes[at]().then((m) => m.default(canvas, ui)).catch((e) => { console.error(e); ui.textContent = String(e) })
else ui.textContent = `No scene "${scene}". There are: ${Object.keys(scenes).join(', ')}`
