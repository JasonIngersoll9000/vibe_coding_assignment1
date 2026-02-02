/**
 * Test Suite for Cache System
 * 
 * Run with: npx ts-node cache.test.ts
 */

import {
  Cache,
  CacheConfig,
  MemoryAdapter,
  LocalStorageAdapter,
  FileSystemAdapter,
  createMemoryCache,
} from './cache';

// ============================================================================
// Test Utilities
// ============================================================================

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

let passedTests = 0;
let failedTests = 0;

async function runTest(name: string, testFn: () => Promise<void> | void): Promise<void> {
  try {
    await testFn();
    console.log(`✓ ${name}`);
    passedTests++;
  } catch (error) {
    console.error(`✗ ${name}`);
    console.error(`  Error: ${error instanceof Error ? error.message : error}`);
    failedTests++;
  }
}

// ============================================================================
// Basic Operations Tests
// ============================================================================

async function testBasicSetAndGet(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  cache.set('key1', 'value1');
  const result = cache.get('key1');
  
  assert(result === 'value1', 'Should retrieve the correct value');
  cache.destroy();
}

async function testGetNonExistent(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  const result = cache.get('nonexistent');
  
  assert(result === undefined, 'Should return undefined for non-existent key');
  cache.destroy();
}

async function testHas(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  cache.set('exists', 'value');
  
  assert(cache.has('exists') === true, 'has() should return true for existing key');
  assert(cache.has('missing') === false, 'has() should return false for missing key');
  cache.destroy();
}

async function testDelete(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  cache.set('key1', 'value1');
  const deleted = cache.delete('key1');
  const result = cache.get('key1');
  
  assert(deleted === true, 'delete() should return true for existing key');
  assert(result === undefined, 'Deleted key should not be retrievable');
  assert(cache.delete('nonexistent') === false, 'delete() should return false for missing key');
  cache.destroy();
}

async function testClear(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  cache.set('key1', 'value1');
  cache.set('key2', 'value2');
  cache.set('key3', 'value3');
  
  cache.clear();
  
  assert(cache.size === 0, 'Cache should be empty after clear');
  assert(cache.get('key1') === undefined, 'All keys should be removed');
  cache.destroy();
}

async function testUpdateExistingKey(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  cache.set('key1', 'original');
  cache.set('key1', 'updated');
  
  assert(cache.get('key1') === 'updated', 'Should update existing key value');
  assert(cache.size === 1, 'Size should not increase for update');
  cache.destroy();
}

// ============================================================================
// LRU Eviction Tests
// ============================================================================

async function testLRUEviction(): Promise<void> {
  const cache = new Cache<number>({ maxSize: 3 });
  
  cache.set('a', 1);
  cache.set('b', 2);
  cache.set('c', 3);
  // Cache is now full: [c, b, a] (head to tail)
  
  cache.set('d', 4);
  // 'a' should be evicted: [d, c, b]
  
  assert(cache.get('a') === undefined, 'Least recently used key should be evicted');
  assert(cache.get('b') === 2, 'Other keys should remain');
  assert(cache.get('c') === 3, 'Other keys should remain');
  assert(cache.get('d') === 4, 'New key should be present');
  cache.destroy();
}

async function testLRUAccessOrder(): Promise<void> {
  const cache = new Cache<number>({ maxSize: 3 });
  
  cache.set('a', 1);
  cache.set('b', 2);
  cache.set('c', 3);
  
  // Access 'a' to make it recently used
  cache.get('a');
  // Order is now: [a, c, b] (head to tail)
  
  cache.set('d', 4);
  // 'b' should be evicted: [d, a, c]
  
  assert(cache.get('b') === undefined, 'Least recently accessed should be evicted');
  assert(cache.get('a') === 1, 'Recently accessed key should remain');
  cache.destroy();
}

async function testEvictionStats(): Promise<void> {
  const cache = new Cache<number>({ maxSize: 2 });
  
  cache.set('a', 1);
  cache.set('b', 2);
  cache.set('c', 3); // Evicts 'a'
  cache.set('d', 4); // Evicts 'b'
  
  const stats = cache.stats();
  assert(stats.evictions === 2, 'Should track eviction count');
  cache.destroy();
}

// ============================================================================
// TTL Tests
// ============================================================================

async function testTTLExpiration(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10, defaultTTL: 100 });
  
  cache.set('short-lived', 'value');
  
  // Immediately available
  assert(cache.get('short-lived') === 'value', 'Should be available before expiry');
  
  // Wait for expiration
  await sleep(150);
  
  assert(cache.get('short-lived') === undefined, 'Should be undefined after TTL expires');
  cache.destroy();
}

async function testCustomTTLPerEntry(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10, defaultTTL: 1000 });
  
  cache.set('default-ttl', 'value1');
  cache.set('short-ttl', 'value2', { ttl: 50 });
  cache.set('no-ttl', 'value3', { ttl: 0 });
  
  await sleep(100);
  
  assert(cache.get('short-ttl') === undefined, 'Short TTL should expire');
  assert(cache.get('default-ttl') === 'value1', 'Default TTL should still be valid');
  assert(cache.get('no-ttl') === 'value3', 'No TTL should never expire');
  cache.destroy();
}

