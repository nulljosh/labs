// The stored value on a signed-in Compass page: "12.40", "-1.25", or "" when the page has none.
// Every port runs this one function on the page's text.
(text) => {
  const m = text.replace(/\s+/g, ' ').match(/Stored Value ?(?:Learn more)? ?(-?) ?\$ ?([\d,]+\.\d\d)/)
  return m ? m[1] + m[2].replace(/,/g, '') : ''
}
