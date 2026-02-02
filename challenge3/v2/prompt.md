I repeated using my prompt template:

You are an expert software developer specializing in TypeScript and system design. Your goal is to write clean, well-structured, production-ready code for a caching system.

Maintain a technical and precise tone.

Here are the requirements for this task:
<requirements>
- Create a caching layer with the following features:
  - Time-to-live (TTL) for entries - entries expire after specified duration
  - Least Recently Used (LRU) eviction when cache is full
  - Persistence to localStorage (browser) or file system (Node.js)
  - Configurable maximum size
- Provide methods for: get, set, delete, clear, and stats
- Handle edge cases: expired entries, full cache, persistence failures
- Include proper TypeScript types
</requirements>

Important rules:
- Write complete, runnable TypeScript code with all imports
- Follow TypeScript best practices with proper typing
- Implement efficient data structures for LRU (consider Map + doubly linked list)
- Handle all edge cases gracefully
- Make persistence layer abstracted/pluggable if possible
- If any requirement is ambiguous, state your assumption

Now, implement the caching layer.

Before writing the code, think through your approach step by step.

Format your response as follows:
- Put your step-by-step reasoning in <thinking></thinking> tags
- Put the complete implementation code in <code></code> tags
- Put comprehensive test cases in <tests></tests> tags

output:

<thinking>
Let me think through the design of this caching system step by step.

**Core Requirements Analysis:**
1. TTL for entries - need to track creation/access time and expiration
2. LRU eviction - need efficient O(1) access and eviction
3. Persistence - needs to be pluggable for localStorage vs file system
4. Configurable max size
5. Methods: get, set, delete, clear, stats

**Data Structure Design:**

For LRU with O(1) operations, I'll use:
- A `Map<K, Node<K, V>>` for O(1) key lookups
- A doubly linked list for O(1) removal and reordering (most recent at head, least recent at tail)

Each cache entry needs:
- Key
- Value
- TTL/expiration timestamp
- Pointers for doubly linked list (prev, next)

**Persistence Layer Design:**

I'll create an abstract `PersistenceAdapter` interface with:
- `save(data: SerializedCache): Promise<void>`
- `load(): Promise<SerializedCache | null>`
- `clear(): Promise<void>`

Then implement:
- `LocalStoragePersistence` for browsers
- `FileSystemPersistence` for Node.js
- `NullPersistence` for no persistence (in-memory only)

**Edge Cases to Handle:**
1. Expired entries - check TTL on get, cleanup expired entries periodically or lazily
2. Full cache - evict LRU entry before inserting new one
3. Persistence failures - catch errors, log them, continue operating (cache should work even if persistence fails)
4. Getting non-existent keys
5. Setting with 0 or negative TTL
6. Concurrent access considerations (though JS is single-threaded, async operations need care)

**Assumptions:**
1. Size is measured by number of entries, not byte size
2. TTL is specified in milliseconds
3. Default TTL can be configured at cache level, overridden per entry
4. Persistence is async and happens on write operations (with debouncing option)
5. On load from persistence, expired entries are filtered out

**Implementation Plan:**

1. Define types and interfaces
2. Implement doubly linked list for LRU tracking
3. Implement persistence adapters
4. Implement main Cache class
5. Write comprehensive tests

Let me implement this now.
</thinking>

