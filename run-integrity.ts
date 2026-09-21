import { runExactMessageIntegrityTests } from './src/tests/ExactMessageIntegrity.test'; runExactMessageIntegrityTests().catch(e => { console.error(e); process.exit(1); });
