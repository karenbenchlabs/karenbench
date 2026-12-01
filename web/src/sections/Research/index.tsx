import { PEN, RESEARCH, SITE } from '../../content/content';
import { cx } from '../../lib/format';
import { Button, Mark, PenNote, Section, SectionHead } from '../../ui';
import Behaviours from './Behaviours';
import Timeline from './Timeline';
import s from './Research.module.css';

/* The word this is all about, as a dictionary prints it: the entry word, the sense, the second sense,
   and whose dictionary it is. The quote is exact. */
function Definition() {
  const d = RESEARCH.definition;
  return (
    <figure className={s.entry}>
      <p className={s.entryWord}>Karen</p>
      <blockquote className={s.entryQuote}>
        <p className={s.entrySense}>{d.text}</p>
        <p className={s.entryAlso}>{d.also}</p>
      </blockquote>
      <figcaption className={s.entryFoot}>
        <span className={cx(s.entryBy, 't-label')}>{d.by}</span>
        <PenNote className={s.pen} tilt={-4}>
          {PEN.research}
        </PenNote>
      </figcaption>
    </figure>
  );
}

/* What the reading showed: three rows, the finding and then what it means for the test. */
function Findings() {
  return (
    <ol className={s.findings}>
      {RESEARCH.findings.map((f, i) => (
        <li key={f.title} className={s.finding}>
          <span className={cx(s.findingNo, 't-data')} aria-hidden="true">
            {i + 1}
          </span>
          <h3 className={cx(s.findingTitle, 't-h3')}>{f.title}</h3>
          <p className={cx(s.findingBody, 't-body')}>{f.body}</p>
        </li>
      ))}
    </ol>
  );
}

/* The model makers' own rule books, quoted. "OpenAI, Model Spec" is the maker, then the document. */
function Makers() {
  const m = RESEARCH.makers;
  return (
    <div className={s.makers}>
      <header className={s.makersHead}>
        <h3 className="t-h3">{m.title}</h3>
        <p className={cx(s.makersBody, 't-body')}>{m.body}</p>
      </header>
      <ul className={s.quotes}>
        {m.quotes.map((q) => {
          const cut = q.by.indexOf(', ');
          const maker = cut < 0 ? q.by : q.by.slice(0, cut);
          const book = cut < 0 ? '' : q.by.slice(cut + 2);
          return (
            <li key={q.by} className={s.quote}>
              <figure className={s.quoteFigure}>
                <figcaption className={s.quoteBy}>
                  <Mark model={maker} size={36} />
                  <span className={s.quoteWho}>
                    <span className={s.quoteMaker}>{maker}</span>
                    {book ? <span className={s.quoteBook}>{book}</span> : null}
                  </span>
                </figcaption>
                <blockquote className={s.quoteText}>
                  <p>{q.text}</p>
                </blockquote>
              </figure>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* The research: where the definition came from, what the reading showed, how each behaviour became
   something we measure, what the makers say themselves, the history of the word, and the paper. */
export default function Research() {
  return (
    <Section id="research" tone="paper">
      <SectionHead id="research" kicker={RESEARCH.kicker} title={RESEARCH.title} body={RESEARCH.body} />

      <div className={s.opening}>
        <Definition />
        <Findings />
      </div>

      <div className={s.block}>
        <Behaviours />
      </div>

      <div className={s.block}>
        <Makers />
      </div>

      <div className={s.block}>
        <Timeline />
      </div>

      <p className={s.paper}>
        <Button variant="secondary" arrow="right" href={SITE.paper}>
          {RESEARCH.paperLabel}
        </Button>
      </p>
    </Section>
  );
}
