/**
 * Production-ready Caching System with TTL, LRU Eviction, and Pluggable Persistence
 * 
 * Features:
 * - Time-to-live (TTL) for automatic expiration
 * - Least Recently Used (LRU) eviction when cache is full
 * - Pluggable persistence layer (localStorage, file system, memory)
 * - Configurable maximum size
 * - Comprehensive statistics tracking
 */

// ============================================================================
// Types and Interfaces
// ============================================================================

/** Configuration options for the cache */
export interface CacheConfig {
  /** Maximum number of entries in the cache */
  maxSize: number;
  /** Default TTL in milliseconds (0 = no expiration) */
  defaultTTL?: number;
  /** Persistence adapter for storing cache data */
  persistence?: PersistenceAdapter;
  /** Interval for cleaning expired entries (ms). 0 = disabled */
  cleanupInterval?: number;
  /** Unique name for this cache instance (used for persistence) */
  name?: string;
}

/** Options for individual set operations */
export interface SetOptions {
  /** TTL in milliseconds for this specific entry (overrides default) */
  ttl?: number;
}

/** Statistics about cache performance */
export interface CacheStats {
  /** Total number of entries currently in cache */
  size: number;
  /** Maximum allowed entries */
  maxSize: number;
  /** Total cache hits */
  hits: number;
  /** Total cache misses */
  misses: number;
  /** Hit rate as percentage (0-100) */
  hitRate: number;
  /** Total evictions due to size limit */
  evictions: number;
  /** Total entries expired due to TTL */
  expirations: number;
  /** Oldest entry age in milliseconds */
  oldestEntryAge: number | null;
}

/** Serialized cache data for persistence */
export interface SerializedCache<T> {
  entries: Array<{
    key: string;
    value: T;
    createdAt: number;
    expiresAt: number | null;
  }>;
  metadata: {
    version: number;
    savedAt: number;
    name: string;
  };
}

/** Interface for persistence adapters */
export interface PersistenceAdapter {
  /** Save cache data to persistent storage */
  save<T>(key: string, data: SerializedCache<T>): boolean;
  /** Load cache data from persistent storage */
  load<T>(key: string): SerializedCache<T> | null;
  /** Clear persisted cache data */
  clear(key: string): boolean;
}

// ============================================================================
// Doubly Linked List Node for LRU
// ============================================================================

/** Internal node for the doubly linked list */
class LRUNode<T> {
  key: string;
  value: T;
  createdAt: number;
  expiresAt: number | null;
  prev: LRUNode<T> | null = null;
  next: LRUNode<T> | null = null;

  constructor(key: string, value: T, ttl: number | null) {
    this.key = key;
    this.value = value;
    this.createdAt = Date.now();
    this.expiresAt = ttl !== null && ttl > 0 ? this.createdAt + ttl : null;
  }

  /** Check if this entry has expired */
  isExpired(): boolean {
    return this.expiresAt !== null && Date.now() > this.expiresAt;
  }

  /** Get the age of this entry in milliseconds */
  getAge(): number {
    return Date.now() - this.createdAt;
  }
}

// ============================================================================
// Persistence Adapters
// ============================================================================

/** In-memory persistence adapter (useful for testing or temporary storage) */
export class MemoryAdapter implements PersistenceAdapter {
  private storage = new Map<string, string>();

  save<T>(key: string, data: SerializedCache<T>): boolean {
    try {
      this.storage.set(key, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }

  load<T>(key: string): SerializedCache<T> | null {
    try {
      const data = this.storage.get(key);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  }

  clear(key: string): boolean {
    return this.storage.delete(key);
  }
}

/** localStorage persistence adapter (browser environment) */
export class LocalStorageAdapter implements PersistenceAdapter {
  private prefix: string;

  constructor(prefix: string = 'cache_') {
    this.prefix = prefix;
  }

  private getFullKey(key: string): string {
    return `${this.prefix}${key}`;
  }

  save<T>(key: string, data: SerializedCache<T>): boolean {
    if (typeof localStorage === 'undefined') {
      console.warn('localStorage is not available');
      return false;
    }

    try {
      localStorage.setItem(this.getFullKey(key), JSON.stringify(data));
      return true;
    } catch (error) {
      // Handle quota exceeded or other errors
      if (error instanceof Error) {
        console.warn(`Failed to persist cache: ${error.message}`);
      }
      return false;
    }
  }

  load<T>(key: string): SerializedCache<T> | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }

    try {
      const data = localStorage.getItem(this.getFullKey(key));
      return data ? JSON.parse(data) : null;
    } catch (error) {
      if (error instanceof Error) {
        console.warn(`Failed to load cache: ${error.message}`);
      }
      return null;
    }
  }

  clear(key: string): boolean {
    if (typeof localStorage === 'undefined') {
      return false;
    }

    try {
      localStorage.removeItem(this.getFullKey(key));
      return true;
    } catch {
      return false;
    }
  }
}

/** File system persistence adapter (Node.js environment) */
export class FileSystemAdapter implements PersistenceAdapter {
  private directory: string;
  private fs: typeof import('fs') | null = null;
  private path: typeof import('path') | null = null;