async function testGetTTL(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  cache.set('with-ttl', 'value', { ttl: 1000 });
  cache.set('no-ttl', 'value', { ttl: 0 });
  
  const ttl = cache.getTTL('with-ttl');
  assert(ttl !== undefined && ttl !== null && ttl > 0 && ttl <= 1000, 
    `TTL should be between 0 and 1000, got ${ttl}`);
  assert(cache.getTTL('no-ttl') === null, 'Should return null for no expiry');
  assert(cache.getTTL('missing') === undefined, 'Should return undefined for missing key');
  cache.destroy();
}

async function testTouch(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10, defaultTTL: 100 });
  
  cache.set('key', 'value');
  
  await sleep(60);
  
  // Touch to reset TTL
  const touched = cache.touch('key', 200);
  assert(touched === true, 'touch() should return true for existing key');
  
  await sleep(60);
  
  // Should still be valid because we extended TTL
  assert(cache.get('key') === 'value', 'Should be valid after touch');
  
  assert(cache.touch('missing') === false, 'touch() should return false for missing key');
  cache.destroy();
}

async function testExpirationStats(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10, defaultTTL: 50 });
  
  cache.set('expires', 'value');
  
  await sleep(100);
  
  cache.get('expires'); // Triggers expiration check
  
  const stats = cache.stats();
  assert(stats.expirations >= 1, 'Should track expiration count');
  cache.destroy();
}

// ============================================================================
// Statistics Tests
// ============================================================================

async function testHitMissStats(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  cache.set('exists', 'value');
  
  cache.get('exists'); // Hit
  cache.get('exists'); // Hit
  cache.get('missing'); // Miss
  
  const stats = cache.stats();
  assert(stats.hits === 2, 'Should track hits');
  assert(stats.misses === 1, 'Should track misses');
  assert(Math.abs(stats.hitRate - 66.67) < 1, 'Hit rate should be ~66.67%');
  cache.destroy();
}

async function testStatsComprehensive(): Promise<void> {
  const cache = new Cache<number>({ maxSize: 3 });
  
  cache.set('a', 1);
  cache.set('b', 2);
  cache.set('c', 3);
  
  const stats = cache.stats();
  
  assert(stats.size === 3, 'Should report correct size');
  assert(stats.maxSize === 3, 'Should report correct maxSize');
  assert(stats.oldestEntryAge !== null, 'Should report oldest entry age');
  cache.destroy();
}

// ============================================================================
// Persistence Tests
// ============================================================================

async function testMemoryAdapterPersistence(): Promise<void> {
  const adapter = new MemoryAdapter();
  
  // Create cache with persistence
  const cache1 = new Cache<string>({
    maxSize: 10,
    persistence: adapter,
    name: 'test-cache',
  });
  
  cache1.set('key1', 'value1');
  cache1.set('key2', 'value2');
  cache1.persist();
  cache1.destroy();
  
  // Create new cache instance that loads from persistence
  const cache2 = new Cache<string>({
    maxSize: 10,
    persistence: adapter,
    name: 'test-cache',
  });
  
  assert(cache2.get('key1') === 'value1', 'Should restore key1 from persistence');
  assert(cache2.get('key2') === 'value2', 'Should restore key2 from persistence');
  cache2.destroy();
}

async function testPersistencePreservesLRUOrder(): Promise<void> {
  const adapter = new MemoryAdapter();
  
  const cache1 = new Cache<number>({
    maxSize: 3,
    persistence: adapter,
    name: 'lru-test',
  });
  
  cache1.set('a', 1);
  cache1.set('b', 2);
  cache1.set('c', 3);
  cache1.get('a'); // Make 'a' most recently used
  cache1.persist();
  cache1.destroy();
  
  const cache2 = new Cache<number>({
    maxSize: 3,
    persistence: adapter,
    name: 'lru-test',
  });
  
  // Add new entry, which should evict least recently used
  cache2.set('d', 4);
  
  // 'b' should have been evicted (it was LRU before persistence)
  const keys = cache2.keys();
  assert(!keys.includes('b'), 'LRU order should be preserved after persistence');
  assert(keys.includes('a'), 'Most recently used should be preserved');
  cache2.destroy();
}

async function testPersistenceSkipsExpiredEntries(): Promise<void> {
  const adapter = new MemoryAdapter();
  
  const cache1 = new Cache<string>({
    maxSize: 10,
    persistence: adapter,
    name: 'ttl-test',
    defaultTTL: 50,
  });
  
  cache1.set('expires', 'value');
  cache1.persist();
  cache1.destroy();
  
  await sleep(100);
  
  const cache2 = new Cache<string>({
    maxSize: 10,
    persistence: adapter,
    name: 'ttl-test',
  });
  
  assert(cache2.get('expires') === undefined, 
    'Expired entries should not be restored from persistence');
  cache2.destroy();
}

