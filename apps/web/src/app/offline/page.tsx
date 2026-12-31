export default function OfflinePage() {
  return (
    <main className="ds-page">
      <section className="ds-section ds-stack" role="status">
        <h1>Offline</h1>
        <p>You can reopen saved public pages, but private orders and account data are unavailable offline.</p>
        <a className="ds-button ds-button--primary ds-button--large" href="/products">
          Open public products
        </a>
      </section>
    </main>
  );
}
