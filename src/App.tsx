import { BookShell } from './shell';
import { PUZZLE_REGISTRY } from './puzzles/registry';

export function App() {
  return (
    <BookShell
      registry={PUZZLE_REGISTRY}
      libraryUrl="./puzzles/library.json"
      manifestUrl="./puzzles/vol1/manifest.json"
    />
  );
}
