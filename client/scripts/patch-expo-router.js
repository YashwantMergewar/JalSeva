const fs = require('fs');
const path = require('path');

// 1. Patch ActivityContents.js in expo-router
const activityContentsPath = path.join(__dirname, '../node_modules/expo-router/build/views/ActivityContents.js');
if (fs.existsSync(activityContentsPath)) {
  let content = fs.readFileSync(activityContentsPath, 'utf8');
  const targetPattern = "const NativeActivityContents = _reactnative().NativeComponentRegistry.get('ExpoRouterActivityContents', ()=>{";
  if (content.includes(targetPattern)) {
    const replacement = `const NativeComponentRegistry =
    _reactnative().NativeComponentRegistry ||
    (()=>{
        try {
            return require('react-native/Libraries/NativeComponent/NativeComponentRegistry');
        } catch {
            return null;
        }
    })();
const NativeActivityContents =
    NativeComponentRegistry && typeof NativeComponentRegistry.get === 'function'
        ? NativeComponentRegistry.get('ExpoRouterActivityContents', ()=>{`;
    
    content = content.replace(targetPattern, replacement);
    const closingPattern = "}));\nfunction ActivityContents";
    if (content.includes(closingPattern)) {
      content = content.replace(
        closingPattern,
        `})) : _reactnative().View;\nfunction ActivityContents`
      );
    }
    fs.writeFileSync(activityContentsPath, content, 'utf8');
    console.log('[patch-expo] Successfully patched ActivityContents.js in expo-router.');
  } else {
    console.log('[patch-expo] ActivityContents.js is already patched or pattern not found.');
  }
}

// 2. Patch NativeViewManagerAdapter.native.js in expo-modules-core
// The key fix: replace the STATIC ESM import of NativeComponentRegistry with a lazy dynamic require,
// because the static import binds to 'undefined' before the native bridge is ready.
const adapterPaths = [
  path.join(__dirname, '../node_modules/expo/node_modules/expo-modules-core/build/NativeViewManagerAdapter.native.js'),
  path.join(__dirname, '../node_modules/expo-modules-core/build/NativeViewManagerAdapter.native.js'),
];

for (const adapterPath of adapterPaths) {
  if (!fs.existsSync(adapterPath)) continue;

  let content = fs.readFileSync(adapterPath, 'utf8');
  let changed = false;

  // Step A: Replace the static ESM import that pulls NativeComponentRegistry at module-load time.
  // Pattern 1: "import { findNodeHandle, NativeComponentRegistry } from 'react-native';"
  const importPattern1 = "import { findNodeHandle, NativeComponentRegistry } from 'react-native';";
  const importReplacement1 = `import { findNodeHandle } from 'react-native';
// NativeComponentRegistry loaded lazily so it is never undefined at module evaluation time
function _getNativeComponentRegistry() {
    try {
        const rn = require('react-native');
        if (rn && typeof rn.NativeComponentRegistry !== 'undefined' && rn.NativeComponentRegistry) {
            return rn.NativeComponentRegistry;
        }
        return require('react-native/Libraries/NativeComponent/NativeComponentRegistry');
    } catch {
        return null;
    }
}`;

  // Pattern 2 (alternate form with only NativeComponentRegistry):
  const importPattern2 = "import { NativeComponentRegistry } from 'react-native';";
  const importReplacement2 = `// NativeComponentRegistry loaded lazily so it is never undefined at module evaluation time
function _getNativeComponentRegistry() {
    try {
        const rn = require('react-native');
        if (rn && typeof rn.NativeComponentRegistry !== 'undefined' && rn.NativeComponentRegistry) {
            return rn.NativeComponentRegistry;
        }
        return require('react-native/Libraries/NativeComponent/NativeComponentRegistry');
    } catch {
        return null;
    }
}`;

  if (content.includes(importPattern1) && !content.includes('_getNativeComponentRegistry')) {
    content = content.replace(importPattern1, importReplacement1);
    changed = true;
    console.log(`[patch-expo] Replaced static NativeComponentRegistry import in ${adapterPath}`);
  } else if (content.includes(importPattern2) && !content.includes('_getNativeComponentRegistry')) {
    content = content.replace(importPattern2, importReplacement2);
    changed = true;
    console.log(`[patch-expo] Replaced static NativeComponentRegistry import (pattern2) in ${adapterPath}`);
  } else if (!content.includes('_getNativeComponentRegistry')) {
    console.log(`[patch-expo] WARNING: Could not find static import pattern in ${adapterPath} — skipping import patch.`);
  }

  // Step B: Replace the call site(s) of NativeComponentRegistry.get / registry.get
  // Handle already-patched version (has 'registry =' pattern) — undo it and use new approach
  const alreadyPatchedPattern = `    const registry = (typeof NativeComponentRegistry !== 'undefined' && NativeComponentRegistry) || (()=>{
        try {
            return require('react-native/Libraries/NativeComponent/NativeComponentRegistry');
        } catch {
            return null;
        }
    })();
    if (registry && typeof registry.get === 'function') {
        return registry.get(nativeViewName, ()=>{`;

  const freshCallPattern = "    return NativeComponentRegistry.get(nativeViewName, ()=>{";

  const newCallReplacement = `    const _registry = _getNativeComponentRegistry();
    if (_registry && typeof _registry.get === 'function') {
        return _registry.get(nativeViewName, ()=>{`;

  if (content.includes(alreadyPatchedPattern)) {
    content = content.replace(alreadyPatchedPattern, newCallReplacement);
    changed = true;
    console.log(`[patch-expo] Replaced already-patched registry call in ${adapterPath}`);
  } else if (content.includes(freshCallPattern)) {
    content = content.replace(freshCallPattern, newCallReplacement);
    changed = true;
    console.log(`[patch-expo] Replaced fresh NativeComponentRegistry.get call in ${adapterPath}`);
  } else {
    console.log(`[patch-expo] Call site already patched or not found in ${adapterPath}`);
  }

  // Step C: Ensure closing brace has fallback (handle both old and new closings)
  const oldFallbackPattern = `    });
    }
    try {
        const rn = require('react-native');
        const legacyRequire = rn.requireNativeComponent || require('react-native/Libraries/ReactNative/requireNativeComponent').default;
        if (typeof legacyRequire === 'function') {
            return legacyRequire(nativeViewName);
        }
    } catch {}
    return require('react-native').View;
}`;
  const simpleFallbackPattern = "    });\n}";
  const newFallback = `    });
    }
    return require('react-native').View;
}`;

  if (!content.includes(oldFallbackPattern) && content.includes(simpleFallbackPattern)) {
    // Replace only the first occurrence of the closing pattern
    const idx = content.indexOf(simpleFallbackPattern);
    if (idx !== -1) {
      content = content.slice(0, idx) + newFallback + content.slice(idx + simpleFallbackPattern.length);
      changed = true;
      console.log(`[patch-expo] Added fallback closing in ${adapterPath}`);
    }
  } else if (content.includes(oldFallbackPattern)) {
    // Replace old verbose fallback with simple one
    content = content.replace(oldFallbackPattern, newFallback);
    changed = true;
    console.log(`[patch-expo] Simplified fallback in ${adapterPath}`);
  }

  if (changed) {
    fs.writeFileSync(adapterPath, content, 'utf8');
    console.log(`[patch-expo] Successfully patched ${adapterPath}`);
  } else {
    console.log(`[patch-expo] No changes needed for ${adapterPath}`);
  }
}
