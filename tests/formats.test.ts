import 'fake-indexeddb/auto'
import { expect, test } from 'vitest'
import { listFormats, settingsOnly, updateDevice } from '@/adapters/storage/formats'
import type { Saved } from '@/adapters/pdf/mapping'

test('allow only mapping preferences and reject stale or contaminated device writes', async () => {
  const input: Saved = {
    id:crypto.randomUUID(), name:'Generic', version:1, fields:['date','description','amount'],
    positions:[.02,.2,.6], cuts:[.14,.55], headers:['posted','synthetic merchant','amount'],
    date:'dd/MM/yyyy', reverse:false, wrap:true, skip:0, invert:false,
  }
  const unsafe = {...input, account:'synthetic account', file:new Uint8Array([1]), corrections:['synthetic correction']}
  const clean = await settingsOnly(unsafe)
  expect(JSON.stringify(clean)).not.toMatch(/synthetic|account|file|corrections|headers/)
  const contaminated = {...clean,rows:['synthetic']}
  await expect(updateDevice(input.id,0,contaminated)).rejects.toThrow()
  await updateDevice(input.id,0,clean)
  await expect(updateDevice(input.id,0,clean)).rejects.toThrow('Stale')
  expect(await listFormats()).toEqual([clean])
  await updateDevice(input.id,1)
  expect(await listFormats()).toEqual([])
})
