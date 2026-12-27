import { useCallback, useState, type SyntheticEvent } from "react";
import "~/dissect.css";

interface Part {
  name: string;
  text: string;
}

interface CodePart extends Part {
  code: string;
  file?: string;
}

interface DiffPart extends Part {
  sign: "+" | "-";
  start: number;
  code: string;
}

interface DiffFile {
  file: string;
  added: number;
  removed: number;
  hunk: string;
  context?: { before: number; after: number; code: string };
  parts: DiffPart[];
}

/* The sample is BillSplitter, a small Flask app: its real map, load_bills, and an agent's refactor. */

const mapParts: (Part & { at: { left: string; top: string } })[] = [
  {
    name: "Web client",
    text: "The pages people open. It calls app.py, loads the static files, and makes PDFs on its own.",
    at: { left: "50%", top: "7%" },
  },
  {
    name: "app.py",
    text: "The Flask backend. It creates, edits and totals bills, and splits the tax in proportion.",
    at: { left: "30%", top: "36%" },
  },
  {
    name: "PDF libraries",
    text: "jsPDF and html2canvas. They turn the summary page into a PDF in the browser.",
    at: { left: "82%", top: "36%" },
  },
  {
    name: "bills.json",
    text: "Every bill lives in this one file. There is no database.",
    at: { left: "15%", top: "65%" },
  },
  {
    name: "templates",
    text: "Jinja2 pages that app.py fills in: the list, a new bill, the editor and the summary.",
    at: { left: "45%", top: "65%" },
  },
  {
    name: "static",
    text: "The dark theme and a little JavaScript, shared by every page.",
    at: { left: "72%", top: "65%" },
  },
  {
    name: "Bootstrap",
    text: "Layout and components, loaded once by the base template.",
    at: { left: "45%", top: "93%" },
  },
];

const mapEdges = [
  { from: 0, to: 1, path: "M50 7C50 22 30 21 30 36" },
  { from: 0, to: 2, path: "M50 7C50 22 82 21 82 36" },
  { from: 0, to: 5, path: "M50 7C46 44 70 40 72 65" },
  { from: 1, to: 3, path: "M30 36C30 51 15 50 15 65" },
  { from: 1, to: 4, path: "M30 36C30 51 45 50 45 65" },
  { from: 1, to: 5, path: "M30 36C30 54 72 47 72 65" },
  { from: 4, to: 5, path: "M45 65C45 82 72 82 72 65" },
  { from: 4, to: 6, path: "M45 65L45 93" },
];

const fileParts: CodePart[] = [
  {
    name: "First run.",
    text: "With no file saved yet there are no bills, so it returns an empty list.",
    file: "app.py",
    code: `def load_bills():
\tif not os.path.exists(DATA_FILE):
\t\treturn []`,
  },
  {
    name: "Read, or give up quietly.",
    text: "If the file can’t be read it also returns an empty list. A damaged file looks the same as no bills.",
    code: `\ttry:
\t\twith open(DATA_FILE, 'r') as f:
\t\t\tdata = json.load(f)
\texcept (json.JSONDecodeError, OSError):
\t\treturn []`,
  },
  {
    name: "Check the shape.",
    text: "The rest of the function loops over a list, so anything else is ignored.",
    code: `\tif not isinstance(data, list):
\t\treturn []`,
  },
  {
    name: "Clean every bill.",
    text: "Each one goes through sanitize_bill, so other code can trust its people, prices and tax.",
    code: `\tbills = []
\tfor b in data:
\t\tclean = sanitize_bill(b)
\t\tif clean is not None and 'id' in clean:
\t\t\tbills.append(clean)
\treturn bills`,
  },
];

const changeFiles: DiffFile[] = [
  {
    file: "app.py",
    added: 293,
    removed: 352,
    hunk: "@@ -273 +322 @@",
    context: { before: 274, after: 323, code: "def view_summary(bill_id):" },
    parts: [
      {
        name: "The old way in.",
        text: "The summary page opened the file and rebuilt the bill by hand. Two other places had the same code.",
        sign: "-",
        start: 275,
        code: `\t# Load bills directly from JSON file
\ttry:
\t\twith open(DATA_FILE, 'r') as f:
\t\t\tbills_data = json.load(f)
\t…`,
      },
      {
        name: "The new way in.",
        text: "It now goes through load_bills, so the bill arrives already cleaned.",
        sign: "+",
        start: 324,
        code: `\tbills = load_bills()
\tbill, _ = find_bill(bills, bill_id)
\t…`,
      },
      {
        name: "Settling up.",
        text: "This part is new. It works out who pays whom, given who covered the bill.",
        sign: "+",
        start: 330,
        code: `\tsettlements = calculate_settlements(…)`,
      },
    ],
  },
  {
    file: "requirements.txt",
    added: 0,
    removed: 1,
    hunk: "@@ -1,5 +1,4 @@",
    parts: [
      {
        name: "One dependency fewer.",
        text: "Nothing imported WeasyPrint. The PDFs were already made in the browser.",
        sign: "-",
        start: 3,
        code: "WeasyPrint==60.1",
      },
    ],
  },
];
const changeParts = changeFiles.flatMap(({ parts }) => parts);

const views = [
  { label: "See the codebase as a map", parts: mapParts },
  { label: "Read a file block by block", parts: fileParts },
  { label: "Follow what just changed", parts: changeParts },
];

/* Dark unless the visitor chose light. Runs before the page paints, so the choice never flashes. */
const THEME_SCRIPT = {
  __html: `try{if(localStorage["dissect-theme"]==="light")document.documentElement.dataset.theme="light"}catch{}`,
};

