const counter = document.querySelector('#visits');
(async () => {
  try {
    let id;
    try {
      id = localStorage.getItem('aarsh-visitor');
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem('aarsh-visitor', id);
      }
    } catch {
      // Browsers blocking storage can still read the total.
    }
    const response = await fetch('/api/visits', id ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    } : {});
    if (!response.ok) throw new Error();
    const { total } = await response.json();
    counter.textContent = new Intl.NumberFormat().format(total) + ' unique browsers';
  } catch {
    counter.textContent = 'Visitor count unavailable';
  }
})();
