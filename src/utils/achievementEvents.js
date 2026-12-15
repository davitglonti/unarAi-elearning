export function emitAchievementCheck() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('unarai-achievement-check'));
  }
}

export async function withAchievementCheck(promise) {
  const result = await promise;
  emitAchievementCheck();
  return result;
}
