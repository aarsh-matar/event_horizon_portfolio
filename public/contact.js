const emailLink = document.getElementById('contact-email');
const copyEmailButton = document.getElementById('copy-email');
const copyEmailStatus = document.getElementById('copy-email-status');

if (navigator.clipboard?.writeText) {
  copyEmailButton.hidden = false;
  copyEmailButton.addEventListener('click', async () => {
    copyEmailStatus.textContent = '';
    try {
      await navigator.clipboard.writeText(emailLink.textContent.trim());
      copyEmailStatus.textContent = 'Email address copied.';
    } catch {
      copyEmailStatus.textContent = 'Couldn’t copy. Select the email address to copy it manually.';
    }
  });
}
