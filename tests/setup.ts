// Minimal localStorage stub so zustand/persist (session store) can be
// imported in the Node test environment without a browser.
const backing = new Map<string, string>();
const localStorageStub: Storage = {
  getItem: (k) => backing.get(k) ?? null,
  setItem: (k, v) => { backing.set(k, String(v)); },
  removeItem: (k) => { backing.delete(k); },
  clear: () => { backing.clear(); },
  key: () => null,
  length: 0,
};
Object.defineProperty(globalThis, "localStorage", { value: localStorageStub, configurable: true });
