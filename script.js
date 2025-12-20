import {
  action,
  attribute,
  mergePaths,
  root,
} from "https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.0-RC.7/bundles/datastar.js";

const DATASTAR_FETCH_EVENT = "datastar-fetch";
const FINISHED = "finished";
const STARTED = "started";

const prefixMap = new WeakMap();

function getScopePrefix(el, error) {
  console.assert(!!el, "Element is required");
  console.assert(!!error, "runtimeErr function is required");

  let scopeRoot = el.closest(`[data-scope]`);

  if (!scopeRoot) {
    throw error(
      "No scope root found for scoped name. Make sure the element is inside a [data-scope] element.",
    );
  }

  const prefix = prefixMap.get(scopeRoot);
  if (prefix === undefined) {
    throw error("Badly initialized scope root: no prefix found");
  }

  return prefix;
}

function getPrefixedName(el, scopedName, error) {
  const prefix = getScopePrefix(el, error);

  return `_#ds-scoped-${prefix}-${scopedName}`;
}

let scopeCounter = 0;

attribute({
  name: "scope",
  requirement: {
    key: "denied",
    value: "denied",
  },
  apply({ el }) {
    const prefix = scopeCounter++;
    prefixMap.set(el, prefix);

    return () => {
      const removePaths = [];

      for (const key in root) {
        if (key.startsWith(`_#ds-scoped-${prefix}-`)) {
          removePaths.push([key, null]);
        }
      }

      mergePaths(removePaths);
    };
  },
});

action({
  name: "scoped",
  apply(ctx, value) {
    const fullName = getPrefixedName(ctx.el, value, ctx.error);
    return root[fullName];
  },
});

action({
  name: "scopedSet",
  apply(ctx, scopedName, value) {
    const fullName = getPrefixedName(ctx.el, scopedName, ctx.error);
    mergePaths([[fullName, value]]);
  },
});

attribute({
  name: "scoped-indicator",
  requirement: "exclusive",
  apply({ el, key, mods, value, error }) {
    const signalName = getPrefixedName(
      el,
      key ? modifyCasing(key, mods) : value,
      error,
    );

    mergePaths([[signalName, false]]);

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
});
