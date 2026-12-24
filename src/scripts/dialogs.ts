// While a dialog is open the page behind it keeps still: no scrolling under the certificate, the
// index or the film (html.dialog-open, global.css).
export const holdPage = (on: boolean) => document.documentElement.classList.toggle('dialog-open', on);
