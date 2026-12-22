import { ink } from "./plants";

/** Icons, 24 pixels square. Each letter is a colour from the shared ink. */
const art = {
  blog: [
    "........................",
    "........................",
    ".....kkkkkkkkkkkkkk.....",
    ".....BBbbbbbbbbbbbbk....",
    "...kBBBbbbbbbbbbbbBk....",
    "...kBBBbwwwwwwwwwbBk....",
    "...kBBBbwwwwwwwwwbBk....",
    "...kBBBbwggwwwggwbBk....",
    "...kBBBbwgGgwggGwbBk....",
    "...kBBBbwwgGGwGwwbBk....",
    "...kBBBbwwwgGGwwwbBk....",
    "...kBBBbwwwwGwwwwbBk....",
    "...kBBBbwwwwGwwwwbBk....",
    "...kBBBbwwwwGwwwwbBk....",
    "...kBBBbwwwwwwwwwbBk....",
    "...kBBBblllllllllbBk....",
    "...kBBBbbbbbbbbbbbBk....",
    "...kBBBbbbbbbbbbbbBk....",
    "...kBBBbbbbbbbbbbbBk....",
    "...kBwwwwwwwwwrRwwwk....",
    "...kBlllllllllrRlllk....",
    "....kkkkkkkkkkrRkkk.....",
    "..............kk........",
    "........................",
  ],
  snippets: [
    "........................",
    "........................",
    "........................",
    "......www......www......",
    "....wwwww......wwwww....",
    "....wwlBB......BBwwl....",
    "....wwl..........wwl....",
    "....wwl..........wwl....",
    "....wwl....yy....wwl....",
    "....wwl....yY....wwl....",
    "...wwlB....BB....Bwwl...",
    "..wwlB............Bwwl..",
    "..wwl......yy......wwl..",
    "..Bwwl.....yY.....wwlB..",
    "...Bwwl....BY....wwlB...",
    "....wwl....YB....wwl....",
    "....wwl....B.....wwl....",
    "....wwl..........wwl....",
    "....wwl..........wwl....",
    "....wwwwl......wwwwl....",
    "....BBwwl......wwlBB....",
    "......BBB......BBB......",
    "........................",
    "........................",
  ],
  tools: [
    "........................",
    ".....k.k.......kkk......",
    "....ksksk.....kyyYk.....",
    "....kskDk.....kyyYk.....",
    "....kssDk.....kyyYk.....",
    ".....kSDk.....kyyYk.....",
    ".....kSDkkkkkkkOOOk.....",
    ".....kSDklllllkkSk......",
    ".....kSDkLkkkLkkSk......",
    ".....kSDkLk.kLkkSk......",
    "...kkkSDkkkkkkkkSkkkk...",
    "..kppppppppppppppppppk..",
    "..krrrrrrrrrrrrrrrrrRk..",
    "..krrrrrrryyyyrrrrrrRk..",
    "..kkkkkkkkykkykkkkkkkk..",
    "..kRRRRRRRyyyyRRRRRRRk..",
    "..krrrrrrrYYYYrrrrrrRk..",
    "..krrrrrrrrrrrrrrrrrRk..",
    "..krrrrrrrrrrrrrrrrrRk..",
    "..kRRRRRRRRRRRRRRRRRRk..",
    "..kRRRRRRRRRRRRRRRRRRk..",
    "...kkkkkkkkkkkkkkkkkk...",
    "........................",
    "........................",
  ],
  settings: [
    "........................",
    "..........kkkk..........",
    ".........kWWWWk.........",
    ".....kk..kWWWWk..kk.....",
    "....kWWkkkWWWWkkkssk....",
    "...kWWWWWWWWWWssssssk...",
    "...kWWWWWWWWWWssssssk...",
    "...kDWWWWWWWWssssssDk...",
    "....kWWWWDDDDDDsssSk....",
    "..kkkWWWDDkkkkssSSSkkk..",
    ".kWWWWWWDk....ksSSSSSSk.",
    ".kWWWWWWDk....ksSSSSSSk.",
    ".kWWWWWWDk....ksSSSSSSk.",
    ".kWWWWWsDk....ksSSSSSSk.",
    ".kDDDsssDskkkkssSSSDDDk.",
    "..kkkssssssssssSSSSkkk..",
    "....kssssSSSSSSSSSSk....",
    "...ksssssSSSSSSSSSSSk...",
    "...kssssSSSSSSSSSSSSk...",
    "...kDssDDDSSSSDDDSSDk...",
    "....kDDkkkSSSSkkkDDk....",
    ".....kk..kSSSSk..kk.....",
    ".........kDDDDk.........",
    "..........kkkk..........",
  ],
  cats: [
    "........................",
    "..kk................kk..",
    ".kook..............kook.",
    ".koook............koook.",
    ".koPook.kkkkkkkk.kooPok.",
    ".koPpookooooooookoopPok.",
    ".koPpoooooOOOOooooopPok.",
    ".kooooooooooooooooooook.",
    ".kooooooooOOOOooooooook.",
    ".kooooooooooooooooooOOk.",
    "kooookkooooooooookkoOOOk",
    "kOoookWoooowwooooWkoOOOk",
    ".koookkooowwwwoookkoOOk.",
    "kOooooooowwwwwwoooooOOOk",
    ".kooopoowwwPPwwwoopoOOk.",
    ".koooooowwkwwkwwooooOOk.",
    "..kooooowwwkkwwwooooOk..",
    "...koooowwwwwwwwooook...",
    "...krrrrrrrrrrrrrrrrk...",
    "...kRrwrrrwRRwrrrwrRk...",
    "....kRrrwRrrrrRwrrRk....",
    ".....kkRrrrwwrrrRkk.....",
    ".......kkRrrrrRkk.......",
    ".........kRrrRk.........",
  ],
  water: [
    "........................",
    "........................",
    "...........kkkkkkk......",
    "..........kkCCCCCkk.....",
    "..........kCkkkkkCk.....",
    "..........kCk...kCk.....",
    "..kkk.....kCk...kCk.....",
    ".kyyyk.....kkkkkkkk.....",
    ".kYYYk....kCCCCCCCCk....",
    "..kkcck....kkccccck.....",
    "....kcck...kccccccckk...",
    ".b...kcckkkWccccccCCCk..",
    ".b.b..kccckWccccccCCCk..",
    ".......kcccWccccccCCCk..",
    ".b.b.b.kCCcWccccccCCCk..",
    "...b.b..kccWccccccCCCk..",
    "........kccWccccccCCCk..",
    ".........kccccccccCCCk..",
    ".........kCCCCCCCCCCCk..",
    ".........kCCCCCCCCCCCk..",
    "..........kkkccccckkk...",
    ".............kkkkk......",
    "........................",
    "........................",
  ],
  search: [
    "........................",
    "........................",
    "......kkkkkkkk..........",
    ".....kssssssssk.........",
    "....kssssssssssk........",
    "...ksssccccccsssk.......",
    "..ksssccWWWcccsssk......",
    "..kssccWWccccccsSk......",
    "..ksscWWcccccccSSk......",
    "..ksscWcccccccCSSk......",
    "..kssccccccccCCSSk......",
    "..ksscccccccCCCSSk......",
    "..kssccccccCCCCSSk......",
    "..ksssccccCCWCSSSk......",
    "...ksssccCCCCSSSk.......",
    "....ksssSSSSSSSoOk......",
    ".....ksSSSSSSSkooOk.....",
    "......kkkkkkkk.kooOk....",
    "................kooOk...",
    ".................kooOk..",
    "..................kooOk.",
    "...................kook.",
    "....................kk..",
    "........................",
  ],
  coffee: [
    "........................",
    ".......L....L...........",
    "......L....L............",
    "......L....L............",
    ".......L....L...........",
    ".......L....L...........",
    "......L....L............",
    "........................",
    "...kkkkkkkkkkkkkk.......",
    "..kwNNNNNNNNNNNNwk......",
    "..kwnnnnnnnnnnnnlkkkk...",
    "..kwwwwwwwwwwwwllwwwwk..",
    "..kwwwwrpwwrrwwllkkkwwk.",
    "..kwwwwrrrrrrwwllk..kwk.",
    "..kwwwwrrrrrRwwllk..kwk.",
    "..kwwwwwrrrRwwwllkkkwwk.",
    "..kwwwwwwrRwwwwllwwwwk..",
    "..kwwwwwwwwwwwwllkkkk...",
    "..kwwwwwwwwwwwwllk......",
    "..kwlllllllllllllk......",
    "...kllllllllllllk.......",
    "....kkkkkkkkkkkk........",
    "........................",
    "........................",
  ],
  github: [
    "........................",
    "........................",
    "........WWWWWWWW........",
    "......WWWWWWWWWWWW......",
    ".....WWWWWWWWWWWWWW.....",
    "....WWkkWWWWWWWWkkWW....",
    "...WWWkkkWWWWWWkkkWWW...",
    "...WWWkkkkkkkkkkkkWWW...",
    "..WWWWkkkkkkkkkkkkWWWW..",
    "..WWWkkkkkkkkkkkkkkWWW..",
    "..WWWkkkkkkkkkkkkkkWWW..",
    "..WWWkkkkkkkkkkkkkkWWW..",
    "..WWWkkkkkkkkkkkkkkWWW..",
    "..WWWWkkkkkkkkkkkkWWWW..",
    "..WWWWWkkkkkkkkkkWWWWW..",
    "..WWWWWWWkkkkkkWWWWWWW..",
    "...WWkkWWkkkkkkWWWWWW...",
    "...WWWkkWkkkkkkWWWWWW...",
    "....SSWkkkkkkkkWWWSS....",
    ".....SSWWkkkkkkWWSS.....",
    "......SSkkkkkkkkSS......",
    "........SkkkkkkS........",
    ".........kkkkkk.........",
    "........................",
  ],
  rss: [
    "........................",
    "........................",
    "........................",
    "....WWW.................",
    "....WWWWWWW.............",
    "....WWWWWWWWW...........",
    "....WWWWWWWWWW..........",
    "....OOOOOWWWWWW.........",
    "....WWW..OOWWWWW........",
    "....WWWWWW.OOWWWW.......",
    "....WWWWWWW..OWWWW......",
    "....WWWWWWWW..OWWWW.....",
    "....OOOOWWWWW..WWWW.....",
    "........OOWWWW.OWWWW....",
    "..........OWWWW.WWWW....",
    ".....WWW...WWWW.OWWW....",
    "....WWWWW..OWWW..WWW....",
    "....WWWWW...WWWW.WWWW...",
    "....WWWWW...WWWW.WWWW...",
    "....OWWWO...WWWW.WWWW...",
    ".....OOO....OOOO.OOOO...",
    "........................",
    "........................",
    "........................",
  ],
  terminal: [
    "........................",
    "........................",
    "........................",
    "........................",
    "........................",
    "....cc..................",
    "....ccc.................",
    ".....ccc................",
    "......ccc...............",
    ".......ccc..............",
    "........ccc.............",
    ".......ccC..............",
    "......ccC...............",
    ".....ccC................",
    "....ccC.................",
    "....cC..................",
    "........................",
    "............wwwwwwww....",
    "............wwwwwwww....",
    "............LLLLLLLL....",
    "........................",
    "........................",
    "........................",
    "........................",
  ],
} satisfies Record<string, string[]>;

