// The rest of the card page beside the balance. Empty strings for what the page does not say.
(text) => {
  const t = text.replace(/\s+/g, ' ')
  const one = (re) => (t.match(re) || [])[1] || ''
  return {
    lastUsed: one(/Card last used: ?(\w{3}-\d\d-\d{4} \d\d:\d\d [AP]M)/),
    autoload: one(/set to AutoLoad (\$[\d,]+\.\d\d)/),
    noPass: /currently have no passes/.test(t),
  }
}
