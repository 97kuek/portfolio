/** Share one in-flight load during a build. Development must see content edits. */
export function createBuildLoader<T>(load: () => Promise<T>, cache: boolean) {
  if (!cache) return load

  let pending: Promise<T> | undefined
  return () => (pending ??= load())
}
