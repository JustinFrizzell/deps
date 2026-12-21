import { dagreLayout, type LayoutInput } from './dagreLayout'

self.onmessage = ({ data }: MessageEvent<LayoutInput>) => self.postMessage(dagreLayout(data))
