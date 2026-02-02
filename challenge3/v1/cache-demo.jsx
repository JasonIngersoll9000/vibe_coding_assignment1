import React, { useState, useEffect, useRef } from 'react';

// ============================================
// LRU Cache Implementation with TTL & Persistence
// ============================================

class LRUCache {
  constructor(options = {}) {
    this.maxSize = options.maxSize || 100;
    this.defaultTTL = options.defaultTTL || 60000; // 1 minute default
    this.persistenceKey = options.persistenceKey || 'lru-cache-data';
    this.enablePersistence = options.enablePersistence !== false;
    
    // Doubly linked list for LRU ordering
    this.head = { key: null, prev: null, next: null }; // Most recent
    this.tail = { key: null, prev: null, next: null }; // Least recent
    this.head.next = this.tail;
    this.tail.prev = this.head;
    
    // Hash map for O(1) access
    this.cache = new Map();
    
    // Stats
    this.stats = { hits: 0, misses: 0, evictions: 0, expirations: 0 };
    
    // Load from persistence
    if (this.enablePersistence) {
      this.loadFromStorage();
    }
  }

  // Add node right after head (most recently used)
  _addToFront(node) {
    node.prev = this.head;
    node.next = this.head.next;
    this.head.next.prev = node;
    this.head.next = node;
  }

  // Remove node from its current position
  _removeNode(node) {
    node.prev.next = node.next;
    node.next.prev = node.prev;
  }

  // Move existing node to front
  _moveToFront(node) {
    this._removeNode(node);
    this._addToFront(node);
  }

  // Check if entry is expired
  _isExpired(entry) {
    if (!entry.expiresAt) return false;
    return Date.now() > entry.expiresAt;
  }

  // Evict least recently used item
  _evictLRU() {
    const lruNode = this.tail.prev;
    if (lruNode === this.head) return null;
    
    this._removeNode(lruNode);
    this.cache.delete(lruNode.key);
    this.stats.evictions++;
    
    return lruNode.key;
  }

  // Set a value with optional TTL
  set(key, value, ttl = this.defaultTTL) {
    const now = Date.now();
    const expiresAt = ttl ? now + ttl : null;

    if (this.cache.has(key)) {
      // Update existing entry
      const entry = this.cache.get(key);
      entry.value = value;
      entry.expiresAt = expiresAt;
      entry.createdAt = now;
      this._moveToFront(entry.node);
    } else {
      // Evict if at capacity
      while (this.cache.size >= this.maxSize) {
        this._evictLRU();
      }

      // Create new entry
      const node = { key, prev: null, next: null };
      this._addToFront(node);
      
      this.cache.set(key, {
        value,
        expiresAt,
        createdAt: now,
        node
      });
    }

    this._persist();
    return this;
  }

  // Get a value (returns undefined if not found or expired)
  get(key) {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.stats.misses++;
      return undefined;
    }

    if (this._isExpired(entry)) {
      this.delete(key);
      this.stats.expirations++;
      this.stats.misses++;
      return undefined;
    }

    // Move to front (most recently used)
    this._moveToFront(entry.node);
    this.stats.hits++;
    this._persist();
    