<code>
```typescript
// cache.ts - A production-ready caching system with TTL, LRU eviction, and pluggable persistence

// ============================================================================
// Types and Interfaces
// ============================================================================

/**
 * Configuration options for the cache
 */
export interface CacheConfig {
  /** Maximum number of entries in the cache */
  maxSize: number;
  /** Default TTL in milliseconds (0 = no expiration) */
  defaultTTL: number;
  /** Persistence adapter (optional) */
  persistence?: PersistenceAdapter;
  /** Debounce persistence writes by this many ms (0 = immediate) */
  persistenceDebounceMs?: number;
  /** Enable automatic cleanup of expired entries */
  enableAutoCleanup?: boolean;
  /** Interval for auto cleanup in ms */
  autoCleanupIntervalMs?: number;
}

/**
 * Options for individual cache entries
 */
export interface SetOptions {
  /** TTL in milliseconds for this specific entry (overrides default) */
  ttl?: number;
}

/**
 * Statistics about the cache
 */
export interface CacheStats {
  /** Current number of entries */
  size: number;
  /** Maximum allowed entries */
  maxSize: number;
  /** Number of cache hits */
  hits: number;
  /** Number of cache misses */
  misses: number;
  /** Hit rate as a percentage */
  hitRate: number;
  /** Number of evictions due to size limit */
  evictions: number;
  /** Number of entries that expired */
  expirations: number;
}

/**
 * Serialized format for persistence
 */
export interface SerializedCache<K, V> {
  entries: Array<{
    key: K;
    value: V;
    expiresAt: number | null;
    lastAccessed: number;
  }>;
  stats: {
    hits: number;
    misses: number;
    evictions: number;
    expirations: number;
  };
  savedAt: number;
}

/**
 * Interface for persistence adapters
 */
export interface PersistenceAdapter {
  save<K, V>(data: SerializedCache<K, V>): Promise<void>;
  load<K, V>(): Promise<SerializedCache<K, V> | null>;
  clear(): Promise<void>;
}

// ============================================================================
// Doubly Linked List Implementation for LRU Tracking
// ============================================================================

/**
 * Node in the doubly linked list
 */
class LRUNode<K, V> {
  key: K;
  value: V;
  expiresAt: number | null;
  lastAccessed: number;
  prev: LRUNode<K, V> | null = null;
  next: LRUNode<K, V> | null = null;

  constructor(key: K, value: V, ttl: number) {
    this.key = key;
    this.value = value;
    this.lastAccessed = Date.now();
    this.expiresAt = ttl > 0 ? this.lastAccessed + ttl : null;
  }

  isExpired(): boolean {
    return this.expiresAt !== null && Date.now() > this.expiresAt;
  }

  touch(): void {
    this.lastAccessed = Date.now();
  }
}

/**
 * Doubly linked list for tracking access order
 * Head = most recently used, Tail = least recently used
 */
class LRUList<K, V> {
  private head: LRUNode<K, V> | null = null;
  private tail: LRUNode<K, V> | null = null;
  private _size: number = 0;

  get size(): number {
    return this._size;
  }

  /**
   * Add node to the front (most recently used)
   */
  addToFront(node: LRUNode<K, V>): void {
    node.prev = null;
    node.next = this.head;

    if (this.head) {
      this.head.prev = node;
    }
    this.head = node;

    if (!this.tail) {
      this.tail = node;
    }
    this._size++;
  }

  /**
   * Remove a specific node from the list
   */
  remove(node: LRUNode<K, V>): void {
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }

    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }

    node.prev = null;
    node.next = null;
    this._size--;
  }

  /**
   * Move existing node to front (mark as most recently used)
   */
  moveToFront(node: LRUNode<K, V>): void {
    if (node === this.head) return;
    this.remove(node);
    this.addToFront(node);
  }

  /**
   * Remove and return the tail node (least recently used)
   */
  removeTail(): LRUNode<K, V> | null {
    if (!this.tail) return null;
    const node = this.tail;
    this.remove(node);
    return node;
  }

  /**
   * Get all nodes in order (most to least recent)
   */
  toArray(): LRUNode<K, V>[] {
    const result: LRUNode<K, V>[] = [];
    let current = this.head;
    while (current) {
      result.push(current);
      current = current.next;
    }
    return result;
  }

  /**
   * Clear the list
   */
  clear(): void {
    this.head = null;
    this.tail = null;
    this._size = 0;
  }
}

// ============================================================================
// Persistence Adapters
// ============================================================================

/**
 * No-op persistence adapter (in-memory only)
 */
export class NullPersistence implements PersistenceAdapter {
  async save<K, V>(_data: SerializedCache<K, V>): Promise<void> {
    // No-op
  }

  async load<K, V>(): Promise<SerializedCache<K, V> | null> {
    return null;
  }

  async clear(): Promise<void> {
    // No-op
  }
}

/**
 * localStorage persistence adapter for browser environments
 */
export class LocalStoragePersistence implements PersistenceAdapter {
  private readonly storageKey: string;

  constructor(storageKey: string = 'lru-cache') {
    this.storageKey = storageKey;
  }

  async save<K, V>(data: SerializedCache<K, V>): Promise<void> {
    try {
      const serialized = JSON.stringify(data);
      localStorage.setItem(this.storageKey, serialized);
    } catch (error) {
      console.error('LocalStoragePersistence: Failed to save cache', error);
      throw new PersistenceError('Failed to save to localStorage', error);
    }
  }

  async load<K, V>(): Promise<SerializedCache<K, V> | null> {
    try {
      const serialized = localStorage.getItem(this.storageKey);
      if (!serialized) return null;
      return JSON.parse(serialized) as SerializedCache<K, V>;
    } catch (error) {
      console.error('LocalStoragePersistence: Failed to load cache', error);
      return null;
    }
  }

  async clear(): Promise<void> {
    try {
      localStorage.removeItem(this.storageKey);
    } catch (error) {
      console.error('LocalStoragePersistence: Failed to clear cache', error);
      throw new PersistenceError('Failed to clear localStorage', error);
    }
  }
}

/**
 * File system persistence adapter for Node.js environments
 */
export class FileSystemPersistence implements PersistenceAdapter {
  private readonly filePath: string;
  private fs: typeof import('fs/promises') | null = null;

  constructor(filePath: string = './cache.json') {
    this.filePath = filePath;
  }

  private async getFs(): Promise<typeof import('fs/promises')> {
    if (!this.fs) {
      this.fs = await import('fs/promises');
    }
    return this.fs;
  }

  async save<K, V>(data: SerializedCache<K, V>): Promise<void> {
    try {
      const fs = await this.getFs();
      const serialized = JSON.stringify(data, null, 2);
      await fs.writeFile(this.filePath, serialized, 'utf-8');
    } catch (error) {
      console.error('FileSystemPersistence: Failed to save cache', error);
      throw new PersistenceError('Failed to save to file system', error);
    }
  }

  async load<K, V>(): Promise<SerializedCache<K, V> | null> {
    try {
      const fs = await this.getFs();
      const serialized = await fs.readFile(this.filePath, 'utf-8');
      return JSON.parse(serialized) as SerializedCache<K, V>;
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null; // File doesn't exist yet
      }
      console.error('FileSystemPersistence: Failed to load cache', error);
      return null;
    }
  }

  async clear(): Promise<void> {
    try {
      const fs = await this.getFs();
      await fs.unlink(this.filePath);
    } catch (error: unknown) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        console.error('FileSystemPersistence: Failed to clear cache', error);
        throw new PersistenceError('Failed to clear file', error);
      }
    }
  }
}

// ============================================================================
// Custom Errors
// ============================================================================

export class CacheError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CacheError';
  }
}

export class PersistenceError extends CacheError {
  readonly cause: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = 'PersistenceError';
    this.cause = cause;
  }
}

// ============================================================================
// Main Cache Implementation
// ============================================================================

/**
 * A high-performance LRU cache with TTL support and pluggable persistence
 */
export class Cache<K, V> {
  private readonly map: Map<K, LRUNode<K, V>>;
  private readonly list: LRUList<K, V>;
  private readonly config: Required<CacheConfig>;
  
  // Statistics
  private _hits: number = 0;
  private _misses: number = 0;
  private _evictions: number = 0;
  private _expirations: number = 0;

  // Persistence
  private persistenceTimer: ReturnType<typeof setTimeout> | null = null;
  private persistencePending: boolean = false;

  // Auto cleanup
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;

  constructor(config: CacheConfig) {
    this.config = {
      maxSize: config.maxSize,
      defaultTTL: config.defaultTTL,
      persistence: config.persistence ?? new NullPersistence(),
      persistenceDebounceMs: config.persistenceDebounceMs ?? 1000,
      enableAutoCleanup: config.enableAutoCleanup ?? true,
      autoCleanupIntervalMs: config.autoCleanupIntervalMs ?? 60000,
    };

    if (this.config.maxSize <= 0) {
      throw new CacheError('maxSize must be greater than 0');
    }

    this.map = new Map();
    this.list = new LRUList();

    if (this.config.enableAutoCleanup && this.config.autoCleanupIntervalMs > 0) {
      this.startAutoCleanup();
    }
  }

  /**
   * Initialize cache from persistence (call after construction if needed)
   */
  async initialize(): Promise<void> {
    try {
      const data = await this.config.persistence.load<K, V>();
      if (data) {
        this.restoreFromSerialized(data);
      }
    } catch (error) {
      console.error('Cache: Failed to initialize from persistence', error);
      // Continue with empty cache
    }
  }

  /**
   * Get a value from the cache
   * Returns undefined if key doesn't exist or entry has expired
   */
  get(key: K): V | undefined {
    const node = this.map.get(key);

    if (!node) {
      this._misses++;
      return undefined;
    }

    // Check expiration
    if (node.isExpired()) {
      this.deleteNode(node);
      this._expirations++;
      this._misses++;
      return undefined;
    }

    // Update access time and move to front
    node.touch();
    this.list.moveToFront(node);
    this._hits++;

    return node.value;
  }

  /**
   * Check if a key exists and is not expired
   */
  has(key: K): boolean {
    const node = this.map.get(key);
    if (!node) return false;
    
    if (node.isExpired()) {
      this.deleteNode(node);
      this._expirations++;
      return false;
    }
    
    return true;
  }

  /**
   * Set a value in the cache
   */
  set(key: K, value: V, options?: SetOptions): void {
    const ttl = options?.ttl ?? this.config.defaultTTL;
    
    // Check if key already exists
    const existingNode = this.map.get(key);
    if (existingNode) {
      // Update existing entry
      existingNode.value = value;
      existingNode.lastAccessed = Date.now();
      existingNode.expiresAt = ttl > 0 ? Date.now() + ttl : null;
      this.list.moveToFront(existingNode);
    } else {
      // Evict if at capacity
      while (this.map.size >= this.config.maxSize) {
        this.evictLRU();
      }

      // Create new entry
      const newNode = new LRUNode(key, value, ttl);
      this.map.set(key, newNode);
      this.list.addToFront(newNode);
    }

    this.schedulePersistence();
  }

  /**
   * Delete a key from the cache
   * Returns true if the key existed
   */
  delete(key: K): boolean {
    const node = this.map.get(key);
    if (!node) return false;

    this.deleteNode(node);
    this.schedulePersistence();
    return true;
  }

  /**
   * Clear all entries from the cache
   */
  clear(): void {
    this.map.clear();
    this.list.clear();
    this.schedulePersistence();
  }

  /**
   * Get cache statistics
   */
  stats(): CacheStats {
    const total = this._hits + this._misses;
    return {
      size: this.map.size,
      maxSize: this.config.maxSize,
      hits: this._hits,
      misses: this._misses,
      hitRate: total > 0 ? (this._hits / total) * 100 : 0,
      evictions: this._evictions,
      expirations: this._expirations,
    };
  }

  /**
   * Get all keys (excluding expired)
   */
  keys(): K[] {
    return this.list.toArray()
      .filter(node => !node.isExpired())
      .map(node => node.key);
  }

  /**
   * Get all entries (excluding expired)
   */
  entries(): Array<[K, V]> {
    return this.list.toArray()
      .filter(node => !node.isExpired())
      .map(node => [node.key, node.value]);
  }

  /**
   * Clean up expired entries
   * Returns the number of entries removed
   */
  cleanup(): number {
    let removed = 0;
    const nodes = this.list.toArray();
    
    for (const node of nodes) {
      if (node.isExpired()) {
        this.deleteNode(node);
        this._expirations++;
        removed++;
      }
    }

    if (removed > 0) {
      this.schedulePersistence();
    }

    return removed;
  }

  /**
   * Force immediate persistence
   */
  async persist(): Promise<void> {
    if (this.persistenceTimer) {
      clearTimeout(this.persistenceTimer);
      this.persistenceTimer = null;
    }
    this.persistencePending = false;

    const serialized = this.serialize();
    await this.config.persistence.save(serialized);
  }

  /**
   * Dispose of the cache and clean up resources
   */
  async dispose(): Promise<void> {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }

    if (this.persistencePending) {
      await this.persist();
    }
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private deleteNode(node: LRUNode<K, V>): void {
    this.map.delete(node.key);
    this.list.remove(node);
  }

  private evictLRU(): void {
    const lruNode = this.list.removeTail();
    if (lruNode) {
      this.map.delete(lruNode.key);
      this._evictions++;
    }
  }

  private schedulePersistence(): void {
    if (this.config.persistence instanceof NullPersistence) return;

    this.persistencePending = true;

    if (this.config.persistenceDebounceMs === 0) {
      this.persist().catch(err => {
        console.error('Cache: Persistence failed', err);
      });
      return;
    }

    if (this.persistenceTimer) {
      clearTimeout(this.persistenceTimer);
    }

    this.persistenceTimer = setTimeout(() => {
      this.persist().catch(err => {
        console.error('Cache: Persistence failed', err);
      });
    }, this.config.persistenceDebounceMs);
  }

  private serialize(): SerializedCache<K, V> {
    const entries = this.list.toArray()
      .filter(node => !node.isExpired())
      .map(node => ({
        key: node.key,
        value: node.value,
        expiresAt: node.expiresAt,
        lastAccessed: node.lastAccessed,
      }));

    return {
      entries,
      stats: {
        hits: this._hits,
        misses: this._misses,
        evictions: this._evictions,
        expirations: this._expirations,
      },
      savedAt: Date.now(),
    };
  }

  private restoreFromSerialized(data: SerializedCache<K, V>): void {
    // Restore stats
    this._hits = data.stats.hits;
    this._misses = data.stats.misses;
    this._evictions = data.stats.evictions;
    this._expirations = data.stats.expirations;

    // Restore entries (sorted by lastAccessed, oldest first so newest end up at front)
    const sortedEntries = [...data.entries]
      .filter(entry => entry.expiresAt === null || Date.now() < entry.expiresAt)
      .sort((a, b) => a.lastAccessed - b.lastAccessed);

    // Only restore up to maxSize entries
    const entriesToRestore = sortedEntries.slice(-this.config.maxSize);

    for (const entry of entriesToRestore) {
      const remainingTTL = entry.expiresAt 
        ? Math.max(0, entry.expiresAt - Date.now())
        : 0;
      
      const node = new LRUNode(entry.key, entry.value, remainingTTL);
      node.lastAccessed = entry.lastAccessed;
      node.expiresAt = entry.expiresAt;
      
      this.map.set(entry.key, node);
      this.list.addToFront(node);
    }
  }

  private startAutoCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.config.autoCleanupIntervalMs);

    // Don't prevent process exit in Node.js
    if (typeof this.cleanupTimer === 'object' && 'unref' in this.cleanupTimer) {
      this.cleanupTimer.unref();
    }
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a cache with browser localStorage persistence
 */
export function createBrowserCache<K extends string | number, V>(
  config: Omit<CacheConfig, 'persistence'> & { storageKey?: string }
): Cache<K, V> {
  const { storageKey, ...cacheConfig } = config;
  return new Cache<K, V>({
    ...cacheConfig,
    persistence: new LocalStoragePersistence(storageKey),
  });
}

/**
 * Create a cache with file system persistence
 */
export function createNodeCache<K, V>(
  config: Omit<CacheConfig, 'persistence'> & { filePath?: string }
): Cache<K, V> {
  const { filePath, ...cacheConfig } = config;
  return new Cache<K, V>({
    ...cacheConfig,
    persistence: new FileSystemPersistence(filePath),
  });
}

/**
 * Create an in-memory only cache (no persistence)
 */
export function createMemoryCache<K, V>(
  config: Omit<CacheConfig, 'persistence'>
): Cache<K, V> {
  return new Cache<K, V>({
    ...config,
    persistence: new NullPersistence(),
  });
}
```
</code>

