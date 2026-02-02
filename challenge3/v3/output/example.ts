/**
 * Example Usage of the Cache System
 * 
 * This file demonstrates all the features of the caching system.
 * Run with: npx ts-node src/example.ts
 */

import {
  Cache,
  MemoryAdapter,
  FileSystemAdapter,
  createMemoryCache,
  createNodeCache,
} from './cache';

// ============================================================================
// Example 1: Basic Usage
// ============================================================================

console.log('=== Example 1: Basic Usage ===\n');

const basicCache = new Cache<string>({
  maxSize: 100,
  defaultTTL: 60000, // 1 minute
});

// Set values
basicCache.set('user:123', 'John Doe');
basicCache.set('user:456', 'Jane Smith');

// Get values
console.log('user:123:', basicCache.get('user:123')); // 'John Doe'
console.log('user:789:', basicCache.get('user:789')); // undefined

// Check existence
console.log('has user:123:', basicCache.has('user:123')); // true

// Delete
basicCache.delete('user:456');
console.log('has user:456 after delete:', basicCache.has('user:456')); // false

basicCache.destroy();

// ============================================================================
// Example 2: Complex Objects
// ============================================================================

console.log('\n=== Example 2: Complex Objects ===\n');

interface UserProfile {
  id: number;
  name: string;
  email: string;
  preferences: {
    theme: 'light' | 'dark';
    notifications: boolean;
  };
}

const userCache = new Cache<UserProfile>({
  maxSize: 1000,
  defaultTTL: 300000, // 5 minutes
});

userCache.set('profile:1', {
  id: 1,
  name: 'Alice',
  email: 'alice@example.com',
  preferences: {
    theme: 'dark',
    notifications: true,
  },
});

const profile = userCache.get('profile:1');
console.log('Retrieved profile:', profile);
console.log('Theme preference:', profile?.preferences.theme);

userCache.destroy();

// ============================================================================
// Example 3: LRU Eviction in Action
// ============================================================================

console.log('\n=== Example 3: LRU Eviction ===\n');

const smallCache = new Cache<number>({
  maxSize: 3,
});

console.log('Adding entries a, b, c...');
smallCache.set('a', 1);
smallCache.set('b', 2);
smallCache.set('c', 3);
console.log('Current keys:', smallCache.keys()); // ['c', 'b', 'a']

console.log('\nAccessing "a" to make it recently used...');
smallCache.get('a');
console.log('Current keys (ordered by recency):', smallCache.keys()); // ['a', 'c', 'b']

console.log('\nAdding "d" - this will evict "b" (least recently used)...');
smallCache.set('d', 4);
console.log('Current keys:', smallCache.keys()); // ['d', 'a', 'c']
console.log('Is "b" still present?', smallCache.has('b')); // false

console.log('\nStats:', smallCache.stats());

smallCache.destroy();

// ============================================================================
// Example 4: TTL (Time-to-Live)
// ============================================================================

console.log('\n=== Example 4: TTL Demonstration ===\n');

const ttlCache = new Cache<string>({
  maxSize: 100,
  defaultTTL: 2000, // 2 seconds default
});

// Default TTL
ttlCache.set('default-ttl', 'expires in 2 seconds');

// Custom TTL per entry
ttlCache.set('short-ttl', 'expires in 1 second', { ttl: 1000 });
ttlCache.set('no-expiry', 'never expires', { ttl: 0 });

console.log('Initial state:');
console.log('  default-ttl:', ttlCache.get('default-ttl'));
console.log('  short-ttl:', ttlCache.get('short-ttl'));
console.log('  no-expiry:', ttlCache.get('no-expiry'));
console.log('  TTL of default-ttl:', ttlCache.getTTL('default-ttl'), 'ms');

// Using setTimeout to simulate async wait
setTimeout(() => {
  console.log('\nAfter 1.5 seconds:');
  console.log('  default-ttl:', ttlCache.get('default-ttl')); // still valid
  console.log('  short-ttl:', ttlCache.get('short-ttl')); // expired
  console.log('  no-expiry:', ttlCache.get('no-expiry')); // still valid

  setTimeout(() => {
    console.log('\nAfter 2.5 seconds total:');
    console.log('  default-ttl:', ttlCache.get('default-ttl')); // expired
    console.log('  no-expiry:', ttlCache.get('no-expiry')); // still valid

    ttlCache.destroy();
    runRemainingExamples();
  }, 1000);
}, 1500);

function runRemainingExamples() {
// ============================================================================
// Example 5: Persistence with File System
// ============================================================================

console.log('\n=== Example 5: Persistence ===\n');

const adapter = new MemoryAdapter(); // Using memory adapter for demo

// Create cache and add data
const persistentCache1 = new Cache<{ score: number; level: number }>({
  maxSize: 100,
  persistence: adapter,
  name: 'game-save',
});

persistentCache1.set('player:1', { score: 1500, level: 5 });
persistentCache1.set('player:2', { score: 2300, level: 7 });

console.log('Saved player data');
console.log('player:1:', persistentCache1.get('player:1'));
persistentCache1.persist(); // Explicit persist (also happens automatically on set)
persistentCache1.destroy();

// Simulate application restart by creating new cache instance
console.log('\n--- Simulating application restart ---\n');

const persistentCache2 = new Cache<{ score: number; level: number }>({
  maxSize: 100,
  persistence: adapter,
  name: 'game-save',
});

console.log('Loaded from persistence:');
console.log('player:1:', persistentCache2.get('player:1'));
console.log('player:2:', persistentCache2.get('player:2'));

persistentCache2.destroy();

// ============================================================================
// Example 6: Statistics Tracking
// ============================================================================

console.log('\n=== Example 6: Statistics ===\n');

const statsCache = new Cache<string>({
  maxSize: 5,
});

// Perform various operations
statsCache.set('a', '1');
statsCache.set('b', '2');
statsCache.set('c', '3');

statsCache.get('a'); // hit
statsCache.get('a'); // hit
statsCache.get('b'); // hit
statsCache.get('x'); // miss
statsCache.get('y'); // miss

// Trigger evictions
statsCache.set('d', '4');
statsCache.set('e', '5');
statsCache.set('f', '6'); // evicts 'c'
statsCache.set('g', '7'); // evicts 'b'

const stats = statsCache.stats();
console.log('Cache Statistics:');
console.log('  Size:', stats.size, '/', stats.maxSize);
console.log('  Hits:', stats.hits);
console.log('  Misses:', stats.misses);
console.log('  Hit Rate:', stats.hitRate.toFixed(2) + '%');
console.log('  Evictions:', stats.evictions);
console.log('  Expirations:', stats.expirations);
console.log('  Oldest Entry Age:', stats.oldestEntryAge, 'ms');

statsCache.destroy();

// ============================================================================
// Example 7: Factory Functions
// ============================================================================

console.log('\n=== Example 7: Factory Functions ===\n');

// Simple in-memory cache (no persistence)
const memoryCache2 = createMemoryCache<string>({
  maxSize: 50,
  defaultTTL: 60000,
});

memoryCache2.set('temp', 'data');
console.log('Memory cache:', memoryCache2.get('temp'));
memoryCache2.destroy();

// For Node.js with file system persistence (commented out for demo):
// const nodeCache = createNodeCache<string>(
//   { maxSize: 100, defaultTTL: 300000 },
//   './my-cache-dir'
// );

console.log('\n=== All Examples Complete ===\n');
}
