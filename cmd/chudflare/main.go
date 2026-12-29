// Command chudflare is a small front door for your own servers: it caches,
// limits, checks and blocks, and it keeps serving saved pages when the server
// behind it dies.
package main

import (
	"context"
	"crypto/tls"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"runtime/debug"
	"strings"
	"syscall"
	"time"

	"golang.org/x/crypto/acme"
)

const version = "0.2.0"

const usage = `chudflare: it's over for your origin. we're so back.

  chudflare run    [-config chudflare.json]     serve the sites in the config
  chudflare quick  <origin> [-listen :8080]     put one server behind it, no config
  chudflare init   [-host example.com -https]   write a starter config
  chudflare add    -host b.com -folder ./public put one more site in it
  chudflare report <access.log> [-per-gb 0.09]  what bots cost you
  chudflare version
`

func main() {
	log.SetFlags(log.Ltime)
	if len(os.Args) < 2 {
		fmt.Print(usage)
		os.Exit(2)
	}
	var err error
	switch os.Args[1] {
	case "run":
		err = cmdRun(os.Args[2:])
	case "quick":
		err = cmdQuick(os.Args[2:])
	case "init":
		err = cmdInit(os.Args[2:])
	case "add":
		err = cmdAdd(os.Args[2:])
	case "report":
		err = cmdReport(os.Args[2:])
	case "version", "-v", "--version":
		fmt.Println("chudflare", version)
	case "help", "-h", "--help":
		fmt.Print(usage)
	default:
		fmt.Print(usage)
		os.Exit(2)
	}
	if err != nil {
		log.Fatal("it's over: ", err)
	}
}

func cmdInit(args []string) error {
	f := flag.NewFlagSet("init", flag.ExitOnError)
	path := f.String("config", "chudflare.json", "where to write")
	host := f.String("host", "*", "the site's name, like example.com")
	origin := f.String("origin", "http://127.0.0.1:3000", "the server behind it")
	folder := f.String("folder", "", "serve this folder instead of a server")
	https := f.Bool("https", false, "ports 80 and 443, with a free certificate from Let's Encrypt (you accept their terms)")
	email := f.String("email", "", "where Let's Encrypt may write to you")
	_ = f.Parse(args)
	if _, err := os.Stat(*path); !errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("%s is already there, not touching it", *path)
	}
	c := defaultConfig()
	s := &Site{Host: *host, Origin: *origin, Cache: true, KeepPages: true, DefaultTTL: 3600, RateLimit: 600}
	if *folder != "" {
		dir, err := filepath.Abs(*folder)
		if err != nil {
			return err
		}
		s.Origin, s.Folder = "", dir
	}
	c.Sites = []*Site{s}
	if *https {
		if !publicName(normHost(*host)) {
			return errors.New("https needs the site's full name: -host example.com")
		}
		c.Listen, c.TLSListen, c.AutoTLS, c.ACMEEmail = ":80", ":443", true, *email
	}
	if err := c.normalize(); err != nil {
		return err
	}
	if err := saveConfig(*path, c); err != nil {
		return err
	}
	fmt.Println("wrote", *path)
	return nil
}

// cmdAdd puts one more site in the config. A name already there is left alone.
func cmdAdd(args []string) error {
	f := flag.NewFlagSet("add", flag.ExitOnError)
	path := f.String("config", "chudflare.json", "config file")
	host := f.String("host", "", "the site's name, like example.com")
	origin := f.String("origin", "", "the server behind it")
	folder := f.String("folder", "", "serve this folder instead of a server")
	_ = f.Parse(args)
	c, err := loadConfig(*path)
	if err != nil {
		return err
	}
	name := normHost(*host)
	for _, s := range c.Sites {
		if s != nil && normHost(s.Host) == name {
			fmt.Println(name, "is already there")
			return nil
		}
	}
	s := &Site{Host: name, Origin: *origin, Cache: true, KeepPages: true, DefaultTTL: 3600, RateLimit: 600}
	if *folder != "" {
		if s.Folder, err = filepath.Abs(*folder); err != nil {
			return err
		}
	}
	c.Sites = append(c.Sites, s)
	if err := c.normalize(); err != nil {
		return err
	}
	if err := saveConfig(*path, c); err != nil {
		return err
	}
	fmt.Println("added", name)
	return nil
}

