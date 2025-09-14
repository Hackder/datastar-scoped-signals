import { load } from "https://cdn.jsdelivr.net/gh/starfederation/datastar@main/bundles/datastar.js";

const DATASTAR_FETCH_EVENT = "datastar-fetch";
const FINISHED = "finished";
const STARTED = "started";

const prefixMap = new WeakMap();

function getScopePrefix(el, runtimeErr) {
  const scopeRoot = el.closest(`[data-scope]`);
  if (!scopeRoot) {
    // NOTE: For some reason, if you call PatchElements with the same elemnt.
    // (patch div with an empty div) and the original div contained `data-class` attribute,
    // the attribute expression will be evaluated again with the empty div passed in as `el`
    // even though the empty div does not have the attribute anymore. Therefore we wouldn't
    // find the scope root. (this may be a bug)
    return "placeholder";
    // throw runtimeErr("Element is not inside a scope");
  }

  const prefix = prefixMap.get(scopeRoot);
  if (prefix === undefined) {
    throw runtimeErr("Scope root is missing prefix attribute");
  }

  return prefix;
}

function getPrefixedName(el, scopedName, runtimeErr) {
  const prefix = getScopePrefix(el, runtimeErr);

  return `_#ds-scoped-${prefix}-${scopedName}`;
}

let scopeCounter = 0;

const Scope = {
  type: "attribute",
  name: "scope",
  keyReq: "denied",
  onLoad: ({ el, root, mergePaths, runtimeErr }) => {
    const prefix = scopeCounter++;
    prefixMap.set(el, prefix);

    return () => {
      const toRemove = [];

      for (const key in root) {
        if (key.startsWith(`_#ds-scoped-${prefix}-`)) {
          toRemove.push([key, null]);
        }
      }

      mergePaths(toRemove);
    };
  },
};

const Scoped = {
  type: "action",
  name: "scoped",
  fn: ({ el, root, runtimeErr }, scopedName) => {
    const fullName = getPrefixedName(el, scopedName, runtimeErr);
    return root[fullName];
  },
};

const ScopedSet = {
  type: "action",
  name: "scopedSet",
  fn: ({ el, root, runtimeErr }, scopedName, value) => {
    const fullName = getPrefixedName(el, scopedName, runtimeErr);
    root[fullName] = value;
  },
};

export const ScopedIndicator = {
  type: "attribute",
  name: "scopedIndicator",
  keyReq: "exclusive",
  valReq: "exclusive",
  shouldEvaluate: false,
  onLoad: ({ el, key, mods, mergePaths, value, runtimeErr }) => {
    const scopedSignalName = key ? modifyCasing(key, mods) : value;

    const signalName = getPrefixedName(el, scopedSignalName, runtimeErr);

    mergePaths([[signalName, false]], { ifMissing: true });

    const watcher = (event) => {
      const { type, el: elt } = event.detail;
      if (elt !== el) {
        return;
      }
      switch (type) {
        case STARTED:
          mergePaths([[signalName, true]]);
          break;
        case FINISHED:
          mergePaths([[signalName, false]]);
          break;
      }
    };
    document.addEventListener(DATASTAR_FETCH_EVENT, watcher);
    return () => {
      mergePaths([[signalName, false]]);
      document.removeEventListener(DATASTAR_FETCH_EVENT, watcher);
    };
  },
};

load(Scope, Scoped, ScopedSet, ScopedIndicator);
