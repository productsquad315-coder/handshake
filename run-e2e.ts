import { runE2ETests } from './src/tests/e2e/HandshakeLifecycle.test';

runE2ETests().then(() => {
  console.log('Done.');
  process.exit(0);
}).catch(e => {
  console.error(e);
  process.exit(1);
});
