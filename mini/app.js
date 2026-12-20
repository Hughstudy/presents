import { simulatorStore } from './private/offline.js'

App({
  onLaunch() {
    this.offlineCards = simulatorStore(wx)
  },
})
