import fs from 'node:fs';
import path from 'node:path';

const mobile = path.resolve(process.argv[2] ?? 'apps/mobile');
const here = path.dirname(new URL(import.meta.url).pathname);

const renderCounters = [
  ['app/location/components/FoodItemRow.tsx', 'FoodItemRow'],
  ['app/location/components/CategoryHeader.tsx', 'CategoryHeader'],
  ['components/FoodComponent.tsx', 'FoodComponent'],
  ['app/(tabs)/map.tsx', 'MapPage'],
  ['components/sheets/FiltersSheet.tsx', 'Chip', true],
  ['components/sheets/FiltersSheet.tsx', 'FiltersSheet'],
  ['components/DayStrip.tsx', 'DayStrip'],
];

const edits = [
  {
    file: 'app/_layout.tsx',
    prepend: "import '~/utils/perf';\n",
  },
  {
    file: 'app/(tabs)/(home)/index.tsx',
    prepend:
      "import { hooks as perfHooks, painted, usePerfRender } from '~/utils/perf';\nimport { runHarness } from '~/utils/perf-runs';\nimport { useDatabase as usePerfDatabase } from '~/hooks/useDatabase';\nimport { useQueryClient as usePerfQueryClient } from '@tanstack/react-query';\n",
    anchors: [
      [
        /export default function Home\(\) \{\n/,
        (m) =>
          `${m}  usePerfRender('home');\n  const drizzleDb = usePerfDatabase();\n  const perfQueryClient = usePerfQueryClient();\n  perfHooks.db = drizzleDb;\n`,
      ],
      [
        /\n {2}const handleRefresh = async \(\) => \{\n/,
        (m) =>
          `\n  useEffect(() => {\n    if (!data || data.locations.length === 0) return;\n    painted('home.ready', { locations: data.locations.length });\n    runHarness(drizzleDb, perfQueryClient);\n  }, [data]);\n  perfHooks.home = { setSelectedFilter, types: data?.locationTypes };\n${m}`,
      ],
    ],
  },
  {
    file: 'utils/queries.ts',
    prepend: "import { syncEnded, syncStarted } from '~/utils/perf';\n",
    anchors: [
      [/const syncWithSupabase = singleFlight\(async [^\n]*\n/, (m) => `${m}  syncStarted();\n`],
      [/\n {2}store\.setLastSupabaseQueryTime\(Date\.now\(\)\);\n/, (m) => `\n  syncEnded();${m}`],
    ],
  },
  {
    file: 'services/database/sync.ts',
    optional: true,
    prepend: "import { mark as perfMark } from '~/utils/perf';\n",
    anchors: [
      [
        /( *)const \[shared, remote\] = await Promise\.all\(\[[^\n]*\n/,
        (m, indent) => `${m}${indent}perfMark('sync.fetched');\n`,
      ],
      [
        /( *)await runStatements\(db, sharedTableStatements\(db, shared\)\);\n/,
        (m, indent) =>
          `${indent}const perfShared = Date.now();\n${m}${indent}perfMark('sync.sharedWrite', { ms: Date.now() - perfShared });\n`,
      ],
      [
        /( *)await runStatements\(db, menuDayStatements\(db, date, rows\)\);\n/,
        (m, indent) =>
          `${indent}const perfDay = Date.now();\n${m}${indent}perfMark('sync.dayWrite', { date, ms: Date.now() - perfDay, foods: rows.food_item.length });\n`,
      ],
    ],
  },
  {
    file: 'app/location/[location].tsx',
    prepend:
      "import { hooks as perfHooks, usePerfDay, usePerfLocation, usePerfRender } from '~/utils/perf';\n",
    anchors: [
      [
        /\n {2}const selectedEntries = useMemo\(/,
        (m) =>
          `\n  perfHooks.loc = { setSearchQuery, toggleCategory, startSelecting, stopSelecting, setDate: handleDateChange, items: displayedItems, db: perfHooks.db, location, selectedMenu };\n  usePerfLocation(menuStatus, displayedItems, debouncedSearchQuery);\n  usePerfDay(selectedDate, menuStatus, displayedItems);\n  usePerfRender('location');${m}`,
      ],
    ],
  },
  {
    file: 'hooks/useSearchToday.ts',
    prepend: "import { hooks as perfHooks } from '~/utils/perf';\n",
    append: '\nperfHooks.searchToday = searchToday;\n',
  },
  {
    file: 'app/(tabs)/search/index.tsx',
    prepend: "import { hooks as perfHooks, usePerfRender } from '~/utils/perf';\n",
    anchors: [
      [/export default function Search\(\) \{\n/, (m) => `${m}  usePerfRender('search');\n`],
      [
        /\n {2}const \[query, setQuery\] = useState\(''\);\n/,
        (m) => `${m}  perfHooks.setSearchTabQuery = setQuery;\n`,
      ],
    ],
  },
  {
    file: 'app/location_generic/[location].tsx',
    prepend: "import { mark as perfMark, perfImageUri } from '~/utils/perf';\n",
    anchors: [
      [
        /source=\{\{ uri: locationData\.image as string \}\}/,
        () =>
          "source={{ uri: perfImageUri(locationData.image as string) }}\n              onLoad={() => perfMark('image.loaded')}",
      ],
      [
        /onError=\{\(\) => setImageFailed\(true\)\}/,
        () =>
          "onError={() => {\n                perfMark('image.error');\n                setImageFailed(true);\n              }}",
      ],
    ],
  },
  {
    file: 'hooks/useNow.ts',
    optional: true,
    prepend: "import { hooks as perfHooks } from '~/utils/perf';\n",
    anchors: [
      [
        /( *)const interval = setInterval\(refresh, intervalMs\);\n/,
        (m, indent) =>
          `${m}${indent}perfHooks.nowRefreshers = [...(perfHooks.nowRefreshers ?? []), refresh];\n`,
      ],
      [
        /( *)clearInterval\(interval\);\n/,
        (m, indent) =>
          `${m}${indent}perfHooks.nowRefreshers = perfHooks.nowRefreshers.filter((r: () => void) => r !== refresh);\n`,
      ],
    ],
  },
  ...Object.entries(Object.groupBy(renderCounters, ([file]) => file)).map(([file, counters]) => ({
    file,
    prepend: "import { usePerfRender } from '~/utils/perf';\n",
    anchors: counters.map(([, name, optional]) => [
      new RegExp(`const ${name} = (?:React\\.memo\\(|memo\\()?\\([\\s\\S]*?\\) => \\{\\n`),
      (m) => `${m}  usePerfRender('${name}');\n`,
      optional,
    ]),
  })),
];

const failures = [];
const changed = [];
for (const edit of edits) {
  const file = path.join(mobile, edit.file);
  let src = fs.readFileSync(file, 'utf8');
  for (const [re, fn, optionalAnchor] of edit.anchors ?? []) {
    const hits = src.match(new RegExp(re.source, 'g'))?.length ?? 0;
    if (hits !== 1) {
      const message = `${edit.file}: ${re} matched ${hits} times`;
      if (edit.optional || optionalAnchor) console.warn(`instrument: skipped ${message}`);
      else failures.push(message);
      continue;
    }
    src = src.replace(re, fn);
  }
  src = (edit.prepend ?? '') + src + (edit.append ?? '');
  fs.writeFileSync(file, src);
  changed.push(edit.file);
}
for (const file of ['perf.ts', 'perf-runs.ts']) {
  fs.copyFileSync(path.join(here, file), path.join(mobile, 'utils', file));
}
if (failures.length) {
  console.error(
    `instrument: anchors not found, update scripts/qa/perf/instrument.mjs\n${failures.join('\n')}`,
  );
  process.exit(1);
}
console.log(`instrumented ${changed.length} files`);
