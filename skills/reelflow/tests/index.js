'use strict';

/**
 * Điểm vào CJS cho thư mục tests/ để lệnh `node --test tests/` chạy đủ bộ kiểm thử ESM trên Node 22+.
 */
const testFiles = [
  './workflow-engine.test.mjs',
  './motion-model.test.mjs',
  './manifest-brand.test.mjs',
  './provider-driver.test.mjs',
  './storage-protocol.test.mjs'
];

Promise.all(testFiles.map((file) => import(file))).catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