export type PixelName = keyof typeof art;

/** One path per colour, so an icon is a handful of elements rather than hundreds. */
function trace(rows: string[]) {
  const paths = new Map<string, string>();
  rows.forEach((row, y) => {
    for (const run of row.matchAll(/([^.])\1*/g)) {
      const width = run[0].length;
      paths.set(run[1], `${paths.get(run[1]) ?? ""}M${run.index} ${y}h${width}v1h-${width}z`);
    }
  });
  return [...paths].map(([letter, path]) => ({ path, fill: ink[letter] }));
}
const traced = Object.fromEntries(
  Object.entries(art).map(([name, rows]) => [name, trace(rows)]),
) as Record<PixelName, ReturnType<typeof trace>>;

/** Show these at whole multiples of 24px: anything else makes some rows fatter than others. */
export function PixelArt({ name, className }: { name: PixelName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" shapeRendering="crispEdges" aria-hidden="true" className={className}>
      {traced[name].map(({ path, fill }) => (
        <path key={fill} d={path} fill={fill} />
      ))}
    </svg>
  );
}

const digits: Record<string, string[]> = {
  "0": [".##.", "#..#", "#..#", "#..#", "#..#", "#..#", ".##."],
  "1": ["..#.", ".##.", "..#.", "..#.", "..#.", "..#.", ".###"],
  "2": [".##.", "#..#", "...#", "..#.", ".#..", "#...", "####"],
  "3": ["###.", "...#", "...#", ".##.", "...#", "...#", "###."],
  "4": ["#..#", "#..#", "#..#", "####", "...#", "...#", "...#"],
  "5": ["####", "#...", "###.", "...#", "...#", "#..#", ".##."],
  "6": [".##.", "#...", "###.", "#..#", "#..#", "#..#", ".##."],
  "7": ["####", "...#", "..#.", "..#.", ".#..", ".#..", ".#.."],
  "8": [".##.", "#..#", "#..#", ".##.", "#..#", "#..#", ".##."],
  "9": [".##.", "#..#", "#..#", ".###", "...#", "...#", ".##."],
  ":": [".", ".", "#", ".", "#", ".", "."],
};

/** The home screen clock, drawn on the same grid as everything else in the garden. */
export function PixelClock({ time, className }: { time: string; className?: string }) {
  let x = 0;
  const cells: { x: number; y: number }[] = [];
  for (const char of time) {
    const glyph = digits[char];
    if (!glyph) continue;
    glyph.forEach((row, y) =>
      row.split("").forEach((cell, column) => {
        if (cell === "#") cells.push({ x: x + column, y });
      }),
    );
    x += glyph[0].length + 1;
  }
  return (
    <svg
      viewBox={`0 0 ${Math.max(1, x - 1)} 7`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      fill="currentColor"
      className={className}
    >
      {cells.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} width={1.04} height={1.04} {...cell} />
      ))}
    </svg>
  );
}
