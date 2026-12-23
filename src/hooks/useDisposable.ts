import { useEffect, useMemo, type DependencyList } from 'react';

/**
 * `useMemo` for GPU resources (geometries, materials, meshes) created
 * imperatively: the value is disposed when deps change or on unmount, so
 * switching quality levels never leaks GPU memory.
 */
export function useDisposable<T extends { dispose(): void }>(factory: () => T, deps: DependencyList): T {
  // the deps come from the caller, where ESLint checks them (additionalHooks in eslint.config.js)
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const value = useMemo(factory, deps);
  useEffect(() => () => value.dispose(), [value]);
  return value;
}
