import {snapshot} from '../domain/inflation'
import {reviewedReleases} from '@/domain/economicContext'

// Optional build-time content. No remote lookup or personal context is involved.
const files=import.meta.glob('./events/*.json',{eager:true,import:'default'})
export const releases=reviewedReleases(Object.values(files).flat())

const feeds=import.meta.glob('./inflation.json',{eager:true,import:'default'})
export const feed=snapshot.safeParse(feeds['./inflation.json']).data
