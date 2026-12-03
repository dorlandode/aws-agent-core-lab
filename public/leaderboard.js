// Document-relative requests preserve a reverse proxy's hosting prefix.
const endpoint = new URL('api/scores', new URL('./', document.baseURI));

async function request(options) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(endpoint, { cache: 'no-store', ...options, signal: controller.signal, headers: { Accept: 'application/json', ...options?.headers } });
    let result;
    try { result = await response.json(); }
    catch { throw new Error(`The leaderboard returned an unreadable response (HTTP ${response.status}). Please retry.`); }
    if (!response.ok) throw new Error(typeof result.error === 'string' ? result.error : `Leaderboard request failed (HTTP ${response.status}).`);
    if (!Array.isArray(result.scores) || !result.scores.every((entry) =>
      typeof entry.name === 'string' && Number.isInteger(entry.score) && typeof entry.created_at === 'string'
    )) throw new Error('The leaderboard returned an unexpected response. Please retry.');
    return result;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The leaderboard took too long to respond. Please retry.');
    throw error;
  } finally { clearTimeout(timeout); }
}
export async function loadScores() { return (await request()).scores; }
export async function saveScore(name, score) {
  const result = await request({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, score }),
  });
  if (!result.entry || typeof result.entry.name !== 'string' || !Number.isInteger(result.entry.score)) {
    throw new Error('The leaderboard did not confirm your saved entry. Refresh the board before retrying.');
  }
  return result;
}
