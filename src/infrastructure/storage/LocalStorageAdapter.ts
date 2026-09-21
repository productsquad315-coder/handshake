export class LocalStorageAdapter {
  private inMemoryStore = new Map<string, string>();

  // TEST ONLY: Simulate process restart
  _exportState(): string {
    return JSON.stringify(Array.from(this.inMemoryStore.entries()));
  }
  _importState(state: string) {
    this.inMemoryStore = new Map(JSON.parse(state));
  }

  private isElectron(): boolean {
    return typeof window !== 'undefined' && 'electronAPI' in window;
  }

  private hasWindow(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
  }

  async get<T>(key: string): Promise<T | null> {
    if (this.isElectron()) {
      const value = await (window as any).electronAPI.storeGet(key);
      if (value) {
        try {
          return JSON.parse(value) as T;
        } catch (e) {
          console.error(`Failed to parse item in SQLite for key: ${key}`, e);
          return null;
        }
      }
      if (this.hasWindow()) {
        const item = window.localStorage.getItem(key);
        if (item) {
          try {
            const parsed = JSON.parse(item) as T;
            await this.set(key, parsed);
            return parsed;
          } catch (e) {}
        }
      }
      return null;
    }

    let item: string | null = null;
    if (this.hasWindow()) {
      item = window.localStorage.getItem(key);
    } else {
      item = this.inMemoryStore.get(key) || null;
    }
    
    if (!item) return null;
    try {
      return JSON.parse(item) as T;
    } catch (e) {
      return null;
    }
  }

  async set<T>(key: string, value: T): Promise<void> {
    const stringified = JSON.stringify(value);
    if (this.isElectron()) {
      await (window as any).electronAPI.storeSet(key, stringified);
      return;
    }
    if (this.hasWindow()) {
      window.localStorage.setItem(key, stringified);
    } else {
      this.inMemoryStore.set(key, stringified);
    }
  }

  async remove(key: string): Promise<void> {
    if (this.isElectron()) {
      await (window as any).electronAPI.storeRemove(key);
    }
    if (this.hasWindow()) {
      window.localStorage.removeItem(key);
    } else {
      this.inMemoryStore.delete(key);
    }
  }
  
  // Test helper
  async _clearInMemory(): Promise<void> {
    this.inMemoryStore.clear();
  }
}
