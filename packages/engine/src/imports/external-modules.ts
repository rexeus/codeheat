const NODE_BUILTINS = new Set([
  "assert",
  "async_hooks",
  "buffer",
  "child_process",
  "cluster",
  "console",
  "constants",
  "crypto",
  "dgram",
  "diagnostics_channel",
  "dns",
  "domain",
  "events",
  "fs",
  "http",
  "http2",
  "https",
  "inspector",
  "module",
  "net",
  "os",
  "path",
  "perf_hooks",
  "process",
  "punycode",
  "querystring",
  "readline",
  "repl",
  "stream",
  "string_decoder",
  "sys",
  "timers",
  "tls",
  "trace_events",
  "tty",
  "url",
  "util",
  "v8",
  "vm",
  "wasi",
  "worker_threads",
  "zlib",
]);
const PROTOCOL = /^(?:node|npm|jsr|https?):/u;

export const splitPackageName = (
  specifier: string,
): { readonly name: string; readonly subpath: string } => {
  const parts = specifier.split("/");
  const nameLength = specifier.startsWith("@") ? 2 : 1;
  return {
    name: parts.slice(0, nameLength).join("/"),
    subpath: parts.slice(nameLength).join("/"),
  };
};

const typesPackageOf = (name: string): string =>
  `@types/${name.startsWith("@") ? name.slice(1).replace("/", "__") : name}`;

export const isAccountedExternal = (
  specifier: string,
  declared: ReadonlySet<string>,
  localNames: ReadonlySet<string>,
): boolean => {
  if (PROTOCOL.test(specifier)) {
    return true;
  }
  const { name } = splitPackageName(specifier);
  return (
    (NODE_BUILTINS.has(name) && !localNames.has(name)) ||
    declared.has(name) ||
    declared.has(typesPackageOf(name))
  );
};
