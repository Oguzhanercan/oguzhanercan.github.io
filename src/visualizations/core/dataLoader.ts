/**
 * Lightweight JSON and CSV loader for local scientific datasets under /visualization-data/.
 */

export async function loadVisualizationData<T = unknown>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch visualization data (${response.status}): ${url}`);
  }
  if (url.toLowerCase().endsWith('.csv')) {
    const text = await response.text();
    return parseCsv(text) as unknown as T;
  }
  return (await response.json()) as T;
}

export function parseCsv(text: string): Array<Record<string, string | number>> {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',').map((c) => c.trim());
    const row: Record<string, string | number> = {};
    headers.forEach((h, i) => {
      const val = cells[i] ?? '';
      const num = Number(val);
      row[h] = val !== '' && !Number.isNaN(num) ? num : val;
    });
    return row;
  });
}
