import ESpeakNg from 'espeak-ng';

const [speed, text] = process.argv.slice(2);
if (!/^\d{3}$/.test(speed || '') || !text?.trim()) process.exit(2);

const synth = await ESpeakNg({
  arguments: ['-b', '1', '-v', 'kn', '-s', speed, '-w', '/speech.wav', '--', text],
  print: message => process.stderr.write(message + '\n'),
});
process.stdout.write(synth.FS.readFile('/speech.wav'));