function toggleTheme() {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
  localStorage.setItem("dissect-theme", root.dataset.theme);
}

type Select = (event: SyntheticEvent<HTMLButtonElement>) => void;

function MapView({ selected, onSelect }: { selected: number; onSelect: Select }) {
  return (
    <div className="ds-map">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {mapEdges.map(({ from, to, path }) => (
          <path
            key={path}
            d={path}
            pathLength={1}
            className={from === selected || to === selected ? "is-lit" : undefined}
          />
        ))}
      </svg>
      {mapParts.map(({ name, at }, index) => (
        <button
          type="button"
          key={name}
          className="ds-part"
          style={at}
          data-index={index}
          aria-pressed={index === selected}
          onPointerEnter={onSelect}
          onFocus={onSelect}
          onClick={onSelect}
        >
          {name}
        </button>
      ))}
    </div>
  );
}

function CodeView({
  parts,
  selected,
  onSelect,
}: {
  parts: CodePart[];
  selected: number;
  onSelect: Select;
}) {
  return (
    <div className="ds-code">
      {parts.map(({ name, file, code }, index) => (
        <div key={name}>
          {file && <p>{file}</p>}
          <button
            type="button"
            className="ds-part"
            data-index={index}
            aria-pressed={index === selected}
            onPointerEnter={onSelect}
            onFocus={onSelect}
            onClick={onSelect}
          >
            <code>{code}</code>
          </button>
        </div>
      ))}
    </div>
  );
}

function DiffLine({
  sign = " ",
  before,
  after,
  code,
}: {
  sign?: "+" | "-" | " ";
  before?: number;
  after?: number;
  code: string;
}) {
  return (
    <span className="ds-line" data-sign={sign}>
      <span aria-hidden="true">{before}</span>
      <span aria-hidden="true">{after}</span>
      <b>{sign}</b>
      <code>{code}</code>
    </span>
  );
}

/* A diff as GitHub draws it: old and new line numbers, then green for added and red for removed. */
function DiffView({ selected, onSelect }: { selected: number; onSelect: Select }) {
  return (
    <div className="ds-diff">
      <p>You get an explanation for every diff.</p>
      {changeFiles.map(({ file, added, removed, hunk, context, parts }) => (
        <div className="ds-file" key={file}>
          <div className="ds-file-name">
            {file} <span className="ds-added">+{added}</span>{" "}
            <span className="ds-removed">−{removed}</span>
          </div>
          <div className="ds-hunk">{hunk}</div>
          {context && <DiffLine {...context} />}
          {parts.map((part) => (
            <button
              type="button"
              key={part.name}
              className="ds-part"
              data-index={changeParts.indexOf(part)}
              aria-pressed={changeParts.indexOf(part) === selected}
              onPointerEnter={onSelect}
              onFocus={onSelect}
              onClick={onSelect}
            >
              {part.code.split("\n").map((code, offset) => {
                const number = code.endsWith("\t…") ? undefined : part.start + offset;
                return (
                  <DiffLine
                    key={code}
                    sign={part.sign}
                    before={part.sign === "-" ? number : undefined}
                    after={part.sign === "+" ? number : undefined}
                    code={code}
                  />
                );
              })}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function DissectLanding() {
  const [view, setView] = useState(0);
  const [selected, setSelected] = useState(1);
  const part = views[view].parts[selected];

  const selectView = useCallback((event: SyntheticEvent<HTMLButtonElement>) => {
    setView(Number(event.currentTarget.dataset.index));
    setSelected(1);
  }, []);
  const selectPart = useCallback((event: SyntheticEvent<HTMLButtonElement>) => {
    setSelected(Number(event.currentTarget.dataset.index));
  }, []);

  return (
    <div className="dissect-site">
      <script dangerouslySetInnerHTML={THEME_SCRIPT} />
      <header>
        <img src={`${import.meta.env.BASE_URL}dissect.svg`} width="24" height="24" alt="" />
        Dissect
        <button type="button" onClick={toggleTheme}>
          <span className="ds-to-light">Light mode</span>
          <span className="ds-to-dark">Dark mode</span>
        </button>
      </header>
      <main>
        <div className="ds-intro">
          <h1>Understand the code your agent writes.</h1>
          <p>
            Dissect explains your codebase, and each change made to it, when you ask. It remembers
            what you already know.
          </p>
          <a href="https://github.com/SirNosh/Dissect">Get it on GitHub</a>
        </div>
        <div className="ds-views" role="group" aria-label="What Dissect shows you">
          {views.map(({ label }, index) => (
            <button
              type="button"
              key={label}
              data-index={index}
              aria-pressed={index === view}
              onClick={selectView}
            >
              {label}
            </button>
          ))}
        </div>
        <section className="ds-figure" aria-labelledby="demo">
          <p className="ds-demo" id="demo">
            Demo on a small Flask app
          </p>
          <div className="ds-stage" key={view}>
            {view === 0 && <MapView selected={selected} onSelect={selectPart} />}
            {view === 1 && <CodeView parts={fileParts} selected={selected} onSelect={selectPart} />}
            {view === 2 && <DiffView selected={selected} onSelect={selectPart} />}
          </div>
          <p className="ds-note" aria-live="polite">
            <strong>{part.name}</strong> {part.text}
          </p>
        </section>
      </main>
      <footer>
        <p>Works with Claude Code, Codex, Cursor, Copilot, OpenCode and Pi.</p>
        <p>BYOK for the comprehension layer.</p>
        <p>
          Built on <a href="https://github.com/getpaseo/paseo">Paseo</a>. Apache 2.0.
        </p>
      </footer>
    </div>
  );
}
