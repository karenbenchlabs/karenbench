import { useNow } from '../../lib/motion';
import { ago, cx } from '../../lib/format';

export interface AgoProps {
  /* when it happened, on the local clock, in ms. For a feed row use feedSince(feed, row.t). */
  since: number;
  className?: string;
}

/* An age that keeps itself current: "now", "12 s ago", "2 min ago". Goes beside the newest live value. */
export function Ago({ since, className }: AgoProps) {
  const now = useNow(1000);
  const iso = new Date(since).toISOString();
  return (
    <time dateTime={iso} className={cx('t-data', className)}>
      {ago((now - since) / 1000)}
    </time>
  );
}
