in v3, I repeated what I did with v2, but without the xml tags. It produced a much better output:

You are an expert software developer specializing in TypeScript and system design. Your goal is to write clean, well-structured, production-ready code for a caching system. Maintain a technical and precise tone. Here are the requirements for this task:
* Create a caching layer with the following features:
   * Time-to-live (TTL) for entries - entries expire after specified duration
   * Least Recently Used (LRU) eviction when cache is full
   * Persistence to localStorage (browser) or file system (Node.js)
   * Configurable maximum size
* Provide methods for: get, set, delete, clear, and stats
* Handle edge cases: expired entries, full cache, persistence failures
* Include proper TypeScript types 
Important rules:
* Write complete, runnable TypeScript code with all imports
* Follow TypeScript best practices with proper typing
* Implement efficient data structures for LRU (consider Map + doubly linked list)
* Handle all edge cases gracefully
* Make persistence layer abstracted/pluggable if possible
* If any requirement is ambiguous, state your assumption Now, implement the caching layer. Before writing the code, think through your approach step by step.

Output:

I'll design and implement a production-ready caching system with TTL, LRU eviction, and pluggable persistence. Let me think through the approach step by step.

## Design Approach

### Data Structures
- **Map + Doubly Linked List** for O(1) LRU operations:
  - Map provides O(1) key lookup
  - Doubly linked list maintains access order (most recent at head, least recent at tail)
  - Moving a node to head on access is O(1)
  - Evicting from tail is O(1)

### Architecture
1. **`PersistenceAdapter` interface** - abstracts storage (localStorage, file system, or custom)
2. **`CacheEntry<T>`** - stores value, TTL metadata, and linked list pointers
3. **`Cache<T>`** - main class with LRU + TTL logic
4. **Concrete adapters** - `LocalStorageAdapter`, `FileSystemAdapter`, `MemoryAdapter`

### Assumptions
- TTL is specified in milliseconds
- Size refers to number of entries (not byte size)
- Persistence is synchronous for simplicity (could be extended to async)
- Stats include hit rate, miss rate, eviction count
- Expired entries are cleaned up lazily on access + periodically

Let me implement this:Now let me create a comprehensive test file to demonstrate the functionality:Now let me create a package.json and tsconfig.json to make this a complete runnable project:Now let me create an example usage file:Let me install dependencies and run the tests:I need to add the DOM lib for localStorage types. Let me fix the tsconfig:There's an issue with the persistence tests. The problem is that the persistence happens during `set`, but after destroying the cache we create a new one, and the order of loading might be incorrect. Let me debug and fix this:I see the issue. When I call `destroy()`, it calls `clear()`, which clears the persistence too! Let me fix this:The `destroy()` method calls `clear()` which clears persistence. I need to modify `destroy()` to NOT clear persistence (that's the point of persistence - it survives restarts). Let me fix this:All 25 tests pass. Now let me run the example to make sure it works:Let me fix the example file to use proper async/await structure:All examples run successfully. Let me also verify the TypeScript compiles properly:Let me copy everything to the outputs directory:I've created a complete, production-ready TypeScript caching system. Here's a summary of what's included:

## Architecture

**Data Structures**: Uses `Map` + doubly linked list for O(1) operations on all LRU operations (get, set, evict).

**Core Components**:
- `Cache<T>` - Main generic cache class
- `LRUNode<T>` - Doubly linked list node with TTL metadata
- `PersistenceAdapter` - Interface for pluggable storage backends
- Three concrete adapters: `MemoryAdapter`, `LocalStorageAdapter`, `FileSystemAdapter`

## API Methods

| Method | Description |
|--------|-------------|
| `get(key)` | Retrieve value (marks as recently used) |
| `set(key, value, options?)` | Store value with optional TTL override |
| `delete(key)` | Remove entry |
| `has(key)` | Check existence (respects expiration) |
| `clear()` | Remove all entries and persistence |
| `stats()` | Get hit/miss rates, eviction counts, etc. |
| `keys()` | Get keys ordered by recency |
| `getTTL(key)` | Get remaining TTL in milliseconds |
| `touch(key, ttl?)` | Reset/extend TTL |
| `cleanup()` | Manually remove expired entries |
| `persist()` | Force save to persistence |
| `destroy()` | Clean up resources |

## Key Features

1. **TTL**: Per-entry or default TTL, lazy expiration on access, optional periodic cleanup
2. **LRU**: Automatic eviction of least-recently-used entries when full
3. **Persistence**: Abstracted via adapter pattern - swap localStorage/filesystem/custom
4. **Type Safety**: Full generics support for cached values
5. **Statistics**: Tracks hits, misses, evictions, expirations, hit rate

## Usage

```bash
npm install
npm test     # Run 25 unit tests
npm run example  # See all features in action
```

