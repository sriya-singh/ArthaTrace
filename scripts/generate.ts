import { mkdir, writeFile } from 'node:fs/promises'
import { statement } from './statement.ts'

await mkdir('public/demo', { recursive: true })
for (const layout of ['split','signed'] as const) {
  await writeFile('public/demo/' + layout + '.pdf', await statement(layout))
}