  constructor(directory: string = './cache') {
    this.directory = directory;
    this.initializeModules();
  }

  private initializeModules(): void {
    try {
      // Dynamic import for Node.js modules
      this.fs = require('fs');
      this.path = require('path');
      
      // Ensure directory exists
      if (this.fs && !this.fs.existsSync(this.directory)) {
        this.fs.mkdirSync(this.directory, { recursive: true });
      }
    } catch {
      console.warn('File system modules not available (browser environment?)');
    }
  }

  private getFilePath(key: string): string {
    if (!this.path) return '';
    // Sanitize key for filesystem
    const sanitizedKey = key.replace(/[^a-zA-Z0-9_-]/g, '_');
    return this.path.join(this.directory, `${sanitizedKey}.json`);
  }

  save<T>(key: string, data: SerializedCache<T>): boolean {
    if (!this.fs) {
      console.warn('File system not available');
      return false;
    }

    try {
      const filePath = this.getFilePath(key);
      this.fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
      return true;
    } catch (error) {
      if (error instanceof Error) {
        console.warn(`Failed to persist cache: ${error.message}`);
      }
      return false;
    }
  }

  load<T>(key: string): SerializedCache<T> | null {
    if (!this.fs) {
      return null;
    }

    try {
      const filePath = this.getFilePath(key);
      if (!this.fs.existsSync(filePath)) {
        return null;
      }
      const data = this.fs.readFileSync(filePath, 'utf8');
      return JSON.parse(data);
    } catch (error) {
      if (error instanceof Error) {
        console.warn(`Failed to load cache: ${error.message}`);
      }
      return null;
    }
  }

  clear(key: string): boolean {
    if (!this.fs) {
      return false;
    }

    try {
      const filePath = this.getFilePath(key);
      if (this.fs.existsSync(filePath)) {
        this.fs.unlinkSync(filePath);
      }
      return true;
    } catch {
      return false;
    }
  }
}

// ============================================================================
// Main Cache Class
// ============================================================================

/**
 * LRU Cache with TTL support and pluggable persistence
 * 
 * @example
 * ```typescript
 * const cache = new Cache<string>({
 *   maxSize: 100,
 *   defaultTTL: 60000, // 1 minute
 *   persistence: new LocalStorageAdapter(),
 *   name: 'myCache'
 * });
 * 
 * cache.set('user:123', 'John Doe');
 * const user = cache.get('user:123'); // 'John Doe'
 * ```
 */
export class Cache<T> {
  private map: Map<string, LRUNode<T>>;
  private head: LRUNode<T> | null = null;
  private tail: LRUNode<T> | null = null;
  
  private readonly maxSize: number;
  private readonly defaultTTL: number;
  private readonly persistence: PersistenceAdapter | null;
  private readonly name: string;
  
  private cleanupTimer: ReturnType<typeof setInterval> | null = null;
  
  // Statistics
  private hits = 0;
  private misses = 0;
  private evictions = 0;
  private expirations = 0;

  constructor(config: CacheConfig) {
    if (config.maxSize <= 0) {
      throw new Error('maxSize must be a positive integer');
    }

    this.maxSize = config.maxSize;
    this.defaultTTL = config.defaultTTL ?? 0;
    this.persistence = config.persistence ?? null;
    this.name = config.name ?? 'default';
    this.map = new Map();

    // Load persisted data if available
    this.loadFromPersistence();

    // Start cleanup interval if configured
    if (config.cleanupInterval && config.cleanupInterval > 0) {
      this.startCleanupInterval(config.cleanupInterval);
    }
  }

  // --------------------------------------------------------------------------
  // Linked List Operations (private)
  // --------------------------------------------------------------------------

  /** Add node to the head of the list (most recently used) */
  private addToHead(node: LRUNode<T>): void {
    node.prev = null;
    node.next = this.head;

    if (this.head) {
      this.head.prev = node;
    }
    this.head = node;

    if (!this.tail) {
      this.tail = node;
    }
  }

  /** Remove a node from the list */
  private removeNode(node: LRUNode<T>): void {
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
  }

  /** Move existing node to head (mark as recently used) */
  private moveToHead(node: LRUNode<T>): void {
    this.removeNode(node);
    this.addToHead(node);
  }

  /** Remove and return the tail node (least recently used) */
  private removeTail(): LRUNode<T> | null {
    const node = this.tail;
    if (node) {
      this.removeNode(node);
    }
    return node;
  }

