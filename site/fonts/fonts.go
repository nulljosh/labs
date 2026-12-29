// Package fonts carries Chud Sans, so the pages chudflare serves look like the website.
package fonts

import "embed"

//go:embed *.woff2
var FS embed.FS
