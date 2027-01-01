// The files of every tool, for App.jsx and saved.js.
export const pages = import.meta.glob('./*/{index,Guide,Sample}.jsx');
export const savedFiles = import.meta.glob('./*/saved.js');
