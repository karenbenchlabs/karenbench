import { POST, PROOF } from '../../content/content';
import { cx } from '../../lib/format';
import { Button } from '../../ui';
import s from './PostCard.module.css';

/* The post that asked for this, as a request slip in our own print: who, when, the exact words, the link.
   It quotes the post. It does not imitate the interface it was posted on.
   On a phone the label strip is dropped (the line above the card already says what this is) and the date
   moves down beside the link, which saves a fifth of the height where height is scarcest. */
export default function PostCard({ className }: { className?: string }) {
  return (
    <figure className={cx(s.card, className)}>
      <figcaption className={s.strip}>
        <span className={cx(s.label, 't-label')}>{PROOF.kicker}</span>
        <time className={cx(s.when, 't-data')} dateTime={POST.iso}>
          {POST.date}
          <span className={s.time}>, {POST.time}</span>
        </time>
      </figcaption>
      <div className={s.body}>
        <p className={s.who}>
          <span className={s.author}>{POST.author}</span>
          <span className={cx(s.handle, 't-data')}>{POST.handle}</span>
        </p>
        <blockquote className={s.quote} cite={POST.url}>
          <p>{POST.text}</p>
        </blockquote>
        <p className={s.foot}>
          <time className={cx(s.whenFoot, 't-data')} dateTime={POST.iso}>
            {POST.date}
          </time>
          <Button variant="quiet" arrow="out" href={POST.url} className={s.link}>
            {PROOF.linkLabel}
          </Button>
        </p>
      </div>
    </figure>
  );
}
