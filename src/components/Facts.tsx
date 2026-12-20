import { CONFIDENCE, FACTS } from '~/content/facts'

export function Facts() {
  return (
    <section className="band" id="facts">
      <div className="wrap">
        <div className="head">
          <h2>What the editor rests on</h2>
          <p className="sub">
            Checked in files means checked against real saves or the game's files, which says nothing yet about how the game behaves. Only an
            experiment marked “Worked in game” confirms anything.
          </p>
        </div>
        <dl className="fl">
          {FACTS.map((f) => (
            <div key={f.k}>
              <dt>{f.k}</dt>
              <dd>
                {f.v} <span className={`conf ${f.c === 'files' ? 'v' : ''}`}>{CONFIDENCE[f.c]}</span>
                {f.s.map((s) => (
                  <span key={s.u}>
                    {' '}
                    <a href={s.u} rel="noopener">
                      {s.t}
                    </a>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}
