export const say = (line: string) => {
  process.stdout.write(`${line}\n`);
};

export const fail = (message: string): never => {
  process.stderr.write(`ota: ${message}\n`);
  process.exit(1);
};
