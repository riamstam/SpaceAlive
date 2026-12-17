// Even headless Chrome can abort in macOS _RegisterApplication before opening a page.
if (process.platform === 'darwin' && process.env.CODEX_SANDBOX === 'seatbelt') {
  console.error('Browser test blocked before launch. Run npm run smoke outside the macOS sandbox.')
  process.exit(1)
}
