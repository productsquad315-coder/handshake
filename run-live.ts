import { runLiveValidation } from './src/tests/live/RunLiveValidation'; runLiveValidation().catch(e => { console.error(e); process.exit(1); });
