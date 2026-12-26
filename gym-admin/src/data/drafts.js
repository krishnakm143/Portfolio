// Typed text survives a reload or a closed app on the phone, until the tab ends or someone logs out.
const PREFIX = "gym-draft:";

export function readDraft(key) {
  if (!key) return null;
  try {
    return JSON.parse(sessionStorage.getItem(PREFIX + key));
  } catch {
    return null;
  }
}

export function writeDraft(key, value) {
  if (!key) return;
  try {
    if (value === null) sessionStorage.removeItem(PREFIX + key);
    else sessionStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // Private mode without storage: the form still works, only the draft is missing.
  }
}

export function clearDrafts() {
  try {
    Object.keys(sessionStorage).filter(key => key.startsWith(PREFIX)).forEach(key => sessionStorage.removeItem(key));
  } catch {
    // Nothing stored, nothing to clear.
  }
}
