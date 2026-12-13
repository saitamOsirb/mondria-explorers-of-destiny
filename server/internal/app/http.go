package app

import (
	"net/http"
	"net/http/httputil"
	"net/url"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/auth"
	"github.com/saitamOsirb/mondria-explorers-of-destiny/server/internal/config"
)

func (app *service) routes() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /explorers-campaign", app.campaign)
	for _, path := range []string{"session", "google", "local", "logout"} {
		mux.HandleFunc("POST /auth/"+path, app.authService().Handler)
	}
	if app.platform != nil {
		proxy := httputil.NewSingleHostReverseProxy(app.platform)
		direct := proxy.Director
		proxy.Director = func(r *http.Request) {
			direct(r)
			cookies := r.Cookies()
			r.Header.Del("Cookie")
			for _, cookie := range cookies {
				if cookie.Name != auth.SessionName {
					r.AddCookie(cookie)
				}
			}
		}
		for _, path := range []string{"start", "finish", "callback"} {
			mux.Handle("/auth/sso/"+path, proxy)
		}
	}
	mux.HandleFunc("GET /health", func(writer http.ResponseWriter, request *http.Request) {
		if app.db.Ping(request.Context()) != nil {
			http.Error(writer, "database unavailable", 503)
			return
		}
		writer.Write([]byte("ok"))
	})
	files := http.FileServer(http.Dir(config.Value("EXPLORERS_WEB_DIR", "client/dist")))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.WriteHeader(405)
			return
		}
		// Google Identity Services needs the referrer for HTTP loopback development.
		// Keep the stricter policy for production and other hosts.
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		if host, err := url.Parse("http://" + r.Host); err == nil && r.TLS == nil && local(host.Hostname()) {
			w.Header().Set("Referrer-Policy", "no-referrer-when-downgrade")
		}
		files.ServeHTTP(w, r)
	})
	return mux
}
func local(host string) bool { return host == "127.0.0.1" || host == "localhost" || host == "::1" }
func (app *service) allowed(request *http.Request) bool {
	origin := request.Header.Get("Origin")
	parsed, err := url.Parse(origin)
	return err == nil && parsed.Host != "" && origin == parsed.Scheme+"://"+parsed.Host && (app.origins[origin] || parsed.Scheme == "http" && local(parsed.Hostname()))
}
