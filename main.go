package main

import (
	"fmt"
	"net/http"
	"time"

	"github.com/a-h/templ"
	"github.com/starfederation/datastar-go/datastar"
)

func main() {
	http.Handle("/static/", http.StripPrefix("/static/", http.FileServer(http.Dir("./"))))

	http.HandleFunc("/replace", func(w http.ResponseWriter, r *http.Request) {
		sse := datastar.NewSSE(w, r)

		sse.PatchElements("<div id='switch-0'>Empty</div>")

		time.Sleep(2 * time.Second)

		sse.PatchElementTempl(Switch("switch-0"))
	})

	http.Handle("/", templ.Handler(index()))

	fmt.Println("Starting server on :3000")
	http.ListenAndServe(":3000", nil)
}