// ============================================================================
// Edge Cases Tests
// ============================================================================

async function testEmptyCache(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10 });
  
  assert(cache.size === 0, 'New cache should be empty');
  assert(cache.keys().length === 0, 'keys() should return empty array');
  assert(cache.entries().length === 0, 'entries() should return empty array');
  
  const stats = cache.stats();
  assert(stats.hitRate === 0, 'Hit rate should be 0 with no requests');
  cache.destroy();
}

async function testMaxSizeOne(): Promise<void> {
  const cache = new Cache<number>({ maxSize: 1 });
  
  cache.set('a', 1);
  assert(cache.get('a') === 1, 'Should store one entry');
  
  cache.set('b', 2);
  assert(cache.get('a') === undefined, 'First entry should be evicted');
  assert(cache.get('b') === 2, 'New entry should be present');
  cache.destroy();
}

async function testComplexValueTypes(): Promise<void> {
  interface User {
    id: number;
    name: string;
    roles: string[];
  }
  
  const cache = new Cache<User>({ maxSize: 10 });
  
  const user: User = { id: 1, name: 'John', roles: ['admin', 'user'] };
  cache.set('user:1', user);
  
  const retrieved = cache.get('user:1');
  assert(retrieved !== undefined, 'Should retrieve complex object');
  assert(retrieved!.id === 1, 'Should preserve object properties');
  assert(retrieved!.roles.length === 2, 'Should preserve arrays');
  cache.destroy();
}

async function testInvalidConfig(): Promise<void> {
  let threw = false;
  try {
    new Cache<string>({ maxSize: 0 });
  } catch {
    threw = true;
  }
  assert(threw, 'Should throw for maxSize of 0');
  
  threw = false;
  try {
    new Cache<string>({ maxSize: -1 });
  } catch {
    threw = true;
  }
  assert(threw, 'Should throw for negative maxSize');
}

async function testCleanupInterval(): Promise<void> {
  const cache = new Cache<string>({
    maxSize: 10,
    defaultTTL: 50,
    cleanupInterval: 30,
  });
  
  cache.set('expires', 'value');
  
  // Let cleanup run
  await sleep(150);
  
  const stats = cache.stats();
  assert(stats.expirations >= 1, 'Cleanup should remove expired entries');
  cache.destroy();
}

async function testManualCleanup(): Promise<void> {
  const cache = new Cache<string>({ maxSize: 10, defaultTTL: 50 });
  
  cache.set('a', '1');
  cache.set('b', '2');
  cache.set('c', '3');
  
  await sleep(100);
  
  const removed = cache.cleanup();
  
  assert(removed === 3, 'cleanup() should return number of entries removed');
  assert(cache.size === 0, 'All entries should be removed');
  cache.destroy();
}

// ============================================================================
// Run All Tests
// ============================================================================

async function runAllTests(): Promise<void> {
  console.log('='.repeat(60));
  console.log('Running Cache System Tests');
  console.log('='.repeat(60));
  console.log();
  
  console.log('--- Basic Operations ---');
  await runTest('set and get', testBasicSetAndGet);
  await runTest('get non-existent key', testGetNonExistent);
  await runTest('has method', testHas);
  await runTest('delete method', testDelete);
  await runTest('clear method', testClear);
  await runTest('update existing key', testUpdateExistingKey);
  console.log();
  
  console.log('--- LRU Eviction ---');
  await runTest('LRU eviction', testLRUEviction);
  await runTest('LRU access order', testLRUAccessOrder);
  await runTest('eviction stats', testEvictionStats);
  console.log();
  
  console.log('--- TTL ---');
  await runTest('TTL expiration', testTTLExpiration);
  await runTest('custom TTL per entry', testCustomTTLPerEntry);
  await runTest('getTTL method', testGetTTL);
  await runTest('touch method', testTouch);
  await runTest('expiration stats', testExpirationStats);
  console.log();
  
  console.log('--- Statistics ---');
  await runTest('hit/miss stats', testHitMissStats);
  await runTest('comprehensive stats', testStatsComprehensive);
  console.log();
  
  console.log('--- Persistence ---');
  await runTest('memory adapter persistence', testMemoryAdapterPersistence);
  await runTest('persistence preserves LRU order', testPersistencePreservesLRUOrder);
  await runTest('persistence skips expired entries', testPersistenceSkipsExpiredEntries);
  console.log();
  
  console.log('--- Edge Cases ---');
  await runTest('empty cache', testEmptyCache);
  await runTest('maxSize of 1', testMaxSizeOne);
  await runTest('complex value types', testComplexValueTypes);
  await runTest('invalid config', testInvalidConfig);
  await runTest('cleanup interval', testCleanupInterval);
  await runTest('manual cleanup', testManualCleanup);
  
  console.log();
  console.log('='.repeat(60));
  console.log(`Results: ${passedTests} passed, ${failedTests} failed`);
  console.log('='.repeat(60));
  
  if (failedTests > 0) {
    process.exit(1);
  }
}

// Run tests
runAllTests().catch(console.error);