    return entry.value;
  }

  // Check if key exists and is not expired
  has(key) {
    const entry = this.cache.get(key);
    if (!entry) return false;
    if (this._isExpired(entry)) {
      this.delete(key);
      return false;
    }
    return true;
  }

  // Delete a key
  delete(key) {
    const entry = this.cache.get(key);
    if (!entry) return false;
    
    this._removeNode(entry.node);
    this.cache.delete(key);
    this._persist();
    
    return true;
  }

  // Clear all entries
  clear() {
    this.cache.clear();
    this.head.next = this.tail;
    this.tail.prev = this.head;
    this.stats = { hits: 0, misses: 0, evictions: 0, expirations: 0 };
    this._persist();
  }

  // Get current size
  get size() {
    return this.cache.size;
  }

  // Get all entries in LRU order (most recent first)
  entries() {
    const result = [];
    let current = this.head.next;
    
    while (current !== this.tail) {
      const entry = this.cache.get(current.key);
      if (entry && !this._isExpired(entry)) {
        result.push({
          key: current.key,
          value: entry.value,
          expiresAt: entry.expiresAt,
          createdAt: entry.createdAt,
          ttlRemaining: entry.expiresAt ? entry.expiresAt - Date.now() : null
        });
      }
      current = current.next;
    }
    
    return result;
  }

  // Cleanup expired entries
  prune() {
    let pruned = 0;
    for (const [key, entry] of this.cache) {
      if (this._isExpired(entry)) {
        this.delete(key);
        this.stats.expirations++;
        pruned++;
      }
    }
    return pruned;
  }

  // Persist to localStorage
  _persist() {
    if (!this.enablePersistence) return;
    
    try {
      const data = {
        entries: [],
        stats: this.stats,
        maxSize: this.maxSize,
        defaultTTL: this.defaultTTL
      };

      let current = this.head.next;
      while (current !== this.tail) {
        const entry = this.cache.get(current.key);
        if (entry) {
          data.entries.push({
            key: current.key,
            value: entry.value,
            expiresAt: entry.expiresAt,
            createdAt: entry.createdAt
          });
        }
        current = current.next;
      }

      localStorage.setItem(this.persistenceKey, JSON.stringify(data));
    } catch (e) {
      console.warn('Cache persistence failed:', e);
    }
  }

  // Load from localStorage
  loadFromStorage() {
    try {
      const stored = localStorage.getItem(this.persistenceKey);
      if (!stored) return;

      const data = JSON.parse(stored);
      this.stats = data.stats || this.stats;

      // Restore entries in reverse order (so most recent ends up at front)
      const entries = data.entries || [];
      for (let i = entries.length - 1; i >= 0; i--) {
        const { key, value, expiresAt, createdAt } = entries[i];
        
        // Skip if expired
        if (expiresAt && Date.now() > expiresAt) continue;

        const node = { key, prev: null, next: null };
        this._addToFront(node);
        
        this.cache.set(key, { value, expiresAt, createdAt, node });
      }
    } catch (e) {
      console.warn('Cache load failed:', e);
    }
  }

  // Get stats
  getStats() {
    const hitRate = this.stats.hits + this.stats.misses > 0
      ? (this.stats.hits / (this.stats.hits + this.stats.misses) * 100).toFixed(1)
      : 0;
    
    return {
      ...this.stats,
      hitRate: `${hitRate}%`,
      size: this.size,
      maxSize: this.maxSize
    };
  }
}

// ============================================
// React Demo Component
// ============================================

