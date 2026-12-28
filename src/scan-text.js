// Shared by the screenshot readers of all games: comparing text that may have misread letters.
export const norm = (s) => String(s).normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** The entry of `list`, each with a normalized `key`, that a text names. Allows a few misread letters, but never picks between two close names. */
export function closest(text, list) {
  const key = norm(text);
  if (key.length < 6) return null;
  const exact = list.find((p) => p.key === key);
  if (exact) return exact;
  const [first, second] = list.map((p) => ({ p, d: distance(key, p.key) })).sort((a, b) => a.d - b.d);
  return first && first.d <= first.p.key.length * 0.2 && (!second || second.d - first.d >= 2) ? first.p : null;
}

/** Every different value, compared by what `of` returns. */
export const different = (list, of = JSON.stringify) => [...new Map(list.map((x) => [of(x), x])).values()];
