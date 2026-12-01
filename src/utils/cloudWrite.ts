// A UI timeout does not cancel a Firestore write. Keep that write accounted for
// until the SDK reports its outcome, even if the form closes in the meantime.
let unconfirmedWrites = 0;

export async function withWriteTimeout<T>(
  start: () => Promise<T>,
  { timeoutMs = 12_000, onLateSuccess }: { timeoutMs?: number; onLateSuccess?: () => void } = {},
): Promise<T> {
  if (unconfirmedWrites > 0) throw new Error('WRITE_UNCONFIRMED');
  const write = start();
  let timedOut = false;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      timedOut = true;
      unconfirmedWrites++;
      reject(new Error('WRITE_TIMEOUT'));
    }, timeoutMs);
    write.then(
      (value) => {
        clearTimeout(timer);
        if (timedOut) {
          unconfirmedWrites--;
          onLateSuccess?.();
        }
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        if (timedOut) unconfirmedWrites--;
        reject(error);
      },
    );
  });
}

export function writeErrorMessage(error: unknown, timedOut: string, fallback: string) {
  if (error instanceof Error && error.message === 'WRITE_UNCONFIRMED') {
    return '上一筆異動仍在等候雲端回覆，請稍候再查看月曆。';
  }
  return error instanceof Error && error.message === 'WRITE_TIMEOUT' ? timedOut : fallback;
}
