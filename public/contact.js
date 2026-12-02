if (navigator.clipboard?.writeText) {
  for (const email of document.querySelectorAll('.contact-email')) {
    const address = email.querySelector('a').textContent.trim();
    const button = email.querySelector('.copy-email');
    const status = email.querySelector('.copy-email-status');
    button.hidden = false;
    button.addEventListener('click', async () => {
      status.textContent = '';
      try {
        await navigator.clipboard.writeText(address);
        status.textContent = 'Email address copied.';
      } catch {
        status.textContent = 'Couldn’t copy. Select the email address to copy it manually.';
      }
    });
  }
}
