export type CoachStep = 1 | 2 | 3 | 'done'

interface Props {
  step: CoachStep
  /** step 3 has two parts: pick the substitute, then send the message */
  sendPhase: boolean
  onStep1: () => void
  onStep2: () => void
  onJump: (visitId: string) => void
  onFlu: () => void
  onPhone: () => void
  onHide: () => void
}

const STEPS = ['Merkitse Aino sairaaksi', 'Valitse avoin käynti', 'Vahvista sijainen ja lähetä viesti']

/**
 * Guided "Kokeile näin": shows only the current step, says exactly where to click,
 * offers a button that does it, and makes the target on the page pulse (see [data-coach] in CSS).
 */
export function Coach({ step, sendPhase, onStep1, onStep2, onJump, onFlu, onPhone, onHide }: Props) {
  const current = step === 'done' ? 4 : step
  return (
    <section className="coach" aria-label="Kokeile näin" aria-live="polite">
      <span className="coach__label">Kokeile näin</span>
      <div className="coach__steps" aria-hidden>
        {STEPS.map((s, i) => (
          <span key={s} className={`coach__dot${i + 1 < current ? ' is-done' : i + 1 === current ? ' is-current' : ''}`}>
            {i + 1 < current ? '✓' : i + 1}
          </span>
        ))}
      </div>

      <div className="coach__text">
        {step === 1 && (
          <>
            <strong>Vaihe 1/3: Merkitse Aino sairaaksi maanantaille 7.12.</strong> Paina painiketta oikealla. Se avaa maanantain ja merkitsee Ainon (taulun ylin rivi) sairaaksi.
          </>
        )}
        {step === 2 && (
          <>
            <strong>Vaihe 2/3: Valitse avoin käynti.</strong> Kattamattomat käynnit ovat punaisia. Klikkaa punaista käyntiä taululla tai oikealla olevasta listasta.
          </>
        )}
        {step === 3 && !sendPhase && (
          <>
            <strong>Vaihe 3/3: Vahvista sijainen.</strong> Oikealla näkyvät ehdokkaat perusteluineen. Paina sykkivää vihreää painiketta.
          </>
        )}
        {step === 3 && sendPhase && (
          <>
            <strong>Vaihe 3/3: Lähetä viesti.</strong> Asiakkaalle on valmis viesti oikealla. Paina <b>Lähetä asiakasviesti</b>.
          </>
        )}
        {step === 'done' && (
          <>
            <strong>Valmista! ✓</strong> Kokeile vielä:
          </>
        )}
      </div>

      <div className="coach__actions">
        {step === 1 && (
          <button className="btn btn--primary btn--small" onClick={onStep1}>
            Merkitse Aino sairaaksi
          </button>
        )}
        {step === 2 && (
          <button className="btn btn--primary btn--small" onClick={onStep2}>
            Avaa ensimmäinen avoin käynti
          </button>
        )}
        {step === 'done' && (
          <>
            <button className="btn btn--secondary btn--small" onClick={() => onJump('c02-12-07')}>
              Koira-allergia (11.15)
            </button>
            <button className="btn btn--secondary btn--small" onClick={() => onJump('c03-12-07')}>
              Parikäynti (13.45)
            </button>
            <button className="btn btn--secondary btn--small" onClick={() => onJump('c04-12-07')}>
              Ei sijaista (16.30)
            </button>
            <button className="btn btn--primary btn--small" onClick={onFlu}>
              Flunssapäivä: Kata kaikki
            </button>
            <button className="btn btn--secondary btn--small" onClick={onPhone}>
              📱 Siivoojan näkymä ↗
            </button>
          </>
        )}
      </div>

      <button className="icon-btn" onClick={onHide} aria-label="Piilota ohje" title="Piilota ohje">
        ✕
      </button>
    </section>
  )
}
