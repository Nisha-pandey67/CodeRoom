export default function AuthLayout({ title, description, children, alternateLabel, alternateText, alternateAction, onNavigateHome }) {
  return (
    <main className="auth-page min-h-screen bg-[#080b16] px-6 py-12 text-slate-100">
      <div className="ambient-glow pointer-events-none absolute inset-x-0 top-0 h-[650px]" />
      <div className="relative mx-auto flex min-h-[calc(100vh-6rem)] max-w-md flex-col justify-center">
        <button className="auth-brand mx-auto mb-8 flex items-center gap-3" onClick={onNavigateHome} type="button">
          <span className="brand-mark"><span /></span>
          <span className="text-lg font-semibold tracking-tight">coderoom</span>
        </button>
        <section className="auth-card">
          <div className="section-kicker">A BETTER SPACE TO THINK TOGETHER</div>
          <h1>{title}</h1>
          <p className="auth-description">{description}</p>
          {children}
          <p className="auth-alternate">
            {alternateLabel}{' '}
            <button className="auth-link" onClick={alternateAction} type="button">{alternateText}</button>
          </p>
        </section>
        <button className="auth-back" onClick={onNavigateHome} type="button">← Back to CodeRoom</button>
      </div>
    </main>
  )
}
