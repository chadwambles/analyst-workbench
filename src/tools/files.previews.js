// The files of every tool, for App.jsx and saved.js. files.live.js has the same, without
// the tools that only previews have.
export const pages = import.meta.glob('./*/{index,Guide,Sample}.jsx');
export const savedFiles = import.meta.glob('./*/saved.js');
