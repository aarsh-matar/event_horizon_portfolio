const counter = document.querySelector('#visits');

function browserId() {
  try {
    const existing = localStorage.getItem('aarsh-visitor');
    if (existing) return existing;
    const id = crypto.randomUUID();
    localStorage.setItem('aarsh-visitor', id);
    return id;
  } catch {
    // Browsers without persistent storage can still read the total.
    return undefined;
  }
}

(async () => {
  try {
    const id = navigator.locks
      ? await navigator.locks.request('aarsh-visitor', browserId)
      : browserId();
    const response = await fetch('/api/visits', id ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    } : {});
    if (!response.ok) throw new Error();
    const { total } = await response.json();
    counter.textContent = new Intl.NumberFormat().format(total) + (total === 1 ? ' unique browser' : ' unique browsers');
  } catch {
    counter.textContent = 'Visitor count unavailable';
  }
})();