  // --------------------------------------------------------------------------
  // Persistence Operations (private)
  // --------------------------------------------------------------------------

  /** Serialize cache for persistence */
  private serialize(): SerializedCache<T> {
    const entries: SerializedCache<T>['entries'] = [];
    
    // Traverse from head to tail to preserve LRU order
    let current = this.head;
    while (current) {
      // Don't persist expired entries
      if (!current.isExpired()) {
        entries.push({
          key: current.key,
          value: current.value,
          createdAt: current.createdAt,
          expiresAt: current.expiresAt,
        });
      }
      current = current.next;
    }

    return {
      entries,
      metadata: {
        version: 1,
        savedAt: Date.now(),
        name: this.name,
      },
    };
  }

  /** Load cache from persistence */
  private loadFromPersistence(): void {
    if (!this.persistence) return;

    const data = this.persistence.load<T>(this.name);
    if (!data) return;

    // Validate version
    if (data.metadata.version !== 1) {
      console.warn('Incompatible cache version, starting fresh');
      return;
    }

    // Restore entries in reverse order (tail to head) to maintain LRU order
    const validEntries = data.entries.filter(entry => {
      // Skip expired entries
      if (entry.expiresAt !== null && Date.now() > entry.expiresAt) {
        return false;
      }
      return true;
    });

    // Only load up to maxSize entries
    const entriesToLoad = validEntries.slice(0, this.maxSize);
    
    // Load in reverse to maintain order (first entry = most recent)
    for (let i = entriesToLoad.length - 1; i >= 0; i--) {
      const entry = entriesToLoad[i];
      const remainingTTL = entry.expiresAt 
        ? entry.expiresAt - Date.now() 
        : null;
      
      const node = new LRUNode(entry.key, entry.value, remainingTTL);
      node.createdAt = entry.createdAt;
      
      this.map.set(entry.key, node);
      this.addToHead(node);
    }
  }

  /** Persist cache to storage */
  private persistToStorage(): boolean {
    if (!this.persistence) return true;
    return this.persistence.save(this.name, this.serialize());
  }

  // --------------------------------------------------------------------------
  // Cleanup Operations (private)
  // --------------------------------------------------------------------------