export default function CacheDemo() {
  const cacheRef = useRef(null);
  const [, forceUpdate] = useState(0);
  const [keyInput, setKeyInput] = useState('');
  const [valueInput, setValueInput] = useState('');
  const [ttlInput, setTtlInput] = useState('30');
  const [maxSizeInput, setMaxSizeInput] = useState('5');
  const [defaultTTLInput, setDefaultTTLInput] = useState('30');
  const [lookupKey, setLookupKey] = useState('');
  const [lookupResult, setLookupResult] = useState(null);
  const [log, setLog] = useState([]);

  // Initialize cache
  useEffect(() => {
    cacheRef.current = new LRUCache({
      maxSize: 5,
      defaultTTL: 30000,
      persistenceKey: 'demo-lru-cache'
    });
    forceUpdate(n => n + 1);
  }, []);

  // Auto-refresh to show TTL countdown
  useEffect(() => {
    const interval = setInterval(() => {
      forceUpdate(n => n + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const addLog = (message, type = 'info') => {
    setLog(prev => [...prev.slice(-9), { message, type, time: new Date().toLocaleTimeString() }]);
  };

  const handleSet = () => {
    if (!keyInput.trim()) return;
    const cache = cacheRef.current;
    const ttl = parseInt(ttlInput) * 1000 || cache.defaultTTL;
    
    cache.set(keyInput, valueInput, ttl);
    addLog(`SET "${keyInput}" = "${valueInput}" (TTL: ${ttl/1000}s)`, 'set');
    setKeyInput('');
    setValueInput('');
    forceUpdate(n => n + 1);
  };

  const handleGet = () => {
    if (!lookupKey.trim()) return;
    const cache = cacheRef.current;
    const result = cache.get(lookupKey);
    
    if (result !== undefined) {
      setLookupResult({ found: true, value: result });
      addLog(`GET "${lookupKey}" → "${result}" (HIT)`, 'hit');
    } else {
      setLookupResult({ found: false });
      addLog(`GET "${lookupKey}" → MISS`, 'miss');
    }
    forceUpdate(n => n + 1);
  };

  const handleDelete = (key) => {
    const cache = cacheRef.current;
    cache.delete(key);
    addLog(`DELETE "${key}"`, 'delete');
    forceUpdate(n => n + 1);
  };

  const handleClear = () => {
    cacheRef.current.clear();
    addLog('CLEAR - All entries removed', 'delete');
    setLookupResult(null);
    forceUpdate(n => n + 1);
  };

  const handlePrune = () => {
    const pruned = cacheRef.current.prune();
    addLog(`PRUNE - Removed ${pruned} expired entries`, 'info');
    forceUpdate(n => n + 1);
  };

  const handleReconfigure = () => {
    const newMaxSize = parseInt(maxSizeInput) || 5;
    const newDefaultTTL = parseInt(defaultTTLInput) * 1000 || 30000;
    
    cacheRef.current = new LRUCache({
      maxSize: newMaxSize,
      defaultTTL: newDefaultTTL,
      persistenceKey: 'demo-lru-cache'
    });
    
    addLog(`RECONFIGURE - Max: ${newMaxSize}, TTL: ${newDefaultTTL/1000}s`, 'info');
    forceUpdate(n => n + 1);
  };

  const cache = cacheRef.current;
  if (!cache) return <div className="p-8">Loading...</div>;

  const entries = cache.entries();
  const stats = cache.getStats();

  const formatTTL = (ms) => {
    if (ms === null) return '∞';
    if (ms <= 0) return 'Expired';
    return `${Math.ceil(ms / 1000)}s`;
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-cyan-400 mb-2">LRU Cache with TTL</h1>
          <p className="text-slate-400">Featuring LRU eviction, time-to-live, and localStorage persistence</p>
        </div>

        {/* Stats Bar */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {[
            { label: 'Size', value: `${stats.size}/${stats.maxSize}`, color: 'cyan' },
            { label: 'Hit Rate', value: stats.hitRate, color: 'green' },
            { label: 'Hits', value: stats.hits, color: 'emerald' },
            { label: 'Misses', value: stats.misses, color: 'amber' },
            { label: 'Evictions', value: stats.evictions, color: 'orange' },
            { label: 'Expirations', value: stats.expirations, color: 'red' },
          ].map(({ label, value, color }) => (
            <div key={label} className={`bg-slate-800 rounded-lg p-3 border border-slate-700`}>
              <div className={`text-${color}-400 text-xs uppercase tracking-wide`}>{label}</div>
              <div className="text-xl font-mono font-bold">{value}</div>
            </div>
          ))}
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Set Value */}
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h2 className="text-lg font-semibold text-cyan-400 mb-4">Set Value</h2>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Key"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                className="w-full bg-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <input
                type="text"
                placeholder="Value"
                value={valueInput}
                onChange={(e) => setValueInput(e.target.value)}
                className="w-full bg-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="TTL (seconds)"
                  value={ttlInput}
                  onChange={(e) => setTtlInput(e.target.value)}
                  className="flex-1 bg-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <button
                  onClick={handleSet}
                  className="px-6 py-2 bg-cyan-600 hover:bg-cyan-500 rounded-lg font-semibold transition-colors"
                >
                  SET
                </button>
              </div>
            </div>
          </div>

          {/* Get Value */}
          <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
            <h2 className="text-lg font-semibold text-emerald-400 mb-4">Get Value</h2>
            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Key to lookup"
                  value={lookupKey}
                  onChange={(e) => setLookupKey(e.target.value)}
                  className="flex-1 bg-slate-700 rounded-lg px-4 py-2 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  onClick={handleGet}
                  className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg font-semibold transition-colors"
                >
                  GET
                </button>
              </div>
              {lookupResult && (
                <div className={`p-3 rounded-lg ${lookupResult.found ? 'bg-emerald-900/50 border border-emerald-700' : 'bg-amber-900/50 border border-amber-700'}`}>
                  {lookupResult.found ? (
                    <span className="text-emerald-300">Found: <code className="bg-slate-700 px-2 py-1 rounded">{lookupResult.value}</code></span>
                  ) : (
                    <span className="text-amber-300">Not found (miss or expired)</span>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Configuration */}
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
          <h2 className="text-lg font-semibold text-purple-400 mb-4">Configuration</h2>
          <div className="flex flex-wrap gap-3 items-end">
            <div>
              <label className="text-xs text-slate-400 block mb-1">Max Size</label>
              <input
                type="number"
                value={maxSizeInput}
                onChange={(e) => setMaxSizeInput(e.target.value)}
                className="w-24 bg-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400 block mb-1">Default TTL (sec)</label>
              <input
                type="number"
                value={defaultTTLInput}
                onChange={(e) => setDefaultTTLInput(e.target.value)}
                className="w-24 bg-slate-700 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
              />
            </div>
            <button
              onClick={handleReconfigure}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg font-semibold transition-colors"
            >
              Apply
            </button>
            <button
              onClick={handlePrune}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-500 rounded-lg font-semibold transition-colors"
            >
              Prune Expired
            </button>
            <button
              onClick={handleClear}
              className="px-4 py-2 bg-red-600 hover:bg-red-500 rounded-lg font-semibold transition-colors"
            >
              Clear All
            </button>
          </div>
        </div>

        {/* Cache Contents */}
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
          <h2 className="text-lg font-semibold text-cyan-400 mb-4">
            Cache Contents <span className="text-slate-400 font-normal">(Most → Least Recently Used)</span>
          </h2>
          {entries.length === 0 ? (
            <div className="text-center text-slate-500 py-8">Cache is empty</div>
          ) : (
            <div className="space-y-2">
              {entries.map((entry, idx) => (
                <div
                  key={entry.key}
                  className={`flex items-center justify-between p-3 rounded-lg ${
                    idx === 0 ? 'bg-cyan-900/30 border border-cyan-700' : 
                    idx === entries.length - 1 ? 'bg-orange-900/20 border border-orange-800' : 
                    'bg-slate-700/50'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="text-xs text-slate-500 w-6">#{idx + 1}</span>
                    <code className="text-cyan-300 font-mono">{entry.key}</code>
                    <span className="text-slate-400">=</span>
                    <code className="text-emerald-300 font-mono">{String(entry.value)}</code>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className={`text-sm font-mono ${
                      entry.ttlRemaining && entry.ttlRemaining < 10000 ? 'text-red-400' : 'text-slate-400'
                    }`}>
                      TTL: {formatTTL(entry.ttlRemaining)}
                    </span>
                    <button
                      onClick={() => handleDelete(entry.key)}
                      className="text-red-400 hover:text-red-300 text-sm"
                    >
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity Log */}
        <div className="bg-slate-800 rounded-xl p-5 border border-slate-700">
          <h2 className="text-lg font-semibold text-slate-400 mb-4">Activity Log</h2>
          <div className="font-mono text-sm space-y-1 max-h-40 overflow-y-auto">
            {log.length === 0 ? (
              <div className="text-slate-500">No activity yet</div>
            ) : (
              log.map((entry, idx) => (
                <div key={idx} className={`${
                  entry.type === 'hit' ? 'text-emerald-400' :
                  entry.type === 'miss' ? 'text-amber-400' :
                  entry.type === 'set' ? 'text-cyan-400' :
                  entry.type === 'delete' ? 'text-red-400' :
                  'text-slate-400'
                }`}>
                  <span className="text-slate-500">[{entry.time}]</span> {entry.message}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Implementation Notes */}
        <div className="bg-slate-800/50 rounded-xl p-5 border border-slate-700">
          <h2 className="text-lg font-semibold text-slate-300 mb-3">Implementation Features</h2>
          <ul className="text-slate-400 text-sm space-y-1">
            <li>• <strong className="text-cyan-400">O(1)</strong> get/set/delete operations using HashMap + Doubly Linked List</li>
            <li>• <strong className="text-emerald-400">TTL</strong> per-entry with lazy expiration on access</li>
            <li>• <strong className="text-orange-400">LRU eviction</strong> when cache reaches max capacity</li>
            <li>• <strong className="text-purple-400">localStorage persistence</strong> - data survives page refresh</li>
            <li>• <strong className="text-amber-400">Prune</strong> method for manual cleanup of expired entries</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
