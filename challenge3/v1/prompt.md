To get a baseline of what claude will do with only the most basic prompt, I gave the following input:


can you give me a claude artifact that can do the following:



Task: Caching layer with TTL, LRU eviction, persistence

Time-to-live (TTL) for entries
Least Recently Used (LRU) eviction when full
Persistence to localStorage or file
Configurable max size


Here was the output:


I'll create a React artifact that demonstrates a fully-featured caching system with TTL, LRU eviction, and persistence to localStorage.Here's an interactive LRU Cache demo with all the features you requested:

**Core Implementation:**
- **O(1) operations** using a HashMap + Doubly Linked List combination
- **TTL (Time-to-Live)** - configurable per-entry, with lazy expiration on access
- **LRU Eviction** - automatically evicts least recently used items when at capacity
- **localStorage Persistence** - survives page refreshes

**The `LRUCache` class API:**
- `set(key, value, ttl?)` - store with optional TTL
- `get(key)` - retrieve (moves to front, returns undefined if expired/missing)
- `has(key)` - check existence
- `delete(key)` - remove entry
- `clear()` - remove all
- `prune()` - manually remove all expired entries
- `entries()` - get all entries in LRU order
- `getStats()` - hit rate, evictions, expirations, etc.

Try setting a few values with short TTLs and watch them expire, or fill the cache beyond capacity to see LRU eviction in action.


Comments:

To see the output file see @cache-demo.jsx