func cmdRun(args []string) error {
	f := flag.NewFlagSet("run", flag.ExitOnError)
	path := f.String("config", "chudflare.json", "config file")
	_ = f.Parse(args)
	c, err := loadConfig(*path)
	if errors.Is(err, fs.ErrNotExist) {
		return fmt.Errorf("no %s here. make one with: chudflare init", *path)
	}
	if err != nil {
		return err
	}
	hadSecret := c.Secret != ""
	app, err := newApp(c, *path)
	if err != nil {
		return err
	}
	if !hadSecret {
		// Keep passes valid across restarts.
		if err := saveConfig(*path, c); err != nil {
			log.Print("could not save the new secret: ", err)
		}
	}
	return serve(app)
}

func cmdQuick(args []string) error {
	f := flag.NewFlagSet("quick", flag.ExitOnError)
	listen := f.String("listen", ":8080", "where visitors connect")
	admin := f.String("admin", "127.0.0.1:9090", "where the dashboard lives")
	attack := f.Bool("under-attack", false, "check every visitor first")
	// Let the origin come before or after the flags.
	origin := ""
	if len(args) > 0 && !strings.HasPrefix(args[0], "-") {
		origin, args = args[0], args[1:]
	}
	_ = f.Parse(args)
	if origin == "" {
		origin = f.Arg(0)
	}
	if origin == "" {
		return errors.New("which server? try: chudflare quick localhost:3000")
	}
	if !strings.Contains(origin, "://") {
		origin = "http://" + origin
	}
	c := defaultConfig()
	c.Listen, c.Admin = *listen, *admin
	c.Sites = []*Site{{Host: "*", Origin: origin, Cache: true, KeepPages: true, DefaultTTL: 3600, RateLimit: 1200, UnderAttack: *attack}}
	app, err := newApp(c, "")
	if err != nil {
		return err
	}
	return serve(app)
}

func server(h http.Handler) *http.Server {
	return &http.Server{
		Handler:           h,
		ReadHeaderTimeout: 10 * time.Second,
		IdleTimeout:       120 * time.Second,
		MaxHeaderBytes:    64 << 10,
	}
}

func serve(app *App) error {
	cfg := app.snap.Load().cfg
	if err := openAdminAllowed(cfg.Admin, cfg.AdminToken); err != nil {
		return err
	}
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	if os.Getenv("GOGC") == "" {
		// Requests leave little behind and saved copies live long, so tidying
		// up less often costs a few megabytes and buys a lot of speed.
		debug.SetGCPercent(400)
	}

	fail := make(chan error, 3)
	var servers []*http.Server
	start := func(addr string, h http.Handler, tlsCfg *tls.Config) error {
		ln, err := net.Listen("tcp", addr)
		if err != nil {
			return err
		}
		s := server(h)
		s.TLSConfig = tlsCfg
		servers = append(servers, s)
		go func() {
			var err error
			if tlsCfg != nil {
				err = s.ServeTLS(ln, "", "")
			} else {
				err = s.Serve(ln)
			}
			if !errors.Is(err, http.ErrServerClosed) {
				fail <- err
			}
		}()
		return nil
	}

	if cfg.Listen != "" {
		if err := start(cfg.Listen, http.HandlerFunc(app.plainHTTP), nil); err != nil {
			return err
		}
		log.Printf("visitors on %s", cfg.Listen)
	}
	if cfg.TLSListen != "" {
		if app.certs == nil && !app.hasCerts() {
			return errors.New("tls_listen is set but no site has a cert and key")
		}
		if err := start(cfg.TLSListen, app, &tls.Config{
			MinVersion: tls.VersionTLS12, GetCertificate: app.getCertificate, NextProtos: []string{"h2", "http/1.1", acme.ALPNProto},
		}); err != nil {
			return err
		}
		log.Printf("visitors on %s with TLS", cfg.TLSListen)
	}
	if err := start(cfg.Admin, app.admin(), nil); err != nil {
		return err
	}
	log.Printf("dashboard on http://%s", cfg.Admin)

	go app.background(ctx)
	if app.certs != nil {
		go app.keepCerts(ctx)
	}

	select {
	case err := <-fail:
		return err
	case <-ctx.Done():
	}
	shutdown, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	for _, s := range servers {
		_ = s.Shutdown(shutdown)
	}
	return nil
}
