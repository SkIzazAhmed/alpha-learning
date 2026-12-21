export default function Challenge({ station, done }) {
  return (
    <section aria-labelledby="challenge-heading" className="station-challenge">
      <h2 id="challenge-heading">Challenge</h2>
      <p>{station.challenge.text}</p>
      {/* Always rendered, so screen readers announce the change to "Challenge done". */}
      <p role="status" aria-live="polite">
        {done ? 'Challenge done' : '+20 XP'}
      </p>
    </section>
  )
}