  /** Start periodic cleanup of expired entries */
  private startCleanupInterval(interval: number): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpired();
    }, interval);
  }

  /** Remove all expired entries */
  private cleanupExpired(): number {
    let removed = 0;
    const keysToRemove: string[] = [];

    // Find all expired entries
    for (const [key, node] of this.map) {
      if (node.isExpired()) {
        keysToRemove.push(key);
      }
    }

    // Remove them
    for (const key of keysToRemove) {
      const node = this.map.get(key);
      if (node) {
        this.removeNode(node);
        this.map.delete(key);
        this.expirations++;
        removed++;
      }
    }

    // Persist after cleanup if any were removed
    if (removed > 0) {
      this.persistToStorage();
    }

    return removed;
  }

  // --------------------------------------------------------------------------
  // Public API
  // --------------------------------------------------------------------------

  /**
   * Get a value from the cache
   * @param key - The cache key
   * @returns The cached value or undefined if not found/expired
   */
  get(key: string): T | undefined {
    const node = this.map.get(key);

    if (!node) {
      this.misses++;
      return undefined;
    }

    // Check if expired
    if (node.isExpired()) {
      this.delete(key);
      this.expirations++;
      this.misses++;
      return undefined;
    }

    // Move to head (mark as recently used)
    this.moveToHead(node);
    this.hits++;

    return node.value;
  }

  /**
   * Check if a key exists and is not expired
   * @param key - The cache key
   * @returns true if key exists and is valid
   */
  has(key: string): boolean {
    const node = this.map.get(key);
    if (!node) return false;
    if (node.isExpired()) {
      this.delete(key);
      this.expirations++;
      return false;
    }
    return true;
  }

  /**
   * Set a value in the cache
   * @param key - The cache key
   * @param value - The value to cache
   * @param options - Optional settings (ttl override)
   * @returns true if set successfully
   */
  set(key: string, value: T, options?: SetOptions): boolean {
    const ttl = options?.ttl ?? this.defaultTTL;

    // Check if key already exists
    const existingNode = this.map.get(key);
    if (existingNode) {
      // Update existing entry
      existingNode.value = value;
      existingNode.createdAt = Date.now();
      existingNode.expiresAt = ttl > 0 ? Date.now() + ttl : null;
      this.moveToHead(existingNode);
      this.persistToStorage();
      return true;
    }

    // Create new node
    const node = new LRUNode(key, value, ttl);

    // Evict if at capacity
    if (this.map.size >= this.maxSize) {
      const evicted = this.removeTail();
      if (evicted) {
        this.map.delete(evicted.key);
        this.evictions++;
      }
    }

    // Add new node
    this.map.set(key, node);
    this.addToHead(node);
    this.persistToStorage();

    return true;
  }

  /**
   * Delete a key from the cache
   * @param key - The cache key
   * @returns true if the key was deleted
   */
  delete(key: string): boolean {
    const node = this.map.get(key);
    if (!node) {
      return false;
    }

    this.removeNode(node);
    this.map.delete(key);
    this.persistToStorage();

    return true;
  }

  /**
   * Clear all entries from the cache
   */
  clear(): void {
    this.map.clear();
    this.head = null;
    this.tail = null;
    
    // Clear persisted data
    if (this.persistence) {
      this.persistence.clear(this.name);
    }
  }

  /**
   * Get cache statistics
   * @returns Current cache statistics
   */
  stats(): CacheStats {
    const totalRequests = this.hits + this.misses;
    
    // Find oldest entry
    let oldestAge: number | null = null;
    if (this.tail && !this.tail.isExpired()) {
      oldestAge = this.tail.getAge();
    }

    return {
      size: this.map.size,
      maxSize: this.maxSize,
      hits: this.hits,
      misses: this.misses,
      hitRate: totalRequests > 0 ? (this.hits / totalRequests) * 100 : 0,
      evictions: this.evictions,
      expirations: this.expirations,
      oldestEntryAge: oldestAge,
    };
  }

  /**
   * Get all keys in the cache (ordered from most to least recently used)
   * @returns Array of keys
   */
  keys(): string[] {
    const keys: string[] = [];
    let current = this.head;
    while (current) {
      if (!current.isExpired()) {
        keys.push(current.key);
      }
      current = current.next;
    }
    return keys;
  }

  /**
   * Get all entries (for debugging/testing)
   * @returns Array of [key, value] pairs
   */
  entries(): Array<[string, T]> {
    const result: Array<[string, T]> = [];
    let current = this.head;
    while (current) {
      if (!current.isExpired()) {
        result.push([current.key, current.value]);
      }
      current = current.next;
    }
    return result;
  }

  /**
   * Get current size of the cache
   */
  get size(): number {
    return this.map.size;
  }

  /**
   * Manually trigger persistence
   * @returns true if persistence succeeded
   */
  persist(): boolean {
    return this.persistToStorage();
  }

  /**
   * Manually trigger cleanup of expired entries
   * @returns Number of entries removed
   */
  cleanup(): number {
    return this.cleanupExpired();
  }

  /**
   * Destroy the cache and clean up resources.
   * Note: This does NOT clear persisted data (use clear() for that).
   * Persisted data will be available when a new cache is created.
   */
  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    // Clear in-memory state only, NOT persistence
    this.map.clear();
    this.head = null;
    this.tail = null;
  }

  /**
   * Get remaining TTL for a key in milliseconds
   * @param key - The cache key
   * @returns TTL in ms, null if no expiry, undefined if key doesn't exist
   */
  getTTL(key: string): number | null | undefined {
    const node = this.map.get(key);
    if (!node) return undefined;
    if (node.isExpired()) {
      this.delete(key);
      return undefined;
    }
    if (node.expiresAt === null) return null;
    return Math.max(0, node.expiresAt - Date.now());
  }

  /**
   * Update the TTL of an existing key
   * @param key - The cache key
   * @param ttl - New TTL in milliseconds (0 = no expiry)
   * @returns true if TTL was updated
   */
  touch(key: string, ttl?: number): boolean {
    const node = this.map.get(key);
    if (!node || node.isExpired()) {
      return false;
    }
    
    const newTTL = ttl ?? this.defaultTTL;
    node.expiresAt = newTTL > 0 ? Date.now() + newTTL : null;
    this.moveToHead(node);
    this.persistToStorage();
    
    return true;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

/**
 * Create a cache with localStorage persistence (browser)
 */
export function createBrowserCache<T>(config: Omit<CacheConfig, 'persistence'>): Cache<T> {
  return new Cache<T>({
    ...config,
    persistence: new LocalStorageAdapter(),
  });
}

/**
 * Create a cache with file system persistence (Node.js)
 */
export function createNodeCache<T>(
  config: Omit<CacheConfig, 'persistence'>,
  directory?: string
): Cache<T> {
  return new Cache<T>({
    ...config,
    persistence: new FileSystemAdapter(directory),
  });
}

/**
 * Create an in-memory cache (no persistence)
 */
export function createMemoryCache<T>(config: Omit<CacheConfig, 'persistence'>): Cache<T> {
  return new Cache<T>(config);
}

// ============================================================================
// Default Export
// ============================================================================

export default Cache;
