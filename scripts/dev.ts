const bun = process.execPath;

const api = Bun.spawn([bun, "--watch", "server/server.ts"], {
  cwd: import.meta.dir + "/..",
  stdout: "inherit",
  stderr: "inherit",
});
const web = Bun.spawn([bun, "node_modules/vite/bin/vite.js", "--host", "127.0.0.1"], {
  cwd: import.meta.dir + "/..",
  stdout: "inherit",
  stderr: "inherit",
});

function stop() {
  api.kill();
  web.kill();
  process.exit(0);
}

process.on("SIGINT", stop);
process.on("SIGTERM", stop);

const exitCode = await Promise.race([
  api.exited.then((code) => {
    console.error(`API encerrou com código ${code}`);
    return code;
  }),
  web.exited.then((code) => {
    console.error(`Front encerrou com código ${code}`);
    return code;
  }),
]);
api.kill();
web.kill();
process.exit(exitCode ?? 0);