<tests>
```typescript
// cache.test.ts - Comprehensive test suite for the caching system

import { 
  Cache, 
  CacheConfig,
  NullPersistence, 
  PersistenceAdapter,
  SerializedCache,
  createMemoryCache 
} from './cache';

// ============================================================================
// Test Utilities
// ============================================================================

/**
 * Mock persistence adapter for testing
 */
class MockPersistence implements PersistenceAdapter {
  private data: SerializedCache<unknown, unknown> | null = null;
  public saveCount = 0;
  public loadCount = 0;
  public clearCount = 0;
  public shouldFail = false;

  async save<K, V>(data: SerializedCache<K, V>): Promise<void> {
    this.saveCount++;
    if (this.shouldFail) {
      throw new Error('Mock persistence failure');
    }
    this.data = data as SerializedCache<unknown, unknown>;
  }

  async load<K, V>(): Promise<SerializedCache<K, V> | null> {
    this.loadCount++;
    if (this.shouldFail) {
      throw new Error('Mock persistence failure');
    }
    return this.data as SerializedCache<K, V> | null;
  }

  async clear(): Promise<void> {
    this.clearCount++;
    if (this.shouldFail) {
      throw new Error('Mock persistence failure');
    }
    this.data = null;
  }

  getData(): SerializedCache<unknown, unknown> | null {
    return this.data;
  }
}

/**
 * Sleep utility for async tests
 */
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Create a test cache with default config
 */
function createTestCache<K, V>(config?: Partial<CacheConfig>): Cache<K, V> {
  return new Cache<K, V>({
    maxSize: 100,
    defaultTTL: 0, // No expiration by default
    persistence: new NullPersistence(),
    enableAutoCleanup: false, // Disable for predictable tests
    ...config,
  });
}

// ============================================================================
// Basic Operations Tests
// ============================================================================

describe('Cache - Basic Operations', () => {
  let cache: Cache<string, string>;

  beforeEach(() => {
    cache = createTestCache<string, string>();
  });

  afterEach(async () => {
    await cache.dispose();
  });

  test('should set and get a value', () => {
    cache.set('key1', 'value1');
    expect(cache.get('key1')).toBe('value1');
  });

  test('should return undefined for non-existent key', () => {
    expect(cache.get('nonexistent')).toBeUndefined();
  });

  test('should update existing key', () => {
    cache.set('key1', 'value1');
    cache.set('key1', 'value2');
    expect(cache.get('key1')).toBe('value2');
  });

  test('should delete a key', () => {
    cache.set('key1', 'value1');
    expect(cache.delete('key1')).toBe(true);
    expect(cache.get('key1')).toBeUndefined();
  });

  test('should return false when deleting non-existent key', () => {
    expect(cache.delete('nonexistent')).toBe(false);
  });

  test('should clear all entries', () => {
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');
    cache.clear();
    expect(cache.get('key1')).toBeUndefined();
    expect(cache.get('key2')).toBeUndefined();
    expect(cache.stats().size).toBe(0);
  });

  test('should check if key exists with has()', () => {
    cache.set('key1', 'value1');
    expect(cache.has('key1')).toBe(true);
    expect(cache.has('nonexistent')).toBe(false);
  });

  test('should return all keys', () => {
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');
    const keys = cache.keys();
    expect(keys).toContain('key1');
    expect(keys).toContain('key2');
    expect(keys.length).toBe(2);
  });

  test('should return all entries', () => {
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');
    const entries = cache.entries();
    expect(entries).toContainEqual(['key1', 'value1']);
    expect(entries).toContainEqual(['key2', 'value2']);
    expect(entries.length).toBe(2);
  });

  test('should handle various value types', () => {
    const objectCache = createTestCache<string, unknown>();
    
    objectCache.set('number', 42);
    objectCache.set('boolean', true);
    objectCache.set('object', { foo: 'bar' });
    objectCache.set('array', [1, 2, 3]);
    objectCache.set('null', null);

    expect(objectCache.get('number')).toBe(42);
    expect(objectCache.get('boolean')).toBe(true);
    expect(objectCache.get('object')).toEqual({ foo: 'bar' });
    expect(objectCache.get('array')).toEqual([1, 2, 3]);
    expect(objectCache.get('null')).toBeNull();

    objectCache.dispose();
  });
});

// ============================================================================
// TTL (Time-to-Live) Tests
// ============================================================================

describe('Cache - TTL Expiration', () => {
  test('should expire entries after TTL', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 50 });
    
    cache.set('key1', 'value1');
    expect(cache.get('key1')).toBe('value1');
    
    await sleep(100);
    
    expect(cache.get('key1')).toBeUndefined();
    await cache.dispose();
  });

  test('should allow per-entry TTL override', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 1000 });
    
    cache.set('short', 'value', { ttl: 50 });
    cache.set('long', 'value', { ttl: 500 });
    
    await sleep(100);
    
    expect(cache.get('short')).toBeUndefined();
    expect(cache.get('long')).toBe('value');
    await cache.dispose();
  });

  test('should not expire entries with TTL of 0', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 0 });
    
    cache.set('key1', 'value1');
    
    await sleep(50);
    
    expect(cache.get('key1')).toBe('value1');
    await cache.dispose();
  });

  test('should update expiration on set', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 100 });
    
    cache.set('key1', 'value1');
    await sleep(60);
    cache.set('key1', 'value2');
    await sleep(60);
    
    // Should still exist because TTL was reset
    expect(cache.get('key1')).toBe('value2');
    await cache.dispose();
  });

  test('should track expirations in stats', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 30 });
    
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');
    
    await sleep(50);
    
    cache.get('key1');
    cache.get('key2');
    
    expect(cache.stats().expirations).toBe(2);
    await cache.dispose();
  });

  test('cleanup() should remove expired entries', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 30 });
    
    cache.set('key1', 'value1');
    cache.set('key2', 'value2');
    cache.set('key3', 'value3', { ttl: 1000 }); // Long TTL
    
    await sleep(50);
    
    const removed = cache.cleanup();
    
    expect(removed).toBe(2);
    expect(cache.has('key3')).toBe(true);
    expect(cache.stats().size).toBe(1);
    await cache.dispose();
  });

  test('has() should return false for expired entries', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 30 });
    
    cache.set('key1', 'value1');
    expect(cache.has('key1')).toBe(true);
    
    await sleep(50);
    
    expect(cache.has('key1')).toBe(false);
    await cache.dispose();
  });
});

// ============================================================================
// LRU Eviction Tests
// ============================================================================

describe('Cache - LRU Eviction', () => {
  test('should evict least recently used when full', () => {
    const cache = createTestCache<string, string>({ maxSize: 3 });
    
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    cache.set('d', '4'); // Should evict 'a'
    
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('2');
    expect(cache.get('c')).toBe('3');
    expect(cache.get('d')).toBe('4');
    cache.dispose();
  });

  test('should update LRU order on get', () => {
    const cache = createTestCache<string, string>({ maxSize: 3 });
    
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    
    cache.get('a'); // Access 'a', making it most recent
    cache.set('d', '4'); // Should evict 'b' (now least recent)
    
    expect(cache.get('a')).toBe('1');
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('c')).toBe('3');
    expect(cache.get('d')).toBe('4');
    cache.dispose();
  });

  test('should update LRU order on set (update)', () => {
    const cache = createTestCache<string, string>({ maxSize: 3 });
    
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    
    cache.set('a', 'updated'); // Update 'a', making it most recent
    cache.set('d', '4'); // Should evict 'b'
    
    expect(cache.get('a')).toBe('updated');
    expect(cache.get('b')).toBeUndefined();
    cache.dispose();
  });

  test('should track evictions in stats', () => {
    const cache = createTestCache<string, string>({ maxSize: 2 });
    
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3'); // Evicts 'a'
    cache.set('d', '4'); // Evicts 'b'
    
    expect(cache.stats().evictions).toBe(2);
    cache.dispose();
  });

  test('should handle maxSize of 1', () => {
    const cache = createTestCache<string, string>({ maxSize: 1 });
    
    cache.set('a', '1');
    expect(cache.get('a')).toBe('1');
    
    cache.set('b', '2');
    expect(cache.get('a')).toBeUndefined();
    expect(cache.get('b')).toBe('2');
    cache.dispose();
  });

  test('should maintain correct order with many operations', () => {
    const cache = createTestCache<number, number>({ maxSize: 5 });
    
    // Fill cache
    for (let i = 0; i < 5; i++) {
      cache.set(i, i);
    }
    
    // Access in reverse order
    for (let i = 4; i >= 0; i--) {
      cache.get(i);
    }
    
    // Add new items - should evict 4, 3, 2 (least recent)
    cache.set(5, 5);
    cache.set(6, 6);
    cache.set(7, 7);
    
    expect(cache.get(0)).toBe(0);
    expect(cache.get(1)).toBe(1);
    expect(cache.get(4)).toBeUndefined();
    expect(cache.get(3)).toBeUndefined();
    expect(cache.get(2)).toBeUndefined();
    cache.dispose();
  });
});

// ============================================================================
// Statistics Tests
// ============================================================================

describe('Cache - Statistics', () => {
  test('should track hits and misses', () => {
    const cache = createTestCache<string, string>();
    
    cache.set('key1', 'value1');
    
    cache.get('key1'); // Hit
    cache.get('key1'); // Hit
    cache.get('nonexistent'); // Miss
    
    const stats = cache.stats();
    expect(stats.hits).toBe(2);
    expect(stats.misses).toBe(1);
    cache.dispose();
  });

  test('should calculate hit rate correctly', () => {
    const cache = createTestCache<string, string>();
    
    cache.set('key1', 'value1');
    
    cache.get('key1'); // Hit
    cache.get('key1'); // Hit
    cache.get('key1'); // Hit
    cache.get('miss'); // Miss
    
    const stats = cache.stats();
    expect(stats.hitRate).toBe(75);
    cache.dispose();
  });

  test('should return 0 hit rate when no operations', () => {
    const cache = createTestCache<string, string>();
    expect(cache.stats().hitRate).toBe(0);
    cache.dispose();
  });

  test('should track size correctly', () => {
    const cache = createTestCache<string, string>({ maxSize: 5 });
    
    expect(cache.stats().size).toBe(0);
    
    cache.set('a', '1');
    cache.set('b', '2');
    expect(cache.stats().size).toBe(2);
    
    cache.delete('a');
    expect(cache.stats().size).toBe(1);
    
    cache.clear();
    expect(cache.stats().size).toBe(0);
    cache.dispose();
  });

  test('should include maxSize in stats', () => {
    const cache = createTestCache<string, string>({ maxSize: 50 });
    expect(cache.stats().maxSize).toBe(50);
    cache.dispose();
  });
});

// ============================================================================
// Persistence Tests
// ============================================================================

describe('Cache - Persistence', () => {
  test('should save to persistence on set', async () => {
    const persistence = new MockPersistence();
    const cache = new Cache<string, string>({
      maxSize: 100,
      defaultTTL: 0,
      persistence,
      persistenceDebounceMs: 0, // Immediate persistence
      enableAutoCleanup: false,
    });
    
    cache.set('key1', 'value1');
    
    // Wait for async persistence
    await sleep(10);
    
    expect(persistence.saveCount).toBeGreaterThan(0);
    const data = persistence.getData();
    expect(data?.entries).toHaveLength(1);
    expect(data?.entries[0].key).toBe('key1');
    await cache.dispose();
  });

  test('should load from persistence on initialize', async () => {
    const persistence = new MockPersistence();
    
    // Pre-populate persistence
    await persistence.save({
      entries: [
        { key: 'key1', value: 'value1', expiresAt: null, lastAccessed: Date.now() },
        { key: 'key2', value: 'value2', expiresAt: null, lastAccessed: Date.now() },
      ],
      stats: { hits: 10, misses: 5, evictions: 2, expirations: 1 },
      savedAt: Date.now(),
    });
    
    const cache = new Cache<string, string>({
      maxSize: 100,
      defaultTTL: 0,
      persistence,
      enableAutoCleanup: false,
    });
    
    await cache.initialize();
    
    expect(cache.get('key1')).toBe('value1');
    expect(cache.get('key2')).toBe('value2');
    
    const stats = cache.stats();
    expect(stats.hits).toBe(12); // 10 restored + 2 gets
    expect(stats.evictions).toBe(2);
    await cache.dispose();
  });

  test('should debounce persistence writes', async () => {
    const persistence = new MockPersistence();
    const cache = new Cache<string, string>({
      maxSize: 100,
      defaultTTL: 0,
      persistence,
      persistenceDebounceMs: 100,
      enableAutoCleanup: false,
    });
    
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    
    expect(persistence.saveCount).toBe(0); // Debounced
    
    await sleep(150);
    
    expect(persistence.saveCount).toBe(1); // Only one save after debounce
    await cache.dispose();
  });

  test('should handle persistence failures gracefully', async () => {
    const persistence = new MockPersistence();
    persistence.shouldFail = true;
    
    const cache = new Cache<string, string>({
      maxSize: 100,
      defaultTTL: 0,
      persistence,
      persistenceDebounceMs: 0,
      enableAutoCleanup: false,
    });
    
    // Should not throw
    cache.set('key1', 'value1');
    await sleep(10);
    
    // Cache should still work
    expect(cache.get('key1')).toBe('value1');
    await cache.dispose();
  });

  test('should not restore expired entries from persistence', async () => {
    const persistence = new MockPersistence();
    
    // Pre-populate with expired entry
    await persistence.save({
      entries: [
        { key: 'expired', value: 'old', expiresAt: Date.now() - 1000, lastAccessed: Date.now() - 2000 },
        { key: 'valid', value: 'good', expiresAt: null, lastAccessed: Date.now() },
      ],
      stats: { hits: 0, misses: 0, evictions: 0, expirations: 0 },
      savedAt: Date.now() - 1000,
    });
    
    const cache = new Cache<string, string>({
      maxSize: 100,
      defaultTTL: 0,
      persistence,
      enableAutoCleanup: false,
    });
    
    await cache.initialize();
    
    expect(cache.get('expired')).toBeUndefined();
    expect(cache.get('valid')).toBe('good');
    expect(cache.stats().size).toBe(1);
    await cache.dispose();
  });

  test('should respect maxSize when restoring from persistence', async () => {
    const persistence = new MockPersistence();
    
    // Pre-populate with more entries than maxSize
    const entries = Array.from({ length: 10 }, (_, i) => ({
      key: `key${i}`,
      value: `value${i}`,
      expiresAt: null,
      lastAccessed: Date.now() - (10 - i) * 1000, // Older items have earlier timestamps
    }));
    
    await persistence.save({
      entries,
      stats: { hits: 0, misses: 0, evictions: 0, expirations: 0 },
      savedAt: Date.now(),
    });
    
    const cache = new Cache<string, string>({
      maxSize: 5,
      defaultTTL: 0,
      persistence,
      enableAutoCleanup: false,
    });
    
    await cache.initialize();
    
    // Should only have 5 entries (the most recent ones)
    expect(cache.stats().size).toBe(5);
    
    // Oldest entries should be dropped
    expect(cache.get('key0')).toBeUndefined();
    expect(cache.get('key4')).toBeUndefined();
    
    // Newest entries should be kept
    expect(cache.get('key9')).toBe('value9');
    expect(cache.get('key8')).toBe('value8');
    await cache.dispose();
  });

  test('persist() should force immediate save', async () => {
    const persistence = new MockPersistence();
    const cache = new Cache<string, string>({
      maxSize: 100,
      defaultTTL: 0,
      persistence,
      persistenceDebounceMs: 10000, // Long debounce
      enableAutoCleanup: false,
    });
    
    cache.set('key1', 'value1');
    
    expect(persistence.saveCount).toBe(0);
    
    await cache.persist();
    
    expect(persistence.saveCount).toBe(1);
    await cache.dispose();
  });
});

// ============================================================================
// Edge Cases Tests
// ============================================================================

describe('Cache - Edge Cases', () => {
  test('should throw on invalid maxSize', () => {
    expect(() => createTestCache({ maxSize: 0 })).toThrow();
    expect(() => createTestCache({ maxSize: -1 })).toThrow();
  });

  test('should handle empty string keys', () => {
    const cache = createTestCache<string, string>();
    
    cache.set('', 'empty key value');
    expect(cache.get('')).toBe('empty key value');
    expect(cache.has('')).toBe(true);
    cache.dispose();
  });

  test('should handle undefined and null values', () => {
    const cache = createTestCache<string, unknown>();
    
    cache.set('undefined', undefined);
    cache.set('null', null);
    
    expect(cache.get('undefined')).toBeUndefined();
    expect(cache.has('undefined')).toBe(true);
    expect(cache.get('null')).toBeNull();
    cache.dispose();
  });

  test('should handle rapid successive operations', () => {
    const cache = createTestCache<number, number>({ maxSize: 100 });
    
    for (let i = 0; i < 1000; i++) {
      cache.set(i % 100, i);
      cache.get(i % 50);
    }
    
    expect(cache.stats().size).toBe(100);
    cache.dispose();
  });

  test('should handle object keys (when using Map)', () => {
    // Note: Object keys work because Map uses reference equality
    const cache = createTestCache<object, string>();
    
    const key1 = { id: 1 };
    const key2 = { id: 2 };
    
    cache.set(key1, 'value1');
    cache.set(key2, 'value2');
    
    expect(cache.get(key1)).toBe('value1');
    expect(cache.get(key2)).toBe('value2');
    expect(cache.get({ id: 1 })).toBeUndefined(); // Different reference
    cache.dispose();
  });

  test('should handle very long TTL values', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: Number.MAX_SAFE_INTEGER });
    
    cache.set('key', 'value');
    expect(cache.get('key')).toBe('value');
    cache.dispose();
  });

  test('should handle concurrent async operations', async () => {
    const cache = createTestCache<string, string>({ defaultTTL: 100 });
    
    // Simulate concurrent operations
    const operations = Array.from({ length: 100 }, (_, i) => 
      Promise.resolve().then(() => {
        cache.set(`key${i}`, `value${i}`);
        return cache.get(`key${i}`);
      })
    );
    
    const results = await Promise.all(operations);
    
    // All operations should succeed
    results.forEach((result, i) => {
      expect(result).toBe(`value${i}`);
    });
    
    cache.dispose();
  });
});

// ============================================================================
// Factory Functions Tests
// ============================================================================

describe('Cache - Factory Functions', () => {
  test('createMemoryCache should create cache with NullPersistence', () => {
    const cache = createMemoryCache<string, string>({
      maxSize: 100,
      defaultTTL: 0,
    });
    
    cache.set('key', 'value');
    expect(cache.get('key')).toBe('value');
    cache.dispose();
  });
});

// ============================================================================
// Integration Tests
// ============================================================================

describe('Cache - Integration', () => {
  test('full lifecycle: create, use, persist, restore', async () => {
    const persistence = new MockPersistence();
    
    // Create first cache instance
    const cache1 = new Cache<string, number>({
      maxSize: 10,
      defaultTTL: 0,
      persistence,
      persistenceDebounceMs: 0,
      enableAutoCleanup: false,
    });
    
    // Add some data
    cache1.set('counter', 1);
    cache1.set('score', 100);
    cache1.get('counter'); // Access to affect LRU and stats
    
    await cache1.persist();
    await cache1.dispose();
    
    // Create second cache instance
    const cache2 = new Cache<string, number>({
      maxSize: 10,
      defaultTTL: 0,
      persistence,
      enableAutoCleanup: false,
    });
    
    await cache2.initialize();
    
    // Verify data was restored
    expect(cache2.get('counter')).toBe(1);
    expect(cache2.get('score')).toBe(100);
    
    // Verify stats were restored
    const stats = cache2.stats();
    expect(stats.hits).toBeGreaterThan(0);
    
    await cache2.dispose();
  });

  test('TTL + LRU interaction', async () => {
    const cache = createTestCache<string, string>({ 
      maxSize: 3, 
      defaultTTL: 50 
    });
    
    cache.set('a', '1');
    cache.set('b', '2');
    cache.set('c', '3');
    
    await sleep(30);
    
    cache.get('a'); // Access 'a' to make it most recent
    
    await sleep(30); // 'b' and 'c' should now be expired
    
    // 'a' was accessed recently, but check if it's expired
    // It depends on when it was set vs accessed
    // In this case, the TTL is based on set time, not access time
    expect(cache.get('a')).toBeUndefined(); // Expired
    expect(cache.get('b')).toBeUndefined(); // Expired
    expect(cache.get('c')).toBeUndefined(); // Expired
    
    cache.dispose();
  });

  test('should work correctly under realistic usage patterns', async () => {
    const persistence = new MockPersistence();
    const cache = new Cache<string, { data: string; timestamp: number }>({
      maxSize: 1000,
      defaultTTL: 5000, // 5 seconds
      persistence,
      persistenceDebounceMs: 100,
      enableAutoCleanup: false,
    });
    
    // Simulate API cache pattern
    async function fetchWithCache(key: string): Promise<{ data: string; timestamp: number }> {
      const cached = cache.get(key);
      if (cached) {
        return cached;
      }
      
      // Simulate API call
      const result = { data: `Data for ${key}`, timestamp: Date.now() };
      cache.set(key, result);
      return result;
    }
    
    // Make some requests
    const result1 = await fetchWithCache('user-1');
    const result2 = await fetchWithCache('user-1'); // Should be cached
    const result3 = await fetchWithCache('user-2');
    
    expect(result1).toEqual(result2);
    expect(result1.timestamp).toBe(result2.timestamp); // Same cached value
    expect(result3.data).toBe('Data for user-2');
    
    const stats = cache.stats();
    expect(stats.hits).toBe(1); // One cache hit for second user-1 request
    expect(stats.misses).toBe(2); // Two misses for first user-1 and user-2
    
    await cache.dispose();
  });
});
```
</tests>


the results were completely useless. I think the tabs really negatively affect the output and use an extreme amount of tokens(i ran out of usage).

