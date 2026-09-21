import { runRestartSafetyTests } from './src/tests/RestartSafety.test'; runRestartSafetyTests().catch(e => { console.error(e); process.exit(1); });
