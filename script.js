import {
  action,
  attribute,
  mergePaths,
  root,
} from "https://cdn.jsdelivr.net/gh/starfederation/datastar@1.0.0-RC.6/bundles/datastar.js";

const DATASTAR_FETCH_EVENT = "datastar-fetch";
const FINISHED = "finished";
const STARTED = "started";

const prefixMap = new WeakMap();

function getScopePrefix(el, error) {
  console.assert(!!el, "Element is required");
  console.assert(!!error, "runtimeErr function is required");

  let scopeRoot = el.closest(`[data-scope]`);

  if (!scopeRoot) {
    // NOTE: Currently data-class reexecutes the expression after it's been removed
    // from the attribute list. Meaning, if you have an element with data-scope and
    // data-class, when you patch it from the server to remove both attributes, data-class
    // will reexecute it's expression with the MODIFIED element (without both attributes).
    // If you call @scoped('something') within the data-class expression, it may fail to
    // find a scope root, if you don't have any other ancestor with data-scope.
    // This is a bug, and should be fixed in the next release: https://github.com/starfederation/datastar/issues/1060
    //
    // This is a slow path that tries to work around the behavior described above.
    // If the element is not removed fully from the tree, we can try to find it
    // in our prefixMap by walking up the tree.
    let current = el;
    while (!prefixMap.has(current)) {
      current = current.parentElement;
      if (!current) {
        break;
      }
    }

    if (current) {
      scopeRoot = current;
    } else {
      throw error(
        "No scope root found for scoped name. Make sure the element is inside a [data-scope] element.",
      );
    }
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
  apply({ el, rx }) {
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
